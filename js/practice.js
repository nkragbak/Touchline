'use strict';
// Each drill uses the normal highlight controls and a disposable match.
const DRILLS = {
  pen: { title: 'Straffespark', hint: 'Træk baglæns fra bolden, slip og tryk på den store bold.' },
  one: { title: 'Alene med målmanden', hint: 'Tryk på græsset for at drible. Træk tilbage for at skyde.', x: 34, y: 17, a: 0, d: 0 },
  three: { title: 'Tre mod to', hint: 'Tryk på en medspiller for at aflevere. Find en fri vej til mål.', x: 34, y: 26, a: 2, d: 2 },
  fk: { title: 'Frispark', hint: 'Sigt over muren. Ram under midten af bolden for at løfte den.' },
  air: { title: 'Indlæg og hovedstød', hint: 'Løft bolden ind foran mål. Træk fra modtageren, mens bolden er i luften.', x: 13, y: 16, a: 3, d: 2 }
};
const drillBest = key => Number(Store.get('tl.practice.' + key)) || 0;
function practiceMenu() {
  if (M) return;
  modal(`<h2>Træningsbanen</h2>
    <p>Øv dig med dit hold uden at bruge energi eller gå en uge frem. Hvor mange mål kan du score i træk?</p>
    <div class="drills">${Object.entries(DRILLS).map(([key, d]) => `<button class="btn" data-act="drill" data-v="${key}">${d.title}<small>Rekord · ${drillBest(key)}</small></button>`).join('')}</div>
    <p class="muted small">Rekorder gemmes i denne browser. I den sidste øvelse tæller kun mål på hovedstød.</p>`);
}
function practiceStart(key) {
  if (M || !DRILLS[key]) return;
  const u = U(), own = bestXI(clubPlayers(u.club), u.tac.formation);
  const opp = S.clubs.find(c => c.id !== u.club && c.div === myClub().div);
  if (!opp) return toast('Der mangler et modstanderhold.');
  const other = opponentLineup({ ...opp });
  if (own.xi.filter(id => id != null).length < 4 || other.lineup.filter(x => x.pos !== 'GK').length < 3 || !other.lineup.some(x => x.pos === 'GK')) {
    return toast('Der er for få spillere klar til træning.');
  }
  closeModal();
  initMatch({ h: u.club, a: opp.id }, { ...u, ...own }, other);
  M.practice = { key, streak: 0, best: drillBest(key) };
  M.wx = 'sun'; M.plan = { k: 'none' };
  const drill = DRILLS[key];
  document.getElementById('matchroot').innerHTML = `<section class="match practice" aria-label="Træningsbane">
    <div class="practiceBar"><button class="btn sm" data-act="drills">‹ Øvelser</button>
    <strong>${drill.title}</strong><span id="drillScore"></span>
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
  hlRender();
}
function practiceScore() {
  const d = M.practice, goal = H.res.kind === 'goal';
  d.wrongFinish = goal && d.key === 'air' && !H.shotInfo?.header;
  d.streak = goal && !d.wrongFinish ? d.streak + 1 : 0;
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
  panel.innerHTML = `<div class="panel"><h2>${esc(title)}</h2>
    <p>${d.record ? 'Ny rekord! ' : ''}${d.streak} i træk · Rekord ${d.best}</p>
    ${d.unsaved ? '<p>Rekorden kunne ikke gemmes i browseren.</p>' : ''}
    <div class="row"><button class="btn go" data-act="retryDrill">Prøv igen</button>
    <button class="btn" data-act="drills">Øvelser</button><button class="btn" data-act="drillExit">Tilbage</button></div></div>`;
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
