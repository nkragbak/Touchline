/* Each playable country has two divisions. Other top flights run a compact parallel season. */
function nordicLeague(name,cur,rate,first,last,towns) {
  return {name,cur,rate,first:first.split(' '),last:last.split(' '),mgr:first.split(' ')[0]+' '+last.split(' ')[0],block:[],cupName:'Forbundspokalen',
    clubs:towns.split(' ').map((city,i)=>[city+[' Atletik',' Union',' Sport',' 04'][i%4],city.slice(0,3).toUpperCase(),['#234295','#972536','#124032','#6a358a','#17354b'][i%5],i%3?'#ffffff':'#fed640'])};
}
NATIONS.se=nordicLeague('Sverige','sek',13,'Albin Nils Erik Gustaf Vilgot Oskar Emil Isak Johan Viktor Hugo Lucas Elias Axel Arvid Filip Oscar Max Ludvig Karl Anton Leo','Lindgren Holmgren Andersson Forsberg Sjöberg Berg Ekström Lindberg Lundin Larsson Persson Olsson Nilsson Johansson Dahlberg Sundin Bergman Eriksson','Malmö Stockholm Göteborg Borås Uppsala Norrköping Helsingborg Kalmar Halmstad Sundsvall Västerås Örebro Lund Växjö Umeå Eskilstuna Gävle Östersund Jönköping Trelleborg Karlstad Landskrona Falun Luleå');
NATIONS.no=nordicLeague('Norge','nok',14,'Magnus Eirik Lars Mikkel Sander Håkon Mats Sigurd Tor Henrik Jakob Olav Anders Pål Tobias Fredrik Ole Arne Even Knut Kristian','Haugen Dahl Solberg Lie Bakken Lund Berg Iversen Moen Hansen Johansen Strand Foss Kristiansen Andresen Vik Larsen Bø Nilsen Aas','Bodø Oslo Bergen Trondheim Molde Stavanger Drammen Tromsø Fredrikstad Kristiansand Sandefjord Skien Ålesund Hamar Moss Haugesund Lillehammer Narvik Levanger Bryne Kongsvinger Alta Arendal Sogndal');
function internationalSeason(top) {
  const league=[],teams=[];
  for(const [code,n] of Object.entries(NATIONS)){
    if(n===NAT()){
      for(const row of top.slice(0,2)){
        const c=clubById(row.id);
        teams.push({name:c.name,id:c.id,power:teamStrength(c.id)});
      }
      continue;
    }
    const rows=n.clubs.slice(0,12).map(([name],i)=>({name,power:69-i*1.6,pts:0,gd:0}));
    for(const a of rows)for(const b of rows)if(a!==b){
      const diff=poisson(1.35*a.power/b.power)-poisson(1.1*b.power/a.power);
      a.gd+=diff;b.gd-=diff;a.pts+=diff>0?3:diff?0:1;b.pts+=diff<0?3:diff?0:1;
    }
    rows.sort((a,b)=>b.pts-a.pts||b.gd-a.gd);
    league.push({code,rows});teams.push(...rows.slice(0,2));
  }
  const scores=[];
  let draw=shuffle(teams);
  while(draw.length>1){
    const next=[];
    for(let i=0;i<draw.length;i+=2){
      const a=draw[i],b=draw[i+1],x=poisson(1.25*a.power/b.power),y=poisson(1.25*b.power/a.power);
      const winner=x===y?(rnd()<a.power/(a.power+b.power)?a:b):x>y?a:b;
      scores.push(a.name+' '+x+'–'+y+' '+b.name+(x===y?' · '+winner.name+' vinder på straffe':''));
      next.push(winner);
    }
    draw=next;
  }
  const champ=draw[0];
  S.europe={season:S.season,league,scores,champ:champ.name};
  if(champ.id===U().club){
    book('inc','Europacuppen',300000);manager().titles.push(S.season+' · Europacuppen');
  }
  mail('Europacuppen · '+champ.name+' vinder','Se resultater og udenlandske ligaer under Liga.','news');
}
function internationalPanel() {
  const e=S.europe;
  return `<details class="panel"><summary>Europacuppen og udlandet${e?' · sæson '+e.season:''}</summary>
  <p>De to bedste fra Danmark, England, Sverige og Norge mødes efter sæsonen. Kampene simuleres på neutral bane ud fra holdstyrke. Præmie til vinderen · ${money(300000)}.</p>
  ${e?`<h3>${esc(e.champ)} vinder</h3>${e.scores.map((s,i)=>`<p>${i<4?'Kvartfinale':i<6?'Semifinale':'Finale'} · ${esc(s)}</p>`).join('')}
  ${e.league.map(l=>`<details><summary>${NATIONS[l.code].name} · 22 kampe</summary><ol>${l.rows.map(r=>`<li>${esc(r.name)} · ${r.pts} point</li>`).join('')}</ol></details>`).join('')}`:''}</details>`;
}
