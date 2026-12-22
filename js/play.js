'use strict';
/* ================= Dit træk (prototype) =================
   The player draws a move for three men on a board and then plays it on the training ground.
   U().play = { name, men: [{ x, y, run: [{x,y}] }], legs: [{ to, s, high }], tries, goals }
     men[0] starts with the ball. A leg is a pass to men[to], who meets it s metres along his run.
   In 3D the men run by themselves. The runs are started so each man reaches his spot in stride; the player's part is
   the moment of each pass (the ring), and then the finish, with the normal controls. The defenders are the normal
   ones: they mark, so a run without a pass drags a man away. */
const PLAY_DRILL = { title: 'Dit træk', hint: 'Tryk, når ringen lukker sig om krydset. Så rammer du løbet.', k: 'play', x: 34, y: 34, a: 2, d: 3 };
const PLAY_DEFS = [[22, 20], [34, 18.5], [46, 20]];
const PLAY_W = 68, PLAY_H = 44, PLAY_RUN = 34, PLAY_LEGS = 3;
const playDefault = () => ({
  name: 'Bagom', tries: 0, goals: 0,
  men: [{ x: 30, y: 37, run: [] }, { x: 45, y: 25, run: [{ x: 41, y: 31 }] }, { x: 20, y: 25, run: [{ x: 22, y: 19 }, { x: 28, y: 11 }] }],
  legs: [{ to: 1, s: 7.2 }, { to: 2, s: 13 }]
});
const playNow = () => U().play || (U().play = playDefault());
const pathOf = m => [{ x: m.x, y: m.y }, ...m.run];
const pathLen = pts => pts.reduce((n, p, i) => i ? n + d2(p, pts[i - 1]) : 0, 0);
function pathAt(pts, s) {
  for (let i = 1; i < pts.length; i++) {
    const L = d2(pts[i], pts[i - 1]);
    if (s <= L) { const k = L ? s / L : 0; return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k }; }
    s -= L;
  }
  const e = pts[pts.length - 1]; return { x: e.x, y: e.y };
}
/* the point of the path nearest to q, as metres along it, looking only between s0 and s1 */
function pathNear(pts, q, s0 = 0, s1 = 1e9) {
  let s = 0, best = { s: s0, d: 1e9 };
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = d2(a, b); if (!L) continue;
    const t = clamp(((q.x - a.x) * (b.x - a.x) + (q.y - a.y) * (b.y - a.y)) / (L * L), 0, 1), at = clamp(s + t * L, s0, s1);
    if (at >= s && at <= s + L) { const d = d2(q, pathAt(pts, at)); if (d < best.d) best = { s: at, d }; }
    s += L;
  }
  if (best.d === 1e9) best.d = d2(q, pathAt(pts, s0));
  return best;
}
/* who has the ball after n passes, and how far along his run he is */
function playHolder(pl, n = pl.legs.length) { const l = pl.legs[n - 1]; return l ? { i: l.to, s: l.s } : { i: 0, s: 0 }; }
const playMin = (pl, i, n = pl.legs.length) => pl.legs.slice(0, n).reduce((s, l) => l.to === i ? l.s : s, 0);

/* ---------- the board ---------- */
let PB = null;
/* three of today's men: the best passer starts, and the two most attacking players run */
function playMen() {
  const xi = bestXI(clubPlayers(U().club), U().tac.formation).xi.map(P).filter(p => p && p.pos !== 'GK');
  const a = xi.slice().sort((p, q) => (q.pos === 'MF') * 6 + q.a.pas - (p.pos === 'MF') * 6 - p.a.pas)[0];
  const rest = xi.filter(p => p !== a).sort((p, q) => (q.pos === 'FW') * 9 + q.a.pac + q.a.sho - (p.pos === 'FW') * 9 - p.a.pac - p.a.sho);
  return [a, rest[0], rest[1]].filter(Boolean);
}
function playBoard() {
  if (M?.practice) practiceExit(false);
  if (M) return;
  const men = playMen();
  if (men.length < 3) return toast('Der er for få spillere klar til træning.');
  PB = { mode: 'run', men, drag: null };
  modal(`<div class="pbHead"><h2>Dit træk <small>prototype</small></h2><label>Navn <input id="playName" maxlength="24" value="${esc(playNow().name)}"></label></div>
    <div class="pbGrid"><svg id="playSvg" viewBox="0 -2 68 46" role="img" aria-label="Taktiktavle. Målet er øverst."></svg><div id="playSide"></div></div>`, false, 'playmk');
  const svg = document.getElementById('playSvg');
  svg.onpointerdown = e => pbPointer('down', e); svg.onpointermove = e => pbPointer('move', e);
  svg.onpointerup = e => pbPointer('up', e); svg.onpointercancel = () => { PB.drag = null; pbDraw(); };
  document.getElementById('playName').onchange = e => { playNow().name = e.target.value.trim() || 'Mit træk'; save(); };
  pbDraw();
}
const PB_HELP = {
  place: 'Træk spillerne derhen, hvor de skal starte. Nr. 1 har bolden. De kan ikke starte bag forsvaret.',
  run: 'Træk fra en spiller for at tegne hans løb. Et løb uden aflevering kan lokke en forsvarer væk.',
  ball: 'Tryk på løbet, hvor næste spiller skal have bolden. Tryk på et tal for at skifte mellem flad og høj bold.'
};
function pbDraw() {
  const svg = document.getElementById('playSvg'), side = document.getElementById('playSide'); if (!svg || !side) return;
  const pl = playNow(), n = v => v.toFixed(2);
  let s = `<rect x="0" y="-2" width="68" height="46" fill="#155d38"/>`;
  for (let i = 0; i < 6; i += 2) s += `<rect x="0" y="${i * 7.6}" width="68" height="7.6" fill="#1a6a41"/>`;
  s += `<g fill="none" stroke="#ffffffb0" stroke-width=".3"><path d="M0 0H68M13.84 0V16.5H54.16V0M24.84 0V5.5H43.16V0"/><path d="M26.7 16.5A9.15 9.15 0 0 0 41.3 16.5"/><rect x="30.34" y="-1.6" width="7.32" height="1.6" fill="#ffffff40"/></g>`;
  for (const [x, y] of [...PLAY_DEFS, [34, 1.2]]) s += `<circle cx="${x}" cy="${y}" r="1.5" fill="#c8432c" stroke="#fff" stroke-width=".25"/>`;
  // runs
  pl.men.forEach((m, i) => { const run = PB.drag?.i === i && PB.drag.run ? PB.drag.run : m.run; if (!run.length) return;
    const pts = [m, ...run], e = pts[pts.length - 1], back = pathAt(pts, Math.max(0, pathLen(pts) - 1.6)), an = Math.atan2(e.y - back.y, e.x - back.x);
    s += `<path d="M${pts.map(p => n(p.x) + ' ' + n(p.y)).join('L')}" fill="none" stroke="#fff" stroke-width=".55" stroke-dasharray="1.3 .8" stroke-linejoin="round"/><path d="M${n(e.x + Math.cos(an))} ${n(e.y + Math.sin(an))}L${n(e.x + Math.cos(an + 2.4) * 1.5)} ${n(e.y + Math.sin(an + 2.4) * 1.5)}L${n(e.x + Math.cos(an - 2.4) * 1.5)} ${n(e.y + Math.sin(an - 2.4) * 1.5)}Z" fill="#fff"/>`; });
  // passes
  let from = { x: pl.men[0].x, y: pl.men[0].y };
  const ends = pl.legs.map(l => { const a = from; from = pathAt(pathOf(pl.men[l.to]), l.s); return [a, from, l]; });
  for (const [a, b, l] of ends) { const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 - (l.high ? 6 : 0); s += `<path d="M${n(a.x)} ${n(a.y)}Q${n(mx)} ${n(my)} ${n(b.x)} ${n(b.y)}" fill="none" stroke="#ffd23f" stroke-width=".6"/>`; }
  pl.men.forEach((m, i) => { s += `<g><circle cx="${n(m.x)}" cy="${n(m.y)}" r="2.1" fill="#ceff54" stroke="#0b2417" stroke-width=".4"/><text x="${n(m.x)}" y="${n(m.y + .85)}" font-size="2.5" font-weight="800" text-anchor="middle" fill="#0b2417">${i + 1}</text><text x="${n(clamp(m.x, 6, 62))}" y="${n(m.y + 4.5)}" font-size="2.1" font-weight="600" text-anchor="middle" fill="#fff" stroke="#0b2417" stroke-width=".5" paint-order="stroke">${esc(PB.men[i].ln)}</text>${i ? '' : `<circle cx="${n(m.x + 1.9)}" cy="${n(m.y - 1.7)}" r=".85" fill="#fff" stroke="#0b2417" stroke-width=".25"/>`}</g>`; });
  ends.forEach(([, b, l], k) => { s += `<circle cx="${n(b.x)}" cy="${n(b.y)}" r="1.35" fill="#ffd23f" stroke="#0b2417" stroke-width=".3"/><text x="${n(b.x)}" y="${n(b.y + .75)}" font-size="2.1" font-weight="800" text-anchor="middle" fill="#0b2417">${k + 1}</text>`; });
  svg.innerHTML = s;
  const seg = [['place', '1 Placér'], ['run', '2 Løb'], ['ball', '3 Bold']].map(([k, t]) => `<button data-act="pbMode" data-v="${k}" class="${PB.mode === k ? 'on' : ''}" aria-pressed="${PB.mode === k}">${t}</button>`).join('');
  side.innerHTML = `<div class="seg">${seg}</div><p>${PB_HELP[PB.mode]}</p>
    <p class="small muted">${pl.legs.length ? pl.legs.map((l, k) => `${k + 1}. ${l.high ? 'høj' : 'flad'} til ${esc(PB.men[l.to].ln)}`).join(' · ') : 'Ingen afleveringer endnu.'}${pl.tries ? `<br>${pl.goals} mål i ${pl.tries} forsøg` : ''}</p>
    <div class="row wrap"><button class="btn sm" data-act="pbUndo" ${pl.legs.length ? '' : 'disabled'}>Fjern sidste aflevering</button><button class="btn sm ghost" data-act="pbReset">Nyt træk</button></div>
    <button class="btn go big" data-act="playGo" ${pl.legs.length ? '' : 'disabled'}>Prøv det i 3D</button>`;
}
/* a changed move starts its record afresh, and passes that no longer fit are dropped */
function pbChanged(i) {
  const pl = playNow();
  if (i != null) { const k = pl.legs.findIndex(l => l.to === i && l.s > pathLen(pathOf(pl.men[i])) + 0.1); if (k >= 0) pl.legs.length = k; }
  pl.tries = pl.goals = 0; save(); pbDraw();
}
function pbPointer(type, e) {
  const svg = document.getElementById('playSvg'), pl = playNow();
  const mt = svg.getScreenCTM(); if (!mt) return;
  const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(mt.inverse());
  if (type === 'down') {
    if (PB.mode === 'ball') return pbPass(q);
    const near = pl.men.map((m, i) => ({ i, d: Math.min(d2(m, q), PB.mode === 'run' && m.run.length ? d2(m.run[m.run.length - 1], q) + 1.5 : 99) })).sort((a, b) => a.d - b.d)[0];
    if (near.d > 5) return;
    e.preventDefault(); try { svg.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
    const m = pl.men[near.i], tail = PB.mode === 'run' && d2(m, q) > 3 && m.run.length;   // grabbing the arrow makes the run longer
    PB.drag = { i: near.i, run: PB.mode === 'run' ? (tail ? m.run.slice() : []) : null, tail };
  } else if (type === 'move' && PB.drag) {
    const D = PB.drag, m = pl.men[D.i];
    if (D.run) {
      const p = { x: clamp(q.x, 1.5, 66.5), y: clamp(q.y, 2, 43) }, last = D.run[D.run.length - 1] || m;
      if (d2(p, last) >= 1.8 && pathLen([m, ...D.run, p]) <= PLAY_RUN) { D.run.push({ x: +p.x.toFixed(1), y: +p.y.toFixed(1) }); pbDraw(); }
    } else {
      const x = +clamp(q.x, 2, 66).toFixed(1), y = +clamp(q.y, 21, 42).toFixed(1), dx = x - m.x, dy = y - m.y;
      m.x = x; m.y = y; m.run = m.run.map(p => ({ x: clamp(p.x + dx, 1.5, 66.5), y: clamp(p.y + dy, 2, 43) })); D.moved = true; pbDraw();
    }
  } else if (type === 'up' && PB.drag) {
    const D = PB.drag; PB.drag = null;
    if (D.run ? D.run.length || pl.men[D.i].run.length : D.moved) { if (D.run) pl.men[D.i].run = D.run; pbChanged(D.i); } else pbDraw();
  }
}
function pbPass(q) {
  const pl = playNow();
  const hit = pl.legs.map((l, k) => ({ l, d: d2(pathAt(pathOf(pl.men[l.to]), l.s), q) })).sort((a, b) => a.d - b.d)[0];
  if (hit && hit.d < 1.9) { if (hit.l.high) delete hit.l.high; else hit.l.high = true; return pbChanged(); }
  if (pl.legs.length >= PLAY_LEGS) return toast('Et træk kan højst have tre afleveringer.');
  const h = playHolder(pl), o = pl.men.map((m, i) => ({ i, ...pathNear(pathOf(m), q, playMin(pl, i)) })).filter(x => x.i !== h.i).sort((a, b) => a.d - b.d)[0];
  if (!o || o.d > 5) return toast('Tryk på en medspiller eller hans løb.');
  pl.legs.push({ to: o.i, s: +o.s.toFixed(2) }); pbChanged();
}

/* ---------- on the training ground ---------- */
function placePlay(c, mates) {
  const pl = playNow(), ents = [c, ...mates];
  ents.forEach((e, i) => { const m = pl.men[i]; e.x = e.tx = m.x; e.y = e.ty = m.y; e.vx = e.vy = 0; e.lane = { x: e.x, dy: 0 }; e.runPath = null; });
  H.ball.x = c.x; H.ball.y = c.y - 0.6;
  H.ents.filter(e => e.side === 'd' && !e.gk).forEach((e, i) => { const p = PLAY_DEFS[i % 3]; e.x = e.tx = p[0]; e.y = e.ty = p[1]; });
  const men = ents.map((e, i) => ({ e, pts: pathOf(pl.men[i]), s: 0, start: 0 }));
  H.play = { on: true, k: 0, fly: false, since: 0, late: 0, legs: pl.legs.map(l => ({ ...l })), men };
  // the plan: when each pass leaves and lands if every one is on time, and so when each man has to set off
  let t = 0, from = { i: 0, s: 0 }; const free = [0, 0, 0];
  for (const l of H.play.legs) {
    const m = men[l.to], a = pathAt(men[from.i].pts, from.s), b = pathAt(m.pts, l.s);
    // a ball he runs on to is weighted softly; one he comes to meet is firmer
    const way = pathAt(m.pts, Math.max(0, l.s - 2)); l.drive = l.s > 1 && (b.x - way.x) * (b.x - a.x) + (b.y - way.y) * (b.y - a.y) > 0 ? -0.6 : -0.2;
    const run = playRunTime(m.e, l.s - playMin({ legs: H.play.legs }, l.to, H.play.legs.indexOf(l))), f = playFlight(a, b, l) + PLAY_WIND;
    const go = Math.max(t + 0.8, free[l.to] + run - f);
    l.start = Math.max(0, go + f - run); l.land = go + f; free[from.i] = go; free[l.to] = t = l.land; from = { i: l.to, s: l.s };
  }
}
const PLAY_WIND = WINDUP;
/* a run from standing: about half a second is lost getting up to speed */
const playRunTime = (e, L, v = 0) => L < 0.3 ? 0 : L / e.sp + 0.55 * Math.max(0, 1 - v / e.sp) * Math.min(1, L / 4);
function playFlight(a, b, l) {
  const d = d2(a, b); if (l.high) return loftTf(d, 0.3);
  const v = groundV(d, l.drive); return (v - Math.sqrt(Math.max(4, v * v - 2 * FRIC * d))) / FRIC;
}
/* the pass that is waiting: where it goes, and how early (+) or late (-) it is to play it right now, in seconds */
function playCue() {
  const Q = H?.play; if (!Q?.on || Q.fly || !H.ball.owner) return null;
  const l = Q.legs[Q.k], m = Q.men[l.to], at = pathAt(m.pts, l.s), wait = Math.max(0, l.start + Q.late - H.t);
  const left = wait + playRunTime(m.e, Math.max(0, l.s - m.s), Math.hypot(m.e.vx, m.e.vy));
  let early = left - playFlight(H.ball, at, l) - PLAY_WIND;
  // from the right moment on, the clock counts, even if he has stopped to wait for the ball
  if (early <= 0 && Q.zero == null) Q.zero = H.t + early;
  if (Q.zero != null) early = Math.min(early, Q.zero - H.t);
  return { l, m, at, early };
}
function playTap() {
  const q = playCue(); if (!q || H.windup) return;
  const Q = H.play, c = H.ball.owner, off = Math.abs(q.early);
  Q.err = q.early; Q.worst = Math.abs(Q.worst || 0) > off ? Q.worst : q.early;
  Q.word = off < 0.16 ? 'Perfekt!' : q.early > 0 ? 'For tidligt' : off < 0.5 ? 'Lidt sent' : 'For sent';
  Q.wordT = H.t; Q.tapped = true;
  windup(c, q.l.high ? 'Kick' : 'Pass', () => {
    Q.fly = true; Q.tapped = false;
    pass(c, q.at, !!q.l.high, 0, q.m.e, { loft: 0.3, drive: q.l.drive, off: clamp((off - 0.16) * 5, 0, 4) });
  }, q.at);
  if (H.windup) H.windup.t = H.t + PLAY_WIND;
}
/* once per step: has the pass arrived, and who has it */
function playTick() {
  const Q = H.play; if (!Q?.on || H.over) return;
  const o = H.ball.owner, l = Q.legs[Q.k], m = Q.men[l.to], last = Q.k === Q.legs.length - 1;
  if (!Q.fly) { if (!o) Q.on = false; return; }
  const shotFirst = last && H.shot && H.shooter === m.e;
  if (o === m.e || shotFirst) {
    m.e.gotT2 = H.t; m.s = Math.max(m.s, l.s); Q.late = Math.max(0, H.t - l.land); Q.fly = false; Q.zero = null; Q.k++;
    if (last) { Q.on = false; Q.done = true; const t = document.querySelector('.practiceTip'); if (t) t.textContent = 'Trækket lykkedes. Nu er bolden din: Skyd, aflever eller drible.'; }
  } else if (o || !H.kick) Q.on = false;   // cut out, a heavy touch, or the wrong man: play on normally
}
/* runs the men along their lines; true when he has been told where to go */
function playMove(a, c) {
  const Q = H.play, i = Q.men.findIndex(m => m.e === a); if (i < 0) return false;
  const m = Q.men[i];
  if (a === c) {
    // he sets himself towards the next pass, away from the man in front of him
    const l = Q.legs[Q.k], q = pathAt(Q.men[l.to].pts, l.s), n = d2(a, q) || 1;
    a.tx = a.x + (q.x - a.x) / n * 0.5; a.ty = a.y + (q.y - a.y) / n * 0.5; a.run = 0.35; return true;
  }
  // on time he keeps to his line and the ball finds him there; otherwise, and for the last steps, he goes to meet it
  if (Q.fly && Q.legs[Q.k].to === i && (Q.legs[Q.k].high || Q.err < -0.3 || Q.legs[Q.k].s - m.s < 1.5 || d2(a, H.ball) < 3)) return false;
  const k = Q.legs.findIndex((l, j) => j >= Q.k && l.to === i), gate = k >= 0 ? Q.legs[k].s : pathLen(m.pts);
  a.noSep = true;
  if (k >= 0 && H.t < Q.legs[k].start + Q.late && m.s < 0.1) { a.tx = m.pts[0].x; a.ty = m.pts[0].y; a.run = 0.4; return true; }
  m.s = Math.max(m.s, pathNear(m.pts, a, m.s, Math.min(gate, m.s + 3)).s);
  const T = pathAt(m.pts, Math.min(gate, m.s + 2.2));
  // he keeps his pace through the spot where he meets the ball instead of braking for it
  if (k === Q.k && gate - m.s > 0.8 && gate - m.s < 3) { const d = d2(a, T) || 1; T.x += (T.x - a.x) / d * 3; T.y += (T.y - a.y) / d * 3; }
  a.tx = T.x; a.ty = T.y; a.run = 1; return true;
}
/* the defenders have never seen the move: each follows his own man, half a step behind what he does, and the spare one
   goes to the ball. Every pass draws their eyes to the ball, so they follow their men later the more it moves. Once a pass has been in the air for a moment they read it like in any other attack. */
const PLAY_READ = 0.1, PLAY_WATCH = 0.45;
function playDefend(d) {
  const Q = H.play;
  if (!Q.marks) {
    Q.marks = new Map(); const men = Q.men.slice(1), defs = H.ents.filter(e => e.side === 'd' && !e.gk);
    for (const m of men) { const f = defs.filter(e => !Q.marks.has(e)).sort((p, q) => d2(p, m.e) - d2(q, m.e))[0]; if (f) Q.marks.set(f, m); }
  }
  const m = Q.marks.get(d), c = H.ball.owner, read = PLAY_READ + PLAY_WATCH * Math.min(2, Q.k);
  if (Q.fly && H.t - (H.kick?.t0 ?? H.t) > read && (!m || Q.men[Q.legs[Q.k].to] !== m)) return false;
  if (m) {
    m.trail = m.trail || []; if (!m.trail.length || H.t - m.trail[m.trail.length - 1].t > 0.05) m.trail.push({ t: H.t, x: m.e.x, y: m.e.y });
    while (m.trail.length > 1 && m.trail[1].t <= H.t - read) m.trail.shift();
    const g = goalSide(m.e === c ? m.e : m.trail[0], m.e === c ? 3.4 : 1.7); d.tx = g.x; d.ty = Math.max(1, g.y); d.run = Q.k ? 0.92 : 1;
    // a man who stands still needs no close marking: his defender tucks in and closes the middle, until a run takes him away
    if (m.e !== c && Math.hypot(m.e.vx, m.e.vy) < 2 && !(Q.fly && Q.men[Q.legs[Q.k].to] === m)) { d.tx += ((H.ball.x + 34) / 2 - d.tx) * 0.5; d.run = 0.8; }
  } else {
    // he jockeys for a moment, then goes in: nobody gets to stand on the ball
    const o = c || H.ball, far = d2(d, o) > 13, g = goalSide(o, far ? 13 : c && H.t - (c.gotT2 ?? 0.8) > 1.6 ? 0.4 : 2);
    d.tx = g.x; d.ty = g.y; d.run = far ? 0.45 : 0.7;
  }
  d.lunge = !!c && H.t - (c.gotT2 ?? 0.8) > 1.6 && d2(d, c) < 2; d.noSep = false; d.job = null; return true;
}
/* the lines on the grass and the closing ring */
function playHud() {
  const Q = H?.play; if (!Q || H.over) return;
  const u = UIS;
  if (Q.on) for (const m of Q.men) {
    const L = pathLen(m.pts); if (L - m.s < 1) continue;
    cx.strokeStyle = 'rgba(255,255,255,.6)'; cx.lineWidth = 2.5; cx.setLineDash([2, 7]); cx.lineCap = 'round'; cx.beginPath(); let st = false;
    for (let s = m.s; s <= L; s += 0.8) { const q = pathAt(m.pts, s), p = proj(q.x, q.y, 0.05); if (!p) { st = false; continue; } st ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1]); st = true; }
    cx.stroke(); cx.setLineDash([]); cx.lineCap = 'butt';
  }
  const q = Q.tapped ? null : playCue();
  if (q) {
    const p = proj(q.at.x, q.at.y, 0); if (!p) return;
    const now = Math.abs(q.early) < 0.16, col = now ? '#46e07a' : q.early < 0 ? '#ff7a4d' : '#ffd23f', r = 13 * u;
    cx.save(); cx.strokeStyle = 'rgba(6,18,12,.55)'; cx.lineWidth = 7; cx.beginPath(); cx.arc(p[0], p[1], r, 0, 7); cx.stroke();
    cx.strokeStyle = col; cx.lineWidth = 3.5; cx.beginPath(); cx.arc(p[0], p[1], r, 0, 7); cx.moveTo(p[0] - r * .5, p[1]); cx.lineTo(p[0] + r * .5, p[1]); cx.moveTo(p[0], p[1] - r * .5); cx.lineTo(p[0], p[1] + r * .5); cx.stroke();
    if (q.early > 0) { cx.lineWidth = 4; cx.beginPath(); cx.arc(p[0], p[1], r + Math.min(q.early, 2) * 48 * u, 0, 7); cx.stroke(); }
    cx.restore();
    hudLabel(now ? 'NU!' : q.early > 0 ? 'Vent på løbet …' : 'Spil den!');
  } else if (Q.word && H.t - Q.wordT < 0.9) hudLabel(Q.word);
}
/* the verdict after an attempt */
function playScore() {
  const Q = H.play, pl = playNow(), goal = H.res.kind === 'goal', w = Q.worst || 0, n = Math.abs(w).toFixed(1).replace('.', ',');
  const late = Math.abs(w) < 0.16 ? '' : ` Den mest upræcise aflevering kom ${n} sekund${n === '1,0' ? '' : 'er'} for ${w > 0 ? 'tidligt' : 'sent'}.`;
  pl.tries++;
  if (goal && Q.done) { pl.goals++; H.res.tip = `${pl.name} virker!${late}`; }
  else if (goal) H.res.tip = 'Mål, men ikke efter planen.' + late;
  else if (Q.done) H.res.tip = 'Afleveringerne sad. Det var afslutningen, der manglede.' + late;
  else if (H.res.kind === 'offside') H.res.tip = 'Løbet gik for tidligt bag forsvaret. Giv det en bue, eller lad det starte længere tilbage.';
  else H.res.tip = `Trækket stoppede ved aflevering ${Q.k + 1}.` + (late || ' Prøv en høj bold, eller lok forsvareren væk med et løb.');
  save();
  return goal && Q.done;
}
