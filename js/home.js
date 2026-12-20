/* ---------- club map: the home screen ----------
   The ground seen from above. Each building is a part of the game, and what is waiting there shows on it:
   cards at the training ground, injuries in the dressing room, bids on the phone, the board in the office. */
let HSEL = null;
const H_ICON = {
  stadium: '<path d="M3 9c0-2 4-4 9-4s9 2 9 4v6c0 2-4 4-9 4s-9-2-9-4z"/><path d="M3 9c0 2 4 4 9 4s9-2 9-4"/>',
  training: '<rect x="4" y="5" width="10" height="14" rx="2"/><path d="M14 7l5 1.5-3 11-3-.8"/>',
  dressing: '<path d="M8 4L4 7l2 4 2-1v10h8V10l2 1 2-4-4-3c-1 2-2 3-4 3S9 6 8 4z"/>',
  office: '<rect x="3" y="7" width="18" height="12" rx="2"/><path d="M9 7V5h6v2M3 12h18"/>',
  phone: '<path d="M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  academy: '<path d="M12 20v-8M12 12c0-4 3-7 7-7 0 4-3 7-7 7zM12 14c0-3-2-5-6-5 0 3 2 5 6 5"/>'
};
const hLum = hex => { const v = parseInt(hex.slice(1), 16); return ((v >> 16) * 299 + ((v >> 8) & 255) * 587 + (v & 255) * 114) / 1000; };
const FACILITIES = [
  ['Klubhus','Træningsbane med kegler'],
  ['Klubhus med undervisningsfløj','Overdækkede bænke'],
  ['Akademi i to etager','Lysmaster langs banen'],
  ['Akademi med solceller og vestfløj','Indendørs træningshal'],
  ['Eliteakademi med to fløje','Træningscenter og tilskuertribune']
];
function academyArt(level,color){
  const front=(x,y,w,h,wall)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${wall}"/>
    <rect x="${x-1}" y="${y-2}" width="${w+2}" height="4" fill="${color}"/>
    ${Array.from({length:Math.floor(h/10)},(_,i)=>`<rect x="${x+2}" y="${y+4+i*10}" width="${w-4}" height="5" fill="#49839f"/>`).join('')}`;
  return `<svg viewBox="0 0 128 64" width="128" height="64" aria-hidden="true">
    <ellipse cx="64" cy="58" rx="63" ry="5" fill="#031e2d" opacity=".22"/>
    ${level<3?`<rect x="38" y="33" width="52" height="24" fill="#efe5cd"/>
      <path d="M32 34L64 17L96 34Z" fill="${level===1?'#b45336':color}"/>
      <path d="M43 40h10v9H43zM75 40h10v9H75z" fill="#74acca"/>`:
      front(31,21,66,36,'#eff3ed')}
    ${level===2?front(14,37,24,20,'#fff'):''}
    ${level>=4?front(5,27,26,30,'#203c51'):''}
    ${level===5?front(97,27,26,30,'#203c51')+front(44,8,40,16,'#fff'):''}
    ${level>=4?'<path d="M32 19l2-6h8v6zM86 19v-6h8l2 6z" fill="#163453"/>':''}
    <rect x="58" y="42" width="12" height="15" fill="#253d47"/>
    ${level>1?`<path d="M50 40h28v4H50z" fill="${color}"/><path d="M51 44v13m26-13v13" stroke="white" stroke-width="2"/>`:''}
    </svg>`;
}
function trainingArt(lv,color){
  return `<g fill="${color}">
    ${lv>=2?'<path d="M66 260h36v10H66z M165 260h36v10h-36z" stroke="white"/>':''}
    ${lv>=3?[[32,268],[236,268],[32,416],[236,416]].map(([x,y])=>`<g transform="translate(${x} ${y})"><path d="M0 0v-16" stroke="#304758" stroke-width="3"/><rect x="-7" y="-19" width="14" height="6" fill="#fff9cd" stroke="#243449"/></g>`).join(''):''}
    ${lv>=4?'<rect x="246" y="341" width="43" height="73" rx="4" fill="#c6d6d9"/><path d="M250 348h35v10h-35zm0 15h35v10h-35zm0 15h35v10h-35z" fill="#294968"/>':''}
    ${lv>=5?'<path d="M78 421h115v27H78z" stroke="#eee"/><path d="M85 429h100m-100 10h100" stroke="#78b8cf" stroke-width="5"/>':''}
    </g>`;
}
function mapSVG(c, bids, cards) {
  const c1 = c.c1, ink = hLum(c1) > 160 ? '#10201a' : '#ffffff', name = esc(c.name.toUpperCase()), long = c.name.length > 14 ? ' textLength="98" lengthAdjust="spacingAndGlyphs"' : '';
  const carGlow = bids ? '<circle cx="405" cy="423" r="20" fill="#ff5a36" opacity=".3"/>' : '';
  const cardGlow = cards ? '<circle cx="150" cy="370" r="22" fill="#ffd23f" opacity=".3"/><rect x="141" y="356" width="18" height="26" rx="3" fill="#ffd23f" stroke="#a37b00" stroke-width="1.5" transform="rotate(-12 150 369)"/>' : '';
  return `<svg viewBox="0 0 600 480" width="100%" height="100%" aria-hidden="true" class="hmap">
<rect width="600" height="480" fill="#4a9a58"/>
<g fill="#000" opacity=".05"><rect x="0" width="40" height="480"/><rect x="80" width="40" height="480"/><rect x="160" width="40" height="480"/><rect x="240" width="40" height="480"/><rect x="320" width="40" height="480"/><rect x="400" width="40" height="480"/><rect x="480" width="40" height="480"/><rect x="560" width="40" height="480"/></g>
<rect y="455" width="600" height="25" fill="#5b6470"/><path d="M0 467.5H600" stroke="#e9e3cf" stroke-width="2" stroke-dasharray="14 12"/>
<g fill="#d9d2bf"><rect y="226" width="600" height="20"/><rect x="302" y="246" width="18" height="209"/><rect x="420" y="320" width="14" height="40"/></g>
<g><rect x="190" y="24" width="250" height="188" rx="34" fill="#c7ced6" stroke="#8f99a4" stroke-width="2"/><rect x="200" y="34" width="230" height="168" rx="26" fill="${c1}"/><rect x="211" y="45" width="208" height="146" rx="15" fill="#e6eaee"/><rect x="225" y="59" width="180" height="118" fill="#3fa152"/><g fill="#000" opacity=".07"><rect x="225" y="59" width="20" height="118"/><rect x="265" y="59" width="20" height="118"/><rect x="305" y="59" width="20" height="118"/><rect x="345" y="59" width="20" height="118"/><rect x="385" y="59" width="20" height="118"/></g><g fill="none" stroke="#fff" stroke-width="1.6" opacity=".9"><rect x="231" y="65" width="168" height="106"/><path d="M315 65V171"/><circle cx="315" cy="118" r="14"/><rect x="231" y="96" width="20" height="44"/><rect x="379" y="96" width="20" height="44"/></g><g fill="#f4f4f2" stroke="#2d3640" stroke-width="2"><circle cx="196" cy="30" r="6"/><circle cx="434" cy="30" r="6"/><circle cx="196" cy="206" r="6"/><circle cx="434" cy="206" r="6"/></g><rect x="262" y="193" width="106" height="13" rx="3" fill="${c1}"/><text x="315" y="203" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="10" fill="${ink}" letter-spacing="1"${long}>${name}</text></g>
<g><rect x="28" y="266" width="214" height="152" rx="6" fill="#5cb06a"/><g fill="none" stroke="#fff" stroke-width="1.6" opacity=".9"><rect x="38" y="276" width="194" height="132"/><path d="M135 276V408"/><circle cx="135" cy="342" r="12"/></g><rect x="31" y="327" width="7" height="30" fill="none" stroke="#fff" stroke-width="2"/><rect x="232" y="327" width="7" height="30" fill="none" stroke="#fff" stroke-width="2"/><g fill="#ff7a3d"><path d="M70 300l4 8h-8z"/><path d="M86 314l4 8h-8z"/><path d="M70 328l4 8h-8z"/><path d="M86 342l4 8h-8z"/><path d="M70 356l4 8h-8z"/></g><g fill="#2a2f36"><circle cx="180" cy="300" r="4"/><circle cx="196" cy="312" r="4"/><circle cx="174" cy="380" r="4"/></g>${cardGlow}</g>
<g><rect x="262" y="270" width="96" height="62" fill="#efe7d6" stroke="#b7aa90" stroke-width="1.5"/><path d="M254 272L310 248L366 272Z" fill="#b5533a"/><rect x="301" y="306" width="18" height="26" fill="#6b4a33"/><g fill="#8ec9ec"><rect x="272" y="284" width="18" height="14"/><rect x="330" y="284" width="18" height="14"/></g></g>
<g><rect x="392" y="262" width="92" height="58" fill="#e7e3dc" stroke="#9c958a" stroke-width="1.5"/><rect x="388" y="256" width="100" height="8" fill="#59636e"/><g fill="#8ec9ec"><rect x="400" y="274" width="16" height="12"/><rect x="422" y="274" width="16" height="12"/><rect x="456" y="274" width="16" height="12"/><rect x="400" y="294" width="16" height="12"/><rect x="456" y="294" width="16" height="12"/></g><rect x="426" y="294" width="16" height="26" fill="#59636e"/><path d="M478 256V226" stroke="#2d3640" stroke-width="2"/><path d="M478 227h18l-4 6 4 6h-18z" fill="${c1}"/></g>
<g><rect x="330" y="362" width="122" height="84" rx="4" fill="#8b939c"/><g stroke="#fff" stroke-width="1.4" opacity=".8"><path d="M330 404H452"/><path d="M360 362V446M390 362V446M420 362V446"/></g><rect x="337" y="372" width="16" height="26" rx="5" fill="#2563eb"/><rect x="367" y="410" width="16" height="26" rx="5" fill="#e5e7eb"/><rect x="427" y="372" width="16" height="26" rx="5" fill="#111827"/>${carGlow}<rect x="397" y="410" width="16" height="26" rx="5" fill="#ff5a36"/><rect x="399" y="415" width="12" height="7" rx="2" fill="#ffd9cf"/></g>
<g transform="translate(460 358)">${academyArt(academyLv(),kit(true)[0])}</g>
${trainingArt(academyLv(),kit(true)[0])}
<g fill="#2f7a3e"><circle cx="34" cy="40" r="18"/><circle cx="70" cy="76" r="14"/><circle cx="128" cy="34" r="16"/><circle cx="150" cy="120" r="13"/><circle cx="476" cy="58" r="15"/><circle cx="534" cy="40" r="19"/><circle cx="560" cy="128" r="16"/><circle cx="510" cy="170" r="12"/><circle cx="44" cy="196" r="15"/><circle cx="150" cy="208" r="11"/><circle cx="566" cy="262" r="15"/><circle cx="20" cy="440" r="14"/><circle cx="262" cy="436" r="12"/><circle cx="586" cy="452" r="10"/></g>
<g fill="#3f9150"><circle cx="30" cy="35" r="9"/><circle cx="124" cy="29" r="8"/><circle cx="530" cy="34" r="9"/><circle cx="556" cy="122" r="8"/><circle cx="40" cy="191" r="7"/></g>
</svg>
`;
}
function pendingBids() {
  return S.inbox.filter(m => m.type === 'offer' && m.data && !m.data.done && m.data.s === S.season && P(m.data.pid) && isMine(P(m.data.pid)));
}
function lastResults(d, n) {
  const r = S.fixtures[d] && S.fixtures[d][S.week - 2]; if (!r) return [];
  return r.filter(f => f.hg != null && f.h !== S.u.club && f.a !== S.u.club).slice(0, n).map(f => `${clubById(f.h).name} ${f.hg}–${f.ag} ${clubById(f.a).name}`);
}
function homeBuildings() {
  const c = myClub(), u = U(), fx = S.week > 0 ? nextFix() : null, opp = fx ? clubById(fx.h === c.id ? fx.a : fx.h) : null, home = fx && fx.h === c.id;
  const cards = myCards(), groups = cardGroups().sort((a, b) => b.c.v - a.c.v);
  const xi = u.xi.map(P).filter(Boolean), out = xi.filter(p => !available(p));
  const hurt = clubPlayers(c.id).filter(p => p.inj || p.ban).sort((a, b) => (b.inj || b.ban) - (a.inj || a.ban));
  const bids = pendingBids(), boardMail = S.inbox.filter(m => !m.read && (m.type === 'board' || m.type === 'contract'));
  const young = clubPlayers(c.id).filter(p => p.age <= 19), yc = u.staff.youth;
  const tPos = p => S.week > 1 ? 'nr. ' + posOf(p.id) : null;
  const formOf = id => { const r = table(clubById(id).div).find(x => x.id === id); return r && r.form.length ? formTxt(r.form.slice(-5)) : null; };
  const morale = Math.round(xi.reduce((s, p) => s + p.morale, 0) / Math.max(1, xi.length));
  return [
    { id: 'stadium', name: 'Stadion', x: 52.5, y: 24.6, badge: '', title: 'Stadion',
      sub: opp ? `${home ? 'Hjemme mod' : 'Ude mod'} ${opp.name}` : S.week === 0 ? 'Opstart: ingen kamp i denne uge' : 'Ingen kamp i denne uge',
      lines: [opp && tPos(opp) ? `${opp.name} ligger ${tPos(opp)}, vi ligger ${tPos(c)}` : null, opp && formOf(opp.id) ? `Deres form: ${formOf(opp.id)}` : null,
        home ? `Kapacitet ${c.cap.toLocaleString('da-DK')} · cirka ${attendance(c, u.ticket).toLocaleString('da-DK')} ventet` : opp ? `Udebane: plads til ${opp.cap.toLocaleString('da-DK')} på deres stadion` : `Kapacitet ${c.cap.toLocaleString('da-DK')}`].filter(Boolean),
      acts: [[opp ? 'Gå til kampdag' : 'Fortsæt', 'continue', '']] },
    { id: 'training', name: 'Træning', x: 22.5, y: 71.5, badge: cards.length ? String(cards.length) : '', tone: 'gold', title: 'Træningsanlæg',
      sub: cards.length ? `${cards.length} kort at spille` : 'Ingen kort på hånden',
      lines: [FACILITIES[academyLv()-1][1], `Ugens fokus: ${FOCUS[u.train.focus][0]}, ${['let', 'normal', 'hård'][u.train.int]} intensitet`]
        .concat(groups.slice(0, 3).map(g => `${TIER[g.c.v]} · ${CARD_T[g.c.t].n(g.c.k)} ${CARD_T[g.c.t].val(g.c.v)}${g.n > 1 ? ' ×' + g.n : ''}`)),
      acts: [[cards.length ? 'Spil kort' : 'Læg træningen', 'nav', 'training'], ['Træningsbane', 'practice', '']] },
    { id: 'dressing', name: 'Omklædningsrum', x: 51.7, y: 66, badge: out.length ? String(out.length) : '', tone: out.length ? 'urgent' : '', title: 'Omklædningsrum',
      sub: out.length ? `${out.length} fra din startellever kan ikke spille` : `${u.tac.formation} · holdets moral er ${morale >= 75 ? 'høj' : morale >= 50 ? 'god' : 'lav'}`,
      lines: hurt.length ? hurt.slice(0, 3).map(p => `${pname(p)} ${p.inj ? `er skadet: cirka ${p.inj} ${p.inj > 1 ? 'uger' : 'uge'}` : `er karantæneramt i ${p.ban} ${p.ban > 1 ? 'kampe' : 'kamp'}`}`) : ['Alle er klar og til rådighed'],
      acts: [...S.inbox.filter(m => m.type === 'chat' && m.data && !m.data.done).slice(0, 1).map(m => [m.title, 'openchat', m.id]), ['Vælg holdet', 'nav', 'tactics'], ['Trup', 'nav', 'squad']] },
    { id: 'office', name: 'Kontor', x: 73, y: 64, badge: boardMail.length ? String(boardMail.length) : '', title: 'Managerens kontor', sub: 'Bestyrelsen og pengene',
      lines: [`Bestyrelsen er ${confLabel(u.conf).toLowerCase()}. Mål: ${objectiveText(u.objective)}`, `Saldo ${money(c.balance)} · lønninger ${money(wageBill() + staffBill())} om ugen`, u.expand ? `Tribuneudvidelsen er klar om ${u.expand} uger` : null].filter(Boolean),
      acts: [['Økonomi og bestyrelse', 'nav', 'club'], ['Stab', 'nav', 'staff']] },
    { id: 'phone', name: 'Telefon', x: 67.5, y: 85.4, badge: bids.length ? '!' : '', tone: 'urgent', ring: bids.length > 0, title: 'Transfertelefonen',
      sub: bids.length ? `${clubById(bids[0].data.club).name}${bids.length > 1 ? ` og ${bids.length - 1} mere` : ''} er i røret` : 'Stille for nu',
      lines: bids.slice(0, 2).map(m => `${clubById(m.data.club).name} byder ${money(m.data.fee)} for ${pname(P(m.data.pid))}: svar inden for ${Math.max(1, 2 - (S.week - m.data.wk))} ${2 - (S.week - m.data.wk) > 1 ? 'uger' : 'uge'}`)
        .concat([u.scoutQ.length ? `${u.scoutQ.length} ${u.scoutQ.length > 1 ? 'spillere' : 'spiller'} under observation` : 'Ingen under observation', `${clubPlayers(c.id).filter(p => p.listed).length} af vores på transferlisten`]),
      acts: bids.length ? [['Svar på buddet', 'hmail', String(bids[0].id)], ['Transfermarked', 'nav', 'transfers']] : [['Transfermarked', 'nav', 'transfers']] },
    { id: 'academy', name: 'Akademi', x: 87, y: 82.3, badge: u.intake ? String(u.intake.ps.length) : '', tone: 'gold', title: `Ungdomsakademi (niveau ${academyLv()})`,
      sub: u.intake ? `${u.intake.ps.length} talenter venter · ${u.intake.signed.length} af ${u.intake.places} underskrevet` : academyNext(),
      lines: [FACILITIES[academyLv()-1][0], `${young.length} ${young.length === 1 ? 'spiller' : 'spillere'} på 19 år eller derunder i truppen`, `Ungdomstræner: ${yc.fn} ${yc.ln} (${yc.r})`],
      acts: u.intake ? [['Mød talenterne', 'intake', ''], ['Akademi', 'acadnav', '']] : [['Akademi', 'acadnav', ''], ['Se truppen', 'nav', 'squad']] }
  ];
}
function needsYou() {
  const u = U(), now = [], later = [];
  const left = u.intake ? u.intake.places - u.intake.signed.length : 0;
  if (left > 0 && u.intake.ps.length > u.intake.signed.length) now.push({ act: 'intake', urgent: !S.week || S.week >= u.intake.until, t: 'Mød de unge talenter', s: `Du har ${left} ${left === 1 ? 'ledig plads' : 'ledige pladser'}. ${u.intake.extra?'Vælg senest i uge '+u.intake.until+'.':'Vælg før sæsonstart.'}` });
  const out = u.xi.map(P).filter(p => p && !available(p));
  if (out.length) now.push({ act: 'nav', v: 'tactics', t: 'Ret din startopstilling',
    s: `${out.slice(0, 2).map(pname).join(' og ')}${out.length > 2 ? ' og ' + (out.length - 2) + ' andre' : ''} kan ikke spille.` });
  const message = (m, s) => ({ act: 'hmail', id: m.id, t: m.title, s, urgent: S.week > m.data?.wk });
  for (const m of pendingBids().sort((a,b) => a.data.wk - b.data.wk)) {
    const weeks = Math.max(1, 2 - (S.week - m.data.wk));
    now.push({ ...message(m, weeks === 1 ? 'Svar på buddet i denne uge.' : 'Du har to uger til at svare.'),
      t: `${clubById(m.data.club).name} byder ${money(m.data.fee)} for ${pname(P(m.data.pid))}` });
  }
  for (const m of S.inbox) {
    if (m.type === 'chat' && m.data && !m.data.done) now.push(message(m, 'Din spiller venter på svar.'));
    if (m.type === 'kidbid' && m.data && !m.data.done) now.push(message(m, 'Dit talent venter på dit råd.'));
    if (!m.read && (m.type === 'board' || m.type === 'contract')) later.push(message(m, 'Læs beskeden fra kontoret.'));
  }
  if (u.found?.length && S.inbox.some(m => !m.read && m.title === 'Spejderens rapport'))
    later.push({ act: 'nav', v: 'transfers', t: 'Se spejderens fund', s: 'Sammenlign spillerne under Transfers.' });
  if (myCards().length) later.push({ act: 'nav', v: 'training', t: 'Brug dine træningskort', s: 'Giv en spiller et ekstra løft.' });
  now.sort((a,b) => Number(!!b.urgent) - Number(!!a.urgent));
  return { now, later };
}
function homePriorities({ highlight = false, fx } = {}) {
  const { now, later } = needsYou();
  // Surface one decision without blocking the ordinary week controls.
  const next = (highlight && now.shift()) || { act: 'continue',
    t: fx ? 'Gå til kampdag' : S.week ? 'Gå til næste uge' : 'Start sæsonen',
    s: fx ? 'Du kan stadig ændre holdet før kampstart.' : S.week ? 'Holdet har kampfri i denne uge.' : 'Første uge venter.' };
  const action = `<button class="homeNext" data-act="${next.act}" data-v="${next.v || ''}" data-id="${next.id ?? ''}">
    <span><b>${esc(next.t)}</b><small>${esc(next.s)}</small></span><i aria-hidden="true">→</i></button>`;
  const link = n => `<button class="hneed" data-act="${n.act}" data-v="${n.v || ''}" data-id="${n.id ?? ''}">
    <span><b>${esc(n.t)}</b><small>${esc(n.s)}</small></span><span aria-hidden="true">›</span></button>`;
  return [now.length ? `<section class="hneeds"><h3>${highlight ? 'Også i denne uge' : 'Før du går videre'}</h3>${now.map(link).join('')}</section>` : '',
    later.length ? `<details class="hextra"><summary>Kan vente (${later.length})</summary>${later.map(link).join('')}</details>` : '', action];
}
// The same fixtures drive the league table and the club's last five results.
function clubStandings(c) {
  const rows = table(c.div), rank = rows.findIndex(r=>r.id===c.id);
  const from = clamp(rank-2,0,Math.max(0,rows.length-5));
  const list = rows.slice(from,from+5).map((r,i)=>{
    const team = clubById(r.id), gd = r.gf-r.ga;
    return `<div class="standing ${r.id===c.id?'mine':''}"><span>${from+i+1}</span>${crest(team,22)}<b>${clink(team)}</b><span>${r.p}</span><span>${gd>0?'+':''}${gd}</span><b>${r.pts}</b></div>`;
  }).join('');
  return `<section class="panel standings"><h3>${from?'Stillingen':'Top 5'} <small>${c.div}. division</small></h3>
    <div class="standing key"><span></span><span></span>Klub<span title="Kampe">K</span><span title="Målforskel">+/−</span>Pt</div>${list}</section>`;
}
function clubForm(c) {
  const fixtures = S.fixtures[c.div].flat().filter(f=>f.h===c.id || f.a===c.id);
  const games = fixtures.filter(f=>f.hg!=null).slice(-5);
  const upcoming = !games.length;
  const list = upcoming ? fixtures.slice(0,5) : games;
  let wins=0, draws=0;
  const items = list.map(f=>{
    const home=f.h===c.id, rival=clubById(home?f.a:f.h);
    const [gf,ga]=home?[f.hg,f.ag]:[f.ag,f.hg];
    if (!upcoming) { if (gf>ga) wins++; else if (gf===ga) draws++; }
    return `<div title="${esc(rival.name)}"><button class="clk" data-act="club" data-id="${rival.id}" aria-label="${esc(rival.name)}">${crest(rival,30)}</button><small>${esc(rival.short)}</small>
      <b class="${upcoming?'':gf>ga?'win':gf<ga?'loss':'draw'}">${upcoming?home?'Hjemme':'Ude':gf+'–'+ga}</b></div>`;
  }).join('');
  return `<section class="panel"><h3>${upcoming?'Kampprogram':'Holdets form'} <small>${upcoming?'De første ligakampe':'Seneste ligakampe'}</small></h3>
    <div class="formStrip">${items}</div>${upcoming?'':`<div class="small muted">${wins} ${wins===1?'sejr':'sejre'} · ${draws} uafgjort · ${games.length-wins-draws} nederlag</div>`}</section>`;
}
function clubNews(c) {
  return S.inbox.slice(0,3).map(m=>{
    const p=m.data?.pid!=null && P(m.data.pid);
    return `<button class="clubNews" data-act="hmail" data-id="${m.id}">${p?face(p,42):crest(c,30)}
      <span><b>${esc(m.title)}</b><small>Sæson ${m.s} · ${m.w?'Uge '+m.w:'Opstart'}${m.read?'':' · Ulæst'}</small></span>›</button>`;
  }).join('');
}
function vHome() {
  const c=myClub(), fx=S.week>0 && nextFix(), home=fx && clubById(fx.h), away=fx && clubById(fx.a);
  const [priority,extra,action]=homePriorities({highlight:true,fx});
  const venue=fx && (fx.neutral?'Neutral bane':fx.h===c.id?'Hjemmebane':'Udebane');
  const label=fx ? (rivalry(fx)?'Rivalopgør · ':'Næste kamp · ')+(fx.intl!=null?intLabel(fx):fx.cup?esc(cupName())+' · '+esc(cupRoundName(fx.rd)):c.div+'. division · Uge '+S.week) : S.week?'Ingen kamp':'Opstart';
  const teams = fx ? `${crest(home,78)}<b>${esc(home.name)}</b><i>VS</i><b>${esc(away.name)}</b>${crest(away,78)}` : `${crest(c,78)}<b>${esc(c.name)}</b>`;
  return `<div class="vhead"><h2>Klubben <small>${esc(NAT().name)} · ${c.div}. division</small></h2>
    <div class="row"><button class="btn sm" data-act="nav" data-v="grounds">Klubanlæg</button><button class="btn sm" data-act="duties">Delegér</button><button class="btn sm" data-act="manager">Manager</button></div></div>
    <div class="dashboard">
      <section class="matchup"><strong>${label}${fx?" · "+venue:""}</strong><div class="teams">${teams}</div>
        ${action}</section>
      ${clubStandings(c)}
      <div class="briefing">${priority}${extra}<section class="panel"><h3>Seneste nyt <small>Fra klubben</small></h3>${clubNews(c) || '<p>Ingen beskeder endnu.</p>'}</section></div>
      ${clubForm(c)}
    </div>`;
}

function vGrounds() {
  const c = myClub(), u = U(), B = homeBuildings(), cur = B.find(b => b.id === HSEL);
  const pins = B.map(b => `<button class="hpin ${b.id === HSEL ? 'on' : ''} ${b.locked ? 'locked' : ''}" style="left:${b.x}%;top:${b.y}%" data-act="hsel" data-v="${b.id}" aria-pressed="${b.id === HSEL}" aria-label="${esc(b.name + (b.badge ? ': ' + b.sub : ''))}">
    <span class="hic">${b.ring ? '<span class="hring"></span>' : ''}<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${H_ICON[b.id]}</svg>${b.badge ? `<span class="hbadge ${b.tone || ''}">${b.badge}</span>` : ''}</span><span class="hlbl">${b.name}</span></button>`).join('');
  const detail = cur ? `<section class="panel hdet" aria-live="polite"><div class="hdh"><div><h2>${esc(cur.title)}</h2><p>${esc(cur.sub)}</p></div><button class="btn sm ghost hx" data-act="hsel" data-v="${cur.id}" aria-label="Luk">✕</button></div>
    <ul>${cur.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul><div class="row">${cur.acts.map(([l, a, v], i) => `<button class="btn ${i ? '' : 'go'}" data-act="${a}" data-v="${v}" data-id="${v}">${esc(l)}</button>`).join('')}</div></section>` : '';
  const fx = S.week > 0 ? nextFix() : null, opp = fx ? clubById(fx.h === c.id ? fx.a : fx.h) : null;
  const [priority, extra] = homePriorities();
  const match = `<section class="hmatch"><div><span class="tagk">${opp ? fx.intl!=null ? intLabel(fx) : fx.cup ? `${esc(cupName()).toUpperCase()} · ${esc(cupRoundName(fx.rd)).toUpperCase()}` : (fx.h === c.id ? 'HJEMME' : 'UDE') + ` · UGE ${S.week}` : S.week === 0 ? 'OPSTART' : 'INGEN KAMP'}</span><p>${opp ? `${esc(fx.h === c.id ? c.name : opp.name)} <span>v</span> ${esc(fx.h === c.id ? opp.name : c.name)}` : S.week ? 'Videre til næste uge' : 'Start sæsonen'}</p></div><button class="btn go big" data-act="continue">${opp ? 'Kampdag' : 'Fortsæt'}</button></section>`;
  const tick = S.news.slice(0, 3).concat(lastResults(c.div, 3));
  const unread = S.inbox.filter(m => !m.read).length;
  return `<div class="vhead"><h2>Klubanlæg</h2><button class="btn" data-act="nav" data-v="home">‹ Til klubben</button></div><div class="home"><div class="hmapw"><div class="hmapbox">${mapSVG(c, pendingBids().length, myCards().length)}${pins}${typeof THREE !== 'undefined' ? `<button class="h3tog" data-act="h3tog" title="Skift mellem 3D-anlægget og det flade kort">${typeof HM !== 'undefined' && HM.off ? '3D' : 'Kort'}</button>` : ''}</div>
    ${tick.length ? `<div class="hticker" aria-label="Nyheder"><b>NYHEDER</b> ${tick.map(esc).join(' · ')}</div>` : ''}</div>
    <aside class="haside">${detail}${priority}${match}${extra}<div class="row"><button class="btn sm" data-act="duties">Delegér</button><button class="btn sm" data-act="manager">Manager</button></div><button class="btn hmsg" data-act="nav" data-v="inbox">Beskeder${unread ? ` <em>${unread}</em>` : ''}</button></aside></div>`;
}
function focusFacility(id){
  HM.zoom=1; HM.idle=0; HM.yaw=id==='academy'?-.28:.16; HM.pitch=id==='academy' ? .68 : .88;
}
Object.assign(ACT, {
  hsel: d => { HSEL = HSEL === d.v ? null : d.v;
    if(HSEL==='academy'||HSEL==='training')focusFacility(HSEL);
    renderView(); const el = document.querySelector('.hdet'); if (el && innerWidth < 900) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); },
  hmail: d => { VIEW = 'inbox'; PICK = +d.id; renderHub(); },
  visitAcademy: () => {
    VIEW='grounds'; HSEL='academy';
    focusFacility('academy');
    renderHub();
    $('#view').scrollTop=0;
  },
  acadnav: () => { VIEW = 'club'; renderHub(); const el = document.getElementById('academy'); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
});
