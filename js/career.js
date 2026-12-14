function manager() {
  return S.manager ||= {rep:Math.round(myClub().rep*.7),clubs:[myClub().id],games:0,wins:0,up:0,down:0,fees:0,kids:0,titles:[],styles:{}};
}
function trackGame() {
  const m=manager(), f=M.tac.u.formation;
  m.games++; m.styles[f]=(m.styles[f]||0)+1;
  const won=M.pens?M.pens.u>M.pens.o:M.g.u>M.g.o;
  if(won)m.wins++;
  if(M.fix.cup&&won&&M.fix.rd===S.cup.names.length-1)m.titles.push(S.season+' · '+cupName());
}
function appearance(p,g,a) {
  const rows=p.history||=[];
  let r=rows.at(-1);
  if(!r||r.s!==S.season||r.c!==p.club) {
    r={s:S.season,c:p.club,w:S.week,n:0,g:0,a:0,b:0};
    rows.push(r);
  }
  r.n++;r.g+=g;r.a+=a;r.b=Math.max(r.b,g);
  const c=clubById(p.club), records=c.records||={};
  if(g>(records.goals||0)){records.goals=g;records.name=fullname(p);}
  if(r.n>(records.games||0)){records.games=r.n;records.regular=fullname(p);}
}
function historyPanel(p) {
  const rows=p.history||[];
  if(!rows.length)return '';
  const count=rows.filter(x=>x.c===p.club).reduce((n,x)=>n+x.n,0);
  return `<details><summary>${count>=100?'Klublegende · ':''}Historik · rekord ${Math.max(...rows.map(x=>x.b))} mål i én kamp</summary>
  <p>Første registrerede kamp i sæson ${rows[0].s}, uge ${rows[0].w}. Kampe · mål · oplæg</p>
  ${rows.slice().reverse().map(x=>`<p>S${x.s} · ${esc(clubById(x.c).name)} · debut i uge ${x.w} · ${x.n} · ${x.g} · ${x.a} ${esc(x.title||'')}</p>`).join('')}</details>`;
}
function careerSeason(s) {
  const m=manager(), c=myClub();
  if(s.promoted.includes(c.id))m.up++;
  if(s.relegated.includes(c.id))m.down++;
  m.rep=clamp(m.rep+(s.met?5:-4)+(s.pos===1?6:0),1,99);
  if(s.pos===1)m.titles.push(s.season+' · '+s.div+'. division');
  for(const p of Object.values(S.players)){
    const row=p.history?.at(-1);
    if(row?.s!==s.season)continue;
    row.title=[s.champs.includes(row.c)?'Divisionsmester':'',S.cup?.winner===row.c?cupName():''].filter(Boolean).join(' ');
  }
  if(!U().sacked)mail('Jobtilbud','Se de interesserede klubber under Manager på forsiden. Du kan vælge et nyt job indtil sæsonstart.','staff');
}
function offers() {
  const m=manager(), clubs=S.clubs.filter(c=>c.id!==U().club).sort((a,b)=>a.rep-b.rep);
  const eligible=clubs.filter(c=>c.rep<=m.rep+(U().sacked?0:19));
  const list=eligible.length>=3?eligible:clubs.slice(0,3);
  return [...new Set([list.at(-1),list[Math.floor(list.length/2)],list[(S.season+U().club)%list.length]])];
}
function managerPanel() {
  const m=manager(),u=U(),r=myClub().records||{},f=Object.keys(m.styles).sort((a,b)=>m.styles[b]-m.styles[a])[0];
  modal(`<h2>${u.sacked?'Du er blevet fyret':esc(u.name)}</h2>
  <p>${m.clubs.map(id=>esc(clubById(id).name)).join(' → ')}</p>
  <p>Omdømme ${m.rep}/99 · ${m.games} kampe · ${Math.round(100*m.wins/(m.games||1))} % sejre · ${f||u.tac.formation}</p>
  <p>${m.up} oprykninger · ${m.down} nedrykninger · ${m.kids} talenter · største handel ${money(m.fees)}</p>
  <h3>Titler</h3><p>${m.titles.map(esc).join('<br>')||'Ingen endnu'}</p>
  <h3>Klubrekorder</h3><p>${esc(r.name||'—')} · ${r.goals||0} mål i én kamp<br>${esc(r.regular||'—')} · ${r.games||0} kampe i én sæson</p>
  <h3>Jobtilbud</h3>${!S.week||u.sacked?offers().map(c=>`<p><button class="btn" data-act="job" data-id="${c.id}">${esc(c.name)} · ${c.div}. division · ${money(c.balance)}</button></p>`).join(''):'Nye tilbud ved sæsonafslutningen.'}`,u.sacked);
}
function changeClub(id) {
  if((S.week&&!U().sacked)||!offers().some(c=>c.id===id))return;
  const old=U(), m=manager();
  if(old.intake)closeIntake();
  myClub().academy=old.academy;
  m.clubs.push(id);
  S.inbox=[]; LOANC.clear();
  for(const k in talks)delete talks[k];
  startCareer(id,old.name,true);
  Object.assign(U(),{diff:old.diff,duties:old.duties,auto:old.auto,defend:old.defend});
  HSEL=null; PICK=null; VIEW='home';closeModal();save();renderHub();
}
Object.assign(ACT,{
  manager:managerPanel,
  job:d=>modal(`<h2>Tag jobbet i ${esc(clubById(+d.id).name)}?</h2><p>Du forlader din klub med det samme. Du beholder managerhistorikken. Stab, indbakke, kort og opgaver hører til klubben og nulstilles ved skift.</p><div class="row"><button class="btn go" data-act="acceptJob" data-id="${+d.id}">Tag jobbet</button><button class="btn" data-act="manager">Tilbage</button></div>`,true),
  acceptJob:d=>changeClub(+d.id)
});
