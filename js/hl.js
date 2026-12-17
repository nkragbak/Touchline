'use strict';
/* ================= live highlights =================
   Real-time play seen from behind the attack. The ball carrier runs on his own; you
   decide what he does with the ball:
     tap a team-mate  -> pass to feet         pull past full power -> he runs
     tap open grass   -> pass into space      swipe to a spot -> lofted ball / cross
     swipe into goal  -> placed, curled shot  (bend the swipe to bend the ball)
   Holding a finger or mouse button down slows time while you aim. While a pass is in
   the air you can line up a first-time finish or pass for whoever receives it.
   World units are metres: x across (0-68), y from the goal line (0) back towards halfway, z up. */
const FOCAL = 480, HOR = 62;
let H = null, HRAF = 0;
const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const inBox = o => o.y < 16.5 && o.x > 13.84 && o.x < 54.16;

function mkEnt(id, side, x, y, gk = false) {
  const p = P(id);
  return { id, p, side, x, y, vx: 0, vy: 0, tx: x, ty: y, run: 0.6, gk, sp: gk ? 6 : 6.2 + p.a.pac * 0.15, phase: rnd() * 6, lane: { x, dy: 0 }, off: false, mark: null, dive: null, skin: faceOf(id, p.age).skin, hair: faceOf(id, p.age).hc };
}

/* ---------- set-up ---------- */
function startHL(A, D, kind, scene) {
  clearTimeout(MT); M.phase = 'moment';
  const out = M.on.u.filter(x => x.pos !== 'GK'), oo = M.on.o.filter(x => x.pos !== 'GK');
  if (out.length < 3 || oo.length < 3) { M.phase = 'run'; return autoChance('u', A, D); }
  kind = kind || (rnd() < 0.1 ? 'fk' : rnd() < 0.13 ? 'corner' : 'open');
  H = { kind, A, D, t: 0, ents: [], ball: { x: 34, y: 30, z: 0, vx: 0, vy: 0, vz: 0, curl: 0, owner: null }, wait: kind !== 'open', ptr: null, hover: null, queued: null, kick: null, shot: null, over: false, overReal: 0, res: null, cam: { x: 34, y: 45, h: 8.5 }, tackleCD: 1, ignore: null, ignoreT: 0, lastPasser: null, recv: null, dribT: null, slow: 0, markT: 0, note: '' };
  { const w = weatherNow(); FRIC = w.wet === 2 ? 3.1 : w.wet ? 3.5 : w.snow ? 5.4 : 4.2; }
  MO = { type: 'hl' };
  { const pw = document.getElementById('pw'); if (pw) pw.classList.remove('live'); }
  const q = clamp(A.att / D.def, 0.7, 1.4);
  const gk = gkOf('o');
  const byPos = (list, w) => shuffle(list.slice()).sort((a, b) => w[a.pos] - w[b.pos] + rf(-1.1, 1.1));
  if (kind === 'open') {
    const car = out.find(x=>x.id===scene?.id) || wpick(out, x => ({ FW: 3, MF: 2.6, DF: 0.5 }[x.pos]));
    const mates = byPos(out.filter(x => x !== car), { FW: 0, MF: 1, DF: 2 }).slice(0, 3 + (M.tac.u.mentality > 0 ? 1 : 0));
    const defs = byPos(oo, { DF: 0, MF: 1, FW: 2 }).slice(0, 4 + (M.tac.o.mentality < 0 ? 1 : 0));
    if (scene) {
      if (scene.k==='air') {
        const target = out.filter(x=>x!==car).sort((a,b)=>P(b.id).a.phy-P(a.id).a.phy)[0];
        if (!mates.includes(target)) mates[0]=target;
      }
      mates.splice(scene.a); defs.splice(scene.d);
    }
    const cy = scene ? clamp(scene.y-(q-1)*6,5,40) : clamp(36 - (q - 1) * 30 + rf(-6, 6), 22, 46), cxp = scene?.x ?? rf(14, 54);
    const line = clamp(cy - rf(9, 14), 9, 30);
    const c = mkEnt(car.id, 'a', cxp, cy); H.ents.push(c); H.ball.owner = c; H.ball.x = cxp; H.ball.y = cy - 0.6;
    const lanes = shuffle([8 + rf(0, 6), 58 + rf(0, 6), 30 + rf(0, 8), cxp < 34 ? 46 : 22]);
    mates.forEach((m, i) => { const e = mkEnt(m.id, 'a', sideLane(m, clamp(lanes[i % 4] + rf(-3, 3), 4, 64)), i === 3 ? cy + rf(-2, 3) : line + rf(-1, 3)); e.lane = { x: e.x, dy: e.y - line }; H.ents.push(e); });
    // an overlapping full-back bombs on down his own flank
    const fb = out.find(x => x.pos === 'DF' && /[LR]/.test(x.side || '') && !H.ents.some(e => e.id === x.id));
    if ((!scene || scene.k==="flank") && fb && rnd() < 0.5 + 0.12 * (M.tac.u.mentality || 0)) {
      const fx = fb.side.includes('L') && (!fb.side.includes('R') || cxp > 34) ? rf(4, 8) : rf(60, 64);
      const e = mkEnt(fb.id, 'a', fx, cy + rf(5, 9)); e.lane = { x: fx, dy: 0 }; e.runPath = [{ x: fx, y: line + 2 }, { x: fx + (fx < 34 ? 3 : -3), y: Math.max(6, line - 8) }]; e.overlap = true; H.ents.push(e);
    }
    defs.forEach((d, i) => { const e = mkEnt(d.id, 'd', i === 0 ? cxp + rf(-4, 4) : 12 + (i - 1) * (44 / Math.max(1, defs.length - 2)) + rf(-3, 3), i === 0 ? cy - rf(7, 9) : line + rf(-1.5, 1.5)); H.ents.push(e); });
    if (scene) placeScene(scene,c);
    H.tackleCD = 1.6 * dv('cd');
    say(`Nøglesituation: ${pname(c.p)} har bolden${cy < 30 ? ' i et farligt område' : ''}.`, 'key');
  } else if (kind === 'fk') {
    const fkId = spOn('fk'), taker = out.find(x => x.id === fkId) || out.slice().sort((a, b) => P(b.id).a.sho + P(b.id).a.pas - P(a.id).a.sho - P(a.id).a.pas)[0];
    const bx = rf(16, 52), by = rf(18, 28);
    H.quick = !!scene?.quick;
    const c = mkEnt(taker.id, 'a', bx, by + 0.6); H.ents.push(c); H.ball.owner = c; H.ball.x = bx; H.ball.y = by;
    const dx = 34 - bx, dy = -by, n = Math.hypot(dx, dy), ux = dx / n, uy = dy / n;
    const wc = { x: bx + ux * 9.15 + (bx < 34 ? -0.4 : 0.4), y: by + uy * 9.15 }, nw = H.quick ? 0 : Math.min(oo.length,by < 23 ? 4 : 3);
    const defs = byPos(oo, { DF: 0, MF: 1, FW: 2 });
    for (let i = 0; i < nw; i++) { const off = (i - (nw - 1) / 2) * 0.62; const e = mkEnt(defs[i].id, 'd', wc.x - uy * off, wc.y + ux * off); e.wall = true; H.ents.push(e); }
    const mates = byPos(out.filter(x => x !== taker), { FW: 0, DF: 1, MF: 2 }).slice(0, 3);
    mates.forEach((m, i) => { const e = mkEnt(m.id, 'a', 22 + i * 12 + rf(-2, 2), rf(9, 14)); e.lane = { x: e.x, dy: -1 }; H.ents.push(e); });
    defs.slice(nw, nw + 3).forEach((d, i) => { const e = mkEnt(d.id, 'd', 24 + i * 11 + rf(-2, 2), rf(7, 11)); H.ents.push(e); });
    H.wallHold = true;
    say(`Frispark på skudafstand. ${pname(c.p)} står klar ved bolden.`, 'key');
  } else if (kind === 'corner') {
    const ckId = spOn('ck'), taker = out.find(x => x.id === ckId) || out.slice().sort((a, b) => P(b.id).a.pas - P(a.id).a.pas)[0];
    const left = rnd() < 0.5, bx = left ? 0.4 : 67.6; H.cornerX = bx;
    const c = mkEnt(taker.id, 'a', bx + (left ? -0.6 : 0.6), 0.9); H.ents.push(c); H.ball.owner = c; H.ball.x = bx; H.ball.y = 0.4;
    const mates = byPos(out.filter(x => x !== taker), { DF: 0, FW: 0, MF: 2 }).slice(0, 4);
    mates.forEach((m, i) => { const e = mkEnt(m.id, 'a', 27 + i * 4.5 + rf(-1.5, 1.5), rf(6, 13)); e.lane = { x: e.x, dy: -2 }; H.ents.push(e); });
    const defs = byPos(oo, { DF: 0, MF: 1, FW: 2 }).slice(0, 5);
    defs.forEach((d, i) => { const e = mkEnt(d.id, 'd', i === 4 ? (left ? GL + 0.4 : GR - 0.4) : 28 + i * 4.5, i === 4 ? 1 : rf(4, 9)); H.ents.push(e); });
    say(`Hjørnespark til os. ${pname(c.p)} tager det.`, 'key');
  } else if (kind === 'pen') {
    const taker = H.penTaker ?? (out.some(x => x.id === spOn('pen')) ? spOn('pen') : out.slice().sort((a, b) => P(b.id).a.sho - P(a.id).a.sho)[0].id);
    const c = mkEnt(taker, 'a', 34, 12.6); H.ents.push(c); H.ball.owner = c; H.ball.x = 34; H.ball.y = 11;
    out.filter(x => x.id !== taker).slice(0, 2).forEach((m, i) => H.ents.push(mkEnt(m.id, 'a', 26 + i * 16, 18.5)));
    oo.slice(0, 2).forEach((m, i) => H.ents.push(mkEnt(m.id, 'd', 30 + i * 8, 18.8)));
    say(`${pname(c.p)} tager straffesparket.`, 'key');
  }
  if (gk) H.ents.push(mkEnt(gk, 'd', kind === 'fk' ? 34 + (H.ball.x < 34 ? 1.2 : -1.2) : 34, kind === 'pen' ? 0.2 : 1, true));
  if(scene?.k==='cut' && gk){
    const keeper=H.ents.find(e=>e.gk);
    keeper.x=keeper.tx=34+Math.sign(H.ball.x-34)*3.1;
    keeper.y=keeper.ty=.65;
  }
  if (M.practice) {
    if (kind === 'pen') H.ents = H.ents.filter(e => e.gk || e === H.ball.owner);
    H.bg = []; H.all = H.ents; H.b0 = { x: H.ball.x, y: H.ball.y };
  } else addBackground();
  SFX.crowdStart(); if (kind !== 'open') SFX.whistle(1);
  H.carrier = H.ball.owner; H.taker = H.ball.owner; H.passes = 0; H.goalCh = pickChallenge(kind, H.ball.y);
  if (H.quick) {
    const receiver=H.ents.find(e=>e.side==='a' && e!==H.carrier);
    if(receiver){
      receiver.x=receiver.tx=H.carrier.x+(H.carrier.x<34?7:-7);
      receiver.y=receiver.ty=H.carrier.y-2;
      H.goalCh={k:'first',t:'Spil kort og afslut direkte'};
    }
  }
  if(scene?.k==='one') H.goalCh={k:'score',t:'Vind duellen med målmanden'};
  if(scene?.k==='air') H.goalCh={k:'header',t:'Scor på hovedstød'};
  if (M.practice) H.goalCh = null;
  if (H.wait) { H.ball.z = 0; H.setPieceOrigin = { x: H.ball.x, y: H.ball.y }; }
  camFollow(1);
  renderMUI(); hlLoop();
}

/* everyone else on the pitch: they hold a loose shape behind the play and never touch the ball */
function addBackground() {
  const used = new Set(H.ents.map(e => e.id)), b = H.ball, x0 = b.x, y0 = b.y;
  const set = H.kind !== 'open';
  H.bg = []; H.b0 = { x: x0, y: y0 };
  /* layers behind the ball by position; set pieces push everyone else back towards halfway */
  const OFF = { a: { DF: 26, MF: 12, FW: 7 }, d: { FW: 19, MF: 8, DF: 5 } };
  const base = y => set ? Math.max(y + 22, 40) : clamp(y0 + y, 10, 96);
  const place = (list, side) => {
    const by = {};
    for (const x of list) (by[x.pos] = by[x.pos] || []).push(x);
    for (const pos in by) by[pos].forEach((x, i, L) => {
      const n = L.length, hx = sideLane(x, n === 1 ? clamp(x0 + rf(-10, 10), 8, 60) : 10 + i * 48 / (n - 1) + rf(-3, 3), side === 'd');
      const e = mkEnt(x.id, side, hx, base(OFF[side][pos] || 10) + rf(-2, 2)); e.bg = true; e.home = { x: e.x, y: e.y }; H.bg.push(e);
    });
  };
  const ours = M.on.u.filter(x => !used.has(x.id)), theirs = M.on.o.filter(x => !used.has(x.id) && x.id !== gkOf('o'));
  const ogk = ours.find(x => x.pos === 'GK');
  place(ours.filter(x => x !== ogk), 'a');
  place(theirs.map(x => x.pos === 'GK' ? { ...x, pos: 'DF' } : x), 'd');
  if (ogk) { const e = mkEnt(ogk.id, 'a', 34, 101.5); e.bg = true; e.ownGk = true; e.home = { x: 34, y: 101.5 }; H.bg.push(e); }
  H.all = H.ents.concat(H.bg);
}
/* where a player lines up across the pitch: wide men out on their flank, central men inside. Opponents attack the
   other way, so their left is our right. */
function sideLane(x, fallback, mirror) {
  const sd = x.side || (M.on.u.concat(M.on.o).find(o => o.id === x.id) || {}).side;
  if (!sd || x.pos === 'GK') return fallback;
  const L = mirror ? 'R' : 'L', R = mirror ? 'L' : 'R';
  if (sd === L) return rf(5, 13);
  if (sd === R) return rf(55, 63);
  return clamp(fallback, 20, 48);
}
/* a background player joins the move: a team-mate picked for a pass, or anyone the ball comes near */
function activate(e) {
  if (!e.bg) return;
  e.bg = false; H.bg.splice(H.bg.indexOf(e), 1); H.ents.push(e);
  e.lane = { x: e.x, dy: Math.max(0, e.y - offsideLine()) };
}
function bgTargets() {
  for (const e of H.bg.slice()) if (!e.ownGk && d2(e, H.ball) < (e.side === 'd' ? 13 : 9)) activate(e);
  const b = H.ball, dx = (b.x - H.b0.x) * 0.45, dy = (b.y - H.b0.y) * 0.7, toGoal = b.vy < -3 || (b.owner && b.owner.side === 'a' && b.owner.vy < -2);
  for (const e of H.bg) {
    if (e.ownGk) { e.tx = 34 + (b.x - 34) * 0.12; e.ty = 101.5; e.run = 0.4; continue; }
    if (H.cel && e.side === 'a') { const s = H.shooter || H.ents[0]; e.tx = s.x + (e.home.x - 34) * 0.12; e.ty = s.y + 6 + (e.home.y % 3); e.run = 1; continue; }
    if (e.side === 'd') {
      // the rest of their team: a compact block that slides across with the ball and races back when we break
      e.tx = clamp(34 + (e.home.x - 34) * 0.7 + (b.x - 34) * 0.4, 4, 64);
      e.ty = Math.max(b.y + 2.5, e.home.y + dy); e.run = toGoal ? 0.95 : 0.7;
    } else {
      // ours: follow the play up in support, keeping our shape
      e.tx = clamp(e.home.x + dx, 3, 65);
      e.ty = Math.max(b.y + 5, e.home.y + dy); e.run = toGoal ? 0.85 : 0.65;
    }
  }
}

/* ---------- loop ---------- */
function hlLoop() {
  cancelAnimationFrame(HRAF);
  let last = performance.now();
  const step = now => {
    if (!H || !M) return;
    const real = Math.min(0.1, (now - last) / 1000); last = now;
    if (M.practice && H.over) { H.overReal += real; if (H.overReal >= 0.85) return practiceResult(); }
    else if (H.over) { H.overReal += real; if (H.cel) { if (!H.replay) H.cel.t += real; if (!H.cel.auto && H.cel.t > 3.4 && G3.active) { H.cel.auto = true; g3Replay(); } else if (H.cel.t > (H.cel.auto ? 6 : 9)) return hlFinish(); } else if (H.overReal > (H.res.kind === 'goal' && G3.active ? 0.9 : 1.5)) { if (H.res.kind === 'goal' && G3.active) g3Celebrate(); else return hlFinish(); } }
    const o = H.ball.owner, down = (H.ptr && H.ptr.down) || !!H.aim;
    H.paused = !H.over && !H.wait && (!down || (H.ptr && (H.ptr.mode === 'mate' || H.ptr.mode === 'orbit'))) && !!o && o.side === 'a' && !H.dribT && !H.windup;
    slingTick();
    const sc = H.replay || H.paused || H.aim ? 0 : H.cel ? 0.9 : H.over ? 0.9 : down ? (H.dribT ? (H.ptr?.drib ? 1.3 : 0.1) : 0) : H.kick?.space && H.t-H.kick.t0 < 0.22 ? 0.28 : H.slow > 0 ? 1 : 2.3;
    H.sc = sc;
    let sim = H.stop > 0 ? (H.stop -= real, 0) : real * sc;
    while (sim > 1e-6 && H) { const h = Math.min(sim, 1 / 120); hlUpdate(h); sim -= h; }
    if (!H) return;
    camFollow(real);
    H.realDt = real;
    SFX.crowdTo(H.over ? (H.res && H.res.kind === 'goal' ? 0.9 : 0.3) : 0.2 + 0.65 * clamp(1 - H.ball.y / 40, 0, 1));
    hlRender();
    HRAF = requestAnimationFrame(step);
  };
  HRAF = requestAnimationFrame(step);
}
function camFollow(dt) {
  const b = H.ball, k = Math.min(1, dt * 4.5);
  let tx = 34 + (b.x - 34) * 0.5, ty = Math.max(25, clamp(b.y, 0, 105) * 1.05 + 18);
  if (H.kind === 'corner') { tx = 34 + (H.cornerX - 34) * 0.42; ty = 30; H.cam.h = 12; }
  H.cam.x += (tx - H.cam.x) * k; H.cam.y += (ty - H.cam.y) * k;
}

function hlUpdate(dt) {
  if (H.windup && H.t >= H.windup.t) { const w = H.windup; H.windup = null; if (H.ball.owner === w.c) { w.fn(); w.c.act = w.act; } }
  const b = H.ball;
  if (H.wait) { for (const e of H.all) e.phase += dt * 0.6; return; }
  H.t += dt; if (H.slow > 0) H.slow -= dt;
  bgTargets(); aiTargets(dt);
  for (const e of H.all) moveEnt(e, dt);
  ballStep(dt);
  if (H) record(dt);
  if (!H || H.over) return;
  if (!H.shot) contacts();
  if (!H || H.over) return;
  tackles(dt);
  if (H && !H.over) stalled();
}
/* No clock decides a moment: it ends on what happens on the pitch (a tackle, an interception, a shot, the ball out).
   Only two concrete things end it otherwise: the ball carried or played right back into our own half, and, as a
   safety net, a moment still unresolved after 45 seconds of play. */
const MOMENT_MAX = 45;
/* the safety net, shown: seconds of play left in this moment. It stands still with the game while you aim. */
function drawMomentClock(us, x, y, h) {
  if (H.wait || H.over || H.kind !== 'open') return;
  const left = Math.max(0, Math.ceil(MOMENT_MAX - H.t)), t = `⏱ ${left} s`;
  cx.save(); cx.font = `700 ${15 * us}px Barlow, sans-serif`; cx.textAlign = 'left';
  const w = cx.measureText(t).width + 16 * us;
  cx.fillStyle = left <= 10 ? 'rgba(200,67,44,.92)' : 'rgba(6,18,12,.72)'; cx.fillRect(x, y, w, h);
  cx.fillStyle = '#fff'; cx.fillText(t, x + 8 * us, y + h / 2 + 5.5 * us); cx.restore();
}
function stalled() {
  const b = H.ball, c = b.owner;
  if (H.kind === 'open' && !H.shot && (c ? c.side === 'a' && c.y > 56 : b.y > 57 && Math.hypot(b.vx, b.vy) < 1)) return end('back');
  if (H.t > MOMENT_MAX) end('closed');
}

function record(dt) {
  H.recT = (H.recT || 0) + dt; if (H.recT < 1 / 30) return; H.recT = 0;
  const b = H.ball, R = H.rec || (H.rec = []);
  R.push({ b: [b.x, b.y, b.z], e: H.all.map(e => [e.x, e.y, e.vx, e.vy, e.phase, e.dive ? e.dive.k * e.dive.side : 0, e.dive && e.dive.high ? 1 : 0, e.act ? ACTS.indexOf(e.act.n) : -1, e.act ? H.t - e.act.t : 0]) });
  if (R.length > 420) { R.shift(); if (H.goalFrame) H.goalFrame--; }
}

/* ---------- AI ---------- */
function offsideLine() { const ys = H.ents.filter(e => e.side === 'd').map(e => e.y).sort((a, b) => a - b); return Math.min(ys[1] ?? ys[0] ?? 0, H.ball.y); }

/* ---------- the players nobody controls ----------
   Each one re-reads the game a few times a second (sharper players sooner) and picks a job: hold the line, find a gap,
   offer a pass, attack the box, press, cover, mark, sweep. Between those decisions he keeps doing that job, tracking
   the ball and the men around him, and moveEnt runs him there like a footballer: a few strides to reach full speed,
   braking before he arrives, wider turns at pace, and room kept between team-mates. */
const reactOf = e => e.rt || (e.rt = clamp(0.36 - (e.p.a.tac + e.p.a.pac * 0.5) * 0.006, 0.17, 0.34));
/* where the ball will be over the next few seconds, worked out once a frame with the real ball physics */
function ballPath() {
  if (H.bpT === H.t) return H.bpath;
  const b = H.ball, q = { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, curl: b.curl }, out = [];
  for (let i = 1; i <= 40; i++) {
    integrate(q, 0.075);
    if (beyondTouchline(q) || q.y < 0 || q.y > 105) break;
    out.push({ t: i * 0.075, x: q.x, y: q.y, z: q.z });
  }
  if (!out.length) out.push({ t: 0, x: b.x, y: b.y, z: b.z });
  H.bpT = H.t; H.bpath = out; return out;
}
/* the earliest point on the ball's path this player can get to and play it (a header for anything up to 2.3 m) */
function interceptFor(e, slack = 0) {
  const path = ballPath(), top = e.gk ? 2.45 : 2.1, pace = e.sp * 0.95;
  const delay = Math.max(0, (H.kick?.t0 ?? H.t-1) + reactOf(e)*(e.side==='d' ? 0.65 : 0.2) - H.t);
  const reach = e.gk ? 0.97 : e.side === 'd' ? 0.7 : 0.85;
  let need = 99;
  for (const q of path) {
    if (q.z > top) continue;
    const dx = q.x-e.x, dy = q.y-e.y, dist = Math.hypot(dx,dy);
    const along = clamp((e.vx*dx + e.vy*dy)/(dist || 1), -pace, pace);
    const gap = Math.max(0,dist-reach-along*delay);
    const accel = 9, ramp = (pace-along)/accel;
    const run = (Math.sqrt(along*along+2*accel*gap)-along)/accel;
    need = delay + (gap === 0 ? 0 : run <= ramp ? run : ramp + (gap-(pace+along)*ramp/2)/pace);
    if (need <= q.t + slack) return { x:q.x, y:q.y, t:q.t, need };
  }
  const last = path[path.length-1];
  return { x:last.x, y:last.y, t:99, need:Math.max(last.t,need) };
}
/* the shortest distance from point p to the segment a-b */
function segDist(p, a, b) { const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1, t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / L2, 0, 1); return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t); }
/* how good a spot is for an attacker to receive in: away from defenders, a clear line from the ball, onside,
   not on top of a team-mate, close to where his job wants him */
function spotScore(a, s, anchor, from, off, defs, mates) {
  if (s.x < 2 || s.x > 66 || s.y < 1.5) return -99;
  let near = 9; for (const d of defs) near = Math.min(near, Math.hypot(d.x - s.x, d.y - s.y));
  let lane = 5; if (from) for (const d of defs) lane = Math.min(lane, segDist(d, from, s));
  let crowd = 0; for (const m of mates) if (m !== a) { const dd = Math.hypot(m.x - s.x, m.y - s.y); if (dd < 8) crowd += (8 - dd) * 0.45; }
  return Math.min(near, 7) + lane * 0.7 - crowd - Math.hypot(s.x - anchor.x, s.y - anchor.y) * 0.32 - (s.y < off + 0.6 ? 12 : 0) - Math.max(0, s.y - anchor.y) * 0.08;
}
function bestSpot(a, anchor, from, off, defs, mates) {
  let best = anchor, bs = spotScore(a, anchor, anchor, from, off, defs, mates);
  for (const r of [3.5, 7]) for (let i = 0; i < 8; i++) { const ang = i / 8 * Math.PI * 2 + r, s = { x: anchor.x + Math.cos(ang) * r, y: anchor.y + Math.sin(ang) * r }, sc = spotScore(a, s, anchor, from, off, defs, mates); if (sc > bs) { bs = sc; best = s; } }
  // keep the spot he already has unless the new one is clearly better: real players do not twitch between gaps
  if (a.spot) { const cur = spotScore(a, a.spot, anchor, from, off, defs, mates); if (cur > bs - 1) return a.spot; }
  return { x: best.x, y: best.y };
}
/* the gaps in the back line, for a forward to stand in */
function lineGaps(defs, off) {
  const xs = defs.filter(d => Math.abs(d.y - off) < 7).map(d => d.x).concat([3, 65]).sort((p, q) => p - q), g = [];
  for (let i = 1; i < xs.length; i++) g.push({ x: (xs[i - 1] + xs[i]) / 2, w: xs[i] - xs[i - 1] });
  return g;
}
const goalSide = (o, gap) => { const gx = 34 - o.x, gy = -o.y, n = Math.hypot(gx, gy) || 1; return { x: o.x + gx / n * gap, y: o.y + gy / n * gap }; };

function aiTargets(dt = 0) {
  const b = H.ball, c = b.owner, ours = c && c.side === 'a';
  const att = H.ents.filter(e => e.side === 'a'), def = H.ents.filter(e => e.side === 'd' && !e.gk), gk = H.ents.find(e => e.gk);
  const setPiece = H.kind !== 'open' && !H.rebound && !H.passes;
  const passing = !c && H.kick && H.kick.t0 != null, setHold = setPiece && H.t < 0.6 && !H.kick;
  // something changed (a pass, a touch, a shot): everyone reacts after his own reaction time
  const key = (c ? c.id : '-') + '|' + (H.kick ? H.kick.t0 : '') + '|' + (H.shot ? 1 : 0);
  if (key !== H.aiKey) { H.aiKey = key; for (const e of H.ents) e.nt = Math.min(e.nt ?? 0, H.t + reactOf(e) * (0.8 + rnd() * 0.4)); }
  const thinks = e => { if (H.t < (e.nt ?? 0)) return false; e.nt = H.t + reactOf(e) * (0.75 + rnd() * 0.6); return true; };

  // celebrations, as before
  if (H.over && H.res && H.res.kind === 'goal') {
    const sh = H.shooter || att[0], cfx = sh.x < 34 ? 1 : 67;
    for (const a of att) { if (a === sh) { a.tx = H.cel?.x ?? cfx; a.ty = H.cel?.y ?? 1; a.run = 0.85; } else { a.tx = sh.x + (a.x - sh.x) * 0.15; a.ty = sh.y + 1.2; a.run = 1; } }
    for (const d of def) { d.tx = d.x; d.ty = d.y; d.run = 0.3; }
    return;
  }

  /* --- the defending side --- */
  for (const d of def) if (d.slotX == null) d.slotX = d.x;
  const realDefs = def.filter(d => !(d.wall && H.wallHold));
  const bx = c ? c.x : b.x, by = c ? c.y : b.y;
  // a loose ball: the defender who gets there first goes; a pass: the one who can cut it out before it arrives
  let chaser = null;
  if (!c && !H.shot) {
    const recv = H.kick && H.kick.to, rt = recv ? interceptFor(recv).need : 99;
    let bt = 99;
    for (const d of realDefs) { const it = interceptFor(d); if (it.t < 99 && it.need < bt && (!passing || it.need < rt - 0.15)) { bt = it.need; chaser = d; } }
    if (!chaser && !passing) chaser = realDefs.slice().sort((p, q) => d2(p, b) - d2(q, b))[0];
  }
  // the man to press the ball, and the one who covers behind him
  const byDist = o => realDefs.slice().sort((p, q) => d2(p, o) - d2(q, o));
  const presser = ours ? byDist(c)[0] : null;
  const cover = presser ? realDefs.filter(d => d !== presser).sort((p, q) => d2(p, goalSide(c, 6)) - d2(q, goalSide(c, 6)))[0] : null;
  // the back line: deeper when the man on the ball has time to play it forward, up when he is closed down,
  // and dropping with any ball played in behind
  const pressed = presser && d2(presser, c) < 3.2 && presser.y < c.y + 0.5;
  let lineT = c ? clamp(by - (pressed ? 7 : 11), 4.5, 36) : clamp(by - 6, 3, 36);
  if (passing && H.kick.land.y < (H.lineY ?? lineT)) lineT = Math.max(2.5, H.kick.land.y - 1.5);
  if (setPiece) lineT = Math.min(lineT, 11);
  H.lineY = H.lineY == null ? Math.min(lineT, Math.min(...realDefs.map(d => d.y).concat([30]))) : H.lineY + clamp(lineT - H.lineY, -6 * dt, 2.5 * dt);
  // marking: each attacker off the ball gets the nearest free defender, re-checked twice a second
  if (H.t >= H.markT) {
    H.markT = H.t + 0.5;
    for (const d of def) d.mark = null;
    for (const a of att.filter(a => a !== c).sort((x, y) => x.y - y.y)) {
      const d = realDefs.filter(d => !d.mark && d !== presser && d !== chaser).sort((p, q) => d2(p, a) - d2(q, a))[0];
      if (d && d2(d, a) < 16) d.mark = a;
    }
  }
  for (const d of def) {
    if (d.wall && H.wallHold) { d.tx = d.x; d.ty = d.y; d.run = 0.3; continue; }
    d.lunge = false;
    if (thinks(d) || !d.job) d.job = setHold ? 'hold' : d === chaser ? 'chase' : d === presser ? 'press' : d === cover ? 'cover' : d.mark ? 'mark' : 'zone';
    d.noSep = d.job === 'chase' || d.job === 'press';
    if (d.job === 'hold') { d.run = 0.4; continue; }
    if (d.job === 'chase' && !c) { const it = interceptFor(d); d.tx = it.x; d.ty = it.y; d.run = 1; continue; }
    if (d.job === 'press' && ours) {
      // close him down quickly, then jockey: goal-side, a little inside so he is shown down the line, matching him
      // step for step until the moment to go in
      const dist = d2(d, c), lead = { x: c.x + c.vx * 0.3, y: c.y + c.vy * 0.3 };
      const inside = clamp((34 - c.x) * 0.04, -0.6, 0.6), gs = goalSide(lead, dist > 5 ? 1.2 : 1.35);
      d.engage = dist < 2.6 ? (d.engage || 0) + dt : Math.max(0, (d.engage || 0) - dt);
      const patience = d.patience || (d.patience = 1.4 + (20 - d.p.a.tac) * 0.06 + rnd() * 0.7);
      const beaten = c.y < d.y - 0.6, go = !beaten && (d.engage > patience || inBox(c) && dist < 2.2 && d.engage > 0.5);
      d.lunge = go;
      if (go) { d.tx = lead.x; d.ty = lead.y; d.run = 1; if (d.engage > patience + 0.5) { d.engage = 0; d.patience = null; } }
      else if (beaten) { const g = goalSide(lead, 2); d.tx = g.x; d.ty = g.y; d.run = 1; } // beaten: a recovery run to get back goal-side
      else { d.tx = gs.x + inside; d.ty = gs.y; d.run = dist > 5 ? 1 : 0.8; }
      continue;
    }
    if (d.job === 'cover' && ours && presser) { const g = goalSide(presser, 5.5); d.tx = g.x + (34 - g.x) * 0.15; d.ty = Math.min(g.y, H.lineY + 1); d.run = 0.85; continue; }
    // the line, shifted across towards the ball; a marker steps off it to stand goal-side of his man when that man is
    // dangerous (near goal, or past the line), but lets a man who drops deep go
    const slot = { x: clamp(34 + (d.slotX - 34) * 0.78 + (bx - 34) * 0.38, 4, 64), y: H.lineY };
    let tx = slot.x, ty = slot.y;
    const a = d.job === 'mark' ? d.mark : null;
    if (a) {
      const danger = a.y < 22 || a.y < H.lineY - 0.5 || (passing && H.kick.to === a);
      const g = goalSide(a, inBox(a) ? 1.0 : 1.5), ballSide = clamp((bx - a.x) * 0.06, -0.8, 0.8);
      if (danger) { tx = g.x + ballSide; ty = Math.max(0.8, Math.min(g.y, H.lineY + 2)); }
      else { tx = slot.x + (a.x - slot.x) * 0.45; ty = Math.min(slot.y, a.y - 1); }
      d.run = danger ? 1 : 0.85;
    } else d.run = 0.8;
    d.tx = tx; d.ty = Math.max(0.6, ty);
  }

  /* --- the keeper --- */
  if (gk && H.shot && !H.over) readShot(gk);
  else if (gk && !gk.dive) {
    if (thinks(gk) || !gk.job) {
      gk.job = 'angle';
      if (H.kind === 'pen' && !H.rebound) gk.job = 'pen';
      else if (!c && !H.shot) {
        const it = interceptFor(gk), firstAtt = Math.min(...att.map(a => interceptFor(a).need));
        if (it.t < 99 && it.y < 16 && Math.abs(it.x - 34) < 20 && (it.need < firstAtt - 0.1 || (H.kick && H.kick.lofted && it.y < 6.5))) gk.job = 'claim';
      } else if (ours) {
        // one against one: nobody between him and goal, so he comes off his line to narrow the angle
        const D = Math.hypot(c.x - 34, c.y), clear = !def.some(d => d.y < c.y - 0.5 && Math.abs(d.x - c.x) < Math.max(3, (c.y - d.y) * 0.5));
        if (clear && D < 22) gk.job = 'rush';
      }
    }
    if (gk.job === 'pen') { gk.tx = 34; gk.ty = 0.2; gk.run = 0.7; }
    else if (gk.job === 'claim' && !c) { const it = interceptFor(gk); gk.tx = it.x; gk.ty = it.y; gk.run = 1; }
    else if (H.windup && H.windup.c === c) { gk.tx = gk.x; gk.ty = gk.y; gk.run = 0.2; } // he sets his feet as the shot comes
    else {
      // on the line that splits the angle to the posts, further out the closer and more central the ball
      const px = c ? c.x : b.x, py = Math.max(0.1, c ? c.y : b.y), dL = Math.hypot(px - GL, py), dR = Math.hypot(px - GR, py);
      const xb = (GL * dR + GR * dL) / (dL + dR), D = Math.hypot(px - xb, py) || 1;
      const off = gk.job === 'rush' ? clamp(D * 0.5, 2, 10) : clamp(0.5 + D * 0.08, 0.6, 3);
      gk.tx = clamp(xb + (px - xb) / D * off, GL - 1.5, GR + 1.5); gk.ty = Math.max(0.4, py / D * off); gk.run = gk.job === 'rush' ? 1 : 0.85;
    }
  }

  /* --- our side, off the ball --- */
  const off = offsideLine(), defsNow = def;
  const wideBall = by < 26 && (bx < 15 || bx > 53);
  const crossing = (H.kick && H.kick.lofted && H.kick.land.y < 18) || (H.kind === 'corner') || (H.kind === 'fk' && H.kick);
  const zones = [{ x: bx < 34 ? GL + 1 : GR - 1, y: 5.5 }, { x: 34, y: 10.5 }, { x: bx < 34 ? GR + 2 : GL - 2, y: 6.5 }, { x: 34 + (bx < 34 ? 6 : -6), y: 17 }];
  const from = c || (H.kick && H.kick.to) || b;
  for (const a of att) {
    if (a === c && H.aiAtt) { aiCarrierMove(a); continue; }
    if (a === c) {
      let tx, ty;
      if (H.windup) { a.tx = a.x; a.ty = a.y; a.run = 0.3; continue; }
      if (H.dribT) { tx = H.dribT.x; ty = H.dribT.y; if (d2(a, H.dribT) < (ty <= 0 ? 0.25 : 1)) H.dribT = null; }
      else { tx = 34 + (a.x - 34) * 0.75; ty = Math.max(5, a.y - 8); }
      const thr = def.filter(d => d.y < a.y + 1 && d2(d, a) < 4).sort((p, q) => d2(p, a) - d2(q, a))[0];
      if (thr && !H.dribT) tx = a.x + (a.x >= thr.x ? 1 : -1) * 4;
      a.tx = tx; a.ty = ty; a.run = 0.95; continue;
    }
    a.noSep = false;
    // the man the ball is played to goes to meet it
    if (!c && H.kick?.to === a && !(H.kick.space && a.runPath?.length)) { const it = interceptFor(a, 0.3); a.tx = it.t < 99 ? it.x : H.kick.land.x; a.ty = it.t < 99 ? it.y : H.kick.land.y; a.run = 1; a.runPath = null; a.noSep = true; continue; }
    if (a.runPath) {
      while (a.runPath.length && Math.hypot(a.runPath[0].x - a.x, a.runPath[0].y - a.y) < 1.2) a.runPath.shift();
      if (a.runPath.length) { a.tx = a.runPath[0].x; a.ty = a.runPath[0].y; a.run = 1; continue; }
      a.runPath = null; a.lane = { x: a.x, dy: Math.max(0, a.y - off) };
    }
    if (thinks(a) || !a.job) {
      const prev = a.job; a.job = 'space';
      if (!c && !H.shot && !(H.kick && H.kick.to)) {
        // a loose ball: whoever of ours gets there first goes for it
        const it = interceptFor(a), mine = att.filter(o => o !== a).every(o => interceptFor(o).need > it.need - 0.05);
        if (mine && it.t < 99) a.job = 'chase';
      }
      if (a.job === 'space') {
        if (H.shot || H.res) a.job = a.y < 24 ? 'follow' : 'space';
        else if (crossing || (wideBall && ours && a.y < 30)) a.job = 'box';
        else if (passing && H.kick.from && H.kick.from.side === 'a' && H.kick.land.y < H.kick.from.y - 4 && a.y < off + 6) a.job = 'dart';
        else if (a.lane && a.lane.dy <= 4 && a.x > 12 && a.x < 56) a.job = 'line';
        else if (a.lane && (a.lane.x < 13 || a.lane.x > 55)) a.job = 'wide';
        else a.job = 'support';
      }
      if (a.job !== prev) a.spot = null;
      // pick the spot for the job, now that he has looked up
      const mates = att, defs = defsNow;
      if (a.job === 'line') {
        // a forward stands on the last man's shoulder in the widest gap near his lane, ready to spin in behind
        const g = lineGaps(defs, off).sort((p, q) => (q.w - Math.abs(q.x - a.lane.x) * 0.6) - (p.w - Math.abs(p.x - a.lane.x) * 0.6))[0];
        a.spot = { x: g ? g.x : a.lane.x, y: off + 0.7 };
      } else if (a.job === 'wide') a.spot = bestSpot(a, { x: a.lane.x, y: Math.max(off + 0.8, by - 4) }, from, off, defs, mates);
      else if (a.job === 'support') {
        // a short option: off the man on the ball, at an angle, where the pass is not blocked
        const side = a.x < bx ? -1 : 1, anc = { x: clamp(bx + side * 10, 4, 64), y: Math.max(off + 1, by + 4) };
        a.spot = bestSpot(a, anc, from, off, defs, mates);
      } else if (a.job === 'box') {
        const free = zones.filter(z => !att.some(o => o !== a && o.zone === z.x + ',' + z.y));
        const z = free.sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))[0] || zones[1];
        a.zone = z.x + ',' + z.y; a.spot = { x: z.x + rf(-1, 1), y: z.y + rf(-1, 1) };
      } else if (a.job === 'dart') a.spot = { x: clamp(a.x + (34 - a.x) * 0.3, 6, 62), y: Math.max(4, off - 9) };
      else if (a.job === 'follow') a.spot = { x: 34 + (a.x - 34) * 0.4, y: 5 };
      if (a.job !== 'box') a.zone = null;
    }
    if (a.job === 'chase' && !c) { const it = interceptFor(a); a.tx = it.x; a.ty = it.y; a.run = 1; a.noSep = true; continue; }
    const s = a.spot || { x: a.x, y: a.y };
    // stay onside while the ball is still at someone's feet: a forward bends his run along the line
    const onside = c && a.job !== 'box' ? Math.max(s.y, off + 0.5) : s.y;
    a.tx = clamp(s.x, 2, 66); a.ty = Math.max(0.8, onside);
    a.run = a.job === 'dart' || a.job === 'box' || a.job === 'follow' ? 1 : a.job === 'line' ? 0.85 : 0.75;
    if (setPiece && !H.kick) { a.run = 0.55; a.tx = a.lane.x + Math.sin(H.t * 0.9 + a.phase) * 1.2; a.ty = clamp(a.lane.dy < 0 ? a.y : a.ty, 3, 20); }
  }
}
function moveEnt(e, dt) {
  e.prevX = e.x; e.prevY = e.y;
  if (e.gk) e.prevArm = e.dive ? e.dive.side*e.dive.k*0.32 : 0;
  if (e.dive?.live && H.t > e.dive.t0 + 0.82) { e.dive = null; e.prevArm = 0; }
  if (e.dive) {
    const dv = e.dive;
    e.vx = e.vy = 0;
    if (H.t >= dv.t0) { dv.k = clamp((H.t - dv.t0) / 0.35, 0, 1); const sp = dv.speed * dt; const dx = dv.tx - e.x; e.x += clamp(dx, -sp, sp); }
    return;
  }
  const own = H.ball.owner === e, drib = own && !!H.dribT && e.side === 'a' && !H.aiAtt, top = e.sp * (e.run || 0.6) * (drib ? 0.97 : own ? 0.9 : 1);
  const dx = e.tx - e.x, dy = e.ty - e.y, dist = Math.hypot(dx, dy);
  // ease off on the way in so he arrives and stops, rather than overshooting (a dribble runs on through its spot)
  const want = dist > 0.08 ? (drib ? top : Math.min(top, Math.sqrt(2 * 6 * Math.max(0, dist - 0.05)) + 0.3)) : 0;
  let wx = dist > 0.08 ? dx / dist * want : 0, wy = dist > 0.08 ? dy / dist * want : 0;
  // personal space: team-mates keep a couple of metres apart; nobody runs through another body
  for (const o of H.all) {
    if (o === e) continue;
    const sx = e.x - o.x, sy = e.y - o.y, d = Math.hypot(sx, sy);
    if (d < 0.01) continue;
    const R = o.side === e.side ? (own ? 0.8 : e.noSep ? 1.1 : 2.2) : (e.noSep || own || o === H.ball.owner ? 0 : 0.9);
    if (d < R) { const k = (R - d) * (o.side === e.side ? 1.4 : 2.5); wx += sx / d * k; wy += sy / d * k; }
  }
  // accelerate like a footballer: hard from standing, gently near top speed; brake hard; turn wider at pace
  const sp = Math.hypot(e.vx, e.vy), boost = own ? (drib && H.t - (e.dribT0 ?? -9) < 0.8 ? 1.9 : 1.45) : 1, pace = (0.85 + e.p.a.pac * 0.012) * (H.t < 1 && hasSkill(e.p,'burst') ? 1.08 : 1);
  if (sp < 0.9) {
    const A = 8 * boost * pace * dt, ddx = wx - e.vx, ddy = wy - e.vy, n = Math.hypot(ddx, ddy);
    if (n > A) { e.vx += ddx / n * A; e.vy += ddy / n * A; } else { e.vx = wx; e.vy = wy; }
  } else {
    const ux = e.vx / sp, uy = e.vy / sp, ddx = wx - e.vx, ddy = wy - e.vy;
    let par = ddx * ux + ddy * uy, per = -ddx * uy + ddy * ux;
    const acc = (2.2 + 6 * Math.max(0, 1 - sp / (e.sp + 0.6))) * boost * pace;
    par = clamp(par, -10 * boost * dt, acc * dt);
    const lat = 13 * boost * dt; per = clamp(per, -lat, lat);
    // legs only have so much grip: braking and turning at once share it
    const tot = Math.hypot(par, per), cap = 11 * boost * dt; if (tot > cap) { par *= cap / tot; per *= cap / tot; }
    e.vx += ux * par - uy * per; e.vy += uy * par + ux * per;
  }
  e.x += e.vx * dt; e.y += e.vy * dt;
  e.phase += Math.hypot(e.vx, e.vy) * dt * 1.7;
}

/* ---------- the other team on the ball ----------
   When they attack (the replays of their goals) their man on the ball thinks for himself:
   he weighs a shot, every pass and a dribble into space, a few times a second, and picks the best. */
/* how good a place is to shoot from: the angle the goal shows, shrinking with distance */
function shotQ(x, y) { y = Math.max(0.5, y); const ang = Math.abs(Math.atan2(GR - x, y) - Math.atan2(GL - x, y)), d = Math.hypot(x - 34, y); return ang * Math.exp(-d / 20); }
function pressOn(c) { let n = 99; for (const d of H.ents) if (d.side === 'd' && !d.gk) n = Math.min(n, d2(d, c)); return n; }
/* the carrier's choice: { kind: 'shoot' } | { kind: 'pass', to, T, lofted } | { kind: 'dribble', x, y }.
   o.only: the one team-mate he may pass to; o.mustShoot / o.noShoot; o.passBy: play the pass by this time;
   o.patience: how long he keeps it before looking to pass (a man running at the defence keeps it longer) */
function aiCarrierPlan(c, o = {}) {
  const defs = H.ents.filter(e => e.side === 'd' && !e.gk), mates = H.ents.filter(e => e.side === 'a' && e !== c), off = offsideLine();
  const here = shotQ(c.x, c.y), press = pressOn(c), held = H.t - (c.gotT || 0);
  // a shot: in range with a sight of goal, or the last chance before he is closed down
  const blocked = defs.some(d => d.y < c.y && segDist(d, c, { x: 34, y: 0 }) < 0.9);
  if (!o.noShoot && (o.mustShoot || (here > 0.16 && !blocked) || (here > (o.patience ? 0.125 : 0.09) && press < 2.2) || (c.y < 9 && Math.abs(c.x - 34) < 12))) return { kind: 'shoot' };
  // passes: to feet, or into the space ahead of a man running in behind; a lofted ball when the ground is blocked
  let best = null, bv = -1;
  if (held > (o.patience ?? 0.35)) for (const m of mates) {
    if (o.only && m !== o.only) continue;
    if (m.y < off - 0.3 && m.y < c.y) continue; // offside
    const run = Math.hypot(m.vx, m.vy) > 3 && m.vy < -1.5, d = d2(c, m);
    const T = run ? { x: clamp(m.x + m.vx * 0.9, 3, 65), y: Math.max(3, m.y + m.vy * 0.9) } : { x: m.x, y: m.y };
    if (d < 5 || d > 38) continue;
    let lane = 9; for (const e of defs) lane = Math.min(lane, segDist(e, c, T));
    let room = 9; for (const e of defs) room = Math.min(room, Math.hypot(e.x - T.x, e.y - T.y));
    const lofted = lane < 1.6 && d > 14;
    if (lane < 1.6 && !lofted) continue;
    const v = shotQ(T.x, T.y) * 1.6 + Math.min(room, 6) * 0.025 + (c.y - T.y) * 0.004 - (lofted ? 0.05 : 0) + (run ? 0.04 : 0);
    if (v > bv) { bv = v; best = { kind: 'pass', to: m, T, lofted }; }
  }
  if (best && (o.only || bv > here * 1.6 + (o.patience ? 0.1 : 0.06) || (press < (o.patience ? 1.5 : 2) && bv > here) || (o.passBy != null && H.t > o.passBy))) return best;
  // otherwise carry it: towards goal, away from the nearest men, never straight into one
  let bd = null, bs = -99;
  for (let i = -4; i <= 4; i++) {
    const gx = 34 - c.x, gy = -c.y, base = Math.atan2(gy, gx), ang = base + i * 0.3, L = 5;
    const p = { x: c.x + Math.cos(ang) * L, y: c.y + Math.sin(ang) * L };
    if (p.x < 3 || p.x > 65 || p.y < 1.5) continue;
    let near = 9; for (const e of defs) near = Math.min(near, segDist(e, c, p) + 0.3 * Math.hypot(e.x - p.x, e.y - p.y));
    const sc = (shotQ(p.x, p.y) - here) * 6 + (c.y - p.y) * 0.05 + Math.min(near, 4) * 0.35 - Math.abs(i) * 0.03;
    if (sc > bs) { bs = sc; bd = p; }
  }
  return { kind: 'dribble', x: bd ? bd.x : 34, y: bd ? bd.y : Math.max(2, c.y - 5) };
}
/* the dribble target, followed between decisions */
function aiCarrierMove(c) {
  const p = c.plan && c.plan.kind === 'dribble' ? c.plan : { x: 34 + (c.x - 34) * 0.8, y: Math.max(2, c.y - 5) };
  c.tx = p.x; c.ty = p.y; c.run = 0.92;
}
/* a pass, without the match-side bookkeeping: H.kick names the man it is for */
function aiPass(c, pl, err = 0.012) {
  const b = H.ball; b.owner = null;
  const land = launch(c, pl.T, pl.lofted, 0, pl.lofted ? 1.1 : 0.2, err);
  H.kick = { to: pl.to, land, from: c, lofted: pl.lofted, t0: H.t };
  c.act = { n: footAct(pl.lofted ? 'Kick' : 'Pass', kickFoot(c, pl.T)), t: H.t }; H.ignore = c; H.ignoreT = H.t + 0.3;
  for (const e of H.ents) e.nt = Math.min(e.nt ?? 0, H.t + reactOf(e));
}
/* the ball for these moments: at the carrier's feet, or flying; returns who touched a loose ball, if anyone */
// Sweep relative to the actual position before and after moveEnt. Hands
// extend to the diving side only, and only after the keeper has reacted.
function liveContact(x, y, z, b, dt) {
  let hit = null;
  for (const e of H.all) {
    if (e.side !== 'd' && (!H.shot || e === H.shooter)) continue;
    if (e === H.ignore && H.t < H.ignoreT) continue;
    const dive = e.dive, k = dive?.k || 0;
    const reach = e.gk ? 0.43 + k*0.20 : 0.41;
    const arm = dive ? dive.side*k*0.32 : 0;
    const x0 = (e.prevX ?? e.x-e.vx*dt) + (e.prevArm ?? arm), y0 = e.prevY ?? e.y-e.vy*dt;
    const rx = x-x0, ry = y-y0;
    const t = sweepDisc(rx,ry,b.x-e.x-arm-rx,b.y-e.y-ry,reach);
    if (t > 1 || (hit && hit.t <= t)) continue;
    const height = e.gk ? 1.94 + k*(dive?.high ? 0.55 : -0.84) : e.wall ? 2.22 : 1.9;
    if (z + (b.z-z)*t > height) continue;
    hit = { e, t, arm };
  }
  return hit;
}

function looseBall(e) {
  if (H.kick?.from) { H.shooter = H.kick.from; H.assist = null; }
  H.shot = H.kick = H.queued = null;
  H.rebound = true; H.wallHold = false;
  H.ignore = e; H.ignoreT = H.t + 0.24;
 H.slow = 0.45;
}
function bodyImpact(hit) {
  const b = H.ball, e = hit.e, shot = H.shot;
  const speed = Math.hypot(b.vx-e.vx, b.vy-e.vy, b.vz);
  if (!shot) {
    b.vx = b.vy = b.vz = b.curl = 0;
    return end(e.gk ? 'claimed' : 'intercepted', e);
  }
  if (e.gk) {
    M.st.on.u++; H.onTarget = true; shot.log.out = 'saved';
    const secure = speed < 17 + e.p.a.gk*0.47 && Math.abs(b.x-e.x) < 0.64;
    if (secure || M.practice?.key === 'pen') {
      b.vx = b.vy = b.vz = b.curl = 0;
      return end('saved', e);
    }
    rate(e.id, 0.25);
    if (G3.active) { g3Fx('save'); H.stop = 0.12; }
    say(`${pname(e.p)} parerer… løs bold!`, 'key');
  } else {
    if (e.side === 'd') rate(e.id, 0.15);
    say(`Skuddet rammer ${pname(e.p)}.`, 'quiet');
  }
  reflectBall(b, b.x-e.x-hit.arm, b.y-e.y, 0, e.gk ? 0.27 : 0.42, 0.56);
  SFX.thud(); looseBall(e);
}
function frameImpact(hit) {
  const b = H.ball;
  reflectBall(b,hit.nx,hit.ny,hit.nz,0.68,0.88);
  if (G3.active) g3Fx('wood');
  SFX.thud(); SFX.roar(false);
  const wood = hit.bar ? 'overliggeren' : 'stolpen';
  say(`${H.shooter ? pname(H.shooter.p) : 'Bolden'} rammer ${wood}!`, 'key');
  if (M.practice?.key === 'pen' && b.vy >= 0) {
    return end('miss', null, wood);
  }
  looseBall(null);
}

// Follow the same curl, drag and bounces as the live ball. Sample only
// until it reaches the keeper, without moving the ball or reading the aim.
function keeperCrossing(b, y) {
  const q = { x:b.x, y:b.y, z:b.z, vx:b.vx, vy:b.vy, vz:b.vz, curl:b.curl };
  const dt = 1/30;
  for (let i=0; i<36 && q.vy<0; i++) {
    const x0=q.x, y0=q.y, z0=q.z;
    integrate(q,dt);
    if (q.y <= y) {
      const f = clamp((y0-y)/(y0-q.y || 1),0,1);
      return { t:(i+f)*dt, x:x0+(q.x-x0)*f, z:z0+(q.z-z0)*f };
    }
  }
  return null;
}
// Adjust with the feet while there is time. A dive commits to one side.
function readShot(gk) {
  const s = H.shot, b = H.ball;
  if (H.t < s.react || gk.dive || b.vy >= 0 || b.y < gk.y) return;
  const skill = gk.p.a.gk;
  const pen = s.guess != null;
  // Sample at most 20 times/sec until the final approach.
  if (H.t < s.nextLook) return;
  const p = keeperCrossing(b,gk.y);
  s.nextLook = H.t + (!p || p.t > 0.3 ? 0.05 : 0);
  if (!p) return;
  const dx = pen ? s.guess*2.7 : p.x-gk.x;
  const speed = (3.25 + skill*0.085)*dv('gk');
  const high = p.z > 1.05;
  // Allow for the time to plant the foot and extend the arms. An
  // approaching goalkeeper has less ground left to cover than one turning.
  const closing = Math.sign(dx)*gk.vx;
  const lead = clamp((Math.abs(dx)-0.25)/speed + 0.13 - closing*0.025, high ? 0.34 : 0.22, 0.52);
  if (!pen) {
    gk.tx = gk.x + clamp(dx,-0.75,0.75);
    gk.ty = gk.y; gk.run = 0.95;
    if (p.t > lead || (Math.abs(dx)<0.4 && p.z<1.85)) return;
  } else if (p.t > 0.52 || (!s.guess && p.z < 1.8)) return;
  const side = Math.sign(dx);
  gk.dive = { t0: H.t, k: 0, side, tx: gk.x + side*clamp(Math.abs(dx)-0.25,0,1.9),
    speed, high, live: true };
}
function aiBallStep(dt, canWin) {
  const b = H.ball;
  if (b.owner) { const o = b.owner, sp = Math.hypot(o.vx, o.vy), ux = sp > 0.4 ? o.vx / sp : 0, uy = sp > 0.4 ? o.vy / sp : -1; b.x = o.x + ux * 0.6; b.y = o.y + uy * 0.6; b.z = 0; b.vx = o.vx; b.vy = o.vy; b.vz = 0; return beyondTouchline(b) ? { out: true } : null; }
  const x = b.x, y = b.y, z = b.z;
  integrate(b, dt);
  const block = liveContact(x, y, z, b, dt);
  if (beyondTouchline(b) || b.y < -0.5 || b.y > 70) return { out: true };
  if (block) return canWin ? { won: block.e } : { out: true };
  const to = H.kick && H.kick.to;
  for (const e of H.ents.slice().sort((p, q) => d2(p, b) - d2(q, b))) {
    const r = d2(e, b); if (r > 1.0) break;
    if (b.z > 2.2 || (e === H.ignore && H.t < H.ignoreT)) continue;
    if (e.side === 'd') continue; // already swept in liveContact
    if (to && e !== to && r > 0.6) continue;
    b.owner = e; e.gotT = H.t; e.plan = null; e.nt = 0; H.kick = null; return { got: e };
  }
  return null;
}
/* the defenders' and runners' shape for one of their attacks: lanes for their men, slots for ours */
function aiSetLanes() {
  const line = Math.min(...H.ents.filter(e => e.side === 'd' && !e.gk).map(e => e.y).concat([30]));
  for (const e of H.ents) { if (e.side === 'a') e.lane = { x: e.x, dy: Math.max(0, e.y - line) }; else e.slotX = e.x; }
}

/* ---------- ball physics ---------- */
// A carried ball crosses at the feet, without passing through shoot().
function carryAcrossLine(c, x) {
  const b = H.ball;
  b.x = x; b.owner = null; H.carrier = null; H.dribT = null;
  H.shooter = c; H.shot = null;
  H.assist = H.recv?.id === c.id ? H.recv.from : null;
  H.shotInfo = { dist: Math.abs(x - 34), passes: H.passes || 0 };
  if (x <= GL || x >= GR) return end('out');
  const xg = 0.99;
  M.st.shots.u++; M.st.on.u++; M.st.xg.u += xg; shotMo('u');
  logShot('u', c.id, xg, H.shotInfo.dist, x - 34, false, null);
  end('goal');
  H.res.carried = true;
}
function ballStep(dt) {
  const b = H.ball;
  if (b.owner) {
    const o = b.owner, sp = Math.hypot(o.vx, o.vy);
    const ux = sp > 0.4 ? o.vx / sp : 0, uy = sp > 0.4 ? o.vy / sp : -1;
    const x0 = b.x, y0 = b.y, z0 = b.z;
    if (H.wait || (H.windup && H.setPieceOrigin && H.taker === o && !H.passes && !H.rebound)) return;
    // Keep the ball within a stride, but give a turn or first touch time to settle.
    const lead = 0.58 + Math.min(0.26,sp*0.035);
    const dx = o.x + ux*lead - b.x, dy = o.y + uy*lead - b.y;
    const blend = Math.min(1, (sp + 5 + o.p.a.dri*0.24)*dt/(Math.hypot(dx,dy) || 1));
    b.x += dx*blend; b.y += dy*blend;
    b.z = Math.max(0,b.z-6*dt); b.vx = (b.x-x0)/dt; b.vy = (b.y-y0)/dt; b.vz = 0;
    if (H.over) return;
    if (beyondTouchline(b)) return end('out');
    const wood = frameContact(x0,y0,z0,b), hit = liveContact(x0,y0,z0,b,dt);
    if (wood && (!hit || wood.t <= hit.t)) {
      atImpact(b,x0,y0,z0,wood.t); b.owner = H.carrier = H.dribT = null;
      H.shooter = o; return frameImpact(wood);
    }
    if (hit) {
      atImpact(b,x0,y0,z0,hit.t);
      return end(hit.e.gk ? 'claimed' : 'tackled', hit.e);
    }
    if (o.side === 'a' && y0 > -BALL_RADIUS && b.y <= -BALL_RADIUS)
      carryAcrossLine(o, x0 + (b.x-x0)*(y0+BALL_RADIUS)/(y0-b.y));
    return;
  }
  const x = b.x, y = b.y, z = b.z;
  integrate(b, dt);
  if (!H.over) {
    const hit = liveContact(x,y,z,b,dt), wood = frameContact(x,y,z,b);
    const line = b.y <= -BALL_RADIUS && y > -BALL_RADIUS ? (y+BALL_RADIUS)/(y-b.y) : Infinity;
    const side = beyondTouchline(b) ? ((b.x < 0 ? -BALL_RADIUS : 68+BALL_RADIUS)-x)/(b.x-x) : Infinity;
    const t = Math.min(hit?.t ?? Infinity, wood?.t ?? Infinity, line, side);
    if (t <= 1) {
      atImpact(b,x,y,z,t);
      if (t === side) return end('out');
      if (t === line) return crossLine();
      if (t === wood?.t) return frameImpact(wood);
      return bodyImpact(hit);
    }
  }
  if (H.over && H.res && H.res.kind === 'goal' && b.y < 0.2) {
    const back = -1.9 + Math.min(b.z, BAR) * 0.2;
    if (b.y < back) { b.y = back; b.vy = Math.abs(b.vy) * 0.08; b.vx *= 0.3; b.curl = 0; }
    b.x = clamp(b.x, GL + 0.15, GR - 0.15); if (b.z > BAR - 0.12) { b.z = BAR - 0.12; b.vz = Math.min(0, b.vz); }
    return;
  }
  if (!H.over && (b.y > 105.11 || b.y < -3)) end(b.y < 0 ? 'miss' : 'out');
}
function crossLine() {
  const b = H.ball;
  if (b.x <= GL || b.x >= GR || b.z + BALL_RADIUS > BAR) return end('miss');
  if (!H.shot && H.kick?.from) {
    H.shooter = H.kick.from; H.assist = null;
    M.st.shots.u++;
    logShot('u', H.shooter.id, 0, H.shooter.y, H.shooter.x-34, false);
  }
  if (!H.onTarget || H.kick) M.st.on.u++;
  end('goal');
}

/* ---------- kicks ---------- */
function pressureOn(c) { return H.ents.some(d => d.side === 'd' && !d.gk && d2(d, c) < 2) ? 1 : 0; }
function bend(b, curl, dist) {
  if (!curl) { b.curl = 0; return; }
  const v = Math.hypot(b.vx, b.vy) || 1, T = dist / v;
  const theta = Math.atan2(0.5 * Math.abs(curl) * T * T * 0.75, dist) * Math.sign(curl);
  const c = Math.cos(-theta), s = Math.sin(-theta), vx = b.vx, vy = b.vy;
  b.vx = vx * c - vy * s; b.vy = vx * s + vy * c; b.curl = curl;
}
/* how long a lofted ball hangs, and how fast a ground pass arrives: struck under the ball it climbs and hangs,
   struck through the top it skims along the grass and arrives quicker */
const loftTf = (dd, loft) => (0.45 + dd / 30) * (1 + (loft || 0) * 0.45);
const groundV = (dd, drive) => clamp(Math.sqrt(2 * FRIC * dd + (11 + (drive || 0) * 7) ** 2), 12, 34);
function launch(from, T, lofted, curl, h, err, o = {}) {
  const b = H.ball;
  const d = Math.hypot(T.x - b.x, T.y - b.y);
  const tx = T.x + gauss() * d * err, ty = T.y + gauss() * d * err * 0.7;
  setPassVelocity(b, tx, ty, lofted, curl, h, o);
  return { x: tx, y: ty };
}
function setPassVelocity(b, tx, ty, lofted, curl, h, o) {
  const d = Math.hypot(tx-b.x,ty-b.y) || 1;
  const tf = loftTf(d,o.loft);
  const speed = lofted ? flightDistance(d)/tf : o.space ? Math.sqrt(2*FRIC*d + 4*4) : groundV(d,o.drive);
  b.vx = (tx-b.x)*speed/d; b.vy = (ty-b.y)*speed/d;
  b.z = lofted ? 0.05 : 0;
  b.vz = lofted ? (h-b.z)/tf + G*tf/2 : 0;
  bend(b,curl,d);
  return d;
}
// A lifted free kick trades speed for a higher arc. Both the dotted guide
// and the real shot use the same release, with player error applied only once.
function setShotVelocity(b, x, z, speed, curl, liftedFK) {
  const d = Math.hypot(x-b.x,b.y) || 1;
  if (liftedFK) {
    const lift = clamp((z-0.65)/1.05,0,1);
    speed -= lift*Math.max(0,speed-clamp(d/1.26,15,23));
  }
  const time = flightDistance(d)/speed;
  b.z = Math.max(b.z,0.02);
  b.vx = (x-b.x)*speed/d; b.vy = -b.y*speed/d;
  b.vz = (z-b.z)/time + G*time/2;
  bend(b,curl,d);
}
function shotPower(sho, finesse, ct, headerPower) {
  return (headerPower || (finesse ? 18 + sho*0.3 : 25 + sho*0.4)) *
    (ct ? 1 - Math.abs(ct.x)*0.12 - Math.max(0,-ct.y)*0.14 : 1);
}
function nearestMate(x, y, r, not) { let best = null, bd = r; for (const a of H.all) if (a.side === 'a' && a !== not && !a.ownGk) { const d = Math.hypot(a.x - x, a.y - y); if (d < bd) { bd = d; best = a; } } return best; }
function pass(c, T, lofted, curl, mate, o = {}) {
  if (mate && mate.bg) activate(mate);
  const b = H.ball, p = c.p; b.owner = null; H.carrier = null;
  const foot = c.wfoot || kickFoot(c, T), weak = weakFoot(c, foot); c.wfoot = null;
  const err = (weak ? 1.3 : 1) * (0.014 + (20 - p.a.pas - bigGame(p) - (T.y < c.y-8 && hasSkill(p,'pass') ? 2 : 0)) * 0.0055 + pressureOn(c) * 0.03) * (lofted ? 1.25 : 1) * (H.firstTime ? 1.35 : 1) * (1 + (o.off || 0) * 0.25) * dv('pass');
  H.wallHold = false; H.onTarget = false;
  const land = launch(c, T, lofted, curl * 7, mate ? 1.1 : 0.2, err, o);
  const to = mate || nearestMate(land.x, land.y, 7, c);
  if (to && to.bg) activate(to);
  H.kick = { to, land, from: c, lofted, t0: H.t }; SFX.kick(lofted ? 0.7 : 0.4);
  c.act = { n: footAct(lofted ? 'Kick' : 'Pass', foot), t: H.t };
  const line = offsideLine();
  for (const a of H.ents) if (a.side === 'a') a.off = H.kind === 'open' && a !== c && a.y < line - 0.3 && a.y < b.y;
  if (H.kind === 'corner' || H.kind === 'fk') for (const a of H.ents) a.off = false;
  H.ignore = c; H.ignoreT = H.t + 0.25; H.lastPasser = c.id; H.queued = null; H.dribT = null;
 H.slowDone = false;
}
/* rough expected-goals value from distance and angle; headers are harder */
function xgFor(d, off, header) { const ang = Math.atan2(7.32 * Math.max(1, d - off * 0.3), d * d) ; return clamp((0.9 * Math.exp(-d / 8) + ang * 0.4) * (header ? 0.55 : 1), 0.02, 0.8); }
function shoot(c, aim, finesse, curl, opt = {}) {
  const b = H.ball, p = c.p; b.owner = null; H.carrier = null;
  const sho = opt.header ? (p.a.phy + p.a.sho) / 2 + (hasSkill(p,'air') ? 2 : 0) : p.a.sho + bigGame(p) + (pressureOn(c)<0.1 && hasSkill(p,'finish') ? 2 : 0);
  const d = Math.hypot(aim.x - b.x, b.y);
  const ct = opt.header ? null : opt.ct || null;
  const foot = opt.header ? null : c.wfoot || kickFoot(c, { x: aim.x, y: 0 }), weak = foot && weakFoot(c, foot); c.wfoot = null;
  const power = shotPower(sho,finesse,ct,opt.header ? 12 + p.a.phy*0.25 : 0) * (weak ? 0.93 : 1);
  const e = (weak ? 1.35 : 1) * (0.012 + (20 - sho) * 0.0045 + pressureOn(c) * 0.02 + (finesse ? 0 : 0.006)) * (opt.first ? 1.3 : 1) * (opt.header ? 1.5 : 1) * (ct ? 1 + Math.hypot(ct.x, ct.y) * 0.3 : 1) * d * dv('aim');
  H.shotDist = Math.hypot(34 - b.x, b.y);
  // The same angular error spreads shots farther along the goal line from acute angles.
  const spread = clamp(d / Math.max(1,b.y),1,5);
  const gx = aim.x + gauss() * e * spread, gz = clamp(aim.z + gauss() * e * 0.55, 0.05, 6);
  setShotVelocity(b,gx,gz,power,curl*(finesse ? 11 : 3) - (ct?.x || 0)*(finesse ? 12 : 9),
    H.kind === 'fk' && H.wallHold && !opt.header);
  H.shooter = c; H.queued = null; H.kick = null; H.dribT = null;
  H.shotInfo = { first: !!opt.first, header: !!opt.header, dist: Math.hypot(34 - b.x, b.y), passes: H.passes || 0, taker: H.taker === c };
  c.act = { n: opt.header ? 'Header' : footAct('Kick', foot), t: H.t };
  if (H.recv && H.recv.id === c.id && H.recv.from !== c.id) H.assist = H.recv.from; else H.assist = null;
  H.wallHold = false;
  const xg = H.kind === 'pen' && !H.rebound ? 0.76 : xgFor(H.shotDist, Math.abs(34 - b.x), opt.header);
  M.st.shots.u++; M.st.xg.u += xg; shotMo('u');
  H.onTarget = false;
  const keeper = H.ents.find(e => e.gk);
  const pen = H.kind === 'pen' && !H.rebound;
  if (keeper && !keeper.dive) { keeper.tx = keeper.x; keeper.ty = keeper.y; }
  H.shot = { react: H.t + (pen ? 0.065 : 0.32 - (keeper?.p.a.gk || 10)*0.006),
    guess: pen ? wpick([-1,0,1], side => side ? 0.42 : 0.16) : null,
    log: logShot('u', p.id, xg, H.shotDist, b.x - 34, opt.header, 'wide') };
  H.slow = 0; H.stop = 0.07; SFX.kick(finesse ? 0.65 : 1);
  if (G3.active) g3Fx('strike');
  if (opt.header) say(`${pname(p)} hæver sig til hovedstødet…`, 'quiet');
  else if (weak) say(`${pname(p)} må tage den på sit svage ${FOOT_N[foot]}ben…`, 'quiet');
}
/* ---------- touches, interceptions, tackles ---------- */
function contacts() {
  const b = H.ball; if (b.owner) return;
  if (H.kick && H.kick.to && !H.slowDone) {
    const r = H.kick.to, dist = d2(r, b), sp = Math.hypot(b.vx, b.vy) || 1;
    if (dist / sp < 0.5 && (H.kick.lofted || H.kind !== 'open')) { H.slow = 0.4; H.slowDone = true; }
  }
  const order = H.ents.slice().sort((p, q) => d2(p, b) - d2(q, b));
  for (const e of order) {
    const dist = d2(e, b);
    if (dist > 1.5) break;
    if (!e.gk && dist > 1) continue;
    if (e.side === 'a' && (e.x < 0 || e.x > 68)) continue;
    if (b.z > (e.gk ? 2.6 : 2.3)) continue;
    if (e === H.ignore && H.t < H.ignoreT) continue;
    if (e.side === 'd') {
      const ready = !H.kick || H.t-H.kick.t0 >= reactOf(e)*0.6;
      const reach = e.gk ? 1.05 : 0.52 + e.p.a.tac*0.016;
      if (ready && !e.dive && dist < reach && b.z <= (e.gk ? 2.35 : 1.2))
        return end(e.gk ? 'claimed' : 'intercepted', e);
      continue;
    }
    if (dist > (H.kick?.to && H.kick.to !== e ? 0.5 : 0.72 + e.p.a.dri*0.012)) continue;
    if (e.off) return end('offside', e);
    if (H.kick && H.kick.from) { H.recv = { id: e.id, from: H.kick.from.id }; if (e.side === 'a' && e !== H.kick.from) H.passes = (H.passes || 0) + 1; }
    if (H.queued && H.kick?.to === e) return firstTime(e);
    H.queued = null;
    if (b.z > 1.2 && b.y < 15 && Math.abs(b.x - 34) < 14) { const aim = { x: 34 + rf(-3, 3), z: rf(0.3, 2.1) }; b.owner = e; return shoot(e, aim, false, 0, { header: true }); }
    const speed = Math.hypot(b.vx-e.vx,b.vy-e.vy);
    const difficulty = speed + Math.abs(b.vz)*0.42 + b.z*2.1 + dist*1.6;
    const touch = (14 + e.p.a.dri*0.58 + (hasSkill(e.p,'touch') ? 3 : 0))/Math.sqrt(dv('pass'));
    if (difficulty <= touch) {
      b.curl = b.vz = 0; b.vx = e.vx; b.vy = e.vy;
      b.owner = e; H.carrier = e; e.runPath = null; H.kick = null; H.dribT = null; H.tackleCD = 0.6 * dv('cd');
      rate(e.id, 0.05); if (H.lastPasser && H.lastPasser !== e.id) rate(H.lastPasser, 0.08);

    } else {
      const spill = clamp((difficulty-touch)/difficulty,0.16,0.47);
      b.vx = e.vx + (b.vx-e.vx)*spill; b.vy = e.vy + (b.vy-e.vy)*spill;
      b.vz = -Math.abs(b.vz)*0.45; b.curl *= spill;
      H.ignore = e; H.ignoreT = H.t + 0.45; H.kick = null;
      say(`Tung førsteberøring fra ${pname(e.p)}.`, 'quiet');
    }
    return;
  }
}
function firstTime(e) {
  const q = H.queued, b = H.ball, pl = q.pl; H.queued = null; H.note = ''; b.owner = e; H.firstTime = true;
  if (pl.kind === 'shot') shoot(e, pl.aim, pl.finesse, 0, { ct: pl.ct, first: true, header: b.z > 1.2 });
  else pass(e, pl.mate && !pl.space ? leadFor(pl.mate) : pl.T, pl.lofted, pl.curl, pl.mate, { loft: pl.loft, drive: pl.drive, off: pl.off });
  H.firstTime = false;
}
function tackles(dt) {
  const c = H.ball.owner; if (!c || c.side !== 'a') return;
  H.tackleCD -= dt; if (H.tackleCD > 0) return;
  const d = H.ents.filter(e => e.side === 'd' && !e.gk && !(e.wall && H.wallHold)).sort((p, q) => d2(p, c) - d2(q, c))[0];
  // a tackle comes when he commits to it; a jockeying defender only gets one in if the dribbler runs into him
  if (!d || d2(d, c) > (d.lunge ? 1.15 : 0.75)) return;
  H.tackleCD = 0.7 * dv('cd');
  const p = clamp((0.24 + ((d.p.a.tac + (hasSkill(d.p,'wall')?2:0)) - ((c.p.a.dri + (hasSkill(c.p,'touch')?2:0)) * 0.7 + c.p.a.phy * 0.3)) * 0.03) * dv('tackle'), 0.04, 0.75);
  if (rnd() >= p) { rate(c.id, 0.05); return; }
  if (!M.practice && rnd() < 0.2) {
    if (rnd() < 0.15) card('o', d.id, false);
    if (inBox(c)) { say(`${pname(d.p)} lægger ${pname(c.p)} ned. Straffespark!`, 'big'); flash('Straffespark!'); return restartAs('pen', c.id); }
    if (c.y < 30) { say(`${pname(d.p)} laver frispark på ${pname(c.p)}. Frispark på et farligt sted.`, 'key'); return restartAs('fk'); }
  }
  end('tackled', d);
}
function restartAs(kind, taker) {
  const A = H.A, D = H.D; cancelAnimationFrame(HRAF);
  H = null;
  setTimeout(() => { if (!M) return; startHL(A, D, kind); if (taker != null && H && kind === 'pen' && !M.on.u.some(x => x.id === M.tac.u.pen)) { /* swap in the fouled player as taker */ const c = H.ents[0]; if (c && c.id !== taker && P(taker)) { c.id = taker; c.p = P(taker); } } }, 700);
}

/* ---------- endings ---------- */
// Take a snapshot before the ball and keeper move on during the result banner.
function momentTip(kind, who, wood) {
  const b = H.ball;
  if (wood) return wood === 'stolpen' ? 'Sigt lidt længere ind mod midten.' : 'Ram bolden lidt højere for at skyde lavere.';
  switch (kind) {
    case 'intercepted':
      if (!H.kick) return 'Forsvaret nåede først frem til den løse bold.';
      return H.kick.lofted ? 'Forsvaret nåede ind under bolden. Prøv en kort pasning.'
        : 'En forsvarer stod i vejen. Prøv at løfte bolden.';
    case 'claimed':
      return H.kick ? 'Målmanden nåede bolden først. Spil længere ud til siden.'
        : 'Målmanden nåede bolden først.';
    case 'saved':
      if (!H.shot) return '';
      if (Math.abs(b.x-34)<0.85) return 'Skuddet sad tæt på midten. Sigt efter et hjørne.';
      if (who?.dive?.k > 0.2) return 'Målmanden kastede sig til den rigtige side.';
      return 'Prøv at sigte efter det andet hjørne.';
    case 'miss':
      if (!H.shot || H.shotInfo?.header) return '';
      return b.z+BALL_RADIUS > BAR ? 'Skuddet gik over. Ram tættere på boldens midte.'
        : 'Skuddet gik forbi. Sigt lidt længere ind.';
    case 'offside': return 'Din medspiller var for langt fremme, da du spillede bolden.';
    case 'tackled': return H.ents.some(e=>e.side==='a' && e!==b.owner)
      ? 'Prøv at aflevere, før forsvareren når frem.' : 'Prøv at drible uden om forsvareren.';
    case 'out': return H.kick && (b.x <= 0 || b.x >= 68) ? 'Pasningen gik ud. Spil længere ind på banen.' : '';
    case 'closed': return 'Angrebet gik i stå.';
    case 'back': return '';
    default: return '';
  }
}

function drawMomentTip(text) {
  cx.save();
  const size = 17*UIS, limit = CW-48;
  cx.font = `600 ${size}px Barlow, sans-serif`;
  cx.textAlign = 'center'; cx.textBaseline = 'middle';
  const lines = [''];
  for (const word of text.split(' ')) {
    const i = lines.length-1, line = lines[i] ? lines[i]+' '+word : word;
    if (cx.measureText(line).width > limit) lines.push(word);
    else lines[i] = line;
  }
  const width = Math.max(...lines.map(line=>cx.measureText(line).width)) + 24;
  const y = CH/2 + 28, height = size*1.25;
  cx.fillStyle = 'rgba(6,25,18,.92)';
  cx.fillRect((CW-width)/2,y,width,lines.length*height+14);
  cx.fillStyle = '#fff';
  lines.forEach((line,i)=>cx.fillText(line,CW/2,y+7+height*(i+0.5)));
  cx.restore();
}

function end(kind, who, wood) {
  if (!H || H.over) return;
  H.over = true; H.overReal = 0;
  const b = H.ball, sh = H.shooter, nm = sh ? pname(sh.p) : '';
  const txt = {
    goal: ['MÅL!', ''], saved: ['Reddet', `${who ? pname(who.p) : 'Målmanden'} redder fra ${nm}.`], claimed: ['Grebet', `${who ? pname(who.p) : 'Målmanden'} griber den.`],
    intercepted: ['Opsnappet', `${who ? pname(who.p) : 'En forsvarer'} læser den og bryder.`], tackled: ['Tacklet', `${who ? pname(who.p) : 'En forsvarer'} vinder bolden.`],
    offside: ['Offside', `Flaget går op mod ${who ? pname(who.p) : 'os'}.`], miss: ['Forbi', sh ? `${nm} ${b.z > BAR ? 'sender den højt over' : 'trækker den forbi'}.` : 'Den ruller ud til målspark.'],
    out: ['Ude', 'Bolden ruller ud over linjen.'], closed: ['Gået i stå', 'Angrebet kommer ikke videre.'], back: ['Spillet tilbage', 'Bolden går tilbage, og angrebet bygges op forfra.']
  }[kind];
  H.res = { kind, who, text: txt[1], tip: momentTip(kind, who, wood) };
  H.banner = wood ? `På ${wood}!` : txt[0];
  if (M.practice) practiceScore(); else gradeMoment(kind);
  if (kind !== 'goal') { if (H.lastPasser && (kind === 'intercepted' || kind === 'offside')) rate(H.lastPasser, -0.12); if (who && who.side === 'd') rate(who.id, kind === 'saved' ? 0.35 : 0.15); if (kind === 'tackled' && H.ball.owner) rate(H.ball.owner.id, -0.12); if (kind === 'miss' && sh) rate(sh.id, -0.08); }
  if (G3.active && (kind === 'goal' || kind === 'saved')) g3Fx(kind === 'goal' ? 'goal' : 'save');
  if (kind === 'goal') { SFX.net(); SFX.roar(true); } else if (kind === 'saved') SFX.thud(); else if (kind === 'miss') SFX.roar(false);
  if (kind === 'goal') { M.hlGoals = (M.hlGoals || 0) + 1; H.goalFrame = (H.rec || []).length; if (!G3.active) flash('MÅL!'); }
  renderMUI();
}
function hlFinish() {
  cancelAnimationFrame(HRAF);
  const r = H.res, sh = H.shooter, ast = H.assist;
  let reel = null;
  if (r.kind === 'goal' && sh && H.rec && H.goalFrame != null && reelsOK()) {
    const gf = H.goalFrame, a = Math.max(0, gf - 150), rec = H.rec.slice(a, gf + 40);
    reel = { all: H.all.slice(), rec, FS: strikeFrame(rec, gf - a), arrive: gf - a, opp: !!H.opp, kind: H.kind };
  }
  H = null; MO = null; M.phase = 'run';
  g3EndCel(); SFX.crowdStop();
  if (r.kind === 'goal' && sh && !r.counted) goal('u', sh.id, ast && ast !== sh.id ? ast : null, r.carried ? 'løber bolden i mål' : pick(['gør det færdigt', 'banker den ind', 'vælger sit hjørne', 'fyrer den ind', 'overlister målmanden']), true);
  if (reel) { keepReel(reel, 'u', sh.id, ast && ast !== sh.id ? ast : null); if (r.counted && r.txt0) reel.txt = r.txt0; }
  else if (r.text) say(r.tip ? r.text + ' ' + r.tip : r.text);
  renderMUI(); drawMoment();
  setTimeout(() => { if (M && M.phase === 'run') loop(); }, r.kind === 'goal' ? 900 : 350);
}

/* ---------- input ---------- */
function toLogical(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * CW, (e.clientY - r.top) / r.height * CH]; }
function proj2(x, y, z, cam = H.cam) { const dz = cam.y - y; if (dz < 0.7) return null; return [CW / 2 + (x - cam.x) * FOCAL / dz, HOR + (cam.h - z) * FOCAL / dz, FOCAL / dz]; }
function unGround2(X, Y) { if (Y <= HOR + 2) return null; const dz = H.cam.h * FOCAL / (Y - HOR); return { x: H.cam.x + (X - CW / 2) * dz / FOCAL, y: H.cam.y - dz }; }
function unGoal2(X, Y) { const dz = H.cam.y; return { x: H.cam.x + (X - CW / 2) * dz / FOCAL, z: H.cam.h - (Y - HOR) * dz / FOCAL }; }
function edgeMark(a) {
  const p = proj(a.x, a.y, 0.9); if (!p) return null;
  if (p[0] >= 12 && p[0] <= CW - 12) return null;
  return [clamp(p[0], 24, CW - 24), clamp(p[1], 120, CH - 60)];
}
function screenTarget(X, Y) {
  const mate = pickMate(X, Y, H.wait && H.kind === 'fk');
  if (mate && mate !== kicker()) return { mode: 'mate', x: mate.x, y: mate.y, mate };
  const g = unGround(X, Y), gp = unGoal(X, Y);
  if (g && !(H.wait && H.kind === 'fk')) {
    const k = kicker(), near = H.all.filter(a => a.side === 'a' && !a.gk && !a.ownGk && a !== k && d2(a, g) < 2.2).sort((a, b) => d2(a, g) - d2(b, g))[0];
    if (near) return { mode: 'mate', x: near.x, y: near.y, mate: near };
  }
  const nearGoal = gp.x > GL - 3 && gp.x < GR + 3 && gp.z > -0.6 && gp.z < BAR + 2.4;
  if (nearGoal && (!g || g.y < 2 || (gp.t != null && g.t != null && gp.t < g.t))) return { mode: 'goal', x: gp.x, z: Math.max(0.1, gp.z) };
  if (!g || g.x < 0 || g.x > 68 || g.y < 0 || g.y > 105) return null;
  return { mode: 'ground', x: g.x, y: g.y };
}
function swipeCurve(path) {
  if (path.length < 3) return 0;
  const [x0, y0] = path[0], [x1, y1] = path[path.length - 1], L = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
  let dev = 0; for (const [x, y] of path) { const d = (x - x0) * nx + (y - y0) * ny; if (Math.abs(d) > Math.abs(dev)) dev = d; }
  return clamp(-dev / L * 3.2, -1, 1);
}
function userAction(kind, tgt) {
  if (!H || H.over || !tgt) return;
  const c = H.ball.owner;
  if (kind === 'tap' && tgt.mode === 'ground' && c?.side === 'a' && !H.windup && !(H.wait && H.kind === 'pen')) {
    if (H.wait) { H.wait = false; }
    H.dribT = null;
    // The target stays fixed even if the user picks a different runner.
    windup(c, 'Pass', () => {
      const runner = runSpot(tgt.x, tgt.y, 4, c)?.mate || nearestMate(tgt.x, tgt.y, 18, c);
      pass(c, tgt, false, 0, runner, { space: true });
      H.kick.space = tgt;
    }, tgt);
    H.windup.space = tgt;
    return;
  }
  H.note = 'Træk tilbage for at sigte'; renderMUI();
}
/* Controls. Every kick (pass, cross, shot, set piece, first-time ball) is two moves, and time stands still for both:
   1. the pull: drag back from the man on the ball (or anywhere on the grass). An arrow points the other way: that is
      where the ball goes, and the longer the pull the harder it is struck. Hold at full power until the arrow turns
      green to dribble instead.
   2. the push: a big ball appears. Press on it where the boot should meet it: under the ball lifts it (a lofted pass,
      a chip, a shot that rises), through the top keeps it low and driven, off-centre curls it the other way. Slide
      to adjust while the flight preview updates; let go to kick. Press anywhere else to pull again, or Escape.
   Tap a team-mate for a simple pass to him; tap grass to pass into space; drag a team-mate to draw his run. */
function pickMate(X, Y, skipTaker = false) {
  // Compare distance to each visible player from boots to head, in canvas units.
  const pad = 13 * UIS;
  let best = null, score = Infinity, center = Infinity, marker = null, edge = 26 * UIS;
  for (const a of H.all) {
    if (a.side !== 'a' || a.gk || a.ownGk || (skipTaker && a === H.taker)) continue;
    const foot = proj(a.x, a.y, 0), head = proj(a.x, a.y, 1.9);
    if (!foot || !head) continue;
    const dx = head[0] - foot[0], dy = head[1] - foot[1];
    const t = clamp(((X-foot[0])*dx + (Y-foot[1])*dy) / (dx*dx + dy*dy || 1), 0, 1);
    const d = Math.hypot(X-foot[0]-t*dx, Y-foot[1]-t*dy);
    const mid = Math.abs(t - 0.5);
    if (d <= Math.max(pad, foot[2]*0.55) && (d < score || (d === score && mid < center))) {
      best = a; score = d; center = mid;
    }
    if (!a.bg && a !== H.ball.owner) {
      const em = edgeMark(a);
      if (em) {
        const dist = Math.hypot(X-em[0], Y-em[1]);
        if (dist < edge) { marker = a; edge = dist; }
      }
    }
  }
  return best || marker;
}
function leadFor(m) {
  if (m.runPath && m.runPath.length) {
    let px = m.x, py = m.y, left = 6;
    for (const q of m.runPath) { const d = Math.hypot(q.x - px, q.y - py); if (d >= left) return { x: px + (q.x - px) * left / d, y: py + (q.y - py) * left / d }; left -= d; px = q.x; py = q.y; }
    return { x: px, y: py };
  }
  return { x: m.x + m.vx * 0.45, y: m.y + m.vy * 0.45 };
}
/* a spot on a team-mate's drawn run near (x, y): passing there plays the ball into the space he is running into */
function runSpot(x, y, r, not) {
  let best = null, bd = r;
  for (const a of H.ents) {
    if (a.side !== 'a' || a === not || !a.runPath || !a.runPath.length) continue;
    let px = a.x, py = a.y;
    for (const q of a.runPath) {
      const dx = q.x - px, dy = q.y - py, L2 = dx * dx + dy * dy || 1, t = clamp(((x - px) * dx + (y - py) * dy) / L2, 0, 1);
      const sx = px + dx * t, sy = py + dy * t, d = Math.hypot(x - sx, y - sy);
      if (d < bd) { bd = d; best = { mate: a, x: sx, y: sy }; }
      px = q.x; py = q.y;
    }
  }
  return best;
}
/* who would kick: the man on the ball, or the team-mate a pass is travelling to (a first-time ball) */
function kicker() { const o = H.ball.owner; if (o) return o.side === 'a' ? o : null; const k = H.kick && H.kick.to; return k && k.side === 'a' ? k : null; }
/* the pull, in pitch terms: which way and how hard */
function pullOf(p) {
  const c = kicker(); if (!c) return null;
  const first = !H.ball.owner;
  // the finger's own movement counts, wherever it was pressed (the shirt, the boots or the grass)
  const g = unGround(p.x, p.y), g0 = unGround(p.sx, p.sy); if (!g || !g0) return null;
  const vx = g0.x - g.x, vy = g0.y - g.y, L = Math.hypot(vx, vy), drag = Math.hypot(p.x - p.sx, p.y - p.sy);
  if (drag < 14 || L < 0.3) return null;
  const O = first ? (H.kick.land ? { x: H.kick.land.x, y: H.kick.land.y } : { x: c.x, y: c.y }) : { x: H.ball.x, y: H.ball.y };
  return { c, first, O, ux: vx / L, uy: vy / L, P: clamp((drag - 10) / PULL_FULL, 0.05, 1), drib: !!p.drib && !first && !H.wait };
}
/* a pull plus a strike point (ct: x right, y up, within the unit circle) makes a kick */
function kickPlan(u, ct) {
  ct = ct || { x: 0, y: 0 };
  const { c, O, ux, uy, P, first } = u, off = Math.min(1, Math.hypot(ct.x, ct.y));
  if (u.drib) { const d = Math.min(14, 5 + P * 12); return { kind: 'drib', P, ux, uy, from: O, T: { x: clamp(O.x + ux * d, 1, 67), y: clamp(O.y + uy * d, 0.5, 58) } }; }
  if (uy < -0.15 && O.y < 40) {
    const t = O.y / -uy, xg = O.x + ux * t;
    if (xg > GL - 1.6 && xg < GR + 1.6) return { kind: 'shot', P, ux, uy, ct, off, first, from: O, finesse: P < 0.6, aim: { x: xg, z: clamp(0.3 + Math.max(0, -ct.y) * 2.9 - Math.max(0, ct.y) * 0.25, 0.08, 3.4) } };
  }
  const R = 5 + P * 40, T = { x: clamp(O.x + ux * R, 0.5, 67.5), y: clamp(O.y + uy * R, 0.5, 58) };
  const spot = runSpot(T.x, T.y, 5, c), mate = spot ? spot.mate : nearestMate(T.x, T.y, 5, c);
  return { kind: 'pass', P, ux, uy, ct, off, first, from: O, curl: -ct.x, T: spot ? { x: spot.x, y: spot.y } : mate ? leadFor(mate) : T, mate, space: !!spot,
    lofted: ct.y < -0.3, loft: Math.max(0, -ct.y - 0.3) / 0.7, drive: Math.max(0, ct.y - 0.2) / 0.8 };
}
function slingPlan(p, ct) { const u = pullOf(p); return u && kickPlan(u, ct); }
/* the pull is let go: dribble, or lock the aim and wait for the push */
/* start a dribble: he knocks the ball into the space and goes. The push gives him a burst straight away, so he isn't
   standing still while defenders who were already running close in; a new direction mid-dribble keeps his pace */
function dribGo(c, T) {
  if (!c) return;
  // Run through the line rather than stopping a metre short of the target.
  H.dribT = T.y <= 0.5 && T.x > GL && T.x < GR ? { x:T.x, y:-1 } : T;
  T = H.dribT;
  const dx = T.x - c.x, dy = T.y - c.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
  const along = c.vx * ux + c.vy * uy, sp = Math.hypot(c.vx, c.vy), push = c.sp * 0.5;
  const v = Math.max(push, along, sp * 0.8);
  c.vx = ux * v; c.vy = uy * v; c.dribT0 = H.t;
}
function pullRelease(p) {
  const u = pullOf(p); if (!u) return;
  if (u.drib) { dribGo(u.c || H.ball.owner, kickPlan(u).T); return; }
  H.aim = { u, ct: { x: 0, y: 0 } };
  if (M.practice?.guided) guideShotTip();
}
/* the push: strike the ball */
function strike(ct) {
  const A = H.aim; H.aim = null; if (!A || !H || H.over) return;
  const pl = kickPlan(A.u, ct), c = kicker(); if (!c || c !== A.u.c) return;
  if (M.practice?.guided) document.querySelector('.practiceTip').textContent = 'Hold øje med bolden!';
  if (H.wait) { H.wait = false; }
  if (pl.first) { H.queued = { pl }; H.note = pl.kind === 'shot' ? 'Direkte afslutning klar' : 'Direkte aflevering klar'; renderMUI(); return; }
  if (pl.kind === 'shot') return windup(c, 'Kick', () => shoot(c, pl.aim, pl.finesse, 0, { ct: pl.ct }), { x: pl.aim.x, y: 0 });
  windup(c, pl.lofted || pl.drive > 0.4 ? 'Kick' : 'Pass', () => pass(c, pl.T, pl.lofted, pl.curl, pl.mate, { loft: pl.loft, drive: pl.drive, off: pl.off }), pl.T);
}
/* tap a team-mate: the simple pass. Into his feet (or just ahead of his run), on the ground unless a man is in the lane
   or he is a long way off, when it is chipped over */
function simplePass(c, m) {
  if (!H || H.over || H.windup) return;
  if (H.wait) { H.wait = false; }
  H.aim = null; H.dribT = null;
  const first = !H.ball.owner, O = first ? (H.kick && H.kick.land ? H.kick.land : c) : H.ball, T = leadFor(m);
  T.x = clamp(T.x, 0.6, 67.4);
  T.y = clamp(T.y, 0.6, 104.4);
  const dd = Math.hypot(T.x - O.x, T.y - O.y);
  const blocked = H.all.some(e => e.side === 'd' && !e.gk && segDist(e, O, T) < 1.3 && Math.hypot(e.x - O.x, e.y - O.y) > 1.5 && Math.hypot(e.x - T.x, e.y - T.y) > 2);
  const lofted = dd > 32 || (blocked && dd > 9);
  const pl = { kind: 'pass', first, from: { x: O.x, y: O.y }, T, mate: m, space: false, lofted, loft: lofted ? 0.45 : 0, drive: dd > 22 && !lofted ? 0.3 : 0, curl: 0, off: 0, ct: { x: 0, y: 0 } };
  if (first) { H.queued = { pl }; H.note = 'Direkte aflevering klar'; renderMUI(); return; }
  windup(c, lofted || pl.drive > 0.4 ? 'Kick' : 'Pass', () => pass(c, T, lofted, 0, m, { loft: pl.loft, drive: pl.drive, off: 0 }), T);
}
/* both moves at once (used by tests and the old entry point): pull, then strike at ct */
function slingRelease(p, ct) { pullRelease(p); if (H.aim) strike(ct || { x: 0, y: 0 }); }
/* the ball you push on: the real ball over the ball at free-kicks and penalties, otherwise a big one in the corner */
function strikeWidget() {
  if (G3.active && g3ShotCam() && G3.sk > 0.6) { const bp = proj(H.ball.x, H.ball.y, H.ball.z + G3.BR); if (bp) return { x: bp[0], y: bp[1], r: G3.BR * bp[2], real: true }; }
  const u = UIS, r = clamp(Math.min(CW, CH) * 0.1, 44, 74);
  return { x: CW - r - 62 * u, y: CH - r - 64 * u, r };
}
function contactAt(X, Y, w) { const x = (X - w.x) / w.r, y = -(Y - w.y) / w.r, n = Math.hypot(x, y); return n > 0.92 ? { x: x / n * 0.92, y: y / n * 0.92 } : { x, y }; }
/* the swing before contact: the kick clip starts now and the ball leaves on its contact frame */
const WINDUP = 0.16;
/* Which foot a kick is struck with. Standing still a player sets himself for his strong foot. On the move, a ball
   sent well to his right falls to the left foot and the other way round, so a one-footed player then has to use
   his weaker one. Set pieces are always taken with the strong foot. */
function kickFoot(c, T) {
  const strong = footOf(c.p), sp = Math.hypot(c.vx, c.vy);
  if (!T || H.wait || sp < 1.2) return strong === 'L' ? 'L' : 'R';
  const kx = T.x - c.x, ky = T.y - c.y, fx = c.vx / sp, fy = c.vy / sp;
  const ang = Math.atan2(fx * ky - fy * kx, fx * kx + fy * ky);   // > 0: to his right
  const natural = ang > 0.75 ? 'L' : ang < -0.75 ? 'R' : null;
  if (strong === 'B') return natural || 'R';
  return natural || strong;
}
const weakFoot = (c, foot) => { const s = footOf(c.p); return s !== 'B' && s !== foot; };
const footAct = (base, foot) => foot === 'L' && (base === 'Kick' || base === 'Pass') ? base + 'L' : base;
function windup(c, clip, fn, T) {
  if (H.windup) return;
  c.wfoot = kickFoot(c, T); clip = footAct(clip, c.wfoot);
  const C = typeof G3 !== 'undefined' && G3.clips && G3.clips[clip], contact = C ? C.duration * 0.32 : WINDUP;
  c.act = { n: clip, t: H.t + WINDUP - contact }; c.vx *= 0.3; c.vy *= 0.3;
  H.windup = { t: H.t + WINDUP, fn, c, act: c.act };
}
function hlPointer(type, e) {
  if (!H || !cv) return;
  const [X, Y] = toLogical(e);
  if (type === 'down') {
    if (H.over || (H.windup && !H.windup.space)) return;
    e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
    if (H.aim) {
      const w = strikeWidget();
      if (Math.hypot(X - w.x, Y - w.y) <= w.r * 1.15) { H.ptr = { down: true, sx: X, sy: Y, x: X, y: Y, path: [[X, Y]], mode: 'push' }; H.aim.ct = contactAt(X, Y, w); return; }
      H.aim = null; // pressing anywhere else starts a new pull
      if (M.practice?.guided) guideShotTip();
    }
    const shotCam = G3.active && g3ShotCam(), k = kicker(), m = shotCam ? null : pickMate(X, Y);
    const space = H.kick?.space || H.windup?.space;
    if (H.windup && (!m || m === k)) return;
    let mode = space && m && m !== (H.kick?.from || H.ball.owner) ? 'mate' : k && (shotCam || !m || m === k) ? 'sling' : m && m.side === 'a' ? 'mate' : 'free';
    // Decide from the initial touch only. Crossing the circle never changes a run or a shot.
    const c = H.ball.owner;
    if (G3.active && e.pointerType === 'touch' && !H.wait && c?.side === 'a' && !m) {
      const ground = unGround(X, Y);
      if (!ground || d2(c, ground) > 16) mode = 'orbit';
    }
    H.ptr = { down: true, sx: X, sy: Y, path: [[X, Y]], x: X, y: Y, mode, ent: m, onKicker: !!k && m === k, run: [] };
  } else if (type === 'move') {
    const p = H.ptr;
    if (p?.mode === 'orbit') return;
    if (p && p.down) {
      p.x = X; p.y = Y; if (p.path.length < 120) p.path.push([X, Y]);
      if (Math.hypot(X - p.sx, Y - p.sy) >= 14) p.far = true;
      if (p.mode === 'push' && H.aim) { const w = strikeWidget(); if (Math.hypot(X - w.x, Y - w.y) <= w.r) H.aim.ct = contactAt(X, Y, w); }
      if (p.mode === 'mate' && Math.hypot(X - p.sx, Y - p.sy) >= 14) {
        const g = unGround(X, Y);
        if (g) { const last = p.run[p.run.length - 1] || p.ent; if (Math.hypot(g.x - last.x, g.y - last.y) > 1.2 && p.run.length < 40) p.run.push({ x: clamp(g.x, 1, 67), y: clamp(g.y, 0.5, 58) }); }
      }
    } else if (e.pointerType === 'mouse') H.hover = { x: X, y: Y };
  } else if (type === 'up') {
    if (!H.ptr || !H.ptr.down) return;
    const p = H.ptr; H.ptr = null;
    const moved = Math.hypot(X - p.sx, Y - p.sy);
    // the push: the boot meets the ball where the finger was last on it (pushing on through the ball keeps that point)
    if (p.mode === 'push') { if (H.aim) strike(H.aim.ct); return; }
    if (p.mode === 'sling') {
      if (p.drib) { H.dribT = null; return; }
      if (moved >= 14 * (H.wait && H.kind === 'fk' ? UIS : 1)) return pullRelease(p);
      // pulled and brought back to where it started: the pull is called off, nothing happens
      if (p.far && moved < 14) { H.note = ''; renderMUI(); return; }
      // A drag still aims from anywhere behind the ball, even over a player.
      if (H.kind === 'fk' && H.wait) {
        const mate = pickMate(X, Y, true);
        if (mate && mate !== kicker()) return simplePass(kicker(), mate);
      }
      if (!p.onKicker) userAction('tap', screenTarget(X, Y));
      return;
    }
    if (p.mode === 'mate') {
      if (moved < 14 * UIS) { const k = kicker(); if (k && p.ent !== k) simplePass(k, p.ent); else { H.note = 'Træk tilbage for at sigte'; renderMUI(); } return; }
      if (p.run.length) {
        activate(p.ent);
        const stride = Math.max(2, Math.ceil(p.run.length/12));
        p.ent.runPath = p.run.filter((q,i) => (p.run.length-1-i)%stride === 0);
        const target = H.kick?.space;
        if (target && d2(target, p.run[p.run.length-1]) < 4) {
          H.kick.to = p.ent;
          H.queued = null;
        }
        H.note = `Løb lagt for ${p.ent.p.ln}`; renderMUI();
      }
      return;
    }
    if (moved < 14) userAction('tap', screenTarget(X, Y));
  } else if (type === 'leave') { H.hover = null; }
}
/* Dribbling rides on the pull, as in NSM: pull past full power and he runs with the ball, away from the pull (move
   the finger to steer). Come back inside full power and the game stands still again with the kick arrow; bring the
   finger right back to him and the arrow goes, so you can think again. Letting go while he runs stops him on the ball. */
const PULL_FULL = 72, DRIB_IN = PULL_FULL + 20, DRIB_OUT = PULL_FULL + 8;
function slingTick() {
  const p = H.ptr; if (!p || !p.down || p.mode !== 'sling') return;
  const c = H.ball.owner, ok = c && c.side === 'a' && !H.wait && !H.windup && !H.over, drag = Math.hypot(p.x - p.sx, p.y - p.sy);
  if (p.drib) { if (ok && drag > DRIB_OUT) dribSteer(c, p); else { p.drib = false; H.dribT = null; H.dribEnd = H.t; } return; }
  if (ok && drag > DRIB_IN && pullOf(p)) dribStart(c, p);
}
/* which way he runs: away from the pull, or on towards goal until the finger moves */
function dribDir(c, p) {
  const u = pullOf(p);
  if (u) p.dir = { x: u.ux, y: u.uy };
  if (!p.dir) { const dx = (34 - c.x) * 0.25, dy = -8, L = Math.hypot(dx, dy); p.dir = { x: dx / L, y: dy / L }; }
  const T = { x: clamp(c.x + p.dir.x * 8, 1, 67), y: clamp(c.y + p.dir.y * 8, 0.5, 58) };
  return T;
}
// the burst off the mark only once a second, so going in and out of a run gives no free pace
function dribStart(c, p) { p.drib = true; H.aim = null; if (H.t - (H.dribEnd ?? -9) > 1) dribGo(c, dribDir(c, p)); else dribSteer(c, p); H.note = ''; renderMUI(); }
function dribSteer(c, p) { const T = dribDir(c, p); H.dribT = T.y <= 0.5 && T.x > GL && T.x < GR ? { x: T.x, y: -1 } : T; }
function predictKick(c, pl) {
  const b = { x: pl.from.x, y: pl.from.y, z: 0, vx: 0, vy: 0, vz: 0, curl: 0 }, pts = [], ct = pl.ct || { x: 0, y: 0 };
  let dd, ground = false;
  if (pl.kind === 'shot') {
    const sho = c.p.a.sho + bigGame(c.p) + (pressureOn(c)<0.1 && hasSkill(c.p,'finish') ? 2 : 0);
    setShotVelocity(b,pl.aim.x,pl.aim.z,shotPower(sho,pl.finesse,ct),-ct.x*(pl.finesse ? 12 : 9),
      H.kind === 'fk' && H.wallHold);
  } else {
    dd = setPassVelocity(b,pl.T.x,pl.T.y,pl.lofted,pl.curl*7,pl.mate ? 1.1 : 0.2,pl);
    ground = !pl.lofted;
  }
  const x0 = b.x, y0 = b.y;
  for (let i = 0; i < 240; i++) {
    integrate(b, 1 / 60); pts.push([b.x, b.y, b.z]);
    if (pl.kind === 'shot' ? b.y <= 0 : ground ? Math.hypot(b.x - x0, b.y - y0) >= dd : (i > 2 && b.z <= 0.001)) break;
  }
  return { pts, lofted: pl.kind !== 'shot' && !ground };
}
/* overlay for drags: sling arrow, run paths */
function drawControls() {
  if (H.over && H.res?.tip) return drawMomentTip(H.res.tip);
  const target = H.windup?.space || H.kick?.space;
  if (target && !H.over) {
    const p = proj(target.x,target.y,0);
    if (p) {
      cx.save(); cx.strokeStyle = '#ffd23f'; cx.lineWidth = 3;
      cx.beginPath(); cx.arc(p[0],p[1],11*UIS,0,Math.PI*2); cx.stroke(); cx.restore();
    }
  }
  for (const a of H.ents) {
    const path = H.ptr && H.ptr.down && H.ptr.mode === 'mate' && H.ptr.ent === a && H.ptr.run.length ? H.ptr.run : a.runPath;
    if (a.side !== 'a' || !path || !path.length) continue;
    cx.strokeStyle = 'rgba(255,255,255,.85)'; cx.lineWidth = 3; cx.setLineDash([2, 7]); cx.lineCap = 'round';
    cx.beginPath(); let st = false;
    for (const q of [a].concat(path)) { const s = proj(q.x, q.y, 0.05); if (!s) { st = false; continue; } st ? cx.lineTo(s[0], s[1]) : cx.moveTo(s[0], s[1]); st = true; }
    cx.stroke(); cx.setLineDash([]); cx.lineCap = 'butt';
    const e = path[path.length - 1], f = path.length > 1 ? path[path.length - 2] : a, A = proj(f.x, f.y, 0.05), B = proj(e.x, e.y, 0.05);
    if (A && B) { const ang = Math.atan2(B[1] - A[1], B[0] - A[0]); cx.fillStyle = '#fff'; cx.beginPath(); cx.moveTo(B[0], B[1]); cx.lineTo(B[0] - Math.cos(ang - 0.5) * 14, B[1] - Math.sin(ang - 0.5) * 14); cx.lineTo(B[0] - Math.cos(ang + 0.5) * 14, B[1] - Math.sin(ang + 0.5) * 14); cx.closePath(); cx.fill(); }
  }
  if (H.aim) return drawStrike();
  const p = H.ptr; if (!p || !p.down || p.mode !== 'sling') return;
  const c = kicker(); if (!c) return;
  if (p.drib) { if (!G3.active && H.dribT) g3Arrow(c, H.dribT, '#46e07a', null); return hudLabel('Løber med bolden · styr med fingeren · skub ind mod ham for at stoppe og sigte'); }
  const u = pullOf(p), cs = p.onKicker ? proj(c.x, c.y, 0.05) : [p.sx, p.sy];
  if (cs) { cx.strokeStyle = 'rgba(255,255,255,.5)'; cx.lineWidth = 2; cx.setLineDash([4, 5]); cx.beginPath(); cx.moveTo(cs[0], cs[1]); cx.lineTo(p.x, p.y); cx.stroke(); cx.setLineDash([]); }
  if (!u) return hudLabel(p.far ? 'Trækket er fortrudt · slip for at tænke dig om' : 'Tryk på en medspiller for at aflevere · træk tilbage for at sigte');
  const pl = kickPlan(u), col = pl.kind === 'drib' ? '#46e07a' : pl.P < 0.5 ? '#ffe9a0' : pl.P < 0.97 ? '#ffd23f' : '#ff9f1c';
  if (pl.kind === 'drib') { g3Arrow(c, pl.T, col, null); return hudLabel('Drible · slip'); }
  kickArrow(pl, col);
  hudLabel(`${kickName(pl)} · ${Math.round(pl.P * 100)}%${pl.P >= 0.97 && !u.first && !H.wait ? ' · træk længere for at løbe' : ''} · slip, og spark så til bolden`);
}
/* the arrow of a pull: the main direction of the ball */
/* the arrow of a pull shows power, not where the ball ends up: it points the way the ball goes and grows with the pull
   (about 2.5 m soft, 10 m at full power). A pass aimed at a team-mate rings him at his feet. */
function kickArrow(pl, col) {
  const to = pl.kind === 'shot' ? { x: pl.aim.x, y: 0 } : pl.T, dx = to.x - pl.from.x, dy = to.y - pl.from.y, L = Math.hypot(dx, dy) || 1;
  const len = Math.min(L, 2.5 + pl.P * 7.5);
  g3Arrow(pl.from, { x: pl.from.x + dx / L * len, y: pl.from.y + dy / L * len }, col, null);
  if (pl.mate && !pl.space) mateRing(pl.mate, col);
}
function mateRing(m, col) {
  const p = proj(m.x, m.y, 0.03); if (!p) return;
  cx.strokeStyle = col; cx.lineWidth = 3; cx.beginPath(); cx.ellipse(p[0], p[1], Math.max(10, p[2] * 0.75), Math.max(4, p[2] * 0.28), 0, 0, 7); cx.stroke();
}
function kickName(pl) {
  if (pl.kind === 'shot') return pl.first ? 'Direkte afslutning' : pl.finesse ? 'Placeret skud' : 'Hårdt skud';
  const who = pl.mate ? ' til ' + pl.mate.p.ln : ' ud i rummet', run = pl.space ? ' ind i ' + pl.mate.p.ln + 's løb' : who;
  const kind = H.kind === 'corner' && H.wait ? (pl.lofted ? 'Indlæg' : 'Kort hjørnespark') : pl.lofted ? (pl.loft > 0.6 ? 'Høj bold' : 'Løftet bold') : pl.drive > 0.3 ? 'Hård aflevering' : 'Aflevering';
  return (pl.first ? 'Direkte ' + kind.toLowerCase() : kind) + (pl.space ? run : who);
}
function strikeWords(pl) {
  const ct = pl.ct, bits = [];
  if (ct.x > 0.25) bits.push('skruer til venstre'); else if (ct.x < -0.25) bits.push('skruer til højre');
  if (pl.kind === 'shot') { if (ct.y < -0.3) bits.push(ct.y < -0.65 ? 'løftet højt' : 'stigende'); else if (ct.y > 0.3) bits.push('holdt nede'); }
  return bits.length ? bits.join(', ') : pl.kind === 'shot' ? 'rent, midt på bolden' : '';
}
/* step two: the ball to push on, where the boot meets it, and the flight that strike gives */
function drawStrike() {
  const A = H.aim, w = strikeWidget(), u = UIS;
  let ct = A.ct;
  if (!(H.ptr && H.ptr.mode === 'push') && H.hover && Math.hypot(H.hover.x - w.x, H.hover.y - w.y) <= w.r) ct = contactAt(H.hover.x, H.hover.y, w);
  const pl = kickPlan(A.u, ct), col = '#ffd23f';
  // one arrow that bends with the ball's flight, rather than a straight arrow plus a dotted path
  g3CurveArrow(predictKick(A.u.c, pl).pts, col);
  if (!w.real) {
    // a big ball, lit from the top left
    cx.fillStyle = 'rgba(0,0,0,.28)'; cx.beginPath(); cx.ellipse(w.x + 4, w.y + w.r * 0.95, w.r * 0.8, w.r * 0.18, 0, 0, 7); cx.fill();
    cx.drawImage(ballSprite(weatherNow().snow), w.x - w.r, w.y - w.r, w.r * 2, w.r * 2);
    cx.strokeStyle = 'rgba(0,0,0,.35)'; cx.lineWidth = 2; cx.beginPath(); cx.arc(w.x, w.y, w.r, 0, 7); cx.stroke();
  }
  // guides: the centre, and what each edge does
  cx.strokeStyle = 'rgba(255,255,255,.45)'; cx.lineWidth = 1.2; cx.setLineDash([3, 4]);
  cx.beginPath(); cx.moveTo(w.x - w.r, w.y); cx.lineTo(w.x + w.r, w.y); cx.moveTo(w.x, w.y - w.r); cx.lineTo(w.x, w.y + w.r); cx.stroke(); cx.setLineDash([]);
  const tag = (t, x, y, al) => { cx.font = `700 ${11 * u}px Barlow, sans-serif`; cx.textAlign = al; cx.lineWidth = 3; cx.strokeStyle = 'rgba(0,0,0,.6)'; cx.strokeText(t, x, y); cx.fillStyle = '#fff'; cx.fillText(t, x, y); };
  tag('LAV', w.x, w.y - w.r - 6, 'center'); tag('HØJ', w.x, w.y + w.r + 13 * u, 'center');
  tag('SKRUER →', w.x - w.r - 5, w.y + 4, 'right'); tag('← SKRUER', w.x + w.r + 5, w.y + 4, 'left');
  // where the boot meets it
  const mx = w.x + ct.x * w.r, my = w.y - ct.y * w.r, rr = Math.max(9, w.r * 0.16);
  cx.strokeStyle = '#ff4b2b'; cx.lineWidth = 3; cx.beginPath(); cx.arc(mx, my, rr, 0, 7); cx.moveTo(mx - rr - 6, my); cx.lineTo(mx + rr + 6, my); cx.moveTo(mx, my - rr - 6); cx.lineTo(mx, my + rr + 6); cx.stroke();
  const words = strikeWords(pl);
  hudLabel(`${kickName(pl)}${words ? ' · ' + words : ''} · ${H.ptr && H.ptr.mode === 'push' ? 'slip for at sparke' : 'tryk på bolden for at sparke til den'}`);
}

/* ---------- rendering ---------- */
const CROWD = Array.from({ length: 520 }, (_, i) => ({ x: -30 + ((i * 7919) % 1280) / 10, z: 1.6 + ((i * 104729) % 1000) / 1000 * 11, c: i % 7 }));
function quad(pts, fill) { cx.fillStyle = fill; cx.beginPath(); pts.forEach((p, i) => (i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1]))); cx.closePath(); cx.fill(); }
function line3(x1, y1, x2, y2, cam) {
  const near = cam.y - 0.8;
  if (y1 > near && y2 > near) return;
  if (y1 > near) { const t = (near - y2) / (y1 - y2); x1 = x2 + (x1 - x2) * t; y1 = near; }
  if (y2 > near) { const t = (near - y1) / (y2 - y1); x2 = x1 + (x2 - x1) * t; y2 = near; }
  const a = proj(x1, y1, 0, cam), b = proj(x2, y2, 0, cam); if (!a || !b) return;
  cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.stroke();
}
function drawWorld(cam, homeKit) {
  const sunny = M.wx === "sun";
  const sky = cx.createLinearGradient(0, 0, 0, HOR + 40); sky.addColorStop(0, sunny ? '#65bafa' : '#0b1a2b'); sky.addColorStop(1, sunny ? '#dcf3ff' : '#1d3346');
  cx.fillStyle = sky; cx.fillRect(0, 0, CW, CH);
  const st = [proj(-40, -14, 0, cam), proj(108, -14, 0, cam), proj(108, -14, 16, cam), proj(-40, -14, 16, cam)];
  if (st.every(Boolean)) quad(st, sunny ? '#647781' : '#161d24');
  const cols = [homeKit[0], homeKit[1], '#d9d9d9', '#3a3f45', homeKit[0], '#8a8f96', '#ffffff'];
  for (const c of CROWD) { const s = proj(c.x, -14, c.z, cam); if (!s) continue; cx.fillStyle = cols[c.c]; cx.fillRect(s[0], s[1], Math.max(1.5, s[2] * 0.35), Math.max(1.5, s[2] * 0.35)); }
  if (!sunny) {
    const gl = cx.createRadialGradient(CW * 0.15, 6, 2, CW * 0.15, 6, 120); gl.addColorStop(0, 'rgba(255,255,230,.35)'); gl.addColorStop(1, 'rgba(255,255,230,0)'); cx.fillStyle = gl; cx.fillRect(0, 0, CW, 140);
    const gr = cx.createRadialGradient(CW * 0.85, 6, 2, CW * 0.85, 6, 120); gr.addColorStop(0, 'rgba(255,255,230,.35)'); gr.addColorStop(1, 'rgba(255,255,230,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, CW, 140);
  }
  // grass
  const far = proj(34, -14, 0, cam); cx.fillStyle = sunny ? '#429439' : '#12502f'; cx.fillRect(0, far ? far[1] : HOR, CW, CH);
  const near = cam.y - 0.8;
  for (let i = -1; i < 14; i++) {
    const y0 = i * 5.25, y1 = Math.min(near, y0 + 5.25); if (y0 >= near) break;
    const a = proj(-30, y0, 0, cam), b = proj(98, y0, 0, cam), c = proj(98, y1, 0, cam), d = proj(-30, y1, 0, cam);
    if (a && b && c && d) quad([a, b, c, d], sunny ? (i % 2 ? '#65b94a' : '#57a943') : i % 2 ? '#17663c' : '#145a35');
  }
  // ad boards
  const ad = [proj(-12, -4, 0, cam), proj(80, -4, 0, cam), proj(80, -4, 0.9, cam), proj(-12, -4, 0.9, cam)];
  if (ad.every(Boolean)) { quad(ad, homeKit[0]); cx.fillStyle = homeKit[1]; cx.font = `800 ${Math.max(8, ad[0][1] - ad[3][1]) * 0.8}px "Barlow Condensed",sans-serif`; cx.textAlign = 'center'; for (let x = -6; x < 80; x += 14) { const p = proj(x, -4, 0.15, cam); if (p) cx.fillText(NAT().name === 'Denmark' ? 'TOUCHLINE · SPORT' : 'TOUCHLINE', p[0], p[1]); } }
  // lines
  cx.strokeStyle = 'rgba(255,255,255,.85)'; cx.lineWidth = 2;
  line3(0, 0, 68, 0, cam); line3(0, 0, 0, 60, cam); line3(68, 0, 68, 60, cam);
  line3(13.84, 0, 13.84, 16.5, cam); line3(54.16, 0, 54.16, 16.5, cam); line3(13.84, 16.5, 54.16, 16.5, cam);
  line3(24.84, 0, 24.84, 5.5, cam); line3(43.16, 0, 43.16, 5.5, cam); line3(24.84, 5.5, 43.16, 5.5, cam);
  line3(0, 52.5, 68, 52.5, cam);
  cx.beginPath(); let first = true;
  for (let a = 0.6448; a <= 2.4969; a += 0.0617) { const x = 34 + Math.cos(a) * 9.15, y = 11 + Math.sin(a) * 9.15; const p = proj(x, y, 0, cam); if (!p) continue; first ? cx.moveTo(p[0], p[1]) : cx.lineTo(p[0], p[1]); first = false; }
  cx.stroke();
  cx.beginPath(); first = true;
  for (let a = Math.PI; a <= 2 * Math.PI + 0.01; a += 0.08) { const x = 34 + Math.cos(a) * 9.15, y = 52.5 + Math.sin(a) * 9.15; const p = proj(x, y, 0, cam); if (!p) continue; first ? cx.moveTo(p[0], p[1]) : cx.lineTo(p[0], p[1]); first = false; }
  cx.stroke();
  const ps = proj(34, 11, 0, cam); if (ps) { cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(ps[0], ps[1], Math.max(1.5, ps[2] * 0.12), 0, 7); cx.fill(); }
  // goal
  const p = (x, y, z) => proj(x, y, z, cam);
  const fl = p(GL, 0, 0), fr = p(GR, 0, 0), tl = p(GL, 0, BAR), tr = p(GR, 0, BAR), bl = p(GL, -2, 0), br = p(GR, -2, 0), btl = p(GL, -1.4, BAR), btr = p(GR, -1.4, BAR);
  if (fl && fr && tl && tr && bl && br && btl && btr) {
    quad([btl, btr, br, bl], 'rgba(255,255,255,.12)');
    cx.strokeStyle = 'rgba(255,255,255,.28)'; cx.lineWidth = 1;
    for (let x = GL; x <= GR + 0.01; x += 0.45) { const a = p(x, -1.4, BAR), b = p(x, -2, 0); if (a && b) { cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.stroke(); } }
    for (let z = 0; z <= BAR; z += 0.4) { const a = p(GL, -2 + z * 0.25, z), b = p(GR, -2 + z * 0.25, z); if (a && b) { cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.stroke(); } }
    [[tl, btl], [tr, btr], [fl, bl], [fr, br]].forEach(([a, b]) => { cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.stroke(); });
  }
  return { fl, fr, tl, tr };
}
function drawPosts(g) {
  if (!g.fl) return;
  cx.strokeStyle = '#fff'; cx.lineWidth = Math.max(2.5, g.fl[2] * 0.12); cx.lineCap = 'round';
  cx.beginPath(); cx.moveTo(g.fl[0], g.fl[1]); cx.lineTo(g.tl[0], g.tl[1]); cx.lineTo(g.tr[0], g.tr[1]); cx.lineTo(g.fr[0], g.fr[1]); cx.stroke(); cx.lineCap = 'butt';
}
function drawMan(e, kitc, cam, opts = {}) {
  const base = proj(e.x, e.y, 0, cam); if (!base) return;
  const s = base[2], hgt = 1.82 * s, w = 0.46 * s, X = base[0], Y = base[1];
  if (X < -60 || X > CW + 60) return;
  cx.fillStyle = 'rgba(0,0,0,.3)'; cx.beginPath(); cx.ellipse(X, Y, w * 0.9, w * 0.28, 0, 0, 7); cx.fill();
  if (opts.ring) { cx.strokeStyle = opts.ring; cx.lineWidth = Math.max(2, s * 0.08); cx.beginPath(); cx.ellipse(X, Y, w * 1.25, w * 0.42, 0, 0, 7); cx.stroke(); }
  cx.save(); cx.translate(X, Y);
  if (e.dive && e.dive.k > 0) cx.rotate(e.dive.side * e.dive.k * (e.dive.high ? 1.15 : 1.4));
  const sw = Math.sin(e.phase) * 0.22 * s, [shirt, trim, pat, shorts, socks] = kitc;
  cx.lineCap = 'round';
  cx.strokeStyle = socks || trim; cx.lineWidth = Math.max(2, 0.16 * s);
  cx.beginPath(); cx.moveTo(-w * 0.22, -0.86 * s); cx.lineTo(-w * 0.22 + sw, 0); cx.moveTo(w * 0.22, -0.86 * s); cx.lineTo(w * 0.22 - sw, 0); cx.stroke();
  cx.fillStyle = shorts || '#1b1b1b'; cx.fillRect(-w * 0.5, -1.02 * s, w, 0.22 * s);
  cx.fillStyle = shirt; cx.beginPath(); cx.roundRect ? cx.roundRect(-w * 0.55, -1.55 * s, w * 1.1, 0.56 * s, w * 0.2) : cx.rect(-w * 0.55, -1.55 * s, w * 1.1, 0.56 * s); cx.fill();
  cx.strokeStyle = shirt; cx.lineWidth = Math.max(2, 0.13 * s);
  cx.beginPath(); cx.moveTo(-w * 0.55, -1.48 * s); cx.lineTo(-w * 0.75 - sw * 0.5, -1.05 * s); cx.moveTo(w * 0.55, -1.48 * s); cx.lineTo(w * 0.75 + sw * 0.5, -1.05 * s); cx.stroke();
  cx.fillStyle = trim;
  { // the shirt's pattern, in the second colour
    const x0 = -w * 0.55, y0 = -1.55 * s, W = w * 1.1, Hh = 0.56 * s;
    if (pat === 'stripes') for (let i = 1; i < 5; i += 2) cx.fillRect(x0 + W * i / 5, y0, W / 5, Hh);
    else if (pat === 'pins') for (let i = 1; i < 6; i++) cx.fillRect(x0 + W * i / 6 - 0.5, y0, 1, Hh);
    else if (pat === 'hoops') for (let i = 1; i < 4; i += 2) cx.fillRect(x0, y0 + Hh * i / 4, W, Hh / 4);
    else if (pat === 'halves') cx.fillRect(0, y0, W / 2, Hh);
    else if (pat === 'sash') { cx.save(); cx.beginPath(); cx.rect(x0, y0, W, Hh); cx.clip(); cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x0 + W * 0.3, y0); cx.lineTo(x0 + W, y0 + Hh * 0.8); cx.lineTo(x0 + W, y0 + Hh); cx.lineTo(x0 + W * 0.7, y0 + Hh); cx.closePath(); cx.fill(); cx.restore(); }
    else cx.fillRect(-w * 0.12, y0, w * 0.24, Hh);
  }
  cx.fillStyle = e.skin; cx.beginPath(); cx.arc(0, -1.7 * s, 0.13 * s + 0.5, 0, 7); cx.fill();
  cx.lineCap = 'butt'; cx.restore();
  if (opts.label && s > 9) {
    cx.font = `600 ${clamp(s * 0.5, 11, 15)}px Barlow, system-ui, sans-serif`; cx.textAlign = 'center';
    cx.lineWidth = 3; cx.strokeStyle = 'rgba(0,0,0,.6)'; cx.strokeText(opts.label, X, Y - hgt - 6); cx.fillStyle = opts.labelColor || '#fff'; cx.fillText(opts.label, X, Y - hgt - 6);
  }
}
function drawBall3(b, cam) {
  const sh = proj(b.x, b.y, 0, cam), p = proj(b.x, b.y, b.z + 0.11, cam); if (!sh || !p) return;
  cx.fillStyle = 'rgba(0,0,0,.35)'; cx.beginPath(); cx.ellipse(sh[0], sh[1], Math.max(2, p[2] * 0.14), Math.max(1, p[2] * 0.05), 0, 0, 7); cx.fill();
  const r = Math.max(3.5, p[2] * 0.12), spr = ballSprite(weatherNow().snow);
  b.spin2 = (b.spin2 || 0) + Math.hypot(b.vx || 0, b.vy || 0) * 0.02 * Math.sign((b.vx || 0) + 0.001);
  cx.save(); cx.translate(p[0], p[1]); cx.rotate(b.spin2); cx.drawImage(spr, -r, -r, r * 2, r * 2); cx.restore();
}

function gkKit(mine) { return mine ? ['#f2c200', '#1a1a1a'] : ['#2b2b2b', '#9be15d']; }
function sceneEnts(list, cam, gp, drawExtra) {
  const sorted = list.slice().sort((a, b) => (cam.y - b.e.y) - (cam.y - a.e.y));
  let goalDrawn = false;
  for (const it of sorted) {
    if (!goalDrawn && it.e.y > 0.05) { drawPosts(gp); goalDrawn = true; }
    drawMan(it.e, it.kit, cam, it.opts);
  }
  if (!goalDrawn) drawPosts(gp);
  drawExtra && drawExtra();
}


/* ---------- the match ball: a 32-panel ball (12 pentagons, 20 hexagons) worked out from the solid itself ----------
   Each panel is a face of a truncated icosahedron; a direction belongs to the face whose plane it reaches first. */
const BALL_F = (() => {
  const t = (1 + Math.sqrt(5)) / 2, v = [], f = [];
  for (const a of [1, -1]) for (const b of [t, -t]) v.push([0, a, b], [a, b, 0], [b, 0, a]);
  const nrm = q => { const l = Math.hypot(q[0], q[1], q[2]); return [q[0] / l, q[1] / l, q[2] / l]; };
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (const q of v) f.push({ n: nrm(q), h: 2.32743, pent: true });
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++)
    if (Math.abs(d(v[i], v[j]) - 2) < 0.01 && Math.abs(d(v[j], v[k]) - 2) < 0.01 && Math.abs(d(v[i], v[k]) - 2) < 0.01)
      f.push({ n: nrm([v[i][0] + v[j][0] + v[k][0], v[i][1] + v[j][1] + v[k][1], v[i][2] + v[j][2] + v[k][2]]), h: 2.26728, pent: false });
  return f;
})();
/* the colour of the ball's skin in direction (x, y, z): [r, g, b, seam 0..1]. snow: the orange winter ball */
function ballSkin(x, y, z, snow) {
  let b1 = -9, b2 = -9, f1 = null;
  for (const f of BALL_F) { const s = (x * f.n[0] + y * f.n[1] + z * f.n[2]) / f.h; if (s > b1) { b2 = b1; b1 = s; f1 = f; } else if (s > b2) b2 = s; }
  const e = (b1 - b2) / b1; // 0 on a seam, growing towards the panel's middle
  let c;
  if (f1.pent) c = e > 0.028 && e < 0.04 ? [232, 185, 49] : snow ? [24, 38, 74] : [26, 32, 46]; // dark panel with a gold inlay
  else c = snow ? [255, 122, 26] : [246, 246, 241];
  const seam = e < 0.006 ? 1 : e < 0.011 ? (0.011 - e) / 0.005 : 0;
  return [c[0], c[1], c[2], seam];
}
/* a lit picture of the ball for the 2D views and the strike widget */
function ballSprite(snow) {
  const k = snow ? 'o' : 'w', C = ballSprite.c || (ballSprite.c = {});
  if (C[k]) return C[k];
  const N = 192, cv_ = document.createElement('canvas'); cv_.width = cv_.height = N;
  const g = cv_.getContext('2d'), im = g.createImageData(N, N), D = im.data;
  const ca = Math.cos(0.5), sa = Math.sin(0.5), cb = Math.cos(0.3), sb = Math.sin(0.3), L = [-0.45, 0.6, 0.66];
  for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
    const x = (px + 0.5) / N * 2 - 1, y = 1 - (py + 0.5) / N * 2, r2 = x * x + y * y; if (r2 > 1) continue;
    const z = Math.sqrt(1 - r2);
    // turn the ball a little so a pentagon is not dead centre
    const x1 = x * ca + z * sa, z1 = -x * sa + z * ca, y1 = y * cb - z1 * sb, z2 = y * sb + z1 * cb;
    const [cr, cg, cbl, seam] = ballSkin(x1, y1, z2, snow);
    const dif = 0.38 + 0.62 * Math.max(0, x * L[0] + y * L[1] + z * L[2]), hx = L[0], hy = L[1], hz = L[2] + 1, hl = Math.hypot(hx, hy, hz);
    const spec = Math.pow(Math.max(0, (x * hx + y * hy + z * hz) / hl), 40) * 0.55, sm = 1 - seam * 0.55;
    const edge = Math.min(1, (1 - Math.sqrt(r2)) * N * 0.5), o = (py * N + px) * 4;
    D[o] = Math.min(255, cr * dif * sm + spec * 255); D[o + 1] = Math.min(255, cg * dif * sm + spec * 255); D[o + 2] = Math.min(255, cbl * dif * sm + spec * 255); D[o + 3] = 255 * edge;
  }
  g.putImageData(im, 0, 0);
  return (C[k] = cv_);
}
/* ---------- weather: one per match, fixed by the fixture so a replay of the week sees the same sky ---------- */
const WEATHER = {
  sun: { name: 'Sol', icon: '☀', note: '' },
  cloud: { name: 'Overskyet', icon: '☁', note: '' },
  rain: { name: 'Regn', icon: '🌧', note: 'Våd bane: bolden glider og løber længere.', wet: 1 },
  storm: { name: 'Skybrud', icon: '⛈', note: 'Vand på banen: bolden glider og skøjter hurtigt hen over græsset.', wet: 2 },
  snow: { name: 'Sne', icon: '❄', note: 'Sne på banen: bolden bremser op, og i dag spilles der med den orange bold.', snow: 1 },
  night: { name: 'Aften, under projektørerne', icon: '🌙', note: '' }
};
function weatherFor(fix) {
  let h = (S.season || 1) * 7919 + (S.week || 0) * 104729 + (fix ? fix.h * 31 + fix.a : 0);
  h = Math.abs(Math.sin(h) * 10000) % 1;
  const w = S.week || 0, winter = w >= 12 && w <= 24;
  if (fix && fix.cup && h < 0.45) return 'night'; // cup ties are midweek, under the lights
  const pick = winter ? [['cloud', 0.27], ['rain', 0.22], ['storm', 0.08], ['snow', 0.15], ['night', 0.18], ['sun', 0.1]]
    : [['sun', 0.36], ['cloud', 0.22], ['rain', 0.14], ['storm', 0.05], ['night', 0.23]];
  for (const [k, p] of pick) { if (h < p) return k; h -= p; }
  return 'cloud';
}
function weatherNow() { const k = (M && M.wx) || 'sun'; return Object.assign({ key: k }, WEATHER[k]); }
/* rain or snow drawn over the 2D view */
function drawWeather2D() {
  const w = weatherNow();
  if (w.key === 'night') { cx.fillStyle = 'rgba(8,16,44,.2)'; cx.fillRect(0, 0, CW, CH); }
  if (!w.wet && !w.snow) return;
  const t = performance.now() / 1000, n = w.wet === 2 ? 220 : w.wet ? 120 : 140;
  cx.save();
  if (w.wet) {
    cx.fillStyle = w.wet === 2 ? 'rgba(40,52,66,.18)' : 'rgba(40,52,66,.1)'; cx.fillRect(0, 0, CW, CH);
    cx.strokeStyle = 'rgba(220,230,240,.38)'; cx.lineWidth = 1.2; cx.beginPath();
    for (let i = 0; i < n; i++) { const sx = (i * 97.13) % 1, sp = 0.8 + ((i * 41.7) % 1) * 0.6, x = sx * (CW + 80) - 40 + ((t * 180 * sp) % (CH + 60)) * 0.18, y = ((t * 900 * sp + i * 53) % (CH + 60)) - 30; cx.moveTo(x, y); cx.lineTo(x - 4, y - 18); }
    cx.stroke();
  } else {
    cx.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < n; i++) { const sx = (i * 97.13) % 1, sp = 0.6 + ((i * 41.7) % 1) * 0.8, y = ((t * 55 * sp + i * 37) % (CH + 20)) - 10, x = sx * CW + Math.sin(t * 1.3 + i) * 12; cx.beginPath(); cx.arc(x, y, 1.2 + sp * 1.2, 0, 7); cx.fill(); }
  }
  cx.restore();
}
function hlRender2D() {
  if (!cx || !H) return;
  const cam = H.cam, mine = kit(true), opp = kit(false);
  const gp = drawWorld(cam, M.home ? mine : opp);
  const b = H.ball;
  // offside line hint while aiming in open play
  if (H.kind === 'open' && (H.ptr && H.ptr.down) && b.owner) { const ol = offsideLine(); cx.strokeStyle = 'rgba(255,210,63,.45)'; cx.setLineDash([6, 6]); cx.lineWidth = 1.5; line3(0, ol, 68, ol, cam); cx.setLineDash([]); }
  // aim preview
  const aim = H.ptr && H.ptr.down ? { x: H.ptr.x, y: H.ptr.y, live: true } : H.hover;
  let tgt = null;
  if (aim && !H.over) tgt = screenTarget(aim.x, aim.y);
  const list = H.all.map(e => {
    const isC = e === b.owner;
    const isTgt = tgt && tgt.mode === 'mate' && tgt.mate === e;
    return { e, kit: e.gk ? gkKit(false) : e.ownGk ? gkKit(true) : e.side === 'a' ? mine : opp, opts: { ring: isC ? '#ffd23f' : isTgt ? '#ffffff' : H.queued && H.kick && H.kick.to === e ? '#ff5a36' : null, label: e.side === 'a' && !e.gk && !e.ownGk ? e.p.ln : null, labelColor: e.off && aim && aim.live ? '#ffd23f' : '#fff' } };
  });
  sceneEnts(list, cam, gp, () => drawBall3(b, cam));
  for (const a of H.ents) {
    if (a.side !== 'a' || a === b.owner) continue;
    const em = edgeMark(a); if (!em) continue;
    const left = em[0] < CW / 2, sel = tgt && tgt.mate === a;
    cx.fillStyle = sel ? '#ffffff' : mine[0]; cx.strokeStyle = sel ? mine[0] : '#fff'; cx.lineWidth = 2;
    cx.beginPath(); cx.moveTo(em[0] + (left ? -14 : 14), em[1]); cx.lineTo(em[0] + (left ? 8 : -8), em[1] - 13); cx.lineTo(em[0] + (left ? 8 : -8), em[1] + 13); cx.closePath(); cx.fill(); cx.stroke();
    cx.font = `600 ${13 * UIS}px Barlow, sans-serif`; cx.textAlign = left ? 'left' : 'right'; cx.fillStyle = '#fff';
    cx.fillText(a.p.ln, em[0] + (left ? 12 : -12) * UIS, em[1] + 26 * UIS);
  }
  drawWeather2D();
  if (tgt && !H.ptr) drawAim(tgt);
  drawControls();
  // HUD
  const us = UIS;
  cx.textAlign = 'left'; cx.font = `800 ${20 * us}px "Barlow Condensed", sans-serif`; cx.fillStyle = '#fff';
  cx.fillText({ open: 'ÅBENT SPIL', fk: 'FRISPARK', corner: 'HJØRNESPARK', pen: 'STRAFFESPARK' }[H.kind], 14 * us, 26 * us);
  drawMomentClock(us, 14 * us + cx.measureText('ÅBENT SPIL').width + 10 * us, 9 * us, 24 * us);
  if (H.paused) { cx.textAlign = 'right'; cx.font = `700 ${15 * us}px Barlow, sans-serif`; cx.fillStyle = '#fff'; cx.fillText('PAUSE · DIT TRÆK', CW - 14 * us, 42 * us); }
  if (((H.ptr && H.ptr.down && !H.ptr.drib) || H.aim) && !H.over) { cx.textAlign = 'right'; cx.font = `700 ${15 * us}px Barlow, sans-serif`; cx.fillStyle = '#ffd23f'; cx.fillText('TIDEN STÅR STILLE', CW - 14 * us, 42 * us); }
  if (H.over && H.banner) {
    cx.font = '800 56px "Barlow Condensed", Barlow, sans-serif'; cx.textAlign = 'center';
    cx.lineWidth = 8; cx.strokeStyle = 'rgba(0,0,0,.6)'; cx.strokeText(H.banner, CW / 2, CH / 2 - 20); cx.fillStyle = H.res.kind === 'goal' ? '#ffd23f' : '#fff'; cx.fillText(H.banner, CW / 2, CH / 2 - 20);
  }
}
function drawAim(tgt) {
  if (tgt && tgt.mode === 'mate' && !H.aim && !H.windup) {
    // hovering a team-mate: the simple pass
    const k = kicker(); if (!k || k === tgt.mate) return;
    const T = { x: tgt.mate.x, y: tgt.mate.y }, lbl = `Tryk: aflever til ${tgt.mate.p.ln}`;
    mateRing(tgt.mate, '#ffd23f');
    if (G3.active) return g3Arrow(k, T, '#ffd23f', lbl);
    const a = proj(k.x, k.y, 0.1), L = proj(T.x, T.y, 0); if (!a || !L) return;
    cx.strokeStyle = '#ffd23f'; cx.lineWidth = 3; cx.setLineDash([7, 6]); cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(L[0], L[1]); cx.stroke(); cx.setLineDash([]); return hudLabel(lbl);
  }
  const c = H.ball.owner; if (!c || c.side !== 'a' || H.wait || H.aim || !tgt || tgt.mode !== 'ground') return;
  if (H.windup) return;
  if (G3.active) return g3Arrow(c, tgt, '#ffd23f', 'Tryk for at spille i rummet');
  const a = proj(c.x, c.y, 0.1), L = proj(tgt.x, tgt.y, 0); if (!a || !L) return;
  cx.strokeStyle = '#ffd23f'; cx.lineWidth = 3; cx.setLineDash([7, 6]); cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(L[0], L[1]); cx.stroke(); cx.setLineDash([]);
}
function hudLabel(t) { if (!t) return; const u = UIS; cx.textAlign = 'center'; cx.font = `700 ${16 * u}px Barlow, sans-serif`; const w = cx.measureText(t).width + 18; cx.fillStyle = 'rgba(6,18,12,.8)'; cx.fillRect(CW / 2 - w / 2, CH - 8 - 26 * u, w, 26 * u); cx.fillStyle = '#fff'; cx.fillText(t, CW / 2, CH - 8 - 8 * u); }


/* ---------- goal reels: every goal is kept as a recording and can be replayed ----------
   A reel is { all, rec, FS, arrive, opp, kind }: the men, frames at 30 a second in the highlight recording format,
   the strike frame, the frame the ball reaches the net, and whose kit the attackers wear (opp: they are the other side).
   Goals from your own key moments are cut from that moment's recording. Every other goal (theirs, and ours when the
   assistant plays the moment) is played out by the match AI in a hidden simulation: the assister builds it, the
   scorer finishes it. Penalties, and the rare simulation that goes wrong, get a short scripted scene instead.
   The reels play straight after a goal we concede, and all together in the full-time highlights. */
const oppRepPref = () => Store.getJSON('tl.oppRep') !== false;
function oppRepOK() { return !!(M && M.phase === 'run' && !U().auto && oppRepPref() && cv && cv.isConnected && typeof THREE !== 'undefined' && g3Use()); }
const reelsOK = () => typeof THREE !== 'undefined' && typeof g3Use === 'function' && g3Use();
const recRow = (e, t) => [e.x, e.y, e.vx, e.vy, e.phase, e.dive ? e.dive.k * e.dive.side : 0, e.dive && e.dive.high ? 1 : 0, e.act ? ACTS.indexOf(e.act.n) : -1, e.act ? t - e.act.t : 0];
const POSR = { FW: 0, MF: 1, DF: 2, GK: 3 };
/* the frame the ball was struck: the last sudden jump in its speed before it went in */
function strikeFrame(rec, gf) {
  const sp = k => k > 0 && rec[k] ? Math.hypot(rec[k].b[0] - rec[k - 1].b[0], rec[k].b[1] - rec[k - 1].b[1]) * 30 : 0;
  for (let k = Math.min(gf, rec.length - 1); k > 2; k--) if (sp(k) > 11 && sp(k - 1) < sp(k) * 0.6) return k - 1;
  return Math.max(0, gf - 20);
}
function keepReel(R, s, scorer, ast) {
  if (!M || !R) return;
  R.s = s; R.min = Math.min(M.et ? 120 : 90, M.min); R.scorer = scorer; R.ast = ast; R.txt = scoreText();
  (M.reels || (M.reels = [])).push(R);
}
/* the AI version: side s scores, scorer finishes, ast (if any) supplies the ball */
function simReel(s, scorer, ast) {
  const o = s === 'u' ? 'o' : 'u', keep = H, dir = rnd() < 0.5 ? -1 : 1;
  const all = [], add = (id, side, x, y, gk) => { if (id == null || !P(id)) return null; const e = mkEnt(id, side, x, y, gk); all.push(e); return e; };
  const fed = ast != null && ast !== scorer && !!P(ast);
  const sh = add(scorer, 'a', 34 + dir * rf(3, 11), rf(25, 31));
  const as = fed ? add(ast, 'a', 34 - dir * rf(6, 20), rf(29, 36)) : null;
  M.on[s].filter(x => x.pos !== 'GK' && x.id !== scorer && x.id !== ast).sort((a, b) => POSR[a.pos] - POSR[b.pos]).slice(0, 2)
    .forEach((x, i) => add(x.id, 'a', i ? 34 + dir * rf(19, 26) : 34 - dir * rf(1, 7), i ? rf(28, 34) : rf(23, 27)));
  M.on[o].filter(x => x.pos !== 'GK').sort((a, b) => POSR[b.pos] - POSR[a.pos]).slice(0, 4).forEach((x, i) => add(x.id, 'd', 34 + (i - 1.5) * rf(8, 10), rf(19, 23)));
  const gk = add(gkOf(o), 'd', 34, 1.2, true);
  if (!sh || !gk) return null;
  const c0 = as || sh;
  H = { kind: 'open', opp: s === 'o', aiAtt: true, sim: true, t: 0, ents: all, all, bg: [], ptr: null, hover: null, queued: null, kick: null,
    ball: { x: c0.x, y: c0.y - 0.6, z: 0, vx: 0, vy: 0, vz: 0, owner: c0 }, over: false, wait: false, cam: { x: 34, y: 30, h: 8 }, sc: 1, markT: 0 };
  c0.gotT = -0.6; aiSetLanes();
  const dt = 1 / 30, rec = [], b = H.ball;
  let shot = null, FS = -1, arrive = -1, ok = false;
  try {
    for (let k = 0; k < 30 * 15; k++) {
      H.t += dt;
      if (!shot) {
        aiTargets(dt);
        const c = b.owner;
        if (c && H.t >= (c.nt2 ?? 0)) {
          c.nt2 = H.t + reactOf(c) + 0.05;
          let pl;
          if (c === sh) {
            pl = aiCarrierPlan(c, { mustShoot: H.t > 8.5 || (c.y < 12 && Math.abs(c.x - 34) < 13), noShoot: Math.hypot(c.x - 34, c.y) > (H.t > 6.5 ? 26 : 21), patience: 0.6 });
            // a move that has stalled: he takes it on, straight at goal
            if (pl.kind === 'dribble' && H.t > 7) pl = { kind: 'dribble', x: 34 + (c.x - 34) * 0.55, y: Math.max(6, c.y - 6) };
          } else {
            pl = aiCarrierPlan(c, { only: sh, noShoot: true, passBy: (c.gotT || 0) + 1.8 });
            // the pass has to go in the end: to his feet or his run, over the top if a man is in the way
            if (pl.kind !== 'pass' && H.t - (c.gotT || 0) > 2.6) { const T = { x: clamp(sh.x + sh.vx * 0.7, 3, 65), y: Math.max(4, sh.y + sh.vy * 0.7) }; pl = { kind: 'pass', to: sh, T, lofted: d2(c, T) > 16 }; }
          }
          if (pl.kind === 'shoot') {
            // the finish: low or high into the far side, past a keeper who goes the right way but can't get there
            const far = c.x > 34 ? -1 : 1, side = rnd() < 0.72 ? far : -far, tx = 34 + side * rf(1.3, 3.2), tz = rnd() < 0.6 ? rf(0.15, 0.7) : rf(0.9, 2.1);
            const dist = Math.hypot(tx - b.x, b.y);
            shot = { t0: H.t, x0: b.x, y0: b.y, tx, tz, T: dist / rf(20, 26), dist };
            c.act = { n: dist < 7 && rnd() < 0.3 ? 'Header' : footAct('Kick', kickFoot(c, { x: tx, y: 0 })), t: H.t - 0.15 }; b.owner = null; H.kick = null; FS = rec.length;
            gk.dive = { t0: H.t + clamp(shot.T * 0.35, 0.1, 0.28), k: 0, side: Math.sign(tx - gk.x) || 1, high: tz > 1.2 };
          } else if (pl.kind === 'pass') aiPass(c, pl, 0.01);
          else c.plan = pl;
        }
        if (!shot) {
          for (const e of all) moveEnt(e, dt);
          const ev = aiBallStep(dt, false);
          if (ev && ev.out) throw new Error('out');
          // a ball nobody has reached: the nearest of theirs collects it
          if (!b.owner && Math.hypot(b.vx, b.vy) < 1.2 && b.z < 0.3) { const n = all.filter(e => e.side === 'a').sort((p, q) => d2(p, b) - d2(q, b))[0]; if (n && d2(n, b) < 1.2) { b.owner = n; n.gotT = H.t; H.kick = null; } }
        }
      } else {
        const u = Math.min(1, (H.t - shot.t0) / shot.T);
        if (arrive < 0) {
          b.x = shot.x0 + (shot.tx - shot.x0) * u; b.y = shot.y0 * (1 - u); b.z = 0.1 + (shot.tz - 0.1) * u + Math.sin(u * Math.PI) * (shot.dist > 16 ? 0.7 : 0.25);
          if (u >= 1) arrive = rec.length;
        } else { const v = Math.min(1, (rec.length - arrive) / 8); b.y = -1.6 * v * (2 - v); b.x += (shot.tx - 34) * 0.004; b.z = Math.max(0.12, b.z - dt * 1.5); }
        aiTargets(dt);
        for (const e of all) if (e !== gk) moveEnt(e, dt);
        const g = gk.dive;
        if (H.t >= g.t0) { g.k = clamp((H.t - g.t0) / 0.32, 0, 1); const tx = 34 + (shot.tx - 34) * 0.5; gk.vx = (tx - gk.x) * 5; gk.x += gk.vx * dt; gk.vy = 0; }
        if (arrive >= 0 && rec.length - arrive > 26) { ok = true; break; }
      }
      for (const e of all) e.phase += Math.hypot(e.vx, e.vy) * dt * 1.7;
      rec.push({ b: [b.x, b.y, b.z], e: all.map(e => recRow(e, H.t)) });
    }
  } catch (er) { ok = false; }
  H = keep;
  if (!ok || FS < 0 || !shot || shot.dist > 30) return null;
  // start the reel a few seconds before the strike, not at the very start of the move
  const a = Math.max(0, FS - 150);
  return { all, rec: rec.slice(a), FS: FS - a, arrive: arrive - a, opp: s === 'o', kind: 'open' };
}
/* the scripted version (penalties, and the fallback) */
function scriptReel(s, scorer, ast, pen) {
  const o = s === 'u' ? 'o' : 'u';
  const dir = rnd() < 0.5 ? -1 : 1, ss = t => t * t * (3 - 2 * t), L = (a, b, t) => a + (b - a) * t;
  const all = [], add = (id, side, x, y, gk) => { if (id == null || !P(id)) return null; const e = mkEnt(id, side, x, y, gk); all.push(e); return e; };
  // where everyone goes: [start x, start y, end x, end y]
  const shotPt = pen ? { x: 34, y: 11 } : { x: 34 + dir * rf(1.5, 8), y: rf(10, 16) };
  const sh = add(scorer, 'a', pen ? 34 : 34 + dir * rf(3, 9), pen ? 13.5 : rf(24, 29));
  const fed = !pen && ast != null && ast !== scorer;
  const as = fed ? add(ast, 'a', 34 + dir * rf(17, 23), rf(17, 24)) : null;
  const gk = add(gkOf(o), 'd', 34, 1.2, true);
  const runs = new Map();
  runs.set(sh, [sh.x, sh.y, shotPt.x, shotPt.y]);
  if (as) runs.set(as, [as.x, as.y, as.x - dir * rf(1, 3), as.y - rf(3, 6)]);
  if (gk) runs.set(gk, [34, 1.2, 34 + (shotPt.x - 34) * 0.12, 1.4]);
  if (!pen) {
    M.on[s].filter(x => x.pos !== 'GK' && x.id !== scorer && x.id !== ast).slice(0, 2).forEach((x, i) => { const e = add(x.id, 'a', 34 - dir * (6 + i * 9), rf(26, 32)); if (e) runs.set(e, [e.x, e.y, e.x + rf(-2, 2), rf(12, 18)]); });
    M.on[o].filter(x => x.pos !== 'GK').sort((a, b) => POSR[b.pos] - POSR[a.pos]).slice(0, 4).forEach((x, i) => {
      const e = add(x.id, 'd', 34 + (i - 1.5) * 8 + rf(-2, 2), rf(18, 23)); if (!e) return;
      const chase = i === (dir > 0 ? 3 : 0) || i === (dir > 0 ? 2 : 1);
      runs.set(e, [e.x, e.y, chase ? shotPt.x - dir * rf(1, 2.5) : e.x * 0.7 + 34 * 0.3, chase ? shotPt.y + rf(1, 2.5) : rf(7, 11)]);
    });
  } else M.on[o].filter(x => x.pos !== 'GK').slice(0, 3).forEach((x, i) => { const e = add(x.id, 'd', 22 + i * 12, 19); if (e) runs.set(e, [e.x, 19, e.x, 17]); });
  if (!sh || !gk) return null;
  // the frames, 30 a second
  const F = 112, FP = 30, FR = 47, FS = pen ? 34 : 64, arrive = FS + (pen ? 12 : 15);
  const tz = rf(0.25, pen ? 1.6 : 2.0), tx = 34 + (rnd() < 0.5 ? -1 : 1) * rf(1.6, 3.3), side = Math.sign(tx - 34), high = tz > 1.2;
  const rec = [], prev = new Map(), ph = new Map(all.map(e => [e, e.phase]));
  const posAt = (e, k) => {
    const r = runs.get(e); if (!r) return [e.x, e.y];
    const end = e === sh ? FS : e === gk ? FS : F - 20, t = ss(clamp(k / end, 0, 1));
    let x = L(r[0], r[2], t), y = L(r[1], r[3], t);
    if (e === sh && k > FS) { const u = Math.min(1, (k - FS) / 30); x += dir * u * 2.5; y -= u * 1.5; }
    if (e === gk && k > FS + 3) { const u = ss(clamp((k - FS - 3) / 10, 0, 1)); x = L(x, 34 + side * 1.6, u); }
    return [x, y];
  };
  for (let k = 0; k <= F; k++) {
    let b;
    if (fed && k < FP) { const [x, y] = posAt(as, k); b = [x - dir * 0.2, y - 0.55, 0]; }
    else if (fed && k < FR) { const [x0, y0] = posAt(as, FP), [x1, y1] = posAt(sh, FR), u = (k - FP) / (FR - FP); b = [L(x0, x1, u), L(y0 - 0.55, y1 - 0.55, u), 0]; }
    else if (k <= FS) { const [x, y] = posAt(sh, k); b = pen && k < FS - 8 ? [34, 11, 0] : [x, y - 0.55, 0]; }
    else if (k <= arrive) { const u = (k - FS) / (arrive - FS), [x, y] = posAt(sh, FS); b = [L(x, tx, u), L(y - 0.55, 0, u), L(0.1, tz, u) + Math.sin(u * Math.PI) * (tz > 1 ? 0.4 : 0.1)]; }
    else { const u = Math.min(1, (k - arrive) / 8); b = [tx + side * u * 0.3, -1.6 * ss(u), Math.max(0.12, tz * (1 - u))]; }
    const row = all.map(e => {
      const [x, y] = posAt(e, k), p = prev.get(e) || [x, y], vx = (x - p[0]) * 30, vy = (y - p[1]) * 30;
      prev.set(e, [x, y]); ph.set(e, ph.get(e) + Math.hypot(vx, vy) / 30 * 1.7);
      const dv = e === gk && k > FS + 3 ? ss(clamp((k - FS - 3) / 9, 0, 1)) * side : 0;
      const act = e === sh && k >= FS - 6 ? [0, (k - FS + 6) / 30] : e === as && k >= FP - 6 && k < FP + 24 ? [1, (k - FP + 6) / 30] : [-1, 0];
      return [x, y, vx, vy, ph.get(e), dv, high ? 1 : 0, act[0], act[1]];
    });
    rec.push({ b, e: row });
  }
  return { all, rec, FS, arrive, opp: s === 'o', kind: pen ? 'pen' : 'open' };
}
function makeReel(s, scorer, ast, pen) {
  if (!M || !reelsOK()) return null;
  let R = null;
  if (!pen) { try { R = simReel(s, scorer, ast); } catch (er) { R = null; } }
  return R || scriptReel(s, scorer, ast, pen);
}
/* play a reel: from its frames, slowing down from the strike until the ball is in the net. Ends by itself, or on
   Skip / Escape; then calls done. */
function playReel(R, done, html) {
  clearTimeout(MT);
  H = { kind: R.kind, opp: R.opp, t: 0, ents: R.all, all: R.all, bg: [], ball: { x: 34, y: 11, z: 0, vx: 0, vy: 0, vz: 0, owner: null }, ptr: null, hover: null, queued: null, kick: null,
    over: true, wait: false, shooter: { x: R.rec[Math.max(0, R.FS)].b[0] }, rec: R.rec, replay: { i: 0, end: Infinity, arrive: R.arrive }, cam: { x: 34, y: 30, h: 8 }, reelDone: done };
  MO = { type: 'rep' }; SFX.crowdStart(); SFX.crowdTo(0.3);
  { const pw = document.getElementById('pw'); if (pw) pw.classList.remove('live'); }
  const w = cv.parentElement;
  let el = document.getElementById('hlcel'); if (!el) { el = document.createElement('div'); el.id = 'hlcel'; w.appendChild(el); }
  el.className = R.s === 'o' ? 'opp' : 'rp2';
  el.innerHTML = html;
  renderMUI();
  let hold = 0, last = performance.now();
  const n = R.rec.length, FS = R.FS, arrive = R.arrive;
  const step = now => {
    if (!H || H.reelDone !== done) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const i0 = H.replay.i;
    hlRender();
    if (!H || H.reelDone !== done) return;
    if (i0 > FS - 4 && i0 < arrive + 6) H.replay.i = i0 + (H.replay.i - i0) * 0.45;
    if (i0 < FS && H.replay.i >= FS) SFX.kick(0.9);
    if (i0 < arrive && H.replay.i >= arrive) { SFX.net(); SFX.roar(R.s === 'u'); }
    if (H.replay.i >= n - 1) { H.replay.i = n - 1; hold += dt; if (hold > 1.2) return reelEnd(); }
    HRAF = requestAnimationFrame(step);
  };
  cancelAnimationFrame(HRAF); HRAF = requestAnimationFrame(step);
}
function reelEnd() {
  if (!H || !H.reelDone) return;
  const done = H.reelDone;
  cancelAnimationFrame(HRAF);
  H = null; MO = null;
  g3EndCel(); SFX.crowdStop();
  done();
}
/* a goal against us, straight after it goes in */
function oppReplay(R) {
  if (!R) return false;
  M.phase = 'oprep';
  playReel(R, () => {
    if (M && M.phase === 'oprep') M.phase = 'run';
    renderMUI(); drawMoment();
    setTimeout(() => { if (M && M.phase === 'run') loop(); }, 400);
  }, `<div class="celban opp"><b>${esc(oppClub().short)} scorer</b><i>${esc(pname(P(R.scorer)))} ${R.min}′ · ${esc(R.txt)}</i></div>
    <div class="celbtn"><button class="btn go" data-act="oprepskip">Spring genudsendelsen over</button></div>`);
  return true;
}
function oppRepEnd() { reelEnd(); }
/* the full-time highlights: every goal of the match in order */
function playHighlights(k = 0) {
  const list = (M && M.reels) || [];
  if (!M || k >= list.length || !cv || !cv.isConnected) { if (M) { drawMoment(); renderPanel(); } return; }
  const e = document.getElementById('mpanel'); if (e) e.hidden = true;
  const R = list[k], us = R.s === 'u', club = us ? myClub() : oppClub(), as = R.ast != null && R.ast !== R.scorer && P(R.ast) ? ` · assist: ${esc(pname(P(R.ast)))}` : '';
  playReel(R, () => playHighlights(k + 1), `<div class="celban hl ${us ? '' : 'opp'}"><b>${R.min}′ ${esc(pname(P(R.scorer)))}</b><i>${esc(club.short)}${as} · ${esc(R.txt)}</i></div>
    <div class="celbtn"><span class="hlcount">Mål ${k + 1} af ${list.length}</span><button class="btn" data-act="hlskipall">Spring alle over</button><button class="btn go" data-act="oprepskip">${k + 1 < list.length ? 'Næste mål' : 'Færdig'}</button></div>`);
}
function stopHighlights() { if (H && H.reelDone) { H.reelDone = () => { drawMoment(); renderPanel(); }; reelEnd(); } }

/* ---------- challenges: every key moment comes with a target, graded when it ends ---------- */
function pickChallenge(kind, by) {
  if (kind === 'pen') return { k: 'score', t: 'Scor på straffesparket' };
  if (kind === 'corner') return rnd() < 0.6 ? { k: 'header', t: 'Scor på hovedstød' } : { k: 'score', t: 'Scor på hjørnesparket' };
  if (kind === 'fk') return { k: 'direct', t: 'Scor direkte på frisparket' };
  const opts = [{ k: 'passes', t: 'Scor efter mindst to afleveringer', w: 3 }, { k: 'first', t: 'Scor på en direkte afslutning', w: 2 }, { k: 'score', t: 'Scor', w: 1 }];
  if (by > 26) opts.push({ k: 'outside', t: 'Scor uden for feltet', w: 2 });
  return wpick(opts, o => o.w);
}
function challengeMet() {
  const g = H.goalCh, i = H.shotInfo || {};
  if (!g) return false;
  return { score: true, header: !!i.header, direct: !!i.taker && !i.passes, passes: i.passes >= 2, first: !!i.first, outside: i.dist > 16.5 }[g.k];
}
function gradeMoment(kind) {
  if (!H.goalCh || H.grade) return;
  const onT = kind === 'saved' || (H.shotInfo && kind === 'claimed');
  H.grade = kind === 'goal' ? (challengeMet() ? 'perfect' : 'good') : onT ? 'close' : 'missed';
  if (H.grade === 'perfect' && H.shooter) {
    rate(H.shooter.id, 0.4);
    const ks = ['sho', 'pas', 'dri', 'pac'], k = H.shotInfo && H.shotInfo.header ? 'phy' : pick(ks);
    if (!M.challengeCard && typeof giveCard === 'function') { M.challengeCard=true; giveCard('attr', k, 1, 'Udfordring i nøglesituation'); H.cardWon = k; }
  }
}
const GRADE_N = { perfect: ['PERFEKT', '#ffd23f'], good: ['GODT', '#46e07a'], close: ['TÆT PÅ', '#ffffff'], missed: ['FORBI', '#ff8a73'] };
