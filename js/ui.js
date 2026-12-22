'use strict';
/* ================= UI ================= */
const $ = s => document.querySelector(s);
const app = () => document.getElementById('app');
let VIEW = 'home', SEL = null, LDIV = null, PICK = null, MS = { out: null };
const TF = { pos: '', max: 0, age: 0, q: '', free: false, loan: false, n: 20 }; /* n: how many of the matches the list shows; 'Vis flere' adds TF_STEP */
// A device preference shared by all careers, including the start screen.
const themeRoot = document.documentElement;
try { if (localStorage.getItem('touchline.theme') === 'light') themeRoot.dataset.theme = 'light'; } catch {}
const exitButton = `<button class="quitx" data-act="quitgame" title="Luk spillet (Esc)" aria-label="Luk spillet">✕</button>`;
function themeSwitch() {
  return `<button class="themeSwitch" data-act="theme" aria-label="Lyst tema" aria-pressed="${themeRoot.dataset.theme === 'light'}" title="Skift mellem lyst og mørkt tema">
    <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
      <g class="sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></g>
      <path class="moon" d="M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z"/>
    </svg></button>`;
}
const TF_STEP = 20;
const VIEWS = [['home', 'Klub'], ['inbox', 'Beskeder'], ['squad', 'Trup'], ['tactics', 'Taktik'], ['training', 'Træning'], ['transfers', 'Transfers'], ['staff', 'Stab'], ['league', 'Liga'], ['club', 'Kontor'], ['rules', 'Sådan spiller du']];

/* a club or player name that opens its card */
const clink = (c, txt) => c?.country ? esc(txt ?? c.name) : c ? `<button class="clk" data-act="club" data-id="${c.id}">${txt ?? esc(c.name)}</button>` : esc(txt ?? '');
const plink = (p, txt) => p ? `<button class="clk" data-act="player" data-id="${p.id}">${txt ?? esc(pname(p))}</button>` : esc(txt ?? '');
function crest(c, sz = 34) {
  return `<svg class="crest" width="${sz}" height="${sz * 1.15}" viewBox="0 0 40 46" aria-hidden="true"><path d="M20 1 L38 7 V22 C38 34 29 41 20 45 C11 41 2 34 2 22 V7 Z" fill="${c.c1}" stroke="${c.c2}" stroke-width="2.5"/><path d="M20 3 V44 C29 40 36 33 36 22 V8 Z" fill="${c.c2}" opacity=".28"/><text x="20" y="27" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="12" fill="${c.c2}">${esc(c.short)}</text></svg>`;
}
const bar = (v, max = 20, cls = '') => `<span class="bar ${cls}"><i style="width:${clamp(v / max * 100, 0, 100)}%"></i></span>`;
const attrCls = v => (v >= 16 ? 'a4' : v >= 12 ? 'a3' : v >= 8 ? 'a2' : 'a1');
const ovrCls = v => (v >= 72 ? 'o4' : v >= 62 ? 'o3' : v >= 50 ? 'o2' : 'o1');
const formAvg = p => (p.form.length ? (p.form.reduce((a, b) => a + b, 0) / p.form.length).toFixed(1) : '–');
const stars = n => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);
function potStars(p) {
  const err = isMine(p) ? Math.round((20 - U().staff.assistant.r) / 5) : Math.round(fuzz(p).err * 1.5);
  const seed = ((p.id * 7919) % 97) / 97 - 0.5;
  const est = p.pot + seed * err * 4;
  return clamp(Math.round((est - 40) / 10), 1, 5);
}
function statusTags(p) {
  let t = '';
  if (p.inj) t += `<span class="tag inj" title="Skadet">Skadet ${p.inj} u.</span>`;
  if (p.ban) t += `<span class="tag ban" title="Karantæne">Karantæne</span>`;
  if (p.listed) t += `<span class="tag lst">Til salg</span>`;
  if (p.loan) t += `<span class="tag loan" title="${p.loan.from === S.u.club ? 'Vores spiller, udlejet til ' + esc(clubById(p.club).name) : 'Lejet fra ' + esc(clubById(p.loan.from).name)}">Leje</span>`;
  else if (isMine(p) && p.contract <= 1) t += `<span class="tag ctr" title="Kontrakten udløber">Udløb</span>`;
  return t;
}

/* ---------- start screen ---------- */
let pickClub = null, startNation = 'dk', NEWSLOT = null, IMP = null, START_DIFF = 'normal';
/* "3 hours ago" */
function ago(t) { if (!t) return 'for et stykke tid siden'; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'lige nu' : m < 60 ? `for ${m} min. siden` : m < 1440 ? `for ${Math.round(m / 60)} t. siden` : `for ${Math.round(m / 1440)} dag${m < 2880 ? '' : 'e'} siden`; }
const firstFree = () => { for (let n = 1; n <= SLOTS; n++) if (!slotMeta(n)) return n; return null; };
function slotsPanel() {
  const ms = Array.from({ length: SLOTS }, (_, i) => slotMeta(i + 1)), any = ms.some(Boolean), tgt = NEWSLOT ?? firstFree() ?? SLOT;
  const card = (m, n) => m ? `<div class="career-slot"><span class="crestw">${crest({ c1: m.c1, c2: m.c2, short: m.short, name: m.club }, 34)}</span><span class="sl"><b>${esc(m.club)}</b><small>${esc(m.mgr || '')} · sæson ${m.season}, ${m.week ? 'uge ' + m.week : 'opstart'} · ${m.div}. division${m.pos ? ', nr. ' + m.pos : ''}${m.trophies ? ` · ${m.trophies} trofæ${m.trophies > 1 ? 'er' : ''}` : ''}</small>${m.live ? `<small>${esc(m.live)}</small>` : ''}<small class="muted">Plads ${n} · gemt ${ago(m.at)}</small></span>
      <span class="sacts"><button class="btn go" data-act="loadslot" data-v="${n}">Fortsæt</button><button class="btn ghost moreSlot" data-act="slotmenu" data-v="${n}" aria-label="Administrér karriere ${n}">•••</button></span></div>`
    : `<div class="career-slot empty ${tgt === n ? 'tgt' : ''}"><span class="sl"><b>Tom plads ${n}</b><small class="muted">${tgt === n ? 'Din nye karriere gemmes her' : 'Ledig'}</small></span><span class="sacts"><button class="btn ghost sm" data-act="newslot" data-v="${n}">Start her</button></span></div>`;
  return `<section class="slots"><h2>${any ? 'Mine karrierer' : 'Karrierer'}</h2>${ms.map((m, i) => card(m, i + 1)).join('')}
    <div class="row"><button class="btn ghost" data-act="importdlg">Importér en karriere</button></div>
    <p class="small cloudnote" ${typeof Cloud !== 'undefined' && Cloud.ok ? '' : 'hidden'}>☁ Gemmes også på din Claude-konto, så du kan spille videre på telefon og computer.</p>
    ${storageOK() ? '' : '<p class="note">Touchline kan ikke gemme på denne enhed. Din karriere går tabt, når du lukker spillet, medmindre du tager en sikkerhedskopi (Kontor → Gem og sikkerhedskopi).</p>'}</section>`;
}
let startPage='title';
function mainMenu() {
  const games=Array.from({length:SLOTS},(_,i)=>({n:i+1,m:slotMeta(i+1)})).filter(x=>x.m);
  const last=games.find(x=>x.n===SLOT)||games.sort((a,b)=>(b.m.at||0)-(a.m.at||0))[0];
  const m=last?.m;
  const actions=startPage==='saves' ? `<button class="btn ghost" data-act="title">‹ Hovedmenu</button>${slotsPanel()}` :
    `<div class="titleActions">
      ${m?`<button class="btn go resumeGame" data-act="loadslot" data-v="${last.n}">${crest(m,44)}<span>Fortsæt spil<small>${esc(m.club)} · Sæson ${m.season} · ${m.live?esc(m.live):m.week?'Uge '+m.week:'Opstart'}</small></span><i>›</i></button>`:''}
      <button class="btn ${m?'':'go'}" data-act="createCareer">Ny karriere <i>›</i></button>
      ${m?'<button class="btn" data-act="careers">Mine karrierer <i>›</i></button>':''}
      <button class="btn" data-act="importdlg">Importér en karriere <i>›</i></button>
      <button class="btn" data-act="introHelp">Sådan spiller du <i>›</i></button>
      ${storageOK()?'':'<p class="note">Du kan ikke gemme på denne enhed. Eksportér din karriere, før du lukker.</p>'}
    </div>`;
  app().innerHTML=`<div class="start titlePage ${startPage==='saves'?'saveList':''}">${themeSwitch()}${exitButton}
    <div class="titleInner"><div class="titleBrand"><div>Fodboldmanager</div><h1>Touchline</h1></div>
    <div class="titlePanel">${actions}</div></div></div>`;
}
function showTitle() {
  startPage='title';NEWSLOT=null;pickClub=null;IMP=null;
  renderStart();
}
function createCareer(n) {
  NEWSLOT=n||firstFree();
  if(!NEWSLOT){
    modal(`<h2>Alle pladser er optaget</h2><p>Vælg en karriere, du vil erstatte. Du skal bekræfte valget, før den bliver overskrevet.</p>
    <div class="row wrap">${[1,2,3].map(i=>`<button class="btn" data-act="newslot" data-v="${i}">${i} · ${esc(slotMeta(i).club)}</button>`).join('')}</div>
    <button class="btn ghost" data-act="careers">Administrér karrierer</button>`);
    return;
  }
  closeModal();startPage='setup';renderStart();
}
function renderStart() {
  if(startPage!=='setup')return mainMenu();

  const manager = document.getElementById("mgr")?.value;
  if (!S || S.u) genWorld(startNation);
  pickClub = pickClub ?? S.clubs.filter(c => c.div === 2).sort((a, b) => a.rep - b.rep)[4].id;
  const card = c => {
    const o = objectiveFor(c), st = Math.round(teamStrength(c.id));
    return `<button class="ccard ${c.id === pickClub ? 'on' : ''}" data-act="pickclub" data-id="${c.id}">${crest(c, 30)}<span><b>${esc(c.name)}</b><small>Trup ${st} · ${money(c.balance)} · mål: ${esc(objectiveText(o))}</small></span></button>`;
  };
  app().innerHTML = `<div class="start careerSetup">${themeSwitch()}${exitButton}
    <header class="careerHeader"><button class="btn" data-act="title">‹ Hovedmenu</button><h2>Ny karriere</h2></header>
    <div class="careerBody"><div class="managerSetup">
      <div class="row2 mgrrow"><button class="mgrav start" id="startFace" data-act="lookEdit" title="Vælg dit udseende" aria-label="Vælg dit udseende">${mgrFace(64)}</button><label class="fld"><span>Managerens navn</span><input id="mgr" maxlength="28" value="${esc(manager ?? NAT().mgr)}" autocomplete="off"></label>
      <label class="fld"><span>Liga</span><select id="nation">${Object.entries(NATIONS).map(([k, n]) => `<option value="${k}" ${k === S.nation ? 'selected' : ''}>${origins[k].name}</option>`).join('')}</select></label></div>
      <div class="fld diffrow"><span>Sværhedsgrad <small class="muted">${esc(DIFF[START_DIFF].d)}</small></span>${diffPicker('sdiff', START_DIFF)}</div>
      <p class="muted small">Start i 2. division og kæmp for oprykning, eller vælg et større budget og højere krav i 1. division.</p>
      <p class="muted small">Byerne er virkelige. Klubber og spillere er opdigtede.</p>
    </div><div class="setup"><h2>Vælg din klub</h2>
      <div class="divs">
        <div><h3>1. division</h3>${S.clubs.filter(c => c.div === 1).sort((a, b) => b.rep - a.rep).map(card).join('')}</div>
        <div><h3>2. division</h3>${S.clubs.filter(c => c.div === 2).sort((a, b) => b.rep - a.rep).map(card).join('')}</div>
      </div>
    </div></div>
    <div class="startbar"><button class="btn ghost" data-act="reroll">Generér ny verden</button><span class="muted small"><b id="chosenClub">${esc(clubById(pickClub).name)}</b> · Gemmes på plads ${NEWSLOT ?? firstFree() ?? SLOT}${slotMeta(NEWSLOT ?? firstFree() ?? SLOT) ? ' (erstatter karrieren der)' : ''}</span><button class="btn go" data-act="begin">Tag jobbet</button></div>
    </div>`;
}

/* ---------- hub ---------- */
const moreViews = new Set(['staff','league','club','rules']);
function moreMenu() {
  const hints = {staff:'Trænere og spejdere', league:'Stilling og kampe', club:'Økonomi og anlæg', rules:'Guide og øvelser'};
  modal(`<h2>Flere sider</h2><div class="moreGrid">${VIEWS.filter(([k])=>moreViews.has(k)).map(([k,l])=>
    `<button class="hneed" data-act="nav" data-v="${k}" ${VIEW===k?'aria-current="page"':''}><span><b>${l}</b><small>${hints[k]}</small></span><span aria-hidden="true">›</span></button>`).join('')}</div>`, false, 'moreMenu');
}
function renderHub() {
  if (!S || !S.u) return showTitle();
  startPage='title';NEWSLOT=null;
  const c = myClub(), u = U();
  if(u.sacked)return gameOver();
  ensureCup();
  const fx = S.week > 0 ? nextFix() : null;
  const opp = fx ? clubById(fx.h === c.id ? fx.a : fx.h) : null;
  if (VIEW === 'prematch' && fx) {
    app().innerHTML = `<main id="view" class="dayView"></main>${exitButton}`;
    return renderView();
  }
  const unread = S.inbox.filter(m => !m.read).length;
  app().innerHTML = `<div class="hub">
    <header class="top"><strong class="wordmark">Touchline</strong>
      <div class="who">${crest(c, 38)}<button class="mgrav" data-act="manager" title="${esc(u.name)}" aria-label="Manager: ${esc(u.name)}">${mgrFace(38)}</button><div><b>${esc(c.name)}</b><small>${esc(u.name)} · ${c.div}. division · ${S.week > 1 ? 'nr. ' + posOf(c.id) : 'opstart'}</small></div></div>
      <div class="when"><b>Sæson ${S.season} · ${S.week === 0 ? 'Opstart' : 'Uge ' + S.week + ' af ' + seasonWeeks()}</b><small>${opp ? 'Næste: ' + esc(opp.name) + (fx.cup ? ` (${esc(INT_NAMES[fx.intl] || cupName())}, ${fx.neutral ? 'neutral bane' : fx.h === c.id ? 'hjemme' : 'ude'})` : fx.h === c.id ? ' (hjemme)' : ' (ude)') : 'Ingen kamp i denne uge'}</small></div>
      <div class="bal"><small>Saldo</small><b class="${c.balance < 0 ? 'neg' : ''}">${money(c.balance)}</b></div>
      ${themeSwitch()}<button class="btn go big" data-act="continue">${opp ? 'Kampdag' : 'Fortsæt'}</button>
      ${exitButton}
    </header>
    <nav class="nav" aria-label="Spilmenu">${VIEWS.map(([k, l]) => `<button class="${moreViews.has(k)?'secondaryTab ':''}${(VIEW === 'grounds' ? 'home' : VIEW) === k ? 'on' : ''}" data-act="nav" data-v="${k}">${l}${k === 'inbox' && unread ? `<em>${unread}</em>` : ''}${k === 'training' && (S.u.cards || []).length ? `<em class="cd">${S.u.cards.length}</em>` : ''}</button>`).join('')}
      <button class="moreTab ${moreViews.has(VIEW)?'on':''}" data-act="moreMenu" aria-haspopup="dialog">Mere <span aria-hidden="true">•••</span></button></nav>
    <main id="view" class="view"></main></div>`;
  renderView();
  const tab = $('.nav .on');
  if (tab) tab.scrollIntoView({block:'nearest',inline:'nearest'});
}
function ordinal(n) { return n + '.'; }
function renderView(tacticFocus) {
  const v = $('#view'); if (!v) return;
  const f = { home: vHome, grounds: vGrounds, inbox: vInbox, squad: vSquad, tactics: vTactics, training: vTraining, transfers: vTransfers, staff: vStaff, league: vLeague, club: vClub, prematch: vPrematch, rules: vRules }[VIEW] || vInbox;
  if (VIEW !== 'tactics') guideStep = 0;
  const openTactics = [...v.querySelectorAll('.tMore')].map(e=>e.open);
  v.dataset.page = VIEW;
  v.innerHTML = (guideStep ? guideBar() : '') + (VIEW === 'tactics' ? f(tacticFocus) : f());
  if (VIEW === 'tactics') v.querySelectorAll('.tMore').forEach((e,i)=>e.open=!!openTactics[i]);
  if (VIEW === 'club') drawBalance();
  if (VIEW === 'grounds' && typeof home3DMount === 'function') home3DMount();
}

/* ---------- inbox ---------- */
function vInbox() {
  const open = S.inbox.find(m => m.id === PICK) || S.inbox[0];
  if (open) open.read = true;
  const list = S.inbox.map(m => `<button class="mrow ${open && m.id === open.id ? 'on' : ''} ${m.read ? '' : 'unread'}" data-act="openmail" data-id="${m.id}"><span class="mt ${m.type === 'board' ? 'directors' : m.type === 'kidbid' ? 'chat' : m.type}">${{ offer: 'Bud', chat: 'Spiller', kidbid: 'Talent', board: 'Bestyrelse', result: 'Resultat', medical: 'Læge', scout: 'Spejder', staff: 'Stab', contract: 'Kontrakt', news: 'Nyhed' }[m.type] || 'Nyhed'}</span><b>${esc(m.title)}</b><small>S${m.s} · ${m.w ? 'U' + m.w : 'Opst.'}</small></button>`).join('');
  let body = '';
  if (open) {
    body = `<article class="mail"><h2>${esc(open.title)}</h2><p>${open.body}</p>`;
    if (open.type === 'offer' && open.data) {
      const p = P(open.data.pid);
      if (!p || !isMine(p)) body += `<p class="muted">Dette bud er ikke længere aktuelt.</p>`;
      else if (open.data.done) body += `<p class="muted">${open.data.expired ? 'Buddet er udløbet.' : open.data.accepted ? 'Accepteret.' : 'Afvist.'}</p>`;
      else body += `<div class="row"><button class="btn go" data-act="offer" data-id="${open.id}" data-ok="1">Acceptér ${money(open.data.fee)}</button><button class="btn" data-act="offer" data-id="${open.id}" data-ok="0">Afvis</button><button class="btn ghost" data-act="player" data-id="${p.id}">Se spilleren</button></div>`;
    }
    if (open.type === 'chat' && open.data) body += chatBlock(open);
    if (open.type === 'kidbid' && open.data) body += kidBlock(open);
    if (open.data && open.data.rep != null) body += (U().reps || []).some(r => r.id === open.data.rep) ? `<div class="row"><button class="btn go" data-act="analysis" data-id="${open.data.rep}">📊 Kampanalyse</button></div>` : `<p class="muted small">Den detaljerede analyse gemmes kun for de tre seneste kampe.</p>`;
    if ((open.type === 'scout' || open.type === 'contract') && open.data && P(open.data.pid)) body += `<div class="row"><button class="btn" data-act="player" data-id="${open.data.pid}">Se spilleren</button></div>`;
    body += `</article>`;
  }
  const news = S.news.slice(0, 8).map(n => `<li>${esc(n)}</li>`).join('');
  const fx = S.week > 0 && nextFix();
  const press = fx && fx.hg == null ? pressPanel(fx, clubById(fx.h === U().club ? fx.a : fx.h)) : '';
  return `${press}<div class="cols inbox"><div class="mlist">${list || '<p class="muted pad">Ingen beskeder.</p>'}</div><div>${body}${news ? `<section class="panel"><h3>Nyt fra ligaerne</h3><ul class="news">${news}</ul></section>` : ''}</div></div>`;
}

/* ---------- squad ---------- */
let SQSORT = 'pos', squadGroup = '';
function vSquad() {
  const ps = clubPlayers(S.u.club);
  const sorters = { value:(a,b)=>value(b)-value(a), cheap:(a,b)=>value(a)-value(b), pos: (a, b) => POS.indexOf(a.pos) - POS.indexOf(b.pos) || ovr(b) - ovr(a), ovr: (a, b) => ovr(b) - ovr(a), age: (a, b) => a.age - b.age, wage: (a, b) => b.wage - a.wage, form: (a, b) => formAvg(b) - formAvg(a) };
  ps.sort(sorters[SQSORT] || sorters.pos);
  const inXI = new Set(S.u.xi), inB = new Set(S.u.bench);
  const th = (k, l) => `<th${k ? ` class="sort ${SQSORT === k ? 'on' : ''}" data-act="sqsort" data-k="${k}"` : ''}>${l}</th>`;
  const shown = ps.filter(p => !squadGroup || p.pos === squadGroup);
  const rows = shown.map(p => `<tr data-act="player" data-id="${p.id}" class="click">
    <td><span class="pos ${p.pos}" title="${roleLong(p)}">${roleOf(p)}</span></td>
    <td class="nm"><span class="fc">${face(p, 50)}</span><b>${esc(fullname(p))}</b> ${statusTags(p)}<small>${inXI.has(p.id) ? 'Startellever' : inB.has(p.id) ? 'Bænk' : 'Reserve'}${p.trait ? ' · ' + TRAIT_N[p.trait] : ''}</small></td>
    <td class="num">${p.age}</td><td class="num"><b class="ov ${ovrCls(ovr(p))}">${ovr(p)}</b></td>
    <td class="pot">${stars(potStars(p))}</td>
    <td>${bar(p.fit, 100, p.fit < 70 ? 'warn' : '')}</td><td>${bar(p.morale, 100, 'mor')}</td>
    <td class="num">${String(formAvg(p)).replace('.', ',')}</td><td class="num">${p.apps}/${p.gls}/${p.ast}</td>
    <td class="num nw">${money(value(p))}</td><td class="num nw">${p.loan ? `${money(Math.round(wageShare(p)))} <small class="muted">${Math.round(p.loan.pct * 100)}%</small>` : money(p.wage)}</td><td class="num">${p.loan ? 'Leje' : p.contract + ' år'}</td></tr>`).join('');
  const wb = wageBill();
  return `<div class="vhead"><h2>Trup <small>${squadGroup ? shown.length + " af " : ""}${ps.length} spillere · samlet løn ${money(wb)}/uge</small></h2><div class="row"><select id="squadOrder" aria-label="Sortér truppen">${Object.entries({pos:'Position',value:'Dyreste først',cheap:'Billigste først',age:'Alder',ovr:'Niveau',form:'Form',wage:'Løn'}).map(([v,n])=>`<option value="${v}" ${SQSORT===v?'selected':''}>${n}</option>`).join('')}</select><select id="squadGroup" aria-label="Filtrér efter position">${Object.entries({'':'Alle positioner',GK:'Målmænd',DF:'Forsvar',MF:'Midtbane',FW:'Angreb'}).map(([k,l])=>`<option value="${k}" ${k===squadGroup?'selected':''}>${l}</option>`).join('')}</select><button class="btn" data-act="nav" data-v="tactics">Vælg hold</button></div></div>
  <div class="scroll"><table class="tbl stack sq"><thead><tr>${th('pos', 'Pos.')}<th>Navn</th>${th('age', 'Alder')}${th('ovr', 'Niv.')}<th>Potentiale</th><th>Kondition</th><th>Moral</th>${th('form', 'Form')}<th>K/M/A</th>${th(SQSORT==='cheap'?'cheap':'value', SQSORT==='cheap'?'Værdi ↑':SQSORT==='value'?'Værdi ↓':'Værdi')}${th('wage', 'Løn')}<th>Kontrakt</th></tr></thead><tbody>${rows || '<tr><td colspan="12">Ingen spillere på denne position.</td></tr>'}</tbody></table></div>
  ${loansOut().length ? `<h3>Udlejet</h3><div class="scroll"><table class="tbl stack"><thead><tr><th>Pos.</th><th>Navn</th><th>Alder</th><th>Niv.</th><th>Hos</th><th>Kampe</th><th>Snit</th></tr></thead><tbody>${loansOut().map(p => `<tr data-act="player" data-id="${p.id}" class="click"><td><span class="pos ${p.pos}">${roleOf(p)}</span></td><td class="nm"><span class="fc">${face(p, 50)}</span><b>${esc(fullname(p))}</b><small>${LOAN_ROLE[p.loan.role] || ''}</small></td><td class="num">${p.age}</td><td class="num"><b class="ov ${ovrCls(ovr(p))}">${ovr(p)}</b></td><td>${esc(clubById(p.club).name)}</td><td class="num">${p.loan.apps}/${p.loan.wks}</td><td class="num">${p.loan.apps ? dec(p.loan.rsum / p.loan.apps) : '–'}</td></tr>`).join('')}</tbody></table></div>` : ''}
  <div class="cols sqx">${promisesPanel()}${talentPanel()}</div>
  <p class="muted small">K/M/A betyder kampe, mål og assist. Niveau går op til 100. Egenskaber går fra 1 til 20. Stjernerne viser assistentens bud på potentialet.</p>`;
}

/* ---------- player modal ---------- */
function squadSummary(p) {
  const i=U().xi.indexOf(p.id);
  const role=i>=0?'Startellever':U().bench.includes(p.id)?'Bænk':'Reserve';
  return `<div class="squadSummary"><div><b>${role}</b> · Kondition ${Math.round(p.fit)} % · Moral ${Math.round(p.morale)} % ${statusTags(p)}</div>
    ${i>=0 && ['tactics','squad'].includes(VIEW)?`<button class="btn" data-act="replacements" data-id="${p.id}">Vælg afløser</button>`:''}</div>`;
}
function replacements(i) {
  const u=U(), [pos,x]=FORMATIONS[u.tac.formation][i], side=slotSide(x);
  const level=p=>Math.round(ovrAs(p,pos,side));
  const starter=P(u.xi[i]);
  const options=clubPlayers(u.club).filter(p=>available(p)&&!u.xi.includes(p.id))
    .sort((a,b)=>level(b)-level(a)||b.fit-a.fit);
  const rows=options.map(p=>`<button class="hneed" data-act="replaceXI" data-i="${i}" data-id="${p.id}">
    ${face(p,42)}<div><b>${esc(fullname(p))}</b><small>${roleOf(p)} · ${u.bench.includes(p.id)?'Bænk':'Reserve'} · Kondition ${Math.round(p.fit)} %</small></div>
    <strong>Niv. ${level(p)}</strong></button>`).join('');
  modal(`<h2>${starter?'Afløs '+esc(fullname(starter)):'Vælg spiller'}</h2>
    <p>Niveau som ${ROLE_LONG[pos][side].toLowerCase()}${starter?' · '+esc(pname(starter))+' har '+level(starter):''}. Tryk for at sætte en spiller ind.</p>
    ${rows || '<p>Ingen ledige spillere kan spille.</p>'}`,false,'replacementList');
}
function showPlayer(id, card) {
  const p = P(id); if (!p) return;
  const mine = isMine(p), f = fuzz(p), c = p.club != null ? clubById(p.club) : null, ours = mine || (p.loan && p.loan.from === S.u.club);
  const skills = specialties(p).map(k => {
    if (k !== 'wall') return SIGNATURES[k];
    const bonus = tackleBonus(p);
    const total = mine || f.err === 0 ? `${p.a.tac} + ${bonus} = <b>${p.a.tac + bonus}</b>` : `+${bonus}`;
    return `<b>${SIGNATURES.wall}</b> · ${total} i tacklingsdueller<br>Grundtal op til 20 · Med bonus op til ${20 + bonus}`;
  });
  const attr = ATTR.filter(k => k !== 'gk' || p.pos === 'GK' || mine).map(k => {
    const v = p.a[k], lo = clamp(v - f.err, 1, 20), hi = clamp(v + f.err, 1, 20);
    return `<div class="attr"><span>${ATTR_N[k]}</span>${bar(mine || f.err === 0 ? v : (lo + hi) / 2, 20, attrCls(v))}<b>${mine || f.err === 0 ? v : lo + '–' + hi}</b></div>`;
  }).join('');
  const rating = mine || f.err === 0 ? ovr(p) : `${f.lo}–${f.hi}`;
  let acts = '';
  const lo = p.loan, ourLoan = lo && lo.from === S.u.club;
  if (mine && lo) {
    acts = `<button class="btn ghost" data-act="loanend" data-id="${p.id}">Send tilbage til ${esc(clubById(lo.from).short)}</button>`;
  } else if (ourLoan) {
    acts = `<button class="btn" data-act="renew" data-id="${p.id}">Ny kontrakt</button>` + (canRecall(p) ? `<button class="btn" data-act="loanend" data-id="${p.id}">Kald hjem fra leje</button>` : `<span class="muted small">Han kan kaldes hjem efter fire uger hos ${esc(c.short)}.</span>`);
  } else if (mine) {
    acts = `<button class="btn" data-act="loanout" data-id="${p.id}">Lej ud</button>` + `<button class="btn" data-act="renew" data-id="${p.id}">Ny kontrakt</button>
      <button class="btn" data-act="list" data-id="${p.id}">${p.listed ? 'Fjern fra transferlisten' : 'Sæt på transferlisten'}</button>
      <button class="btn ghost danger" data-act="release" data-id="${p.id}">Løs fra kontrakt (${money(p.wage * 8 * Math.max(1, p.contract))})</button>`;
  } else {
    const q = S.u.scoutQ.includes(p.id);
    acts = `${f.k < 100 ? `<button class="btn" data-act="scout" data-id="${p.id}" ${q ? 'disabled' : ''}>${q ? 'Spejdes' : 'Send spejder'}</button>` : ''}
      <button class="btn go" data-act="bid" data-id="${p.id}">${p.club == null ? 'Tilbyd kontrakt' : 'Afgiv bud'}</button>${p.club != null && !c.country && !lo ? `<button class="btn" data-act="loanin" data-id="${p.id}">Spørg om leje</button>` : ''}`;
  }
  if (S.visitor?.players[id]) acts='<small>Gæstespiller i den internationale turnering</small>';
  else if (!ours) acts += `<button class="btn" data-act="follow" data-id="${id}">${U().watch?.[id]?'Fjern fra ønskeliste':'Følg spiller'}</button>`;
  if (card) acts = card;
  if(p.buyout) acts+=`<small>Frikøb · ${money(p.buyout)}</small>`;
  if(p.sellTo!=null) acts+=`<small>20 % af salget til ${esc(clubById(p.sellTo).name)}</small>`;
  modal(`<div class="pcard">
    <div class="phead"><span class="fc lgf">${face(p, 104)}<span class="pos ${p.pos}" title="${roleLong(p)}">${roleOf(p)}</span></span><div><h2>${esc(fullname(p))}</h2><p>${originLabel(p.nation || S.nation)} · ${roleLong(p)} · ${p.age} år · <span title="Spark med den svage fod spredes mere og har lidt mindre kraft">${p.pos === 'GK' ? '' : footOf(p) === 'B' ? 'tobenet · ' : FOOT_N[footOf(p)] + 'benet · '}</span>${c ? clink(c) : 'Klubløs'}${lo ? (ourLoan ? ' (lejet fra os)' : ` (lejet fra ${esc(clubById(lo.from).name)})`) : ''}${p.trait ? ` · <span title="${esc(TRAITS[p.trait])}">${TRAIT_N[p.trait]}</span>` : ''}</p></div><div class="big ov ${ovrCls(ovr(p))}">${rating}</div></div>
    ${p.trait ? `<p class="muted small">${esc(TRAIT_N[p.trait])}: ${esc(TRAITS[p.trait])}</p>` : ''}
    ${mine && !M ? squadSummary(p) : ''}
    ${mine ? storyPanel(p) : ''}
    <div class="pgrid"><div class="attrs">${attr}</div>
    <dl class="facts">
      <dt>Potentiale</dt><dd>${stars(potStars(p))}</dd>
      <dt>Værdi</dt><dd>${money(value(p))}</dd>
      ${mine || lo ? '' : `<dt>Udbudspris</dt><dd>${priceLabel(p,f)}</dd>`}
      <dt>Løn</dt><dd>${money(p.wage)}/uge${lo ? ` <small class="muted">(${ourLoan ? 'vi betaler ' + Math.round((1 - lo.pct) * 100) : 'vi betaler ' + Math.round(lo.pct * 100)} %)</small>` : ''}</dd>
      ${lo ? `<dt>Leje</dt><dd>${lo.apps} kampe${lo.gls ? ', ' + lo.gls + ' mål' : ''}${lo.apps ? ', snit ' + dec(lo.rsum / lo.apps) : ''} · til sæsonens afslutning</dd>` : ''}<dt>Kontrakt</dt><dd>${p.contract} sæson${p.contract === 1 ? '' : 'er'}</dd>
      <dt>Kondition</dt><dd>${Math.round(p.fit)} %</dd><dt>Moral</dt><dd>${Math.round(p.morale)} %</dd>
      <dt>Sæson</dt><dd>${p.apps} ${p.apps === 1 ? 'kamp' : 'kampe'}, ${p.gls} mål, ${p.ast} oplæg</dd><dt>Snitkarakter</dt><dd>${p.apps ? dec(p.rsum / p.apps, 2) : '–'}</dd>
      ${ours ? '' : `<dt>Spejdet</dt><dd>${bar(f.k, 100)} ${Math.round(f.k)} %</dd>`}
    </dl></div>
    ${historyPanel(p)}<p class="muted">${skills.join('<br>')}</p><div class="row acts">${acts}</div></div>`);
  if (!card) document.getElementById('modal').dataset.re = 'p:' + id;
}

/* ---------- club card: any club, from the league, fixtures, analysis or a player card ---------- */
function showClub(cid) {
  const c = clubById(cid); if (!c) return;
  const mine = cid === S.u.club, t = table(c.div), row = t.find(r => r.id === cid), pos = t.indexOf(row) + 1, st = clubStyle(c);
  const chip = x => `<span class="schip">${esc(x)}</span>`;
  const sq = clubPlayers(cid).slice().sort((a, b) => POS.indexOf(a.pos) - POS.indexOf(b.pos) || ovr(b) - ovr(a));
  const lvl = p => { if (mine) return ovr(p); const f = fuzz(p); return f.err === 0 ? ovr(p) : `${f.lo}–${f.hi}`; };
  const fx = S.fixtures[c.div].flat().filter(f => (f.h === cid || f.a === cid) && f.hg != null).slice(-5).reverse();
  const res = fx.map(f => { const h = f.h === cid, o = clubById(h ? f.a : f.h), gf = h ? f.hg : f.ag, ga = h ? f.ag : f.hg;
    return `<li><span>${h ? 'H' : 'U'} · ${clink(o)}</span><b class="${gf > ga ? 'posv' : gf < ga ? 'neg' : ''}">${gf}–${ga}</b></li>`; }).join('');
  const nx = nextFix(), vsUs = !mine && nx && (nx.h === cid || nx.a === cid);
  modal(`<div class="clubcard"><div class="phead">${crest(c, 84)}<div><h2>${esc(c.name)}</h2>
      <p>${c.div}. division${row && row.p ? ` · nr. ${pos} · ${row.pts} point` : ''}${row && row.form.length ? ' · form ' + formTxt(row.form.slice(-5)) : ''}</p>
      <p class="styles">${chip(c.formation)}${chip(STYLE_N.press[st.press])}${chip(STYLE_N.style[st.style])}${chip(STYLE_N.width[st.width])}</p></div></div>
    ${vsUs ? `<p class="note">Vores næste modstander${nx.cup ? ' i pokalen' : ''}.</p>` : ''}
    <div class="pgrid"><div><h4>Trup <small class="muted">${sq.length} spillere${mine ? '' : ' · niveau efter spejdernes viden'}</small></h4>
      <div class="scroll"><table class="tbl compact"><thead><tr><th>Pos.</th><th>Spiller</th><th class="num">Alder</th><th class="num">Mål</th><th class="num">Niv.</th></tr></thead>
      <tbody>${sq.map(p => `<tr><td><span class="pos ${p.pos}">${roleOf(p)}</span></td><td>${plink(p, esc(fullname(p)))}</td><td class="num">${p.age}</td><td class="num">${p.gls || ''}</td><td class="num">${lvl(p)}</td></tr>`).join('')}</tbody></table></div></div>
    <dl class="facts"><dt>Omdømme</dt><dd>${c.rep}</dd><dt>Stadion</dt><dd>${(c.cap || 0).toLocaleString('da-DK')} pladser</dd>
      ${row && row.p ? `<dt>Mål</dt><dd>${row.gf} for, ${row.ga} imod</dd>` : ''}
      <dt>Seneste</dt><dd>${res ? `<ul class="kv">${res}</ul>` : 'Ingen kampe endnu.'}</dd></dl></div></div>`);
  document.getElementById('modal').dataset.re = 'c:' + cid;
}

/* ---------- loans ---------- */
function loanInDialog(id) {
  const p = P(id), t = loanTerms(p), c = myClub();
  if (t.no) return modal(`${bidHead(p)}<h2>Leje: ${esc(fullname(p))}</h2><p class="note">${esc(t.no)}</p><div class="row"><button class="btn ghost" data-act="player" data-id="${p.id}">Tilbage</button></div>`);
  const from = clubById(p.club), our = Math.round(p.wage * t.pct);
  modal(`${bidHead(p)}<h2>Leje: ${esc(fullname(p))}</h2>
    <p>${esc(from.name)} vil lade ham komme til os frem til sæsonens afslutning.</p>
    <ul class="kv"><li><span>Rolle her</span><b>${LOAN_ROLE[t.role]}</b></li>
    <li><span>Hans løn</span><b>${money(p.wage)}/uge</b></li><li><span>Vi betaler</span><b>${Math.round(t.pct * 100)} % · ${money(our)}/uge</b></li>
    <li><span>Lejegebyr</span><b>${t.fee ? money(t.fee) : 'Intet'}</b></li><li><span>Lejet ind</span><b>${loansIn().length} af ${LOAN_IN_MAX}</b></li></ul>
    <p class="muted small">Lejede spillere kan ikke sælges, sættes til salg eller løses fra kontrakten og vender tilbage til ${esc(from.short)}, når sæsonen slutter. Du kan sende ham tilbage før tid når som helst. Saldo: ${money(c.balance)}</p>
    <div class="row"><button class="btn go" data-act="doloanin" data-id="${p.id}" ${t.fee > c.balance ? 'disabled' : ''}>Aftal lejeopholdet</button><button class="btn ghost" data-act="close">Annullér</button></div>`);
}
function loanOutDialog(id) {
  const p = P(id), su = loanSuitors(p), full = loansOut().length >= LOAN_OUT_MAX;
  const rows = su.map(s => { const x = clubById(s.id); return `<li class="lsuit"><span><b>${esc(x.name)}</b><small>${x.div}. division · ${LOAN_ROLE[s.role]}</small></span><span class="num">De betaler ${Math.round(s.pct * 100)} %<small>vi betaler ${money(Math.round(p.wage * (1 - s.pct)))}/uge</small></span><button class="btn sm go" data-act="doloanout" data-id="${p.id}" data-c="${s.id}" ${full ? 'disabled' : ''}>Acceptér</button></li>`; }).join('');
  modal(`${bidHead(p)}<h2>Lej ${esc(fullname(p))} ud</h2>
    <p class="muted">Frem til sæsonens afslutning. Unge spillere udvikler sig hurtigere på leje, jo mere de spiller. ${full ? `<b>Vi har allerede ${LOAN_OUT_MAX} spillere udlejet.</b>` : ''}</p>
    ${rows ? `<ul class="kv lsuits">${rows}</ul>` : `<p class="note">${p.age > 30 ? 'Ingen vil leje en spiller på hans alder.' : 'Ingen klub vil give ham spilletid lige nu.'}</p>`}
    <div class="row"><button class="btn ghost" data-act="player" data-id="${p.id}">Tilbage</button></div>`);
}
function loansPanel() {
  const li = loansIn(), lo = loansOut();
  const r = (p, at, txt) => `<li><span class="click" data-act="player" data-id="${p.id}">${esc(pname(p))} <small class="muted">${esc(at)}</small></span><b>${txt}</b></li>`;
  return `<section class="panel"><h3>Leje <small>${li.length}/${LOAN_IN_MAX} ind · ${lo.length}/${LOAN_OUT_MAX} ud</small></h3><ul class="kv">
    ${li.map(p => r(p, 'fra ' + clubById(p.loan.from).short, `${p.loan.apps} kampe`)).join('')}
    ${lo.map(p => r(p, 'hos ' + clubById(p.club).short, `${p.loan.apps}/${p.loan.wks} kampe`)).join('')}
    ${li.length + lo.length ? '' : '<li class="muted">Ingen. Spørg om at leje en anden klubs spiller fra hans profil, eller lej en ung spiller ud, så han får spilletid.</li>'}</ul></section>`;
}

/* ---------- negotiation ---------- */
/* a compact player card at the top of every negotiation step, so you always see who you're buying */
function bidHead(p) {
  const f = fuzz(p), c = p.club != null ? clubById(p.club) : null, sure = f.err === 0;
  const top = ATTR.filter(k => k !== 'gk' || p.pos === 'GK').sort((a, b) => p.a[b] - p.a[a]).slice(0, 3);
  return `<div class="bidhead"><span class="fc lgf">${face(p, 72)}<span class="pos ${p.pos}" title="${roleLong(p)}">${roleOf(p)}</span></span>
    <div><b>${esc(fullname(p))}</b><small>${p.age} år · ${c ? esc(c.name) : 'Klubløs'}${p.trait ? ' · ' + esc(TRAIT_N[p.trait]) : ''}</small>
    <small>Bedst: ${top.map(k => `${ATTR_N[k]} ${sure ? p.a[k] : clamp(p.a[k] - f.err, 1, 20) + '–' + clamp(p.a[k] + f.err, 1, 20)}`).join(' · ')}</small>
    <small>Potentiale ${stars(potStars(p))} · Værdi ${money(value(p))}</small>
    <button class="lnk" data-act="player" data-id="${p.id}">Fuld profil</button></div>
    <span class="ovr">${sure ? ovr(p) : f.lo + '–' + f.hi}<i>NIV</i></span></div>`;
}
function marketPrice(p,f) {
  const ask=askingPrice(p);
  return f.k>=60 ? ask : Math.round(ask*(0.8+(p.id%5)/10)/5000)*5000;
}
function priceLabel(p,f) {
  return p.club==null?'Gratis':(f.k<60?'ca. ':'')+money(marketPrice(p,f));
}
function updateOffer() {
  const box=$('#offerSummary');
  if(!box) return;
  const wage=$('#wage'), input=wage||$('#fee');
  const amount=Math.max(0,Math.round(fromCur(+input.value||0)));
  const left=myClub().balance-(wage?+box.dataset.fee:amount);
  const over=left<0;
  box.classList.toggle('neg',over);
  box.textContent=(over?'Du mangler '+money(-left):'Saldo efter køb '+money(left))+
    (wage?' · Samlet spillerløn '+money(wageBill()+amount)+'/uge':'');
  $('#modal .btn.go').disabled=over || !input.value || +input.value<0;
}
function bidDialog(id, msg = '', stage = 'fee', fee = null) {
  const p = P(id), c = myClub(), free = p.club == null;
  if (free) stage = 'wage';
  if (p.loan) return toast('Spilleren er udlejet. Vent til lejeaftalen udløber.');
  const previous = msg ? ['extra','terms','yrs','wage'].map(k=>[k,document.getElementById(k)?.value]) : [];
  if (stage === 'fee') {
    const f = fuzz(p);
    const hint = priceLabel(p,f);
    fee = fee ?? Math.round(value(p) / 5000) * 5000;
    modal(`${bidHead(p)}<h2>1 af 2 · Bud til klubben</h2><p class="muted">${esc(clubById(p.club).name)} ønsker ${hint}. Saldo ${money(c.balance)}.</p>
      ${msg ? `<p class="note">${msg}</p>` : ''}
      <div class="dealFields"><label class="fld"><span>Transfersum (${currencyLabel()})</span><input id="fee" type="number" min="0" step="${toCur(5000)}" value="${toCur(fee)}"></label>
      ${dealOptions(p,false)}</div><div class="row"><button class="btn go" data-act="submitbid" data-id="${id}">Afgiv bud</button><button class="btn ghost" data-act="close">Annullér</button></div>`);
  } else {
    const dem = wageDemand(p);
    const extra=free?'':talks[id]?.extra;
    const clause=extra==='sell'?' + 20 % af næste salg':extra==='up'?' + '+money(Math.round(askingPrice(p)*.25))+' ved oprykning':'';
    modal(`${bidHead(p)}<h2>${free?'':'2 af 2 · '}Kontrakt til spilleren</h2><p class="muted">${free ? 'Klubløs' : 'Aftalt pris ' + money(fee) + clause} · Lønønske <b>${money(dem)}/uge</b></p>
      ${msg ? `<p class="note">${msg}</p>` : ''}
      <div class="dealFields"><div class="row2"><label class="fld"><span>Ugeløn (${currencyLabel()})</span><input id="wage" type="number" min="0" step="${toCur(25)}" value="${toCur(Math.round(dem * 0.9 / 25) * 25)}"></label>
      <label class="fld"><span>Varighed</span><select id="yrs">${[1, 2, 3, 4].map(y => `<option value="${y}" ${y === 3 ? 'selected' : ''}>${y} sæson${y > 1 ? 'er' : ''}</option>`).join('')}</select></label></div>
      ${dealOptions(p,true)}</div><div class="row"><button class="btn go" data-act="submitwage" data-id="${id}" data-fee="${fee || 0}">Tilbyd kontrakt</button><button class="btn ghost" data-act="close">Gå fra forhandlingerne</button></div>`);
  }
  for(const [key,val] of previous) {
    const field=document.getElementById(key);
    if(field && val!=null) field.value=val;
  }
  const input=$('#fee') || $('#wage');
  input.closest('.mbox').classList.add('offerDialog');
  $('#modal .btn.go').parentElement.insertAdjacentHTML('beforebegin',`<output id="offerSummary" data-fee="${fee||0}"></output>`);
  input.oninput=updateOffer;
  updateOffer();
}
const talks = {};
function submitBid(id) {
  const p = P(id), fee = Math.max(0, Math.round(fromCur(+$('#fee').value || 0))), c = myClub();
  if (fee > c.balance) return bidDialog(id, `Det har vi ikke råd til: saldoen er ${money(c.balance)}.`, 'fee', fee);
  if (!willJoin(p)) return bidDialog(id, `${esc(pname(p))}s agent siger, at han ikke er interesseret i en klub af vores kaliber.`, 'fee', fee);
  const extra=$('#extra').value;
  const ask = Math.ceil(askingPrice(p)*(extra ? .9 : 1));
  talks[id] = talks[id] || { tries: 0 };
  talks[id].extra=extra;
  if (fee >= ask) return bidDialog(id, '', 'wage', fee);
  talks[id].tries++;
  if (talks[id].tries > 3) return bidDialog(id, `${esc(clubById(p.club).name)} er trætte af tovtrækkeriet og afbryder forhandlingerne indtil videre.`, 'fee', fee);
  if (fee >= ask * 0.8) return bidDialog(id, `Afvist, men de vil acceptere <b>${money(ask)}</b>.`, 'fee', ask);
  bidDialog(id, `Blankt afvist. De vurderer ham langt højere.`, 'fee', fee);
}
function submitWage(id, fee) {
  const p = P(id), w = Math.round(fromCur(+$('#wage').value || 0)), y = +$('#yrs').value, terms=$('#terms').value, dem = wageDemand(p)*(terms ? .92 : 1);
  talks['w' + id] = (talks['w' + id] || 0) + 1;
  const ok = w >= dem * 0.97 || (w >= dem * 0.88 && rnd() < 0.5);
  if (!ok) {
    if (talks['w' + id] >= 3) { closeModal(); toast(`${pname(p)} har forladt forhandlingerne.`); return; }
    return bidDialog(id, `Han siger nej. Han vil have tættere på ${money(dem)}/uge.`, 'wage', fee);
  }
  if (fee > myClub().balance) return bidDialog(id, 'Vi har ikke længere råd til denne transfersum.', 'wage', fee);
  if (fee) book('exp', 'Transfersum: ' + pname(p), -fee);
  const from = p.club;
  const extra=from!=null && talks[id]?.extra, base=askingPrice(p);
  transfer(p, S.u.club, fee);
  if(extra==='sell') p.sellTo=from;
  if(extra==='up') (S.bonuses||=[]).push({buyer:U().club,seller:from,sum:Math.round(base*.25)});
  if(terms==='starts') (U().promises||=[]).push({pid:id,kind:'games',need:3,left:5,got:0,s:S.season});
  if(terms==='buy') p.buyout=Math.max(5000,2*value(p));
  delete talks[id]; delete talks["w"+id];
  p.wage = w; p.contract = y; p.morale = 75;
  if (U().watch) delete U().watch[id];
  const conditions = [
    extra==='sell' && '20 % af næste salg går til den tidligere klub.',
    extra==='up' && money(Math.round(base*.25))+' betales ved oprykning.',
    terms==='starts' && 'Vi har lovet tre starter i de næste fem kampe.',
    terms==='buy' && 'Frikøb for '+money(p.buyout)+'.'
  ].filter(Boolean).join(' ');
  mail(`Underskrevet: ${fullname(p)}`, `${esc(fullname(p))} (${roleOf(p)}, ${p.age}) kommer ${from != null ? 'fra ' + esc(clubById(from).name) + ' for ' + money(fee) : 'på en fri transfer'} til ${money(w)}/uge i ${y} sæson${y > 1 ? 'er' : ''}. ${conditions}`, 'news');
  S.news.unshift(`${fullname(p)} skriver under med ${myClub().name}.`);
  fixLineup(); save(); closeModal(); renderHub();
  welcomePlayer(p,from==null?'Fri transfer':'Ny i truppen',from==null?'Uden transfersum':clubById(from).name+' · '+money(fee));
}
function renewDialog(id, msg = '') {
  const p = P(id), dem = wageDemand(p);
  modal(`<h2>Ny kontrakt: ${esc(fullname(p))}</h2><p class="muted">Lige nu ${money(p.wage)}/uge med ${p.contract} sæson${p.contract === 1 ? '' : 'er'} tilbage. Han ønsker omkring <b>${money(dem)}/uge</b>.${wageFor(p) * (1 + successPay()) > Math.max(p.wage, wageFor(p)) ? ` Kravet er højere, fordi vi ${U().seasons.at(-1).pos === 1 ? 'vandt ligaen' : 'sluttede i top 3'} sidste sæson.` : ''}</p>${msg ? `<p class="note">${msg}</p>` : ''}
  <div class="row2"><label class="fld"><span>Ugeløn (${currencyLabel()})</span><input id="wage" type="number" step="${toCur(25)}" value="${toCur(dem)}"></label>
  <label class="fld"><span>Varighed</span><select id="yrs">${[1, 2, 3, 4, 5].map(y => `<option value="${y}" ${y === 3 ? 'selected' : ''}>${y} sæson${y > 1 ? 'er' : ''}</option>`).join('')}</select></label></div>
  <div class="row"><button class="btn go" data-act="submitrenew" data-id="${id}">Tilbyd</button><button class="btn ghost" data-act="close">Annullér</button></div>`);
}
function submitRenew(id) {
  const p = P(id), w = Math.round(fromCur(+$('#wage').value || 0)), y = +$('#yrs').value, dem = wageDemand(p);
  if (p.morale < 25 && p.trait !== 'Loyal') return renewDialog(id, 'Han er utilfreds og nægter at tale om en ny kontrakt lige nu.');
  if (w < dem * 0.97) return renewDialog(id, `Han afviser. Han vil have ${money(dem)}/uge.`);
  p.wage = w; p.contract = y; p.morale = clamp(p.morale + 8, 0, 100); p.listed = false;
  promisesOnRenew(p);
  save(); closeModal(); toast(`${pname(p)} skriver under på en ny ${y}-årig kontrakt.`); renderView();
}

/* ---------- tactics ---------- */
// A tactical sketch. Keep display coordinates separate from slotSide and ratings.
function tacticsSketch(tac, focus = 'formation') {
  const { formation, mentality = 0, press = 1, style = 1, width = 1 } = tac;
  const tips = {
    formation: [formation, 'Vi angriber opad. Prøv at ændre pres eller bredde, og se holdet flytte sig.'],
    press: [
      ['Lavt pres', 'Vi venter tæt på eget mål. Modstanderen får tid til at bygge op.'],
      ['Mellempres', 'Vi møder modstanderen omkring midten af banen.'],
      ['Højt pres', 'Vi jagter bolden tæt på deres mål. Det koster kræfter.']
    ][press],
    width: [
      ['Smal', 'Vi står tæt i midten. Modstanderen får mere plads på kanterne.'],
      ['Normal bredde', 'Vi fordeler spillerne mellem midten og kanterne.'],
      ['Bred', 'Vi bruger begge kanter. Så er der længere mellem spillerne i midten.']
    ][width],
    mentality: [
      ['Bussen', 'Vi beskytter eget mål og får færre chancer.'],
      ['Forsigtig', 'Vi holder flere spillere tilbage for at hjælpe forsvaret.'],
      ['Balance', 'Vi vægter angreb og forsvar lige højt.'],
      ['Offensiv', 'Vi sender flere frem og giver plads til kontraangreb.'],
      ['Alt frem', 'Vi satser på at score og efterlader store huller bagude.']
    ][mentality+2],
    style: [
      ['Korte afleveringer', 'Vi spiller gennem flere fødder. Højt pres kan gøre det svært.'],
      ['Blandede afleveringer', 'Vi skifter mellem korte og lange bolde.'],
      ['Direkte spil', 'Vi spiller hurtigt frem og kan springe deres pres over.']
    ][style]
  };
  const [title, tip] = tips[focus];
  const points = FORMATIONS[formation].map(([pos,x,y]) => {
    if (pos === 'GK') return [50,119];
    const depth = (93-y)/74;
    return [50+(x-50)*(1+(width-1)*0.25)*0.83,
      115-depth*(81+(press-1)*13) - mentality*3.5 - (press-1)*4];
  });
  const slots = FORMATIONS[formation];
  const first = pos => slots.findIndex(s=>s[0]===pos);
  const central = pos => slots.reduce((best,[role,x],i) =>
    role === pos && Math.abs(x-50) < Math.abs(slots[best][1]-50) ? i : best,first(pos));
  const route = [[first('DF'),central('DF'),central('MF'),first('MF'),first('FW')],
    [first('DF'),central('MF'),10],[first('DF'),10]][style];
  const path = route.map(i=>points[i].join(',')).join(' ');
  const line = [77,56,29][press];
  return `<div class="tacSketch">
    <svg viewBox="0 0 100 130" aria-hidden="true">
      <g fill="none" stroke="#ffffff75"><rect x="3" y="3" width="94" height="124"/><path d="M3 65H97 M27 3V20H73V3 M27 127V110H73V127"/><circle cx="50" cy="65" r="13"/></g>
      ${focus==='press' ? `<path d="M4 ${line}h92v-16H4Z" fill="#ffcf3933"/><path d="M4 ${line}h92" stroke="#ffdc60" stroke-width="2" stroke-dasharray="5 3"/>` : ''}
      ${focus==='style' ? `<polyline points="${path}" fill="none" stroke="#ffdc60" stroke-width="2.5" stroke-dasharray="4 2"/>` : ''}
      ${points.map(([x,y],i)=>`<circle class="tacDot" cx="${x}" cy="${y}" r="4.3" stroke="#102b21" stroke-width="1.4" fill="${i?'white':'#ffdc60'}"/>`).join('')}
    </svg>
    <div role="status"><strong>${title}</strong><div>${tip}</div></div></div>`;
}
function showTactic(d) {
  const old = [...document.querySelectorAll('.tacDot')].map(dot=>[dot.cx.baseVal.value,dot.cy.baseVal.value]);
  U().tac[d.k] = +d.v;
  renderView(d.k);
  const current = document.querySelector('.tacSketch');
  const button = document.querySelector(`.tctl [data-k="${d.k}"][data-v="${d.v}"]`);
  button.focus({preventScroll:true});
  if (button.closest('.seg').previousElementSibling.getBoundingClientRect().top < current.getBoundingClientRect().bottom)
    button.scrollIntoView({block:'center'});
  if (current.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    current.querySelector('polyline')?.animate([{strokeDashoffset:24},{strokeDashoffset:0}],{duration:900});
    current.querySelectorAll('.tacDot').forEach((dot,i)=>{
      const x = old[i][0]-dot.cx.baseVal.value, y = old[i][1]-dot.cy.baseVal.value;
      if (x || y) dot.animate([{transform:`translate(${x}px,${y}px)`},{transform:'none'}],{duration:320,easing:'ease-out'});
    });
  }
}

function vTactics(focus) {
  const u = U(), slots = FORMATIONS[u.tac.formation];
  const capId = spPick('cap', u.xi.filter(x => x != null));
  const fixture = S.week > 0 && nextFix();
  const opponent = fixture && clubById(fixture.h === u.club ? fixture.a : fixture.h);
  const advice = opponent && PLANS[planAdvice(opponent)];
  const tok = (id, pos, key, extra = '', sd) => {
    const p = id != null ? P(id) : null;
    if (!p) return `<button class="tok empty ${SEL === key ? 'sel' : ''}" data-act="sel" data-k="${key}" ${extra}><i>+</i><span>Tom</span></button>`;
    const v = Math.round(ovrAs(p, pos || p.pos, pos ? sd : null)), nat = !pos || (p.pos === pos && sideFit(p, sd) === 1);
    return `<button class="tok ${SEL === key ? 'sel' : ''} ${nat ? '' : 'oop'} ${available(p) ? '' : 'na'}" data-act="sel" data-k="${key}" ${extra}><i>${face(p, 58)}${p.id === capId ? '<em class="arm" title="Anfører">A</em>' : ''}<b class="rt">${v}</b></i><span>${esc(p.ln)}</span>${p.fit < 70 ? '<em class="lowfit"></em>' : ''}</button>`;
  };
  const pitch = slots.map((s, i) => `<div class="slot${s[0] === 'GK' ? ' gk' : ''}" style="left:${s[1]}%;top:${s[2]}%">${tok(u.xi[i], s[0], 'x' + i, '', slotSide(s[1]))}<small>${roleOf(null, s[0], slotSide(s[1]))}</small></div>`).join('');
  const bench = u.bench.map((id, i) => tok(id, null, 'b' + i)).join('') + (u.bench.length < 7 ? tok(null, null, 'b' + u.bench.length) : '');
  const used = new Set([...u.xi, ...u.bench]);
  const selPos = SEL && SEL[0] === 'x' ? slots[+SEL.slice(1)][0] : null, selSide = selPos ? slotSide(slots[+SEL.slice(1)][1]) : null;
  const res = clubPlayers(u.club).filter(p => !used.has(p.id)).sort((a, b) => (selPos ? ovrAs(b, selPos, selSide) - ovrAs(a, selPos, selSide) : POS.indexOf(a.pos) - POS.indexOf(b.pos) || ovr(b) - ovr(a)));
  const seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="${u.tac[k] === v ? 'on' : ''}" data-act="tac" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
  const L = clubLineup(u.club), r = ratings(L.lineup, u.tac, u.fam);
  return `<div class="vhead"><h2>Taktik <small>${SEL ? 'Vælg nu, hvem der skal byttes ind' : 'Tryk på en starter for at vælge en afløser, eller træk for at bytte.'}</small></h2><div class="row"><button class="btn" data-act="autopick">Assistenten vælger</button></div></div>
  <div class="cols tac">
    <div>
      <div class="board"><div class="midline"></div>${pitch}</div>
      <h3>Bænk</h3><div class="benchrow">${bench}</div>
      <h3>Reserver <small>${matchMedia('(pointer:coarse)').matches ? 'hold fingeren på en reserve et øjeblik, og træk ham så ind' : 'træk en reserve ind på banen eller bænken'}</small></h3>
      <div class="reslist">${res.map(p => `<button class="rrow ${SEL === 'r' + p.id ? 'sel' : ''} ${available(p) ? '' : 'na'}" data-act="sel" data-k="r${p.id}"><span class="pos ${p.pos}">${roleOf(p)}</span><b>${esc(fullname(p))}</b>${statusTags(p)}<i>${Math.round(selPos ? ovrAs(p, selPos, selSide) : ovr(p))}</i></button>`).join('') || '<p class="muted">Alle er med i kamptruppen.</p>'}</div>
    </div>
    <div class="panel tctl">
      <label class="fld"><span>Formation</span><select id="formation" data-act="formation">${Object.keys(FORMATIONS).map(f => `<option ${f === u.tac.formation ? 'selected' : ''}>${f}</option>`).join('')}</select></label>
      <div class="fam"><span>Fortrolighed med ${u.tac.formation}</span>${bar(u.fam, 100)}<b>${Math.round(u.fam)} %</b></div>
      <div class="tacChoices">${tacticsSketch(u.tac,focus)}
      <h4>Mentalitet</h4>${seg('mentality', [[-2, 'Bussen'], [-1, 'Forsigtig'], [0, 'Balance'], [1, 'Offensiv'], [2, 'Alt frem']])}
      <h4>Pres</h4>${seg('press', [[0, 'Lavt'], [1, 'Mellem'], [2, 'Højt pres']])}
      <h4>Afleveringer</h4>${seg('style', [[0, 'Korte'], [1, 'Blandede'], [2, 'Direkte']])}
      <h4>Bredde</h4>${seg('width', [[0, 'Smal'], [1, 'Normal'], [2, 'Bred']])}
      </div>
      ${advice ? `<div class="coachTip"><strong>Assistentens råd mod ${esc(opponent.name)}</strong><b>${esc(advice.n)}</b> · ${esc(advice.d)}</div>` : ''}
      <details class="tMore"><summary>Anfører og dødbolde</summary>${rolesPanel()}</details>
      <div class="rat">${[['Angreb', r.att], ['Midtbane', r.mid], ['Forsvar', r.def]].map(([l, v]) => `<div><span>${l}</span>${bar(v - 30, 50)}<b>${Math.round(v)}</b></div>`).join('')}</div>
      <details class="tMore"><summary>Sådan virker taktikken</summary><p class="muted small">Offensiv mentalitet skaber flere chancer, men efterlader huller. Pres, afleveringer og bredde giver kun noget, når de rammer en svaghed hos modstanderen (se Taktiske fordele). Højt pres trætter benene. Hver formation har sin egen fortrolighed, og en ny starter lavt; træn Taktisk for at opbygge den.</p></details>
      ${(fx => { if (!fx) return ''; const o = clubById(fx.h === u.club ? fx.a : fx.h); return muCard(L, clubLineup(o.id), { adapt: true, note: `Mod næste modstander, ${esc(o.name)}.` }); })(nextFix())}
    </div></div>`;
}
/* the player behind a board key: x<slot> in the eleven, b<i> on the bench, r<id> in the reserves */
function tacGet(key) { const u = U(); return key[0] === 'x' ? u.xi[+key.slice(1)] : key[0] === 'b' ? u.bench[+key.slice(1)] : +key.slice(1); }
/* swap two places (dragging one onto the other) */
function tacSelect(k) {
  const u = U();
  if (!SEL) { SEL = k; return renderView(); }
  if (SEL === k) { SEL = null; return renderView(); }
  const get = tacGet;
  const set = (key, id) => { if (key[0] === 'x') u.xi[+key.slice(1)] = id; else if (key[0] === 'b') { const i = +key.slice(1); if (id == null) u.bench.splice(i, 1); else u.bench[i] = id; } };
  const a = SEL, b = k;
  if (a[0] === 'r' && b[0] === 'r') { SEL = k; return renderView(); }
  const ia = get(a), ib = get(b);
  const pa = ia != null ? P(ia) : null, pb = ib != null ? P(ib) : null;
  if ((a[0] !== 'r' && pb && !available(pb) && b[0] === 'r') || (b[0] !== 'r' && pa && !available(pa) && a[0] === 'r')) { toast('Den spiller er ikke til rådighed.'); SEL = null; return renderView(); }
  if (a[0] === 'r') set(b, ia); else if (b[0] === 'r') set(a, ib);
  else { set(a, ib ?? null); set(b, ia ?? null); }
  u.bench = u.bench.filter(x => x != null);
  SEL = null; renderView();
}
function setFormation(f) {
  const u = U(); if (f === u.tac.formation) return;
  u.famMap[u.tac.formation] = u.fam;
  const ids = u.xi.filter(x => x != null);
  u.tac.formation = f; u.fam = u.famMap[f] ?? 45; myClub().formation = f;
  const slots = FORMATIONS[f], left = new Set(ids), xi = [];
  slots.forEach((s, i) => { let best = null, bv = -1; for (const id of left) { const v = ovrAs(P(id), s[0], slotSide(s[1])); if (v > bv) { bv = v; best = id; } } xi[i] = best; if (best != null) left.delete(best); });
  u.xi = xi; fixLineup(); renderView();
}

/* ---------- training ---------- */
/* ---------- training cards ---------- */
let CSEL = null, CK = null, cardOrder = 'best', cardPosition = '';
const CARD_ICON = { attr: k => (ATTR_N[k] || k).slice(0, 3).toUpperCase(), wild: () => '★', fit: () => '⚡', mor: () => '♥', pot: () => '▲' };
function cardHTML(c, n, extra = '') {
  const t = CARD_T[c.t];
  return `<div class="tcard t${c.v} k-${c.t} ${extra}"><i>${TIER[c.v]}</i><u>${CARD_ICON[c.t](c.k || '')}</u><b>${t.val(c.v)}</b><span>${esc(t.n(c.k))}</span>${n > 1 ? `<em>×${n}</em>` : ''}</div>`;
}
function cardGroups() {
  const g = new Map();
  for (const c of myCards()) { const k = cardKey(c); g.has(k) ? g.get(k).n++ : g.set(k, { c, n: 1, key: k }); }
  const ord = { pot: 0, wild: 1, attr: 2, fit: 3, mor: 4 };
  return [...g.values()].sort((a, b) => b.c.v - a.c.v || ord[a.c.t] - ord[b.c.t] || (a.c.k || '').localeCompare(b.c.k || ''));
}
function cardPreview(c, p, k) {
  if (c.t === 'attr' || c.t === 'wild') {
    const from = p.a[k], o = ovr(p); p.a[k] = Math.min(20, from + c.v); const o2 = ovr(p); p.a[k] = from;
    return `${ATTR_N[k].slice(0, 3)} ${from}→<b>${Math.min(20, from + c.v)}</b> · NIV ${o}→<b>${o2}</b>`;
  }
  if (c.t === 'fit') return `Kondition ${Math.round(p.fit)} %→<b>${Math.min(100, Math.round(p.fit) + [30, 60, 100][c.v - 1])} %</b>`;
  if (c.t === 'mor') return `Moral ${Math.round(p.morale)}→<b>${Math.min(100, Math.round(p.morale) + [15, 30, 50][c.v - 1])}</b>`;
  return `Potentiale ${p.pot}→<b>${Math.min(99, p.pot + c.v * 2)}</b> · NIV ${ovr(p)}`;
}
function cardsPanel() {
  const G = cardGroups(), sel = G.find(g => g.key === CSEL);
  if (!sel) CSEL = null;
  const hand = G.map(g => `<button class="cslot ${g.key === CSEL ? 'on' : ''}" data-act="csel" data-k="${esc(g.key)}">${cardHTML(g.c, g.n)}${g.n >= 3 && g.c.v < 3 ? '<small class="cmb">3 kan lægges sammen</small>' : ''}</button>`).join('');
  let play = '';
  if (sel) {
    const c = sel.c;
    if (c.t === 'wild' && !CK) CK = 'pac';
    const k = c.t === 'wild' ? CK : c.k;
    const wild = c.t === 'wild' ? `<div class="seg sm">${Object.keys(ATTR_N).map(a => `<button class="${CK === a ? 'on' : ''}" data-act="cattr" data-v="${a}">${ATTR_N[a]}</button>`).join('')}</div>` : '';
    const orders = {best:'Anbefalet',age:'Yngste først',ovr:'Højeste niveau',pot:'Højeste potentiale',room:'Mest udviklingsplads',low:'Lavest nu',high:'Højest nu'};
    const rank = p => ({age:-p.age,ovr:ovr(p),pot:p.pot,room:p.pot-ovr(p),low:-cardValue(p,c,k),high:cardValue(p,c,k)})[cardOrder] || 0;
    const ps = clubPlayers(U().club).filter(p=>!cardPosition || p.pos===cardPosition).map(p => ({ p, rank:rank(p), b: cardBlock(c, p, k), w: k ? (W[p.pos][k] || 0) : 0 }))
      .sort((a, b) => (!!a.b - !!b.b) || b.rank - a.rank || b.w - a.w || (b.p.pot - ovr(b.p)) - (a.p.pot - ovr(a.p)));
    const rows = ps.map(({ p, b }) => `<li class="${b ? 'no' : ''}"><button class="cpv" data-act="cprev" data-id="${p.id}" title="Forhåndsvis ${esc(pname(p))}"><span class="fc lgf sm">${face(p, 52)}<span class="pos ${p.pos}" title="${roleLong(p)}">${roleOf(p)}</span></span><span class="nm"><b>${esc(pname(p))}</b><small>${p.age} år · NIV ${ovr(p)} · POT ${p.pot}</small></span></button>
      <span class="pv">${b ? esc(b) : cardPreview(c, p, k)}</span><button class="btn sm ghost" data-act="cprev" data-id="${p.id}">Se</button>${b ? '' : `<button class="btn sm go" data-act="cuse" data-id="${p.id}">Spil</button>`}</li>`).join('');
    play = `<section class="panel cplay"><div class="cphead">${cardHTML(c, 1, 'big')}<div><h3>Spil dette kort</h3>
      <p class="muted small">${c.t === 'attr' ? `Lægger til ${ATTR_N[c.k]}. Virker kun på spillere under deres potentiale.` : c.t === 'wild' ? 'Vælg evnen og derefter spilleren. Virker kun på spillere under deres potentiale.' : c.t === 'pot' ? 'Hæver en spillers loft, så egenskabskort virker på ham igen.' : c.t === 'fit' ? 'Øjeblikkelig restitution før en stor kamp.' : 'Løfter en spillers moral.'}</p>
      ${wild}${sel.n >= 3 && c.v < 3 ? `<button class="btn sm" data-act="ccomb">Læg 3 sammen til ${TIER[c.v + 1]}</button>` : ''}</div></div>
      <div class="row"><select id="cardOrder" aria-label="Sortér kortmodtagere">${Object.entries(orders).map(([v,n])=>`<option value="${v}" ${cardOrder===v?'selected':''}>${n}</option>`).join('')}</select>
      <select id="cardPosition" aria-label="Filtrér kortmodtagere">${Object.entries({'':'Alle positioner',GK:'Målmænd',DF:'Forsvar',MF:'Midtbane',FW:'Angreb'}).map(([v,n])=>`<option value="${v}" ${cardPosition===v?'selected':''}>${n}</option>`).join('')}</select></div>
      <ul class="cpl">${rows || '<li>Ingen spillere på denne position.</li>'}</ul></section>`;
  }
  return `<section class="panel cards"><h3>Træningskort <small>${myCards().length} på hånden</small></h3>
    <div class="row"><button class="btn sm" data-act="cardDuty" aria-pressed="${!!U().duties?.cards}">Assistenten fordeler kort · ${U().duties?.cards?'Til':'Fra'}</button>
    ${U().duties?.cards && G.length ? '<button class="btn sm go" data-act="cardNow">Fordel nu</button>' : ''}</div>
    ${U().duties?.cards ? '<p class="small muted">Efter næste kamp eller træningsuge bruger assistenten alle brugbare kort på egne spillere. Du får besked i indbakken.</p>' : ''}
    ${G.length ? `<div class="hand">${hand}</div>` : '<p class="muted">Ingen kort endnu. Træning og gode kampe kan give kort.</p>'}
    <details class="small muted"><summary>Sådan bruger du kortene</summary>Vælg et kort og derefter en spiller. Tre ens kort kan blive til ét på næste niveau. Du får højst ét kort efter en kamp, inklusive træning.</details></section>${play}`;
}
/* ---------- arcade juice: confetti and pop-ups ---------- */
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TIER_COL = ['#cd7f32', '#d5dbe3', '#ffd23f'];
let CONF = null;
function confetti(x, y, n = 90, cols = ['#ffd23f', '#ff5a36', '#3fbf7f', '#ffffff', '#38bdf8'], power = 1) {
  if (CALM) return;
  if (!CONF) {
    const cv = document.createElement('canvas'); cv.className = 'confetti'; document.body.appendChild(cv);
    CONF = { cv, g: cv.getContext('2d'), ps: [], raf: 0 };
  }
  const C = CONF, dpr = Math.min(2, devicePixelRatio || 1);
  if (C.cv.width !== innerWidth * dpr) { C.cv.width = innerWidth * dpr; C.cv.height = innerHeight * dpr; }
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = (5 + Math.random() * 9) * power;
    C.ps.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.5, w: 5 + Math.random() * 6, h: 3 + Math.random() * 5, c: cols[i % cols.length], life: 1, round: Math.random() < 0.25 });
  }
  if (C.raf) return;
  let last = performance.now();
  const step = now => {
    const dt = Math.min(0.033, (now - last) / 1000) * 60; last = now;
    const g = C.g; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight);
    C.ps = C.ps.filter(p => p.life > 0 && p.y < innerHeight + 20);
    for (const p of C.ps) {
      p.vy += 0.32 * dt; p.vx *= Math.pow(0.985, dt); p.vy *= Math.pow(0.985, dt); p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; p.life -= 0.006 * dt;
      g.save(); g.globalAlpha = Math.min(1, p.life * 2); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c;
      if (p.round) { g.beginPath(); g.arc(0, 0, p.h / 2 + 1, 0, 7); g.fill(); } else { const sq = Math.abs(Math.cos(p.r * 1.7)); g.fillRect(-p.w / 2, -p.h * sq / 2, p.w, p.h * sq + 0.5); }
      g.restore();
    }
    C.raf = C.ps.length ? requestAnimationFrame(step) : 0;
    if (!C.raf) g.clearRect(0, 0, innerWidth, innerHeight);
  };
  C.raf = requestAnimationFrame(step);
}
function popText(x, y, html, cls = '') {
  const e = document.createElement('div'); e.className = 'popt ' + cls; e.innerHTML = html;
  e.style.left = clamp(x, Math.min(150, innerWidth / 2), innerWidth - Math.min(150, innerWidth / 2)) + 'px'; e.style.top = y + 'px'; document.body.appendChild(e);
  setTimeout(() => e.remove(), 1600);
}
function celebrateTitle(kind,title,season,after) {
  reward({gold:true,tag:['Divisionsmester','Pokalvinder','International mester'][kind],
    art:`<span class="titleCup">${trophyIcon(kind)}</span>`,title,profile:myClub().name,
    detail:'Sæson '+season,footer:'Nyt trofæ i dit trofæskab',after});
}
function welcomePlayer(p,tag,footer) {
  reward({title:fullname(p),tag,footer,detail:myClub().name,
    art:`<span class="welcomeFace">${face(p,98)}${crest(myClub(),40)}</span>`,
    profile:`${roleOf(p)} · ${p.age} år · NIV ${ovr(p)}`});
}
function reward({title,tag,art,profile,from,to,max,detail,footer,small=false,gold=false,after}) {
  document.querySelector('.reward')?.click();
  const el=document.createElement('button'), colors=kit(true);
  el.type='button';
  el.className='reward'+(small?' quick':'')+(gold?' golden':'');
  el.style.setProperty('--club',colors[0]);
  if(!profile){
    el.style.setProperty('--start',from/max);
    el.style.setProperty('--end',to/max);
  }
  el.innerHTML=`<span class="rewardCard"><span class="rewardArt">${art}</span>
    <span class="rewardTag">${esc(tag)}</span><strong>${esc(title)}</strong>
    ${profile ? `<span class="welcomeStats">${esc(profile)}</span>` : `<span class="rewardScore">${from.toLocaleString('da-DK')} → <b>${to.toLocaleString('da-DK')}</b><em>+${(to-from).toLocaleString('da-DK')}</em></span>
    <span class="rewardTrack"><i></i></span>`}
    <span class="rewardDetail">${esc(detail)}</span>
    <small>${esc(footer)}</small></span>`;
  document.body.appendChild(el);
  const old=document.activeElement;
  el.focus({preventScroll:true});
  const stop=SFX.reward(!small,gold);
  if(!small || gold)confetti(innerWidth/2,innerHeight*.45,55,[...colors.slice(0,2),'#ffdf67','#ceff49'],.75);
  const timer=setTimeout(()=>el.click(),small?(gold?1450:1050):2400);
  el.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();el.click();}};
  el.onclick=()=>{
    clearTimeout(timer);
    stop?.();
    el.remove();
    if(old?.isConnected)old.focus({preventScroll:true});
    after?.();
  };
  return el;
}
function academyReward(from) {
  const to=from+1, w=academyDates(to).find(x=>!academyDates(from).includes(x));
  reward({title:'Ungdomsakademi',tag:to===5?'Højeste niveau':'Akademiet er udbygget',art:academyArt(to,kit(true)[0]),
    from,to,max:5,gold:to===5,detail:`Ekstra talentbesøg i uge ${w}${S.week>=w?' fra næste sæson':''}`,
    footer:'Bedre talenter · '+(to===5?'Maksimalt niveau':'Næste niveau '+money(ACADEMY_COST[to]))});
}
function cardValue(p,c,k){
  if(c.t==='fit')return Math.round(p.fit);
  if(c.t==='mor')return Math.round(p.morale);
  if(c.t==='pot')return p.pot;
  return p.a[k];
}
function cardReward(p,c,k,from,before){
  const to=cardValue(p,c,k), now=ovr(p);
  const gold=Math.floor(now/10)>Math.floor(before/10);
  const stat=({fit:'Kondition',mor:'Moral',pot:'Potentiale'})[c.t]||ATTR_N[k];
  const max=c.t==='pot'?99:['fit','mor'].includes(c.t)?100:20;
  const el=reward({tag:gold?'Ny milepæl':stat,title:fullname(p),art:face(p,76),from,to,max,small:true,gold,
    detail:stat+' · '+to+' af '+max, footer:'Niveau '+now});
  if(!CALM && now>before){
    const start=performance.now();
    function count(t){
      if(!el.isConnected)return;
      const progress=clamp((t-start)/550,0,1);
      el.querySelector('small').textContent='Niveau '+before+' → '+Math.round(before+progress*(now-before));
      if(progress<1)requestAnimationFrame(count);
    }
    requestAnimationFrame(count);
  }
}
function revealCards(after) {
  if(U().newStand){
    delete U().newStand;
    const cap=myClub().cap;
    return reward({title:'Ny tribune',tag:'Stadion er udvidet',art:crest(myClub(),64),
      from:cap-2500,to:cap,max:cap,detail:'Flere pladser til fansene',footer:myClub().name,after:()=>revealCards(after)});
  }
  const u = U(), L = u.newCards || []; u.newCards = [];
  if (!L.length) return after && after();
  REVEAL_AFTER = after || null;
  modal(`<h2>Nye kort</h2><div class="reveal">${L.map((c, i) => `<div class="rv" style="animation-delay:${Math.min(i * 0.18, 1.8)}s">${cardHTML(c, 1)}<small>${esc(c.why)}</small></div>`).join('')}</div>
    <div class="mact"><button class="btn" data-act="rvdone">Senere</button><button class="btn go" data-act="rvplay">Spil kort</button></div>`, true);
  const best = Math.max(...L.map(c => c.v)), at = Math.min((L.length - 1) * 0.18, 1.8) * 1000 + 450;
  setTimeout(() => confetti(innerWidth / 2, innerHeight * 0.4, best === 3 ? 160 : 60 + L.length * 10, best === 3 ? ['#ffd23f', '#fff3b0', '#ffffff', '#ff5a36'] : undefined, best === 3 ? 1.3 : 0.9), at);
}
let REVEAL_AFTER = null;

function vTraining() {
  const u = U(), st = u.staff;
  const cards = Object.entries(FOCUS).map(([k, [l, d]]) => `<button class="fcard ${u.train.focus === k ? 'on' : ''}" data-act="focus" data-k="${k}"><b>${l}</b><span>${d}</span></button>`).join('');
  const dev = u.devLog.slice(0, 14).map(d => { const p = P(d.pid); return p ? `<li class="${d.up ? 'up' : 'down'}"><b>${esc(pname(p))}</b> ${ATTR_N[d.k]} ${d.up ? '↑' : '↓'} ${d.v} <small>S${d.s} uge ${d.w}</small></li>` : ''; }).join('');
  const tired = clubPlayers(u.club).sort((a, b) => a.fit - b.fit).slice(0, 8).map(p => `<li><span>${esc(pname(p))}</span>${bar(p.fit, 100, p.fit < 70 ? 'warn' : '')}<b>${Math.round(p.fit)} %</b></li>`).join('');
  return `<div class="vhead"><h2>Træning <small>Gælder hver uge</small></h2><button class="btn go" data-act="practice">Træningsbane</button></div>
  ${cardsPanel()}
  <div class="cols tr"><div><h3>Fokus</h3><div class="fgrid">${cards}</div>
    <h3>Intensitet</h3><div class="seg">${['Let', 'Normal', 'Hård'].map((l, i) => `<button class="${u.train.int === i ? 'on' : ''}" data-act="int" data-v="${i}">${l}</button>`).join('')}</div>
    <p class="muted small">Fokus påvirker typen af træningskort. Hård træning giver oftere kort og opbygger fortrolighed hurtigere, men koster kondition og giver flere skader. Spillerne udvikler sig også lidt af sig selv, og spillere over 30 går langsomt tilbage.</p>
    <h3>Trænerstab</h3><ul class="kv">${['attack', 'defence', 'fitness', 'physio'].map(r => `<li><span>${STAFF_ROLES[r][0]}</span>${bar(st[r].r)}<b>${st[r].r}</b></li>`).join('')}</ul></div>
    <div><section class="panel"><h3>Seneste udvikling</h3><ul class="dev">${dev || '<li class="muted">Intet endnu. Udviklingen vises her uge for uge.</li>'}</ul></section>
    <section class="panel"><h3>Laveste kondition</h3><ul class="kv">${tired}</ul></section></div></div>`;
}

/* ---------- transfers ---------- */
/* one row of the transfer list; the watch list uses the same rows */
const TF_HEAD = '<thead><tr><th>Pos.</th><th>Spiller</th><th>Alder</th><th>Niveau</th><th>Potentiale</th><th>Udbudspris</th><th></th></tr></thead>';
function tfRow(p, f = fuzz(p)) {
  const u = U();
  return `<tr><td><span class="pos ${p.pos}" title="${roleLong(p)}">${roleOf(p)}</span></td>
    <td class="nm click" data-act="player" data-id="${p.id}"><span class="fc">${face(p, 50)}</span><b>${esc(fullname(p))}</b>${p.listed ? ' <span class="tag lst">Til salg</span>' : ''}<small>${p.club != null ? esc(clubById(p.club).name) : 'Klubløs'}</small></td>
    <td class="num">${p.age}</td><td class="num nw"><b>${f.lo === f.hi ? f.lo : f.lo + '–' + f.hi}</b></td><td class="pot">${stars(potStars(p))}</td>
    <td class="num nw">${priceLabel(p,f)}</td>
    <td class="acts nw">${f.k < 100 ? `<button class="btn sm" data-act="scout" data-id="${p.id}" ${u.scoutQ.includes(p.id) ? 'disabled' : ''}>${u.scoutQ.includes(p.id) ? 'Spejdes' : 'Spejd'}</button>` : '<span class="muted small">Spejdet</span>'}<button class="btn sm go" data-act="player" data-id="${p.id}">Profil</button></td></tr>`;
}
function vTransfers() {
  const u = U();
  let list = Object.values(S.players).filter(p => !isMine(p) && !(p.loan && p.loan.from === u.club));
  if (TF.loan) list = list.filter(p => p.club != null && !clubById(p.club).country && !p.loan && (p.age <= 23 || squadRank(p) > NEED[p.pos]));
  if (TF.free) list = list.filter(p => p.club == null);
  if (TF.pos) list = list.filter(p => p.pos === TF.pos);
  if (TF.age) list = list.filter(p => p.age <= TF.age);
  if (TF.max) list = list.filter(p => marketPrice(p,fuzz(p)) <= TF.max);
  if (TF.q) { const q = TF.q.toLowerCase(); list = list.filter(p => fullname(p).toLowerCase().includes(q) || (p.club != null && clubById(p.club).name.toLowerCase().includes(q))); }
  list = list.map(p => ({ p, f: fuzz(p) })).sort((a, b) => (b.f.lo + b.f.hi) - (a.f.lo + a.f.hi));
  const total = list.length; list = list.slice(0, TF.n);
  const rows = list.map(({ p, f }) => tfRow(p, f)).join('');
  const q = u.scoutQ.map(id => { const p = P(id); return p ? `<li><span>${esc(pname(p))}</span>${bar(knowledge(p), 100)}<button class="btn sm ghost" data-act="unscout" data-id="${id}">Stop</button></li>` : ''; }).join('');
  const listed = clubPlayers(u.club).filter(p => p.listed).map(p => `<li><span>${esc(pname(p))}</span><b>${money(value(p))}</b><button class="btn sm ghost" data-act="list" data-id="${p.id}">Fjern</button></li>`).join('');
  return `<div class="vhead"><h2>Transfers <small>Saldo ${money(myClub().balance)}</small></h2>
    <div class="row"><span class="muted small">${total} fund · ca. betyder skøn</span>${TF.pos||TF.q||TF.age||TF.max||TF.loan||TF.free?'<button class="btn sm" data-act="tfreset">Nulstil filtre</button>':''}</div></div>
  ${searchPanel()}<div class="filters">
    <select id="tf-pos" data-act="tf" data-k="pos"><option value="">Alle positioner</option>${POS.map(p => `<option value="${p}" ${TF.pos === p ? 'selected' : ''}>${POS_LONG[p]}</option>`).join('')}</select>
    <select id="tf-max" data-act="tf" data-k="max"><option value="0">Alle priser</option>${[50e3, 100e3, 250e3, 500e3, 1e6, 2e6].map(v => `<option value="${v}" ${TF.max === v ? 'selected' : ''}>Op til ${money(v)}</option>`).join('')}</select>
    <select id="tf-age" data-act="tf" data-k="age"><option value="0">Alle aldre</option>${[21, 24, 28, 32].map(v => `<option value="${v}" ${TF.age === v ? 'selected' : ''}>${v} år eller yngre</option>`).join('')}</select>
    <input id="tf-q" aria-label="Søg efter navn eller klub" placeholder="Søg…" value="${esc(TF.q)}">
    <label class="chk"><input type="checkbox" id="tf-free" data-act="tf" data-k="free" ${TF.free ? 'checked' : ''}> Kun klubløse</label>
    <label class="chk"><input type="checkbox" id="tf-loan" data-act="tf" data-k="loan" ${TF.loan ? 'checked' : ''}> Lejeemner</label>
  </div>
  <div class="cols trn"><div class="scroll"><table class="tbl stack">${TF_HEAD}<tbody>${rows || '<tr><td colspan="7" class="muted">Ingen spillere passer.</td></tr>'}</tbody></table>${total > list.length ? `<div class="more"><button class="btn ghost" data-act="tfmore">Vis flere</button><small class="muted">Viser ${list.length} af ${total}</small></div>` : total > TF_STEP ? `<p class="more muted small">Alle ${total} vises.</p>` : ''}</div>
  <div><section class="panel"><h3>Spejdning <small>${esc(u.staff.scout.fn + ' ' + u.staff.scout.ln)} · ${u.staff.scout.r}/20</small></h3><ul class="kv">${q || '<li class="muted">Ingen opgaver. Spejdede spillere viser præcist niveau og udbudspris.</li>'}</ul></section>
  <section class="panel"><h3>Din transferliste</h3><ul class="kv">${listed || '<li class="muted">Ingen til salg. Spillere på listen tiltrækker bud inden for en uge eller to.</li>'}</ul></section>${loansPanel()}</div></div>`;
}

/* ---------- staff ---------- */
function vStaff() {
  const u = U();
  const cur = Object.entries(STAFF_ROLES).map(([r, [l, d]]) => { const s = u.staff[r]; return `<tr><td><b>${l}</b><small>${d}</small></td><td class="nm"><span class="fc">${face(s, 50)}</span>${esc(s.fn + ' ' + s.ln)}<small>${s.age} år</small></td><td class="nw">${bar(s.r)} <b>${s.r}</b></td><td class="num nw">${money(s.wage)}</td></tr>`; }).join('');
  const mk = S.staffMarket.slice().sort((a, b) => Object.keys(STAFF_ROLES).indexOf(a.role) - Object.keys(STAFF_ROLES).indexOf(b.role) || b.r - a.r).map(s => {
    const cmp = s.r - u.staff[s.role].r;
    return `<tr><td>${STAFF_ROLES[s.role][0]}</td><td class="nm"><span class="fc">${faceSVG(s, 34, '#8a94a6', '#ffffff')}</span>${esc(s.fn + ' ' + s.ln)}<small>${s.age} år</small></td><td class="nw">${bar(s.r)} <b>${s.r}</b> <span class="${cmp > 0 ? 'pos-d' : 'neg-d'}">${cmp > 0 ? '+' : ''}${cmp}</span></td><td class="num nw">${money(s.wage)}</td><td><button class="btn sm ${cmp > 0 ? 'go' : ''}" data-act="hire" data-id="${s.id}">Ansæt</button></td></tr>`;
  }).join('');
  return `<div class="vhead"><h2>Stab <small>${money(staffBill())}/uge</small></h2></div>
  <section class="panel"><h3>Assistentens stil · ${staffStyle(u.staff.assistant).name}</h3><p>${staffStyle(u.staff.assistant).text}</p><button class="btn sm" data-act="duties">Delegér opgaver</button></section>
  <div class="scroll"><table class="tbl stack"><thead><tr><th>Rolle</th><th>Navn</th><th>Evne</th><th>Løn</th></tr></thead><tbody>${cur}</tbody></table></div>
  <h3>Ledige</h3><p class="muted small">At erstatte nogen koster seks ugers løn i kompensation. Listen fornyes hver sommer.</p>
  <div class="scroll"><table class="tbl stack"><thead><tr><th>Rolle</th><th>Navn</th><th>Evne</th><th>Løn</th><th></th></tr></thead><tbody>${mk}</tbody></table></div>`;
}

/* ---------- league ---------- */
function leagueRules() {
  const n = divSize(), r = firstPhase();
  if (!isSplit()) return `${r} runder, hjemme og ude.`;
  const tail = `Efter ${r} runder deles tabellen: de øverste ${n / 2} og de nederste ${n / 2} møder hinanden hjemme og ude igen (${n - 2} runder mere) og beholder deres point. Ingen kan kravle ud af deres halvdel.`;
  return S.split ? tail : `${r} runder hjemme og ude. ` + tail;
}
const leagueTabs = d => `<div class="seg">${[1, 2].map(x => `<button class="${d === x ? 'on' : ''}" data-act="ldiv" data-v="${x}">${x}. division</button>`).join('')}<button class="${d === 'cup' ? 'on' : ''}" data-act="ldiv" data-v="cup">${esc(cupName())}</button></div>`;
/* the cup: every round's ties, ours highlighted, the next date, past winners */
function vCup() {
  ensureCup();
  const cu = S.cup, me = S.u.club, run = cupRun();
  const tie = f => { const w = f.hg != null ? cupWinner(f) : null, nm = id => `<span class="${w === id ? 'w' : w != null ? 'l' : ''}">${clink(clubById(id))}<small>${clubById(id).div}. div.</small></span>`;
    return `<li class="${f.h === me || f.a === me ? 'me' : ''}">${nm(f.h)}<b>${f.hg != null ? f.hg + '–' + f.ag : '–'}${f.pens ? `<small>${f.pens[0]}–${f.pens[1]} str.</small>` : f.et ? '<small>e.f.</small>' : ''}</b>${nm(f.a)}</li>`; };
  const rounds = cu ? cu.rounds.map((r, k) => `<section class="panel"><h3>${esc(cu.names[k])} <small>uge ${cu.weeks[k]}${r.done ? '' : S.week > cu.weeks[k] ? '' : ' · skal spilles'}</small></h3><ul class="fx cupfx">${r.ties.map(tie).join('')}</ul>${k === 0 && cu.byes.length ? `<p class="muted small">Direkte videre til ${esc(cupDef(cu.names[1]))}: ${cu.byes.map(id => esc(clubById(id).short)).join(', ')}</p>` : ''}</section>`).reverse().join('') : '';
  const next = cu ? cu.weeks.map((w, k) => !cu.rounds[k] ? `<li>${esc(cu.names[k])}<b>uge ${w}</b></li>` : '').join('') : '';
  const hist = S.history.filter(h => h.cup).slice(-6).reverse().map(h => `<li>Sæson ${h.season}: ${esc(h.cup)}</li>`).join('');
  const tro = (S.u.trophies || []).filter(t => t.t === cupName()).length;
  return `<div class="vhead"><h2>${esc(cupName())}</h2>${leagueTabs('cup')}</div>
  <div>${internationalPanel()}</div><div class="cols lg"><div>${rounds || '<p class="muted">Lodtrækningen er ikke foretaget endnu.</p>'}</div>
  <div><section class="panel"><h3>Vores pokaleventyr</h3><p>${esc(run || 'Ikke begyndt')}${cu && cu.winner != null ? `<br>Vinder: <b>${esc(clubById(cu.winner).name)}</b>` : ''}</p>
    <p class="muted small">Én kamp pr. opgør, spillet midt i ugen før ugens ligakamp. Mindre klubber får hjemmebane mod større. Uafgjort efter 90 minutter betyder forlænget spilletid og derefter straffespark. Finalen spilles på neutral bane. Præmiepengene stiger for hver runde.${tro ? ` Vi har vundet den ${tro} gang${tro > 1 ? 'e' : ''}.` : ''}</p></section>
    ${next ? `<section class="panel"><h3>Kommende runder</h3><ul class="kv">${next}</ul></section>` : ''}
    ${hist ? `<section class="panel"><h3>Tidligere vindere</h3><ul class="news">${hist}</ul></section>` : ''}</div></div>`;
}
function vLeague() {
  const c = myClub(); const d = LDIV ?? c.div;
  if (d === 'cup') return vCup();
  const t = table(d);
  const half = S.split && S.split[d] ? t.length / 2 : 0;
  const rows = t.map((r, i) => { const cl = clubById(r.id); const zone = d === 1 ? (i === 0 ? 'champ' : i >= t.length - 2 ? 'rel' : '') : (i < 2 ? 'promo' : ''); const gh = half && (i === 0 || i === half) ? `<tr class="grp"><td colspan="9">${groupName(d, i === 0)}</td></tr>` : ''; return gh + `<tr class="${r.id === c.id ? 'me' : ''} ${zone}"><td class="num">${i + 1}</td><td class="nm">${crest(cl, 18)} ${clink(cl)}</td><td class="num">${r.p}</td><td class="num">${r.w}</td><td class="num">${r.d}</td><td class="num">${r.l}</td><td class="num">${r.gf - r.ga > 0 ? '+' : ''}${r.gf - r.ga}</td><td class="num"><b>${r.pts}</b></td><td class="frm">${r.form.slice(-5).map(x => `<i class="${x}">${FORM_N[x]}</i>`).join('')}</td></tr>`; }).join('');
  const wk = clamp(S.week || 1, 1, seasonWeeks());
  const show = [wk - 1, wk].filter(w => w >= 1 && w <= seasonWeeks() && S.fixtures[d][w - 1]);
  const fx = show.map(w => `<h4>Uge ${w}</h4><ul class="fx">${S.fixtures[d][w - 1].map(f => `<li class="${f.h === c.id || f.a === c.id ? 'me' : ''}"><span>${clink(clubById(f.h))}</span><b>${f.hg != null ? f.hg + '–' + f.ag : '–'}</b><span>${clink(clubById(f.a))}</span></li>`).join('')}</ul>`).join('');
  const ts = topScorers(d).map(p => `<li><span>${plink(p)} <small>${clink(clubById(p.club), esc(clubById(p.club).short))}</small></span><b>${p.gls}</b></li>`).join('');
  const hist = S.history.slice(-5).reverse().map(h => `<li>Sæson ${h.season}: ${esc(h.champ1)} (1. div.), ${esc(h.champ2)} (2. div.)</li>`).join('');
  return `<div class="vhead"><h2>${d}. division</h2>${leagueTabs(d)}</div>
  <div>${internationalPanel()}</div><div class="cols lg"><div><div class="scroll"><table class="tbl league"><thead><tr><th>#</th><th>Klub</th><th title="Kampe">K</th><th title="Vundne">V</th><th title="Uafgjorte">U</th><th title="Tabte">T</th><th title="Målforskel">MF</th><th>Point</th><th>Form</th></tr></thead><tbody>${rows}</tbody></table></div>
  <p class="muted small">${d === 1 ? 'De to nederste rykker ned.' : 'De to øverste rykker op.'} ${leagueRules()}</p></div>
  <div><section class="panel"><h3>Kampprogram</h3>${fx}</section><section class="panel"><h3>Topscorere</h3><ul class="kv">${ts || '<li class="muted">Ingen mål endnu.</li>'}</ul></section>${hist ? `<section class="panel"><h3>Mestre</h3><ul class="news">${hist}</ul></section>` : ''}</div></div>`;
}

/* ---------- club ---------- */
function vClub() {
  const c = myClub(), u = U();
  const last = u.ledger.filter(r => r.items.length).slice(-1)[0];
  const items = last ? last.items.map(i => `<li><span>${esc(i.label)}</span><b class="${i.amt < 0 ? 'neg' : 'posv'}">${money(i.amt)}</b></li>`).join('') : '<li class="muted">Ingen posteringer endnu.</li>';
  const att = attendance(c, u.ticket);
  const hist = u.seasons.map(s => `<li>Sæson ${s.season}: nr. ${s.pos} i ${s.div}. division ${s.met ? '✓' : '✗'}</li>`).join('');
  return `<div class="vhead"><h2>${esc(c.name)} <small>Omdømme ${c.rep}</small></h2></div>
  ${clubHonours(c)}<div class="cols club"><div>
    <section class="panel"><h3>Bestyrelsen</h3><div class="conf"><div class="meter"><i style="left:${u.conf}%"></i></div><b>${confLabel(u.conf)}</b></div>
      <p>Målsætning: at <b>${esc(objectiveText(u.objective))}</b>. ${S.week ? 'Lige nu nr. ' + posOf(c.id) + '.' : ''}</p>
      <p class="muted small">Tilliden følger resultaterne i forhold til forventningerne, placeringen og saldoen. Slipper den op, er du færdig.</p></section>
    ${budgetForecast()}<section class="panel"><h3>Saldo over tid</h3><div class="fig spark"><svg id="balsvg"></svg></div></section>
    <section class="panel"><h3>Sidste uge${last ? ` <small>S${last.s} ${last.w ? 'uge ' + last.w : 'opstart'}</small>` : ''}</h3><ul class="kv money">${items}</ul></section>
  </div><div>
    <section class="panel"><h3>Ugentlige udgifter og indtægter</h3><ul class="kv money"><li><span>Spillerløn</span><b>${money(wageBill())}</b></li><li><span>Stabsløn</span><b>${money(staffBill())}</b></li><li><span>Stadiondrift</span><b>${money(stadiumWeekly(c))}</b></li><li><span>Ungdomsakademi</span><b>${money(academyUpkeep(academyLv()))}</b></li><li><span>Sponsorater</span><b class="posv">${money(sponsorWeekly(c))}</b></li></ul></section>
    <section class="panel"><h3>Stadion</h3><p>Kapacitet <b>${c.cap.toLocaleString('da-DK')}</b>${u.expand ? ` · udvidelsen er klar om ${u.expand} uger` : ''}</p>
      <div class="ticket"><span>Billetpris</span><button class="btn sm" data-act="ticket" data-v="-2">−</button><b>${money(u.ticket)}</b><button class="btn sm" data-act="ticket" data-v="2">+</button></div>
      <p class="muted small">Forventet tilskuertal ${att.toLocaleString('da-DK')} (${Math.round(att / c.cap * 100)} % fyldt), omkring ${money(att * u.ticket * 0.45)} pr. hjemmekamp efter udgifter.</p>
      <button class="btn" data-act="expand" ${u.expand ? 'disabled' : ''}>Byg 2.500 pladser mere (${money(1.5e6)}, 8 uger)</button><p class="muted small">De nye pladser koster ${money(2500 * SEAT_COST)} mere i drift om ugen, også når de er tomme.</p></section>
    ${academyPanel()}
    ${kitPanel(c)}
    <section class="panel"><h3>Karriere</h3><ul class="news">${hist || '<li class="muted">Første sæson i jobbet.</li>'}</ul></section>
    ${backupPanel()}
  </div></div>`;
}
/* the academy: its level, the youth coach, this summer's intake and the club's teenagers */
function academyPanel() {
  const u = U(), lv = academyLv(), yc = u.staff.youth, I = u.intake, cost = ACADEMY_COST[lv];
  const kids = clubPlayers(u.club).filter(p => p.age <= 19).sort((a, b) => youthEst(b) - youthEst(a));
  return `<section class="panel acad" id="academy"><h3>Ungdomsakademi <small>niveau ${lv} af 5</small></h3>
    <button class="btn" data-act="visitAcademy">${academyArt(lv,kit(true)[0])}<span>${FACILITIES[lv-1][0]}<br>Se klubanlæg ›</span></button>
    ${youthPanel(kids)}<p><span class="lvl">${'■'.repeat(lv)}<i>${'■'.repeat(5 - lv)}</i></span> Ungdomstræner ${esc(yc.fn + ' ' + yc.ln)} (${yc.r}) · drift ${money(academyUpkeep(lv))} om ugen</p>
    <p class="muted small">${lv===1?'Ét optag ved sæsonstart.':'Sæsonstart og talentbesøg i uge '+academyDates().join(', ')+'.'} ${I?'':academyNext()+'.'}</p>
    ${I?`<p>${I.extra?'Talentbesøg til og med uge '+I.until:'Sæsonens ungdomsoptag'} · ${I.signed.length} af ${I.places} kontrakter brugt. <button class="btn sm go" data-act="intake">Mød talenterne</button></p>`:''}
    ${kids.length ? `<ul class="kv">${kids.slice(0, 6).map(p => `<li><span><button class="lnk" data-act="player" data-id="${p.id}">${esc(pname(p))}</button> <small>${p.age} · ${roleOf(p)}</small></span><b title="Ungdomstrænerens bud på hans potentiale">${stars(clamp(Math.round((youthEst(p) - 40) / 10), 1, 5))}</b></li>`).join('')}</ul>` : '<p class="muted small">Ingen teenagere i truppen.</p>'}
    ${lv < 5 ? `<button class="btn" data-act="acadup">Udbyg til niveau ${lv + 1} (${money(cost)})</button><p class="muted small">Næste niveau giver et ekstra talentbesøg i uge ${academyDates(lv+1).find(w=>!academyDates().includes(w))}, bedre talenter og hurtigere udvikling til og med 19 år. Drift ${money(academyUpkeep(lv+1))} om ugen.</p>` : '<p class="muted small">Et akademi i topklasse.</p>'}</section>`;
}
/* meeting the intake: each prospect with the youth coach's view, and a contract to offer or withdraw */
// Keep the reveal out of saves and avoid replaying it on every selection.
const seenIntakes=new WeakSet();
function intakeModal() {
  const u = U(), I = u.intake; if (!I) return toast('Intet ungdomsoptag venter.');
  const left = I.places - I.signed.length, yc = u.staff.youth;
  const reveal=!seenIntakes.has(I) && !I.signed.length;
  seenIntakes.add(I);
  const card = (p,i) => { const on = I.signed.includes(p.id), est = youthEst(p), st = clamp(Math.round((est - 40) / 10), 1, 5);
    return `<li style="--delay:${i*85}ms" class="ycard ${on ? 'on' : ''}"><span class="fc lgf sm">${face(p, 60)}</span><div><b>${esc(fullname(p))}</b><small>${p.age} · ${roleOf(p)} · ${p.trait ? esc(TRAIT_N[p.trait]) : 'Stabil'}</small>
      <span class="yst"><em>${stars(st)}</em> NIV ${ovr(p)}${p.golden && yc.r >= 12 ? ' <i class="gold">Guldtalent</i>' : ''}</span><q>${esc(youthVerdict(p))}</q></div>
      <div class="yactions">${!I.extra && !on && (myClub().prospects||[]).length<3?`<button class="btn sm" data-act="reserveKid" data-id="${p.id}" title="Ingen kontrakt endnu: han træner videre på talentholdet, og du kan give ham kontrakt senere">Bliv på talenthold</button>`:''}
      ${on && I.extra ? '<b>Kontrakt underskrevet</b>' : on ? `<button class="btn sm" data-act="youthun" data-id="${p.id}">Træk tilbage</button>` : `<button class="btn sm go" data-act="youthsign" data-id="${p.id}" ${left ? '' : 'disabled'}>Skriv kontrakt</button>`}</div></li>`; };
  modal(`<div class="yBanner" style="--club:${kit(true)[0]}">${crest(myClub(),42)}<div><b>${esc(myClub().name)} · Sæson ${I.s}</b>
    <h2>${I.extra?'Talentbesøg':'Ungdomsoptag'} · ${I.ps.length} ${I.ps.length===1?'talent':'talenter'}</h2></div></div>
    ${I.extra&&!left?'<p>Du har brugt kontraktpladsen for dette besøg.</p>':I.extra?`<p>Vælg senest i uge <b>${I.until}</b>. Du kan underskrive én bindende treårig kontrakt til ${money(I.ps[0]?.wage||100+academyLv()*40)} om ugen.</p>`: `
    <p class="lead">Ungdomstræner ${esc(yc.fn + ' ' + yc.ln)} har ${I.ps.length} talenter til dig. Du kan tilbyde <b>${I.places}</b> af dem en treårig ungdomskontrakt (${money(I.ps[0] ? I.ps[0].wage : 0)} om ugen); <b>${left}</b> plads${left === 1 ? '' : 'er'} tilbage. Resten forlader klubben, når sæsonen starter.</p>`}
    <p class="muted small">Stjernerne er hans bud på hver spillers potentiale: jo bedre ungdomstræner (${yc.r}/20), jo tættere på sandheden.</p>
    ${I.extra?'':`<p>Du kan også beholde op til tre på talentholdet til og med 19 år. De træner selv og kan få kontrakt efter opstarten. Du finder dem under Trup og Kontor → Ungdomsakademi.${(myClub().prospects||[]).length?` <b>På talentholdet nu: ${myClub().prospects.map(p=>esc(pname(p))).join(', ')}.</b>`:''}</p>`}<ul class="yintake">${I.ps.map(card).join('')}</ul>
    <div class="row end"><button class="btn go" data-act="close">Færdig</button></div>`,false,reveal?'yReveal':'');
}
/* the kit editor: your shirt, its pattern, shorts and socks. Seen on the pitch in both match views. */
const KIT_COLS = ['#c8102e', '#e2231a', '#8b1e2d', '#f26a21', '#ffd400', '#f2c200', '#2f8f3a', '#0b6b3a', '#7fd3f7', '#38bdf8', '#1d6fb8', '#14213d', '#5b2a86', '#ffffff', '#1a1a1a', '#8a94a6'];
function kitPanel(c) {
  const k = clubKit(c), cur = { c1: k[0], c2: k[1], sh: k[3], so: k[4] };
  const row = (key, label) => `<div class="kitrow"><span>${label}</span><div class="kitsw">${KIT_COLS.map(x => `<button class="swc${cur[key].toLowerCase() === x ? ' on' : ''}" style="background:${x}" data-act="kitc" data-k="${key}" data-v="${x}" title="${x}" aria-label="${label} ${x}"></button>`).join('')}</div></div>`;
  return `<section class="panel kitp"><h3>Spilledragt <small>hjemmebanedragt</small></h3>
    <div class="kited"><div class="kitpic">${kitSVG(k, 118, 'ked')}</div><div class="kitopts">
      <div class="kitrow"><span>Mønster</span><div class="pats">${KIT_PATS.map(([v, l]) => `<button class="btn sm${k[2] === v ? ' on' : ''}" data-act="kitp" data-v="${v}">${l}</button>`).join('')}</div></div>
      ${row('c1', 'Trøje')}${row('c2', 'Anden farve')}${row('sh', 'Shorts')}${row('so', 'Strømper')}
    </div></div>
    <div class="row"><button class="btn ghost sm" data-act="kitreset">Tilbage til klubfarverne</button><span class="muted small">Dine spillere bærer den i begge kampvisninger. Udeholdet skifter, hvis farverne ligner hinanden.</span></div></section>`;
}
function drawBalance() {
  const s = document.getElementById('balsvg'); if (!s) return;
  const draw = () => {
    if (!S || !S.u || !s.isConnected) { drawBalance.ro && drawBalance.ro.disconnect(); return; }
    const W = s.clientWidth, H = s.clientHeight, d = U().balHist; if (!W || d.length < 1) return;
    const vs = d.map(x => x.b), mn = Math.min(0, ...vs), mx = Math.max(...vs) || 1;
    const X = i => 8 + (d.length > 1 ? i / (d.length - 1) : 0.5) * (W - 100), Y = v => 10 + (1 - (v - mn) / (mx - mn || 1)) * (H - 30);
    const pts = d.map((x, i) => `${X(i).toFixed(1)},${Y(x.b).toFixed(1)}`).join(' ');
    s.innerHTML = `<polygon points="${X(0)},${Y(mn)} ${pts} ${X(d.length - 1)},${Y(mn)}" fill="var(--g2)" opacity=".18"/><polyline points="${pts}" fill="none" stroke="var(--g2)" stroke-width="2.5"/>${mn < 0 ? `<line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--line)"/>` : ''}<circle cx="${X(d.length - 1)}" cy="${Y(vs[vs.length - 1])}" r="4" fill="var(--acc)"/><text x="${X(d.length - 1) + 8}" y="${Y(vs[vs.length - 1]) + 5}" fill="var(--ink)" font-size="14">${money(vs[vs.length - 1])}</text>`;
  };
  draw(); if (drawBalance.ro) drawBalance.ro.disconnect(); drawBalance.ro = new ResizeObserver(draw); drawBalance.ro.observe(s);
}

/* ---------- pre-match ---------- */
function vPrematch() {
  const c = myClub(), u = U(), fx = nextFix();
  const home = fx.h === c.id, o = clubById(home ? fx.a : fx.h);
  const changed = fixLineup();
  const Lu = clubLineup(c.id), Lo = clubLineup(o.id), Lo2 = muOpp(Lu, Lo), mu = muMods(matchups(Lu, Lo2), 0);
  const ru = muApply(ratings(Lu.lineup, u.tac, u.fam), mu.u), ro = muApply(ratings(Lo.lineup, Lo2.tac, Lo.fam), mu.o);
  const err = (20 - u.staff.assistant.r) * 0.5;
  const est = v => v + ((o.id * 13 + S.week * 7) % 11 - 5) / 5 * err;
  const cmp = [['Angreb', ru.att, est(ro.att)], ['Midtbane', ru.mid, est(ro.mid)], ['Forsvar', ru.def, est(ro.def)]];
  const diff = (ru.att + ru.mid + ru.def) - (est(ro.att) + est(ro.mid) + est(ro.def));
  const tip = diff > 6 ? `Vi er stærkest på papiret. En offensiv tilgang burde skabe chancer.` : diff < -6 ? `De er det bedste hold på papiret. Jeg ville stå kompakt og udnytte vores øjeblikke.` : `Det ser jævnbyrdigt ud. Nøglesituationerne afgør den her.`;
  const ot = table(o.div), tr = ot.find(r => r.id === o.id);
  const star = Lo.lineup.slice().sort((a, b) => ovr(b.p) - ovr(a.p))[0];
  const warn = [];
  const slots = FORMATIONS[u.tac.formation];
  u.xi.forEach((id, i) => { const p = P(id); if (!p) warn.push(`Pladsen som ${POS_N[slots[i][0]]} er tom.`); else { if (p.fit < 65) warn.push(`${pname(p)} har kun ${Math.round(p.fit)} % kondition.`); { const sd = slotSide(slots[i][1]); if (p.pos !== slots[i][0] || sideFit(p, sd) < 1) warn.push(`${pname(p)} spiller uden for sin position (${roleOf(p)} som ${roleOf(p, slots[i][0], sd)}).`); } } });
  if (changed.length) warn.unshift('Startopstillingen er ændret, fordi nogle spillere ikke kan spille.');
  const row = (l, a, b) => `<div class="cmp"><b>${Math.round(a)}</b><div class="cbar"><i class="us" style="width:${a / (a + b) * 100}%"></i></div><b>${Math.round(b)}</b><span>${l}</span></div>`;
  const first = home ? c : o, second = home ? o : c;
  // our side carries the manager: avatar and name under the club name
  const tname = t => t === c ? `<span class="tside"><b>${clink(t)}</b><button class="mgrtag" data-act="manager">${mgrFace(30)}<small>${esc(U().name)}</small></button></span>` : `<b>${clink(t)}</b>`;
  const competition = fx.intl!=null ? intLabel(fx) : fx.cup ? cupName() + ' · ' + cupRoundName(fx.rd) : c.div + '. division';
  const wx = WEATHER[weatherFor(fx)];
  const mentality = ['Bussen','Forsigtig','Balance','Offensiv','Alt frem'][u.tac.mentality + 2];
  const status = warn.find(w => w.includes('tom.')) || warn.find(w => w.includes('kondition')) || warn[0];
  const back = `<button class="btn" data-act="dayPage" data-v="">‹ Kampdag</button>`;
  const page = $('#view').dataset.detail;
  if (!page) return `<div class="day">
    <header><button class="btn" data-act="nav" data-v="home">‹ Klubben</button><strong>Touchline</strong><span>Uge ${S.week}</span></header>
    <section class="matchup"><strong>${rivalry(fx)?'Rivalopgør · ':''}${esc(competition)} · ${fx.neutral ? 'Neutral bane' : home ? 'Hjemmebane' : 'Udebane'}</strong>
      <div class="teams">${crest(first,74)}${tname(first)}<i>VS</i>${tname(second)}${crest(second,74)}</div></section>
    <div class="duo"><section class="panel"><h2>Dit hold</h2><b>${u.tac.formation} · ${mentality}</b>
      <p>${status ? esc(status) : 'Alle 11 er klar til kamp.'}</p>
      <button class="btn" data-act="dayPage" data-v="team">Se hold og taktik ›</button></section>
      ${dayAdvice(fx,o)}</div>
    <footer><button class="btn" data-act="dayPage" data-v="more">Flere valg ›</button><em></em>
      <button class="btn kickMode ${u.duties?.auto?'go':''}" data-act="kickoff" data-quick="1">Hurtig kamp<small>Assistenten spiller chancerne</small></button>
      <button class="btn kickMode ${u.duties?.auto?'':'go'}" data-act="kickoff">Spil kamp →<small>Du spiller chancerne i 3D</small></button></footer></div>`;
  if (page === 'team') return `<div class="prematch"><div class="row">${back}
    <button class="btn go" data-act="nav" data-v="tactics">Ændr hold og taktik</button></div>
    <section class="panel"><h3>Dit hold <small>${u.tac.formation} · ${['Bussen', 'Forsigtig', 'Balance', 'Offensiv', 'Alt frem'][u.tac.mentality + 2]}</small></h3>
      <ul class="xi">${u.xi.map((id, i) => { const p = P(id); return p ? `<li><span class="pos ${slots[i][0]}">${POS_N[slots[i][0]]}</span><span>${esc(pname(p))}</span>${bar(p.fit, 100, p.fit < 70 ? 'warn' : '')}</li>` : ''; }).join('')}</ul>
      ${warn.length ? `<ul class="warn">${warn.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}
    </section></div>
`;
  return `<div class="prematch">${back}
    <section class="panel"><h3>Kampindstillinger · ${wx.icon} ${wx.name}</h3>
    <div class="pmopts"><div class="diffrow"><span>Sværhedsgrad</span>${diffPicker('pdiff', diffKey())}</div></div>
    <p>I hurtig kamp tager assistenten nøglesituationerne.</p></section>
    <div class="cols pm">${opponentPanel(fx,o)}
    <section class="panel"><h3>Assistentens rapport <small>${esc(u.staff.assistant.fn + ' ' + u.staff.assistant.ln)}</small></h3>
      <div class="cmps">${cmp.map(x => row(...x)).join('')}</div>
      <p>“${tip}”</p>

      <p class="muted small">${esc(o.name)}: ${tr && tr.p ? 'nr. ' + (ot.indexOf(tr) + 1) + ', ' + tr.pts + ' point' : 'ingen kampe endnu'} · formentlig ${esc(o.formation)} · form ${tr && tr.form.length ? formTxt(tr.form.slice(-5)) : 'ukendt'}</p></section>
    </div>
    ${muCard(Lu, Lo, { adapt: true, note: 'Fordelene regnes ud fra begge holds opstilling, spillere og taktik, og de er med i assistentens tal ovenfor. Modstanderen tilpasser sig ved kampstart og i pausen.' })}
    ${back}</div>`;

}

/* ---------- match screen ---------- */
/* The assistant can take over the rest of a match: chances are then played automatically. */
function matchOptions() {
  if (!M || MO || M.phase!=='run') return;
  clearTimeout(MT);
  M.phase='pause';
  renderMUI();
  const panel=$('#mpanel');
  panel.hidden=false;
  panel.innerHTML=`<section class="pbox matchOptions"><div class="row"><h2>Kampen er sat på pause</h2>
    <button class="btn go" data-act="resume">Tilbage til kampen</button></div>
    <div class="row"><button class="btn${oppRepPref() ? ' on' : ''}" data-act="oprepset" aria-pressed="${oppRepPref()}" title="Vis en kort genudsendelse, når modstanderen scorer">Deres mål: ${oppRepPref() ? 'genudsendelse' : 'spring over'}</button><button class="btn${SFX.on ? ' on' : ''}" data-act="sound" aria-pressed="${SFX.on}" title="Publikum, spark og fløjt">Lyd: ${SFX.on ? 'til' : 'fra'}</button></div>
    <details><summary>Sådan styrer du spillerne</summary>${rulesControls()}</details>
    <div class="row"><button class="btn ghost" data-act="leaveMatch">Gem kampen og gå til hovedmenuen</button></div></section>`;
}
function massistBtn() { const on = !!U().auto; return `<button class="btn massist${on ? ' on' : ''}" data-act="massist" aria-pressed="${on}" title="${on ? 'Spil selv chancerne igen' : 'Assistenten afvikler resten af kampens chancer for dig'}"><small>Chancer · ${on?'Assistenten':'Du spiller'}</small>${on?'Tag selv over':'Lad assistenten spille'}</button>`; }
function renderMatch() {
  const c = myClub(), o = oppClub(), H = M.home ? c : o, A = M.home ? o : c;
  document.getElementById('matchroot').innerHTML = `<section class="match" id="match">
    <div class="sbar"><div class="tm">${crest(H, 34)}<b>${esc(H.name)}</b></div><div class="sc"><b id="score">0 – 0</b><span id="clock">0′</span></div><div class="tm r"><b>${esc(A.name)}</b>${crest(A, 34)}</div></div>
    <div class="mgrid"><div class="pw live" id="pw"><div id="mdash" class="mdash" aria-live="off"></div><div class="cvwrap"><canvas id="mcv" aria-label="Bane"></canvas></div><div id="mflash"></div><div id="mpre" class="mpre" hidden></div><div id="mui"></div></div>
    <aside class="mside"><div class="mctl"><div class="seg" id="spd" role="group" aria-label="Kamphastighed">${SPEED_N.map((l, i) => `<button data-act="speed" data-v="${i}" class="${M.speed === i ? 'on' : ''}" title="Kamphastighed ${l}">${l}</button>`).join('')}</div><button class="btn go" data-act="mpause">Pause · Hold og taktik</button>
      <button class="btn" data-act="matchOptions">Indstillinger</button>${massistBtn()}</div>
    <ol id="feed" class="feed"></ol></aside></div>
    <div id="mpanel" class="mpanel" hidden></div></section>`;
  document.body.classList.add('inmatch');
  setupCanvas(); renderScore(); renderFeed(); renderMUI(); renderClock();
}
function renderScore() { const e = document.getElementById('score'); if (e && M) e.textContent = M.home ? `${M.g.u} – ${M.g.o}` : `${M.g.o} – ${M.g.u}`; renderStats(); }
function renderClock() { const e = document.getElementById('clock'); if (e && M) e.textContent = M.phase === 'so' ? 'Straffe' : clockTxt(); if (!MO) drawMoment(); renderStats(); }
/* the heads-up card shown over the stats for a moment before a highlight */
const PRE = { go: null, t: 0 };
function showPre(kind, text, ms, done) {
  const el = document.getElementById('mpre');
  if (!el) return done();
  const label = { open: 'Nøglesituation', fk: 'Frispark', corner: 'Hjørnespark' }[kind];
  el.innerHTML = `<div class="prec"><span class="prek">${label} · ${clockMin()}′</span><p>${esc(text)}</p><div class="prebar"><i style="animation-duration:${ms}ms"></i></div><button class="btn go" data-act="prego">Tag kontrol nu</button></div>`;
  el.hidden = false;
  const go = () => { if (PRE.go !== go) return; clearTimeout(PRE.t); PRE.go = null; el.hidden = true; el.innerHTML = ''; done(); };
  PRE.go = go; clearTimeout(PRE.t); PRE.t = setTimeout(go, ms);
}

/* ---------- live stats screen (shown whenever play is simulated) ---------- */
function renderStats() {
  const pw = document.getElementById('pw'), e = document.getElementById('mdash');
  if (!pw || !e || !M) return;
  pw.classList.toggle('live', !MO);
  const mt = document.getElementById('match'); if (mt) mt.classList.toggle('mom', !!MO);
  if (MO) return;
  e.innerHTML = dashHTML();
}
function teamCol(k) { const c = k[0]; return lum(c) < 0.16 ? (lum(k[1]) < 0.16 ? '#9aa8a0' : k[1]) : c; }
function dashHTML() {
  const st = M.st, c = myClub(), o = oppClub(), hm = M.home;
  const T = { h: hm ? 'u' : 'o', a: hm ? 'o' : 'u' };
  const name = { u: c.short, o: o.short }, col = { u: teamCol(kit(true)), o: teamCol(kit(false)) };
  const pct = (a, b) => a + b ? Math.round(a / (a + b) * 100) : 50;
  const H_ = T.h, A_ = T.a;
  // possession
  const pH = pct(st.poss[H_], st.poss[A_]);
  const half = st.half.map(h => h.u + h.o ? pct(h[H_], h[A_]) : null);
  const swatch = s => `<i class="sw" style="background:${col[s]}"></i>`;
  const poss = `<section class="dcard dposs"><h4>Boldbesiddelse</h4>
    <div class="ptop"><div>${swatch(H_)}<span>${esc(name[H_])}</span><b>${pH} %</b></div><div class="r"><b>${100 - pH} %</b><span>${esc(name[A_])}</span>${swatch(A_)}</div></div>
    <div class="split" role="img" aria-label="Boldbesiddelse ${esc(name[H_])} ${pH} %, ${esc(name[A_])} ${100 - pH} %"><i style="width:${pH}%;background:${col[H_]}"></i><i style="width:${100 - pH}%;background:${col[A_]}"></i></div>
    <p class="dsub">${half[0] != null ? `1. halvleg ${half[0]} %` : ''}${half[1] != null ? ` · 2. halvleg ${half[1]} %` : ''} <span class="muted">(${esc(name[H_])})</span></p></section>`;
  // territory: 6 x 3 grid, our goal on the left, we attack to the right
  const tot = st.grid.reduce((a, b) => a + b, 0) || 1, mx = Math.max(...st.grid, 1);
  const W = 300, Hh = 190, cw = W / 6, ch = Hh / 3;
  let cells = '';
  st.grid.forEach((v, i) => { const col6 = Math.floor(i / 3), ln = i % 3, a = v / mx;
    cells += `<rect x="${col6 * cw + 1}" y="${ln * ch + 1}" width="${cw - 2}" height="${ch - 2}" rx="2" fill="#ffffff" fill-opacity="${(0.03 + a * 0.5).toFixed(2)}"><title>${Math.round(v / tot * 100)} % af tiden her</title></rect>`; });
  const thirds = [0, 1, 2].map(t => Math.round((st.grid.slice(t * 6, t * 6 + 6).reduce((a, b) => a + b, 0)) / tot * 100));
  const lanes = [0, 1, 2].map(l => Math.round(st.grid.filter((_, i) => i % 3 === l).reduce((a, b) => a + b, 0) / tot * 100));
  const lines = `<g fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.5"><rect x="1" y="1" width="${W - 2}" height="${Hh - 2}" rx="3"/><line x1="${W / 2}" y1="1" x2="${W / 2}" y2="${Hh - 1}"/><circle cx="${W / 2}" cy="${Hh / 2}" r="22"/><rect x="1" y="${Hh / 2 - 46}" width="45" height="92"/><rect x="${W - 46}" y="${Hh / 2 - 46}" width="45" height="92"/></g>`;
  const third = `<section class="dcard dterr"><h4>Hvor bolden har været <small>${swatch('u')}${esc(name.u)} angriber →</small></h4>
    <div class="terr"><svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Territorium: vores tredjedel ${thirds[0]} %, midten ${thirds[1]} %, deres tredjedel ${thirds[2]} %"><rect width="${W}" height="${Hh}" rx="4" fill="#17603b"/>${cells}${lines}</svg>
    <ul class="lanes"><li><b>${lanes[0]} %</b>Venstre</li><li><b>${lanes[1]} %</b>Midten</li><li><b>${lanes[2]} %</b>Højre</li></ul></div>
    <ul class="thirds"><li><b>${thirds[0]} %</b>Vores tredjedel</li><li><b>${thirds[1]} %</b>Midten</li><li><b>${thirds[2]} %</b>Deres tredjedel</li></ul></section>`;
  // stat rows
  const row = (l, a, b, fmt = v => v) => { const s = pct(a, b), none = !(a + b);
    return `<li><b>${fmt(a)}</b><span>${l}</span><b>${fmt(b)}</b><div class="split thin"><i style="width:${s}%;background:${none ? '#2c4a3a' : col[H_]}"></i><i style="width:${100 - s}%;background:${none ? '#2c4a3a' : col[A_]}"></i></div></li>`; };
  const acc = s => st.pass[s] ? Math.round(st.passOk[s] / st.pass[s] * 100) : 0;
  const rows = [row('Skud', st.shots[H_], st.shots[A_]), row('På mål', st.on[H_], st.on[A_]), row('Forventede mål (xG)', st.xg[H_], st.xg[A_], v => dec(v)),
    row('Afleveringer', st.pass[H_], st.pass[A_]), row('Afleveringspræcision', acc(H_), acc(A_), v => v + ' %'), row('Hjørnespark', st.corners[H_], st.corners[A_]),
    row('Frispark imod', st.fouls[H_], st.fouls[A_]), row('Offside', st.offside[H_], st.offside[A_]), row('Gule kort', st.yel[H_], st.yel[A_])];
  if (st.red.u + st.red.o) rows.push(row('Røde kort', st.red[H_], st.red[A_]));
  const table = `<section class="dcard dtab"><h4><span>${swatch(H_)}${esc(name[H_])}</span><span>${esc(name[A_])}${swatch(A_)}</span></h4><ul class="srows">${rows.join('')}</ul></section>`;
  // momentum: pressure per minute (time in the final third plus shots), three-minute rolling sum, home up and away down
  const n = Math.max(90, M.min), mw = 560, mh = 96, mid = mh / 2, bw = mw / n;
  const roll = (i, s) => { let v = 0; for (let k = i - 1; k <= i + 1; k++) if (st.mo[k]) v += st.mo[k][s]; return v; };
  let bars = '', peak = 6;
  for (let i = 0; i < st.mo.length; i++) peak = Math.max(peak, roll(i, 'u'), roll(i, 'o'));
  for (let i = 0; i < st.mo.length; i++) {
    const vh = roll(i, H_), va = roll(i, A_), x = i * bw + 0.5, w = Math.max(1, bw - 1.5);
    const hh = vh / peak * (mid - 6), ha = va / peak * (mid - 6);
    bars += `<g><title>${i + 1}′ · pres ${esc(name[H_])} ${vh}, ${esc(name[A_])} ${va}</title><rect x="${x}" y="${mid - hh}" width="${w}" height="${hh}" fill="${col[H_]}"/><rect x="${x}" y="${mid}" width="${w}" height="${ha}" fill="${col[A_]}"/><rect x="${x}" y="0" width="${bw}" height="${mh}" fill="transparent"/></g>`;
  }
  const goals = M.ev.map(g => { const up = g.s === H_, x = (g.min - 0.5) * bw; return `<g><title>${g.min}′ mål, ${esc(pname(P(g.p)))} (${esc(name[g.s])})</title><circle cx="${x}" cy="${up ? 7 : mh - 7}" r="5" fill="#fff" stroke="#09130e" stroke-width="2"/></g>`; }).join('');
  const ticks = [0, 15, 30, 45, 60, 75, 90].map(t => `<text x="${Math.min(mw - 8, Math.max(8, t * bw))}" y="${mh + 14}" text-anchor="middle">${t}′</text>`).join('');
  const mom = `<section class="dcard dmom"><h4>Momentum <small>hvem trykker hvem tilbage, minut for minut</small></h4>
    <div class="leg"><span>${swatch(H_)}${esc(name[H_])} ↑</span><span>${swatch(A_)}${esc(name[A_])} ↓</span><span><i class="gdot"></i>Mål</span></div>
    <svg viewBox="0 0 ${mw} ${mh + 18}" class="msvg" role="img" aria-label="Momentumgraf"><line x1="0" y1="${mid}" x2="${mw}" y2="${mid}" stroke="rgba(255,255,255,.25)"/><line x1="${45 * bw}" y1="0" x2="${45 * bw}" y2="${mh}" stroke="rgba(255,255,255,.2)"/>${bars}${goals}<line x1="${M.min * bw}" y1="0" x2="${M.min * bw}" y2="${mh}" stroke="#ffd23f" stroke-width="1.5"/>${ticks}</svg></section>`;
  return `<div class="dhead"><b>Live-statistik</b><span>${M.phase === 'ht' ? 'Pause' : M.phase === 'ft' ? 'Slutfløjt' : M.phase === 'so' ? 'Straffespark' : clockTxt()}</span></div><div class="dgrid"><div class="dcol">${poss}${third}${mom}</div>${table}</div>`;
}
function renderFeed() { const e = document.getElementById('feed'); if (!e || !M) return; e.innerHTML = M.log.slice(0, 40).map(l => `<li class="${l.cls}"><i>${l.m}′</i>${esc(l.t)}</li>`).join(''); }
function renderMUI() {
  const e = document.getElementById('mui'); if (!e || !M) return;
  if (!MO) { e.innerHTML = `<p class="hint">${M.phase === 'run' ? (U().auto?'Assistenten spiller dine chancer.':'Du tager selv over ved næste chance.') : M.phase === 'ht' ? 'Pause.' : M.phase === 'ft' ? 'Slutfløjt.' : 'Sat på pause.'}</p>`; return; }
  if (MO.type === 'rep') { e.innerHTML = `<p class="hint">Genudsendelse. <button class="btn sm" data-act="oprepskip">Spring over</button></p>`; return; }
  if (MO.type === 'hl') {
    if (!H) { e.innerHTML = ''; return; }
    const c = H.ball.owner;
    const help = {
      open: 'Tryk på en medspiller for at aflevere til ham. Tryk på græsset for at spille i rummet, og træk en medspiller hen til den gule ring. Til skud og indlæg trækker du baglæns fra manden med bolden (eller et vilkårligt sted på græsset): bolden går den modsatte vej, og pilen viser kraften, der er fuld allerede efter et kort træk. Slip, og tryk så på den store bold dér, hvor du vil ramme den: nedenunder løfter den, toppen holder den lav, siderne skruer den. Træk ud over fuld kraft for at drible, og skub ind igen for at stoppe og sigte. Dribl mellem stolperne for at løbe bolden i mål. Træk i en medspiller for at tegne hans løb. Tiden står stille, mens du sigter.',
      fk: 'Tryk på en medspiller for at aflevere. Træk baglæns fra bolden for at sigte mod målet (eller en medspiller), og tryk så på bolden dér, hvor du vil ramme den: nedenunder løfter den over muren, siden skruer den.',
      corner: 'Træk hvor som helst for at sigte hjørnesparket, og tryk så på bolden: nedenunder løfter et indlæg ind, gennem midten spiller den kort langs jorden. Træk i medspillere for at bestemme deres løb. Mens indlægget er i luften, trækker du fra modtageren for et hovedstød.',
      pen: 'Træk baglæns fra bolden mod dit hjørne (et længere træk sparker hårdere), og tryk så på bolden: lavt holder den nede, nedenunder løfter den. Målmanden gætter på en side.'
    }[H.kind] + ' Drej kameraet med én finger uden for cirklen, to fingre, højre museknap eller Q og E.';
    e.innerHTML = `<div class="momhead">${c ? `<b>${esc(fullname(c.p))}</b> har bolden` : H.over ? '&nbsp;' : 'Bolden er i spil'}${H.note ? ` <span class="acts-left">${esc(H.note)}</span>` : ''}</div><p class="hint">${help}</p>`;
  }
}
function renderPanel() {
  const e = document.getElementById('mpanel'); if (!e || !M) return;
  queueMicrotask(() => saveLive(true)); // once the change that opened or redrew the panel is complete
  e.hidden = false;
  if (M.phase === 'ft') {
    const rows = Object.entries(M.played.u).map(([id, pos]) => ({ p: P(+id), pos, r: M.rat[id] })).filter(x => x.p).sort((a, b) => POS.indexOf(a.pos) - POS.indexOf(b.pos));
    const best = rows.slice().sort((a, b) => b.r - a.r)[0];
    const knockout=M.fix.cup && M.fix.group==null;
    const res = M.fix.intl!=null && M.fix.neutral ? ((M.pens ? M.pens.u>M.pens.o : M.g.u>M.g.o) ? "Pokalen er vores!" : "Tabt finale") : M.pens ? (M.pens.u > M.pens.o ? 'Videre efter straffespark' : 'Ude efter straffespark') : M.g.u > M.g.o ? (knockout ? 'Videre' : 'Sejr') : M.g.u === M.g.o ? 'Uafgjort' : knockout ? 'Slået ud' : 'Nederlag';
    e.innerHTML = `<div class="pbox finalScore"><h2>${res}: ${esc(scoreText())}${M.pens ? ` <small>(${M.pens.u}–${M.pens.o} i straffesparkskonkurrencen)</small>` : M.et ? ' <small>efter forlænget spilletid</small>' : ''}</h2>
      <div class="resultBody"><p>${M.ev.map(x => `${esc(pname(P(x.p)))} ${x.min}′${x.s === 'o' ? ' (' + esc(oppClub().short) + ')' : ''}`).join(' · ') || 'Ingen mål.'}</p>
      <div class="scroll"><table class="tbl compact"><thead><tr><th>Pos.</th><th>Spiller</th><th>Kondition</th><th>Karakter</th></tr></thead><tbody>${rows.map(x => `<tr class="${x === best ? 'me' : ''}"><td><span class="pos ${x.pos}">${POS_N[x.pos]}</span></td><td>${esc(pname(x.p))}${M.inj[x.p.id] ? ' <span class="tag inj">Skadet</span>' : ''}${M.yc[x.p.id] === 2 ? ' <span class="tag ban">Rødt</span>' : M.yc[x.p.id] ? ' <span class="tag ctr">Gult</span>' : ''}</td><td>${bar(M.fit[x.p.id], 100)}</td><td class="num"><b>${dec(x.r)}</b></td></tr>`).join('')}</tbody></table></div>
      </div><div class="row end"><button class="btn" data-act="analysis">Kampanalyse</button>${(M.reels || []).length && reelsOK() ? `<button class="btn" data-act="hlights">▶ Se målene (${M.reels.length})</button>` : ''}<button class="btn go big" data-act="finish">Tilbage til klubben →</button></div></div>`;
    return;
  }
  if (M.phase === 'so') { e.innerHTML = soPanel(); return; }
  const subOK = M.subs.u < 5 && M.bench.u.length;
  const onp = M.on.u.map(x => `<button class="rrow ${M.forceSub === x.id ? 'na' : ''}" data-act="msub" data-id="${x.id}"><span class="pos ${x.pos}">${POS_N[x.pos]}</span><b>${esc(pname(P(x.id)))}</b>${M.yc[x.id] ? '<span class="tag ctr">G</span>' : ''}<i>${Math.round(M.fit[x.id])} %</i></button>`).join('');
  const bn = M.bench.u.map(id => `<button class="rrow ${subOK ? '' : 'na'}" data-act="min" data-id="${id}"><span class="pos ${P(id).pos}">${POS_N[P(id).pos]}</span><b>${esc(pname(P(id)))}</b><i>${Math.round(ovr(P(id)))}</i></button>`).join('');
  const seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="${M.tac.u[k] === v ? 'on' : ''}" data-act="mtac" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
  const talk = M.phase === 'ht' && !M.talk ? `<div class="talk"><h3><span class="mgrav sm">${mgrFace(34)}</span>Peptalk <small>Assistenten foreslår: ${{ praise: 'ros', encourage: 'opmuntring', demand: 'kræv mere', hairdryer: 'hårtørreren' }[M.adv || (M.adv = talkAdvice())]}</small></h3><div class="opts four">${[['praise', 'Ros dem'], ['encourage', 'Opmuntr'], ['demand', 'Kræv mere'], ['hairdryer', 'Hårtørreren']].map(([k, l]) => `<button class="opt" data-act="talk" data-k="${k}"><b>${l}</b></button>`).join('')}</div></div>` : '';
  const title = M.phase === 'ht' ? 'Pause' : M.phase === 'et' ? 'Forlænget spilletid' : M.forceSub ? 'Skade: foretag en udskiftning' : 'Hold og taktik';
  const go = `<button class="btn go big" data-act="resume" ${M.forceSub ? 'disabled' : ''}>${M.phase === 'ht' ? 'Start 2. halvleg' : M.phase === 'et' ? 'Start forlænget spilletid' : 'Tilbage til kampen'}</button>`;
  // one screen, no page scroll: heading and the way back on top, then players, bench and tactics side by side
  e.innerHTML = `<div class="pbox live"><div class="phd"><h2>${title} <small>${esc(scoreText())} · ${5-M.subs.u} skift tilbage</small></h2>${go}</div>${talk}${subPanel()}
    <div class="pcols"><div class="pcol"><h3>På banen <small class="mfhint">energi i procent</small></h3>${mFormation()}<div class="reslist onlist">${onp}</div></div>
    <div class="pcol"><h3>Bænk <small>${subOK ? (matchMedia('(pointer:coarse)').matches ? 'hold og træk ind over den, der skal ud' : 'træk ind over den, der skal ud') : 'ingen udskiftninger tilbage'}</small></h3><div class="reslist">${bn}</div></div>
    <div class="pcol ptac"><div class="tgrid"><div><h4>Mentalitet</h4>${seg('mentality', [[-2, 'Bussen'], [-1, 'Forsigtig'], [0, 'Balance'], [1, 'Offensiv'], [2, 'Alt frem']])}</div>
      <div><h4>Pres</h4>${seg('press', [[0, 'Lavt'], [1, 'Mellem'], [2, 'Højt pres']])}</div>
      <div><h4>Afleveringer</h4>${seg('style', [[0, 'Korte'], [1, 'Blandede'], [2, 'Direkte']])}</div>
      <div><h4>Bredde</h4>${seg('width', [[0, 'Smal'], [1, 'Normal'], [2, 'Bred']])}</div></div>
    ${muCard(muSide('u'), muSide('o'), { note: M.phase === 'ht' ? '' : `${esc(oppClub().name)} kan ændre deres spil i pausen.` })}${muBrief()}</div></div></div>`;
}
/* our eleven in their formation, each with today's energy; on big screens it replaces the list. Dragging a bench
   player onto a man still makes the substitution. */
function mFormation() {
  const slots = FORMATIONS[U().tac.formation] || [], ys = {};
  const toks = M.on.u.map((x, i) => {
    let sx = x.sx, sy = x.sy;
    if (sx == null) { const s = slots.find(t => t[0] === x.pos) || ['', 50, 50]; sx = s[1]; sy = s[2]; }
    const p = P(x.id), f = Math.round(M.fit[x.id] ?? p.fit), cls = f >= 75 ? 'eg' : f >= 58 ? 'ew' : 'eb';
    return `<button class="mtok ${M.forceSub === x.id ? 'na' : ''}" data-act="msub" data-id="${x.id}" style="left:${sx}%;top:${x.pos === 'GK' ? 90 : clamp(10 + (sy - 19) * 58 / 59, 8, 70)}%" title="${esc(fullname(p))} · ${roleLong(p)} · ${f} % energi">
      <i>${face(p, 40)}${M.yc[x.id] ? '<em class="yc"></em>' : ''}</i><b>${esc(p.ln)}</b><span class="en ${cls}"><s style="width:${clamp(f, 0, 100)}%"></s><u>${f} %</u></span></button>`;
  }).join('');
  return `<div class="mform"><div class="mfl"></div><div class="mfb"></div>${toks}</div>`;
}
/* the tactical advantages in one line of labels, for short screens where the full card does not fit */
function muBrief() {
  const list = matchups(muSide('u'), muSide('o'));
  return `<div class="mubrief"><h4>Taktiske fordele</h4>${list.length ? list.map(x => `<span class="${x.s === 'u' ? 'good' : 'bad'}">${esc(x.n)} <b>${esc(muEffect(x, true))}</b></span>`).join('') : '<span>Ingen</span>'}</div>`;
}
/* during the match a tap shows the player, with how he is doing today instead of the club's actions */
function mShowPlayer(id) {
  const on = M.on.u.some(x => x.id === id);
  showPlayer(id, `<span class="muted">${on ? `I kampen: ${Math.round(M.fit[id])} % kondition · karakter ${dec(M.rat[id] ?? 6)}` : `På bænken · ${Math.round(M.fit[id] ?? P(id).fit)} % kondition`}</span><button class="btn" data-act="close">Luk</button>`);
}
/* a substitution from dragging a bench player onto one on the pitch (or the other way round) */
function mDragSub(a, b) {
  const pick = act => [a, b].find(e => e.dataset.act === act);
  const out = pick('msub'), inn = pick('min');
  if (!out || !inn) return toast('Træk en spiller fra bænken over på den, der skal ud.');
  if (M.subs.u >= 5) return toast('I har brugt alle fem udskiftninger.');
  const o = +out.dataset.id;
  doSub('u', o, +inn.dataset.id);
  if (M.forceSub === o) { M.on.u = M.on.u.slice(); M.forceSub = null; }
  renderPanel();
}
/* the shootout: both rows of kicks, then the goal to aim at (our kick) or to dive across (theirs) */
function soPanel() {
  const so = M.so, c = myClub(), o = oppClub();
  const row = (s, cl) => { const ks = so.k.filter(k => k.s === s), n = Math.max(5, ks.length + (so.done ? 0 : 1));
    return `<div class="sorow"><b>${esc(cl.short)}</b><span>${Array.from({ length: n }, (_, i) => ks[i] ? `<i class="${ks[i].out === 'goal' ? 'g' : 'x'}">${ks[i].out === 'goal' ? '●' : '✕'}</i>` : '<i>○</i>').join('')}</span><em>${so[s]}</em></div>`; };
  const L = so.last, lastT = L ? `<p class="solast ${L.out === 'goal' ? (L.s === 'u' ? 'good' : 'bad') : L.s === 'u' ? 'bad' : 'good'}">${esc(pname(P(L.id)))} ${L.out === 'goal' ? 'scorer!' : L.out === 'saved' ? 'bliver reddet!' : 'rammer forbi!'}${L.out !== 'miss' ? ` <small>${['Venstre', 'Midt', 'Højre'][L.z % 3]}, ${L.z >= 3 ? 'højt' : 'lavt'} · målmanden ${['kastede sig til venstre', 'blev stående', 'kastede sig til højre'][L.dive]}</small>` : ''}</p>` : '';
  let act;
  if (so.done) act = `<p class="soturn"><b>${so.u > so.o ? esc(c.name) + ' vinder straffesparkskonkurrencen!' : esc(o.name) + ' vinder straffesparkskonkurrencen.'}</b></p><div class="row end"><button class="btn go big" data-act="soend">Slutfløjt</button></div>`;
  else {
    const t = soNext(), p = P(t.id), ours = t.s === 'u', gk = P(gkOf('u'));
    const zones = ours ? [3, 4, 5, 0, 1, 2].map(z => `<button class="soz" data-act="sokick" data-v="${z}" aria-label="${['Lavt til venstre', 'Lavt i midten', 'Lavt til højre', 'Højt til venstre', 'Højt i midten', 'Højt til højre'][z]}"></button>`).join('')
      : [0, 1, 2].map(cl => `<button class="soz dive" data-act="sodive" data-v="${cl}">${['Kast til venstre', 'Bliv stående', 'Kast til højre'][cl]}</button>`).join('');
    act = `<p class="soturn">${ours ? `<b>${esc(pname(p))}</b> træder frem${t.n >= 5 ? ' (sudden death)' : ''}. Vælg dit hjørne.` : `<b>${esc(pname(p))}</b> for ${esc(o.short)}${t.n >= 5 ? ' (sudden death)' : ''}. Hvilken vej kaster ${esc(gk ? pname(gk) : 'vores målmand')} sig?`}</p>
      <div class="sogoal ${ours ? '' : 'd'}">${zones}</div>`;
  }
  return `<div class="pbox so"><h2>Straffesparkskonkurrence <small>${esc(scoreText())} efter forlænget spilletid</small></h2>${row('u', c)}${row('o', o)}${lastT}${act}</div>`;
}
function hidePanel() { const e = document.getElementById('mpanel'); if (e) e.hidden = true; MS.out = null; }

/* ---------- week flow ---------- */
function continueWeek(confirmed=false) {
  const I=U().intake;
  if (!confirmed && !S.week && I && I.signed.length<I.places && !U().sacked)
    return modal(`<h2>Afslut ungdomsoptaget?</h2><p>Du har ${I.places-I.signed.length} ${I.places-I.signed.length===1?'ledig plads':'ledige pladser'}. Resten af årgangen forlader akademiet.</p><div class="row"><button class="btn go" data-act="intake">Mød talenterne</button><button class="btn" data-act="skipKids">Gå videre</button></div>`);
  if (S.u.sacked) return gameOver();
  ensureCup();
  if (S.week === 0) { closeIntake(); processWeek(null); S.week = 1; internationalFixture(); save(); VIEW = 'home'; HSEL = null; PICK = null; renderHub(); return revealCards(); }
  const fx = nextFix();
  if (fx && fx.hg == null) { prepareTeam(fx); VIEW = 'prematch'; return renderHub(); }
  completeWeek(null);
}
function completeWeek(res) {
  document.getElementById('matchroot').innerHTML = ''; document.body.classList.remove('inmatch');
  playCupRound(S.week);
  playRound(true);
  processWeek(res);
  // other clubs' suspensions are served a week at a time (not the week they were handed out); ours, a match at a time
  for (const p of Object.values(S.players)) if (p.ban && !isMine(p) && p.banWk !== S.week) p.ban--;
  S.week++;
  let summary = null;
  if (isSplit() && !S.split && S.week === firstPhase() + 1) splitLeague();
  if (S.week > seasonWeeks()) summary = endSeason();
  else { academyVisit(); internationalFixture(); }
  save();
  VIEW = 'home'; HSEL = null; PICK = null;
  renderHub();
  if (S.u.sacked) return;
  const next=()=>revealCards(summary ? () => seasonModal(summary) : null);
  if(summary?.pos===1)celebrateTitle(0,summary.div+'. division',summary.season,next);
  else next();
}
function seasonModal(s) {
  const ch = s.champs.map(id => esc(clubById(id).name));
  const myId = S.u.club, big = s.champs.includes(myId) || s.promoted.includes(myId) || s.cupRun === 'Vinder';
  if (big || s.met) setTimeout(() => { confetti(innerWidth * 0.3, innerHeight * 0.5, big ? 160 : 70); if (big) setTimeout(() => confetti(innerWidth * 0.7, innerHeight * 0.5, 160), 300); }, 400);
  modal(`<h2>Sæson ${s.season} i tilbageblik</h2>
    <p class="lead">Du sluttede som <b>nr. ${s.pos}</b> i ${s.div}. division. Bestyrelsen ville have dig til at ${esc(s.objective)}: <b>${s.met ? 'målsætningen er nået' : 'målsætningen er ikke nået'}</b>.</p>
    <ul class="kv"><li><span>Mester i 1. division</span><b>${ch[0]}</b></li><li><span>Mester i 2. division</span><b>${ch[1]}</b></li>
    <li><span>Rykker op</span><b>${s.promoted.map(id => esc(clubById(id).name)).join(', ')}</b></li><li><span>Rykker ned</span><b>${s.relegated.map(id => esc(clubById(id).name)).join(', ')}</b></li>${s.cupW ? `<li><span>Vinder af ${esc(cupName())}</span><b>${esc(s.cupW)}</b></li>` : ''}${s.cupRun ? `<li><span>Vores pokaleventyr</span><b>${esc(s.cupRun)}</b></li>` : ''}
    <li><span>Præmiepenge + tv</span><b>${money(s.prize + s.tv)}</b></li>${s.top ? `<li><span>Topscorer i din division</span><b>${esc(fullname(s.top))}</b></li>` : ''}</ul>
    ${s.prizes?.length?'<h3>Klubbens priser</h3>'+awardList(s.prizes):''}
    ${s.leaving.length ? `<h3>Forlader klubben</h3><p>${s.leaving.map(esc).join(', ')}</p>` : ''}
    ${s.loans && s.loans.back.length ? `<h3>Tilbage fra leje</h3><p>${s.loans.back.map(esc).join(', ')}</p>` : ''}
    ${s.loans && s.loans.gone.length ? `<h3>Afsluttede lejeophold</h3><p>${s.loans.gone.map(esc).join(', ')}</p>` : ''}
    ${s.intake ? `<h3>Ungdomsoptag</h3><p>${s.intake} talenter fra akademiet venter på dig. Du kan skrive kontrakt med op til ${U().intake ? U().intake.places : 2} af dem, før sæsonen starter.</p>` : ''}
    <p class="muted small">Et godt tidspunkt at sikkerhedskopiere din karriere: <button class="lnk" data-act="exportdlg">gem en kopi på din enhed</button>.</p>
    <div class="row end">${s.intake ? '<button class="btn" data-act="intake">Mød ungdomsoptaget</button>' : ''}<button class="btn go" data-act="close">Videre til opstarten</button></div>`);
}
function gameOver() {
  save(); managerPanel();
}

/* ---------- save slots, backup and import ---------- */
let EXP = null;
function downloadText(name, txt) {
  if (window.TouchlineFiles?.save) { window.TouchlineFiles.save(name, txt); return true; }
  try {
    const url = URL.createObjectURL(new Blob([txt], { type: 'application/json' })), a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000); return true;
  } catch (e) { return false; }
}
function copyText(txt, ta) {
  const fallback = () => { if (!ta) return toast('Kopiering mislykkedes: markér koden, og kopiér den selv.'); ta.closest('details') && (ta.closest('details').open = true); ta.focus(); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* not allowed */ } toast(ok ? 'Gemmekoden er kopieret.' : 'Markér hele koden nedenfor, og kopiér den.'); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => toast('Gemmekoden er kopieret. Indsæt den et sikkert sted: i en note eller en mail til dig selv.'), fallback);
  else fallback();
}
function exportDialog(s) {
  EXP = { txt: exportText(s), name: exportName(s) };
  const c = s.clubs[s.u.club], kb = Math.round(EXP.txt.length / 1024);
  modal(`<h2>Sikkerhedskopiér din karriere</h2><p>${esc(c.name)}, sæson ${s.season}${s.week ? ', uge ' + s.week : ', opstart'}. Gem filen et sikkert sted, så kan du hente karrieren tilbage på enhver enhed med “Importér en karriere” på hovedmenuen.</p>
    <div class="row"><button class="btn go" data-act="dlsave">Hent fil (${kb} KB)</button><button class="btn" data-act="copysave">Kopiér gemmekode</button></div>
    <details class="expd"><summary>Vis gemmekoden</summary><textarea id="expcode" readonly rows="5" aria-label="Gemmekode">${esc(EXP.txt)}</textarea></details>
    <p class="muted small">Filen hedder ${esc(EXP.name)}. Kan du ikke hente filen, så kopiér gemmekoden i stedet, og indsæt den i en note eller en mail til dig selv.</p>`);
}
async function recoveryDialog(n) {
  modal('<h2>Automatiske kopier</h2><p>Henter kopier …</p>',false,'recovering');
  const box=document.querySelector('.recovering');
  let rows;
  try { rows=await Backups.list(n); }
  catch { if(box.isConnected)toast('Lageret til kopier er utilgængeligt.'); box.textContent='Kunne ikke hente kopier.';return; }
  if(!box.isConnected)return;
  const buttons=rows.map((r,i)=>{
    const s=JSON.parse(r.raw), club=s.clubs[s.u.club];
    return `<button class="btn" data-copy="${i}">Plads ${r.n} · ${esc(club.name)} · Sæson ${s.season}, ${s.week?'uge '+s.week:'opstart'}${r.upgrade?' · Før opdatering':''}</button>`;
  });
  modal(`<h2>Automatiske kopier</h2><p>Vi gemmer de tre seneste ugeskift pr. plads og en særskilt kopi før en opdatering. Vælg en kopi og derefter en plads.</p>
    <div style="display:grid;gap:8px">${buttons.join('')||'<p>Ingen kopier endnu.</p>'}</div>
    ${window.touchlineWriteSave?'<p>Du kan også importere JSON-filer fra Dokumenter / Touchline / Saves.</p>':''}`);
  document.querySelectorAll('[data-copy]').forEach(b=>b.onclick=()=>{
    IMP=parseImport(rows[+b.dataset.copy].raw);
    importDialog();
  });
}
function importDialog() {
  const r = IMP, ok = r && r.s, c = ok ? r.s.clubs[r.s.u.club] : null, def = firstFree() ?? SLOT;
  const slotBtn = n => { const m = slotMeta(n); return `<button class="btn ${n === def ? 'go' : ''}" data-act="doimport" data-v="${n}">Plads ${n}${m ? ` <small>(erstatter ${esc(m.short || m.club)})</small>` : ' <small>(tom)</small>'}</button>`; };
  modal(`<h2>Importér en karriere</h2>
    ${ok ? `<div class="impok"><span>${crest(c, 34)}</span><span><b>${esc(c.name)}</b><small>${esc(r.s.u.name || '')} · sæson ${r.s.season}${r.s.week ? ', uge ' + r.s.week : ', opstart'} · ${c.div}. division</small></span></div>
      <p>Hvilken plads skal den gemmes på?</p><div class="row wrap">${Array.from({ length: SLOTS }, (_, i) => slotBtn(i + 1)).join('')}</div>`
    : `${r && r.err ? `<p class="note">${esc(r.err)}</p>` : ''}
      <label class="fld"><span>En sikkerhedskopi</span><input type="file" id="impfile" accept=".json,application/json,text/plain"></label>
      <p class="muted small">Eller indsæt en gemmekode:</p><textarea id="impcode" rows="4" aria-label="Gemmekode" placeholder='{"app":"touchline", …'></textarea>
      <div class="row"><button class="btn go" data-act="readpaste">Læs koden</button><button class="btn" data-act="recovery">Automatiske kopier</button><button class="btn ghost" data-act="close">Annullér</button></div>`}
    ${ok ? '<div class="row"><button class="btn ghost" data-act="impreset">Vælg en anden fil</button></div>' : ''}`);
}
function backupPanel() {
  const others = Array.from({ length: SLOTS }, (_, i) => i + 1).filter(n => n !== SLOT);
  return `<section class="panel"><h3>Gem og sikkerhedskopi <small>plads ${SLOT}</small></h3>
    <p class="muted small">${storageOK() ? 'Din karriere gemmes automatisk på denne enhed. Sletter du spillets lokale data, forsvinder den, så tag en sikkerhedskopi af lange karrierer.' : '<b>Spillet kan ikke gemme.</b> Tag en sikkerhedskopi nu, ellers går karrieren tabt, når du lukker spillet.'}</p>
    <div class="row wrap"><button class="btn go" data-act="exportdlg">Sikkerhedskopiér karrieren</button>${others.map(n => `<button class="btn ghost sm" data-act="copyslot" data-v="${n}">Kopiér til plads ${n}${slotMeta(n) ? ' (erstat)' : ''}</button>`).join('')}</div>
    <div class="row"><button class="btn ghost danger" data-act="quit">Tilbage til hovedmenuen</button></div></section>`;
}

/* ---------- full screen for the match on phones ----------
   Kick-off is a tap, so the browser lets us go full screen and, where it can, turn the screen sideways. iPhones and
   embedded pages may refuse both: the layout then simply follows however the phone is held. */
function fsEnter() {
  if (!matchMedia('(pointer: coarse)').matches || document.fullscreenElement || document.webkitFullscreenElement || document.body.classList.contains('portrait-ok')) return;
  const el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!req) return;
  try {
    const p = req.call(el, { navigationUI: 'hide' });
    const lock = () => { try { const o = screen.orientation; if (o && o.lock) o.lock('landscape').catch(() => {}); } catch (e) { /* not allowed */ } };
    if (p && p.then) p.then(lock, () => {}); else lock();
  } catch (e) { /* not allowed here */ }
}
/* on a phone the whole game is played sideways in full screen: any tap (re)enters it, since browsers only allow that from a tap */
document.addEventListener('click', () => fsEnter(), true);
function fsExit() {
  try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) { /* ignore */ }
  const ex = document.exitFullscreen || document.webkitExitFullscreen;
  if ((document.fullscreenElement || document.webkitFullscreenElement) && ex) { try { const p = ex.call(document); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ } }
}

/* ---------- modal / toast ---------- */
function saveBeforeExit() {
  if (save()) return true;
  modal(`<h2>Karrieren kunne ikke gemmes</h2>
    <p>Spillet er stadig åbent. Gå til Kontor og tag en sikkerhedskopi, før du prøver igen.</p>
    <button class="btn go" data-act="close">Tilbage til spillet</button>`);
  return false;
}
function modal(html, locked, cls = '') {
  const m = document.getElementById('modal');
  m.innerHTML = `<div class="mbox ${cls}" role="dialog" aria-modal="true">${locked ? '' : '<button class="x" data-act="close" aria-label="Luk">×</button>'}${html}</div>`;
  m.hidden = false; m.dataset.locked = locked ? '1' : ''; m.dataset.re = '';
}
function closeModal() { const m = document.getElementById('modal'); m.hidden = true; m.innerHTML = ''; MSTACK = []; }
/* player and club cards opened from another card (or the match analysis) get a back button to it */
let MSTACK = [];
function cardReopen(re) { const [k, id] = re.split(':'); if (k === 'an') showAnalysis(ANR); else if (k === 'p') showPlayer(+id); else if (k === 'c') showClub(+id); }
function cardBack() { if (!MSTACK.length) return; const b = document.querySelector('#modal .mbox'); if (b && !b.querySelector('.mback')) b.insertAdjacentHTML('afterbegin', '<button class="btn sm mback" data-act="mback">‹ Tilbage</button>'); }
function openCard(fn) {
  const m = document.getElementById('modal'), from = !m.hidden && m.dataset.re;
  const stack = from ? [...MSTACK, from] : [];
  fn(); MSTACK = stack; cardBack();
}
function toast(t) { const e = document.getElementById('toast'); e.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }

/* ---------- actions ---------- */
const ACT = {
  guideStart: () => { guideStep = 1; ACT.nav({ v: 'tactics' }); },
  guideStop: () => { guideStep = 0; renderView(); },
  guideKick: () => { practiceStart('pen', true); if (M?.practice) guideStep = 0; },
  guideFinish,
  guideDribble: () => { practiceExit(false); practiceStart('dribble',true); },
  guideThru,
  playBoard, playGo: () => { closeModal(); practiceStart('play'); },
  pbMode: d => { PB.mode = d.v; pbDraw(); }, pbUndo: () => { playNow().legs.pop(); pbChanged(); },
  pbReset: () => { const p = playNow(); p.men.forEach(m => m.run = []); p.legs = []; PB.mode = 'place'; pbChanged(); },
  practice: practiceMenu, drill: d => practiceStart(d.v), retryDrill: practiceTry,
  drills: () => practiceExit(true), drillExit: () => practiceExit(false),
  pickclub: d => {
    pickClub = +d.id;
    $('#chosenClub').textContent = clubById(pickClub).name;
    for (const card of document.querySelectorAll('.ccard[data-id]'))
      card.classList.toggle('on', +card.dataset.id === pickClub);
  },
  reroll: () => { S = null; pickClub = null; renderStart(); },
  begin: d => {
    const tgt = NEWSLOT ?? firstFree() ?? SLOT, m = slotMeta(tgt);
    if (m && !d.sure) return modal(`<h2>Erstat en karriere?</h2><p>Alle pladser er optaget. Starter du her, slettes <b>${esc(m.club)}</b> (sæson ${m.season}) på plads ${tgt}. Tag en sikkerhedskopi først, hvis du måske vil have den igen.</p><div class="row"><button class="btn danger" data-act="begin" data-sure="1">Erstat den</button><button class="btn" data-act="exportslot" data-v="${tgt}">Sikkerhedskopiér først</button><button class="btn ghost" data-act="close">Annullér</button></div>`);
    const n = ($('#mgr') ? $('#mgr').value : '').trim(); closeModal();
    useSlot(tgt); NEWSLOT = null; startCareer(pickClub, n); S.u.diff = START_DIFF; VIEW = 'home'; save(true); renderHub();
    if (!Store.get('tl.guideShown')) { offerGuide(); Store.set('tl.guideShown', '1'); }
  },
  loadgame: () => { S = loadSave(); openCareer(); },
  loadslot: d => { const s = loadSave(+d.v); if (!s || !s.u) return toast('Den gemte karriere kunne ikke læses.'); useSlot(+d.v); S = s; openCareer(); },
  title: showTitle,
  careers: () => { closeModal();startPage='saves';renderStart(); },
  createCareer: () => createCareer(),
  newslot: d => createCareer(+d.v),
  introHelp: () => modal(`<h2>Sådan spiller du</h2>
    <h3>1 · Vælg din klub</h3><p>Tryk på Ny karriere. Vælg land og klub, og tryk på Tag jobbet.</p>
    <h3>2 · Stil dit hold</h3><p>Åbn Taktik, og tryk på Assistenten vælger. Vil du selv skifte en spiller, så tryk på ham og derefter på “Vælg afløser”.</p>
    <h3>3 · Spil chancerne</h3><p>Vælg Spil kamp for selv at spille chancerne i 3D eller Hurtig kamp for at lade assistenten spille dem. Du kan øve dig under Træning → Træningsbane.</p>
    <button class="btn go" data-act="close">Tilbage til hovedmenuen</button>`),
  /* the X on the start screen (or Escape): a reminder about saving, then the game closes. The Windows app closes its
     window; a browser tab usually cannot be closed by the page, so it says so instead. */
  quitgame: () => {
    if (M) return;
    if (S?.u) return modal(`<h2>Afslut Touchline?</h2>
      <p>Vi gemmer din karriere, før du lukker spillet eller går til hovedmenuen.</p>
      <div class="row"><button class="btn go" data-act="quitnow">Gem og luk spillet</button>
      <button class="btn" data-act="quit">Tilbage til hovedmenuen</button>
      <button class="btn ghost" data-act="close">Annullér</button></div>`);
    modal(`<h2>Luk Touchline?</h2>
    ${storageOK() ? `<p>Touchline gemmer automatisk på denne enhed${typeof Cloud !== 'undefined' && Cloud.ok ? ' og på din Claude-konto' : ''}.</p>
    ${!Array.from({length:SLOTS},(_,i)=>slotMeta(i+1)).some(Boolean) ? '' : '<p class="muted small">Vil du også have en sikkerhedskopi? Åbn Mine karrierer, tryk på ••• ved klubben, og vælg Sikkerhedskopi.</p>'}` : '<p>Touchline kan ikke gemme på denne enhed. Tag en sikkerhedskopi, før du lukker spillet.</p>'}
    <div class="row"><button class="btn danger" data-act="quitnow">Luk spillet</button><button class="btn go" data-act="close">Annullér</button></div>`);
  },
  quitnow: async () => {
    if (M || (S?.u && !saveBeforeExit())) return;
    if (typeof Cloud !== 'undefined' && Cloud.ok) { Cloud.flush(); await Promise.race([Cloud.chain, new Promise(r => setTimeout(r, 3000))]); }
    await Backups.pending;
    if (window.touchlineQuit) return window.touchlineQuit();
    if (window.TouchlineFiles?.quit) return window.TouchlineFiles.quit();
    window.close();
    setTimeout(() => { if (!window.closed) modal(`<h2>Klar til at lukke</h2><p>Luk fanen eller vinduet for at afslutte spillet.</p><button class="btn" data-act="close">OK</button>`); }, 300);
  },
  recovery: d => recoveryDialog(+d.v||0),
  slotmenu: d => {
    const n=+d.v, m=slotMeta(n);
    if (m) modal(`<h2>${esc(m.club)} <small>Plads ${n}</small></h2><div class="row wrap"><button class="btn" data-act="exportslot" data-v="${n}">Sikkerhedskopi</button><button class="btn" data-act="recovery" data-v="${n}">Gendan</button><button class="btn danger" data-act="delslot" data-v="${n}">Slet karrieren</button></div>`);
  },
  delslot: d => { const m = slotMeta(+d.v); modal(`<h2>Slet denne karriere?</h2><p><b>${esc(m.club)}</b>, sæson ${m.season}, på plads ${d.v}. De automatiske kopier på denne plads slettes også.</p><div class="row"><button class="btn danger" data-act="dodelslot" data-v="${d.v}">Slet den</button><button class="btn" data-act="exportslot" data-v="${d.v}">Sikkerhedskopiér først</button><button class="btn ghost" data-act="close">Annullér</button></div>`); },
  dodelslot: d => { deleteSlot(+d.v); if (NEWSLOT === +d.v) NEWSLOT = null; closeModal(); toast('Karrieren er slettet.'); renderStart(); },
  exportslot: d => { const s = +d.v === SLOT && S && S.u ? S : loadSave(+d.v); if (s && s.u) exportDialog(s); },
  exportdlg: () => { save(); exportDialog(S); },
  dlsave: () => { const ok = downloadText(EXP.name, EXP.txt); toast(ok ? 'Download startet. Sker der ikke noget, så brug “Kopiér gemmekode”.' : 'Filen kunne ikke hentes. Brug “Kopiér gemmekode” i stedet.'); },
  copysave: () => copyText(EXP.txt, document.getElementById('expcode')),
  importdlg: () => { IMP=null;importDialog(); },
  importBack: () => importDialog(),
  impreset: () => { IMP = null; importDialog(); },
  readpaste: () => { const t = document.getElementById('impcode').value; if (!t.trim()) return; IMP = parseImport(t); importDialog(); },
  doimport: d => { if (!IMP || !IMP.s) return; const n = +d.v, m = slotMeta(n);
    if (m && !d.sure) return modal(`<h2>Erstat plads ${n}?</h2><p>Importerer du her, slettes <b>${esc(m.club)}</b> (sæson ${m.season}).</p><div class="row"><button class="btn danger" data-act="doimport" data-v="${n}" data-sure="1">Erstat den</button><button class="btn ghost" data-act="importBack">Tilbage</button></div>`);
    IMP.s.ver=SAVE_VER;
    if(!writeCareer(n,IMP.s,true))return toast('Kunne ikke gemme kopien. Kontrollér ledig plads.');
    useSlot(n); S = IMP.s; IMP = null; closeModal(); openCareer(); toast(`Karrieren er importeret til plads ${n}.`); },
  copyslot: d => { const n = +d.v, m = slotMeta(n);
    if (m && !d.sure) return modal(`<h2>Erstat plads ${n}?</h2><p>Kopierer du hertil, slettes <b>${esc(m.club)}</b> (sæson ${m.season}).</p><div class="row"><button class="btn danger" data-act="copyslot" data-v="${n}" data-sure="1">Erstat den</button><button class="btn ghost" data-act="close">Annullér</button></div>`);
    save(); const ok = writeCareer(n,S,true); closeModal(); toast(ok ? `En kopi af karrieren ligger på plads ${n}. Du spiller stadig plads ${SLOT}.` : 'Kopien kunne ikke gemmes: browserens lager er fuldt eller blokeret.'); renderView(); },
  newcareer: () => { closeModal(); S = null; showTitle(); },
  quit: () => { if (M || !saveBeforeExit()) return; closeModal(); guideStep = 0; S = null; showTitle(); },
  rules: () => modal(`<h2>Styring i kampen</h2>${rulesControls()}<p class="muted small">Den fulde vejledning, også om hvordan hver egenskab bruges, finder du under Sådan spiller du i din karriere.</p>`),
  moreMenu,
  nav: d => { squadGroup=''; VIEW = d.v; SEL = null; PICK = null; closeModal(); renderHub(); },
  skipKids:()=>{closeModal();continueWeek(true);},
  continue: () => continueWeek(),
  openmail: d => { PICK = +d.id; renderHub(); },
  openchat: d => { VIEW = 'inbox'; PICK = +d.id; renderHub(); },
  offer: d => {
    const m = S.inbox.find(x => x.id === +d.id); if (!m || m.data.done) return;
    const p = P(m.data.pid); m.data.done = true;
    if (d.ok === '1' && p && isMine(p)) { m.data.accepted = true; book('inc', 'Salg: ' + pname(p), m.data.fee); transfer(p, m.data.club, m.data.fee); p.wage = wageFor(p); p.contract = ri(2, 4); S.news.unshift(`${fullname(p)} skifter fra ${myClub().name} til ${clubById(m.data.club).name} (${money(m.data.fee)}).`); fixLineup(); toast(`${pname(p)} er solgt for ${money(m.data.fee)}.`); }
    else if (p) p.morale = clamp(p.morale - (p.trait === 'Ambitious' ? 12 : 3), 0, 100);
    save(); renderHub();
  },
  player: d => openCard(() => showPlayer(+d.id)),
  club: d => openCard(() => showClub(+d.id)),
  mback: () => { const st = MSTACK.slice(0, -1), re = MSTACK[MSTACK.length - 1]; if (!re) return; cardReopen(re); MSTACK = st; cardBack(); },
  close: () => { const m = document.getElementById('modal'); if (m.dataset.locked) return; closeModal(); },
  sqsort: d => { SQSORT = d.k==='value' && SQSORT==='value' ? 'cheap' : d.k==='cheap' ? 'value' : d.k; renderView(); },
  renew: d => renewDialog(+d.id), submitrenew: d => submitRenew(+d.id),
  list: d => { const p = P(+d.id); p.listed = !p.listed; if (p.listed) p.morale = clamp(p.morale - 6, 0, 100); save(); if (!document.getElementById('modal').hidden) showPlayer(p.id); renderView(); },
  release: d => { const p = P(+d.id); modal(`<h2>Løs ${esc(fullname(p))} fra kontrakten?</h2><p>Hans kontrakt bliver udbetalt: <b>${money(p.wage * 8 * Math.max(1, p.contract))}</b>.</p><div class="row"><button class="btn danger" data-act="dorelease" data-id="${p.id}">Løs ham</button><button class="btn ghost" data-act="close">Behold ham</button></div>`); },
  dorelease: d => { const p = P(+d.id); release(p); fixLineup(); save(); closeModal(); toast(`${pname(p)} er løst fra sin kontrakt.`); renderHub(); },
  scout: d => { const u = U(); if (!u.scoutQ.includes(+d.id)) u.scoutQ.push(+d.id); toast('Spejderen er sat på opgaven.'); if (!document.getElementById('modal').hidden) showPlayer(+d.id); renderView(); },
  unscout: d => { U().scoutQ = U().scoutQ.filter(x => x !== +d.id); renderView(); },
  analysis: d => { if (d.id != null) return showAnalysis((U().reps || []).find(r => r.id === +d.id)); if (M) { M.rep = M.rep || matchReport(); showAnalysis(M.rep); } },
  plan: d => { const fx = nextFix(), c = myClub(), o = clubById(fx.h === c.id ? fx.a : fx.h), dm = dangerMan(o.id);
    U().plan = { s: S.season, wk: S.week, fx: fixKey(fx), k: d.k, mark: dm ? dm.id : null };
    const t = PLAN_TAC[d.k]; if (t) { Object.assign(U().tac, t); toast('Taktikken er sat til ' + Object.entries(t).map(([k, v]) => MU_WHAT[k][v]).join(' og ') + '.'); }
    save(); renderView(); },
  press: d => { const fx = nextFix(), c = myClub(), o = clubById(fx.h === c.id ? fx.a : fx.h); answerPress(fx, o, +d.v); save(); renderView(); },
  chat: d => { const t = answerChat(+d.id, d.k); save(); if (t) toast(t); renderHub(); },
  loanin: d => loanInDialog(+d.id),
  doloanin: d => { const p = P(+d.id), t = loanTerms(p); if (t.no) return loanInDialog(p.id); if (t.fee > myClub().balance) return toast('Vi har ikke råd til lejegebyret.');
    const from = clubById(p.club); loanIn(p, t); fixLineup(); save(); closeModal();
    mail(`Lejet: ${fullname(p)}`, `${esc(fullname(p))} (${roleOf(p)}, ${p.age}) kommer til på leje fra ${esc(from.name)} frem til sæsonens afslutning. Vi betaler ${Math.round(t.pct * 100)} % af hans løn på ${money(p.wage)}/uge${t.fee ? ' og et lejegebyr på ' + money(t.fee) : ''}.`, 'news');
    renderHub(); welcomePlayer(p,'På leje',from.name+' · Resten af sæsonen'); },
  loanout: d => loanOutDialog(+d.id),
  doloanout: d => { const p = P(+d.id), s = loanSuitors(p).find(x => x.id === +d.c); if (!s || loansOut().length >= LOAN_OUT_MAX) return;
    loanOut(p, s); fixLineup(); save(); closeModal();
    mail(`Udlejet: ${fullname(p)}`, `${esc(fullname(p))} skifter til ${esc(clubById(s.id).name)} på leje frem til sæsonens afslutning (${LOAN_ROLE[s.role].toLowerCase()}). De betaler ${Math.round(s.pct * 100)} % af hans løn. Rapporter hver ottende uge.`, 'news');
    toast(`${pname(p)} er lejet ud til ${clubById(s.id).short}.`); renderHub(); },
  loanend: d => { const p = P(+d.id); if (!p || !p.loan) return; const back = p.loan.from === S.u.club, at = clubById(back ? p.club : p.loan.from);
    if (back && !canRecall(p)) return; endLoan(p); if (back) p.morale = clamp(p.morale - 5, 0, 100); fixLineup(); save(); closeModal();
    toast(back ? `${pname(p)} er kaldt hjem fra ${at.short}.` : `${pname(p)} vender tilbage til ${at.short}.`); renderHub(); },
  bid: d => bidDialog(+d.id), submitbid: d => submitBid(+d.id), submitwage: d => submitWage(+d.id, +d.fee),
  replacements: d => openCard(()=>replacements(U().xi.indexOf(+d.id))),
  replaceXI: d => {
    const id=+d.id, bench=U().bench.indexOf(id);
    closeModal();
    SEL='x'+d.i;
    tacSelect(bench<0?'r'+id:'b'+bench);
    save();
    toast(fullname(P(id))+' er i startelleveren.');
  },
  sel: d => { const id = tacGet(d.k); if (id != null && P(id)) showPlayer(id); else if(d.k[0]==='x') replacements(+d.k.slice(1)); else toast('Træk en spiller hertil for at sætte ham ind.'); },
  autopick: () => {
    const u = U(), before = u.xi.concat(u.bench);
    if (guideStep) guideStep = 2;
    autoPick(); SEL = null; save(); renderView();
    const after = u.xi.concat(u.bench);
    toast(before.length === after.length && after.every((id,i)=>before[i]===id)
      ? 'Jeg holder fast i holdet.' : 'Holdet er valgt efter position, side, kondition og moral.');
  },
  tac: showTactic,
  cardDuty: () => { const u=U(); u.duties||={}; u.duties.cards=!u.duties.cards; save(); renderView(); },
  cardNow: () => { const count=staffCards(); save(); renderHub(); toast(count ? 'Assistenten brugte '+count+' kort' : 'Ingen kort passer til dine spillere'); },
  csel: d => { CSEL = CSEL === d.k ? null : d.k; CK = null; cardPosition=''; renderView(); document.querySelector('.cplay')?.scrollIntoView({block:'start'}); },
  cattr: d => { CK = d.v; renderView(); },
  cprev: d => {
    const p = P(+d.id), c = myCards().find(x => cardKey(x) === CSEL); if (!p || !c) return;
    const k = c.t === 'wild' ? CK : c.k, b = cardBlock(c, p, k);
    showPlayer(p.id, `<div class="cpmod">${cardHTML(c, 1)}<div><b>${b ? 'Kortet kan ikke bruges på ham' : 'Hvis du spiller dette kort'}</b><span>${b ? esc(b) : cardPreview(c, p, k)}</span></div></div>
      ${b ? '' : `<button class="btn go" data-act="cusem" data-id="${p.id}">Spil kortet på ${esc(pname(p))}</button>`}<button class="btn ghost" data-act="close">${b ? 'Tilbage' : 'Ikke nu'}</button>`);
  },
  cusem: d => { ACT.close(); ACT.cuse(d, null); },
  cuse: (d, el) => {
    const p = P(+d.id), c = myCards().find(x => cardKey(x) === CSEL);
    if(!c||!p)return;
    const k=c.t==='wild'?CK:c.k, from=cardValue(p,c,k), before=ovr(p);
    if(!useCard(CSEL,p.id,k))return;
    save();cardReward(p,c,k,from,before);
    if (!myCards().some(x => cardKey(x) === CSEL)) CSEL = null;
    const y = scrollY, top = $('#view').scrollTop; renderHub(); $('#view').scrollTop = top; scrollTo(0, y);
    document.querySelectorAll('.cpl li').forEach(li => { if (li.querySelector(`[data-id="${p.id}"]`)) li.classList.add('flash'); });
  },
  ccomb: (d, el) => {
    const at = el && el.getBoundingClientRect(), n = combineCards(CSEL); if (!n) return;
    CSEL = cardKey(n); save(); toast(`Lagt sammen til et ${TIER[n.v].toLowerCase()}kort`); renderHub();
    const x = at ? at.left + at.width / 2 : innerWidth / 2, y = at ? at.top : innerHeight / 2;
    confetti(x, y, 70 + n.v * 30, [TIER_COL[n.v - 1], '#ffffff', TIER_COL[n.v - 1], '#ff5a36'], 1); popText(x, y - 20, `${TIER[n.v]}!`, 't' + n.v);
  },
  rvdone: () => { closeModal(); const f = REVEAL_AFTER; REVEAL_AFTER = null; f && f(); },
  rvplay: () => { closeModal(); const f = REVEAL_AFTER; REVEAL_AFTER = null; if (f) return f(); VIEW = 'training'; renderHub(); },
  focus: d => { U().train.focus = d.k; renderView(); },
  int: d => { U().train.int = +d.v; renderView(); },
  hire: d => { hireStaff(+d.id); save(); renderHub(); },
  ldiv: d => { LDIV = d.v === 'cup' ? 'cup' : +d.v; renderView(); },
  kitc: d => { const c = myClub(); c.kit = Object.assign({}, c.kit, { [d.k]: d.v }); save(); renderView(); },
  kitp: d => { const c = myClub(); c.kit = Object.assign({}, c.kit, { pat: d.v }); save(); renderView(); },
  tfreset: () => { clearTimeout(ACT._q); Object.assign(TF,{pos:'',max:0,age:0,q:'',free:false,loan:false,n:TF_STEP}); renderView(); },
  tfmore: () => { TF.n += TF_STEP; renderView(); },
  kitreset: () => { delete myClub().kit; save(); renderView(); },
  ticket: d => { const u = U(); u.ticket = clamp(u.ticket + +d.v, 6, 60); renderView(); },
  expand: () => { const c = myClub(); if (c.balance < 1.5e6) return toast('Der er ikke penge nok til udvidelsen.'); book('exp', 'Tribuneudvidelse', -1.5e6); U().expand = 8; save(); renderHub(); },
  dayPage: d => { const v = $('#view'); v.dataset.detail = d.v; renderView(); v.scrollTop = 0; },
  massist: (d, b) => { const u = U(); if (u.auto && !g3Init()) return toast("3D kræver WebGL. Assistenten spiller videre."); u.auto = !u.auto; b.outerHTML = massistBtn(); renderMUI(); toast(u.auto ? 'Assistenten spiller resten af kampen. Du kan tage over igen når som helst.' : 'Du tager selv chancerne igen fra næste situation.'); },
  kickoff: d => { const fx = nextFix(); const L = U().xi.filter(id => P(id) && available(P(id))); if (L.length < 11) return toast('Du skal bruge elleve spilleklare spillere.'); const auto = d.quick === '1';
    if (!auto && !g3Init()) return toast('3D kræver WebGL. Vælg Hurtig kamp for at spille videre.');
    U().auto = auto; fsEnter(); startMatch(fx); },
  rotskip: () => { document.body.classList.add('portrait-ok'); try { screen.orientation.unlock(); } catch (e) { /* ignore */ } },
  speed: d => {
    M.speed = +d.v; Store.setJSON('tl.speed', M.speed);
    document.querySelectorAll('#spd button').forEach((b, i) => b.classList.toggle('on', i === M.speed));
    if (M.phase === 'run') { clearTimeout(MT); MT = setTimeout(loop, SPEEDS[M.speed]); }
  },
  prego: () => { const f = PRE.go; if (f) f(); },
  matchOptions,
  mpause: () => { if (!M || MO || M.phase !== 'run') return; M.phase = 'pause'; clearTimeout(MT); renderPanel(); renderMUI(); },
  resume: () => resume(),
  leaveMatch: () => leaveMatch(),
  msub: d => mShowPlayer(+d.id),
  min: d => mShowPlayer(+d.id),
  mtac: d => { M.tac.u[d.k] = +d.v; renderPanel(); },
  talk: d => teamTalk(d.k),
  cam: d => g3CamAct(d.v),
  hlreplay: () => g3Replay(),
  oprepskip: () => oppRepEnd(),
  hlights: () => playHighlights(0),
  intake: () => intakeModal(),
  youthsign: d => { if (signYouth(+d.id)) { save(); intakeModal(); renderView(); } },
  youthun: d => { if (unsignYouth(+d.id)) { save(); intakeModal(); renderView(); } },
  acadup: () => { const lv = academyLv(), cost = ACADEMY_COST[lv], c = myClub(); if (lv >= 5) return; if (c.balance < cost) return toast('Der er ikke penge nok til at udbygge akademiet.'); book('exp', `Udbygning af akademiet til niveau ${lv + 1}`, -cost); c.academy = U().academy = lv + 1; mail('Akademiet er udbygget', `Ungdomsakademiet er nu på niveau ${lv + 1}. Forvent flere og bedre talenter fra næste ungdomsoptag.`, 'board'); save(); renderHub(); academyReward(lv); },
  sokick: d => soKick(+d.v, soAIDive()),
  sodive: d => soKick(soAIZone(), +d.v),
  soend: () => soEnd(),
  hlskipall: () => stopHighlights(),
  theme: (d, el) => {
    const light = themeRoot.dataset.theme !== 'light';
    themeRoot.dataset.theme = light ? 'light' : 'dark';
    el.setAttribute('aria-pressed', String(light));
    try { localStorage.setItem('touchline.theme', themeRoot.dataset.theme); }
    catch { toast('Temaet gælder kun, så længe spillet er åbent.'); }
  },
  sound: (d, el) => { const v = !SFX.on; SFX.set(v); SFX.init(); if (el) { el.classList.toggle('on', v); el.setAttribute('aria-pressed', v); el.textContent = 'Lyd: ' + (v ? 'til' : 'fra'); } },
  oprepset: (d, el) => { const v = !oppRepPref(); Store.setJSON('tl.oppRep', v); if (el) { el.classList.toggle('on', v); el.setAttribute('aria-pressed', v); el.textContent = 'Deres mål: ' + (v ? 'genudsendelse' : 'spring over'); } },
  hlcont: () => { if (H && H.cel) hlFinish(); },
  finish: () => finishMatch()
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b || b.tagName === 'SELECT' || (b.tagName === 'INPUT' && b.type !== 'checkbox')) { if (e.target.id === 'modal') ACT.close(); return; }
  if (b.type === 'checkbox') { if (b.dataset.act === 'tf') { if(b.checked) TF[b.dataset.k==='loan'?'free':'loan']=false; TF[b.dataset.k] = b.checked; TF.n = TF_STEP; renderView(); } return; }
  const f = ACT[b.dataset.act]; if (f) f(b.dataset, b);
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'cardOrder' || t.id === 'cardPosition') {
    if(t.id==='cardOrder') cardOrder=t.value; else cardPosition=t.value;
    renderView(); document.querySelector('.cplay')?.scrollIntoView({block:'start'});
  } else if (t.id === 'squadOrder') { SQSORT=t.value; renderView(); }
  else if (t.id === 'squadGroup') { squadGroup=t.value; renderView(); }
  else if (t.id === 'formation') setFormation(t.value);
  else if (t.name === 'sdiff' && DIFF[t.value]) { START_DIFF = t.value; const r = t.closest('.diffrow'); r.querySelectorAll('.dopt').forEach(l => l.classList.toggle('on', l.querySelector('input').checked)); r.querySelector('small').textContent = DIFF[t.value].d; }
  else if (t.name === 'pdiff' && DIFF[t.value]) { U().diff = t.value; save(); document.querySelectorAll('.diffpick .dopt').forEach(l => l.classList.toggle('on', l.querySelector('input').checked)); toast(`Sværhedsgrad: ${DIFF[t.value].n}. ${DIFF[t.value].d}`); }
  else if (t.id === 'nation') { if ($('#mgr').value === NAT().mgr) $('#mgr').value = NATIONS[t.value].mgr;
    startNation = t.value; S = null; pickClub = null; renderStart(); }
  else if (t.id === 'impfile' && t.files && t.files[0]) { const fr = new FileReader(); fr.onload = () => { IMP = parseImport(fr.result); importDialog(); }; fr.onerror = () => { IMP = { err: 'Filen kunne ikke åbnes.' }; importDialog(); }; fr.readAsText(t.files[0]); }
  else if (t.dataset.act === 'sprole') { U().tac[t.dataset.k] = t.value === '' ? null : +t.value; save(); renderView(); }
  else if (t.dataset.act === 'tf' && t.tagName === 'SELECT') { TF[t.dataset.k] = t.dataset.k === 'pos' ? t.value : +t.value; TF.n = TF_STEP; renderView(); }
});
document.addEventListener('input', e => { if (e.target.id === 'tf-q') { TF.q = e.target.value; TF.n = TF_STEP; clearTimeout(ACT._q); ACT._q = setTimeout(() => { renderView(); const i = $('#tf-q'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); } });
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!document.getElementById('modal').hidden) ACT.close(); else if (document.querySelector('.careerSetup,.saveList')) showTitle(); else if (!M && document.querySelector('.quitx')) { e.preventDefault(); ACT.quitgame(); } });

function start(data) {
  setTimeout(() => { try { Backups.init(); } catch (e) { console.warn('Backup init', e); } }, 1500);   // after the first screen is up
  if (data && data.clubs && data.u) S = data;
  else { const s = loadSave(); if (s && s.u) { S = null; } }
  if (S && S.u) openCareer(); else renderStart();
}
window.claude?.hot?.snapshot?.(() => { saveLive(true); return S; });
// Start only once every script has run: loading a save uses functions from files after this one (career.js).
function boot() { window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {}); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

/* ---------- tactics: drag a player onto another to swap them ----------
   A tap opens the player; swapping is by dragging only. Board and bench tokens drag at once; on a touch screen the
   reserve rows need a short hold first, so a swipe over the list still scrolls the page. Near the top or bottom edge
   the page scrolls along, so a reserve further down can reach the pitch. */
const TD_SEL = '.tac [data-act=sel], .pbox [data-act=msub], .pbox [data-act=min]';
const TDRAG = { src: null, x: 0, y: 0, on: false, ghost: null, over: null, eat: false };
function tdScroller(el) {
  for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) {
    const o = getComputedStyle(e).overflowY; if ((o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight + 2) return e;
  }
  return document.scrollingElement;
}
function tdOver(x, y) {
  const d = TDRAG, under = document.elementFromPoint(x, y), t = under && under.closest(TD_SEL);
  if (t !== d.over) { if (d.over) d.over.classList.remove('dropto'); d.over = t && t !== d.src ? t : null; if (d.over) d.over.classList.add('dropto'); }
}
function tdAuto() {
  const d = TDRAG; if (!d.on) return;
  const H = window.innerHeight, edge = Math.min(70, H * 0.14), y = d.cy;
  const v = y < edge ? -(edge - y) / edge : y > H - edge ? (y - (H - edge)) / edge : 0;
  if (v) { d.sc.scrollTop += v * 14; tdOver(d.cx, d.cy); }
  requestAnimationFrame(tdAuto);
}
document.addEventListener('pointerdown', e => {
  if (e.button > 0) return;
  const el = e.target.closest(TD_SEL); if (!el) return;
  const hold = e.pointerType !== 'mouse' && el.classList.contains('rrow');
  Object.assign(TDRAG, { src: el, x: e.clientX, y: e.clientY, on: false, over: null, id: e.pointerId, hold, armed: !hold });
  clearTimeout(TDRAG.ht);
  if (hold) TDRAG.ht = setTimeout(() => { if (TDRAG.src === el) { TDRAG.armed = true; el.classList.add('dragready'); navigator.vibrate?.(15); } }, 260);
});
document.addEventListener('pointermove', e => {
  const d = TDRAG; if (!d.src || e.pointerId !== d.id) return;
  d.cx = e.clientX; d.cy = e.clientY;
  if (!d.on) {
    const dist = Math.hypot(e.clientX - d.x, e.clientY - d.y);
    if (!d.armed) { if (dist > 8) { clearTimeout(d.ht); d.src = null; } return; }
    if (dist < (d.hold ? 3 : 8)) return;
    d.on = true; d.src.classList.remove('dragready'); d.src.classList.add('dragsrc');
    const g = d.ghost = document.createElement('div'); g.className = 'tghost';
    const fc = d.src.classList.contains('tok') ? d.src.querySelector('i') : d.src.querySelector('b'); g.innerHTML = fc ? fc.outerHTML : '';
    document.body.appendChild(g); document.body.classList.add('tdragging');
    d.sc = tdScroller(d.src); requestAnimationFrame(tdAuto);
  }
  e.preventDefault();
  d.ghost.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
  tdOver(e.clientX, e.clientY);
}, { passive: false });
/* once a held row is armed, the finger moves the player, not the page */
document.addEventListener('touchmove', e => { const d = TDRAG; if (d.src && d.armed) e.preventDefault(); }, { passive: false });
function tDragEnd(e, drop) {
  const d = TDRAG; if (!d.src || (e && e.pointerId !== d.id)) return;
  clearTimeout(d.ht);
  const was = d.on, src = d.src, over = d.over, from = src.dataset.k, to = over && over.dataset.k;
  if (d.ghost) d.ghost.remove(); document.body.classList.remove('tdragging');
  d.src.classList.remove('dragsrc', 'dragready'); if (d.over) d.over.classList.remove('dropto');
  Object.assign(TDRAG, { src: null, on: false, ghost: null, over: null, armed: false });
  if (!was) return;
  d.eat = true; setTimeout(() => (d.eat = false), 50);
  if (!drop || !over || over === src) return;
  if (src.closest('.pbox')) return M && over.closest('.pbox') ? mDragSub(src, over) : null;
  if (to && to !== from) { SEL = from; tacSelect(to); }
}
document.addEventListener('pointerup', e => tDragEnd(e, true));
document.addEventListener('pointercancel', e => tDragEnd(e, false));
document.addEventListener('click', e => { if (TDRAG.eat) { e.stopPropagation(); e.preventDefault(); TDRAG.eat = false; } }, true);
