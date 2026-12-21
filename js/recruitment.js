// Keep only clubs involved in reports or offers outside the domestic fixture list.
const foreignId = (country,index) => 1000 + (country.charCodeAt(0)*128 + country.charCodeAt(1))*100 + index;
function foreignClub(country, index) {
  const abroad = S.abroad ||= {};
  const id = foreignId(country,index);
  if (abroad[id]) return abroad[id];
  const [name, short, c1, c2] = NATIONS[country].clubs[index];
  const div = index < DIV_SIZE ? 1 : 2;
  const rep = Math.round((div === 1 ? 84 : 60) - (index % DIV_SIZE) * 2);
  return abroad[id] = { id, country, name:name+' ('+NATIONS[country].name+')', short, c1, c2, div, rep, balance:rep*rep*400 };
}
function overseasBuyer(p) {
  const country = pick(Object.keys(NATIONS).filter(k => k !== S.nation));
  const buyer = foreignClub(country, ri(0, ovr(p) > 60 ? 6 : 23));
  return buyer.rep >= myClub().rep - 25 && buyer.balance >= value(p)*1.35 ? buyer : null;
}
function foreignReport(q) {
  if (q.age < 15 || q.fee < 5000) return [];
  const pool = [];
  for (const i of shuffle(NATIONS[q.country].clubs.map((_, i) => i))) {
    const club = foreignClub(q.country, i);
    const age = ri(15, Math.min(34, q.age));
    const level = Math.min(23 + club.rep*.54, myClub().rep*.55 + 27);
    const p = genPlayer(q.pos, level + rf(-10, 5), age, q.country);
    p.club = club.id;
    if (willJoin(p) && askingPrice(p) <= q.fee) pool.push(p);
    if (pool.length >= 4 + q.weeks + Math.floor(U().staff.scout.r / 4)) break;
  }
  return pool;
}
function watchState(p) {
  return { fee:askingPrice(p), unhappy:p.morale<45, last:p.contract<=1, loan:!loanTerms(p).no, club:p.club };
}
function playerLink(p) {
  return `<button class="btn sm" data-act="player" data-id="${p.id}">${esc(fullname(p))} · ${roleOf(p)} · ${p.age} år</button>`;
}
function searchPanel() {
  const u=U(), q=u.assignment, last=u.lastSearch || {}, list=Object.keys(u.watch||{}).map(P).filter(p=>p&&!isMine(p));
  return `<section class="scoutDesk"><details ${$('.scoutDesk details')?.open?'open':''}><summary>Ønskeliste (${list.length})</summary>
  ${list.length ? `<div class="scroll"><table class="tbl stack">${TF_HEAD}<tbody>${list.map(p => tfRow(p)).join('')}</tbody></table></div>` : '<p class="muted">Åbn en spillerprofil for at følge pris, kontrakt, trivsel, bud og lejemuligheder.</p>'}
  </details><details ${q || u.found?.length || $('.scoutDesk details:last-child')?.open?'open':''}><summary>Spejderopgave · ${NATIONS[q?.country || u.reportCountry || S.nation].name}${q?' · '+q.left+(q.left===1?' uge':' uger')+' tilbage':u.lastSearch?'':' · 11 lande'}</summary>
  ${(u.found||[]).map(P).filter(p=>p&&!isMine(p)).map(p=>`<button class="scoutResult" data-act="player" data-id="${p.id}">
    ${face(p,40)}<span><b>${esc(fullname(p))}</b><small>${roleOf(p)} · ${p.age} år · ${esc(clubById(p.club)?.name || 'Klubløs')}</small></span>
    <span><b>Niv. ${ovr(p)}</b><small>${ATTR_N[u.searched]} ${p.a[u.searched]}/20</small></span>
    <span><b>${priceLabel(p,fuzz(p))}</b><small>${ovr(p)>teamStrength(u.club)?'Kan styrke holdet':'Mulig reserve'}</small></span>›</button>`).join('')}
  ${q?`<p>${POS_LONG[q.pos]} · højst ${q.age} år · ${money(q.fee)} · ${ATTR_N[q.key]}</p>`:
  `<div class="row"><label class="fld">Land<select id="findCountry">${Object.keys(NATIONS).map(k=>`<option value="${k}" ${k===(u.reportCountry||S.nation)?'selected':''}>${origins[k].name}</option>`).join('')}</select></label>
  <label class="fld">Position<select id="findPos">${POS.map(k=>`<option value="${k}" ${k===last.pos?'selected':''}>${POS_LONG[k]}</option>`).join('')}</select></label>
  <label class="fld">Styrke<select id="findKey">${ATTR.map(k=>`<option value="${k}" ${k===last.key?'selected':''}>${ATTR_N[k]}</option>`).join('')}</select></label>
  <label class="fld">Maks. alder<input type="number" min="15" max="45" id="findAge" value="${last.age ?? 23}"></label>
  <label class="fld">Maks. pris (${NAT().cur.toUpperCase()})<input type="number" min="0" id="findFee" value="${Math.round(toCur(last.fee ?? 1500000))}"></label>
  <label class="fld">Varighed<select id="findWeeks">${[1,2,3].map(w=>`<option value="${w}" ${w===(last.weeks||2)?'selected':''}>${w} ${w===1?'uge':'uger'} · op til ${w+1} spillere</option>`).join('')}</select></label>
  <button class="btn go" data-act="findPlayers">Send spejder</button></div>`}
  ${!q && u.lastSearch && !u.found?.length ? '<p>Ingen fund. Prøv en højere aldersgrænse eller pris.</p>' : ''}
</details></section>`;
}
function recruitWeek() {
  const u=U(), q=u.assignment;
  if (q && --q.left<=0) {
    u.reportCountry=q.country || S.nation;
    const pool=u.reportCountry!==S.nation ? foreignReport(q) : Object.values(S.players).filter(p=>!clubById(p.club)?.country && p.pos===q.pos && !isMine(p) && !p.loan && p.age<=q.age && askingPrice(p)<=q.fee && willJoin(p));
    const score=p=>p.a[q.key]*4+ovr(p);
    u.found=pool.sort((a,b)=>score(b)-score(a)).slice(0,q.weeks ? q.weeks+1 : 5).map(p=>{S.players[p.id]=p;u.known[p.id]=100;return p.id;});
    u.lastSearch=q; u.assignment=null; u.searched=q.key;
    mail('Spejderens rapport · '+NATIONS[u.reportCountry].name,u.found.length?'Se vurderingerne under Transfers. '+u.found.map(id=>esc(fullname(P(id)))).join(', '):'Ingen interesserede spillere matcher kravene. Prøv en højere aldersgrænse eller pris.','staff');
  }
  for(const [id,old] of Object.entries(u.watch||{})) {
    const p=P(id);
    if(!p||isMine(p)){delete u.watch[id];continue;}
    const v=watchState(p);
    const changes=[v.club!==old.club&&'har skiftet klub',v.fee<old.fee&&'er faldet til '+money(v.fee),v.unhappy&&!old.unhappy&&'er utilfreds',v.loan&&!old.loan&&'kan nu lejes',v.last&&!old.last&&'har højst et år tilbage'].filter(Boolean);
    if(changes.length) mail('Ønskeliste · '+fullname(p),esc(pname(p))+' '+changes.join(' og ')+'.','staff');
    u.watch[id]=v;
  }
}
function dealOptions(p,fee) {
  if(!fee) return `<label class="fld">Tilbud til klubben<select id="extra"><option value="">Kun kontanter</option><option value="sell">20 % af næste salg · 10 % lavere pris</option>${myClub().div===2?'<option value="up">25 % af prisen ved oprykning · 10 % lavere pris</option>':''}</select></label>`;
  return `<label class="fld">Spillervilkår<select id="terms"><option value="">Standard</option><option value="starts">Tre starter i fem kampe · 8 % lavere lønkrav</option><option value="buy">Frikøb for ${money(Math.max(5000,2*value(p)))} · 8 % lavere lønkrav</option></select></label>`;
}
function settleSale(p,from,to,fee) {
  if (from!=null && p.sellTo!=null && fee) {
    const cut=Math.round(fee*.2);
    if(from===U().club) book('exp','Videresalg · '+pname(p),-cut); else clubById(from).balance-=cut;
    if(p.sellTo===U().club) book('inc','Videresalg · '+pname(p),cut); else clubById(p.sellTo).balance+=cut;
  }
  delete p.sellTo; delete p.buyout;
}
function payPromotions(promoted) {
  S.bonuses=(S.bonuses||[]).filter(b=>{
    if(!promoted.includes(b.buyer))return true;
    if(b.buyer===U().club)book('exp','Oprykningsbonus',-b.sum); else clubById(b.buyer).balance-=b.sum;
    if(b.seller===U().club)book('inc','Oprykningsbonus',b.sum); else clubById(b.seller).balance+=b.sum;
    return false;
  });
}
function youthPanel(kids) {
  const u=U();
  return `<h4>Talenthold · ${(myClub().prospects||[]).length}/3</h4>${talentGroup()||'<p class="muted small">Tom. Ved ungdomsoptaget kan du sætte op til tre talenter her i stedet for at give dem kontrakt.</p>'}
  <p class="muted small">Talentholdet træner selv uden løn. Talenter forlader gruppen, når de fylder 20 år, så giv dem kontrakt inden sommeren.</p>
  <details><summary>Næste års rekruttering</summary><h4>Rekruttering</h4><p>Vælg inden sæsonafslutningen. Beløbet trækkes ved optaget.</p>
  <div class="row">${['Lokalt · gratis','Nationalt · 2 ekstra · '+money(40000),'Internationalt · større udsving i potentiale · '+money(90000)].map((s,i)=>`<button class="btn ${(u.region||0)===i?'go':''}" data-act="region" data-i="${i}">${s}</button>`).join('')}</div>
  <p>Ét talent ad gangen får 50 % større chance for udvikling med førsteholdet.</p>
  ${kids.map(p=>`<p>${playerLink(p)} · ${youthVerdict(p)} · ${u.devLog.filter(x=>x.pid===p.id&&x.s===S.season&&x.up).map(x=>ATTR_N[x.k]+' '+x.v).join(', ')||'Ingen fremgang endnu'} <button class="btn sm" data-act="mentor" data-id="${p.id}">${u.mentor===p.id?'Stop ekstra træning':'Træn med førsteholdet'}</button></p>`).join('')}</details>`;
}
Object.assign(ACT,{
  follow:d=>{const w=U().watch||={},p=P(+d.id); if(w[p.id])delete w[p.id];else w[p.id]=watchState(p);save();renderView();showPlayer(p.id);},
  findPlayers:()=>{
    const age=+$('#findAge').value,fee=fromCur(+$('#findFee').value);
    if(!Number.isInteger(age)||age<15||age>45||fee<0||!Number.isFinite(fee)) return toast('Kontrollér alder og pris.');
    const weeks=+$('#findWeeks').value, country=$('#findCountry').value;
    U().found=[];
    U().assignment={country,weeks,pos:$('#findPos').value,key:$('#findKey').value,age,fee,left:weeks};save();renderView();
  },
  region:d=>{U().region=+d.i;save();renderView();$('#academy details').open=true;},
  mentor:d=>{U().mentor=U().mentor===+d.id?null:+d.id;save();renderView();$('#academy details').open=true;}
});

function budgetForecast() {
  const c=myClub(), u=U(), n=seasonWeeks()-S.week+(S.week?1:0);
  const fixed=sponsorWeekly(c)-wageBill()-staffBill()-stadiumWeekly(c)-academyUpkeep(academyLv());
  const home=(S.fixtures[c.div]||[]).flat().filter(f=>f.h===c.id && f.hg==null).length;
  const gate=Math.round(attendance(c,u.ticket)*(u.ticket*.45+3.5));
  const owing=(S.bonuses||[]).filter(b=>b.buyer===u.club).reduce((a,b)=>a+b.sum,0);
  return `<details class="panel"><summary>Forventet saldo · ${money(c.balance+n*fixed+home*gate)}</summary>
  <p>${n} uger med ${money(fixed)} pr. uge fra sponsorer, løn, stadiondrift og akademi. ${home} planlagte hjemmekampe med cirka ${money(gate)} pr. kamp.</p>
  <p>Skøn ved dagens tilskuertal. Ekskl. nye kampe efter opdeling, præmier, transfers og bonusser.</p><p>Ved oprykning skylder vi ${money(owing)} i bonusser.</p></details>`;
}
function talentGroup() {
  const c=myClub();
  return (c.prospects||[]).map(p=>`<div class="tkid"><span class="fc">${face(p, 44)}</span><div><b>${esc(fullname(p))}</b>
    <small>${roleOf(p)} · ${p.age} år · niveau ${ovr(p)} (+${ovr(p)-p.initial}) · ${esc(youthVerdict(p))}</small></div>
    <button class="btn sm" data-act="promoteKid" data-id="${p.id}" title="Treårig kontrakt">Kontrakt · ${money(p.wage)}/uge</button></div>`).join('');
}
/* the talent group on the squad page, so the boys kept back at the intake are easy to find */
function talentPanel() {
  const ps=myClub().prospects||[];
  if(!ps.length)return '';
  return `<section class="panel"><h3>Talenthold <small>${ps.length}/3 · uden kontrakt</small></h3>${talentGroup()}
    <p class="muted small">De træner selv og tæller ikke med i truppen. Giv dem kontrakt, før de fylder 20. Mere under Kontor → Ungdomsakademi.</p></section>`;
}
function academyWeek() {
  for(const p of myClub().prospects||[]){
    if(ovr(p)>=p.pot || rnd()>.16*wkScale())continue;
    const k=pick(KEY[p.pos]);p.a[k]=Math.min(20,p.a[k]+1);
  }
  kidBids();
}
/* other clubs can offer a contract to an 18- or 19-year-old on the talent group (no contract with us yet). He comes
   to you for advice: tell him to go for his own development (we get a training fee), or tell him he'll develop just
   as well here, which means he signs for us. Leave him two weeks without an answer and he goes. */
const kidFee = p => Math.round((8000 + ovr(p) * 400 + Math.max(0, p.pot - 60) * 600) / 1000) * 1000;
function kidBids() {
  const c=myClub();
  for(const m of S.inbox) if(m.type==='kidbid' && !m.data.done && S.week-m.data.wk>=2) kidAnswer(m,'go',true);
  if(S.week<2) return;
  for(const p of c.prospects||[]){
    if(p.age<18 || S.inbox.some(m=>m.type==='kidbid' && !m.data.done && m.data.pid===p.id)) continue;
    if(rnd() > clamp((Math.max(p.pot, ovr(p)) - 52) / 260, 0.02, 0.1)) continue;
    const buyers=S.clubs.filter(x=>x.id!==c.id && x.rep>=c.rep-6);
    if(!buyers.length) continue;
    const b=pick(buyers);
    mail(`${fullname(p)} vil gerne have dit råd`, `${esc(pname(p))} fra talentholdet banker på: “${esc(b.name)} har tilbudt mig en kontrakt. Jeg har ikke en kontrakt her. Hvad synes du, jeg skal gøre?”`,
      'kidbid', { pid: p.id, club: b.id, wk: S.week, s: S.season, done: false });
  }
}
function kidBlock(m) {
  const c=myClub(), p=(c.prospects||[]).find(x=>x.id===m.data.pid), b=clubById(m.data.club);
  if(m.data.done) return `<p class="muted">${{go:`Du rådede ham til at tage til ${esc(b?.name||'den anden klub')}.`, stay:'Han blev og skrev kontrakt med os.', ignored:`Du svarede aldrig. Han tog til ${esc(b?.name||'den anden klub')}.`}[m.data.ans]||'Besvaret.'}</p>`;
  if(!p||!b) return '<p class="muted">Det er ikke længere aktuelt.</p>';
  return `<div class="chatopts">
    <button class="btn" data-act="kidbid" data-id="${m.id}" data-k="go"><b>Tag afsted for din udviklings skyld</b><small>Han skifter til ${esc(b.name)}. Vi får ${money(kidFee(p))} i uddannelseskompensation.</small></button>
    <button class="btn go" data-act="kidbid" data-id="${m.id}" data-k="stay"><b>Du udvikler dig lige så godt her</b><small>Han får en treårig kontrakt hos os til ${money(p.wage)} om ugen.</small></button></div>
    <p class="muted small">${esc(pname(p))} · ${roleOf(p)} · ${p.age} år · niveau ${ovr(p)} · ${esc(youthVerdict(p))}. Svarer du ikke inden for to uger, tager han imod buddet.</p>`;
}
function kidSign(p) {
  const c=myClub();
  c.prospects=(c.prospects||[]).filter(x=>x!==p);p.club=c.id;p.academyClub=c.id;p.contract=3;
  S.players[p.id]=p;U().known[p.id]=100;manager().kids++;
}
function kidAnswer(m, k, ignored) {
  const c=myClub(), p=(c.prospects||[]).find(x=>x.id===m.data.pid), b=clubById(m.data.club);
  m.data.done=true; m.data.ans=ignored?'ignored':k;
  if(!p||!b) return null;
  if(k==='stay'){ kidSign(p); p.morale=clamp((p.morale||60)+8,0,100); return `${pname(p)} bliver og skriver en treårig kontrakt.`; }
  const fee=kidFee(p);
  c.prospects=c.prospects.filter(x=>x!==p);
  Object.assign(p,{club:b.id, academyClub:c.id, contract:3, morale:70});
  S.players[p.id]=p; book('inc',`Uddannelseskompensation for ${fullname(p)}`,fee);
  mail(`${fullname(p)} skifter til ${b.name}`, `${esc(pname(p))} skriver under med ${esc(b.name)}. ${esc(myClub().name)} får ${money(fee)} i uddannelseskompensation.`, 'news');
  return `${pname(p)} tager til ${b.name}. Vi får ${money(fee)}.`;
}
function academySummer() {
  for(const c of S.clubs) c.prospects=(c.prospects||[]).filter(p=>++p.age<=19);
}
Object.assign(ACT,{
  reserveKid:d=>{
    const c=myClub(),I=U().intake,p=I?.ps.find(p=>p.id===+d.id);
    if(!p||I.extra||I.signed.includes(p.id))return;
    c.prospects||=[];
    if(c.prospects.length>=3)return toast('Talentholdet har kun tre pladser.');
    p.initial=ovr(p);c.prospects.push(p);I.ps=I.ps.filter(x=>x!==p);
    I.places=Math.min(I.places,I.ps.length);
    save();renderView();intakeModal();
  },
  promoteKid:d=>{
    const c=myClub(),p=c.prospects?.find(p=>p.id===+d.id);
    if(!p || !S.week)return toast('Du kan hente talentet fra første spilleuge.');
    for(const m of S.inbox) if(m.type==='kidbid' && !m.data.done && m.data.pid===p.id){ m.data.done=true; m.data.ans='stay'; }
    kidSign(p);
    save();renderView();showPlayer(p.id);
  },
  kidbid:d=>{
    const m=S.inbox.find(x=>x.id===+d.id); if(!m||m.data.done)return;
    const t=kidAnswer(m,d.k); save(); if(t) toast(t); renderHub();
  }
});
