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
function originLabel(code){
  const n=origins[code];
  if(!n)return '';
  const flag=code==='en'?'🏴\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}':Array.from(code,c=>String.fromCodePoint(127397+c.toUpperCase().charCodeAt(0))).join('');
  return flag+' '+n.name;
}

function internationalSeason(top) {
  const league=[],teams=[],runners=[];
  function qualify(code,rows){
    if(code==='us')return;
    teams.push(rows[0]);
    runners.push(rows[1]);
  }
  for(const [code,n] of Object.entries(NATIONS)){
    if(n===NAT()){
      qualify(code,top.slice(0,2).map(row=>{
        const c=clubById(row.id);
        return {name:c.name,id:c.id,power:teamStrength(c.id)};
      }));
      continue;
    }
    const rows=n.clubs.slice(0,12).map(([name],i)=>({name,power:69-i*1.6,pts:0,gd:0}));
    for(const a of rows)for(const b of rows)if(a!==b){
      const diff=poisson(1.35*a.power/b.power)-poisson(1.1*b.power/a.power);
      a.gd+=diff;b.gd-=diff;a.pts+=diff>0?3:diff?0:1;b.pts+=diff<0?3:diff?0:1;
    }
    rows.sort((a,b)=>b.pts-a.pts||b.gd-a.gd);
    league.push({code,rows});qualify(code,rows);
  }
  // The ten champions qualify directly. Draw six second-placed clubs for a full bracket.
  teams.push(...shuffle(runners).slice(0,16-teams.length));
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
  <p>De ti europæiske mestre og seks lodtrukne sølvvindere mødes efter sæsonen. Kampene simuleres på neutral bane ud fra holdstyrke. Præmie til vinderen · ${money(300000)}.</p>
  ${e?`<h3>${esc(e.champ)} vinder</h3>${e.scores.map((s,i)=>`<p>${i<e.scores.length-7?'Ottendedelsfinale':i<e.scores.length-3?'Kvartfinale':i<e.scores.length-1?'Semifinale':'Finale'} · ${esc(s)}</p>`).join('')}
  ${e.league.map(l=>`<details><summary>${NATIONS[l.code].name} · 22 kampe</summary><ol>${l.rows.map(r=>`<li>${esc(r.name)} · ${r.pts} point</li>`).join('')}</ol></details>`).join('')}`:''}</details>`;
}
