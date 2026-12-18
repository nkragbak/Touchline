/* Each playable country has two divisions. Other top flights run a compact parallel season. */
function nordicLeague(name,cur,rate,first,last,towns) {
  return {name,cur,rate,first:first.split(' '),last:last.split(' '),mgr:first.split(' ')[0]+' '+last.split(' ')[0],block:[],cupName:'Forbundspokalen',
    clubs:towns.split(' ').map((city,i)=>[city+[' Atletik',' Union',' Sport',' 04'][i%4],city.slice(0,3).toUpperCase(),['#234295','#972536','#124032','#6a358a','#17354b'][i%5],i%3?'#ffffff':'#fed640'])};
}
NATIONS.se=nordicLeague('Sverige','sek',13,'Albin Nils Erik Gustaf Vilgot Oskar Emil Isak Johan Viktor Hugo Lucas Elias Axel Arvid Filip Oscar Max Ludvig Karl Anton Leo','Lindgren Holmgren Andersson Forsberg Sjöberg Berg Ekström Lindberg Lundin Larsson Persson Olsson Nilsson Johansson Dahlberg Sundin Bergman Eriksson','Malmö Stockholm Göteborg Borås Uppsala Norrköping Helsingborg Kalmar Halmstad Sundsvall Västerås Örebro Lund Växjö Umeå Eskilstuna Gävle Östersund Jönköping Trelleborg Karlstad Landskrona Falun Luleå');
NATIONS.no=nordicLeague('Norge','nok',14,'Magnus Eirik Lars Mikkel Sander Håkon Mats Sigurd Tor Henrik Jakob Olav Anders Pål Tobias Fredrik Ole Arne Even Knut Kristian','Haugen Dahl Solberg Lie Bakken Lund Berg Iversen Moen Hansen Johansen Strand Foss Kristiansen Andresen Vik Larsen Bø Nilsen Aas','Bodø Oslo Bergen Trondheim Molde Stavanger Drammen Tromsø Fredrikstad Kristiansand Sandefjord Skien Ålesund Hamar Moss Haugesund Lillehammer Narvik Levanger Bryne Kongsvinger Alta Arendal Sogndal');
// Country codes are stored on people independently of the league they play in.
const origins = {...NATIONS};
origins.se.first.push(...'Viggo Sixten Gustav Simon Linus Alexander Melvin Jesper Jonathan Adrian Rasmus Hampus'.split(' '));
origins.se.last.push(...'Nyberg Wikström Lundqvist Ström Sandberg Jansson Lindström Björk Wallin Blom Karlsson Svensson'.split(' '));
origins.no.first.push(...'Bjørn Andreas Martin Jonas Stian Espen Sverre Jørgen Erling Markus Trygve Øystein'.split(' '));
origins.no.last.push(...'Berge Olsen Hauge Hagen Bergersen Lunde Myhre Strandberg Sæther Pedersen Eide Hauglid'.split(' '));
function names(code,name,first,last) {
  origins[code]={name,first:first.split(' '),last:last.split(' '),block:[]};
}
names('en','England','Oliver Jack Alfie George Harry James Henry Charlie Theo Ben Luke Ethan Marcus Oscar Reece Noah Callum Liam Mason Jude Ellis Isaac Jacob Toby Finley Samuel Nathan Elliot Lewis Harvey','Wilson Reed Bell Cooper Bennett Palmer Brooks Taylor Miller Clarke Turner Walker Wright Hughes Wood Edwards Green Smith White Johnson Hill Robinson Davies Evans Morgan Carter Thomas Hall King Adams Bailey');
origins.en.block=NATIONS.en.block;
names('es','Spanien','Álvaro Javier Hugo Mateo Pablo Martín Iker Adrián Diego Alejandro Sergio Carlos Jordi Marc Nicolás Lucas David Miguel Antonio Daniel Manuel Iván Óscar Raúl Bruno Unai Gonzalo Héctor Juan José','García López Pérez Martín Sánchez Ruiz Gómez Fernández Romero Delgado Cortés Díaz Alonso Marín Cano Navarro Castillo Ortega Molina Ramos Iglesias Torres Vega Martínez Serrano Vidal Suárez Vázquez Herrera Santos');
names('us','USA','Noah Jackson Carter Logan Jordan Cameron James Tyler Ethan Elijah Mason Caleb Landon Jayden Miles Christian Diego Mateo Lucas Owen Dylan Isaiah Austin Cole Wyatt Chase Anthony Jalen Malik Benjamin','Williams Jackson Johnson Davis Washington Carter Reed Thompson Miller Walker Jones Anderson Smith Brown Wilson Hernández Rivera García Martinez Brooks Wright Adams Robinson Moore Hill Taylor Nguyen Collins Clark Baker');
names('fr','Frankrig','Jules Hugo Lucas Antoine Théo Mathis Noé Baptiste Louis Arthur Gabriel Léo Maxime Nathan Clément Paul Raphaël Étienne Yanis Romain Kylian Enzo Adrien Maël Timothée Moussa Karim Lucien Axel Tristan','Martin Bernard Petit Girard Laurent Lefèvre Thomas Moreau Leroy Dubois Garnier Fontaine Mercier Perrin Roche Roux Dupont Blanc Chevalier André Gauthier Bernardin Diallo Leclerc Denis Renaud Durand Lambert Vincent Noël');
names('it','Italien','Luca Matteo Lorenzo Alessandro Leonardo Andrea Marco Paolo Pietro Giovanni Francesco Fabio Gabriele Nicolò Davide Riccardo Filippo Simone Tommaso Enrico Giorgio Edoardo Daniele Federico Mattia Antonio Jacopo Salvatore Alessio Stefano','Rossi Bianchi Romano Ferrari Esposito Mancini Costa Gallo Marino Rizzo Moretti Greco Colombo Conti Giordano Ricci Rinaldi Lombardi Fontana Barbieri Russo Caruso Martini Santoro Mancuso De_Luca Ferraro Villa Parisi D’Angelo');
names('de','Tyskland','Lukas Jonas Leon Julian Finn Elias Niklas Noah Paul Felix Max Emil Moritz Florian David Timo Manuel Jakob Simon Anton Jan Erik Kai Alexander Tim Ben Dennis Nico Mats Nils','Müller Schmidt Schneider Fischer Weber Wagner Schulz Becker Hoffmann Keller Meyer König Klein Vogel Bauer Schäfer Schwarz Koch Werner Neumann Lange Wolf Schmitt Braun Hartmann Richter Weiß Zimmermann Krüger Brandt');
names('nl','Holland','Daan Sem Luuk Bram Finn Lars Milan Thijs Ruben Mees Niels Jasper Sam Wout Sven Gijs Joost Matthijs Teun Jelle Tim Hugo Tijn Jesse Robin Dirk Bas Stijn Cas Jurre','de_Jong van_Dijk Jansen de_Vries van_den_Berg Bakker Visser Smit Meijer de_Boer Mulder de_Groot Bos Peters Hendriks Vermeer Vos van_Leeuwen Kuipers Dekker van_der_Meer Kramer Dijkstra Willems Jacobs de_Wit de_Graaf Maas Kok Hoekstra');
names('pt','Portugal','João Diogo Tiago Gonçalo Pedro António Francisco Miguel Rafael Duarte Afonso Rodrigo Tomás Luís José Bernardo André Bruno Rui Nuno Manuel Martim Vicente Ricardo Guilherme Paulo Henrique David Vasco Fábio','Silva Santos Ferreira Pereira Oliveira Costa Rodrigues Martins Sousa Fernandes Lopes Gomes Marques Alves Carvalho Almeida Teixeira Ribeiro Correia Mendes Nunes Cardoso Rocha Pinto Moreira Fonseca Vieira Monteiro Coelho Neves');
names('br','Brasilien','Thiago João Lucas Gabriel Caio Davi Vinícius Matheus Rafael Bruno Felipe Pedro','Souza Silva Alves Lima Pereira Oliveira Costa Ribeiro Nascimento Santos Barbosa Rocha');
names('ar','Argentina','Santiago Lautaro Julián Nicolás Mateo Tomás Thiago Franco Agustín Facundo','González Álvarez Gómez Romero Acosta Pereyra Fernández Ríos Cabrera López');
names('uy','Uruguay','Agustín Joaquín Matías Sebastián Diego Nicolás Emiliano','Rodríguez Sosa Pereira Silva Núñez Díaz Suárez');
names('mx','Mexico','José Diego Luis Santiago Carlos Jesús Miguel Emiliano','Hernández López Cruz Reyes González García Morales Flores');
names('co','Colombia','Juan Luis Andrés Johan Santiago Jhon Camilo','Díaz Moreno Sánchez Rojas Torres Vargas Ramírez');
names('ca','Canada','Logan Félix Nathan Liam Samuel Jacob Olivier','Tremblay Roy Martin Wilson Campbell Gagnon Brown');
names('be','Belgien','Milan Thibaut Jules Arthur Jasper Louis Mathis','Peeters Janssens Dubois Maes Lambert Claes Willems');
names('ch','Schweiz','Luca Noah Simon Fabian Florian Yann Loïc','Meier Schmid Keller Bieri Frei Müller Favre');
names('at','Østrig','Lukas Felix Florian Tobias Leon Stefan David','Gruber Huber Bauer Wagner Hofer Eder Steiner');
names('pl','Polen','Jakub Michał Piotr Kacper Jan Łukasz Bartosz','Nowak Kowalski Wiśniewski Wójcik Zieliński Mazur Król');
names('hr','Kroatien','Luka Ivan Ante Josip Marko Nikola Dario','Horvat Kovačić Babić Marić Perić Jurić Novak');
names('rs','Serbien','Dušan Nikola Marko Filip Luka Stefan Miloš','Petrović Jović Nikolić Ilić Marković Savić Pavlović');
names('tr','Tyrkiet','Emir Arda Yusuf Can Mehmet Kerem Ömer','Yılmaz Demir Kaya Çelik Şahin Öztürk Aydın');
names('is','Island','Jón Ari Aron Bjarni Einar Ólafur Guðmundur','Einarsson Jónsson Ólafsson Magnússon Guðmundsson Arnarson Karlsson');
names('fi','Finland','Eero Olli Lauri Joonas Onni Mikael Aleksi','Korhonen Virtanen Mäkinen Laine Nieminen Koskinen Heikkinen');
names('ie','Irland','Conor Liam Sean Cian Finn Patrick Jack','Murphy Kelly Walsh Byrne O’Connor Ryan Doyle');
names('gh','Ghana','Kwame Kofi Kojo Samuel Emmanuel Daniel Joseph','Mensah Owusu Boateng Asante Osei Appiah Addo');
names('ng','Nigeria','Chinedu Samuel Victor Oluwaseun Emmanuel David Chukwudi','Okafor Adeyemi Musa Okeke Ibrahim Balogun Eze');
names('ml','Mali','Ibrahim Moussa Seydou Adama Oumar Amadou Mamadou','Diarra Traoré Coulibaly Keïta Diallo Konaté Cissé');
names('sn','Senegal','Mamadou Cheikh Abdoulaye Ousmane Ibrahima Pape Ismaïla','Ndiaye Diop Sarr Fall Ba Sow Gueye');
names('ma','Marokko','Youssef Amine Achraf Bilal Zakaria Adam Hamza','Bennani El_Idrissi Amrani Benali Alaoui Haddad Tazi');
names('ci','Elfenbenskysten','Kouamé Wilfried Franck Serge Koffi Yao Jean','Koné Kouassi Bamba Touré Ouattara Kamara Yao');
names('jp','Japan','Ren Yuto Haruto Riku Kaito Hiroki Daichi','Tanaka Satō Suzuki Takahashi Ito Nakamura Yamamoto');
names('kr','Sydkorea','Min-jun Ji-ho Seo-jun Hyun-woo Ji-hun Jun-seo Do-yun','Kim Lee Park Choi Kang Jeong Han');
names('au','Australien','Lachlan Jack Noah Oliver Riley Cooper Ethan','Smith Wilson Mitchell Harris Taylor Martin Walker');

function league(code,cupName,suffixes,cities) {
  const n=origins[code], us=code==='us', used=new Set();
  const clubs=cities.split(' ').map((entry,i)=>{
    const city=entry.replaceAll('_',' ');
    const letters=entry.normalize('NFD').replace(/[^a-zA-Z]/g,'').toUpperCase();
    let short=letters.slice(0,3);
    for(let k=3;used.has(short);k++) short=letters.slice(0,2)+(letters[k]||k);
    used.add(short);
    const color=['#163d85','#a62838','#0f654c','#793079','#154151','#c64212','#24314a','#1766af'][i%8];
    return [city+' '+suffixes[i%suffixes.length],short,color,i%3?'#ffffff':'#ffda51'];
  });
  NATIONS[code]={...n,cupName,clubs,split:us,cur:us?'usd':'eur',rate:us?1.3:1.2,mgr:n.first[1]+' '+n.last[3].replaceAll('_',' ')};
}
league('es','Copa Nacional',['Unión','Azul','Deportivo','Atlético','Sur'],'Madrid Barcelona Valencia Sevilla Bilbao Málaga Zaragoza Granada Vigo Alicante Valladolid Girona Murcia Córdoba Oviedo Santander Burgos Cádiz Almería Salamanca Tarragona Huelva Elche Toledo');
league('us','American Open Cup',['Stars','Wolves','Union','City','Rovers'],'New_York Los_Angeles Miami Seattle Atlanta Austin Portland Chicago Boston Dallas Denver Orlando Columbus Charlotte Nashville Detroit Houston Phoenix San_Diego Tampa Sacramento Philadelphia Minneapolis Indianapolis');
league('fr','Coupe Nationale',['Étoile','Sport','Union','Avenir','Olympique'],'Paris Marseille Lyon Lille Nice Rennes Nantes Bordeaux Lens Monaco Toulouse Strasbourg Brest Metz Dijon Reims Angers Caen Nancy Rouen Grenoble Montpellier Amiens Tours');
league('it','Coppa Nazionale',['Calcio','Stella','Unione','Sport','Azzurri'],'Milano Roma Napoli Torino Firenze Bologna Genova Bergamo Verona Palermo Parma Udine Pisa Venezia Brescia Bari Lecce Modena Cagliari Perugia Como Siena Padova Vicenza');
league('de','Bundespokal',['Union','Adler','Viktoria','Vorwärts','Rot-Weiß'],'München Dortmund Berlin Leipzig Hamburg Stuttgart Köln Frankfurt Bremen Düsseldorf Mainz Freiburg Hannover Dresden Nürnberg Essen Karlsruhe Bochum Kiel Münster Augsburg Rostock Magdeburg Aachen');
league('nl','Oranjebeker',['Sport','Unie','Vooruit','Ster','Oranje'],'Amsterdam Rotterdam Eindhoven Utrecht Alkmaar Enschede Arnhem Groningen Tilburg Breda Zwolle Nijmegen Haarlem Maastricht Almere Dordrecht Venlo Emmen Leeuwarden Leiden Delft Gouda Apeldoorn Deventer');
league('pt','Taça Nacional',['União','Estrela','Atlético','Sport','Real'],'Lisboa Porto Braga Faro Coimbra Setúbal Funchal Guimarães Aveiro Leiria Viseu Évora Cascais Amadora Portimão Chaves Sintra Beja Tomar Barcelos Covilhã Lagos Viana Santarém');

const originCodes=Object.keys(origins);
function foreignOrigin(){
  const links={dk:'se no is de',no:'se dk is fi',se:'dk no fi is',en:'ie fr nl pt',es:'ar uy br co',us:'mx ca co ar',fr:'sn ml ma ci',de:'at ch pl tr',it:'hr rs ar br',nl:'be de dk se',pt:'br br es ar'};
  return rnd()<.55 ? pick(links[S.nation].split(' ')) : pick(originCodes.filter(k=>k!==S.nation));
}
/* Flags are drawn, not emoji: Windows shows a flag emoji as two letters ("IS"). 30x20 SVG, simplified. */
const FLAG_DRAW=(()=>{
  const r=(x,y,w,h,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
  const v3=(a,b,c)=>r(0,0,10,20,a)+r(10,0,10,20,b)+r(20,0,10,20,c);
  const h3=(a,b,c)=>r(0,0,30,7,a)+r(0,6.67,30,6.67,b)+r(0,13.33,30,6.67,c);
  const nordic=(f,c,inner)=>r(0,0,30,20,f)+r(8,0,4,20,c)+r(0,8,30,4,c)+(inner?r(9,0,2,20,inner)+r(0,9,30,2,inner):'');
  const star=(x,y,R,c)=>{let d='';for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?R*.4:R;d+=(i?'L':'M')+(x+q*Math.cos(a)).toFixed(2)+' '+(y+q*Math.sin(a)).toFixed(2);}return `<path d="${d}Z" fill="${c}"/>`;};
  const circ=(x,y,R,c)=>`<circle cx="${x}" cy="${y}" r="${R}" fill="${c}"/>`;
  return {
    dk:nordic('#c8102e','#fff'), se:nordic('#006aa7','#fecc00'), no:nordic('#ba0c2f','#fff','#00205b'),
    fi:nordic('#fff','#002f6c'), is:nordic('#02529c','#fff','#dc1e35'),
    en:r(0,0,30,20,'#fff')+r(13,0,4,20,'#ce1124')+r(0,8,30,4,'#ce1124'),
    ch:r(0,0,30,20,'#da291c')+r(13,4,4,12,'#fff')+r(9,8,12,4,'#fff'),
    fr:v3('#002395','#fff','#ed2939'), it:v3('#009246','#fff','#ce2b37'), be:v3('#000','#fdda24','#ef3340'),
    ie:v3('#169b62','#fff','#ff883e'), ml:v3('#14b53a','#fcd116','#ce1126'), ci:v3('#f77f00','#fff','#009e60'),
    sn:v3('#00853f','#fdef42','#e31b23')+star(15,10,3.2,'#00853f'), ng:v3('#008751','#fff','#008751'),
    mx:v3('#006847','#fff','#ce1126')+circ(15,10,2.4,'#8c5a2b'),
    ca:r(0,0,30,20,'#fff')+r(0,0,7.5,20,'#d52b1e')+r(22.5,0,7.5,20,'#d52b1e')+star(15,10,4.2,'#d52b1e'),
    de:h3('#000','#dd0000','#ffce00'), nl:h3('#ae1c28','#fff','#21468b'), at:h3('#ed2939','#fff','#ed2939'),
    hr:h3('#ff0000','#fff','#171796')+r(12,5,6,7,'#ff0000')+r(12,5,2,2,'#fff')+r(16,5,2,2,'#fff')+r(14,7,2,2,'#fff')+r(12,9,2,2,'#fff')+r(16,9,2,2,'#fff'),
    rs:h3('#c6363c','#0c4076','#fff'), gh:h3('#ce1126','#fcd116','#006b3f')+star(15,10,3,'#000'),
    ar:h3('#74acdf','#fff','#74acdf')+circ(15,10,2,'#f6b40e'),
    co:r(0,0,30,10,'#fcd116')+r(0,10,30,5,'#003893')+r(0,15,30,5,'#ce1126'),
    pl:r(0,0,30,10,'#fff')+r(0,10,30,10,'#dc143c'),
    es:r(0,0,30,20,'#aa151b')+r(0,5,30,10,'#f1bf00'),
    pt:r(0,0,30,20,'#ff0000')+r(0,0,12,20,'#006600')+circ(12,10,3.6,'#ffcc00')+circ(12,10,2.2,'#ff0000'),
    us:r(0,0,30,20,'#fff')+[0,2,4,6,8,10,12].map(i=>r(0,i*20/13,30,20/13,'#b22234')).join('')+r(0,0,13,10.77,'#3c3b6e'),
    uy:r(0,0,30,20,'#fff')+[1,3,5,7].map(i=>r(0,i*20/9,30,20/9,'#0038a8')).join('')+r(0,0,11,11.1,'#fff')+circ(5.5,5.5,3,'#fcd116'),
    br:r(0,0,30,20,'#009c3b')+'<path d="M15 2.5L27.5 10 15 17.5 2.5 10Z" fill="#ffdf00"/>'+circ(15,10,4.4,'#002776'),
    tr:r(0,0,30,20,'#e30a17')+circ(11.5,10,5,'#fff')+circ(12.8,10,4,'#e30a17')+star(18.3,10,2.6,'#fff'),
    ma:r(0,0,30,20,'#c1272d')+'<path d="M15 5.2L17.8 13.9 10.5 8.5H19.5L12.2 13.9Z" fill="none" stroke="#006233" stroke-width="1.1"/>',
    jp:r(0,0,30,20,'#fff')+circ(15,10,6,'#bc002d'),
    kr:r(0,0,30,20,'#fff')+'<path d="M9.5 10A5.5 5.5 0 0 1 20.5 10Z" fill="#cd2e3a"/><path d="M9.5 10A5.5 5.5 0 0 0 20.5 10Z" fill="#0047a0"/>'+circ(12.25,10,2.75,'#cd2e3a')+circ(17.75,10,2.75,'#0047a0'),
    au:r(0,0,30,20,'#012169')+r(0,4,15,2,'#fff')+r(6.5,0,2,10,'#fff')+r(0,4.4,15,1.2,'#c8102e')+r(6.9,0,1.2,10,'#c8102e')+star(7.5,15,2.4,'#fff')+star(22,5,1.3,'#fff')+star(25.5,10,1.3,'#fff')+star(22,16,1.3,'#fff')
  };
})();
function flagSvg(code){
  const d=FLAG_DRAW[code];
  return d?`<svg class="flag" viewBox="0 0 30 20" aria-hidden="true">${d}</svg>`:'';
}
/* the country with its flag, for HTML. Inside <option> use origins[code].name: an option can't hold an image. */
function originLabel(code){
  const n=origins[code];
  if(!n)return '';
  return flagSvg(code)+' '+n.name;
}

// One calendar for all four competitions. Only the manager's opponent needs a squad.
const INT_NAMES = ['Champions Cup','Europa Cup','American Cup','World Club Cup'];
const INT_PRIZES = [500000,250000,300000,600000];
const intLabel = f => INT_NAMES[f.intl]+' · '+f.stage;
const ourTie = f => f.h===U().club || f.a===U().club;
function guestClub(i) {
  const [name,country,short,color]=[
    ['Toronto North','ca','TOR','#a42438'],['Vancouver Harbour','ca','VAN','#235889'],
    ['Monterrey Sol','mx','MON','#ce7122'],['Puebla Azul','mx','PUE','#247284'],
    ['Rio Estrela','br','RIO','#167654']
  ][i];
  const id=900+i;
  S.abroad ||= {};
  S.abroad[id] ||= {id,name:name+' ('+origins[country].name+')',country,short,c1:color,c2:'#ffffff',rep:i===4?86:72,div:1,balance:2e6};
  return id;
}
function startInternational() {
  const domestic=S.europe?.domestic || S.clubs.filter(c=>c.div===1).map(c=>c.id);
  const a=[],b=[],america=[];
  for(const [code,n] of Object.entries(NATIONS)){
    const last=S.europe?.league?.find(l=>l.code===code)?.rows;
    const ids=code===S.nation ? domestic : [0,1,2,3].map(i=>{
      const rank=n.clubs.findIndex(c=>c[0]===last?.[i]?.name);
      return foreignClub(code,rank<0?i:rank).id;
    });
    if(code==='us'){america.push(...ids.slice(0,4)); continue;}
    a.push(ids[0]);
    (['en','es','de','it','fr','pt'].includes(code)?a:b).push(ids[1]);
    b.push(ids[2]);
    if(code==='en'||code==='es') b.push(ids[3]);
  }
  america.push(...[0,1,2,3].map(guestClub));
  const free=[];
  for(let w=2;w<=seasonWeeks();w++) if(!S.cup?.weeks.includes(w)) free.push(w);
  const weeks=Array.from({length:8},(_,i)=>free[Math.round(i*(free.length-1)/7)]);
  shuffle(a);
  const groups=[0,4,8,12].map(i=>a.slice(i,i+4));
  S.intl={season:S.season,weeks,groups,entries:[a,shuffle(b),shuffle(america),[]],winners:[],rounds:[]};
  drawInternational();
}
function groupTable(g) {
  const t=S.intl, rows=t.groups[g].map(id=>({id,pts:0,gd:0,gf:0}));
  for(const round of t.rounds) for(const f of round){
    if(f.group!==g || f.hg==null) continue;
    for(const id of [f.h,f.a]){
      const r=rows.find(x=>x.id===id), home=id===f.h;
      const d=home?f.hg-f.ag:f.ag-f.hg;
      r.pts+=d>0?3:d===0?1:0; r.gd+=d; r.gf+=home?f.hg:f.ag;
    }
  }
  return rows.sort((a,b)=>b.pts-a.pts||b.gd-a.gd||b.gf-a.gf);
}
function drawInternational() {
  const t=S.intl, rd=t.rounds.length, ties=[];
  if(rd>=8)return;
  function add(intl,h,a,stage,group){
    ties.push({intl,h,a,stage,group,rd,cup:true,neutral:stage==='Finale',hg:null,ag:null,w:t.weeks[rd]});
  }
  if(rd<3) t.groups.forEach((g,i)=>{
    const [a,b,c,d]=[[0,1,2,3],[2,0,1,3],[3,0,1,2]][rd];
    const label='Gruppe '+'ABCD'[i]+' · '+(rd+1)+'/3';
    add(0,g[a],g[b],label,i); add(0,g[c],g[d],label,i);
  });
  if(rd===6)t.entries[3]=[...t.winners.slice(0,3),guestClub(4)];
  for(const [k,start] of [3,2,3,6].entries()){
    if(rd<start || (rd>=6 && k!==3))continue;
    let ids=t.entries[k];
    if(rd>start)ids=t.rounds[rd-1].filter(f=>f.intl===k).map(cupWinner);
    else if(k===0){
      const tables=t.groups.map((_,i)=>groupTable(i));
      ids=tables.flatMap((rows,i)=>[rows[0].id,tables[i^1][1].id]);
    }
    for(let i=0;i<ids.length;i+=2)add(k,ids[i],ids[i+1],({16:'Ottendedelsfinale',8:'Kvartfinale',4:'Semifinale',2:'Finale'})[ids.length]);
  }
  t.rounds.push(ties);
}
function visitingSquad(id) {
  const c=clubById(id);
  if(!c.country || S.visitor?.club===id)return;
  Object.assign(c,{formation:c.formation||'4-3-3',mentality:0,fam:75,cap:c.cap||32000});
  const players={}, known=clubPlayers(id).filter(available);
  for(const [pos,count] of Object.entries({GK:2,DF:7,MF:7,FW:5})){
    for(let i=known.filter(p=>p.pos===pos).length;i<count;i++){
      const p=genPlayer(pos,28+c.rep*.48+rf(-8,6),undefined,c.country);
      p.club=id; players[p.id]=p;
    }
  }
  S.visitor={club:id,players};
}
function internationalFixture(until=S.week,simulate=false) {
  if(!S.u || !until)return null;
  if(S.intl?.season!==S.season)startInternational();
  const t=S.intl;
  while(!t.done && t.weeks[t.rounds.length-1]<=until){
    const round=t.rounds.at(-1), mine=round.find(ourTie);
    if(!simulate && mine && mine.hg==null && mine.w===until){
      visitingSquad(mine.h===U().club?mine.a:mine.h);
      return mine;
    }
    for(const f of round){
      if(f.hg==null){
        const ratio=clubById(f.h).rep/clubById(f.a).rep;
        f.hg=poisson((f.neutral?1.25:1.4)*ratio); f.ag=poisson(1.25/ratio);
        if(f.group==null && f.hg===f.ag)f.pens=penSim(f.h,f.a);
      }
      if(f.neutral){
        const id=cupWinner(f);
        t.winners[f.intl]=id;
        const score=f.hg+'–'+f.ag+(f.pens?' ('+f.pens.join('–')+' på straffe)':'');
        const text=INT_NAMES[f.intl]+' · '+clubById(f.h).name+' '+score+' '+clubById(f.a).name+' · '+clubById(id).name+' vinder.';
        (S.worldNews||=[]).unshift({season:S.season,text});
        S.worldNews.length=Math.min(8,S.worldNews.length);
        S.news.unshift(text);
      }
    }
    if(t.rounds.length===8)t.done=true;
    else drawInternational();
  }
  return null;
}
function finishInternational(f) {
  const win=f.group==null?cupWinner(f)===U().club:M.g.u>M.g.o;
  let note='';
  if(f.neutral && win){
    const prize=INT_PRIZES[f.intl];
    book('inc',INT_NAMES[f.intl],prize);
    manager().titles.push(S.season+' · '+INT_NAMES[f.intl]+' · '+myClub().name);
    (U().trophies ||= []).push({s:S.season,t:INT_NAMES[f.intl]});
    note='Vi har vundet '+INT_NAMES[f.intl]+' og '+money(prize)+'!';
  } else if(f.group==null)note=win?'Vi er videre!':'Vi er ude af turneringen.';
  internationalFixture();
  if(f.group!=null){
    const rank=groupTable(f.group).findIndex(r=>r.id===U().club)+1;
    note='Nr. '+rank+' i gruppen. '+(f.rd===2?(rank<=2?'Vi er videre!':'Vi er ude af turneringen.'):'De to bedste går videre.');
  }
  const pens=M.pens?' ('+M.pens.u+'–'+M.pens.o+' på straffe)':'';
  mail(intLabel(f),esc(scoreText()+pens+' mod '+oppClub().name+'. '+note),'result');
  for(const p of clubPlayers(U().club))p.fit=Math.min(100,p.fit+14+U().staff.fitness.r*.5);
}
function internationalSeason(top) {
  internationalFixture(seasonWeeks(),true);
  const league=[];
  for(const [code,n] of Object.entries(NATIONS)){
    if(code===S.nation)continue;
    const rows=n.clubs.map((_,i)=>jobClub(code,i)).filter(c=>c.div===1)
      .map(c=>({name:c.name,power:28+c.rep*.48,pts:0,gd:0}));
    for(const a of rows)for(const b of rows)if(a!==b){
      const diff=poisson(1.35*a.power/b.power)-poisson(1.1*b.power/a.power);
      a.gd+=diff;b.gd-=diff;a.pts+=diff>0?3:diff?0:1;b.pts+=diff<0?3:diff?0:1;
    }
    rows.sort((a,b)=>b.pts-a.pts||b.gd-a.gd);
    league.push({code,rows});
  }
  S.europe={season:S.season,league,domestic:top.map(r=>r.id),points:Object.fromEntries(top.map(r=>[r.id,r.pts])),winners:S.intl.winners};
  delete S.visitor;
}
function internationalPanel() {
  const e=S.europe;
  if(S.intl?.season!==S.season)startInternational();
  const t=S.intl, me=U().club;
  const club=id=>id===me?'<b>'+esc(myClub().name)+'</b>':esc(clubById(id).name);
  const own=t.entries.findIndex(ids=>ids.includes(me));
  const next=t.rounds.flat().find(f=>ourTie(f)&&f.hg==null);
  const info=next?intLabel(next)+' · uge '+next.w:own<0?'Ikke kvalificeret':INT_NAMES[own]+' · fra uge '+t.weeks[[0,2,3][own]];
  const format=['Fire grupper. De to bedste går videre på point, målforskel og scorede mål.','16 hold · knockout','Fire amerikanske klubber og fire gæster fra Canada og Mexico.','De tre pokalvindere og en gæst fra Brasilien.'];
  return `<details class="panel"><summary>Internationale turneringer · ${esc(info)}</summary>
    <p>${S.nation==='us'?'Top 4 spiller American Cup.':`Nr. 1${['en','es','de','it','fr','pt'].includes(S.nation)?' og 2':''} spiller Champions Cup. Resten af top ${['en','es'].includes(S.nation)?4:3} spiller Europa Cup.`} Pladserne følger sidste sæsons 1. division. I første sæson gælder startrækkefølgen.</p>
    ${S.worldNews?.length?`<details><summary>Internationalt nyt</summary>${S.worldNews.map(n=>`<p>Sæson ${n.season} · ${esc(n.text)}</p>`).join('')}</details>`:''}
    ${INT_NAMES.map((name,k)=>{
      const matches=t.rounds.flat().filter(f=>f.intl===k);
      return `<details ${next?.intl===k?'open':''}><summary>${name} · ${t.winners[k]!=null?'Vinder · '+club(t.winners[k]):'Fra uge '+t.weeks[[0,2,3,6][k]]}</summary>
        <p>${format[k]} Vinderpræmie · ${money(INT_PRIZES[k])}</p>
        ${k===0?t.groups.map((g,i)=>`<details ${g.includes(me)?'open':''}><summary>Gruppe ${'ABCD'[i]}</summary><ol>${groupTable(i).map(r=>`<li>${club(r.id)} · ${r.pts} point · målscore ${r.gf}–${r.gf-r.gd}</li>`).join('')}</ol></details>`).join(''):''}
        ${[true,false].map(ours=>{
          const fixtures=matches.filter(f=>ourTie(f)===ours);
          if(!fixtures.length)return '';
          const rows=fixtures.map(f=>`<p><small>Uge ${f.w} · ${f.stage}</small> · ${club(f.h)} ${f.hg==null?'–':f.hg+'–'+f.ag} ${club(f.a)} ${f.pens?'('+f.pens.join('–')+' på straffe)':''}</p>`).join('');
          return ours?rows:`<details><summary>Andre kampe (${fixtures.length})</summary>${rows}</details>`;
        }).join('')}</details>`;
    }).join('')}
    ${e?`<details><summary>Udlandet · sæson ${e.season}</summary>
      ${e.winners?.map((id,i)=>`<p>${INT_NAMES[i]} · ${club(id)}</p>`).join('') || esc(e.champ||'')}
      ${e.league.map(l=>`<details><summary>${NATIONS[l.code].name} · 22 kampe</summary><ol>${l.rows.map(r=>`<li>${esc(r.name)} · ${r.pts} point</li>`).join('')}</ol></details>`).join('')}</details>`:''}</details>`;
}
