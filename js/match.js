'use strict';
/* ================= live match ================= */
let M = null, MT = null, MO = null, RAF = 0;
/* ms per simulated minute; the choice is remembered between matches */
const SPEEDS = [800, 500, 330, 160, 60], SPEED_N = ['½×', '¾×', '1×', '2×', '5×'];
const speedPref = () => { const v = Store.getJSON('tl.speed'); return Number.isInteger(v) && v >= 0 && v < SPEEDS.length ? v : 2; };

function startMatch(fix) {
  fixLineup();
  const u = U(), opp = fix.h === u.club ? fix.a : fix.h;
  initMatch(fix, u, clubLineup(opp));
  const home = M.home;
  const oc = clubById(opp);
  say(`Kampen er i gang, ${home ? 'hjemme mod' : 'ude mod'} ${oc.name}. ${u.tac.formation} for os, ${M.tac.o.formation} for dem.`, 'big');
  { const w = weatherNow(); say(`${w.icon} ${w.name}${w.note ? '. ' + w.note : '.'}`); }
  muReadapt(oc.name);
  renderMatch(); SFX.whistle(1, true);
  loop();
}
function initMatch(fix, u, Lo) {
  const home = fix.h === u.club, opp = home ? fix.a : fix.h;
  const slots = FORMATIONS[u.tac.formation];
  M = {
    fix, home, opp, min: 0, stop: ri(1, 4), g: { u: 0, o: 0 }, phase: 'run', speed: speedPref(),
    on: { u: u.xi.map((id, i) => ({ id, pos: slots[i][0], side: slotSide(slots[i][1]), sx: slots[i][1], sy: slots[i][2] })).filter(x => x.id != null), o: Lo.lineup.map(x => ({ id: x.p.id, pos: x.pos, side: x.side })) },
    bench: { u: u.bench.slice(), o: Lo.bench.map(p => p.id) },
    tac: { u: { ...u.tac }, o: { ...Lo.tac } }, oBase: { ...Lo.tac }, muMin: {}, fam: { u: u.fam, o: Lo.fam },
    shirts: {}, fit: {}, rat: {}, played: { u: {}, o: {} }, subs: { u: 0, o: 0 }, ev: [], log: [],
    st: { shots: { u: 0, o: 0 }, on: { u: 0, o: 0 }, poss: { u: 0, o: 0 }, xg: { u: 0, o: 0 }, pass: { u: 0, o: 0 }, passOk: { u: 0, o: 0 },
      corners: { u: 0, o: 0 }, fouls: { u: 0, o: 0 }, offside: { u: 0, o: 0 }, yel: { u: 0, o: 0 }, red: { u: 0, o: 0 },
      grid: new Array(18).fill(0), mo: [], half: [{ u: 0, o: 0 }, { u: 0, o: 0 }], sl: [] }, lastShot: {},
    mom: { att: 0 }, yc: {}, inj: {}, no: S.mno || 0, plan: (pl => (pl ? { k: pl.k, mark: pl.mark } : { k: 'none' }))(curPlan(fix)), ball: { x: 50, y: 50 }, talk: false, wx: weatherFor(fix)
  };
  for (const s of ['u', 'o']) {
    // Pin numbers to player IDs before substitutions or tactical switches.
    let next = 2;
    const keeper = M.on[s].find(x => x.pos === 'GK');
    for (const x of M.on[s]) M.shirts[x.id] = x === keeper ? 1 : next++;
    M.bench[s].forEach((id, i) => { M.shirts[id] = 12 + i; });
    for (const x of M.on[s]) { M.played[s][x.id] = x.pos; M.rat[x.id] = 6.2; }
    for (const id of [...M.on[s].map(x => x.id), ...M.bench[s]]) M.fit[id] = P(id).fit;
  }
}
function say(t, cls = '') { M.log.unshift({ m: M.min, t, cls }); if (M.log.length > 120) M.log.pop(); renderFeed(); }
function sideLineup(s) { return M.on[s].map(x => ({ p: P(x.id), pos: x.pos, side: x.side })); }
/* the opponent's manager looks at our set-up at kickoff and at half-time, starting from their usual style */
function muReadapt(name) {
  const a = muAdapt(muSide('u'), { lineup: sideLineup('o'), tac: { ...M.oBase, mentality: M.tac.o.mentality } });
  const keep = a ? a.tac : { ...M.oBase, mentality: M.tac.o.mentality };
  const changed = ['press', 'style', 'width'].some(k => (keep[k] ?? 1) !== (M.tac.o[k] ?? 1));
  M.tac.o = { ...M.tac.o, press: keep.press, style: keep.style, width: keep.width };
  if (changed) say(a ? muAdaptText(a, name) : `${name} går tilbage til deres vante spil.`);
}
function muSide(s) { return { lineup: sideLineup(s), tac: M.tac[s] }; }
/* the tactical advantages right now; counted minute by minute for the analysis */
function muNow() { const list = matchups(muSide('u'), muSide('o')); return { list, m: muMods(list, M.min) }; }
function R(s, mu) { const r = planApply(s, ratings(sideLineup(s), M.tac[s], M.fam[s], M.fit)); return mu ? muApply(r, mu.m[s]) : r; }
function loop() {
  clearTimeout(MT);
  if (!M || M.phase !== 'run') return;
  const wait = M.goalUntil - performance.now();
  if (wait > 0) { MT = setTimeout(loop, wait); return; }
  saveLive();
  tick();
  saveLive();
  if (M && M.phase === 'run') MT = setTimeout(loop, SPEEDS[M.speed]);
}
/* ---------- a match in progress survives a closed app ----------
   S.live is a copy of M inside the career save, so the players and the match are always from the same moment.
   M.due is a key chance that has started but isn't settled: after a restart it is played again, and a goal that
   had already gone in ({ goal }) still counts. */
function liveSnap() {
  if (!M || M.practice) return null;
  // halfway through a chance the numbers are half updated: keep the copy from just before it
  if (M.phase === 'moment' && H && !H.over) return S.live;
  const { fix, reels, goalUntil, rep, ...m } = M;
  return JSON.parse(JSON.stringify({ ...m, h: fix.h, a: fix.a }));
}
let LIVE_KEY = '';
/* cheap enough to call every minute: it only writes when something has happened, or every fifth minute */
function saveLive(force) {
  if (!M || M.practice || !S?.u) return;
  const key = [M.no, M.phase, M.g.u, M.g.o, M.subs.u, M.due ? M.min : '', Math.floor(M.min / 5)].join();
  if (!force && key === LIVE_KEY) return;
  LIVE_KEY = key; save();
}
function chanceDone(kind, scorer, ast) {
  M.due = kind === 'goal' && scorer ? { goal: [scorer.id, ast && ast !== scorer.id ? ast : null] } : null;
  saveLive(true);
}
/* every way into a career goes through here, so a match in progress can't be stepped around */
function openCareer() {
  VIEW = 'home'; HSEL = null; PICK = null;
  if (!S.live || S.u.sacked) return renderHub();
  try {
    const { h, a, ...m } = S.live, fix = nextFix();
    if (!fix || fix.hg != null || fix.h !== h || fix.a !== a) throw Error('fixture');
    const ids = [...m.on.u, ...m.on.o].map(x => x.id).concat(m.bench.u, m.bench.o);
    if (ids.some(id => !P(id))) throw Error('players');
    renderHub();
    M = { ...m, fix };
    if (['run', 'pre', 'moment', 'oprep'].includes(M.phase)) M.phase = 'pause';
    renderMatch(); renderPanel();
    if (!U().auto && !g3Init()) { U().auto = true; renderMUI(); }
    toast(M.phase === 'ft' ? 'Kampen er slut. Her er resultatet.' : `Kampen fortsætter, hvor du slap: ${clockTxt()} ${scoreText()}.`);
  } catch (e) {
    console.warn('Match not resumed', e);
    M = null; MO = null; delete S.live; hidePanelRoot(); renderHub();
    toast('Den igangværende kamp kunne ikke hentes. Den starter forfra.');
  }
}
function hidePanelRoot() { document.getElementById('matchroot').innerHTML = ''; document.body.classList.remove('inmatch'); }
/* from the pause menu: save the match and go back to the title screen */
function leaveMatch() {
  if (!M || M.practice || MO || !saveBeforeExit()) return;
  clearTimeout(MT); setupCanvas.ro?.disconnect();
  M = null; S = null; hidePanelRoot(); showTitle();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) saveLive(true); });
window.addEventListener('pagehide', () => saveLive(true));
function oppClub() { return clubById(M.opp); }
function rate(id, d) { if (M.rat[id] != null) M.rat[id] = clamp(M.rat[id] + d, 3, 10); }

function tick() {
  M.min++;
  const mu = muNow(), ru = R('u', mu), ro = R('o', mu);
  M.muMin = M.muMin || {}; M.muInfo = M.muInfo || {};
  for (const x of mu.list) { const k = x.s + ':' + x.k; M.muMin[k] = (M.muMin[k] || 0) + 1; M.muInfo[k] = { n: x.n, e: muEffect(x) + (x.fades ? ', halvt efter 60 min.' : '') }; }
  for (const s of ['u', 'o']) for (const x of M.on[s]) {
    const p = P(x.id);
    M.fit[x.id] = clamp(M.fit[x.id] - (0.14 + 0.06 * ((M.tac[s].press ?? 1) - 1)) * (1.4 - p.a.phy / 25), 5, 100);
  }
  let pu = ru.mid ** 2 / (ru.mid ** 2 + ro.mid ** 2) + (M.fix.neutral ? 0 : M.home ? 0.02 : -0.02);
  const side = playMinute(pu, ru, ro);
  const A = side === 'u' ? ru : ro, D = side === 'u' ? ro : ru;
  const ch = 0.1 * Math.pow(A.att / D.def, 1.8) * (1 + 0.06 * (M.tac[side].mentality || 0));
  if (rnd() < ch) chance(side, A, D);
  else incidents();
  aiManager(); liveAdvice();
  if (M.phase === 'run' && M.min >= 45 && !M.htDone) { M.htDone = true; return halfTime(); }
  if (M.phase === 'run' && M.min >= (M.et ? M.etEnd : 90 + M.stop)) return fullTime();
  renderClock();
}
/* Six ten-second samples a minute: who has the ball, where it is, passes, corners, fouls and offsides.
   Grid cells are 6 lengthwise (0 = our goal end) by 3 across, always from our point of view. Returns the side that had more of the ball. */
function playMinute(pu, ru, ro) {
  const st = M.st, mo = { u: 0, o: 0, pu: 0 };
  for (let i = 0; i < 6; i++) {
    const s = rnd() < pu ? 'u' : 'o', A = s === 'u' ? ru : ro, D = s === 'u' ? ro : ru, tac = M.tac[s];
    st.poss[s]++; st.half[M.min > 45 ? 1 : 0][s]++; if (s === 'u') mo.pu++;
    // how far the side in possession gets: better attack against weaker defence pushes play forward
    const push = Math.pow(A.att / D.def, 0.8) * (1 + 0.12 * (tac.mentality || 0));
    const t = wpick([0, 1, 2], k => [0.32, 0.43, 0.25 * push][k]);
    const along = (t + rnd()) / 3, wd = (tac.width ?? 1) - 1;
    const lane = wpick([0, 1, 2], k => k === 1 ? 0.34 - wd * 0.08 : 0.33 + wd * 0.04);
    const x = s === 'u' ? along : 1 - along, cell = Math.min(5, Math.floor(x * 6)) * 3 + (s === 'u' ? lane : 2 - lane);
    st.grid[cell]++;
    if (i === 5) M.ball = { x: x * 100, y: (lane + rnd()) / 3 * 100 };
    // passing: shorter style means more, safer passes; pressure and a tougher midfield cost accuracy
    const sty = (tac.style ?? 1) - 1, n = Math.round(rf(1, 3) * (1 - sty * 0.3));
    const acc = clamp(0.83 + (A.mid - D.mid) / 220 - sty * 0.07 - t * 0.05 - ((M.tac[s === 'u' ? 'o' : 'u'].press ?? 1) - 1) * 0.03, 0.55, 0.93);
    for (let k = 0; k < n; k++) { st.pass[s]++; if (rnd() < acc) st.passOk[s]++; }
    if (t === 2) { mo[s] += 1; if (rnd() < 0.07) st.corners[s]++; if (rnd() < 0.022) st.offside[s]++; }
    const o = s === 'u' ? 'o' : 'u';
    if (rnd() < 0.027 * (1 + ((M.tac[o].press ?? 1) - 1) * 0.35)) st.fouls[o]++;
  }
  st.mo[M.min - 1] = { u: mo.u, o: mo.o };
  return mo.pu >= 3 ? (mo.pu === 3 ? (rnd() < 0.5 ? 'u' : 'o') : 'u') : 'o';
}
function chance(side, A, D) {
  const u = U();
  if (side === 'u') {
    if (!u.auto) { M.mom.att++; return headsUp(A, D); }
    return autoChance('u', A, D);
  }
  autoChance('o', A, D);
}
/* a beat of warning before play cuts to a key moment: what is happening, then the highlight */
const PRE_MS = 2600;
function headsUp(A, D, again) {
  const kind = again || (rnd() < 0.1 ? 'fk' : rnd() < 0.13 ? 'corner' : 'open');
  const scene = kind === 'open' ? attackScene() : kind==='fk' && rnd()<.35 ? {quick:true,text:'Hurtigt frispark! Muren er ikke på plads.'} : null;
  const t = scene?.text || (kind === 'corner' ? 'Hjørnespark til os!' : 'Frispark på skudafstand!');
  M.phase = 'pre'; M.due = { kind }; clearTimeout(MT); say(t, 'key');
  showPre(kind, t, PRE_MS, () => {
    if (!M || M.phase !== 'pre') return;
    startHL(A, D, kind, scene);
    if (M && M.phase === 'run') loop();
  });
}
function shotMo(s) { const m = M.st.mo[M.min - 1]; if (m) m[s] += 3; }
/* every shot for the analysis: d is metres from the middle of the goal, off metres across (+ = to the shooter's right).
   out is goal, saved, wide or blocked; a goal is marked by goal() on the side's last shot of that minute */
function logShot(s, p, xg, d, off, head, out = null) {
  const sl = M.st.sl || (M.st.sl = []), o = s === 'u' ? 'o' : 'u';
  const r = { s, m: M.min, p, xg: Math.round(xg * 100) / 100, d: Math.round(d * 10) / 10, off: Math.round(off * 10) / 10, h: head ? 1 : 0, out, gk: gkOf(o) };
  sl.push(r); (M.lastShot || (M.lastShot = {}))[s] = r; return r;
}
/* a plausible spot for a simulated shot of a given quality: better chances are closer and more central */
function shotSpot(xg) { const d = clamp(-9.5 * Math.log(xg / 0.9) + rf(-3, 3), 6, 32); return { d, off: rf(-1, 1) * Math.min(d * 0.6, 18) }; }
function shooterOf(s) { const mk = s === 'o' && M.plan && M.plan.k === 'mark' ? M.plan.mark : null; return wpick(M.on[s], x => (x.pos === 'FW' ? 3 : x.pos === 'MF' ? 1.3 : x.pos === 'DF' ? 0.25 : 0) * P(x.id).a.sho * (x.id === mk ? 0.35 : 1)); }
function passerOf(s, not) { const c = M.on[s].filter(x => x.id !== not && x.pos !== 'GK'); return c.length ? wpick(c, x => P(x.id).a.pas * (x.pos === 'MF' ? 1.5 : 1)).id : null; }
function gkOf(s) { const g = M.on[s].find(x => x.pos === 'GK') || M.on[s][M.on[s].length - 1]; return g ? g.id : null; }
/* When the assistant plays the match, both sides finish like they do in quickMatch, so our league numbers match everyone else's.
   Not when the player takes the chances himself: he scores at his own rate. */
const QUICK_FINISH = 1.8;
function autoChance(s, A, D, factor = 1) {
  const o = s === 'u' ? 'o' : 'u';
  if (!M.on[s].length) return;
  const sh = shooterOf(s), p = P(sh.id), gk = gkOf(o), g = gk ? P(gk) : null;
  if (factor === 1 && rnd() < 0.03) return penaltyAuto(s, s === 'u' ? (spOn('pen') ?? sh.id) : sh.id, gk);
  const q = rf(0.07, 0.3) * Math.pow(A.att / D.def, 1.1) * (s === 'u' ? 0.92 + U().staff.assistant.r / 100 : 1);
  const pg = factor * clamp(q * (U().auto ? QUICK_FINISH : 1) * (0.85 + (p.a.sho - 10) * 0.035) * (1.2 - (g ? g.a.gk : 8) / 40), 0.03, U().auto ? 0.7 : 0.55);
  M.st.shots[s]++; M.st.xg[s] += pg; shotMo(s);
  const nm = pname(p), sp = shotSpot(pg);
  if (rnd() < pg) {
    M.st.on[s]++;
    const how = pick(['sender den flad ind i hjørnet', 'header den ind fra kort hold', 'skruer den forbi målmanden', 'hamrer den ind via overliggeren', 'placerer den roligt i nettet']);
    logShot(s, sh.id, pg, how.startsWith('header') ? Math.min(sp.d, 11) : sp.d, sp.off, how.startsWith('header'));
    goal(s, sh.id, rnd() < 0.75 ? passerOf(s, sh.id) : null, how);
  } else if (rnd() < 0.45) {
    M.st.on[s]++; if (gk) rate(gk, 0.15);
    logShot(s, sh.id, pg, sp.d, sp.off, false, 'saved');
    say(`${nm} ${pick(['tvinger målmanden til en redning', 'prøver målmanden af', 'får sit skud pareret'])}.`);
  } else {
    const t = pick(['sender den højt over', 'trækker den forbi', 'får sit skud blokeret', 'header over']);
    logShot(s, sh.id, pg, t === 'header over' ? Math.min(sp.d, 12) : sp.d, sp.off, t === 'header over', t.includes('blokeret') ? 'blocked' : 'wide');
    say(`${nm} ${t}.`);
  }
}
function goal(s, id, ast, how, live) {
  M.g[s]++;
  M.ev.push({ s, min: M.min, p: id, ast });
  { const r = M.lastShot && M.lastShot[s]; if (r && r.m === M.min && r.out !== 'goal') r.out = 'goal'; else logShot(s, id, 0.3, 9, 0, false, 'goal'); M.lastShot[s] = null; }
  rate(id, 1.1); if (ast) rate(ast, 0.5);
  const o = s === 'u' ? 'o' : 'u';
  for (const x of M.on[o]) if (x.pos === 'DF' || x.pos === 'GK') rate(x.id, -0.25);
  say(`MÅL! ${pname(P(id))} ${how}${ast ? ' (assist: ' + pname(P(ast)) + ')' : ''}. ${scoreText()}`, s === 'u' ? 'goal' : 'goal-o');
  if (U().auto && !live) {
    const banner = document.createElement('div');
    banner.className = 'quickGoal';
    banner.setAttribute('role','status');
    banner.innerHTML = `<div><strong>MÅL · ${esc((s === 'u' ? myClub() : oppClub()).name)}</strong>
      <b>${esc(scoreText())}</b><span>${M.min}′ · ${esc(fullname(P(id)))}</span></div>`;
    document.getElementById('match')?.append(banner);
    M.goalUntil = performance.now() + 2200;
    setTimeout(() => banner.remove(), 2200);
  } else flash(s === 'u' ? 'MÅL!' : 'Mål til ' + oppClub().short);
  renderScore();
  // every goal is kept for the highlights; ours from a key moment come with their own recording (live)
  if (!live && reelsOK()) {
    const R = makeReel(s, id, ast, how === 'scorer på straffesparket');
    if (R) { keepReel(R, s, id, ast); if (s === 'o' && oppRepOK()) oppReplay(R); }
  }
}
function scoreText() { const c = myClub(), o = oppClub(); return M.home ? `${c.short} ${M.g.u}–${M.g.o} ${o.short}` : `${o.short} ${M.g.o}–${M.g.u} ${c.short}`; }
function incidents() {
  for (const s of ['u', 'o']) {
    if (!M.on[s].length) continue;
    const pr = M.tac[s].press ?? 1;
    if (rnd() < 0.009 * (0.8 + pr * 0.2)) {
      const x = wpick(M.on[s], x => (x.pos === 'DF' ? 3 : x.pos === 'MF' ? 2 : x.pos === 'FW' ? 1 : 0.1) * (P(x.id).trait === 'Hot-headed' ? 2.5 : 1));
      card(s, x.id, rnd() < 0.05);
    }
    if (rnd() < 0.0011) {
      const x = pick(M.on[s]), p = P(x.id);
      if (p.trait === 'Injury prone' || rnd() < 0.8) injure(s, x.id);
    }
  }
  if (rnd() < 0.05) say(pick(['Tålmodigt opbygningsspil på midtbanen.', 'En lang bold frem, som bliver clearet.', 'Indkast dybt på vores egen banehalvdel.', 'Publikum er ved at blive utålmodige.', 'Hjørnespark, headet væk.', 'Frispark på midtbanen.', 'En god periode med pres.']), 'quiet');
}
function card(s, id, straightRed) {
  const p = P(id), n = pname(p);
  if (straightRed || M.yc[id]) {
    M.st.red[s]++; M.st.fouls[s]++;
    say(`RØDT KORT! ${n} bliver udvist${straightRed ? ' for en vild tackling' : ' efter sit andet gule kort'}.`, 'red');
    M.on[s] = M.on[s].filter(x => x.id !== id); M.yc[id] = 2; rate(id, -1.5);
    if (s === 'u') { p.ban = straightRed ? 2 : 1; p.banM = M.no; }
  } else { M.yc[id] = 1; M.st.yel[s]++; M.st.fouls[s]++; say(`Gult kort til ${n}.`, 'yellow'); rate(id, -0.2); }
  if (s === 'u') { p.yc = (p.yc || 0) + 1; if (p.yc % 5 === 0 && !p.ban) { p.ban = 1; p.banM = M.no; } }
}
function injure(s, id) {
  const p = P(id); const wk = ri(1, 6);
  M.inj[id] = wk;
  say(`${pname(p)} ligger skadet og kan ikke fortsætte.`, 'inj');
  if (s === 'o') { aiSub(id); return; }
  if (M.subs.u < 5 && M.bench.u.length) { M.forceSub = id; if(U().duties?.subs) return staffSub(); M.phase = 'pause'; clearTimeout(MT); renderPanel(); }
  else { M.on.u = M.on.u.filter(x => x.id !== id); }
}
function aiSub(outId) {
  const x = M.on.o.find(x => x.id === outId);
  if (!x) return;
  if (M.subs.o >= 5 || !M.bench.o.length) { M.on.o = M.on.o.filter(y => y !== x); return; }
  const inId = M.bench.o.map(P).sort((a, b) => ovrAs(b, x.pos, x.side) - ovrAs(a, x.pos, x.side))[0].id;
  doSub('o', outId, inId);
}
function doSub(s, outId, inId) {
  const x = M.on[s].find(x => x.id === outId); if (!x) return;
  x.id = inId; M.bench[s] = M.bench[s].filter(id => id !== inId); M.subs[s]++;
  (M.subL || (M.subL = [])).push({ s, m: M.min, in: inId, out: outId });
  M.played[s][inId] = x.pos; M.rat[inId] = 6.2;
  say(`Udskiftning${s === 'o' ? ' (' + oppClub().short + ')' : ''}: ${pname(P(inId))} ind for ${pname(P(outId))}.`, 'sub');
}
function aiManager() {
  if (M.min >= 58 && M.subs.o < 3 && rnd() < 0.08) {
    const tired = M.on.o.filter(x => x.pos !== 'GK').sort((a, b) => M.fit[a.id] - M.fit[b.id])[0];
    if (tired && M.fit[tired.id] < 62 && M.bench.o.length) aiSub(tired.id);
  }
  const d = M.g.o - M.g.u;
  if (M.min === 65 && d < 0) { M.tac.o.mentality = 1; say(`${oppClub().short} sender flere spillere frem.`, 'quiet'); }
  if (M.min === 78 && d > 0) { M.tac.o.mentality = -1; say(`${oppClub().short} trækker sig tilbage for at forsvare føringen.`, 'quiet'); }
}
function penaltyAuto(s, taker, gk) {
  M.st.shots[s]++; M.st.xg[s] += 0.76; shotMo(s);
  say(`Straffespark til ${s === 'u' ? myClub().short : oppClub().short}!`, 'big');
  const p = P(taker);
  logShot(s, taker, 0.76, 11, 0, false, 'saved');
  if (rnd() < 0.72 + (p.a.sho - 10) * 0.012) { M.st.on[s]++; goal(s, taker, null, 'scorer på straffesparket'); }
  else { if (gk) rate(gk, 0.6); say(`${pname(p)}s straffespark bliver reddet!`); }
}
function halfTime() {
  M.phase = 'ht'; clearTimeout(MT); SFX.whistle(2);
  say(`Pause. ${scoreText()}.`, 'big');
  muReadapt(clubById(M.opp).name);
  M.talk = false;
  renderPanel();
}
function fullTime() {
  // cup ties can't end level: thirty minutes more, then penalties
  if (M.fix.cup && M.fix.group==null && M.g.u === M.g.o && !M.pens) {
    clearTimeout(MT); SFX.whistle(2);
    if (!M.et) { M.et = true; M.min = 90; M.etEnd = 120 + ri(0, 2); M.phase = 'et'; say(`Slutfløjt efter 90 minutter: ${scoreText()}. Forlænget spilletid!`, 'big'); renderPanel(); return; }
    say('Stadig lige efter forlænget spilletid. Straffesparkskonkurrence!', 'big'); return startShootout();
  }
  SFX.whistle(3);
  M.phase = 'ft'; clearTimeout(MT);
  say(`Slutfløjt. ${scoreText()}.`, 'big');
  renderPanel();
}
function resume() {
  if (!M) return;
  if (M.forceSub) return;
  M.phase = 'run'; hidePanel(); renderMUI();
  const due = M.due; M.due = null;
  if (due?.goal) goal('u', due.goal[0], due.goal[1], 'gør det færdigt', true);
  else if (due) {
    const mu = muNow(), A = R('u', mu), D = R('o', mu);
    if (!U().auto) { headsUp(A, D, due.kind); return saveLive(); }
    autoChance('u', A, D);
  }
  loop();
}
function teamTalk(kind) {
  const d = M.g.u - M.g.o, a = U().staff.assistant.r;
  const eff = {
    praise: d > 0 ? 6 : d === 0 ? 2 : -4,
    encourage: d < 0 ? 4 : 3,
    demand: d > 0 ? 2 : d === 0 ? 5 : 3,
    hairdryer: d >= 0 ? -6 : (rnd() < 0.5 + a / 60 ? 8 : -6)
  }[kind];
  // a captain who is a Leader makes a good talk land better
  const cp = spOn('cap'), lift = cp != null && P(cp).trait === 'Leader' && eff > 0 ? 1.3 : cp != null && eff > 0 ? 1.1 : 1;
  for (const x of M.on.u) { const p = P(x.id); p.morale = clamp(p.morale + eff * lift + (p.trait === 'Hot-headed' && kind === 'hairdryer' ? -4 : 0), 0, 100); }
  M.talk = true;
  say(eff > 3 ? 'Spillerne kommer ud helt tændte.' : eff > 0 ? 'Peptalken ser ud til at virke.' : 'Spillerne virker urolige efter peptalken.', 'quiet');
  renderPanel();
}
function talkAdvice() {
  const d = M.g.u - M.g.o, a = U().staff.assistant.r;
  const right = d > 0 ? 'praise' : d === 0 ? 'demand' : 'encourage';
  return rnd() < 0.4 + a / 30 ? right : pick(['praise', 'encourage', 'demand']);
}

/* the clock: 90 minutes, or 120 in extra time, plus stoppage */
function clockTxt() { const cap = M.et ? 120 : 90; return Math.min(M.min, cap) + (M.min > cap ? '+' + (M.min - cap) : '') + '′'; }
const clockMin = () => Math.min(M.min, M.et ? 120 : 90);

/* ---------- the penalty shootout ----------
   Five each, then sudden death. You pick the spot for our takers (best finishers first, the keeper last) and the way
   our keeper dives for theirs. A zone is column (0 left, 1 middle, 2 right, as you look at the goal) + 3 for the top
   half. Corners are hard to save and easier to miss; the middle is the other way round; the keeper's handling and the
   taker's finishing tilt every kick. */
function soTakers(s) { const l = M.on[s].map(x => P(x.id)).filter(Boolean).sort((a, b) => (a.pos === 'GK') - (b.pos === 'GK') || b.a.sho - a.a.sho).map(p => p.id); const pt = s === 'u' ? spOn('pen') : null; return pt != null ? [pt, ...l.filter(id => id !== pt)] : l; }
function startShootout() {
  M.phase = 'so';
  M.so = { first: rnd() < 0.5 ? 'u' : 'o', k: [], u: 0, o: 0, tu: soTakers('u'), to: soTakers('o'), last: null, done: false };
  say(`${M.so.first === 'u' ? 'Vi' : oppClub().short} tager det første straffespark.`);
  renderPanel();
}
function soNext() {
  const so = M.so, n = so.k.length, s = n % 2 === 0 ? so.first : so.first === 'u' ? 'o' : 'u', list = s === 'u' ? so.tu : so.to;
  return { s, id: list[Math.floor(n / 2) % list.length], n: Math.floor(n / 2) };
}
function soOver() {
  const so = M.so, nu = so.k.filter(k => k.s === 'u').length, no = so.k.filter(k => k.s === 'o').length;
  if (nu <= 5 && no <= 5) {
    if (so.u + (5 - nu) < so.o || so.o + (5 - no) < so.u) return true;
    return nu === 5 && no === 5 && so.u !== so.o;
  }
  return nu === no && so.u !== so.o;
}
function soKick(z, dive) {
  const so = M.so; if (!so || so.done) return;
  const t = soNext(), p = P(t.id), gk = P(gkOf(t.s === 'u' ? 'o' : 'u')), col = z % 3, high = z >= 3, sd = so.k.length >= 10;
  const miss = (high ? (col === 1 ? 0.08 : 0.15) : (col === 1 ? 0.02 : 0.05)) - (p.a.sho - 10) * 0.006 + (sd ? 0.03 : 0) - bigGame(p) * 0.03;
  let out;
  // difficulty touches only the side you decide: our kicks miss less on Easy, our keeper saves more of theirs
  const us = t.s === 'u';
  if (rnd() < Math.max(0.01, miss * (us ? dv('soMiss') : 1))) out = 'miss';
  else if (dive === col) out = rnd() < clamp(((col === 1 ? 0.72 : high ? 0.28 : 0.55) + ((gk ? gk.a.gk : 10) - 10) * 0.02 - (p.a.sho - 10) * 0.01) * (us ? dv('soSave') : dv('ourGk')), 0.1, 0.9) ? 'saved' : 'goal';
  else out = 'goal';
  if (out === 'goal') so[t.s]++;
  so.last = { s: t.s, id: t.id, z, dive, out }; so.k.push(so.last);
  if (out === 'goal') { SFX.net(); SFX.roar(t.s === 'u'); } else { SFX.thud(); if (t.s === 'o') SFX.roar(true, 0.45); }
  say(`${t.s === 'o' ? oppClub().short + ': ' : ''}${pname(p)} ${out === 'goal' ? 'scorer' : out === 'saved' ? 'bliver reddet' : 'rammer ved siden af'}. ${so.u}–${so.o} i straffesparkskonkurrencen.`, out === 'goal' ? (t.s === 'u' ? 'goal' : '') : t.s === 'u' ? 'red' : 'goal');
  if (soOver()) { so.done = true; M.pens = { u: so.u, o: so.o }; }
  renderPanel();
}
/* the AI picks for the side you are not deciding */
const soAIZone = () => wpick([0, 1, 2, 3, 4, 5], z => [0.27, 0.12, 0.27, 0.12, 0.08, 0.12][z]);
const soAIDive = () => wpick([0, 1, 2], c => [0.42, 0.16, 0.42][c]);
function soEnd() {
  if (!M || !M.so || !M.so.done) return;
  SFX.whistle(3); M.phase = 'ft';
  const won = M.pens.u > M.pens.o;
  say(`${won ? myClub().short : oppClub().short} vinder ${Math.max(M.pens.u, M.pens.o)}–${Math.min(M.pens.u, M.pens.o)} efter straffespark.`, 'big');
  renderPanel();
}

/* finishing: write results into the world */
function finishMatch() {
  const previousTitles=manager().titles.length;
  trackGame();
  const f = M.fix, u = U();
  let REP = null; try { REP = M.rep || matchReport(); keepReport(REP); } catch (e) { console.error(e); }
  f.hg = M.home ? M.g.u : M.g.o; f.ag = M.home ? M.g.o : M.g.u;
  const ev = M.ev.map(e => ({ side: (e.s === 'u') === M.home ? 'h' : 'a', min: e.min, p: e.p, ast: e.ast }));
  f.ev = ev.map(e => ({ side: e.side, min: e.min, p: e.p }));
  if (f.cup) { f.et = !!M.et; if (M.pens) f.pens = M.home ? [M.pens.u, M.pens.o] : [M.pens.o, M.pens.u]; }
  const mySide = M.home ? 'h' : 'a', opSide = M.home ? 'a' : 'h';
  const Lu = Object.entries(M.played.u).map(([id, pos]) => ({ p: P(+id), pos })).filter(x => x.p);
  const Lo = Object.entries(M.played.o).map(([id, pos]) => ({ p: P(+id), pos })).filter(x => x.p);
  const rr = {}; for (const id in M.rat) rr[id] = M.rat[id] + (M.g.u > M.g.o ? 0.2 : M.g.u < M.g.o ? -0.2 : 0) * (Lu.some(x => x.p.id === +id) ? 1 : -1);
  for (const x of Lu) if ((x.pos === 'DF' || x.pos === 'GK') && M.g.o === 0) rr[x.p.id] += 0.5;
  applyMatchToPlayers(Lu, M.g.u, M.g.o, ev, mySide, rr, f.cup);
  applyMatchToPlayers(Lo, M.g.o, M.g.u, ev, opSide, rr, f.cup);
  const tagRep = () => {
    const msg = S.inbox[0];
    msg.body += matchVoice(Lu,M.ev);
    if (REP) msg.data = { ...(msg.data || {}), rep: REP.id };
  };
  // our suspensions: one match served (not the match they were handed out in)
  for (const p of clubPlayers(u.club)) if (p.ban && p.banM !== M.no) p.ban--;
  S.mno = (S.mno || 0) + 1;
  for (const id in M.fit) { const p = P(+id); if (p && (M.played.u[id] || M.played.o[id])) p.fit = Math.round(M.fit[id]); }
  for (const id in M.inj) { const p = P(+id); if (p) { p.inj = M.inj[id]; if (isMine(p)) mail(`Skade: ${fullname(p)}`, `${esc(pname(p))} er ude i cirka ${p.inj} ${p.inj > 1 ? 'uger' : 'uge'}.`, 'medical'); } }
  for (const id in M.yc) { const p = P(+id); if (p && !isMine(p) && M.yc[id] === 2) { p.ban = 1; p.banWk = S.week; } }
  for (const id of u.bench) { const p = P(id); if (p && !M.played.u[id]) p.morale = clamp(p.morale - 1, 0, 100); }
  // people: who started (for promises and players who feel left out), the press, the run of results
  const subbedOn = new Set((M.subL || []).filter(x => x.s === 'u').map(x => x.in));
  promisesAfterMatch(Object.keys(M.played.u).map(Number).filter(id => !subbedOn.has(id)));
  { const pr = resolvePress(M.g.u, M.g.o); if (pr) mail('Pressens reaktion', pr, 'board'); }
  u.results = (u.results || []).concat(M.g.u > M.g.o || (M.pens && M.pens.u > M.pens.o) ? 'W' : M.g.u < M.g.o || M.pens ? 'L' : 'D').slice(-8);
  const motm = Object.entries(rr).sort((a, b) => b[1] - a[1])[0];
  const res = { opp: M.opp, home: M.home, gf: M.g.u, ga: M.g.o };
  res.cardWon = !!matchCards(res, motm && !!M.played.u[motm[0]], M.challengeCard);
  if(f.cup || f.intl!=null)staffCards();
  const oc = oppClub();
  if (f.intl!=null) {
    finishInternational(f);
    tagRep();
    M=null; MO=null; save();
    document.getElementById('matchroot').innerHTML=''; document.body.classList.remove('inmatch');
    VIEW='home'; HSEL=null; PICK=null; renderHub();
    if(manager().titles.length>previousTitles)celebrateTitle(2,INT_NAMES[f.intl],S.season,()=>revealCards());
    else revealCards();
    return;
  }
  if (f.cup) {
    const won = cupWinner(f) === u.club, rn = cupRoundName(f.rd), pens = M.pens ? ` (${M.pens.u}–${M.pens.o} efter straffespark)` : M.et ? ' efter forlænget spilletid' : '';
    mail(`${cupName()}, ${rn.toLowerCase()}: ${won ? 'videre' : 'ude'}`, `${esc(scoreText())}${pens} mod ${esc(oc.name)}. ${won ? (f.rd === S.cup.names.length - 1 ? '<b>Vi har vundet pokalen!</b>' : 'Vi er videre til næste runde.') : 'Pokaleventyret er slut for denne gang.'}`, 'news');
    tagRep();
    const mc = myClub();
    if (f.neutral) book('inc', `${cupName()}, finalen: andel af billetindtægterne`, 250000);
    else if (M.home) { const att = Math.min(mc.cap, Math.round(attendance(mc, u.ticket) * (oc.div < mc.div ? 1.3 : 1.1))); book('inc', `${cupName()}: billetindtægter, netto (${att.toLocaleString('da-DK')} tilskuere)`, Math.round(att * u.ticket * 0.45)); }
    M = null; MO = null;
    cupAfterMatch(); save();
    document.getElementById('matchroot').innerHTML = ''; document.body.classList.remove('inmatch');
    VIEW = 'home'; HSEL = null; PICK = null; renderHub();
    if(manager().titles.length>previousTitles)return celebrateTitle(1,cupName(),S.season,()=>revealCards());
    revealCards();
    if (won) setTimeout(() => { const k = kit(true); confetti(innerWidth / 2, innerHeight * 0.35, f.neutral ? 220 : 110, [k[0], k[1], '#ffd23f', '#ffffff']); }, 250);
    return;
  }
  mail(`${M.g.u > M.g.o ? 'Sejr' : M.g.u === M.g.o ? 'Uafgjort' : 'Nederlag'}: ${scoreText()}`, `${M.home ? 'Hjemme' : 'Ude'} mod ${esc(oc.name)}. ${M.ev.filter(e => e.s === 'u').map(e => esc(pname(P(e.p))) + ' ' + e.min + '′').join(', ') || 'Ingen mål til os.'}<br>Kampens spiller: <b>${motm ? esc(fullname(P(+motm[0]))) : '—'}</b>.`, 'result');
  tagRep();
  M = null; MO = null;
  completeWeek(res);
  if (res.gf > res.ga) setTimeout(() => { const k = kit(true); confetti(innerWidth / 2, innerHeight * 0.35, 110, [k[0], k[1], '#ffd23f', '#ffffff']); }, 250);
}

/* ================= key moments: canvas ================= */
/* the logical drawing area. CH stays 500; on a phone held sideways CW widens to the screen's shape, so the 3D view
   fills the whole screen with the same vertical field of view (see setupCanvas) */
let CW = 700, CH = 500, UIS = 1; /* UIS: canvas units per CSS pixel, so text drawn at 13 * UIS reads as 13px on any screen */
const FSQ = '(orientation: landscape) and (max-height: 560px)';
let cv = null, cx = null;
const PITCH = { half: { s: Math.min((CW - 40) / 68, (CH - 40) / 52.5) } };
function pitchToC(x, y) { const s = PITCH.half.s, w = 68 * s, h = 52.5 * s, ox = (CW - w) / 2, oy = 26; return [ox + x / 100 * w, oy + y / 100 * h]; }
function cToPitch(X, Y) { const s = PITCH.half.s, w = 68 * s, h = 52.5 * s, ox = (CW - w) / 2, oy = 26; return [(X - ox) / w * 100, (Y - oy) / h * 100]; }
const dm = (a, b) => Math.hypot((a.x - b.x) * 0.68, (a.y - b.y) * 0.525);
function segDist(a, b, p) {
  const ax = a.x * 0.68, ay = a.y * 0.525, bx = b.x * 0.68, by = b.y * 0.525, px = p.x * 0.68, py = p.y * 0.525;
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / L, 0, 1);
  return { d: Math.hypot(px - ax - t * dx, py - ay - t * dy), t };
}
function bigGame(p) { return (M?.fix?.cup && hasSkill(p,'big')) || p.trait === 'Big-game player' ? 1 : 0; }

/* ---- resolve actions ---- */
function animate(moves, dur, done) {
  MO.busy = true;
  const from = moves.map(m => ({ o: m.o, x: m.o.x, y: m.o.y })), t0 = performance.now();
  const step = now => {
    const k = clamp((now - t0) / dur, 0, 1), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    moves.forEach((m, i) => { m.o.x = from[i].x + (m.x - from[i].x) * e; m.o.y = from[i].y + (m.y - from[i].y) * e; });
    drawMoment();
    if (k < 1) RAF = requestAnimationFrame(step); else { MO.busy = false; done && done(); }
  };
  cancelAnimationFrame(RAF); RAF = requestAnimationFrame(step);
}
function endMoment(text, banner) {
  say(text);
  flash(banner);
  MO = null; M.phase = 'run';
  setTimeout(() => { if (M && M.phase === 'run') { renderMUI(); loop(); } }, 900);
  renderMUI();
}

/* ---- drawing ---- */
function setupCanvas() {
  cv = document.getElementById('mcv'); if (!cv) return;
  cx = cv.getContext('2d');
  const fit = () => { const w = cv.clientWidth || 600, h = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1), land = h > 0 && matchMedia(FSQ).matches; CW = land ? clamp(Math.round(CH * w / h), 700, 1240) : 700; UIS = clamp(CW / w, 1, 2.4); cv.width = Math.round(w * dpr); cv.height = Math.round((land ? h : w * CH / CW) * dpr); cx.setTransform(cv.width / CW, 0, 0, cv.height / CH, 0, 0); drawMoment(); };
  fit();
  if (!setupCanvas.ro) { setupCanvas.ro = new ResizeObserver(() => fit()); }
  setupCanvas.ro.disconnect(); setupCanvas.ro.observe(cv);
  const hl = t => e => { if (g3Gesture(t, e)) return; if (MO && MO.type === 'hl') hlPointer(t, e); };
  cv.oncontextmenu = e => e.preventDefault();
  cv.onwheel = e => { if (G3.active) { e.preventDefault(); g3Zoom(e.deltaY > 0 ? 1.1 : 0.9); } };
  g3Attach();
  cv.onpointerdown = hl('down'); cv.onpointermove = hl('move'); cv.onpointerup = hl('up');
  cv.onpointercancel = hl('up'); cv.onpointerleave = hl('leave');
}
/* a club's kit: [shirt, second colour, pattern, shorts, socks]. Your own club's comes from the kit editor (c.kit). */
const KIT_PATS = [['plain', 'Ensfarvet'], ['stripes', 'Striber'], ['pins', 'Nålestriber'], ['hoops', 'Tværstriber'], ['halves', 'Delt'], ['sash', 'Skråstribe']];
function clubKit(c) {
  const k = c.kit || {}, c1 = k.c1 || c.c1, c2 = k.c2 || c.c2;
  const pat = k.pat || (c === myClub() ? 'plain' : ['plain', 'plain', 'stripes', 'plain', 'hoops', 'plain', 'halves', 'plain', 'sash', 'plain', 'pins'][c.id % 11]);
  return [c1, c2, pat, k.sh || c2, k.so || c1];
}
function kit(mine) {
  const c = myClub(), o = M ? oppClub() : c;
  const clash = (a, b) => { const h = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)); const x = h(a), y = h(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 120; };
  const a = clubKit(c);
  if (mine) return a;
  const b = clubKit(o);
  return clash(a[0], b[0]) ? [b[1], b[0], b[2], b[0], b[1]] : b;
}
/* the kit as a small picture: shirt with its pattern, shorts and socks */
function kitSVG(k, size = 120, id = 'k') {
  const [c1, c2, pat, sh, so] = k;
  const P = {
    stripes: [0, 1, 2, 3, 4, 5, 6, 7].map(i => `<rect x="${i * 13 + 9.5}" y="0" width="6.5" height="80"/>`).join(''),
    pins: Array.from({ length: 15 }, (_, i) => `<rect x="${i * 7 + 2.5}" y="0" width="1.3" height="80"/>`).join(''),
    hoops: [0, 1, 2, 3, 4, 5].map(i => `<rect x="0" y="${i * 13 + 10}" width="100" height="6.5"/>`).join(''),
    halves: '<rect x="50" y="0" width="50" height="80"/>',
    sash: '<path d="M30 -4 L44 -4 L82 80 L68 80 Z"/>'
  }[pat] || '';
  const shirt = 'M30 8 L42 4 Q50 11 58 4 L70 8 L95 25 L85 43 L74 36 L74 74 L26 74 L26 36 L15 43 L5 25 Z';
  return `<svg viewBox="0 0 100 124" width="${size}" height="${size * 1.24}" aria-hidden="true"><defs><clipPath id="${id}s"><path d="${shirt}"/></clipPath></defs>
  <g stroke="rgba(0,0,0,.35)" stroke-width="1.2"><rect x="30" y="99" width="13" height="22" rx="2" fill="${so}"/><rect x="57" y="99" width="13" height="22" rx="2" fill="${so}"/></g>
  <g fill="${c2}"><rect x="30" y="101" width="13" height="3"/><rect x="57" y="101" width="13" height="3"/></g>
  <path d="M27 75 H73 L77 99 H54 L50 88 L46 99 H23 Z" fill="${sh}" stroke="rgba(0,0,0,.35)" stroke-width="1.2"/>
  <path d="${shirt}" fill="${c1}"/><g clip-path="url(#${id}s)" fill="${c2}">${P}</g>
  <g fill="none" stroke="${c2}" stroke-width="3.2"><path d="M42 5 Q50 13 58 5"/><path d="M8 27 L17 41"/><path d="M92 27 L83 41"/></g>
  <path d="${shirt}" fill="none" stroke="rgba(0,0,0,.4)" stroke-width="1.4"/></svg>`;
}
function drawMoment() {
  const pw = document.getElementById('pw'); if (pw) pw.classList.toggle('live', !MO); { const mt = document.getElementById('match'); if (mt) mt.classList.toggle('mom', !!MO); }
  if (!cx) return;
  if (!MO) { g3Hide(); renderStats(); return; }
  if (MO.type === 'hl' || MO.type === 'rep') return hlRender();
}
function flash(text) {
  const el = document.getElementById('mflash'); if (!el) return;
  el.textContent = text; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
}
