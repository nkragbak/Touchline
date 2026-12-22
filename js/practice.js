'use strict';
// Each drill uses the normal highlight controls and a disposable match.
const DRILLS = {
  pen: { title: 'Straffespark', hint: 'Træk baglæns fra bolden, slip og tryk på den store bold.' },
  dribble: { title: 'Dribl og skyd', hint: 'Træk baglæns fra spilleren, og hold, til pilen bliver grøn.', x: 34, y: 25, a: 0, d: 0 },
  one: { title: 'Alene med målmanden', hint: 'Træk tilbage for at skyde. Træk ud over fuld kraft, så løber han med bolden; skub ind igen for at stoppe og sigte.', x: 34, y: 17, a: 0, d: 0 },
  three: { title: 'Tre mod to', hint: 'Tryk på græsset, og træk en medspiller hen til den gule ring.', x: 34, y: 26, a: 2, d: 2 },
  thru: { title: 'Stikning', hint: 'Træk fra din medspiller skråt ind bag forsvaret for at tegne hans løb. Tryk så på græsset langt fremme på løbet, bag forsvaret, for at stikke bolden ind.', x: 36, y: 35, a: 1, d: 3 },
  fk: { title: 'Frispark', hint: 'Sigt over muren. Ram under midten af bolden for at løfte den.' },
  air: { title: 'Indlæg og hovedstød', hint: 'Løft bolden ind foran mål. Træk fra modtageren, mens bolden er i luften.', x: 13, y: 16, a: 3, d: 2 }
};
const drillOf = key => key === 'play' ? { ...PLAY_DRILL, title: playNow().name } : DRILLS[key];
const drillBest = key => Number(Store.get('tl.practice.' + key)) || 0;
function practiceMenu() {
  if (M) return;
  modal(`<h2>Træningsbanen</h2>
    <p>Øv dig med dit hold uden at bruge energi eller gå en uge frem. Hvor mange mål kan du score i træk?</p>
    <button class="btn go playEntry" data-act="playBoard"><b>Dit træk</b><small>Prototype · Tegn dit eget angreb, og spil det i 3D</small></button>
    <div class="drills">${Object.entries(DRILLS).map(([key, d]) => `<button class="btn" data-act="drill" data-v="${key}">${d.title}<small>Rekord · ${drillBest(key)}</small></button>`).join('')}</div>
    <p class="muted small">Rekorder gemmes på denne enhed. I den sidste øvelse tæller kun mål på hovedstød.</p>`);
}
function practiceStart(key, guided = false) {
  if (M || !drillOf(key)) return;
  if (!g3Init()) return toast('Øvelser kræver en enhed med WebGL til 3D.');
  const u = U(), own = bestXI(clubPlayers(u.club), u.tac.formation);
  const opp = S.clubs.find(c => c.id !== u.club && c.div === myClub().div);
  if (!opp) return toast('Der mangler et modstanderhold.');
  const other = opponentLineup({ ...opp });
  if (own.xi.filter(id => id != null).length < 4 || other.lineup.filter(x => x.pos !== 'GK').length < 3 || !other.lineup.some(x => x.pos === 'GK')) {
    return toast('Der er for få spillere klar til træning.');
  }
  closeModal();
  initMatch({ h: u.club, a: opp.id }, { ...u, ...own }, other);
  M.practice = { guided, key, streak: 0, best: drillBest(key) };
  M.wx = 'sun'; M.plan = { k: 'none' };
  const drill = drillOf(key);
  document.getElementById('matchroot').innerHTML = `<section class="match practice" aria-label="Træningsbane">
    <div class="practiceBar">${key === 'play' ? '<button class="btn sm" data-act="playBoard">‹ Tavlen</button>' : '<button class="btn sm" data-act="drills">‹ Øvelser</button>'}
    <strong>${guided ? (key === 'thru' ? '4 af 4 · Stikning' : key === 'dribble' ? '3 af 4 · Dribl og skyd' : '2 af 4 · Straffespark') : drill.title}</strong><span id="drillScore"></span>
    <button class="btn sm" data-act="drillExit">Tilbage</button></div>
    <div class="practiceTip">${drill.hint}</div>
    <div id="pw" class="practicePitch"><div class="cvwrap"><canvas id="mcv" aria-label="Træningsbane"></canvas></div></div>
    <div class="mpanel" id="drillResult" hidden></div></section>`;
  document.body.classList.add('inmatch');
  setupCanvas();
  practiceTry();
}
function practiceTry() {
  if (!M?.practice) return;
  const { key, streak, best } = M.practice, drill = drillOf(key);
  document.getElementById('drillResult').hidden = true;
  if (key === 'play') document.querySelector('.practiceTip').textContent = drill.hint;
  document.getElementById('drillScore').textContent = key === 'play' ? `${playNow().goals} mål i ${playNow().tries} forsøg` : `${streak} i træk · Rekord ${best}`;
  M.log.length = 0; M.st.sl.length = 0;
  const scene = drill.x ? { ...drill, k: key, id: M.on.u.find(x => x.pos === 'FW')?.id } : null;
  if (key === 'play') { const ids = playMen().map(p => p.id); scene.id = ids[0]; scene.ids = ids.slice(1); }
  startHL(R('u'), R('o'), scene ? 'open' : key, scene);
  if (key === 'dribble') { H.startY=H.ball.owner.y; dribbleTip(); }
  else if (M.practice.guided) guideShotTip();
  hlRender();
}
function practiceScore() {
  const d = M.practice, goal = H.res.kind === 'goal';
  if (d.key === 'play') { d.streak = playScore() ? d.streak + 1 : 0; return; }
  d.wrongFinish = goal && d.key === 'air' && !H.shotInfo?.header;
  if (d.key === 'dribble' && (!H.ranWithBall || !H.shotInfo?.taker)) {
    d.wrongFinish = goal;
    H.res.tip = H.ranWithBall ? 'Slip for at stoppe, og skyd, før du når målstregen.' : 'Hold den grønne pil fremme, til du har løbet mindst tre meter mod mål.';
  }
  const ok = d.key === 'thru' ? H.res.kind === 'thru' : goal && !d.wrongFinish;
  d.streak = ok ? d.streak + 1 : 0;
  d.record = d.streak > d.best;
  if (d.record) {
    d.best = d.streak;
    d.unsaved = !Store.set('tl.practice.' + d.key, String(d.best));
  }
}
function practiceResult() {
  SFX.crowdStop();
  const d = M.practice, panel = document.getElementById('drillResult');
  const title = d.wrongFinish ? (d.key === 'dribble' ? 'Mål! Prøv med dribling og skud' : 'Mål! Prøv med hovedet') : H.banner;
  const finish = d.guided ? (d.key === 'pen' ? '<button class="btn go" data-act="guideDribble">Næste · Dribl og skyd</button>' : d.key === 'dribble' ? '<button class="btn go" data-act="guideThru">Næste · Stikning</button>' : '<button class="btn go" data-act="guideFinish">Afslut guiden</button>') :
    d.key === 'play' ? '<button class="btn" data-act="playBoard">Ret trækket</button><button class="btn" data-act="drillExit">Tilbage</button>' : '<button class="btn" data-act="drills">Øvelser</button><button class="btn" data-act="drillExit">Tilbage</button>';
  panel.innerHTML = `<div class="panel"><h2>${esc(title)}</h2>
    ${H.res.tip ? `<p>${esc(H.res.tip)}</p>` : ''}
    <p>${d.key === 'play' ? `${playNow().goals} mål i ${playNow().tries} forsøg` : `${d.record ? 'Ny rekord! ' : ''}${d.streak} i træk · Rekord ${d.best}`}</p>
    ${d.unsaved ? '<p>Rekorden kunne ikke gemmes på enheden.</p>' : ''}
    <div class="row"><button class="btn go" data-act="retryDrill">Prøv igen</button>
    ${finish}</div></div>`;
  panel.hidden = false;
  panel.querySelector('button').focus();
}
function practiceExit(menu) {
  if (!M?.practice) return;
  cancelAnimationFrame(HRAF); SFX.crowdStop(); g3Hide();
  G3.touches.clear(); G3.gest = false; G3.pinch = G3.drag = null;
  setupCanvas.ro.disconnect();
  H = MO = M = cv = cx = null;
  document.getElementById('matchroot').replaceChildren();
  document.body.classList.remove('inmatch');
  renderView();
  if (menu) practiceMenu();
}

// The guide lives only for the current visit to Tactics and the practice shot.
let guideStep = 0;
function offerGuide() {
  modal(`<h2>Din første kamp</h2>
    <p>Vil du prøve at vælge hold, tage et straffespark, drible, skyde og stikke en medspiller fri for ${esc(myClub().name)}?</p>
    <p>Du kan øve dig, så mange gange du vil. Ugen går først videre, når du selv er klar.</p>
    <div class="row"><button class="btn go" data-act="guideStart">Vis mig hvordan</button>
    <button class="btn" data-act="close">Spring over</button></div>
    <p class="small muted">Du kan altid finde guiden under Sådan spiller du.</p>`);
}
function guideBar() {
  const chosen = guideStep === 2;
  return `<aside class="guideBar" aria-live="polite">
    <div><b>1 af 4 · ${chosen ? 'Holdet er klar' : 'Vælg dit hold'}</b>
    <div>${chosen ? 'Du kan stadig bytte to spillere ved at trække den ene over på den anden.' : 'Tryk på “Assistenten vælger” for at få hjælp til opstillingen, eller behold dit hold.'}</div></div>
    <button class="btn go" data-act="guideKick">${chosen ? 'Tag et straffespark' : 'Behold holdet og skyd'}</button>
    <button class="btn" data-act="guideStop">Afslut guiden</button></aside>`;
}
function guideFinish() {
  practiceExit(false);
  VIEW = 'home'; renderHub();
  const intake = !S.week && U().intake;
  const next = intake && intake.signed.length < intake.places
    ? 'Tryk på Mød talenterne under Klub. Du kan vælge, hvem du vil give en plads på holdet.'
    : document.querySelector('.top [data-act="continue"]').textContent === 'Kampdag'
      ? 'Tryk på Kampdag for at se modstanderen og gøre holdet klar.'
      : 'Tryk på Fortsæt, når du er klar til næste uge.';
  modal(`<h2>Nu er det din tur</h2><p>${next}</p><p>Når du får bolden i en kamp, holder spillet pause. Du kan tage dig god tid til at sigte eller trykke på en medspiller for at aflevere.</p>
    <button class="btn go" data-act="close">Til klubben</button>`);
}
function dribbleTip() {
  const c=H.ball.owner, p=H.ptr;
  if (H.over) return;
  if (p?.drib && c && H.startY-c.y>=3) H.ranWithBall=true;
  const text = H.windup || !c ? 'Følg bolden …'
    : H.aim ? 'Tryk midt på den store bold for at skyde fladt.'
    : p?.drib ? (H.ranWithBall ? 'Slip nu for at stoppe og gøre klar til skud.' : 'Hold den grønne pil mod mål, mens du løber tre meter.')
    : H.ranWithBall ? 'Træk baglæns igen. Sigt mod et hjørne, og slip før pilen bliver grøn.'
    : p?.mode==='sling' ? 'Træk længere ud end fuld kraft, og hold, til der står DRIBL.'
    : H.shortPull ? 'Lidt længere endnu! Træk ud over fuld kraft, og hold.' : DRILLS.dribble.hint;
  if (H.lastTip!==text) {
    document.querySelector('.practiceTip').textContent=text;
    H.lastTip=text;
  }
}
function guideShotTip() {
  if (M?.practice?.key === 'dribble') return dribbleTip();
  if (M?.practice?.key === 'thru') return guideThruTip();
  document.querySelector('.practiceTip').textContent = H.aim
    ? 'Tryk midt på den store bold for at skyde fladt. Tryk lidt længere nede for at løfte skuddet.'
    : 'Træk baglæns fra bolden, til pilen peger mod et hjørne af målet. Slip så.';
}

/* the guided through ball: draw the run, then play the ball into it */
function guideThruTip() {
  const tip = document.querySelector('.practiceTip'); if (!tip || !H) return;
  const mate = H.ents.find(e => e.side === 'a' && e !== H.ball.owner && !e.gk);
  tip.textContent = H.kick ? 'Se ham løbe på bolden …'
    : mate?.drawn && mate.runPath?.length ? `Godt. Tryk nu på græsset i ringen, mellem de to forsvarere og bag dem. Så spiller du bolden ind i ${mate.p.ln}s løb.`
    : `Gør som fingeren: sæt fingeren på ${mate ? mate.p.ln : 'din medspiller'} og træk skråt ind bag den yderste forsvarer mod målet. Så tegner du hans løb.`;
}
// the tip follows each finished touch in the through-ball drill
document.addEventListener('pointerup', () => setTimeout(() => { if (M?.practice?.key === 'thru' && M.practice.guided && H && !H.over) guideThruTip(); }, 0), true);
/* the through-ball drill shows the move: a finger draws the run, then taps the grass ahead of it (3D canvas) */
function thruHint() {
  if (M?.practice?.key !== 'thru' || !H || H.over || H.kick || H.ptr?.down || !G3.active) return;
  const mate = H.ents.find(e => e.side === 'a' && e !== H.ball.owner && !e.gk); if (!mate) return;
  const u = G3.us, now = performance.now() / 1000;
  const finger = (x, y, a, press) => {
    cx.save(); cx.globalAlpha = a; cx.textAlign = 'center'; cx.textBaseline = 'top';
    cx.font = `${38 * u}px sans-serif`; cx.shadowColor = 'rgba(0,0,0,.55)'; cx.shadowBlur = 8 * u;
    cx.fillText('👆', x + 4 * u, y - 4 * u + (press ? 0 : 7 * u)); cx.restore();
  };
  const ring = (x, y, k, a) => { cx.save(); cx.globalAlpha = a; cx.strokeStyle = '#ffd23f'; cx.lineWidth = 3 * u; cx.beginPath(); cx.arc(x, y, (10 + 16 * k) * u, 0, Math.PI * 2); cx.stroke(); cx.restore(); };
  if (!(mate.drawn && mate.runPath?.length)) {
    // press on the mate, drag his run in behind the line, let go
    const T = 2.6, t = (now % T) / T, a = proj(mate.x, mate.y, 0), R = H.thruRun || { x: mate.x, y: mate.y - 16 }, b = proj(R.x, R.y, 0); if (!a || !b) return;
    const k = clamp((t - 0.18) / 0.55, 0, 1), e = k * k * (3 - 2 * k), x = a[0] + (b[0] - a[0]) * e, y = a[1] + (b[1] - a[1]) * e;
    const fade = t > 0.85 ? 1 - (t - 0.85) / 0.15 : 1;
    if (t < 0.18) ring(a[0], a[1], t / 0.18, 1 - t / 0.18);
    if (k > 0) {
      cx.save(); cx.globalAlpha = 0.9 * fade; cx.setLineDash([10 * u, 8 * u]); cx.lineDashOffset = -now * 30 * u;
      cx.strokeStyle = '#ffd23f'; cx.lineWidth = 4 * u; cx.lineCap = 'round';
      cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(x, y); cx.stroke(); cx.restore();
    }
    finger(x, y, fade, t > 0.12 && t < 0.78);
    return;
  }
  // the run is drawn: tap the marked spot behind the line (or 13 m ahead on his run)
  let spot = H.thruX;
  if (!spot) {
    let px = mate.x, py = mate.y, left = 13;
    for (const q of mate.runPath) { const d = Math.hypot(q.x - px, q.y - py); if (d >= left) { spot = { x: px + (q.x - px) * left / d, y: py + (q.y - py) * left / d }; break; } left -= d; px = q.x; py = q.y; }
    spot ||= { x: px, y: py };
  }
  const p = proj(spot.x, spot.y, 0); if (!p) return;
  const t = (now % 1.4) / 1.4;
  ring(p[0], p[1], t, 1 - t);
  finger(p[0], p[1], 1, t < 0.3);
}
function guideThru() { practiceExit(false); practiceStart('thru', true); }
