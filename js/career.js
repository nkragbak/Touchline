function manager() {
  return S.manager ||= {rep:Math.round(myClub().rep*.7),clubs:[myClub().id],games:0,wins:0,up:0,down:0,fees:0,kids:0,titles:[],styles:{}};
}
// Store names because club IDs change when switching countries.
function careerMoment(label) {
  (manager().moments ||= []).push({s:S.season,club:myClub().name,label});
}
function careerTarget(n) {
  return [1,10,25,50].find(v=>v>n) || (Math.floor(n/100)+1)*100;
}
function trackGame() {
  const m=manager(), f=M.tac.u.formation;
  m.games++; m.styles[f]=(m.styles[f]||0)+1;
  const won=M.pens?M.pens.u>M.pens.o:M.g.u>M.g.o;
  if(m.games===careerTarget(m.games-1))careerMoment(m.games===1?'Første kamp':m.games+' kampe');
  if(won && ++m.wins===careerTarget(m.wins-1))careerMoment(m.wins===1?'Første sejr':m.wins+' sejre');
  if(M.fix.intl==null&&M.fix.cup&&won&&M.fix.rd===S.cup.names.length-1)m.titles.push(S.season+' · '+cupName()+' · '+myClub().name);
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
  rememberLegend(p);
  if(g>(records.goals||0)){records.goals=g;records.name=fullname(p);}
  if(r.n>(records.games||0)){records.games=r.n;records.regular=fullname(p);}
}
// Club totals include cup ties and earlier spells, but never another club's games.
function clubStory(p) {
  let games = 0, goals = 0, assists = 0;
  for (const r of p.history || []) if (r.c === p.club) {
    games += r.n; goals += r.g; assists += r.a;
  }
  return { games, goals, assists, academy: p.academyClub === p.club };
}

function playerVoice(p, story) {
  const { games, goals, assists, academy } = story;
  if (p.inj) return 'Det er svært at sidde på tribunen. Jeg savner at være med.';
  if (p.ban) return 'Jeg må heppe fra sidelinjen denne gang.';
  if (academy && !games) return 'Jeg har set de andre løbe ind så mange gange. Tænk, hvis det snart er min tur.';
  if (academy && games === 1 && goals) return 'Jeg scorede i min debut! Jeg skal lige forbi min gamle træner på akademiet.';
  if (academy && games === 1) return 'Jeg var nervøs lige indtil min første boldberøring. Så var det bare fodbold.';
  if (games >= 100) return academy
    ? 'Fra akademiet til hundrede kampe. Nu er det mig, der viser de nye rundt.'
    : 'Jeg kender hver en lyd på det her stadion. Især lige før vi scorer.';
  if (p.bench >= 4) return p.trait === 'Ambitious'
    ? 'Jeg vil spille fra start. Det er svært at vise, hvad jeg kan, fra bænken.'
    : 'Jeg holder mig klar. Der skal kun én god kamp til.';
  if (goals >= 5 && goals > assists) return 'Jeg kigger altid på målmandens fødder. De afslører tit, hvor han vil hen.';
  if (assists >= 5 && assists >= goals) return 'Det bedste er at se løbet, før forsvareren gør. Så skal bolden bare ligge der.';
  const lines = {
    Leader: 'Når nogen laver en fejl, vil jeg være den første, der giver dem et klap på skulderen.',
    Professional: 'Jeg bliver gerne lidt efter træning. Bare ti minutter mere med bolden.',
    'Big-game player': 'Når tribunen larmer så meget, at jeg knap kan høre dig, så er jeg klar.',
    'Injury prone': 'Jeg tager mig god tid til opvarmningen. Jeg vil helst være med hele sæsonen.',
    'Hot-headed': 'Jeg ved det godt. Jeg skal tælle til ti, før jeg snakker med dommeren.',
    Ambitious: 'Jeg drømmer om de store stadioner. Jeg vil se, hvor langt jeg kan nå.',
    Loyal: 'Det betyder noget for mig, at folk på tribunen kender mit navn.',
    Lazy: 'Kunne vi springe løbeturen over og gå lige til småspillet?'
  };
  if (lines[p.trait]) return lines[p.trait];
  const byPosition = {
    GK: ['Jeg elsker stilheden lige før et straffespark.', 'Hvis jeg råber lidt højt, er det bare for at hjælpe forsvaret.', 'Et rent bur er min udgave af et hattrick.'],
    DF: ['En glidende tackling i sidste sekund kan løfte hele stadion.', 'Jeg vil helst vinde bolden, før angriberen når at vende.', 'Jeg elsker at gå med op på hjørnespark.'],
    MF: ['Jeg kigger over skulderen, før jeg får bolden. Så ved jeg, hvor den skal hen.', 'Giv mig bolden, også når jeg har en mand i ryggen.', 'Jeg kunne træne lange afleveringer hele dagen.'],
    FW: ['Jeg følger alle skud helt ind. Måske taber målmanden den.', 'Jeg elsker at snige mig ind bag den sidste forsvarer.', 'Jeg har allerede øvet min næste jubelscene.']
  };
  return byPosition[p.pos][p.id % 3];
}
function storyPanel(p) {
  const story = clubStory(p);
  const title = story.games >= 100 ? 'Klublegende' : story.academy ? 'Fra akademiet' : 'I omklædningsrummet';
  const stats = story.games ? `${story.games} ${story.games === 1 ? 'kamp' : 'kampe'} for klubben · ${story.goals} mål · ${story.assists} oplæg` : '';
  return `<div class="playerVoice"><b>${title}</b><small>${stats}</small><q>${esc(playerVoice(p,story))}</q></div>`;
}

// Called once after both lineups have been credited. Keep the text as a
// snapshot in the existing result message, even if the player later moves.
function matchVoice(lineup, events) {
  let best = null;
  for (const {p} of lineup) {
    const {games,goals,academy} = clubStory(p);
    const scored = events.filter(e=>e.s==='u' && e.p===p.id).length;
    const moment = games === 100 ? [5,'100 kampe for klubben','Hundrede gange har jeg trukket den trøje over hovedet. Den her gemmer jeg.']
      : academy && games === 1 && scored ? [4,'Mål i debuten','Jeg skal lige ringe til min gamle træner på akademiet!']
      : scored >= 3 ? [3,'Hattrick',p.trait === 'Leader' ? 'Jeg tager bolden med hjem, men hele holdet skal skrive på den.' : 'Hvor mon jeg skal stille kampbolden?']
      : academy && scored && scored === goals ? [2,'Første mål for klubben','Jeg har drømt om det mål, siden jeg spillede på akademiet.']
      : academy && games === 1 ? [1,'Debut på førsteholdet','Jeg glemmer aldrig det øjeblik, jeg trådte ind på banen.']
      : null;
    if (moment && (!best || moment[0] > best.rank)) best = {rank:moment[0],name:fullname(p),title:moment[1],quote:moment[2]};
  }
  return best ? `<br><br><b>${esc(best.name)} · ${best.title}</b><br>“${best.quote}”` : '';
}

function historyPanel(p) {
  const rows=p.history||[];
  if(!rows.length)return '';
  const count=clubStory(p).games;
  return `<details><summary>${count>=100?'Klublegende · ':''}Historik · rekord ${Math.max(...rows.map(x=>x.b))} mål i én kamp</summary>
  <p>Første registrerede kamp i sæson ${rows[0].s}, uge ${rows[0].w}. Kampe · mål · oplæg</p>
  ${rows.slice().reverse().map(x=>`<p>S${x.s} · ${esc(clubById(x.c).name)} · debut i uge ${x.w} · ${x.n} · ${x.g} · ${x.a} ${esc(x.title||'')}</p>`).join('')}</details>`;
}
function careerSeason(s) {
  const m=manager(), c=myClub();
  if(s.promoted.includes(c.id)){
    m.up++;
    careerMoment('Oprykning til 1. division');
  }
  if(s.relegated.includes(c.id))m.down++;
  m.rep=clamp(m.rep+(s.met?5:-4)+(s.pos===1?6:0),1,99);
  if(s.pos===1)m.titles.push(s.season+' · '+s.div+'. division · '+c.name);
  for(const p of Object.values(S.players)){
    const row=p.history?.at(-1);
    if(row?.s!==s.season)continue;
    row.title=[s.champs.includes(row.c)?'Divisionsmester':'',S.cup?.winner===row.c?cupName():''].filter(Boolean).join(' ');
  }
  if(!U().sacked)mail('Jobtilbud','Tryk på dit portræt for at se jobtilbud i ind- og udland. Du kan vælge et nyt job indtil sæsonstart.','staff');
}
function offers() {
  const m=manager(), clubs=S.clubs.filter(c=>c.id!==U().club).sort((a,b)=>a.rep-b.rep);
  const eligible=clubs.filter(c=>c.rep<=m.rep+(U().sacked?0:19));
  const list=eligible.length>=3?eligible:clubs.slice(0,3);
  return [...new Set([list.at(-1),list[Math.floor(list.length/2)],list[(S.season+U().club)%list.length]])];
}
function jobClub(country,index) {
  const name=NATIONS[country].clubs[index][0];
  const id=foreignId(country,index), known=S.abroad?.[id];
  const div=known?.div ?? (index<DIV_SIZE?1:2);
  const rep=known?.rep ?? Math.round((div===1?84:60)-(index%DIV_SIZE)*2);
  const balance=known?.balance ?? Math.round((div===1?2200000+rep*30000:500000+rep*12000)/10000)*10000;
  return {country,id,index,name,rep,div,balance};
}
// Three stable destinations per job window. Viewing a job never generates a squad.
function foreignJobs() {
  const m=manager(), season=S.season+(S.week?1:0);
  if((S.week&&!U().sacked)||season===1||(!U().sacked&&m.moved===season))return [];
  const countries=Object.keys(NATIONS).filter(k=>k!==S.nation);
  return [0,1,2].map(i=>{
    const country=countries[((season-2)*3+U().club+i)%countries.length];
    const limit=Math.max(38,m.rep+(U().sacked?0:17)-i*8);
    const clubs=NATIONS[country].clubs.map((_,index)=>jobClub(country,index));
    clubs.sort((a,b)=>b.rep-a.rep);
    return clubs.find(c=>c.rep<=limit)||clubs.at(-1);
  });
}
function jobList() {
  const jobs=foreignJobs();
  if(S.week&&!U().sacked)return '<p>Nye tilbud ved sæsonafslutningen.</p>';
  const buttons=list=>list.map(c=>`<button class="btn" data-act="job" data-id="${c.id}">${c.country?originLabel(c.country)+' · ':''}${esc(c.name)} · ${c.div}. division</button>`).join('');
  return `<div class="row">${buttons(offers())}</div>${jobs.length?`<h3>Udlandet · sæson ${S.season+(S.week?1:0)}</h3><div class="row">${buttons(jobs)}</div>`:''}`;
}
function jobDialog(d) {
  const c=[...offers(),...foreignJobs()].find(x=>x.id===+d.id);
  if(!c)return;
  const country=c.country||S.nation;
  const goal=c.country?objectiveByRank(c.div, NATIONS[country].clubs.filter((_,i)=>{
    const other=jobClub(country,i);
    return other.div===c.div && other.rep>c.rep;
  }).length+1,DIV_SIZE,NATIONS[country].split):objectiveFor(c);
  modal(`<h2>Tag jobbet i ${esc(c.name)}?</h2>
    <p>${originLabel(country)} · ${c.div}. division · Saldo ${money(c.balance,NATIONS[country])}</p>
    <p>Bestyrelsens mål er at <b>${objectiveText(goal)}</b>.</p>
    ${c.country&&S.week?'<p>Resten af sæsonen simuleres. Du starter i den nye klub ved næste sæsonstart.</p>':''}
    <p>Du beholder dit omdømme, dine titler og din managerhistorik. Du får ny stab, indbakke og kort.</p>
    <div class="row"><button class="btn go" data-act="acceptJob" data-id="${c.id}">Tag jobbet</button><button class="btn" data-act="manager">Tilbage</button></div>`,true);
}
// Finish an interrupted season without awarding the dismissed manager any more titles.
function finishVacancy() {
  const record=JSON.parse(JSON.stringify(manager()));
  for(;S.week<=seasonWeeks();S.week++){
    playRound(false);
    if(isSplit()&&!S.split&&S.week===firstPhase())splitLeague();
  }
  endSeason();
  S.manager=record;
}
function moveLeague(job) {
  if(S.week)finishVacancy();
  const old=S, country=job.country, m=manager();
  const ids=new Map();
  // Local slot numbers are reusable. Translate every retained reference at the boundary.
  for(const c of old.clubs){
    const index=NAT().clubs.findIndex(x=>x[0]===c.name);
    const foreign=foreignClub(old.nation,index<0?c.id:index);
    ids.set(c.id,foreign.id);
    const {rep,div,balance,records,academy,cap,kit}=c;
    Object.assign(foreign,{rep,div,balance,records,academy,cap,kit});
  }
  NATIONS[country].clubs.forEach((_,i)=>ids.set(foreignId(country,i),i));
  const map=id=>ids.get(id)??id;
  const history=old.leagueHistory||{};
  history[old.nation]=old.history;
  const kept=Object.values(old.players).filter(p=>p.club!=null &&
    (p.club===old.u.club || old.abroad[p.club] || p.sellTo!=null || p.transferred));
  genWorld(country,old.uid);
  Object.assign(S,{season:old.season,manager:m,worldNews:old.worldNews,abroad:old.abroad,leagueHistory:history,history:history[country]||[]});
  delete history[country];
  m.clubs=m.clubs.map(map);
  S.bonuses=(old.bonuses||[]).map(b=>({...b,buyer:map(b.buyer),seller:map(b.seller)}));
  for(const c of S.clubs){
    const ext=foreignId(country,c.id), saved=S.abroad[ext];
    c.rep=jobClub(country,c.id).rep;
    if(saved){
      for(const key of ['div','rep','balance','records','academy','cap','kit'])if(saved[key]!=null)c[key]=saved[key];
      delete S.abroad[ext];
    }
  }
  Object.assign(S.clubs[job.index],{balance:job.balance,rep:job.rep});
  for(const p of kept){
    p.club=map(p.club);
    if(p.sellTo!=null)p.sellTo=map(p.sellTo);
    if(p.academyClub!=null)p.academyClub=map(p.academyClub);
    for(const row of p.history||[])row.c=map(row.c);
    if(S.clubs[p.club]){
      const replace=clubPlayers(p.club).find(x=>x.pos===p.pos&&x.id>=old.uid);
      if(replace)delete S.players[replace.id];
    }
    S.players[p.id]=p;
  }
  const e=old.europe;
  if(e){
    const domestic=e.league.find(l=>l.code===country)?.rows.map(r=>S.clubs.find(c=>c.name===r.name)?.id).filter(id=>id!=null);
    const rows=(e.domestic||[]).map(id=>({name:old.clubs[id].name,pts:e.points?.[id]??'–'}));
    S.europe={season:e.season,domestic:domestic?.length>=4?domestic:undefined,winners:e.winners?.map(map),
      league:[...e.league.filter(l=>l.code!==country),{code:old.nation,rows}]};
  }
  makeFixtures();makeCup();
}
function trophyIcon(i) {
  const shape=[
    '<path d="M8 9h48L44 36l-12 9-12-9z"/><path fill="#fff6" d="M14 13h12l4 26z"/>',
    '<path d="M15 10H4q0 24 24 23m21-23h11q0 24-24 23" fill="none" stroke="currentColor" stroke-width="5"/><path d="M13 5h38q0 34-19 36Q13 39 13 5"/>',
    '<circle cx="32" cy="23" r="20"/><path fill="none" stroke="#674910" stroke-width="2" d="M13 23h38M32 4q-20 19 0 38 20-19 0-38Z"/>'
  ][i];
  return `<svg aria-hidden="true" viewBox="0 0 64 64" fill="currentColor"><path d="M28 34h8v15l10 4v4H18v-4l10-4Z"/>${shape}<path fill="#fffb" d="m32 12 3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1Z"/><rect x="14" y="56" width="36" height="6" rx="2" fill="#8496ac"/></svg>`;
}
function trophyRoom() {
  const m=manager(), counts=[0,0,0];
  const titles=m.titles.map(t=>{
    const [year,name,club]=t.split(' · ');
    const kind=INT_NAMES.includes(name)?2:/^\d+\. division$/.test(name)?0:1;
    counts[kind]++;
    return {s:Number(year)||0,label:name||t,club,kind};
  });
  const rows=[...(m.moments||[]),...titles].reverse().sort((a,b)=>b.s-a.s);
  const target=careerTarget(m.wins);
  modal(`<div class="row"><button class="btn sm" data-act="manager">‹ Manager</button><h2>Trofæskab</h2></div>
    <div class="cabinet">${['Divisionstitler','Pokalturneringer','Internationale titler'].map((name,i)=>
      `<div class="${counts[i]?'won':''}">${trophyIcon(i)}<strong>${counts[i]}</strong><span>${name}</span></div>`).join('')}</div>
    <div class="careerGoal"><b>${target===1?'Første sejr':target+' sejre'}</b><progress value="${m.wins}" max="${target}"></progress>${m.wins} / ${target}</div>
    <h3>Karrierens milepæle</h3>
    ${rows.map((r,i)=>`${i&&rows[i-1].s===r.s?'':`<h4>${r.s?'Sæson '+r.s:'Tidligere titler'}</h4>`}
      <div class="careerEvent">${r.kind==null?'<i></i>':trophyIcon(r.kind)}<b>${esc(r.label)}</b><span>${esc(r.club||'')}</span></div>`).join('')||'<p>Din første kamp og din første sejr får hver sin plads her.</p>'}`,U().sacked,'careerRoom');
}
function managerPanel() {
  const m=manager(),u=U(),r=myClub().records||{},f=Object.keys(m.styles).sort((a,b)=>m.styles[b]-m.styles[a])[0];
  modal(`<div class="mgrhead"><button class="mgrav big" data-act="lookEdit" title="Ret udseende">${mgrFace(96)}</button><div><h2>${u.sacked?'Du er blevet fyret':esc(u.name)}</h2><button class="btn sm" data-act="lookEdit">Ret udseende</button></div></div>
  <button class="btn sm" data-act="trophyRoom">Trofæskab og milepæle · ${m.titles.length} ${m.titles.length===1?"titel":"titler"} ›</button>
  <p>${m.clubs.map(id=>esc(clubById(id).name)+(S.clubs[id]?' ('+NAT().name+')':'')).join(' → ')}</p>
  <p>Omdømme ${m.rep}/99 · ${m.games} kampe · ${Math.round(100*m.wins/(m.games||1))} % sejre · ${f||u.tac.formation}</p>
  <p>${m.up} oprykninger · ${m.down} nedrykninger · ${m.kids} talenter · største handel ${money(m.fees)}</p>
  <h3>Jobtilbud</h3>${jobList()}
  <h3>Klubrekorder</h3><p>${esc(r.name||'—')} · ${r.goals||0} mål i én kamp<br>${esc(r.regular||'—')} · ${r.games||0} kampe i én sæson</p>`,u.sacked);
}
function changeClub(id) {
  const old=U(), job=[...offers(),...foreignJobs()].find(c=>c.id===id);
  if((S.week&&!old.sacked)||!job)return;
  if(old.intake)closeIntake();
  myClub().academy=old.academy;
  if(job.country)moveLeague(job);
  const local=job.index??id, m=manager();
  m.clubs.push(local);
  m.moved=S.season;
  S.inbox=[]; LOANC.clear();
  for(const k in talks)delete talks[k];
  startCareer(local,old.name,true);
  careerMoment('Nyt managerjob');
  Object.assign(U(),{diff:old.diff,duties:old.duties,auto:old.auto,look:old.look});
  HSEL=null; PICK=null; LDIV=null; SEL=null; CSEL=null; CK=null; VIEW='home';closeModal();save();renderHub();
}
/* the look editor: on the start screen and from the manager card. Every change shows at once. */
function lookEditor() {
  const L=myLook(), opt=(k,v,inner,lbl)=>`<button class="lopt ${L[k]===v?'on':''}" data-act="lookSet" data-k="${k}" data-v="${esc(JSON.stringify(v))}" aria-pressed="${L[k]===v}" title="${esc(lbl)}">${inner}</button>`;
  const mini=(k,v)=>mgrFace(46,{...L,[k]:v}), sw=c=>`<i class="lsw" style="background:${c}"></i>`;
  const rows=[
    ['Ansigt',FACES.map((_,i)=>opt('face',i,mini('face',i),'Ansigt '+(i+1)))],
    ['Hudfarve',SKINS.map((c,i)=>opt('skin',c,sw(c),'Hudfarve '+(i+1)))],
    ['Frisure',HAIRS.map((_,i)=>opt('hair',i,mini('hair',i),['Kort','Sideskilning','Fej','Helt kort','Fade','Skaldet'][i]))],
    ['Hårfarve',LOOK_HAIRC.map(c=>opt('hc',c,sw(c),'Hårfarve'))],
    ['Skæg',BEARDS.map((_,i)=>opt('beard',i,mini('beard',i),['Glatbarberet','Skægstubbe','Kort skæg','Overskæg'][i]))],
    ['Briller',[false,true].map(v=>opt('glasses',v,mini('glasses',v),v?'Briller':'Uden briller'))],
    ['Tøj',Object.entries(LOOK_KITS).map(([k,[l]])=>opt('kit',k,mini('kit',k),l))]
  ];
  modal(`<div class="lookedit"><div class="lprev">${mgrFace(150)}<div class="row"><button class="btn sm" data-act="lookRandom">Tilfældig</button><button class="btn go" data-act="lookDone">Færdig</button></div></div>
    <div class="lrows"><h2>Din manager</h2>${rows.map(([t,o])=>`<div class="lrow"><span>${t}</span><div>${o.join('')}</div></div>`).join('')}</div></div>`, false, 'look');
}
function lookChanged() {
  const box=document.querySelector('#modal .mbox'), top=box?box.scrollTop:0;
  if (S && S.u) { save(); renderHub(); } else { const f=document.getElementById('startFace'); if (f) f.innerHTML=mgrFace(64); }
  lookEditor(); const nb=document.querySelector('#modal .mbox'); if (nb) nb.scrollTop=top;
}
Object.assign(ACT,{
  lookEdit:lookEditor,
  lookSet:d=>{ myLook()[d.k]=JSON.parse(d.v); lookChanged(); },
  lookRandom:()=>{ const kit=myLook().kit, L=lookFor(String(Math.random())); L.kit=kit; if (S && S.u) S.u.look=L; else START_LOOK=L; lookChanged(); },
  lookDone:()=>{ if (S && S.u) managerPanel(); else closeModal(); },
  manager:managerPanel, trophyRoom,
  job:jobDialog,
  acceptJob:d=>changeClub(+d.id)
});
// Rivalries follow the original club slots, even across promotion and relegation.
function rivalOf(c) {
  if(!c || c.country)return null;
  const order=S.nation==='dk'?[0,2,1,8,3,7,4,10,5,9,6,11,12,14,13,23,15,17,16,19,18,20,21,22]:null;
  const id=order?order[order.indexOf(c.id)^1]:c.id^1;
  return S.clubs[id];
}
function rivalry(f) {
  return f && rivalOf(S.clubs[f.h])?.id===f.a;
}
function rivalResults(c) {
  const rival=rivalOf(c);
  if(!rival)return '';
  const games=[...S.fixtures[c.div].flat(),...(S.cup?.rounds||[]).flatMap(r=>r.ties),...(S.intl?.rounds||[]).flat()]
    .filter(f=>f.hg!=null && [f.h,f.a].includes(c.id) && [f.h,f.a].includes(rival.id));
  const results=games.map(f=>{
    const score=f.h===c.id?[f.hg,f.ag]:[f.ag,f.hg];
    return score.join('–')+(f.pens?(cupWinner(f)===c.id?' (sejr på straffe)':' (tabt på straffe)'):'');
  });
  return `<p>Rival · ${clink(rival)}<br><small>${results.length?'Denne sæson · '+results.join(' · '):'Ingen indbyrdes kampe endnu i denne sæson.'}</small></p>`;
}
function rememberLegend(p) {
  const c=S.clubs[p.club];
  if(!c)return;
  const story=clubStory(p);
  if(story.games<100)return;
  const records=c.records||={}, legends=records.legends||={};
  if(!legends[p.id] && story.games===100 && isMine(p))
    S.news.unshift(fullname(p)+' bliver klublegende efter 100 kampe for '+c.name+'.');
  legends[p.id]={name:fullname(p),games:story.games,goals:story.goals};
}
// Record each performance for the club that earned it, including players sold before summer.
function awardAppearance(p,goals,rating) {
  const c=S.clubs[p.club];
  if(!c)return;
  if(c.race?.season!==S.season)c.race={season:S.season,players:{}};
  const r=c.race.players[p.id]||={name:fullname(p),age:p.age,n:0,goals:0,total:0};
  r.n++;r.goals+=goals;r.total+=Math.round(rating*10);
}
function seasonHonours(c) {
  if(c.race?.season!==S.season)return [];
  const all=Object.values(c.race.players);
  const ranked=all.filter(r=>r.n>=Math.ceil(seasonWeeks()/3))
    .sort((a,b)=>b.total/b.n-a.total/a.n || b.n-a.n || b.goals-a.goals);
  const top=all.sort((a,b)=>b.goals-a.goals||a.n-b.n)[0];
  const prizes=[];
  function add(label,r){
    if(r)prizes.push({label,name:r.name,stat:dec(r.total/(10*r.n))+' i snit'});
  }
  add('Årets spiller',ranked[0]);
  add('Årets talent',ranked.find(r=>r.age<=21));
  if(top?.goals)prizes.push({label:'Klubbens topscorer',name:top.name,stat:top.goals+' mål'});
  if(prizes.length){
    const records=c.records||={};
    records.awards=[{season:S.season,prizes},...(records.awards||[])].slice(0,10);
  }
  delete c.race;
  return prizes;
}
function awardList(prizes) {
  return `<ul class="kv">${prizes.map(r=>`<li><span>${esc(r.label)}</span><b>${esc(r.name)} · ${esc(r.stat)}</b></li>`).join('')}</ul>`;
}
function clubHonours(c) {
  const legends=Object.values(c.records?.legends||{}).sort((a,b)=>b.games-a.games);
  const years=c.records?.awards||[];
  return `<details class="panel"><summary>Klubhistorie · Rival, legender og priser</summary>
    ${rivalResults(c)}
    <h3>Klublegender</h3>${legends.length?legends.map(x=>`<p>${esc(x.name)} · ${x.games} kampe · ${x.goals} mål</p>`).join(''):'Efter 100 kampe for klubben får spilleren en fast plads her.'}
    <h3>Sæsonpriser</h3><p class="muted small">Højeste gennemsnit i mindst ${Math.ceil(seasonWeeks()/3)} ligakampe. Talenter må højst være 21 år. Topscoreren har flest ligamål.</p>
    ${years.map((y,i)=>`<details ${i?'':'open'}><summary>Sæson ${y.season}</summary>${awardList(y.prizes)}</details>`).join('')}</details>`;
}
