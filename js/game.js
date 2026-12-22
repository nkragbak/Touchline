'use strict';
/* ---------- state ---------- */
let S = null;
const DIV_SIZE = 12;
/* the season shape follows the save: old saves have 10 a division and a plain double round robin */
const divSize = () => S.clubs.filter(c => c.div === 1).length;
const isSplit = () => !!NAT().split && divSize() === DIV_SIZE;
const firstPhase = () => 2 * (divSize() - 1);
const seasonWeeks = () => firstPhase() + (isSplit() ? divSize() - 2 : 0);
/* growth per week is tuned for an 18-week season; longer seasons give the same total over the year */
const wkScale = () => 18 / seasonWeeks();
const clubById = id => S.clubs[id] ?? S.abroad?.[id];
const P = id => S.players[id] ?? S.visitor?.players[id];
function clubPlayers(cid) {
  const known=Object.values(S.players).filter(p=>p.club===cid);
  return S.visitor && cid===S.visitor.club ? known.concat(Object.values(S.visitor.players)) : known;
}
const U = () => S.u;
const myClub = () => S.clubs[S.u.club];
const isMine = p => p && p.club === S.u.club;

function genWorld(nation = 'dk', uid = 1) {
  S = { nation, uid, season: 1, week: 0, clubs: [], players: {}, staffMarket: [], fixtures: {}, inbox: [], history: [], news: [] };
  NAT().clubs.forEach((c, i) => {
    const div = i < DIV_SIZE ? 1 : 2;
    const rank = i % DIV_SIZE;
    addClub(c, div, div === 1 ? 84 - rank * 2.2 + rf(-2, 2) : 60 - rank * 2 + rf(-2, 2));
  });
  for (let k = 0; k < 48; k++) {
    const p = genPlayer(pick(['GK', 'DF', 'DF', 'MF', 'MF', 'FW', 'FW']), rf(38, 60), ri(19, 34));
    p.contract = 0; S.players[p.id] = p;
  }
  makeFixtures();
}
function addClub(c, div, rep) {
    const i = S.clubs.length;
    const club = {
      id: i, name: c[0], short: c[1], c1: c[2], c2: c[3], div, rep: Math.round(rep),
      cap: Math.round((div === 1 ? 14000 + rep * 120 : 5000 + rep * 70) / 500) * 500,
      balance: Math.round((div === 1 ? 2.2e6 + rep * 3e4 : 5e5 + rep * 1.2e4) / 1e4) * 1e4,
      formation: pick(['4-4-2', '4-4-2', '4-3-3', '4-2-3-1', '4-5-1', '3-5-2', '5-3-2']), mentality: 0, fam: 70
    };
    S.clubs.push(club);
    const L = 28 + club.rep * 0.48;
    const plan = { GK: 2, DF: 7, MF: 7, FW: 5 };
    plan[pick(['DF', 'MF', 'FW'])]++;
    for (const pos in plan) for (let k = 0; k < plan[pos]; k++) {
      const away = rnd() < clamp(.12 + (club.rep - 35) * .006, .1, .45);
      const p = genPlayer(pos, L + rf(-8, 6), undefined, away ? foreignOrigin() : S.nation);
      p.club = i; S.players[p.id] = p;
    }
    return club;
}
/* saves from the 10-a-division days grow to 12 at the end of a season: the nation's missing clubs join */
function growDivisions() {
  const missing = NAT().clubs.filter(c => !S.clubs.some(x => x.name === c[0]));
  for (const d of [1, 2]) {
    const have = S.clubs.filter(c => c.div === d).sort((a, b) => a.rep - b.rep);
    while (S.clubs.filter(c => c.div === d).length < DIV_SIZE && missing.length) {
      const base = have[0] ? have[0].rep : 50;
      const nc = addClub(missing.shift(), d, base - rf(0, 3));
      mail(`${nc.name} rykker ind i ${d}. division`, `Ligaen er udvidet til ${DIV_SIZE} klubber i hver division. ${esc(nc.name)} får en af de nye pladser.`, 'news');
    }
  }
}

function roundRobin(ids) {
  const n = ids.length, arr = shuffle(ids.slice()), rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const m = [];
    for (let i = 0; i < n / 2; i++) { const h = arr[i], a = arr[n - 1 - i]; m.push(r % 2 ? { h: a, a: h } : { h, a }); }
    rounds.push(m);
    arr.splice(1, 0, arr.pop());
  }
  return rounds.concat(rounds.map(r => r.map(f => ({ h: f.a, a: f.h }))));
}
function makeFixtures() {
  S.fixtures = {}; S.split = null;
  for (const d of [1, 2]) S.fixtures[d] = roundRobin(S.clubs.filter(c => c.div === d).map(c => c.id));
}
/* after the first 22 rounds the table splits in two; points carry over and each half plays itself home and away */
function splitLeague() {
  S.split = {};
  for (const d of [1, 2]) {
    const t = table(d), half = t.length / 2;
    const top = t.slice(0, half).map(r => r.id), bot = t.slice(half).map(r => r.id);
    S.split[d] = top;
    const a = roundRobin(top), b = roundRobin(bot);
    a.forEach((r, k) => S.fixtures[d].push(r.concat(b[k])));
  }
  const c = myClub(), up = S.split[c.div].includes(c.id);
  const grp = c.div === 1 ? (up ? 'mesterskabsspillet' : 'nedrykningsspillet') : (up ? 'oprykningsspillet' : 'den nederste gruppe');
  const why = c.div === 1 ? (up ? 'Her bliver mesterskabet afgjort.' : 'De to nederste rykker ned.') : (up ? 'De to øverste rykker op.' : 'En syvendeplads er det bedste, vi kan nå nu.');
  mail('Ligaen bliver delt', `Efter ${firstPhase()} runder bliver tabellen skåret over på midten. Vi sluttede som nr. ${posOf(c.id)} og spiller i <b>${grp}</b>: ti kampe mere, ude og hjemme mod de fem andre, og alle point tages med. ${why}`, 'board');
}
const groupName = (d, top) => d === 1 ? (top ? 'Mesterskabsspillet' : 'Nedrykningsspillet') : (top ? 'Oprykningsspillet' : 'Nederste gruppe');

function startCareer(clubId, name, switching=false) {
  const u = {
    club: clubId, name: name || 'Manageren', conf: 62, sacked: false,
    tac: { formation: '4-4-2', mentality: 0, press: 1, style: 1, width: 1, cap: null, pen: null, fk: null, ck: null }, fam: 70, trust: 60, promises: [], results: [],
    xi: [], bench: [], train: { focus: 'balanced', int: 1 }, auto: false, ticket: 18,
    diff: 'normal', staff: {}, scoutQ: [], famMap: { '4-4-2': 70 }, known: {}, ledger: [], balHist: [], devLog: [], expand: 0, seasons: []
  };
  S.u = u;
  if (!switching && START_LOOK) { u.look = START_LOOK; START_LOOK = null; }
  const c = myClub();
  c.formation = u.tac.formation;
  for (const role in STAFF_ROLES) {
    const s = genStaff(role, 4 + c.rep / 8); s.club = clubId; u.staff[role] = s;
  }
  refreshStaffMarket();
  autoPick();
  u.objective = objectiveFor(c);
  clubPlayers(clubId).forEach(p => (u.known[p.id] = 100));
  mail('Velkommen til ' + c.name, `Bestyrelsen har ansat dig som manager. Målet for sæsonen er at <b>${objectiveText(u.objective)}</b>.<br><br>Trup, stab og økonomi finder du i menuen. Brug <b>Fortsæt</b> til at komme videre gennem ugen. I kampene tager du selv over i nøglesituationerne: du vælger afleveringer, driblinger og afslutninger.`, 'board');
  if(!switching) makeCup();
  u.academy=c.academy||1;
  if(switching && S.week){logBalance();return;}
  genIntake();
  mail('Ungdomsoptag', `Akademiet har ${u.intake.ps.length} talenter, du kan se nærmere på. Du kan tilbyde ungdomskontrakt til ${u.intake.places} af dem, inden sæsonen går i gang: se Akademiet på klubkortet eller siden Klub.`, 'staff');
  mail('Opstart', 'Det er en uge i opstarten, så der er ingen kamp. Det er et godt tidspunkt at gå truppen igennem, lægge træningen og lede efter huller på transfermarkedet.', 'staff');
  logBalance();
}

/* ---------- lineups & ratings ---------- */
function available(p) { return p && !p.inj && !p.ban; }
function bestXI(players, formation) {
  const slots = FORMATIONS[formation];
  // Hungarian assignment: maximise the entire XI, so a versatile player can
  // cover the position with the weakest alternative. Stable IDs break ties.
  const pool = players.filter(available).sort((a,b) => a.id - b.id);
  const n = slots.length, m = Math.max(n, pool.length);
  const cost = slots.map(([pos,x]) => {
    const side = slotSide(x);
    return pool.map(p => {
      const promised = p.loan && p.loan.from === S.u?.club && p.loan.role === 'starter';
      return -effective(p,pos,p.fit,p.morale,side) * (promised ? 1.06 : 1);
    });
  });
  // Column zero is the root of each search. Extra columns are empty places.
  const row = new Int32Array(m+1), prev = new Int32Array(m+1);
  const u = new Float64Array(n+1), v = new Float64Array(m+1);
  const dist = new Float64Array(m+1), seen = new Uint8Array(m+1);
  for (let i=1; i<=n; i++) {
    row[0] = i;
    dist.fill(Infinity); seen.fill(0);
    let col = 0;
    do {
      seen[col] = 1;
      const r = row[col];
      let delta = Infinity, next = 0;
      for (let j=1; j<=m; j++) if (!seen[j]) {
        const d = (cost[r-1][j-1] ?? 0) - u[r] - v[j];
        if (d < dist[j]) { dist[j] = d; prev[j] = col; }
        if (dist[j] < delta) { delta = dist[j]; next = j; }
      }
      for (let j=0; j<=m; j++) {
        if (seen[j]) { u[row[j]] += delta; v[j] -= delta; }
        else dist[j] -= delta;
      }
      col = next;
    } while (row[col]);
    while (col) { row[col] = row[prev[col]]; col = prev[col]; }
  }
  const xi = Array(n).fill(null);
  pool.forEach((p,j) => { if (row[j+1]) xi[row[j+1]-1] = p.id; });
  const bench = pool.filter((p,j) => !row[j+1]).sort((a,b) => ovr(b)-ovr(a) || a.id-b.id);
  const bn = [];
  const gk = bench.find(p => p.pos === 'GK'); if (gk) bn.push(gk.id);
  for (const p of bench) if (bn.length < 7 && !bn.includes(p.id)) bn.push(p.id);
  return { xi, bench: bn };
}
function autoPick() {
  const u = U(); const r = bestXI(clubPlayers(u.club), u.tac.formation);
  u.xi = r.xi; u.bench = r.bench;
}
function fixLineup() {
  const u = U(); const mine = clubPlayers(u.club); const ids = new Set(mine.filter(available).map(p => p.id));
  const slots = FORMATIONS[u.tac.formation];
  u.bench = u.bench.filter(id => ids.has(id) && !u.xi.includes(id));
  const changed = [];
  for (let i = 0; i < 11; i++) {
    if (u.xi[i] != null && ids.has(u.xi[i]) && u.xi.indexOf(u.xi[i]) === i) continue;
    if (u.xi[i] != null) changed.push(u.xi[i]);
    const pos = slots[i][0], sd = slotSide(slots[i][1]);
    const cand = mine.filter(p => available(p) && !u.xi.includes(p.id)).sort((a, b) => ovrAs(b, pos, sd) - ovrAs(a, pos, sd))[0];
    u.xi[i] = cand ? cand.id : null;
    u.bench = u.bench.filter(id => id !== u.xi[i]);
  }
  const rest = mine.filter(p => available(p) && !u.xi.includes(p.id) && !u.bench.includes(p.id)).sort((a, b) => ovr(b) - ovr(a));
  while (u.bench.length < 7 && rest.length) u.bench.push(rest.shift().id);
  return changed;
}
function effective(p, pos, fit, morale, side) {
  let v = ovrAs(p, pos, side) * (0.72 + 0.28 * (fit ?? p.fit) / 100) * (0.94 + 0.12 * (morale ?? p.morale) / 100);
  return v;
}
/* lineup: array of {p,pos} */
function ratings(lineup, tac, fam, fitMap) {
  let att = 0, mid = 0, def = 0, gk = 30;
  const WA = { FW: 1, MF: 0.5, DF: 0.1, GK: 0 }, WM = { FW: 0.25, MF: 1, DF: 0.25, GK: 0 }, WD = { FW: 0, MF: 0.35, DF: 1, GK: 0 };
  let leaders = 0;
  for (const { p, pos, side } of lineup) {
    const e = effective(p, pos, fitMap ? fitMap[p.id] : undefined, undefined, side);
    att += e * WA[pos]; mid += e * WM[pos]; def += e * WD[pos];
    if (pos === 'GK') gk = e;
    if (p.trait === 'Leader') leaders++;
  }
  att /= 4.4; mid /= 5.5; def /= 5.4;
  /* mentality is the one flat trade-off; press, passing and width pay off only through the matchups (matchups.js) */
  const m = tac.mentality || 0;
  att *= 1 + 0.045 * m;
  def *= 1 - 0.035 * m;
  const f = (0.9 + 0.1 * (fam ?? 70) / 100 + Math.min(leaders, 2) * 0.008) * capLift(lineup, tac);
  def = (def * 0.8 + gk * 0.2);
  return { att: att * f, mid: mid * f, def: def * f, gk };
}
function clubLineup(cid) {
  if (cid === S.u?.club) {
    fixLineup();
    const slots = FORMATIONS[S.u.tac.formation];
    return { lineup: S.u.xi.map((id, i) => ({ p: P(id), pos: slots[i][0], side: slotSide(slots[i][1]) })).filter(x => x.p), tac: S.u.tac, fam: S.u.fam, bench: S.u.bench.map(P) };
  }
  return opponentLineup(clubById(cid));
}
function opponentLineup(c) {
  const cid = c.id;
  const r = bestXI(clubPlayers(cid), c.formation), slots = FORMATIONS[c.formation];
  return { lineup: r.xi.map((id, i) => ({ p: P(id), pos: slots[i][0], side: slotSide(slots[i][1]) })).filter(x => x.p), tac: { formation: c.formation, mentality: c.mentality, ...clubStyle(c) }, fam: c.fam, bench: r.bench.map(P) };
}
function teamStrength(cid) { const L = clubLineup(cid); const r = ratings(L.lineup, L.tac, L.fam); return (r.att + r.mid + r.def) / 3; }

/* ---------- quick sim ---------- */
function quickMatch(h, a) {
  const H = clubLineup(h), A = clubLineup(a);
  const mu = muMods(matchups(H, A), 0);
  const rh = muApply(ratings(H.lineup, H.tac, H.fam), mu.u), ra = muApply(ratings(A.lineup, A.tac, A.fam), mu.o);
  const lh = 1.32 * Math.pow(rh.att / ra.def, 2.4) * Math.pow(rh.mid / ra.mid, 0.9) * 1.08;
  const la = 1.32 * Math.pow(ra.att / rh.def, 2.4) * Math.pow(ra.mid / rh.mid, 0.9) * 0.94;
  const hg = poisson(clamp(lh, 0.2, 4)), ag = poisson(clamp(la, 0.2, 4));
  const ev = [];
  const scorers = (L, n, side) => { for (let i = 0; i < n; i++) { const s = wpick(L.lineup, x => (x.pos === 'FW' ? 3 : x.pos === 'MF' ? 1.2 : x.pos === 'DF' ? 0.25 : 0.02) * x.p.a.sho); if (!s) return; const as = rnd() < 0.7 ? wpick(L.lineup.filter(x => x !== s), x => (x.pos === 'GK' ? 0.05 : 1) * x.p.a.pas) : null; ev.push({ side, min: ri(1, 90), p: s.p.id, ast: as ? as.p.id : null }); } };
  scorers(H, hg, 'h'); scorers(A, ag, 'a');
  ev.sort((x, y) => x.min - y.min);
  return { hg, ag, ev, H, A };
}

/* apply results to players (apps, goals, fitness, injuries, ratings) */
/* cup: the season's league numbers (apps, goals, average rating) are left alone; cup goals are counted on their own */
function applyMatchToPlayers(lineup, goalsFor, goalsAgainst, ev, sideKey, ratingsMap, cup) {
  const res = goalsFor > goalsAgainst ? 1 : goalsFor === goalsAgainst ? 0 : -1;
  const lift = res < 0 && lineup.some(x=>hasSkill(x.p,'lead')) ? 1 : 0;
  for (const { p, pos } of lineup) {
    const g = ev.filter(e => e.side === sideKey && e.p === p.id).length;
    const as = ev.filter(e => e.side === sideKey && e.ast === p.id).length;
    appearance(p,g,as);
    if (cup) p.cgls = (p.cgls || 0) + g;
    else { p.apps++; p.gls += g; p.ast += as; }
    let r = ratingsMap && ratingsMap[p.id] != null ? ratingsMap[p.id] : clamp(6.3 + res * 0.4 + g * 1 + as * 0.5 - ((pos === 'DF' || pos === 'GK') ? goalsAgainst * 0.3 : 0) + rf(-0.6, 0.7), 4, 10);
    r = Math.round(r * 10) / 10;
    if (!cup) { p.rsum += r; awardAppearance(p,g,r); }
    if (p.loan && !cup) { p.loan.apps++; p.loan.gls += g; p.loan.rsum += r; }
    p.form.push(r); if (p.form.length > 5) p.form.shift();
    p.morale = clamp(p.morale + lift + res * 4 + (r - 6.5) * 2, 5, 100);
    if (!ratingsMap) p.fit = clamp(p.fit - ri(14, 24) + p.a.phy * 0.3, 30, 100);
  }
}

/* ---------- table ---------- */
function table(div) {
  const rows = {};
  S.clubs.filter(c => c.div === div).forEach(c => (rows[c.id] = { id: c.id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] }));
  for (const round of S.fixtures[div]) for (const f of round) {
    if (f.hg == null) continue;
    const h = rows[f.h], a = rows[f.a];
    h.p++; a.p++; h.gf += f.hg; h.ga += f.ag; a.gf += f.ag; a.ga += f.hg;
    if (f.hg > f.ag) { h.w++; a.l++; h.pts += 3; h.form.push('W'); a.form.push('L'); }
    else if (f.hg < f.ag) { a.w++; h.l++; a.pts += 3; h.form.push('L'); a.form.push('W'); }
    else { h.d++; a.d++; h.pts++; a.pts++; h.form.push('D'); a.form.push('D'); }
  }
  const top = S.split && S.split[div], g = id => (top && !top.includes(id) ? 1 : 0);
  return Object.values(rows).sort((x, y) => g(x.id) - g(y.id) || y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf || clubById(y.id).rep - clubById(x.id).rep);
}
const posOf = cid => table(clubById(cid).div).findIndex(r => r.id === cid) + 1;
function myFixture(week) {
  const c = myClub(); const round = S.fixtures[c.div][week - 1];
  return round ? round.find(f => f.h === c.id || f.a === c.id) : null;
}

/* ---------- the cup ----------
   Every club in the country in one-legged knockout ties. The biggest clubs skip the first round; lower-division sides
   are drawn at home to bigger ones; the final is on neutral ground. Level after 90 minutes means extra time, then
   penalties. Rounds are played midweek, on fixed weeks of the season, before that week's league game. */
const cupName = () => NAT().cupName || 'Pokalturneringen';
const CUP_ROUND_N = ['Finale', 'Semifinale', 'Kvartfinale', 'Ottendedelsfinale', '1/16-finale', '1/32-finale'];
/* the definite form: 'semifinalen'; '1. runde' stays as it is */
const cupDef = n => { n = (n || '').toLowerCase(); return /^\d/.test(n) ? n : n.endsWith('e') ? n + 'n' : n; };
/* prize money for getting through each round, counted back from the final (the winner gets the first) */
const CUP_PRIZE = [900000, 400000, 220000, 120000, 60000, 40000];
function makeCup() {
  const ids = S.clubs.map(c => c.id), n = ids.length;
  let size = 1; while (size * 2 <= n) size *= 2;
  const nR = Math.log2(size) + (n > size ? 1 : 0);
  const names = []; for (let k = 0; k < nR; k++) names.push(k === 0 && n > size ? '1. runde' : CUP_ROUND_N[nR - 1 - k]);
  const sw = seasonWeeks(), weeks = [];
  for (let k = 0; k < nR; k++) weeks.push(Math.min(sw, Math.max(2 + k, Math.round(sw * (0.16 + 0.79 * k / Math.max(1, nR - 1))))));
  S.cup = { s: S.season, names, weeks, rounds: [], byes: [], winner: null };
  if (n > size) {
    const order = ids.slice().sort((a, b) => clubById(a).div - clubById(b).div || clubById(b).rep - clubById(a).rep);
    const play = 2 * (n - size);
    S.cup.byes = order.slice(0, n - play);
    cupDraw(order.slice(n - play));
  } else cupDraw(ids);
}
function ensureCup() { if (S && S.u && (!S.cup || S.cup.s !== S.season) && S.week <= 1) makeCup(); }
function cupDraw(ids) {
  const cu = S.cup, k = cu.rounds.length, final = k === cu.names.length - 1, pool = shuffle(ids.slice()), ties = [];
  for (let i = 0; i + 1 < pool.length; i += 2) {
    let h = pool[i], a = pool[i + 1];
    if (!final && clubById(h).div < clubById(a).div) [h, a] = [a, h];
    ties.push({ h, a, cup: true, rd: k, neutral: final });
  }
  cu.rounds.push({ ties });
}
/* this week's cup tie for us, if there is one */
function cupTie(week) {
  const cu = S.cup; if (!cu || cu.s !== S.season) return null;
  const k = cu.weeks.indexOf(week), r = k >= 0 && cu.rounds[k];
  return r ? r.ties.find(f => f.h === S.u.club || f.a === S.u.club) || null : null;
}
/* the next match we have to play this week: a cup tie first, then the league */
function nextFix() { const intl=internationalFixture(); if(intl)return intl; const ct = cupTie(S.week); if (ct && ct.hg == null) return ct; return myFixture(S.week); }
function cupWinner(f) { return f.hg > f.ag ? f.h : f.ag > f.hg ? f.a : f.pens && f.pens[0] > f.pens[1] ? f.h : f.a; }
const cupRoundName = k => S.cup.names[k];
const cupPrize = k => CUP_PRIZE[S.cup.names.length - 1 - k] || 40000;
/* a shootout between two sides nobody is watching */
function penSim(h, a) {
  const sc = [0, 0];
  for (let k = 0; k < 20; k++) {
    for (const s of [0, 1]) sc[s] += rnd() < 0.76 ? 1 : 0;
    if (k >= 4 && sc[0] !== sc[1]) break;
    if (k < 4) { const left = 4 - k; if (Math.abs(sc[0] - sc[1]) > left) break; }
  }
  if (sc[0] === sc[1]) sc[rnd() < 0.5 ? 0 : 1]++;
  return sc;
}
/* play the round's ties nobody is watching (ours too, if somehow still unplayed) */
function playCupRound(week) {
  const cu = S.cup; if (!cu || cu.s !== S.season) return;
  const k = cu.weeks.indexOf(week), r = k >= 0 && cu.rounds[k]; if (!r) return;
  for (const f of r.ties) {
    if (f.hg != null) continue;
    const q = quickMatch(f.h, f.a);
    f.hg = q.hg; f.ag = q.ag; f.ev = q.ev.map(e => ({ side: e.side, min: e.min, p: e.p }));
    if (f.hg === f.ag) {
      f.et = true;
      if (rnd() < 0.38) { const sh = teamStrength(f.h), sa = teamStrength(f.a); if (rnd() < sh / (sh + sa)) f.hg++; else f.ag++; }
      else f.pens = penSim(f.h, f.a);
    }
  }
  cupRoundDone(k);
}
function cupRoundDone(k) {
  const cu = S.cup, r = cu.rounds[k];
  if (!r || r.done || !r.ties.every(f => f.hg != null)) return;
  r.done = true;
  const u = U(), c = myClub(), win = r.ties.map(cupWinner), mine = r.ties.find(f => f.h === u.club || f.a === u.club);
  const final = k === cu.names.length - 1;
  if (mine) {
    const opp = clubById(mine.h === u.club ? mine.a : mine.h), we = cupWinner(mine) === u.club;
    if (we) book('inc', `${cupName()}: ${final ? 'vinder' : cupDef(cu.names[k]) + ' vundet'}`, cupPrize(k));
    else if (final) book('inc', `${cupName()}: tabt finale`, Math.round(cupPrize(k) * 0.45));
    // the board notice giant-killings, both ways
    if (we && opp.div < c.div) { u.conf = clamp(u.conf + 5, 0, 100); mail('Kæmpesensation!', `Hele byen taler om, at vi har slået ${esc(opp.name)} ud af ${esc(cupName())}. Bestyrelsen er begejstret.`, 'board'); }
    if (!we && opp.div > c.div) { u.conf = clamp(u.conf - 5, 0, 100); mail('Pinlig pokalexit', `Bestyrelsen er ikke glad for, at vi er røget ud af ${esc(cupName())} mod ${esc(opp.name)} fra ${opp.div}. division.`, 'board'); }
  }
  if (final) {
    cu.winner = win[0];
    const w = clubById(win[0]); w.rep += 3;
    if (w.id === u.club) { u.conf = clamp(u.conf + 15, 0, 100); u.trophies = (u.trophies || []).concat([{ s: S.season, t: cupName() }]); }
    S.news.unshift(`${w.name} vinder ${cupName()}`); if (S.news.length > 8) S.news.length = 8;
    mail(`${cupName()}, finalen: ${w.name} vinder`, `${esc(clubById(r.ties[0].h).name)} ${r.ties[0].hg}–${r.ties[0].ag} ${esc(clubById(r.ties[0].a).name)}${r.ties[0].pens ? ` (${r.ties[0].pens[0]}–${r.ties[0].pens[1]} efter straffespark)` : ''}. ${w.id === u.club ? '<b>Pokalen er vores!</b>' : ''}`, w.id === u.club ? 'board' : 'news');
    return;
  }
  cupDraw(k === 0 && cu.byes.length ? win.concat(cu.byes) : win);
  const nf = cu.rounds[k + 1].ties.find(f => f.h === u.club || f.a === u.club);
  if (nf) {
    const o = clubById(nf.h === u.club ? nf.a : nf.h);
    mail(`${cupName()}, lodtrækning: ${cu.names[k + 1]}`, `Vi har trukket <b>${esc(o.name)}</b> (${o.div}. division)${nf.neutral ? ' i finalen, på neutral bane' : nf.h === u.club ? ' på hjemmebane' : ' på udebane'}. Kampen spilles midt i uge ${cu.weeks[k + 1]}.`, 'news');
  } else if (mine && k === cu.rounds.length - 2) { /* we went out this round: the loss was mailed with the result */ }
}
/* after one of our cup ties: the rest of the round, a little recovery before the weekend, back to the hub */
function cupAfterMatch() {
  const cu = S.cup, k = cu.weeks.indexOf(S.week);
  playCupRound(S.week);
  const u = U();
  for (const p of clubPlayers(u.club)) p.fit = clamp(p.fit + 14 + u.staff.fitness.r * 0.5, 0, 100);
  return k;
}
/* how far we got this season, in words */
function cupRun() {
  const cu = S.cup; if (!cu) return null;
  const u = S.u.club;
  if (cu.winner === u) return 'Vinder';
  for (let k = cu.rounds.length - 1; k >= 0; k--) {
    const f = cu.rounds[k].ties.find(t => t.h === u || t.a === u);
    if (f) return f.hg == null ? `I ${cupDef(cu.names[k])}` : cupWinner(f) === u ? (k === cu.names.length - 1 ? 'Vinder' : `Videre til ${cupDef(cu.names[k + 1])}`) : k === cu.names.length - 1 ? 'Tabt finale' : `Ude i ${cupDef(cu.names[k])}`;
  }
  return cu.byes.includes(u) ? 'Oversidder, direkte i ' + cupDef(cu.names[1]) : null;
}

/* ---------- the youth academy ----------
   Every summer the academy puts forward a group of 15- to 17-year-olds. You meet them in pre-season and choose who
   gets a youth contract (a few places each year); the rest leave, and some turn up later as free agents. The youth
   coach rates each prospect, more reliably the better he is. The academy's level (1-5, upgraded for a fee and paid for
   every week) means more and better prospects, more places, and faster development for players aged 19 and under. */
const academyLv = () => (S.u && S.u.academy) || 1;
const ACADEMY_COST = [0, 350000, 750000, 1300000, 2100000]; // to go from level n to n + 1
const academyUpkeep = lv => 900 + lv * 900;
// Upgrades add fixed dates without moving or repeating visits already on the calendar.
function academyDates(lv=academyLv()){
  return [.5,.25,.75,.875].slice(0,lv-1).map(f=>Math.round(seasonWeeks()*f)).sort((a,b)=>a-b);
}
function academyNext(){
  const w=academyDates().find(w=>w>S.week);
  return w?'Næste talentbesøg i uge '+w:'Næste ungdomsoptag ved sæsonstart';
}
function academyVisit(){
  const u=U();
  if(u.intake?.extra && S.week>u.intake.until)closeIntake();
  if(u.intake || u.sacked || !academyDates().includes(S.week))return;
  const I=genIntake(true);
  mail('To nye talenter på besøg',`Du kan skrive kontrakt med én af dem til og med uge ${I.until}. Mød dem under Kontor → Ungdomsakademi.`,'staff');
}
function genIntake(extra=false) {
  const u = U(), c = myClub(), ys = u.staff.youth.r, lv = academyLv(), n = 3 + lv + (ys >= 14 ? 1 : 0), ps = [];
  let area=extra?0:u.region||0;
  if(c.balance<[0,40000,90000][area]) area=0;
  if(!extra&&!area&&u.region)mail('Lokalt ungdomsoptag','Saldoen rakte kun til lokal rekruttering.','staff');
  if(area)book('exp','Talentjagt',-[0,40000,90000][area]);
  for (let k = 0; k < (extra?2:n+(area===1?2:0)); k++) {
    const p = genPlayer(pick(['GK', 'DF', 'DF', 'MF', 'MF', 'MF', 'FW', 'FW']), 23 + c.rep * 0.22 + ys * 0.5 + lv * 2 + rf(-5, 4), ri(15, 17), area===2 ? foreignOrigin() : S.nation);
    let pot = ovr(p) + ri(8, 18) + Math.round(ys * 0.8 + lv * 2.2 + rf(-5, 6));
    if (rnd() < 0.03 + lv * 0.025) { pot += ri(8, 14); p.golden = true; }
    if(area===2) {
      pot+=ri(-9,16);
    }
    p.pot = clamp(pot, ovr(p) + 4, 95); p.club = null; p.wage = 100 + lv * 40; p.contract = 3;
    ps.push(p);
  }
  ps.sort((a, b) => youthEst(b) - youthEst(a));
  u.intake = { s:S.season, ps, places:extra?1:2+Math.ceil(lv/2), signed:[], extra,
    until:extra?Math.min(seasonWeeks(),S.week+1):0 };
  return u.intake;
}
/* the youth coach's estimate of a prospect's potential: off by up to ±12 from a poor coach, ±2 from the best */
function youthEst(p) { const r = U().staff.youth.r, seed = ((p.id * 7919) % 97) / 97 - 0.5; return p.pot + seed * (20 - r) * 1.3; }
function youthVerdict(p) {
  const e = youthEst(p);
  return e >= 84 ? 'Kan blive noget helt særligt' : e >= 76 ? 'En fremtidig fast mand på førsteholdet' : e >= 68 ? 'Bør blive en solid professionel' : e >= 60 ? 'En til truppen en dag' : 'Et langskud';
}
function signYouth(id) {
  const u = U(), I = u.intake; if (!I) return false;
  const p = I.ps.find(x => x.id === id); if (!p || I.signed.includes(id) || I.signed.length >= I.places) return false;
  p.club = u.club; p.academyClub = u.club; p.contract = 3; S.players[p.id] = p; u.known[p.id] = 100; I.signed.push(id);
  return true;
}
function unsignYouth(id) {
  const u = U(), I = u.intake; if (!I || I.extra || !I.signed.includes(id)) return false;
  const p = S.players[id]; if (p && p.apps) return false;
  delete S.players[id]; I.signed = I.signed.filter(x => x !== id); const q = I.ps.find(x => x.id === id); if (q) { q.club = null; delete q.academyClub; }
  return true;
}
/* pre-season is over: whoever wasn't signed leaves (some go on the free-agent list) */
function closeIntake() {
  const u = U(), I = u.intake; if (!I) return;
  const left = I.ps.filter(p => !I.signed.includes(p.id));
  for (const p of left) if (!I.extra && rnd() < 0.45) { p.club = null; p.contract = 0; S.players[p.id] = p; }
  manager().kids+=I.signed.length;
  if (!I.extra && I.signed.length) mail('Ungdomsoptag: kontrakter underskrevet', `${I.signed.map(id => P(id) ? esc(fullname(P(id))) + ' (' + POS_N[P(id).pos] + ')' : '').filter(Boolean).join(', ')} kommer i truppen på ungdomskontrakt.`, 'staff');
  if (left.length) mail('Ungdomsoptag: ikke tilbudt kontrakt', `${left.length} ${left.length > 1 ? 'talenter' : 'talent'} fra akademiet fik ikke tilbudt kontrakt og har forladt klubben.`, 'staff');
  u.intake = null;
}

/* ---------- board ---------- */
function repRank(c) { return S.clubs.filter(x => x.div === c.div && x.rep > c.rep).length + 1; }
function objectiveFor(c) {
  return objectiveByRank(c.div,repRank(c),divSize(),isSplit());
}
function objectiveByRank(div,r,n,split) {
  const half = split ? n / 2 : 5;
  if (div === 2) return r <= 2 ? { kind: 'promo', pos: 2 } : r <= 6 ? { kind: 'top', pos: half } : { kind: 'mid', pos: n - 3 };
  return r <= 2 ? { kind: 'title', pos: 1 } : r <= 5 ? { kind: 'top', pos: 4 } : r <= 8 && split ? { kind: 'top', pos: half } : { kind: 'survive', pos: n - 2 };
}
function objectiveText(o) {
  return { promo: 'rykke op (top 2)', top: `slutte i top ${o.pos}`, mid: `slutte sikkert midt i tabellen (nr. ${o.pos} eller bedre)`, title: 'vinde ligaen', survive: `undgå nedrykning (nr. ${o.pos} eller bedre)` }[o.kind];
}
function confLabel(v) { return v >= 80 ? 'Begejstret' : v >= 62 ? 'Tilfreds' : v >= 45 ? 'Rolig' : v >= 30 ? 'Urolig' : v >= 15 ? 'Vred' : 'På kanten'; }

/* ---------- inbox ---------- */
function mail(title, body, type = 'news', data = null) {
  S.inbox.unshift({ id: S.uid++, s: S.season, w: S.week, title, body, type, data, read: false });
  if (S.inbox.length > 80) S.inbox.length = 80;
}

/* ---------- finances ---------- */
function wageBill() { return Math.round(clubPlayers(S.u.club).reduce((s, p) => s + wageShare(p), 0) + loansOut().reduce((s, p) => s + wageShare(p), 0)); }
function staffBill() { return Object.values(S.u.staff).reduce((s, x) => s + (x ? x.wage : 0), 0); }
function sponsorWeekly(c) { return Math.round((c.div === 1 ? 12000 : 6000) + c.rep * (c.div === 1 ? 220 : 120)); }
/* stewards, pitch, power and upkeep: paid every week for every seat, full or empty */
const SEAT_COST = 1.6;
function stadiumWeekly(c) { return Math.round(c.cap * SEAT_COST); }
/* a good season makes the squad dearer: our own players ask for more in the year after it.
   It is added to the wage his level is worth, not to his current wage, so it doesn't pile up title after title. */
function successPay() {
  const l = U().seasons.at(-1);
  if (!l || l.season !== S.season - 1) return 0;
  return l.pos === 1 ? 0.2 : l.pos <= 3 ? 0.1 : 0;
}
/* what a club of this size can normally spend; other clubs' balances are pulled halfway there each summer */
function clubBudget(c) { return c.div === 1 ? 2e6 + c.rep * 6e4 : 8e5 + c.rep * 2.5e4; }
function attendance(c, price) {
  const t = table(c.div); const pos = t.findIndex(r => r.id === c.id) + 1;
  let demand = 0.45 + c.rep / 220 + (divSize() - pos) * 0.011 + (c.div === 1 ? 0.08 : 0);
  demand *= Math.pow(18 / price, c.div === 1 ? 0.7 : 0.9);
  return Math.round(clamp(demand, 0.1, 1) * c.cap);
}
function logBalance() { const u = U(); u.balHist.push({ s: S.season, w: S.week, b: myClub().balance }); if (u.balHist.length > 80) u.balHist.shift(); }
function book(kind, label, amt) {
  const u = U(); let row = u.ledger.find(r => r.s === S.season && r.w === S.week);
  if (!row) { row = { s: S.season, w: S.week, items: [] }; u.ledger.push(row); if (u.ledger.length > 30) u.ledger.shift(); }
  row.items.push({ kind, label, amt });
  myClub().balance += amt;
}

/* ---------- transfers ---------- */
function knowledge(p) { if (isMine(p) || (p.loan && p.loan.from === S.u.club)) return 100; return S.u.known[p.id] ?? (p.club != null && clubById(p.club).div === myClub().div ? 30 : 15); }
function fuzz(p) {
  const k = knowledge(p), err = Math.round((100 - k) / 100 * (6 - S.u.staff.scout.r / 5));
  const seed = (p.id * 9301 + 49297) % 233280 / 233280;
  const o = ovr(p); const off = Math.round((seed - 0.5) * err * 3);
  return { k, err, lo: clamp(o - err * 3 + off, 1, 99), hi: clamp(o + err * 3 + off, 1, 99) };
}
function squadRank(p) { if (p.club == null) return 99; const mates = clubPlayers(p.club).filter(x => x.pos === p.pos).sort((a, b) => ovr(b) - ovr(a)); return mates.indexOf(p) + 1; }
function askingPrice(p) {
  if (p.club == null) return 0;
  let v = value(p);
  const r = squadRank(p), need = { GK: 1, DF: 4, MF: 4, FW: 2 }[p.pos];
  v *= r <= need ? 1.45 : 1.1;
  if (p.contract <= 1) v *= 0.75;
  if (p.listed) v *= 0.85;
  return Math.round(v / 5000) * 5000;
}
function wageDemand(p) {
  const c = myClub();
  let w = wageFor(p);
  const from = p.club != null ? clubById(p.club) : null;
  if (from) w = Math.max(w, p.wage * 1.15);
  const repGap = from ? (from.rep - c.rep) / 100 : -0.05;
  w *= 1 + repGap * 1.4;
  if (isMine(p) || (p.loan && p.loan.from === S.u.club)) { w = Math.max(p.wage, wageFor(p) * (1 + successPay())) * (p.trait === 'Loyal' ? 0.95 : 1.05) * (p.morale < 40 ? 1.2 : 1); }
  return Math.round(w / 25) * 25;
}
function willJoin(p) {
  if (p.club == null) return true;
  const from = clubById(p.club), c = myClub();
  const gap = from.rep - c.rep + (from.div < c.div ? 15 : 0);
  if (gap > 18 && p.trait !== 'Loyal') return false;
  if (p.trait === 'Ambitious' && gap > 4) return false;
  return true;
}
function transfer(p, toClub, fee) {
  const from = p.club;
  if(from===U().club || toClub===U().club) manager().fees=Math.max(manager().fees,fee||0);
  settleSale(p,from,toClub,fee);
  if (from != null && from !== S.u.club) clubById(from).balance += fee;
  if (toClub != null && toClub !== S.u.club) clubById(toClub).balance -= fee;
  if (from===U().club || toClub===U().club) p.transferred=true;
  p.club = toClub; p.listed = false; p.morale = clamp(p.morale + 8, 0, 100); p.form = [];
  if (from === S.u.club) { const u = U(); u.xi = u.xi.map(id => (id === p.id ? null : id)); u.bench = u.bench.filter(id => id !== p.id); u.scoutQ = u.scoutQ.filter(id => id !== p.id); }
  if (toClub === S.u.club) S.u.known[p.id] = 100;
}
function release(p) {
  const comp = p.wage * 8 * Math.max(1, p.contract);
  book('exp', 'Ophævet kontrakt: ' + pname(p), -comp);
  transfer(p, null, 0); p.contract = 0;
  return comp;
}

/* ---------- loans ----------
   A loan moves a player to the borrowing club until the end of the season; p.loan remembers the parent club.
   pct is the share of his wage the borrower pays; the parent pays the rest. */
const LOAN_IN_MAX = 4, LOAN_OUT_MAX = 6, LOANC = new Map();
const onLoan = p => !!(p && p.loan);
const loansIn = () => clubPlayers(S.u.club).filter(p => p.loan);
const loansOut = () => Object.values(S.players).filter(p => p.loan && p.loan.from === S.u.club);
/* what we pay for a player this week: loanees in at their agreed share, our men out on loan for the rest */
function wageShare(p) { return p.loan ? (p.club === S.u.club ? p.loan.pct : 1 - p.loan.pct) * p.wage : p.wage; }
const NEED = { GK: 1, DF: 4, MF: 4, FW: 2 };
/* would the player get games at club cid? pick that club's team with him in the squad, as fit as everyone else */
function roleAt(p, cid) {
  const form = cid === S.u.club ? S.u.tac.formation : clubById(cid).formation;
  const me = { ...p, fit: 100, inj: 0, ban: 0 }, pool = clubPlayers(cid).filter(x => x.id !== p.id).map(x => ({ ...x, fit: 100, inj: 0, ban: 0 }));
  const r = bestXI([...pool, me], form);
  return r.xi.includes(p.id) ? 'starter' : r.bench.slice(0, 5).includes(p.id) ? 'rotation' : 'backup';
}
const isRegular = p => p.club != null && clubLineup(p.club).lineup.some(x => x.p.id === p.id);
const LOAN_ROLE = { starter: 'Fast mand', rotation: 'På bænken', backup: 'Reserve' };
/* the terms another club wants for lending us one of their players, or why they won't */
function loanTerms(p) {
  if (clubById(p.club)?.country) return { no: 'Udenlandske klubber sælger kun spillere.' };
  const key = `t${p.id}|${S.season}|${S.week}|${p.club}|${loansIn().length}|${myClub().balance > 0}`;
  if (!LOANC.has(key)) { if (LOANC.size > 400) LOANC.clear(); LOANC.set(key, loanTerms0(p)); }
  return LOANC.get(key);
}
function loanTerms0(p) {
  const u = U(), c = myClub();
  if (p.club == null) return { no: 'Han er klubløs: tilbyd ham en kontrakt i stedet.' };
  if (p.club === u.club) return { no: 'Han spiller allerede for os.' };
  if (p.loan) return { no: `Han er allerede udlejet til ${clubById(p.club).name}.` };
  const from = clubById(p.club), rank = squadRank(p), need = NEED[p.pos];
  if (loansIn().length >= LOAN_IN_MAX) return { no: `Vi kan højst have ${LOAN_IN_MAX} lejede spillere ad gangen.` };
  if (clubPlayers(from.id).length < 18) return { no: `${from.name} har en tynd trup og skal bruge alle spillere.` };
  const reg = isRegular(p) || rank <= need;
  if (reg) return { no: `${from.name} vil ikke udleje en fast mand fra førsteholdet.` };
  if (from.rep - c.rep > 30 && p.age > 23) return { no: `${pname(p)} vil ikke så langt ned i niveau.` };
  // will he play? clubs want their players to get games
  const role = roleAt(p, u.club);
  if (role === 'backup' && p.age <= 23) return { no: `${from.name} vil have ham til at spille hver uge. Hos os ville han være reserve.`, role };
  // bigger clubs lending a youngster to a smaller one pay part of his wage; nobody pays the fee for a kid
  const gap = clamp((from.rep - c.rep) / 40, 0, 1), young = p.age <= 21;
  const pct = clamp(Math.round((1 - gap * (young ? 0.5 : 0.25) - (role === 'starter' ? 0.1 : 0)) * 20) / 20, 0.4, 1);
  const fee = young ? 0 : Math.round(value(p) * (reg ? 0.08 : 0.04) / 5000) * 5000;
  return { pct, fee, role, from: from.id };
}
function loanIn(p, t) {
  const u = U();
  if (t.fee) book('exp', 'Lejegebyr: ' + pname(p), -t.fee), clubById(t.from).balance += t.fee;
  p.loan = { from: p.club, pct: t.pct, s: S.season, wk: S.week, apps: 0, gls: 0, rsum: 0, wks: 0 };
  p.club = u.club; p.listed = false; p.form = []; u.known[p.id] = 100;
  p.morale = clamp(p.morale + (t.role === 'backup' ? -4 : 6), 0, 100);
  u.scoutQ = u.scoutQ.filter(id => id !== p.id);
}
/* clubs that would take one of our players on loan, best home for his development first */
function loanSuitors(p) {
  const c = myClub(), key = `${p.id}|${S.season}|${S.week}|${p.club}|${loansOut().length}`;
  if (p.age > 30) return [];
  // team selection has a random element: one answer per player per week, so the dialog and the click agree
  if (LOANC.has(key)) return LOANC.get(key);
  if (LOANC.size > 400) LOANC.clear();
  const r = S.clubs.filter(x => x.id !== c.id && clubPlayers(x.id).length < 26)
    .map(x => {
      const role = roleAt(p, x.id);
      if (role === 'backup') return null;
      // a club pays more of his wage the more they need him and the smaller we are compared with them
      const pct = clamp(Math.round((0.55 + (role === 'starter' ? 0.25 : 0) + (x.rep - c.rep) / 120 + (p.age <= 21 ? -0.05 : 0.05)) * 20) / 20, 0.3, 1);
      return { id: x.id, role, pct, score: (role === 'starter' ? 2 : 1) + x.rep / 100 - (x.div - 1) * 0.4 + ((p.id * 31 + x.id * 17) % 10) / 25 };
    }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 4);
  LOANC.set(key, r); return r;
}
function loanOut(p, s) {
  const u = U();
  u.xi = u.xi.map(id => (id === p.id ? null : id)); u.bench = u.bench.filter(id => id !== p.id);
  p.loan = { from: u.club, pct: s.pct, s: S.season, wk: S.week, apps: 0, gls: 0, rsum: 0, wks: 0, role: s.role };
  p.club = s.id; p.listed = false; p.form = [];
  p.morale = clamp(p.morale + (s.role === 'starter' ? 8 : 3), 0, 100);
}
/* the loan ends: back to the parent club */
function endLoan(p) {
  if (!p.loan) return;
  const u = U(), from = p.loan.from;
  if (p.club === u.club) { u.xi = u.xi.map(id => (id === p.id ? null : id)); u.bench = u.bench.filter(id => id !== p.id); }
  p.club = from; p.listed = false; p.form = [];
  delete p.loan;
}
const canRecall = p => p.loan && p.loan.from === S.u.club && p.loan.wks >= 4;
/* every week a loaned-out player develops with his games; a report every eight weeks */
function loanWeek() {
  const u = U();
  for (const p of Object.values(S.players)) {
    if (!p.loan) continue;
    p.loan.wks++;
    if (p.loan.from !== u.club) continue;
    const o = ovr(p), share = p.loan.apps / Math.max(1, p.loan.wks);
    if (p.age <= 25 && o < p.pot && rnd() < 0.05 * wkScale() * (0.35 + share * 1.1) * (p.age <= 21 ? 1.3 : 1) * clamp((p.pot - o) / 8, 0.3, 1.4)) {
      const k = wpick(KEY[p.pos], k => 21 - p.a[k]);
      if (p.a[k] < 20) { p.a[k]++; u.devLog.unshift({ s: S.season, w: S.week, pid: p.id, k, v: p.a[k], up: true, loan: true }); }
    }
    if (p.loan.wks % 8 === 0) {
      const at = clubById(p.club), avgR = p.loan.apps ? dec(p.loan.rsum / p.loan.apps) : null;
      mail(`Lejerapport: ${fullname(p)}`, `${esc(pname(p))} har spillet <b>${p.loan.apps}</b> kampe på ${p.loan.wks} uger hos ${esc(at.name)}${p.loan.gls ? `, med ${p.loan.gls} mål` : ''}${avgR ? `, i snit ${avgR}` : ''}. ${share >= 0.7 ? 'Han er fast mand der og bliver bedre af det.' : share >= 0.35 ? 'Han får en del kampe.' : 'Han spiller næsten ikke. Du kan kalde ham hjem fra hans profil.'}`, 'staff', { pid: p.id });
    }
  }
}

/* AI interest in my players */
function aiOffers() {
  const mine = clubPlayers(S.u.club);
  if (mine.length <= 16) return;
  for (const p of mine) {
    if (p.loan) continue;
    const chance = p.listed ? 0.35 : (ovr(p) > 60 && rnd() < 0.5 ? 0.035 : 0.008);
    if (rnd() > chance) continue;
    const buyers = S.clubs.filter(c => c.id !== S.u.club && c.balance > value(p) * 0.9 && c.rep >= myClub().rep - 25);
    const b = !buyers.length || rnd() < .3 ? overseasBuyer(p) : pick(buyers);
    if (!b) continue;
    const fee = Math.round(value(p) * rf(p.listed ? 0.75 : 0.9, p.listed ? 1.1 : 1.35) / 5000) * 5000;
    if (S.inbox.some(m => m.type === 'offer' && m.data && m.data.pid === p.id && !m.data.done)) continue;
    if(p.buyout && fee>=p.buyout && b.balance>=p.buyout) {
      const price=p.buyout; book('inc','Frikøb · '+pname(p),price); transfer(p,b.id,price);
      mail('Frikøb · '+fullname(p),esc(b.name)+' har betalt klausulen på '+money(price)+'.','contract'); continue;
    }
    mail(`Bud på ${fullname(p)}`, `${esc(b.name)} har budt <b>${money(fee)}</b> for ${esc(fullname(p))} (${POS_N[p.pos]}, ${p.age} år). Vi vurderer ham til omkring ${money(value(p))}.`, 'offer', { pid: p.id, club: b.id, fee, done: false, wk: S.week, s: S.season });
  }
}
/* AI clubs shuffle squads a little */
function aiTransfers() {
  const r=S.rival; S.rival=null;
  if(r && r.buyer!==U().club && r.from!==U().club && P(r.id)?.club===r.from && !P(r.id).loan && clubById(r.buyer).balance>=r.fee) {
    const p=P(r.id); transfer(p,r.buyer,r.fee); p.wage=wageFor(p); p.contract=3;
  }
  if (rnd() > 0.35) return;
  const buyer = pick(S.clubs.filter(c => c.id !== S.u.club));
  const pos = pick(['DF', 'MF', 'FW', 'MF', 'GK']);
  const mine = clubPlayers(buyer.id).filter(p => p.pos === pos && !p.loan);
  const worst = mine.sort((a, b) => ovr(a) - ovr(b))[0];
  const target = Object.values(S.players).filter(p => !clubById(p.club)?.country && p.pos === pos && p.club !== buyer.id && p.club !== S.u.club && !p.loan && (!worst || ovr(p) > ovr(worst) + 2) && askingPrice(p) < buyer.balance * 0.35)
    .sort(() => rnd() - 0.5)[0];
  if (!target) return;
  const fee = askingPrice(target), from = target.club;
  if(S.week<seasonWeeks() && U().watch?.[target.id]) {
    mail('Bud på '+fullname(target),esc(buyer.name)+' byder '+money(fee)+'. Du har denne uge til at byde.','staff');
    S.rival={id:target.id,buyer:buyer.id,from,fee}; return;
  }
  transfer(target, buyer.id, fee); target.wage = wageFor(target); target.contract = ri(2, 4);
  if (worst && clubPlayers(buyer.id).length > 23) { transfer(worst, null, 0); worst.contract = 0; }
  if (from != null) {
    const seller = clubById(from);
    if (clubPlayers(from).filter(p => p.pos === pos).length < 2) { const r = genPlayer(pos, 26 + seller.rep * 0.45, ri(18, 22)); r.club = from; S.players[r.id] = r; }
  }
  S.news.unshift(`${fullname(target)} skifter til ${buyer.name}${from != null ? ' fra ' + clubById(from).name : ''}${fee ? ' for ' + money(fee) : ' på en fri transfer'}.`);
  if (S.news.length > 30) S.news.length = 30;
}

/* ---------- staff ---------- */
function refreshStaffMarket() {
  const c = myClub(); S.staffMarket = [];
  for (const role in STAFF_ROLES) for (let k = 0; k < 2; k++) S.staffMarket.push(genStaff(role, 3 + c.rep / 7 + rf(-2, 5)));
}
function hireStaff(id) {
  const s = S.staffMarket.find(x => x.id === id); if (!s) return;
  const u = U(); const old = u.staff[s.role];
  const comp = old ? old.wage * 6 : 0;
  if (comp) book('exp', 'Fratrædelse: ' + old.fn + ' ' + old.ln, -comp);
  u.staff[s.role] = s; S.staffMarket = S.staffMarket.filter(x => x.id !== id);
  if (old) S.staffMarket.push(old);
  mail('Ny ' + STAFF_ROLES[s.role][0].toLowerCase(), `${esc(s.fn + ' ' + s.ln)} er kommet med i staben.${comp ? ' ' + esc(old.fn + ' ' + old.ln) + ' stopper og får ' + money(comp) + ' i fratrædelse.' : ''}`, 'staff');
}

/* ---------- training & development ---------- */
const FOCUS = {
  balanced: ['Alsidig', 'Lidt af det hele.', ATTR],
  attack: ['Offensiv', 'Afslutninger, afleveringer og dribling.', ['sho', 'pas', 'dri']],
  defence: ['Defensiv', 'Tackling, organisation og målmandsspil.', ['tac', 'gk', 'phy']],
  fitness: ['Fysisk', 'Fart og styrke; spillerne restituerer hurtigere.', ['pac', 'phy']],
  tactical: ['Taktisk', 'Øvelser i dit system. Øger fortroligheden.', []],
  rest: ['Hvile', 'Lette træningspas. Bedste restitution, lidt udvikling.', []]
};
/* ---------- training cards ----------
   Cards are earned from the week's training and from matches, and played on a player to improve him.
   Tiers: 1 bronze, 2 silver, 3 gold. Attribute cards only work while a player is below his potential. */
const CARD_T = {
  attr: { n: k => ATTR_N[k], val: v => '+' + v },
  wild: { n: () => 'Valgfri evne', val: v => '+' + v },
  fit: { n: () => 'Friske ben', val: v => '+' + [30, 60, 100][v - 1] + '%' },
  mor: { n: () => 'Opmuntring', val: v => '+' + [15, 30, 50][v - 1] },
  pot: { n: () => 'Potentiale', val: v => '+' + v * 2 }
};
const TIER = ['', 'Bronze', 'Sølv', 'Guld'];
function myCards() { const u = U(); return u.cards || (u.cards = []); }
const cardKey = c => `${c.t}|${c.k || ''}|${c.v}`;
function giveCard(t, k, v, why) {
  const u = U(); u.cardSeq = (u.cardSeq || 0) + 1;
  const c = { id: u.cardSeq, t, k: k || null, v, why };
  myCards().push(c); (u.newCards || (u.newCards = [])).push(c);
  return c;
}
function rollTier(bonus = 0) { const r = rnd(); return r < 0.05 + bonus ? 3 : r < 0.27 + bonus * 2 ? 2 : 1; }
function trainingCards(cardWon = false) {
  if (cardWon) return;
  if (S.week === seasonWeeks()) return giveCard('wild', null, 2, 'Sæsonafslutning');
  const u = U(), f = FOCUS[u.train.focus], st = u.staff;
  const coach = (st.attack.r + st.defence.r + st.fitness.r) / 3;
  const rest = u.train.focus === 'rest';
  u.tAcc = (u.tAcc || 0) + (rest ? 0.25 : [0.2, 0.35, 0.5][u.train.int ?? 1]) * wkScale();
  if (u.tAcc < 1) return;
  u.tAcc--;
  if (rest) return giveCard('fit', null, rollTier(), 'Hvileuge');
  if (rnd() < 0.08 + coach / 500) return giveCard('pot', null, rollTier(), 'Gennembrud i træningen');
  if (u.train.focus === 'tactical') return giveCard('wild', null, 1, 'Taktiske øvelser');
  return giveCard('attr', pick(f[2]), rollTier(coach / 400), `Træning · ${f[0]}`);
}
function matchCards(res, motmMine, challengeCard) {
  // One shared slot for the challenge, match, season finale and training.
  if (challengeCard) return true;
  if (motmMine && rnd() < 0.10) return giveCard('wild', null, rollTier(), 'Kampens spiller');
  if (res.gf > res.ga && rnd() < 0.20) return giveCard('attr', pick(['pac', 'sho', 'pas', 'dri', 'tac', 'phy']), rollTier(0.03), 'Sejr');
  if (res.ga === 0 && rnd() < 0.10) return giveCard('attr', pick(['tac', 'gk']), 1, 'Rent bur');
  if (res.gf > 0 && rnd() < 0.06) return giveCard('attr', 'sho', 1, 'Mål i kampen');
  if (rnd() < 0.02) return giveCard('mor', null, rollTier(), 'Fansenes favorit');
}
/* why a card cannot go on a player (null if it can) */
function cardBlock(c, p, k) {
  if (c.t === 'attr' || c.t === 'wild') {
    k = k || c.k;
    if (k === 'gk' && p.pos !== 'GK') return 'Kun for målmænd';
    if (k && p.pos === 'GK' && !['gk', 'phy', 'pas', 'pac'].includes(k)) return 'Ikke for målmænd';
    if (k && p.a[k] >= 20) return 'Allerede 20';
    if (ovr(p) >= p.pot) return 'Har nået sit potentiale: kræver et Potentiale-kort';
  }
  if (c.t === 'fit' && p.fit >= 100) return 'Allerede helt frisk';
  if (c.t === 'mor' && p.morale >= 100) return 'Allerede helt oppe at køre';
  if (c.t === 'pot' && p.pot >= 99) return 'Potentialet er maksimalt';
  return null;
}
function useCard(key, pid, k) {
  const u = U(), L = myCards(), i = L.findIndex(c => cardKey(c) === key), p = P(pid);
  if (i < 0 || !p) return null;
  const c = L[i]; k = k || c.k;
  if (cardBlock(c, p, k)) return null;
  let txt;
  if (c.t === 'attr' || c.t === 'wild') {
    const from = p.a[k]; p.a[k] = Math.min(20, p.a[k] + c.v);
    u.devLog.unshift({ s: S.season, w: S.week, pid: p.id, k, v: p.a[k], up: true });
    txt = `${ATTR_N[k]} ${from} → ${p.a[k]}`;
  } else if (c.t === 'fit') { p.fit = Math.min(100, p.fit + [30, 60, 100][c.v - 1]); txt = `kondition ${Math.round(p.fit)}%`; }
  else if (c.t === 'mor') { p.morale = Math.min(100, p.morale + [15, 30, 50][c.v - 1]); txt = 'moralen er steget'; }
  else { const from = p.pot; p.pot = Math.min(99, p.pot + c.v * 2); txt = `potentiale ${from} → ${p.pot}`; }
  L.splice(i, 1);
  return txt;
}
/* three identical cards make one of the next tier */
function combineCards(key) {
  const L = myCards(), same = L.filter(c => cardKey(c) === key);
  if (same.length < 3 || same[0].v >= 3) return null;
  for (const c of same.slice(0, 3)) L.splice(L.indexOf(c), 1);
  const c = same[0], u = U(); u.cardSeq = (u.cardSeq || 0) + 1;
  const n = { id: u.cardSeq, t: c.t, k: c.k, v: c.v + 1, why: 'Kombineret' };
  L.push(n); return n;
}

function trainWeek(cardWon = false) {
  const u = U(), st = u.staff, f = FOCUS[u.train.focus], int = u.train.int;
  const intM = [0.6, 1, 1.45][int];
  const famGain = u.train.focus === 'tactical' ? 9 * intM : 2;
  u.fam = clamp(u.fam + famGain, 0, 100);
  u.famMap[u.tac.formation] = u.fam;
  for (const p of clubPlayers(u.club)) {
    const recover = { rest: 34, fitness: 30 }[u.train.focus] ?? 24;
    p.fit = clamp(p.fit + (recover - int * 4) * (0.8 + st.fitness.r / 50), 0, 100);
    if (p.inj) {
      p.inj = Math.max(0, p.inj - (rnd() < st.physio.r / 30 ? 2 : 1));
      if (!p.inj) mail(`${fullname(p)} er tilbage i træning`, `${esc(pname(p))} er kommet sig over sin skade.`, 'medical');
      continue;
    }
    // training injuries
    const injP = (0.002 + int * 0.004) * (p.trait === 'Injury prone' ? 2 : 1) * (1.3 - st.physio.r / 30);
    if (rnd() < injP) { p.inj = ri(1, 3); mail(`Skadet i træningen: ${fullname(p)}`, `${esc(pname(p))} fik et slag i træningen og er ude i cirka ${p.inj} ${p.inj > 1 ? 'uger' : 'uge'}.`, 'medical'); continue; }
    if (u.train.focus === 'rest') continue;
    const o = ovr(p);
    if (p.age <= 29 && o < p.pot) {
      let ch = (u.mentor===p.id && p.age<=19 ? 1.5 : 1) * 0.055 * wkScale() * intM * (p.age <= 21 ? 1.4 : p.age <= 24 ? 1.1 : 0.7) * clamp((p.pot - o) / 8, 0.3, 1.4);
      if (p.trait === 'Professional') ch *= 1.3; if (p.trait === 'Lazy') ch *= 0.6;
      if (p.age <= 19) ch *= 1 + (academyLv() - 1) * 0.15;
      if (rnd() < ch) {
        let pool = f[2].length ? f[2] : ATTR;
        pool = pool.filter(k => (p.pos === 'GK') === (k === 'gk') || k === 'phy' || k === 'pas');
        if (!pool.length) pool = KEY[p.pos];
        const k = wpick(pool, k => (KEY[p.pos].includes(k) ? 3 : 1) * (21 - p.a[k]));
        const coach = ['sho', 'pas', 'dri'].includes(k) ? st.attack : ['tac', 'gk'].includes(k) ? st.defence : st.fitness;
        if (p.a[k] < 20 && rnd() < 0.45 + coach.r / 36) {
          p.a[k]++;
          u.devLog.unshift({ s: S.season, w: S.week, pid: p.id, k, v: p.a[k], up: true });
        }
      }
    } else if (p.age >= 31 && rnd() < (p.age - 29) * 0.025 * (p.trait === 'Professional' ? 0.6 : 1)) {
      const k = pick(['pac', 'phy', 'pac', 'dri', 'tac']);
      if (p.a[k] > 1) { p.a[k]--; u.devLog.unshift({ s: S.season, w: S.week, pid: p.id, k, v: p.a[k], up: false }); }
    }
  }
  if (u.devLog.length > 40) u.devLog.length = 40;
  trainingCards(cardWon);
  // AI clubs: familiarity drifts up, fitness recovers
  for (const c of S.clubs) if (c.id !== u.club) c.fam = clamp(c.fam + 3, 0, 92);
  for (const p of Object.values(S.players)) {
    if (p.club === u.club) continue;
    p.fit = clamp(p.fit + 26, 0, 100);
    if (p.inj) p.inj--;
    if (p.club != null && !p.loan && p.age <= 26 && ovr(p) < p.pot && rnd() < 0.05 * wkScale()) { const k = pick(KEY[p.pos]); if (p.a[k] < 20) p.a[k]++; }
  }
}

/* ---------- weekly processing (after the round's matches) ---------- */
function playRound(skipUser) {
  for (const d of [1, 2]) {
    const round = S.fixtures[d][S.week - 1]; if (!round) continue;
    for (const f of round) {
      if (f.hg != null) continue;
      if (skipUser && (f.h === S.u.club || f.a === S.u.club)) continue;
      const r = quickMatch(f.h, f.a);
      f.hg = r.hg; f.ag = r.ag; f.ev = r.ev.map(e => ({ side: e.side, min: e.min, p: e.p }));
      applyMatchToPlayers(r.H.lineup, r.hg, r.ag, r.ev, 'h');
      applyMatchToPlayers(r.A.lineup, r.ag, r.hg, r.ev, 'a');
      // random AI injuries
      for (const L of [r.H, r.A]) for (const { p } of L.lineup) if (rnd() < 0.012) p.inj = ri(1, 5);
      for (const c of [clubById(f.h), clubById(f.a)]) {
        const won = (c.id === f.h ? f.hg - f.ag : f.ag - f.hg);
        c.mentality = won < 0 && rnd() < 0.3 ? 1 : 0;
        if (rnd() < 0.04) { c.formation = pick(Object.keys(FORMATIONS)); c.fam = 55; }
      }
    }
  }
}
function weekFinances(homeGame) {
  const c = myClub(), u = U();
  book('inc', 'Sponsorater', sponsorWeekly(c));
  if (homeGame) { const att = attendance(c, u.ticket); u.lastGate = att; book('inc', `Billetindtægter, netto (${att.toLocaleString('da-DK')} tilskuere)`, Math.round(att * u.ticket * 0.45)); book('inc', 'Kampdag: kiosk og fanshop', Math.round(att * 3.5)); }
  book('exp', 'Spillerlønninger', -wageBill());
  book('exp', 'Lønninger til staben', -staffBill());
  book('exp', 'Stadiondrift', -stadiumWeekly(c));
  book('exp', `Ungdomsakademi (niveau ${academyLv()})`, -academyUpkeep(academyLv()));
  if (u.expand > 0) { u.expand--; if (!u.expand) { c.cap += 2500; u.newStand=true; mail('Tribuneudvidelsen er færdig', `Stadion har nu plads til ${c.cap.toLocaleString('da-DK')}.`, 'board'); } }
  // AI balances drift
  for (const x of S.clubs) if (x.id !== c.id) x.balance += sponsorWeekly(x) * 0.25 + rf(-5000, 8000);
}
function scoutWeek() {
  const u = U(), r = u.staff.scout.r;
  const q = u.scoutQ.slice(0, 1 + Math.floor(r / 8));
  for (const id of q) {
    const p = P(id); if (!p) continue;
    u.known[id] = clamp((u.known[id] ?? knowledge(p)) + 30 + r * 2.2, 0, 100);
    if (u.known[id] >= 100) {
      u.scoutQ = u.scoutQ.filter(x => x !== id);
      const f = fuzz(p);
      mail(`Spejderrapport: ${fullname(p)}`, `${esc(u.staff.scout.fn + ' ' + u.staff.scout.ln)}: “${esc(pname(p))} er en ${p.age}-årig ${POS_LONG[p.pos].toLowerCase()} på et niveau omkring ${f.lo}${f.hi !== f.lo ? '–' + f.hi : ''}. ${p.pot - ovr(p) > 10 ? 'Der er et ægte potentiale.' : p.pot - ovr(p) > 4 ? 'Han kan stadig blive bedre.' : 'Det, man ser, er det, man får.'}${p.trait ? ' Type: ' + TRAIT_N[p.trait].toLowerCase() + '.' : ''} Hans klub vil nok have omkring ${money(askingPrice(p))}.”`, 'scout', { pid: id });
    }
  }
}
function boardWeek(result) {
  const u = U(), c = myClub();
  if (result) {
    const opp = clubById(result.opp);
    const exp = clamp(0.5 + (c.rep - opp.rep) / 60 + (result.home ? 0.08 : -0.08), 0.1, 0.9);
    const got = result.gf > result.ga ? 1 : result.gf === result.ga ? 0.45 : 0;
    u.conf = clamp(u.conf + (got - exp) * 9, 0, 100);
  }
  if (c.balance < 0) u.conf = clamp(u.conf - 2, 0, 100);
  const pos = posOf(c.id);
  if (S.week >= 6) u.conf = clamp(u.conf + (u.objective.pos - pos) * 0.25, 0, 100);
  if (u.conf <= 3 && S.week >= 5) u.sacked = true;
}
function processWeek(userResult) {
  const homeGame = userResult ? userResult.home : false;
  staffWeek(); trainWeek(userResult?.cardWon); academyWeek();
  weekFinances(homeGame);
  scoutWeek();
  loanWeek();
  playerTalks();
  aiOffers();
  aiTransfers(); recruitWeek();
  boardWeek(userResult); staffCards();
  for (const p of clubPlayers(S.u.club)) {
    const inXI = S.u.xi.includes(p.id);
    if (!inXI && ovr(p) > avg(clubPlayers(S.u.club).map(ovr)) + 3) p.morale = clamp(p.morale - 2, 0, 100);
    p.morale += (65 - p.morale) * 0.05;
  }
  // expire offers
  for (const m of S.inbox) if (m.type === 'offer' && m.data && !m.data.done && (S.week - m.data.wk >= 2 || m.data.s !== S.season)) { m.data.done = true; m.data.expired = true; }
  logBalance();
}

/* ---------- season end ---------- */
function endSeason() {
  if(U().intake?.extra)closeIntake();
  const u = U(), c = myClub();
  // a cup that isn't finished (say, a save from mid-season) is played out
  if (S.cup && S.cup.s === S.season) for (let g = 0; g < 8 && S.cup.winner == null; g++) playCupRound(S.cup.weeks[S.cup.rounds.length - 1]);
  const t1 = table(1), t2 = table(2);
  const myT = c.div === 1 ? t1 : t2; const pos = myT.findIndex(r => r.id === c.id) + 1;
  const prize = Math.round((c.div === 1 ? 800000 : 200000) * (1 - (pos - 1) / (myT.length + 2)));
  book('inc', 'Præmiepenge fra ligaen', prize);
  const tv = c.div === 1 ? 900000 : 150000; book('inc', 'TV-penge', tv);
  const relegated = t1.slice(-2).map(r => r.id), promoted = t2.slice(0, 2).map(r => r.id);
  const champs = [t1[0].id, t2[0].id];
  const met = pos <= u.objective.pos;
  const cupW = S.cup && S.cup.s === S.season && S.cup.winner != null ? clubById(S.cup.winner).name : null;
  const summary = { season: S.season, div: c.div, pos, objective: objectiveText(u.objective), met, champs, promoted, relegated, prize, tv, top: topScorers(c.div)[0], cupW, cupRun: S.cup && S.cup.s === S.season ? cupRun() : null };
  u.conf = clamp(u.conf + (u.objective.pos - pos) * 6 + (met ? 10 : -12), 0, 100);
  if (relegated.includes(c.id) && u.objective.kind !== 'survive') u.conf -= 20;
  if (u.conf < 12) u.sacked = true;
  for(const team of S.clubs){
    const prizes=seasonHonours(team);
    if(team.id===c.id)summary.prizes=prizes;
  }
  academySummer(); internationalSeason(t1); careerSeason(summary); payPromotions(promoted);
  relegated.forEach(id => { const x = clubById(id); x.div = 2; x.rep = Math.max(30, x.rep - 6); });
  promoted.forEach(id => { const x = clubById(id); x.div = 1; x.rep += 6; x.balance += 600000; });
  if (champs.includes(c.id)) c.rep += 3;
  u.seasons.push({ season: S.season, div: summary.div, pos, met, cup: summary.cupRun });
  S.history.push({ season: S.season, champ1: clubById(t1[0].id).name, champ2: clubById(t2[0].id).name, cup: cupW });
  promisesSeasonEnd();
  // a few clubs change coach, and with him their style
  for (const x of S.clubs) if (x.id !== u.club && rnd() < 0.15) { clubStyle(x); x.press = ri(0, 2); x.style = ri(0, 2); x.width = ri(0, 2); }
  // loans end with the season: everyone goes back to his parent club
  const loans = { back: [], gone: [] };
  for (const p of Object.values(S.players)) if (p.loan) {
    if (p.loan.from === u.club) loans.back.push(`${fullname(p)} (${p.loan.apps} kampe hos ${clubById(p.club).name})`);
    else if (p.club === u.club) loans.gone.push(`${fullname(p)} til ${clubById(p.loan.from).name}`);
    endLoan(p);
  }
  summary.loans = loans;
  // players: age, contracts, retirement
  const leaving = [];
  for (const p of Object.values(S.players)) {
    p.age++; p.apps = 0; p.gls = 0; p.ast = 0; p.rsum = 0; p.yc = 0; p.ban = 0; p.cgls = 0;
    if (p.age >= 31) for (const k of ATTR) if (rnd() < (p.age - 30) * 0.07 * (p.trait === 'Professional' ? 0.6 : 1)) p.a[k] = Math.max(1, p.a[k] - 1);
    p.pot = Math.max(p.pot, ovr(p));
    if (p.age >= 34 && rnd() < (p.age - 33) * 0.3) { if (p.club === u.club) leaving.push(fullname(p) + ' (stopper karrieren)'); delete S.players[p.id]; continue; }
    if (p.club != null) {
      p.contract--;
      if (p.contract <= 0) {
        if (p.club === u.club) { leaving.push(fullname(p) + ' (kontrakten udløb)'); transfer(p, null, 0); p.contract = 0; }
        else if (rnd() < 0.7) { p.contract = ri(1, 3); p.wage = wageFor(p); }
        else { transfer(p, null, 0); p.contract = 0; }
      }
    } else if (rnd() < 0.25) delete S.players[p.id];
  }
  // refill AI squads
  for (const x of S.clubs) if (x.id !== u.club) {
    const plan = { GK: 2, DF: 6, MF: 6, FW: 4 };
    for (const pos in plan) {
      let have = clubPlayers(x.id).filter(p => p.pos === pos).length;
      while (have < plan[pos]) {
        const fa = Object.values(S.players).filter(p => p.club == null && p.pos === pos && ovr(p) > 22 + x.rep * 0.45).sort((a, b) => ovr(b) - ovr(a))[0];
        const p = fa && rnd() < 0.5 ? fa : genPlayer(pos, 24 + x.rep * 0.48 + rf(-6, 4), ri(18, 27));
        if (!S.players[p.id]) S.players[p.id] = p;
        p.club = x.id; p.contract = ri(1, 4); p.wage = wageFor(p); have++;
      }
    }
  }
  // new free agents
  for (let k = 0; k < 15; k++) { const p = genPlayer(pick(['GK', 'DF', 'MF', 'FW']), rf(36, 60), ri(19, 33)); p.contract = 0; S.players[p.id] = p; }
  // youth intake: the prospects wait at the academy for your decision
  summary.leaving = leaving; summary.youth = [];
  for (const p of clubPlayers(u.club)) if (p.contract === 1) mail(`Kontrakt: ${fullname(p)}`, `${esc(pname(p))} går ind i det sidste år af sin kontrakt. Tilbyd ham en ny aftale fra hans profil, ellers forlader han klubben gratis til sommer.`, 'contract', { pid: p.id });
  S.season++; S.week = 0; growDivisions(); makeFixtures(); makeCup();
  for (const x of S.clubs) {
    x.fam = Math.max(60, x.fam - 10);
    if (x.id !== u.club) x.balance = Math.round((x.balance + clubBudget(x)) / 2);
    x.balance = Math.max(x.balance, 200000);
  }
  u.fam = Math.max(50, u.fam - 10);
  for (const f in u.famMap) u.famMap[f] = Math.max(35, u.famMap[f] - 10);
  u.famMap[u.tac.formation] = u.fam;
  u.objective = objectiveFor(c);
  refreshStaffMarket();
  mail(`Sæson ${S.season}: bestyrelsens forventninger`, `Bestyrelsen forventer, at du vil <b>${objectiveText(u.objective)}</b> i ${c.div}. division.`, 'board');
  { const I = genIntake(); summary.intake = I.ps.length; mail('Ungdomsoptag', `Akademiet har ${I.ps.length} nye talenter. Tilbyd ungdomskontrakt til op til ${I.places} af dem, inden sæsonen går i gang.`, 'staff'); }
  fixLineup();
  return summary;
}
function topScorers(div) {
  return Object.values(S.players).filter(p => p.club != null && !clubById(p.club).country && clubById(p.club).div === div && p.gls > 0).sort((a, b) => b.gls - a.gls || a.apps - b.apps).slice(0, 10);
}

/* ---------- save ---------- */
/* Three career slots. Slot 1 keeps the original key, so older saves turn up there.
   Each slot has a small summary (meta) for the title screen, so it doesn't have to read whole saves.
   A career can also leave the browser as a file (or a block of text) and come back in. */
const SAVE_KEY = 'touchline-save-v1', SLOTS = 3, SAVE_VER = 2;
const slotKey = n => (n === 1 ? SAVE_KEY : `${SAVE_KEY}-s${n}`), metaKey = n => `touchline-meta-${n}`;
let SLOT = clamp(+(Store.get('tl.slot') || 1) || 1, 1, SLOTS), SAVE_WARNED = false;
function useSlot(n) { SLOT = n; Store.set('tl.slot', String(n)); }
function metaOf(s) {
  const c = s.clubs[s.u.club]; let pos = null;
  try { if (s === S && S.week > 1) pos = posOf(c.id); } catch (e) { /* table not ready */ }
  return { club: c.name, short: c.short, c1: c.c1, c2: c.c2, mgr: s.u.name, season: s.season, week: s.week, div: c.div, pos, at: Date.now(), live: s.live ? liveLabel(s) : null, nation: s.nation, trophies: s.manager?.titles?.length ?? (s.u.trophies || []).length };
}
// Keep recovery data outside localStorage's small quota. Native bundles replace
// the marker with a fingerprint of the game so updates cannot miss a backup.
const BACKUP_BUILD = 'dev-0.4.5';
const Backups = {
  pending:Promise.resolve(), warned:false,
  queue(job) {
    this.pending=this.pending.then(job).catch(e=>{
      console.warn('Backup',e);
      if(!this.warned)toast('Automatisk kopi mislykkedes. Eksportér din karriere manuelt.');
      this.warned=true;
    });
  },
  database() {
    return this.db ||= new Promise((resolve,reject)=>{
      const req=indexedDB.open('touchline-recovery',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('copies');
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>resolve(req.result);
    });
  },
  async transaction(fn) {
    const db=await this.database();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('copies','readwrite');
      tx.onabort=()=>reject(tx.error);
      const req=fn(tx.objectStore('copies'));
      tx.oncomplete=()=>resolve(req?.result);
    });
  },
  file(n,kind,raw) {
    if(window.touchlineWriteSave)this.queue(()=>window.touchlineWriteSave(n,kind,raw));
  },
  snapshot(n,raw,upgrade=false) {
    this.queue(async()=>{
      const s=JSON.parse(raw);
      if(!s?.clubs?.[s.u?.club]||!s.players||!s.fixtures)return;
      // the copies are from before a week's match: without this a restored one could open at its final whistle
      if(s.live && !upgrade){ delete s.live; raw=JSON.stringify(s); }
      const item={raw,at:Date.now(),n,upgrade};
      await this.transaction(store=>{
        if(upgrade)store.put(item,n+'-update');
        else {
          const key=n+'-weeks', req=store.get(key);
          req.onsuccess=()=>store.put([item,...(req.result||[]).filter(x=>x.raw!==raw)].slice(0,3),key);
        }
      });
      if(upgrade)Store.set('tl.backupBuild.'+n,BACKUP_BUILD);
    });
    if(upgrade)this.file(n,'update',raw);
  },
  init() {
    for(let n=1;n<=SLOTS;n++){
      const raw=Store.get(slotKey(n));
      if(!raw)continue;
      if(Store.get('tl.backupBuild.'+n)!==BACKUP_BUILD)this.snapshot(n,raw,true);
      this.file(n,'current',raw);
    }
  },
  clear(n) {
    this.queue(()=>this.transaction(store=>{
      store.delete(n+'-weeks');store.delete(n+'-update');
    }));
    Store.del('tl.backupBuild.'+n);
    this.file(n,'current','');this.file(n,'update','');
  },
  async list(n) {
    await this.pending;
    const rows=await this.transaction(store=>store.getAll());
    return rows.flat().filter(x=>!n||x.n===n).sort((a,b)=>b.at-a.at);
  }
};
function liveLabel(s) { const m = s.live, us = m.g.u, them = m.g.o; return `Kamp i gang: ${m.home ? us + '–' + them : them + '–' + us}, ${Math.min(m.min, m.et ? 120 : 90)}′`; }
function writeCareer(n,s,replace=false) {
  const prev=Store.getJSON(metaKey(n));
  const changed=replace||!prev||prev.season!==s.season||prev.week!==s.week;
  const old=changed&&Store.get(slotKey(n)), raw=JSON.stringify(s);
  if(!Store.set(slotKey(n),raw))return false;
  if(old&&old!==raw)Backups.snapshot(n,old);
  if(!prev&&!old)Store.set('tl.backupBuild.'+n,BACKUP_BUILD);
  Backups.file(n,'current',raw);
  return Store.setJSON(metaKey(n),metaOf(s));
}
function save(replace=false) {
  if (!S || !S.u) return true;
  S.ver = SAVE_VER;
  const live = liveSnap();
  if (live) S.live = live; else delete S.live;
  const ok = writeCareer(SLOT,S,replace);
  if (!ok && !SAVE_WARNED && typeof toast === 'function') { SAVE_WARNED = true; toast('Kunne ikke gemme. Gå til Kontor → Gem og sikkerhedskopi, før du lukker spillet.'); }
  return ok;
}
function slotMeta(n) {
  let m = Store.getJSON(metaKey(n));
  if (!m) { const s = Store.getJSON(slotKey(n)); if (s && s.u && s.clubs) { m = metaOf(s); m.at = null; Store.setJSON(metaKey(n), m); } }
  return m;
}
function deleteSlot(n) { Backups.clear(n); Store.del(slotKey(n)); Store.del(metaKey(n)); }
/* can this browser keep anything at all? (private windows and locked-down frames sometimes can't) */
function storageOK() { const k = 'tl.probe'; if (!Store.set(k, '1')) return false; const ok = Store.get(k) === '1'; Store.del(k); return ok; }
/* the file a career leaves as: a small wrapper so a stray JSON file isn't mistaken for a save */
function exportText(s = S) { return JSON.stringify({ app: 'touchline', kind: 'career', v: SAVE_VER, exported: new Date().toISOString(), save: s }); }
function exportName(s = S) { const c = s.clubs[s.u.club]; return `touchline-${(c.short || c.name).toLowerCase().replace(/[^a-z0-9æøåäöü]+/gi, '')}-s${s.season}-w${s.week}.json`; }
/* read a file or pasted text back: returns { s } or { err } */
function parseImport(txt) {
  let o;
  try { o = JSON.parse(String(txt).trim()); } catch (e) { return { err: 'Det er ikke et Touchline-spil: det kunne ikke læses.' }; }
  const s = o && o.app === 'touchline' ? o.save : o;
  if (o && o.app === 'touchline' && o.v > SAVE_VER) return { err: 'Dette spil er gemt i en nyere version af Touchline.' };
  if (!s || !Array.isArray(s.clubs) || !s.players || typeof s.players !== 'object' || !s.u || !s.clubs[s.u.club] || !s.fixtures) return { err: 'Den fil er ikke en Touchline-karriere.' };
  return { s: migrateSave(s) };
}
function loadSave(n = SLOT) { return migrateSave(Store.getJSON(slotKey(n))); }
function migrateSave(s) {
  if (s?.u) s.u.newCards = []; // The hand is saved, the reward popup is transient.
  // saves from before real towns: give each club the new name, short name and colours of its slot
  const old = s && OLD_CLUBS[s.nation || 'en'], now = s && NATIONS[s.nation || 'en'];
  if (old && s.clubs) for (const c of s.clubs) {
    const k = old.indexOf(c.name), n = k >= 0 && now.clubs.find(x => x[0] === V2_CLUBS[s.nation || 'en'][k]);
    if (n) Object.assign(c, { name: n[0], short: n[1], c1: n[2], c2: n[3] });
  }
  // saves from before sides: every player gets his (fixed) side
  if (s && s.players) for (const p of Object.values(s.players)) { ensureSide(p); p.nation ??= s.nation || "en"; }
  // Backfill legends when loading an older career, without announcing old milestones.
  if(s?.clubs && s.players)for(const p of Object.values(s.players)){
    const c=s.clubs[p.club];
    if(!c || !p.history?.length)continue;
    const story=clubStory(p);
    if(story.games>=100){
      const records=c.records||={};
      (records.legends||={})[p.id]={name:fullname(p),games:story.games,goals:story.goals};
    }
  }
  // saves from before captains and set-piece takers
  if (s && s.u && s.u.tac) for (const k of ['cap', 'pen', 'fk', 'ck']) if (s.u.tac[k] === undefined) s.u.tac[k] = null;
  if (s && s.u && !DIFF[s.u.diff]) s.u.diff = 'normal';
  // saves from before the Danish translation: cup round names were stored in English
  if (s && s.cup && Array.isArray(s.cup.names)) { const n = s.cup.names.length; s.cup.names = s.cup.names.map((x, k) => CUP_ROUND_N.includes(x) || x === '1. runde' ? x : /first|1st|round 1|prelim/i.test(x) ? '1. runde' : CUP_ROUND_N[n - 1 - k] || x); }
  return s;
}
