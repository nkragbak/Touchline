'use strict';
// Each drill uses the normal highlight controls and a disposable match.
const DRILLS = {
  pen: { title: 'Straffespark', hint: 'Træk baglæns fra bolden, slip og tryk på den store bold.' },
  one: { title: 'Alene med målmanden', hint: 'Træk tilbage for at skyde. Træk ud over fuld kraft, så løber han med bolden; skub ind igen for at stoppe og sigte.', x: 34, y: 17, a: 0, d: 0 },
  three: { title: 'Tre mod to', hint: 'Tryk på græsset, og træk en medspiller hen til den gule ring.', x: 34, y: 26, a: 2, d: 2 },
  thru: { title: 'Stikning', hint: 'Træk fra din medspiller frem bag forsvaret for at tegne hans løb. Tryk så på græsset langt fremme på løbet, bag forsvaret, for at stikke bolden ind.', x: 36, y: 38, a: 1, d: 3 },
  fk: { title: 'Frispark', hint: 'Sigt over muren. Ram under midten af bolden for at løfte den.' },
  air: { title: 'Indlæg og hovedstød', hint: 'Løft bolden ind foran mål. Træk fra modtageren, mens bolden er i luften.', x: 13, y: 16, a: 3, d: 2 }
};
const drillBest = key => Number(Store.get('tl.practice.' + key)) || 0;
function practiceMenu() {
  if (M) return;
  modal(`<h2>Træningsbanen</h2>
    <p>Øv dig med dit hold uden at bruge energi eller gå en uge frem. Hvor mange mål kan du score i træk?</p>
    <div class="drills">${Object.entries(DRILLS).map(([key, d]) => `<button class="btn" data-act="drill" data-v="${key}">${d.title}<small>Rekord · ${drillBest(key)}</small></button>`).join('')}</div>
    <p class="muted small">Rekorder gemmes på denne enhed. I den sidste øvelse tæller kun mål på hovedstød.</p>`);
}
function practiceStart(key, guided = false) {
  if (M || !DRILLS[key]) return;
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
  const drill = DRILLS[key];
  document.getElementById('matchroot').innerHTML = `<section class="match practice" aria-label="Træningsbane">
    <div class="practiceBar"><button class="btn sm" data-act="drills">‹ Øvelser</button>
    <strong>${guided ? (key === 'thru' ? '3 af 3 · Stikning' : '2 af 3 · Dit skud') : drill.title}</strong><span id="drillScore"></span>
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
  const { key, streak, best } = M.practice, drill = DRILLS[key];
  document.getElementById('drillResult').hidden = true;
  document.getElementById('drillScore').textContent = `${streak} i træk · Rekord ${best}`;
  M.log.length = 0; M.st.sl.length = 0;
  const scene = drill.x ? { ...drill, k: key, id: M.on.u.find(x => x.pos === 'FW')?.id } : null;
  startHL(R('u'), R('o'), scene ? 'open' : key, scene);
  if (M.practice.guided) guideShotTip();
  hlRender();
}
function practiceScore() {
  const d = M.practice, goal = H.res.kind === 'goal';
  d.wrongFinish = goal && d.key === 'air' && !H.shotInfo?.header;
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
  const title = d.wrongFinish ? 'Mål! Prøv med hovedet' : H.banner;
  const finish = d.guided ? (d.key === 'pen' ? '<button class="btn go" data-act="guideThru">Næste: stik en medspiller fri</button>' : '<button class="btn go" data-act="guideFinish">Afslut guiden</button>') :
    '<button class="btn" data-act="drills">Øvelser</button><button class="btn" data-act="drillExit">Tilbage</button>';
  panel.innerHTML = `<div class="panel"><h2>${esc(title)}</h2>
    ${H.res.tip ? `<p>${esc(H.res.tip)}</p>` : ''}
    <p>${d.record ? 'Ny rekord! ' : ''}${d.streak} i træk · Rekord ${d.best}</p>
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
    <p>Vil du prøve at vælge hold og tage et straffespark for ${esc(myClub().name)}?</p>
    <p>Du kan øve dig, så mange gange du vil. Ugen går først videre, når du selv er klar.</p>
    <div class="row"><button class="btn go" data-act="guideStart">Vis mig hvordan</button>
    <button class="btn" data-act="close">Spring over</button></div>
    <p class="small muted">Du kan altid finde guiden under Sådan spiller du.</p>`);
}
function guideBar() {
  const chosen = guideStep === 2;
  return `<aside class="guideBar" aria-live="polite">
    <div><b>1 af 3 · ${chosen ? 'Holdet er klar' : 'Vælg dit hold'}</b>
    <div>${chosen ? 'Du kan stadig bytte to spillere ved at trække den ene over på den anden.' : 'Tryk på “Assistenten vælger” for at få hjælp til opstillingen, eller behold dit hold.'}</div></div>
    <button class="btn go" data-act="guideKick">${chosen ? 'Tag et straffespark' : 'Behold holdet og skyd'}</button>
    <button class="btn" data-act="guideStop">Afslut guide</button></aside>`;
}
function guideFinish() {
  practiceExit(false);
  VIEW = 'home'; renderHub();
  const intake = !S.week && U().intake;
  const next = intake && intake.signed.length < intake.places
    ? 'Tryk på Fortsæt for at møde de unge spillere. Du kan vælge, hvem du vil give en plads på holdet.'
    : document.querySelector('.top [data-act="continue"]').textContent === 'Kampdag'
      ? 'Tryk på Kampdag for at se modstanderen og gøre holdet klar.'
      : 'Tryk på Fortsæt, når du er klar til næste uge.';
  modal(`<h2>Nu er det din tur</h2><p>${next}</p><p>Når du får bolden i en kamp, holder spillet pause. Du kan tage dig god tid til at sigte eller trykke på en medspiller for at aflevere.</p>
    <button class="btn go" data-act="close">Til klubben</button>`);
}
function guideShotTip() {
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
    : mate?.drawn && mate.runPath?.length ? `Godt. Tryk nu på græsset langt fremme på ${mate.p.ln}s løb, bag forsvaret. Spiller du den for tæt på ham, når hans oppasser den.`
    : `Sæt fingeren på ${mate ? mate.p.ln : 'din medspiller'} ude til højre, og træk lige frem forbi forsvaret mod målet. Så tegner du hans løb.`;
}
// the tip follows each finished touch in the through-ball drill
document.addEventListener('pointerup', () => setTimeout(() => { if (M?.practice?.key === 'thru' && M.practice.guided && H && !H.over) guideThruTip(); }, 0), true);
function guideThru() { practiceExit(false); practiceStart('thru', true); }
