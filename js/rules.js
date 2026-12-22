/* ---------- how it works ---------- */
function rulesControls() {
  return `<h3>Angreb</h3><ul class="rules">
    <li><b>Tag dig tid.</b> Når din spiller får bolden, stopper tiden. Du kan sigte i ro og mag.</li>
    <li><b>Aflevér.</b> Tryk på en medspiller. Mens bolden er på vej, kan du trykke på den næste spiller for at spille den direkte videre.</li>
    <li><b>Stikning.</b> Tryk på græsset, og træk en medspiller hen til den gule ring. Du kan også tegne løbet først.</li>
    <li><b>Sigt.</b> Start i cirklen om boldholderen. Træk baglæns, så pilen peger mod målet. Sigt et andet sted for at aflevere eller slå et indlæg.</li>
    <li><b>Vælg kraft.</b> Et kort træk giver et placeret skud. Træk længere for at skyde hårdt. Slip, når pilen peger det rigtige sted hen.</li>
    <li><b>Spark.</b> Tryk midt på den store bold for at skyde fladt eller under midten for at løfte skuddet. Tryk ude i siden for at skrue bolden den modsatte vej. Tryk uden for bolden for at sigte igen.</li>
    <li><b>Dribl.</b> Træk ud over fuld kraft, og hold. Når du ser DRIBL, løber spilleren i pilens retning. Slip for at stoppe, eller før fingeren lidt tilbage for at sigte. Du kan også løbe bolden i mål.</li>
    <li><b>Send en spiller i løb.</b> Start på en medspiller, og træk den rute, han skal løbe. Tiden står stille, mens du tegner.</li>
    <li><b>Mens en aflevering er i luften</b>, kan du trække fra modtageren for at gøre klar til et direkte skud eller en direkte aflevering, eller et hovedstød på et indlæg.</li>
    <li><b>Stærk og svag fod.</b> Hver spiller har et stærkt ben (se spillerkortet), nogle få er tobenede. Står han stille, sætter han sig til sit stærke ben. I fart falder en bold, der skal godt ud til højre, på venstrebenet og omvendt. Med det svage ben spredes skud og afleveringer mere, og skud har lidt mindre kraft. Dødbolde tages altid med det stærke ben.</li>
    <li><b>Uret</b> viser, hvor længe du har tilbage af angrebet. Du har 45 sekunders spilletid. Uret stopper, mens du sigter. Spiller du helt tilbage på egen halvdel, bygger holdet angrebet op igen.</li></ul>
    <h3>Dødbolde</h3><ul class="rules">
    <li><b>Frispark og straffespark</b> starter bag bolden. Træk baglæns fra bolden for at sigte, og tryk så på selve bolden for at vælge sparket. Muren bliver gennemsigtig, mens du sigter. Ved frispark kan du også trykke på en medspiller for at aflevere.</li>
    <li><b>Hjørnespark:</b> træk hvor som helst for at sigte indlægget, og spark så under bolden for at løfte den ind, eller gennem midten for en kort bold langs jorden.</li></ul>
    <h3>Kamera</h3><ul class="rules">
    <li>Stryg med én finger uden for boldholderens cirkel for at dreje kameraet. Start på en medspiller for at tegne en løberute. Du kan også dreje med to fingre, højre museknap, knapperne ↺ ↻ eller Q og E. Zoom med to fingre, musehjulet eller + og −. ⌂ eller R nulstiller.</li></ul>
    <h3>Under kampen</h3><ul class="rules">
    <li><b>Hastighed</b> styrer, hvor hurtigt den simulerede kamp løber mellem dine situationer.</li>
    <li><b>Pause · Hold og taktik</b> stopper kampen. Her kan du ændre taktikken eller trække en spiller fra bænken hen på den spiller, der skal ud. Procenten viser, hvor meget energi spillerne har tilbage.</li>
    <li><b>Lad assistenten spille</b> giver ham dine chancer. Tryk på <b>Tag selv over</b> for at spille næste chance.</li>
    <li><b>Indstillinger</b> sætter kampen på pause. Her kan du se styringen og slå lyd og genudsendelser af modstanderens mål til eller fra.</li></ul>`;
}
function vRules() {
  const pct = v => Math.round(v * 100) + '%';
  const wrows = Object.entries(W).map(([pos, w]) => `<tr><td><span class="pos ${pos}">${POS_N[pos]}</span> ${POS_LONG[pos]}</td><td>${Object.entries(w).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${ATTR_N[k]} ${pct(v)}`).join(' · ')}</td></tr>`).join('');
  const att = [
    ['Fart', 'Indgår i alle vurderinger: mest for angribere, lidt for målmænd.', 'Løbehastigheden for alle markspillere på begge hold: hvem vinder kapløbet om løb, løse bolde og pres. Angriberens fart bestemmer, hvor hurtigt han løber mod dit forsvar, og slår en offsidefælde.'],
    ['Afslutning', 'Vigtig for angribere, noget for midtbanespillere. Afgør, hvem der får chancerne, og hvor ofte de går ind. Afgør straffespark.', 'Skudhastighed og præcision (direkte skud og skud under pres er mindre præcise). Vælger din straffesparksskytte og, sammen med aflevering, din frisparksskytte.'],
    ['Aflevering', 'Vigtig for midtbanespillere, indgår i alle andre vurderinger. Afgør, hvem der får assisten.', 'Afleveringspræcision; dårligere under pres, i luften eller direkte. Vælger din hjørnesparksskytte.'],
    ['Dribling', 'Tæller for midtbanespillere og angribere, lidt for forsvarsspillere.', 'Førsteberøringen ved modtagning (en tung berøring kan koste bolden) og evnen til at holde tacklinger ud.'],
    ['Tackling', 'Vigtig for forsvarsspillere, noget for midtbanespillere.', 'Hvor ofte modstanderne opsnapper dine afleveringer og tackler din mand.'],
    ['Fysik', 'Indgår i alle vurderinger, mest for forsvarsspillere. Mindsker tabet af kondition under kampen og giver hurtigere restitution mellem kampene.', 'Kraft og præcision i hovedstød, og en del af at holde en tackling ud.'],
    ['Målmandsspil', 'Målmandens vurdering: sænker modstanderens chance for at score på hvert skud.', 'Deres målmands reaktioner, rækkevidde og hurtighed i flugten afgør dine skud. Din målmand afgør friløbere og straffespark mod dig.']
  ].map(([n, a, b]) => `<tr><td><b>${n}</b></td><td>${a}</td><td>${b}</td></tr>`).join('');
  const traits = Object.entries(TRAITS).map(([k, v]) => `<li><b>${esc(TRAIT_N[k] || k)}</b>: ${esc(v)}${k === 'Big-game player' ? ' Lidt bedre afleveringer, afslutninger og tacklinger i de situationer, du styrer.' : k === 'Leader' ? ' Op til to ledere på banen løfter hver især hele holdet en smule.' : ''}</li>`).join('');
  return `<div class="vhead"><h2>Sådan spiller du</h2><div class="row"><button class="btn" data-act="practice">Træningsbane</button><button class="btn go" data-act="guideStart">Prøv guiden</button></div></div>
  <div class="rulesdoc">
  <p class="lead">Ny manager? Prøv guiden, eller øv en enkelt situation på træningsbanen. Du bruger ingen energi, og ugen går ikke videre.</p>
  <details class="helpTopic"><summary>Styring i 3D og kamera</summary>
  ${rulesControls()}
  </details>
  <details class="helpTopic"><summary>Kampdag, sværhedsgrad og analyse</summary>
  <p>Vælg <b>Spil kamp</b> for selv at spille chancerne i 3D. Vælg <b>Hurtig kamp</b> for at lade assistenten spille dem. Du kan skifte undervejs.</p>
  <h3>Sværhedsgrad</h3><ul class="rules">
    <li>Vælg Let, Normal eller Svær, når du tager jobbet. Du kan ændre det på kampdagen under Flere valg. Sværhedsgraden påvirker din præcision, modstanderens målmand og tacklinger samt dine chancer i en straffesparkskonkurrence.</li>
    <li>Valget gælder kun de situationer, du selv spiller. Det påvirker hverken resten af kampen, transfermarkedet eller bestyrelsen.</li></ul>
  <h3>Kampanalyse</h3><ul class="rules">
    <li>Efter slutfløjtet viser “Kampanalyse” kapløbet om forventede mål (xG), begge holds skudkort, nøgletallene, hver spillers karakter med begrundelser, og din assistents vurdering af, hvad der afgjorde kampen. xG er chancen for, at et skud går ind: 0,76 for et straffespark, et par hundrededele for et langskud.</li>
    <li>Vil du se analysen igen? Find resultatet under Beskeder. Du kan åbne analyser fra dine fem seneste kampe.</li></ul>
  <h3>Genudsendelser</h3><ul class="rules">
    <li>Du kan se dine egne mål igen i slowmotion. Under Indstillinger kan du vælge, om du også vil se modstanderens mål. Efter slutfløjtet kan du vælge Se målene, hvis der er optagelser fra kampen.</li></ul>
  </details>
  <details class="helpTopic"><summary>Trup, positioner og spillernes niveau</summary>
  <p>Filtrér truppen efter position. Tryk på en spiller i startopstillingen, og derefter på <b>Vælg afløser</b>. Tallet viser, hvor god afløseren er på netop den plads. Tryk på ham for at skifte.</p>
  <p><b>K/M/A</b> står for kampe, mål og assist. Niveau går op til 100. Stjernerne viser assistentens bud på spillerens potentiale.</p>
  <p class="lead">Hver spiller har syv egenskaber vurderet fra 1 til 20. De tæller to gange: i den simulerede kamp, gennem holdets styrke, og i de nøglesituationer, du selv spiller.</p>
  <h3>Den simulerede kamp</h3>
  <p><b>Forkortelserne:</b> ${['GK', 'DF', 'MF', 'FW'].map(g => Object.keys(ROLE_N[g]).map(c => `<span class="pos ${g}">${ROLE_N[g][c]}</span> ${ROLE_LONG[g][c].toLowerCase()}`).join(', ')).join(' · ')}. Spillere, der kan begge dele, står med skråstreg, fx VB/HB.</p>
  <p>En spillers vurdering er en vægtet blanding af hans egenskaber for den position, han spiller:</p>
  <div class="scroll"><table class="tbl compact"><thead><tr><th>Position</th><th>Vægte</th></tr></thead><tbody>${wrows}</tbody></table></div>
  <ul class="rules">
    <li><b>Forkert position</b> koster 12 % én kæde væk, 25 % længere væk og 65 % for et bytte med målmanden.</li>
    <li><b>Kondition</b> kan sænke en vurdering med op til 28 %, og <b>moral</b> flytter den cirka 6 % op eller ned.</li>
    <li>Vurderingerne lægges sammen til holdets <b>angreb</b>, <b>midtbane</b> og <b>forsvar</b>. Mentalitet, pres, afleveringsstil og bredde flytter dem; fortrolighed med formationen og ledere løfter dem.</li>
    <li><b>Midtbane mod midtbane</b> afgør boldbesiddelsen, og hvor ofte chancerne kommer. <b>Angreb mod forsvar</b> afgør, hvor god hver chance er.</li>
    <li>Din assistent gør dine chancer lidt bedre, når han spiller dem. Under Klub → Delegér kan du vælge, at Hurtig kamp skal fremhæves på kampdagen. Du kan stadig vælge Spil kamp.</li></ul>
  <h3>Hver egenskab</h3>
  <div class="scroll"><table class="tbl compact stack"><thead><tr><th>Egenskab</th><th>Simuleret kamp</th><th>Situationer, du spiller</th></tr></thead><tbody>${att}</tbody></table></div>
  <h3>Godt at vide</h3><ul class="rules">
    <li>Nøglesituationer bruger spillerens rå egenskaber: kondition og moral ændrer dem ikke dér.</li>
    <li>Kraften i dit træk vælger et placeret skud eller et kraftskud; højden vælger du med, hvor du rammer bolden. Hvor hurtigt bolden flyver, afhænger af skyttens afslutning, og om han bruger sit stærke ben.</li>
    <li>Dribling gør ikke en spiller hurtigere med bolden; den hjælper ham med at tage imod og beholde bolden i en duel.</li></ul>
  <h3>Personlighed</h3><ul class="rules">${traits}</ul>
  </details>
  <details class="helpTopic"><summary>Taktik og kampplaner</summary>
  <h3>Anfører og dødbolde</h3><ul class="rules">
    <li>Vælg en anfører og dine skytter til straffespark, frispark og hjørnespark under Taktik (“Auto” bruger den bedste mand på banen). Anføreren bærer anførerbindet på holdkortet. Han løfter holdet en smule, mens han spiller, mere hvis han er Leder, og får dine peptalks i pausen til at virke bedre.</li>
    <li>Din straffesparksskytte tager det første spark i en straffesparkskonkurrence. Er en valgt skytte ikke på banen, overtager den bedste mand, der er.</li></ul>
  <h3>Modstandere og kampplaner</h3><ul class="rules">
    <li>Hver klub har sin egen stil: hvor hårdt de presser, hvordan de afleverer, og hvor bredt de spiller. Skærmen før kampen viser den og deres farligste mand.</li>
    <li>Vælg en kampplan for kampen: markere deres farligste mand, presse dem højt, ligge dybt og kontre eller angribe deres kanter. Pres, kontra og kanter er genveje: de sætter din taktik, og gevinsten kommer fra de taktiske fordele nedenfor. Assistenten sammenligner planerne med dit normale spil. Når to planer ligger tæt, kan hans spillestil afgøre valget. På taktikskærmen vælger han den stærkeste samlede opstilling ud fra evner på pladsen, side, kondition og moral.</li></ul>
  <h3>Taktiske fordele</h3><ul class="rules">
    <li>Pres, afleveringer og bredde giver ingen fast bonus. De betaler sig kun, når de rammer en svaghed hos modstanderen. Der er fem fordele, og de vises altid åbent: før kampen, i “Pause · Hold og taktik” under kampen og i kampanalysen. Mange kampe har ingen; så afgøres det på spillernes kvalitet.</li>
    <li><b>Fart i ryggen på forsvaret</b> (+6 % angreb): deres forsvar ligger højt (højt pres eller offensiv mentalitet), og vores angribere er i snit mindst 2 hurtigere end deres midtstoppere. Modtræk: ligge dybere eller spille hurtigere midtstoppere.</li>
    <li><b>Pres på en svag opbygning</b> (−6 % midtbane for modstanderen, halvt efter 60 min.): vi presser højt, deres midtstoppere og målmand har i snit højst 8,5 i aflevering, og de spiller ikke direkte. Modtræk: spil direkte.</li>
    <li><b>Overtal på midten</b> (+6 % midtbane): flere centrale midtbanespillere end dem. Kun +3 %, hvis de spiller direkte hen over midten.</li>
    <li><b>Overtal på en kant</b> (+5 % angreb): vi spiller ikke smalt og har på én kant mindst én mand mere frem (kantspillere, angribere og, når vi spiller bredt, backen) end de har til at dække (back og kantspiller; kantspilleren tæller halvt, hvis de spiller smalt).</li>
    <li><b>Styrke i luften</b> (+5 % angreb): vi spiller direkte eller bredt, og vores stærkeste angriber er stærkere i fysik end deres svageste midtstopper. Modtræk: hold bolden nede eller spil stærkere midtstoppere.</li>
    <li>Alle fordele tilsammen flytter højst et hold 10 % i hver retning. Modstanderen ser din opstilling ved kampstart og igen i pausen, og skifter én indstilling, hvis det tydeligt hjælper dem. Mentalitet er stadig et fast valg: mere angreb, mindre forsvar.</li></ul>
  </details>
  <details class="helpTopic"><summary>Træning, kort og ungdomsakademi</summary>
  <h3>Træning og kort</h3><ul class="rules">
    <li>Du får <b>træningskort</b> fra træning og kampe. Under Træning kan du vælge et kort og give det til en spiller.</li>
    <li><b>Træningsfokus</b> vælger evnen på træningskort: Offensiv giver Afslutning, Aflevering eller Dribling; Defensiv giver Tackling, Målmandsspil eller Fysik; Fysisk giver Fart eller Fysik; Alsidig giver en vilkårlig evne; Taktisk giver et Valgfri evne-kort og øger fortroligheden med formationen mest; Hvile giver et Friske ben-kort. Hård træning giver kort oftere end let træning. Bedre trænere giver flere sølv- og guldkort.</li>
    <li>Du får højst ét kort efter en kamp. En klaret udfordring sikrer kortet. Ellers kan en god præstation udløse et kort. Er der plads, kan du få et træningskort eller et sølvkort i sæsonens sidste ligarunde. Under Træning kan du lade assistenten fordele kortene på dine egne spillere.</li>
    <li><b>Niveauer</b>: bronze +1, sølv +2, guld +3 til en egenskab (højst 20). Tre ens kort bliver til ét på næste niveau.</li>
    <li><b>Potentiale</b>: evnekort virker kun på en spiller under hans potentiale. Et potentialekort hæver det med 2, 4 eller 6. Friske ben giver kondition tilbage; Opmuntring løfter moralen.</li>
    <li>Spillere under 30 udvikler sig stadig lidt af sig selv, hurtigere med gode trænere og egenskaben Professionel; spillere over 30 går langsomt tilbage.</li></ul>
  <h3>Ungdomsakademiet</h3><ul class="rules">
    <li>Hver udbygning giver ét ekstra talentbesøg pr. sæson. Vælg én af to lokale spillere inden for to uger. Aftalen er bindende. Besøget koster ikke ekstra. Hver sommer præsenterer akademiet en gruppe 15- til 17-årige. Mød dem i opstarten og tilbyd ungdomskontrakter til dem, du vil have; der er kun få pladser, og resten forlader klubben, når sæsonen starter.</li>
    <li>Stjernerne er ungdomstrænerens bud på et talents potentiale. En bedre ungdomstræner giver bedre talenter og et mere præcist bud.</li>
    <li>En udbygning af akademiet (Kontor) giver flere og bedre talenter, flere pladser og hurtigere udvikling for spillere på 19 år og derunder, men koster mere i ugentlig drift.</li></ul>
  </details>
  <details class="helpTopic"><summary>Transfers, spejdning og leje</summary>
  <ul class="rules">
    <li>Vælg <b>Spejderopgave</b> under Transfers. Du kan søge i 11 lande. Vælg position, styrke, alder og pris. Spejderen finder op til to spillere på én uge, tre på to uger eller fire på tre uger.</li>
    <li><b>Ca.</b> betyder, at prisen er et skøn. Tryk på Spejd for at få mere præcise tal. Følg en spiller fra hans profil for at sætte ham på ønskelisten.</li>
    <li>Åbn profilen, og vælg Afgiv bud. Først aftaler du prisen med klubben. Derefter aftaler du løn og kontrakt med spilleren. En klubløs spiller skal kun have en kontrakt.</li>
    <li>Saldo efter køb viser, hvad du har tilbage efter transfersummen. Samlet spillerløn viser, hvad hele truppen vil koste om ugen med den nye spiller.</li>
    <li>Efter en god sæson vil dine egne spillere have mere i løn, når de forlænger: op til 20 % mere efter et mesterskab og 10 % mere efter en plads i top 3. Stadiondriften betales hver uge for alle pladser, også de tomme.</li></ul>
  <h3>Leje</h3><ul class="rules">
    <li>Bed om at leje en anden klubs spiller fra hans profil (sæt flueben ved “Lejeemner” på Transfers for at finde dem). Klubber låner ikke en fast mand på førsteholdet ud og vil have deres unge til at spille, så et lejeophold afhænger af, hvor han vil passe ind på dit hold.</li>
    <li>Lejeopholdet løber til sæsonens afslutning. Du betaler en aftalt andel af hans løn plus et gebyr for ældre spillere. Lejede spillere kan ikke sælges, sættes til salg eller løses fra kontrakten; du kan sende én tilbage før tid. Op til ${LOAN_IN_MAX} ad gangen.</li>
    <li>Lej dine egne spillere ud (fra deres profil) til klubber, der vil give dem spilletid. Den anden klub betaler det meste af hans løn, og en ung spiller, der spiller fast, udvikler sig hurtigere, end han ville i dine reserver. Der kommer rapporter hver ottende uge, og du kan kalde ham tilbage efter fire.</li></ul>
  </details>
  <details class="helpTopic"><summary>Klub, karriere og turneringer</summary>
  <h3>Din karriere</h3><ul class="rules">
    <li>Åbn Liga og vælg Internationale turneringer for at se, hvilke pladser der giver adgang. Spil kampene på Kampdag før ugens ligakamp. Vind Champions Cup, Europa Cup eller American Cup for at komme med i World Club Cup.</li>
    <li>Under Klub kan du delegere opgaver til staben (Delegér). Tryk på dit ansigt øverst for din managerprofil, hvor du også kan ændre dit udseende.</li>
    <li>Tryk på en klub eller en spiller, fx i ligatabellen, kampprogrammet, topscorerlisten eller kamprapporten, for at se deres kort. ‹ Tilbage fører dig til det forrige kort.</li>
    <li> Omdømmet stiger med fem point, når du når sæsonmålet, og falder med fire, hvis du misser. Førstepladsen giver seks ekstra. Højere omdømme åbner for større klubber.</li>
    <li>Højt pres giver flere erobringer, bredde giver flere indlæg, og lavt pres med direkte spil giver flere kontraer. Taktiske fordele øger chancen for netop den situation. Se specialer på spillerkortet.</li>
    <li>Under Kontor → Klubhistorie finder du rivalopgør og sæsonpriser. En spiller med 100 kampe for samme klub huskes som klublegende, også efter et skifte. Se internationale finaler under Liga → Internationale turneringer.</li></ul>
  <h3>Skift klub</h3><ul class="rules">
    <li>Tryk på dit portræt i opstarten for at se jobtilbud. Fra sæson 2 kan du få job i udlandet. Dit omdømme og dine titler følger med. Bliver du fyret, kan du fortsætte her i landet med det samme eller starte i udlandet næste sæson.</li></ul>
  <h3>Pokalturneringen</h3><ul class="rules">
    <li>Alle landets klubber deltager. De største klubber springer første runde over, og mindre klubber får hjemmebane mod større. Opgørene er én kamp, spillet midt i ugen før ugens ligakamp, så rotér med trætte spillere.</li>
    <li>Uafgjort efter 90 minutter betyder 30 minutters forlænget spilletid og derefter straffespark. I straffesparkskonkurrencen vælger du hjørnet for hver af vores skytter, og hvilken vej vores målmand kaster sig mod deres. Hjørnerne er sværere at redde og lettere at ramme forbi.</li>
    <li>Hver vundet runde giver præmiepenge, hjemmekampe giver billetindtægter, og finalen spilles på neutral bane. At slå en større klub glæder bestyrelsen; at tabe til en mindre gør ikke.</li></ul>
  <h3>Pressemøder</h3><ul class="rules">
    <li>Før hver kamp kan du svare på ét spørgsmål fra pressen. Et modigt svar løfter spillerne nu; vinder I, er bestyrelsen imponeret, taber I, koster det. Et afmålt svar er sikkert. At undvige afslører intet, men at dukke sig for visse spørgsmål har en pris.</li></ul>
  <h3>Spillerønsker og løfter</h3><ul class="rules">
    <li>Spillere, der er gode nok, men bliver ved med at blive valgt fra, beder om spilletid, og underbetalte spillere beder om en ny kontrakt. Svar fra deres besked (omklædningsrummet markerer det).</li>
    <li>Et løfte om spilletid betyder start i mindst 3 af de næste 5 kampe; en lovet ny kontrakt skal komme før sommeren. Holdte løfter øger truppens tillid til dig, så fremtidige løfter vejer mere. Et brudt løfte rammer spilleren hårdt og hele truppen lidt. At ignorere et ønske tæller som et svar.</li></ul>
  </details>
  <details class="helpTopic"><summary>Gemte spil og sikkerhedskopier</summary>
  <h3>Gemning og sikkerhedskopier</h3><ul class="rules">
    <li>${storageOK()?"Touchline gemmer automatisk på denne enhed.":"<b>Touchline kan ikke gemme på denne enhed. Tag en sikkerhedskopi, før du lukker spillet.</b>"} Du har ${SLOTS} pladser. Åbn <b>Mine karrierer</b> i hovedmenuen for at se dine gemte spil.</li>
    <li><b>Midt i en kamp.</b> Kampen gemmes løbende. Lukker du spillet, fortsætter kampen på pause, næste gang du åbner karrieren. En chance, der ikke var afgjort, spilles igen.</li>
    <li><b>Lav en kopi.</b> Gå til Kontor → Gem og sikkerhedskopi. Vælg Sikkerhedskopiér karrieren, og gem filen eller gemmekoden et sikkert sted. Hvis du sletter spillets lokale data, mister du også de lokale karrierer.</li>
    <li><b>Skift enhed.</b> Vælg Importér en karriere i hovedmenuen på den nye enhed. Åbn filen, eller indsæt gemmekoden.</li>
    <li><b>Prøv noget af.</b> Brug Kopiér til plads under Kontor for at spille videre på en kopi.</li></ul>
  </details>
  </div>`;
}
