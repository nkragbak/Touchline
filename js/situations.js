/* One description and one set of participants for both renderers. */
const SIGNATURES = {
  finish: 'Klinisk afslutter · +2 i afslutning uden pres',
  burst: 'Lynstarter · 8 % hurtigere det første sekund',
  pass: 'Spilfordeler · +2 i aflevering i dybden',
  wall: 'Forsvarsklippe · +2 i tacklinger',
  air: 'Luftens konge · +2 ved hovedstød',
  big: 'Storkampsspiller · +1 i skud og afleveringer i pokalen',
  lead: 'Leder · dæmper holdets moraltab ved nederlag med ét point',
  touch: 'Tekniker · +2 i dribling og førsteberøring'
};
function specialties(p) {
  const keys = { GK:['lead'], DF:['wall','air','lead','burst'], MF:['pass','touch','lead','big','burst'], FW:['finish','air','burst','big','touch'] }[p.pos] || [];
  return keys.filter((k,i) => ((p.id * (37 + i * 12) + 13 * i) % 101) < 24).slice(0,3);
}
const hasSkill = (p,k) => specialties(p).includes(k);
function attackScene() {
  const t = M.tac.u, out = M.on.u.filter(x => x.pos !== 'GK');
  if (!out.length) return null;
  const adv = muNow().list.filter(x => x.s === 'u');
  const pool = ['shot','pair','loose','one','short','cut'];
  const add = k => pool.push(k,k,k,k);
  if (t.style === 2) add(t.press === 0 ? 'counter' : 'pace');
  if (!t.style) add('short');
  if (t.width === 2) { add('flank'); add('cut'); }
  if (!t.width) add('mid');
  if (t.press === 2) add('press');
  for (const a of adv) add(a.k);
  const k = pick(pool), side = adv.find(a => a.flank)?.flank || pick(['L','R']);
  const wide = ['air','flank','cut'].includes(k);
  const flank=wide ? out.filter(x=>x.side===side) : [];
  const car = wpick(flank.length?flank:out,x => wide ? (x.pos==='DF'?1:4) :
    ['pace','one','counter'].includes(k) ? (x.pos === 'FW' ? 4 : 1) * P(x.id).a.pac ** 2 :
    x.pos === 'MF' ? 5 : x.pos === 'FW' ? 3 : 1);
  const n = pname(P(car.id)), left = side==='L';
  const [label,y,a,d] = {
    shot:['har plads til et langskud',26,3,5], pair:['går frem i en to mod én',29,1,1],
    loose:['er først på returen efter en redning',15,2,3], one:['er alene med målmanden',21,0,0],
    short:['kan spille et-to ved feltet',23,3,4], cut:['er ved baglinjen og kan spille skråt tilbage',6,3,4],
    air:['kan slå et højt indlæg til en stærk hovedstødsspiller',19,3,4],
    flank:['har plads på '+(left?'venstre':'højre')+' kant',25,3,4],
    pace:['har løbet en dyb aflevering op bag forsvaret',27,2,2],
    counter:['fører kontraen, tre mod to',36,2,2], mid:['bryder igennem centralt',25,3,3],
    press:['erobrer bolden efter højt pres',24,2,3]
  }[k];
  const cause=adv.find(a=>a.k===k);
  // Only explain advantages the current matchup actually grants.
  const tactical = cause && {
    pace:`Vores angribere er hurtigere. ${n} er løbet fri!`,
    press:`Vores høje pres virker. ${n} har vundet bolden!`,
    mid:`Vi er flere på midten. ${n} bryder igennem!`,
    flank:`Vi er i overtal på ${left?'venstre':'højre'} kant. ${n} har plads!`,
    air:`Vi har en stærk angriber i feltet. ${n} kan slå indlæg!`
  }[k];
  return { k, id:car.id, text:tactical || n+' '+label+'!', x:wide ? left?7:61 : rf(27,41), y:y+rf(-2,2), a,d };
}
function placeScene(s,c) {
  const mates = H.ents.filter(e=>e.side==='a' && e!==c);
  mates.forEach((e,i)=>{
    const dir = c.x < 34 ? 1 : -1;
    e.x = ['air','flank','cut'].includes(s.k) ? 34 + (i-1)*7 : clamp(c.x + dir*[10,-11,3,18][i],4,64);
    e.y = s.k==='cut' ? 7+i*4 : s.k==='short' ? c.y-4+i*3 : Math.max(6,c.y-7+i*2);
    e.lane = {x:e.x,dy:i-1};
    e.tx=e.x; e.ty=e.y;
  });
  H.ents.filter(e=>e.side==='d').forEach((e,i)=>{
    const chase = ['pace','one'].includes(s.k);
    e.x = 34 + [0,-9,9,-16,16][i];
    e.y = chase ? c.y+4 : s.k==='cut' ? 4+i*2 : Math.max(4,c.y-6-i%2*4);
    e.tx=e.x; e.ty=e.y;
  });
}
function defensiveChoice(A,D) {
  M.defCount = (M.defCount || 0) + 1; M.phase='cover';
  const best = pick([0,1,2]), options = ['Luk afleveringsvejen','Bliv mellem bold og mål','Gå i tacklingen'];
  const cue = ['En fri angriber løber mod bageste stolpe.','Boldholderen har fuld kontrol og søger ind i feltet.','Bolden springer langt fra angriberens fod.'][best];
  modal(`<h2>${M.min}′ · Forsvar målet</h2><p>${cue}</p><p class="muted">Læs spillet. Det bedste valg sænker afslutningens målsandsynlighed med 25 %. Et forkert valg øger den med 12,5 %.</p><div class="row">${options.map((v,i)=>`<button class="btn" data-act="cover" data-i="${i}">${v}</button>`).join('')}</div>`,true);
  M.cover = {best,A,D};
}
