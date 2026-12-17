'use strict';
/* ================= people: captain & set pieces, the opponent report & game plan,
   press conferences, and players who come to you with requests ================= */

/* ---------- captain and set-piece takers ----------
   Stored in u.tac (cap, pen, fk, ck) so they travel into the match with the rest of the tactics.
   null means "the best man on the pitch", which is also the fallback when the chosen man isn't playing. */
const SP_ROLES = { cap: 'Anfører', pen: 'Straffespark', fk: 'Frispark', ck: 'Hjørnespark' };
const SP_HELP = {
  cap: 'Løfter holdet en smule, mens han er på banen, mere hvis han er en Leder, og får dine peptalks til at virke bedre.',
  pen: 'Tager vores straffespark, i kampen og først i en straffesparkskonkurrence. Afslutning er afgørende.',
  fk: 'Står over frispark på skudafstand. Både afslutning og aflevering tæller.',
  ck: 'Slår vores hjørnespark. Aflevering afgør, hvor godt de bliver slået.'
};
function spScore(k, p) {
  const a = p.a;
  if (k === 'cap') return ovr(p) * 0.5 + Math.min(p.age, 32) * 0.9 + (p.trait === 'Leader' ? 25 : 0) + (p.trait === 'Loyal' ? 4 : 0) - (p.trait === 'Hot-headed' ? 10 : 0) + (p.pos === 'GK' ? -4 : 0);
  if (p.pos === 'GK') return -99;
  if (k === 'pen') return a.sho * 2 + a.phy * 0.2 + (p.trait === 'Big-game player' ? 3 : 0);
  if (k === 'fk') return a.sho * 1.1 + a.pas * 1.1;
  return a.pas * 1.6 + a.dri * 0.3;
}
/* who does it: the chosen man if he is among ids, else the best of ids */
function spPick(k, ids, tac) {
  const t = tac || U().tac, ch = t[k];
  if (ch != null && ids.includes(ch) && P(ch)) return ch;
  const ps = ids.map(P).filter(Boolean).sort((a, b) => spScore(k, b) - spScore(k, a));
  return ps.length ? ps[0].id : null;
}
/* in a match, from our players on the pitch */
const spOn = k => (M ? spPick(k, M.on.u.map(x => x.id), M.tac.u) : null);
/* the captain's effect on a side's ratings: a small lift, bigger for a Leader */
function capLift(lineup, tac) {
  if (!tac || tac.cap === undefined) return 1;
  const ids = lineup.map(x => x.p.id), c = spPick('cap', ids, tac); if (c == null) return 1;
  return 1 + (P(c).trait === 'Leader' ? 0.012 : 0.005);
}
function rolesPanel() {
  const u = U(), xi = u.xi.filter(id => id != null && P(id));
  const sel = k => { const eff = spPick(k, xi), ch = u.tac[k];
    const opts = [`<option value="">Auto (${eff != null ? esc(pname(P(eff))) : 'ingen'})</option>`, ...clubPlayers(u.club).filter(p => k === 'cap' || p.pos !== 'GK').sort((a, b) => spScore(k, b) - spScore(k, a)).map(p => `<option value="${p.id}" ${ch === p.id ? 'selected' : ''}>${esc(pname(p))}${xi.includes(p.id) ? '' : ' (ikke i startelleveren)'}</option>`)];
    return `<label class="fld sp"><span>${SP_ROLES[k]} <i class="muted" title="${esc(SP_HELP[k])}">ⓘ</i></span><select data-act="sprole" data-k="${k}" aria-label="${SP_ROLES[k]}">${opts.join('')}</select></label>`; };
  return `<h4>Anfører og dødbolde</h4><div class="sproles">${Object.keys(SP_ROLES).map(sel).join('')}</div>
    <p class="muted small">Auto vælger den bedste mand på banen. Spiller dit valg ikke, overtager den bedste mand på banen.</p>`;
}

/* ---------- opponents' styles ----------
   Every AI club has its own way of playing, fixed for a season with the odd change of coach */
function clubStyle(c) {
  if (c.press == null) { const h = (c.id * 2654435761 >>> 0) % 1000; c.press = h % 3; c.style = Math.floor(h / 3) % 3; c.width = Math.floor(h / 9) % 3;
    // Local playing styles influence only some clubs, never an individual player's ability.
    if (h % 5 < 2) {
      if (S.nation === 'de') c.press = 2;
      if (S.nation === 'es') c.style = 0;
      if (S.nation === 'it') c.press = 0;
      if (S.nation === 'nl') c.width = 2;
    }
  }
  return { press: c.press, style: c.style, width: c.width };
}
const STYLE_N = { press: ['ligger dybt', 'mellemblok', 'presser højt'], style: ['korte afleveringer', 'blandet spil', 'direkte, lange bolde'], width: ['smalt', 'normal bredde', 'bredt'] };

/* ---------- game plans ---------- */
const PLANS = {
  none: { n: 'Vores normale spil', d: 'Ingen særlige instrukser; taktikken er som du har sat den.' },
  mark: { n: 'Mandsopdæk deres farligste mand', d: 'Han får langt mindre af bolden; en af vores midtbanespillere er optaget af ham.' },
  press: { n: 'Pres dem højt', d: 'Sætter presset til højt. Giver en fordel mod en svag opbygning, men en høj linje kan løbes bag.' },
  counter: { n: 'Dybt forsvar og kontra', d: 'Lavt pres og direkte spil: solidt bagtil (+5 % forsvar, −4 % midtbane), og hurtige angribere får plads.' },
  wide: { n: 'Angrib deres kanter', d: 'Sætter bredden til bred, så backerne går med frem. Giver en fordel, hvor de har for få til at dække en kant.' }
};
/* the settings a plan puts on our tactics (press, wide and counter are shortcuts; their pay-off comes from the matchups) */
const PLAN_TAC = { press: { press: 2 }, wide: { width: 2 }, counter: { press: 0, style: 2 } };
/* the plan's own multipliers on both sides' ratings, on top of the matchups */
function planMods(k) {
  const m = { u: { att: 1, mid: 1, def: 1 }, o: { att: 1, mid: 1, def: 1 } };
  if (k === 'mark') { m.o.att = 0.965; m.u.mid = 0.985; }
  if (k === 'counter') { m.u.def = 1.05; m.u.mid = 0.96; }
  return m;
}
/* the net effect, for the assistant's recommendation: the plan's own effect plus the advantages it wins or loses,
   with the opponent answering it the way they will at kickoff */
function planValue(k, o) {
  const m = planMods(k), Uu = clubLineup(U().club), O = clubLineup(o.id);
  const U2 = { ...Uu, tac: { ...Uu.tac, ...(PLAN_TAC[k] || {}) } };
  return (m.u.att / m.o.def + m.u.mid / m.o.mid + m.u.def / m.o.att) - 3 + muNet(matchups(U2, muOpp(U2, O)));
}
function staffStyle(s) {
  return [
    {name:'Forsigtig',plan:'mark',text:'Foretrækker mandsopdækning, når planerne står lige.'},
    {name:'Energisk',plan:'press',text:'Foretrækker højt pres ved små forskelle.'},
    {name:'Direkte',plan:'counter',text:'Går efter kontraen ved små forskelle.'},
    {name:'Offensiv',plan:'wide',text:'Søger helst plads på kanterne ved små forskelle.'}
  ][s.id%4];
}
function planAdvice(o) {
  const assistant = U().staff.assistant, preferred = staffStyle(assistant).plan;
  // A less experienced assistant distinguishes fewer small differences.
  // Never advise losing ground compared with keeping the current tactics.
  const baseline = planValue('none', o);
  const plans = Object.keys(PLANS).map(k => ({ k, gain: planValue(k,o) - baseline }))
    .filter(x => x.gain > 0.0001).sort((a,b) => b.gain - a.gain);
  if (!plans.length) return 'none';
  const close = plans.find(x => x.k === preferred && plans[0].gain-x.gain <= (20-assistant.r)*0.001);
  return (close || plans[0]).k;
}
function curPlan(fx) { const u = U(), p = u.plan; return p && p.s === S.season && p.wk === S.week && p.fx === fixKey(fx) ? p : null; }
const fixKey = fx => (fx ? `${fx.h}-${fx.a}-${fx.cup ? 'c' + fx.rd : 'l'}` : '');
function dangerMan(cid) { const L = clubLineup(cid); return L.lineup.filter(x => x.pos !== 'GK').map(x => x.p).sort((a, b) => (b.a.sho * 1.2 + b.a.dri + b.a.pac * 0.6) - (a.a.sho * 1.2 + a.a.dri + a.a.pac * 0.6))[0] || null; }
/* applied to live ratings during the match (R in match.js) */
function planApply(s, r) {
  if (!M || !M.plan || M.plan.k === 'none') return r;
  const m = planMods(M.plan.k)[s];
  // marking only matters while their man is on the pitch
  if (M.plan.k === 'mark' && !M.on.o.some(x => x.id === M.plan.mark)) return r;
  return { ...r, att: r.att * m.att, mid: r.mid * m.mid, def: r.def * m.def };
}
function opponentPanel(fx, o) {
  const os = clubStyle(o), dm = dangerMan(o.id), adv = planAdvice(o), cur = curPlan(fx), k = cur ? cur.k : 'none';
  const chip = t => `<span class="schip">${esc(t)}</span>`;
  const opts = Object.entries(PLANS).map(([key, v]) => `<button class="plan ${k === key ? 'on' : ''}" data-act="plan" data-k="${key}" aria-pressed="${k === key}"><b>${key === 'mark' && dm ? `Mandsopdæk ${esc(pname(dm))}` : esc(v.n)}${key === adv ? ' <em>Assistentens valg</em>' : ''}</b><small>${esc(v.d)}</small></button>`).join('');
  return `<section class="panel oprep"><h3>Rapport om modstanderen</h3>
    <p class="styles">${chip(o.formation)}${chip(STYLE_N.press[os.press])}${chip(STYLE_N.style[os.style])}${chip(STYLE_N.width[os.width])}</p>
    ${dm ? `<p class="dman"><span class="fc">${face(dm, 40)}</span><span><b>Farligste mand: ${plink(dm, esc(fullname(dm)))}</b><small>${roleOf(dm)} · ${dm.gls} mål i sæsonen · fart ${dm.a.pac}, afslutning ${dm.a.sho}, dribling ${dm.a.dri}</small></span></p>` : ''}
    <h4>Kampplan</h4><div class="plans">${opts}</div></section>`;
}

/* ---------- press conferences ----------
   One question before each match. Bold answers raise the stakes: they pay off with a win and cost you with a defeat. */
function pressQuestion(fx, o) {
  const c = myClub(), u = U(), last = u.results || [];
  const streak = r => { let n = 0; for (let i = last.length - 1; i >= 0 && last[i] === r; i--) n++; return n; };
  const top = clubPlayers(c.id).sort((a, b) => b.gls - a.gls)[0];
  if (fx.cup && o.div < c.div) return { k: 'upset', q: `${o.name} spiller en division over jer. Kan I lave en overraskelse?` };
  if (fx.cup) return { k: 'cup', q: `Hvor seriøst tager I ${INT_NAMES[fx.intl] || cupName()}?` };
  if (streak('L') >= 3) return { k: 'job', q: `Det er ${streak('L')} nederlag i træk. Står dit job på spil?` };
  if (streak('W') >= 3) return { k: 'run', q: `${streak('W')} sejre i træk. Hvor længe kan det her fortsætte?` };
  if (S.week > 3 && c.div === o.div && Math.abs(posOf(c.id) - posOf(o.id)) <= 2) return { k: 'six', q: `I ligger nr. ${posOf(c.id)}, de ligger nr. ${posOf(o.id)}. Er det en seks-points-kamp?` };
  if (top && top.gls >= 4) return { k: 'star', q: `${pname(top)} har allerede scoret ${top.gls} mål. Er han den bedste i divisionen?`, pid: top.id };
  return { k: 'gen', q: `Hvad forventer du af ${o.name}?` };
}
/* three answers: bold, measured, and a deflection. now = straight away; win / lose = after the match */
function pressAnswers(q) {
  const A = (t, tone, now, win, lose) => ({ t, tone, now, win, lose });
  const bold = { upset: 'Vi tager derhen for at vinde. De bør være nervøse.', cup: 'Vi vil vinde den. Så enkelt er det.', job: 'Jeg er den rette mand. Døm mig til sommer.', run: 'Hvorfor stoppe? Vi kan slå alle.', six: 'Den er kæmpestor, og vi vinder den.', star: 'Den bedste i landet, for slet ikke at tale om divisionen.', gen: 'Vi slår dem. Det er jeg sikker på.' }[q.k];
  const mid = { upset: 'Vi har respekt for dem, men på en god dag kan alt ske.', cup: 'Alle turneringer betyder noget. Vi tager den seriøst.', job: 'Resultaterne skal blive bedre. Det starter på lørdag.', run: 'Vi tager én kamp ad gangen.', six: 'Hver kamp giver tre point. Vi forbereder os ordentligt.', star: 'Han er i storform. Holdet gør det muligt.', gen: 'En svær kamp. Vi respekterer dem og spiller vores eget spil.' }[q.k];
  const dfl = { upset: 'Der er intet pres på os. Det hele ligger på dem.', cup: 'Ligaen har førsteprioritet i denne sæson.', job: 'Det spørgsmål må du stille bestyrelsen, ikke mig.', run: 'Jeg kigger ikke på tabellen på det her tidspunkt.', six: 'Lad os tale sammen efter kampen.', star: 'Jeg fremhæver ikke enkelte spillere.', gen: 'Jeg vil hellere tale om mit eget hold.' }[q.k];
  const boldNow = q.k === 'job' ? { conf: 2, mor: 2 } : { mor: 3 }, dflNow = q.k === 'job' ? { conf: -3 } : q.k === 'cup' ? { mor: -2 } : q.k === 'star' ? { star: -3 } : {};
  return [
    A(bold, 'Modigt', boldNow, { conf: 3, mor: 3 }, { conf: -4, mor: -3 }),
    A(mid, 'Afmålt', q.k === 'star' ? { mor: 1 } : {}, { conf: 1 }, {}),
    A(dfl, 'Undvigende', dflNow, {}, {})
  ];
}
function pressState(fx) { const p = U().press; return p && p.s === S.season && p.wk === S.week && p.fx === fixKey(fx) ? p : null; }
function answerPress(fx, o, i) {
  const u = U(), q = pressQuestion(fx, o), a = pressAnswers(q)[i]; if (!a || pressState(fx)) return;
  u.press = { s: S.season, wk: S.week, fx: fixKey(fx), q: q.q, k: q.k, a: i, opp: o.id, done: false };
  applyPress(a.now, q);
  S.news.unshift(`${u.name || 'Manageren'}: “${a.t}”`); if (S.news.length > 30) S.news.length = 30;
}
function applyPress(e, q) {
  const u = U();
  if (e.conf) u.conf = clamp(u.conf + e.conf, 0, 100);
  if (e.mor) for (const p of clubPlayers(u.club)) p.morale = clamp(p.morale + e.mor, 0, 100);
  if (e.star && q && q.pid && P(q.pid)) P(q.pid).morale = clamp(P(q.pid).morale + e.star, 0, 100);
}
/* after the match: bold words judged by the result */
function resolvePress(gf, ga) {
  const u = U(), p = u.press; if (!p || p.done) return null;
  p.done = true;
  const a = pressAnswers({ k: p.k })[p.a], e = gf > ga ? a.win : gf < ga ? a.lose : {};
  applyPress(e);
  if (p.a === 0 && gf > ga) return 'Dine modige ord før kampen ser godt ud nu. Bestyrelsen og spillerne har lagt mærke til det.';
  if (p.a === 0 && gf < ga) return 'Dine modige ord før kampen er kommet tilbage som en boomerang.';
  return null;
}
function pressPanel(fx, o) {
  const st = pressState(fx), q = pressQuestion(fx, o), A = pressAnswers(q);
  if (st) return `<section class="panel press"><h3>Pressemøde</h3><p class="pq">“${esc(st.q)}”</p><p class="pa">Dig: “${esc(pressAnswers({ k: st.k })[st.a].t)}”</p><p class="muted small">${st.a === 0 ? 'Modige ord: en sejr bliver så meget sødere, et nederlag så meget mere smertefuldt.' : st.a === 1 ? 'Et fornuftigt svar. Ingen vil holde det imod dig.' : 'Du gav dem intet at skrive om.'}</p></section>`;
  return `<section class="panel press"><h3>Pressemøde <small>valgfrit</small></h3><p class="pq">“${esc(q.q)}”</p>
    <div class="pans">${A.map((a, i) => `<button class="pan" data-act="press" data-v="${i}"><em>${a.tone}</em><span>“${esc(a.t)}”</span></button>`).join('')}</div></section>`;
}

/* ---------- player requests and promises ----------
   Players left out ask for games; players worth more than they earn ask for a new deal. Answer from the message.
   Promises are tracked: keep them and the player (and the dressing room) trust you more; break them and it costs. */
const trust = () => { const u = U(); return u.trust ?? (u.trust = 60); };
function openChat(pid) { return S.inbox.find(m => m.type === 'chat' && m.data && m.data.pid === pid && !m.data.done); }
const promiseFor = pid => (U().promises || []).find(x => x.pid === pid);
function playerTalks() {
  const u = U(), mine = clubPlayers(u.club).filter(p => !p.loan && !p.inj);
  if (S.week < 3 || S.inbox.some(m => m.type === 'chat' && !m.data.done && S.week - m.data.wk < 1)) return;
  const avgO = avg(mine.map(ovr));
  // expire unanswered requests: ignoring a player is an answer too
  for (const m of S.inbox) if (m.type === 'chat' && m.data && !m.data.done && (S.week - m.data.wk >= 2 || m.data.s !== S.season)) {
    m.data.done = true; m.data.ans = 'ignored'; const p = P(m.data.pid); if (p) p.morale = clamp(p.morale - 6, 0, 100);
  }
  const cands = [];
  for (const p of mine) {
    if (openChat(p.id) || promiseFor(p.id) || (p.talkS === S.season && S.week - (p.talkW || 0) < 8)) continue;
    if ((p.bench || 0) >= 4 && ovr(p) >= avgO - 3 && p.age >= 19) cands.push({ p, k: 'games', w: (p.trait === 'Ambitious' ? 2 : p.trait === 'Loyal' ? 0.4 : 1) * (1 + (ovr(p) - avgO) / 10) });
    if (p.contract <= 2 && wageFor(p) > p.wage * 1.3 && p.age <= 31 && ovr(p) >= avgO) cands.push({ p, k: 'contract', w: p.trait === 'Ambitious' ? 1.5 : 0.8 });
  }
  if (!cands.length || rnd() > 0.35) return;
  const c = wpick(cands, x => Math.max(0.1, x.w)), p = c.p;
  p.talkS = S.season; p.talkW = S.week;
  if (c.k === 'games') mail(`${fullname(p)} vil gerne tale med dig`, `${esc(pname(p))} banker på din dør: “Jeg har ikke startet inde i ${p.bench} kampe. Jeg kom ikke hertil for at sidde på bænken. Jeg vil spille.”`, 'chat', { pid: p.id, kind: 'games', wk: S.week, s: S.season, done: false });
  else mail(`${fullname(p)} vil have en ny aftale`, `${esc(pname(p))}s agent ringer: “Han tjener ${money(p.wage)} om ugen og har ${p.contract} ${p.contract > 1 ? 'sæsoner' : 'sæson'} tilbage af kontrakten. Spillere på hans niveau tjener omkring ${money(wageFor(p))}. Han vil gerne tale om det.”`, 'chat', { pid: p.id, kind: 'contract', wk: S.week, s: S.season, done: false });
}
function chatOptions(m) {
  const p = P(m.data.pid); if (!p) return [];
  if (m.data.kind === 'games') return [['promise', 'Lov ham spilletid', 'Han starter inde i mindst 3 af de næste 5 kampe.'], ['earn', 'Bed ham kæmpe for pladsen', p.trait === 'Professional' ? 'Han bider tænderne sammen og knokler.' : 'Det bryder han sig ikke om.'], ...(p.age <= 23 ? [['loan', 'Tilbyd ham et lejeophold', 'Spilletid i en anden klub frem til sommer.']] : [])];
  return [['talk', 'Start forhandlinger nu', 'Gå direkte til kontraktforhandlingerne.'], ['promise', 'Lov forhandlinger inden sommer', 'Tilbyd ham en ny aftale, før sæsonen slutter.'], ['no', 'Ikke nu', 'Han bliver skuffet.']];
}
function answerChat(id, k) {
  const u = U(), m = S.inbox.find(x => x.id === id); if (!m || m.data.done) return;
  const p = P(m.data.pid); if (!p || !isMine(p)) { m.data.done = true; return; }
  const t = trust() / 60;
  m.data.done = true; m.data.ans = k;
  u.promises = u.promises || [];
  if (m.data.kind === 'games') {
    if (k === 'promise') { u.promises.push({ pid: p.id, kind: 'games', left: 5, got: 0, need: 3, s: S.season }); p.morale = clamp(p.morale + 6 * t, 0, 100); return `${pname(p)} er glad: han regner med at starte inde i mindst 3 af de næste 5 kampe.`; }
    if (k === 'earn') { const d = p.trait === 'Professional' ? 2 : p.trait === 'Ambitious' ? -14 : -8; p.morale = clamp(p.morale + d, 0, 100); if (p.trait === 'Ambitious' && p.morale < 35) { p.listed = true; mail(`${fullname(p)} vil væk`, `${esc(pname(p))} har bedt om at blive solgt. Han er sat på transferlisten.`, 'news'); } return d > 0 ? `${pname(p)} accepterer det og lover at arbejde hårdere.` : `${pname(p)} forlader dit kontor utilfreds.`; }
    if (k === 'loan') { p.morale = clamp(p.morale + 2, 0, 100); setTimeout(() => loanOutDialog(p.id), 0); return null; }
  } else {
    if (k === 'talk') { setTimeout(() => renewDialog(p.id), 0); return null; }
    if (k === 'promise') { u.promises.push({ pid: p.id, kind: 'contract', s: S.season }); p.morale = clamp(p.morale + 4 * t, 0, 100); return `${pname(p)} venter, så længe et nyt tilbud kommer inden sommer.`; }
    if (k === 'no') { p.morale = clamp(p.morale - 10, 0, 100); return `${pname(p)} er skuffet.`; }
  }
  return null;
}
function keptPromise(p, kept, what) {
  const u = U();
  u.trust = clamp(trust() + (kept ? 4 : -10), 0, 100);
  if (kept) { p.morale = clamp(p.morale + 8, 0, 100); mail(`Løfte holdt: ${fullname(p)}`, `${esc(pname(p))} er glad: du holdt dit løfte om ${what}. Det har omklædningsrummet bemærket.`, 'staff', { pid: p.id }); }
  else {
    p.morale = clamp(p.morale - 20, 0, 100);
    for (const q of clubPlayers(u.club)) if (q !== p) q.morale = clamp(q.morale - 3, 0, 100);
    mail(`Løfte brudt: ${fullname(p)}`, `${esc(pname(p))} føler sig svigtet: du lovede ham ${what}. Det rygtes i omklædningsrummet, og truppens tillid til dig er faldet.`, 'staff', { pid: p.id });
  }
}
/* after each of our matches: count starts against promises, and track who is being left out */
function promisesAfterMatch(startedIds) {
  const u = U(), started = new Set(startedIds);
  for (const p of clubPlayers(u.club)) { if (started.has(p.id)) p.bench = 0; else if (available(p)) p.bench = (p.bench || 0) + 1; }
  for (const pr of u.promises || []) {
    if (pr.kind !== 'games' || pr.done) continue;
    const p = P(pr.pid); if (!p || !isMine(p)) { pr.done = true; continue; }
    // a match he couldn't play (injured, banned) doesn't count against you
    if (!available(p) && !started.has(p.id)) continue;
    pr.left--; if (started.has(p.id)) pr.got++;
    if (pr.got >= pr.need) { pr.done = true; keptPromise(p, true, 'spilletid'); }
    else if (pr.left < pr.need - pr.got) { pr.done = true; keptPromise(p, false, 'spilletid'); }
  }
  u.promises = (u.promises || []).filter(x => !x.done);
}
/* a contract promise is kept by any new deal this season; checked when he renews and at the season's end */
function promisesOnRenew(p) {
  const u = U(), pr = (u.promises || []).find(x => x.pid === p.id && x.kind === 'contract');
  if (pr) { pr.done = true; keptPromise(p, true, 'en ny kontrakt'); u.promises = u.promises.filter(x => !x.done); }
}
function promisesSeasonEnd() {
  const u = U();
  for (const pr of u.promises || []) { const p = P(pr.pid); if (pr.kind === 'contract' && p && isMine(p)) keptPromise(p, false, 'en ny kontrakt inden sommer'); }
  u.promises = (u.promises || []).filter(x => x.kind === 'games');
}
function chatBlock(m) {
  const p = P(m.data.pid);
  if (!p) return '';
  if (m.data.done) return `<p class="muted">${{ promise: 'Du gav ham et løfte.', earn: 'Du bad ham kæmpe for pladsen.', loan: 'Du tilbød ham et lejeophold.', talk: 'Du startede kontraktforhandlinger.', no: 'Du afviste ham.', ignored: 'Du svarede aldrig.' }[m.data.ans] || 'Besvaret.'}</p>`;
  return `<div class="chatopts">${chatOptions(m).map(([k, l, d], i) => `<button class="btn ${i ? '' : 'go'}" data-act="chat" data-id="${m.id}" data-k="${k}"><b>${esc(l)}</b><small>${esc(d)}</small></button>`).join('')}</div><p class="muted small">Truppens tillid til dig: ${trustLabel()}. ${promiseFor(p.id) ? '' : 'Løfter, du holder, øger den; brudte løfter koster langt mere.'}</p><div class="row"><button class="btn ghost" data-act="player" data-id="${p.id}">Se spiller</button></div>`;
}
const trustLabel = () => { const t = trust(); return t >= 80 ? 'meget høj' : t >= 62 ? 'god' : t >= 45 ? 'rimelig' : t >= 30 ? 'vaklende' : 'lav'; };
function promisesPanel() {
  const ps = (U().promises || []).map(pr => { const p = P(pr.pid); if (!p) return ''; return `<li><span class="click" data-act="player" data-id="${p.id}">${esc(pname(p))}</span><b>${pr.kind === 'games' ? `${pr.got} af ${pr.need} starter · ${pr.left} kampe tilbage` : 'Ny aftale inden sommer'}</b></li>`; }).join('');
  return `<section class="panel"><h3>Løfter <small>tillid: ${trustLabel()}</small></h3><ul class="kv">${ps || '<li class="muted">Ingen udestående løfter.</li>'}</ul></section>`;
}

/* ---------- difficulty: how hard the moments you play are; the simulated match around them never changes ---------- */
const DIFF = {
  easy:   { n: 'Let',   d: 'Skud og afleveringer går tættere på, hvor du sigter, og deres målmand og forsvarere er et skridt langsommere.',
            aim: 0.6, pass: 0.65, gk: 0.93, tackle: 0.6, cd: 1.4, soMiss: 0.6, soSave: 0.8, ourGk: 1.2 },
  normal: { n: 'Normal', d: 'Spillet, som det er tænkt.',
            aim: 1, pass: 1, gk: 1, tackle: 1, cd: 1, soMiss: 1, soSave: 1, ourGk: 1 },
  hard:   { n: 'Svær',   d: 'Mindre plads til fejl: skuddene går længere forbi, målmændene er skarpere, og tacklingerne kommer hurtigere.',
            aim: 1.3, pass: 1.25, gk: 1.06, tackle: 1.35, cd: 0.8, soMiss: 1.35, soSave: 1.15, ourGk: 0.85 }
};
const diffKey = () => (S && S.u && DIFF[S.u.diff]) ? S.u.diff : 'normal';
const dv = k => DIFF[diffKey()][k];
function diffPicker(name, cur) {
  return `<div class="diffpick" role="radiogroup" aria-label="Sværhedsgrad">${Object.entries(DIFF).map(([k, x]) =>
    `<label class="dopt${k === cur ? ' on' : ''}" title="${esc(x.d)}"><input type="radio" name="${name}" value="${k}" ${k === cur ? 'checked' : ''}><b>${x.n}</b></label>`).join('')}</div>`;
}
