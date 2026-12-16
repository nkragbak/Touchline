function watchState(p) {
  return { fee:askingPrice(p), unhappy:p.morale<45, last:p.contract<=1, loan:!loanTerms(p).no, club:p.club };
}
function playerLink(p) {
  return `<button class="btn sm" data-act="player" data-id="${p.id}">${esc(fullname(p))} · ${roleOf(p)} · ${p.age} år</button>`;
}
function searchPanel() {
  const u=U(), q=u.assignment, list=Object.keys(u.watch||{}).map(P).filter(Boolean);
  return `<section class="scoutDesk"><details ${$('.scoutDesk details')?.open?'open':''}><summary>Ønskeliste (${list.length})</summary>
  <div class="row">${list.map(playerLink).join('') || 'Åbn en spillerprofil for at følge pris, kontrakt, trivsel, bud og lejemuligheder.'}</div>
  </details><details ${q || u.found?.length || $('.scoutDesk details:last-child')?.open?'open':''}><summary>Spejderopgave${q?' · '+q.left+' uger tilbage':''}</summary>
  ${q?`<p>${POS_LONG[q.pos]} · højst ${q.age} år · ${money(q.fee)} · ${ATTR_N[q.key]}</p>`:
  `<div class="row"><label class="fld">Position<select id="findPos">${POS.map(k=>`<option value="${k}">${POS_LONG[k]}</option>`).join('')}</select></label>
  <label class="fld">Styrke<select id="findKey">${ATTR.map(k=>`<option value="${k}">${ATTR_N[k]}</option>`).join('')}</select></label>
  <label class="fld">Maks. alder<input type="number" min="15" max="45" id="findAge" value="23"></label>
  <label class="fld">Maks. pris (${NAT().cur.toUpperCase()})<input type="number" min="0" id="findFee" value="${toCur(1500000)}"></label>
  <button class="btn go" data-act="findPlayers">Søg i to uger</button></div>`}
  ${(u.found||[]).map(P).filter(p=>p&&!isMine(p)).map(p=>`<p>${playerLink(p)} · ${money(askingPrice(p))} · ${ATTR_N[u.searched]} ${p.a[u.searched]}/20 · ${ovr(p)>teamStrength(u.club)?'Kan styrke holdet':'Mulig reserve'}</p>`).join('')}</details></section>`;
}
function recruitWeek() {
  const u=U(), q=u.assignment;
  if (q && --q.left<=0) {
    const pool=Object.values(S.players).filter(p=>p.pos===q.pos && !isMine(p) && !p.loan && p.age<=q.age && askingPrice(p)<=q.fee && willJoin(p));
    const score=p=>p.a[q.key]*4+ovr(p);
    u.found=pool.sort((a,b)=>score(b)-score(a)).slice(0,5).map(p=>{u.known[p.id]=100;return p.id;});
    u.assignment=null; u.searched=q.key;
    mail('Spejderens rapport',u.found.length?'Se vurderingerne under Transfers. '+u.found.map(id=>esc(fullname(P(id)))).join(', '):'Ingen interesserede spillere matcher kravene. Prøv en højere aldersgrænse eller pris.','staff');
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
  return `<details><summary>Talenthold og næste års rekruttering</summary><h4>Talenthold · ${(myClub().prospects||[]).length}/3</h4>${talentGroup()||'<p>Vælg talenter ved næste ungdomsoptag.</p>'}
  <p>Talenter forlader gruppen, når de fylder 20 år. Giv dem kontrakt inden sommeren.</p>
  <h4>Rekruttering</h4><p>Vælg inden sæsonafslutningen. Beløbet trækkes ved optaget.</p>
  <div class="row">${['Lokalt · gratis','Nationalt · 2 ekstra · '+money(40000),'Internationalt · større udsving i potentiale · '+money(90000)].map((s,i)=>`<button class="btn ${(u.region||0)===i?'go':''}" data-act="region" data-i="${i}">${s}</button>`).join('')}</div>
  <p>Ét talent ad gangen får 50 % større chance for udvikling med førsteholdet.</p>
  ${kids.map(p=>`<p>${playerLink(p)} · ${youthVerdict(p)} · ${u.devLog.filter(x=>x.pid===p.id&&x.s===S.season&&x.up).map(x=>ATTR_N[x.k]+' '+x.v).join(', ')||'Ingen fremgang endnu'} <button class="btn sm" data-act="mentor" data-id="${p.id}">${u.mentor===p.id?'Stop ekstra træning':'Træn med førsteholdet'}</button></p>`).join('')}</details>`;
}
Object.assign(ACT,{
  follow:d=>{const w=U().watch||={},p=P(+d.id); if(w[p.id])delete w[p.id];else w[p.id]=watchState(p);save();renderView();showPlayer(p.id);},
  findPlayers:()=>{
    const age=+$('#findAge').value,fee=fromCur(+$('#findFee').value);
    if(age<15||age>45||fee<0||!Number.isFinite(fee)) return toast('Kontrollér alder og pris.');
    U().assignment={pos:$('#findPos').value,key:$('#findKey').value,age,fee,left:2};save();renderView();
  },
  region:d=>{U().region=+d.i;save();renderView();$('#academy details').open=true;},
  mentor:d=>{U().mentor=U().mentor===+d.id?null:+d.id;save();renderView();$('#academy details').open=true;}
});

function budgetForecast() {
  const c=myClub(), u=U(), n=seasonWeeks()-S.week+(S.week?1:0);
  const fixed=sponsorWeekly(c)-wageBill()-staffBill()-academyUpkeep(academyLv());
  const home=(S.fixtures[c.div]||[]).flat().filter(f=>f.h===c.id && f.hg==null).length;
  const gate=Math.round(attendance(c,u.ticket)*(u.ticket*.45+3.5));
  const owing=(S.bonuses||[]).filter(b=>b.buyer===u.club).reduce((a,b)=>a+b.sum,0);
  return `<details class="panel"><summary>Forventet saldo · ${money(c.balance+n*fixed+home*gate)}</summary>
  <p>${n} uger med ${money(fixed)} pr. uge fra sponsorer, løn og akademi. ${home} planlagte hjemmekampe med cirka ${money(gate)} pr. kamp.</p>
  <p>Skøn ved dagens tilskuertal. Ekskl. nye kampe efter opdeling, præmier, transfers og bonusser.</p><p>Ved oprykning skylder vi ${money(owing)} i bonusser.</p></details>`;
}
function talentGroup() {
  const c=myClub();
  return (c.prospects||[]).map(p=>`<p><b>${esc(fullname(p))}</b> · ${roleOf(p)} · ${p.age} år · niveau ${ovr(p)} (+${ovr(p)-p.initial}) · ${youthVerdict(p)}
  <button class="btn sm" data-act="promoteKid" data-id="${p.id}">Tre år · ${money(p.wage)}/uge</button></p>`).join('');
}
function academyWeek() {
  for(const p of myClub().prospects||[]){
    if(ovr(p)>=p.pot || rnd()>.16*wkScale())continue;
    const k=pick(KEY[p.pos]);p.a[k]=Math.min(20,p.a[k]+1);
  }
}
function academySummer() {
  for(const c of S.clubs) c.prospects=(c.prospects||[]).filter(p=>++p.age<=19);
}
Object.assign(ACT,{
  reserveKid:d=>{
    const c=myClub(),I=U().intake,p=I?.ps.find(p=>p.id===+d.id);
    if(!p||I.signed.includes(p.id))return;
    c.prospects||=[];
    if(c.prospects.length>=3)return toast('Talentholdet har kun tre pladser.');
    p.initial=ovr(p);c.prospects.push(p);I.ps=I.ps.filter(x=>x!==p);
    I.places=Math.min(I.places,I.ps.length);
    save();renderView();intakeModal();
  },
  promoteKid:d=>{
    const c=myClub(),p=c.prospects?.find(p=>p.id===+d.id);
    if(!p || !S.week)return toast('Du kan hente talentet fra første spilleuge.');
    c.prospects=c.prospects.filter(x=>x!==p);p.club=c.id;p.academyClub=c.id;p.contract=3;
    S.players[p.id]=p;U().known[p.id]=100;manager().kids++;
    save();renderView();showPlayer(p.id);
  }
});
