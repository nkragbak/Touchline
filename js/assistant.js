const DUTIES = {
  xi:'Startopstilling · vælg bedste hold før kamp',
  plan:'Kampplan · anvend assistentens valg',
  train:'Træning · prioritér restitution og taktik',
  cards:'Kort · brug på egne spillere med udviklingsmuligheder',
  renew:'Kontrakter · forlæng startere med to år op til 15 % lønstigning',
  scout:'Scouting · undersøg spillere på den svageste position',
  subs:'Udskiftninger · erstat trætte spillere fra minut 60 og skadede straks',
  auto:'Nøglesituationer · simulér vores angreb'
};
function dutiesPanel() {
  const u=U();
  modal(`<h2>Arbejdsfordeling</h2><p>Vælg de opgaver, du vil overlade til staben. Du kan altid overtage igen.</p>${Object.entries(DUTIES).map(([k,v])=>`<p><button class="btn ${(k==='auto'?u.auto:u.duties?.[k])?'go':''}" data-act="duty" data-k="${k}">${(k==='auto'?u.auto:u.duties?.[k])?'Staben':'Mig'} · ${v}</button></p>`).join('')}<button class="btn" data-act="close">Færdig</button>`);
}
function prepareTeam(fx) {
  const u=U();
  if(u.duties?.xi) autoPick();
  if(u.duties?.plan) ACT.plan({k:planAdvice(clubById(fx.h===u.club?fx.a:fx.h))});
}
function staffWeek() {
  const u=U(), d=u.duties||{}, xi=u.xi.map(P).filter(Boolean);
  if(!xi.length) return;
  if(d.train) u.train={focus:avg(xi.map(p=>p.fit))<72?'rest':u.fam<85?'tactical':'balanced',int:1};
  if(d.renew) for(const p of xi) {
    if(p.loan||p.contract!==1||p.morale<25||p.listed)continue;
    const wage=wageDemand(p);
    if(wage>p.wage*1.15 || myClub().balance<wage*8)continue;
    p.contract=3;p.wage=wage;promisesOnRenew(p);
    mail('Forlænget · '+fullname(p),'Tre år i alt til '+money(wage)+' om ugen.','contract');
  }
  if(d.scout&&!u.assignment&&S.week%5===0) {
    const pos=xi.sort((a,b)=>ovr(a)-ovr(b))[0].pos;
    u.assignment={pos,key:KEY[pos][0],age:26,fee:Math.max(0,myClub().balance*.5),left:2};
  }
}
function staffCards() {
  if(!U().duties?.cards)return;
  const pool=clubPlayers(U().club).filter(p=>!p.loan), used=[];
  for(const c of myCards().slice()) {
    const rank=p=>c.t==='fit'?-p.fit:c.t==='mor'?-p.morale:p.pot-ovr(p);
    for(const p of pool.sort((a,b)=>rank(b)-rank(a))) {
      const k=c.t==='wild'?KEY[p.pos].find(k=>p.a[k]<20):c.k;
      if(c.t==='wild'&&!k)continue;
      const result=useCard(cardKey(c),p.id,k);
      if(result){used.push(esc(pname(p))+' · '+esc(result));break;}
    }
  }
  U().newCards=[];
  if(used.length)mail('Staben brugte '+used.length+' kort',used.join('<br>'),'staff');
}
function subSuggestion() {
  if(M.subs.u>=5||!M.bench.u.length)return;
  const tired=M.on.u.filter(x=>M.forceSub?x.id===M.forceSub:x.pos!=='GK'&&M.fit[x.id]<72).sort((a,b)=>M.fit[a.id]-M.fit[b.id]);
  for(const x of tired){
    const choices=M.bench.u.filter(id=>P(id).pos===x.pos && M.fit[id]>M.fit[x.id]+5);
    const id=(choices.length?choices:M.forceSub?M.bench.u.slice():[]).sort((a,b)=>M.fit[b]-M.fit[a])[0];
    if(id!=null)return {out:x.id,id};
  }
}
function staffSub() {
  const s=subSuggestion();if(!s)return;
  doSub('u',s.out,s.id);M.forceSub=null;
}
function subPanel() {
  const s=subSuggestion();
  return s?`<p>Assistenten foreslår ${esc(pname(P(s.id)))} i stedet for ${esc(pname(P(s.out)))} (${Math.round(M.fit[s.out])} %). <button class="btn sm" data-act="staffSub">Skift nu</button></p>`:'';
}
function liveAdvice() {
  if(M.min===46||M.min===65){
    const flank=M.on.o.find(x=>x.pos==='DF'&&['L','R'].includes(x.side)&&M.yc[x.id]);
    if(flank)say('Assistenten · '+pname(P(flank.id))+' er advaret. Prøv bredt spil på '+(flank.side==='L'?'højre':'venstre')+' kant.');
    const s=subSuggestion();
    if(s)say('Assistenten · '+pname(P(s.out))+' er træt. '+pname(P(s.id))+' er klar.');
  }
  if(U().duties?.subs&&M.min>=60&&M.min%10===0&&M.phase==='run')staffSub();
}
Object.assign(ACT,{
  duties:dutiesPanel,
  duty:d=>{const u=U();u.duties||={};if(d.k==='auto')u.auto=!u.auto;else u.duties[d.k]=!u.duties[d.k];save();dutiesPanel();},
  staffSub:()=>{staffSub();renderPanel();}
});

function dayAdvice(fx,o) {
  const active = curPlan(fx)?.k;
  const applied = active && active !== 'none' && Object.entries(PLAN_TAC[active] || {}).every(([k,v])=>U().tac[k]===v);
  const key = applied ? active : planAdvice(o);
  const [title,reason] = {
    none:['Hold planen','Jeg kan ikke se en bedre løsning med de spillere, vi har på banen.'],
    mark:['Mandsopdækning',`Dæk ${dangerMan(o.id)?.ln || 'deres farligste spiller'} tæt. Det svækker deres angreb, men koster lidt på midtbanen.`],
    press:['Pres højt','Pres deres forsvar, så vi kan vinde bolden tæt på mål. Pas på bolde i dybden.'],
    counter:['Spil kontra','Stå dybt og spil hurtigt frem, så angriberne får plads til at løbe.'],
    wide:['Brug kanterne','Spil bredt, så vores backs kan hjælpe med at skabe overtal på kanten.']
  }[key];
  return `<section class="panel"><h2>${applied ? 'Din kampplan' : 'Assistentens råd'}</h2><b>${title}</b><p>${esc(reason)}</p>
    ${applied || key==='none' ? '<button class="btn" data-act="dayPage" data-v="more">Se kampplaner ›</button>' :
    `<button class="btn" data-act="plan" data-k="${key}">Brug rådet +</button>`}</section>`;
}
