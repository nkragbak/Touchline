# AGENTS.md

Vejledning til AI-agenter (Claude, ChatGPT/Codex og andre) og mennesker, der arbejder på Touchline. Læs filen før du ændrer noget, og tilføj en post under **Seneste ændringer** for hver ændring, du laver.

## Hvad Touchline er

Et fodboldmanagerspil i browseren. Spilleren styrer en klub i ét af 11 lande: trup, taktik, transfers, stab og økonomi. Nøglesituationerne i kampene spilles selv i 3D. Hele brugerfladen er på dansk. Navnet "Touchline" står på engelsk.

## Principper

1. **Ren JavaScript uden byggetrin.**
   - Ingen bundler, intet npm og ingen frameworks.
   - Scripts indlæses med almindelige `<script>`-tags i `index.html`.
   - Alt deler globalt scope.
   - Rækkefølgen af `<script>`-tags betyder noget: core, international, face, sfx, game, people, matchups, situations, match, three.min, physics, hl, player, hl3d, rules, practice, ui, recruitment, assistant, career, report, home, home3d, cloud.
2. **Korrekt, naturligt dansk i al tekst, spilleren ser.** Kode, kommentarer og commit-beskeder må være på engelsk.
   - Skriv kort og konkret.
   - Brug danske talformater: `6,8` og `81 %`.
   - Brug rolleforkortelserne fra `ROLE_LONG` i `core.js` (MV, VB, MS, HB, VM, CM, HM, VK, AN, HK). Når de skrives ud, bruges de fulde navne.
3. **Åbenhed frem for skjulte tal.** Når spillet giver en fordel eller en straf, skal spilleren kunne se hvorfor. Eksempler:
   - Taktiske fordele med årsag i tal og modtræk.
   - Assistentens vurdering.
   - Kampanalysen.
4. **Få, stærke og forklarede mekanikker frem for mange små.** Effekter skal være afgrænsede. Alle taktiske fordele tilsammen er fx begrænset til ±10 %.
5. **Spillet skal virke på både computer og telefon.**
   - Telefon på langs (landskab) er hovedformatet på mobil.
   - Vigtige breakpoints:
     - `(orientation:landscape) and (max-height:560px)` for telefon på langs.
     - `max-width:600px` for telefon på højkant.
     - `min-width:761px` for computer.
   - Canvas-tekst skaleres med `UIS` (match.js).
   - Tryk betyder "vis". Træk betyder "flyt/byt". På touch kræver rækker i rullelister et kort hold, før man kan trække.
6. **Gemte karrierer.** Under den aktive udvikling må gamle gemte karrierer gerne gå i stykker (brugerens beslutning 2026-12-16). Brug ikke tid på migrering eller bagudkompatibilitet nu. Reglerne nedenfor gælder igen før en offentlig udgivelse.
   - Gem-formatet har `SAVE_VER` (game.js).
   - Nye felter skal have fornuftige standardværdier, eller de skal tilføjes i `migrateSave`.
   - Gamle gemte spil skal kunne indlæses. Brug `?.` og `??` på data, der kan mangle i gamle gemte spil.
7. **Små, målrettede ændringer.** Følg den eksisterende stil: korte funktioner, kommentarer der forklarer *hvorfor*, og ingen nye afhængigheder uden god grund.
8. **Privatliv.**
   - Ingen personlige oplysninger (e-mail, navne på brugeren) i koden, i commits eller i kald til eksterne tjenester.
   - `cloud.js` gør kun noget, når spillet kører som Claude-artefakt (`window.claude`). Andre steder gemmes kun i browserens `localStorage`.
9. **Test før aflevering.**
   - Kør `node --check` på ændrede filer.
   - Klik dig igennem det berørte i en browser. Vi bruger Playwright headless med Chromium.
   - Kontrollér, at konsollen er fri for fejl, på både 1400×900 og 844×390 (telefon på langs).
   - Ved balanceændringer: mål effekten, fx mål pr. kamp med `quickMatch` over mange kampe. Den ligger i dag omkring 2,3.

## Arkitektur i korte træk

**Globale objekter:**
- `S` er hele spiltilstanden og det, der gemmes. `U()` er brugerens del, og `myClub()` er brugerens klub.
- `M` er den igangværende kamp.
- `VIEW` er den aktuelle skærm.
- `ACT` er handlingerne. Knapper har `data-act="navn"`, og et fælles klik-handler kalder `ACT[navn](dataset)`.

**Ratings:**
- `ratings(lineup, tac, fam, fitMap)` i game.js giver `{att, mid, def, gk}`.
- En opstilling er `[{p, pos, side}]`, hvor `side` er `'L' | 'C' | 'R'`.
- `tac = {formation, mentality(-2..2), press(0..2), style(0 kort..2 direkte), width(0 smal..2 bred)}`.

**Taktiske fordele (js/matchups.js):**
- Der er fem regler i `MU_RULES`.
- `matchups(A, B)` giver listen af fordele mellem to opstillinger.
- `muMods` gør listen til multiplikatorer, og `muApply` lægger dem på ratings.
- Modstanderen tilpasser sig med `muAdapt`/`muOpp` ved kampstart og i pausen.
- `muCard` tegner kortet "Taktiske fordele".

**Kampen (js/match.js):**
- `tick()` kører ét minut.
- `R(s, mu)` er holdets aktuelle rating, inklusive kampplan og fordele.
- `quickMatch(h, a)` i game.js simulerer kampe mellem andre hold.

**Kampplaner (people.js):**
- `PLANS` beskriver planerne. `PLAN_TAC` er de taktikindstillinger, en plan sætter.
- `planMods` er planens egne effekter (mandsopdækning og kontra).

**Skærme (ui.js):**
- Én funktion pr. skærm: `vTactics`, `vPrematch` osv.
- `renderPanel()` er panelet under kampen.
- `showPlayer(id, card)` er spillerkortet.
- Træk-og-slip ligger nederst i ui.js (`TDRAG`, `TD_SEL`).

**Analyse:**
- `matchReport()` og `analysisHTML(R)` ligger i report.js.

## Overdragelse til Claude og andre agenter

Målet er, at valg på kontoret kan mærkes i den næste spilbare situation. Hold den hurtige vej gennem en uge åben. Stabens opgaver er frivillige.

- `js/situations.js` vælger scenarie og boldholder i `attackScene`. `headsUp` sender samme objekt til `startHL`. 3D-visningen bruger `placeScene`. Specialer beregnes ud fra spiller-id og position. Forsvar er valgfrit med op til to tekstvalg. Straffesparkskonkurrencen har fortsat sit eget system.
- `js/assistant.js` håndterer `u.duties`, `u.auto`, anbefalinger og udskiftninger. `u.defend` er uafhængig. `js/rules.js` indeholder nu “Sådan spiller du”.
- `js/recruitment.js` håndterer `u.watch`, `u.assignment`, `club.prospects`, `p.buyout` og `p.sellTo`. `S.bonuses` skal overleve managerens klubskifte. Talentholdet ligger adskilt fra `S.players` indtil kontrakt.
- `js/career.js` gemmer manageren i `S.manager`, spillerrækker i `p.history` og rekorder i `club.records`. Ved jobskifte beholdes kalender og pokal via `startCareer(id,name,true)`. Ved fyring må pladsen ikke slettes. Ældre karrierer får historik fra første registrerede kamp. Nye felter er valgfrie i gemmeformat 2.
- `js/international.js` registrerer ni ekstra ligaer og navne for 36 nationaliteter før verdensoprettelse. `internationalSeason` skal køre inden op- og nedrykning. `S.intl` indeholder sæsonens fire internationale turneringer. `S.europe` gemmer sidste sæsons kvalifikation og udenlandske tabeller. Ved landeskift oversætter moveLeague klubnumre med foreignId.
- Kør `python tools/check_career.py` og `python tools/check_live.py` med Playwright og Chromium. Testen bruger en midlertidig lokal server og separate browserkontekster. Den klikker i begge formater og bruger også spilmotoren direkte. Kontrollér 3D særskilt.
- Ved udgivelse som Claude-artefakt skal alle nye scripts med i rækkefølgen fra `index.html`. Synkronisering via `window.claude` er ikke testet her.
- Følg især mål pr. spillet chance, effekten af kort over flere sæsoner, hvor længe en uge tager på telefon, og gemmestørrelse efter mange sæsoner. Et fast testskud er ikke et estimat af en menneskelig spillers niveau.

## Arbejdsgang

- Commit direkte til `main`, med én commit pr. sammenhængende ændring.
- Commit-beskeden skal kort sige, hvad der er ændret, og hvorfor.
- **Fejlrettelse og afprøvning sker i Claude-artefaktet i browseren**, fordi det er hurtigst (besluttet 2026-12-16). Claude opdaterer artefaktet efter hver spilbar ændring på `main`. Andre agenter skriver i deres post, hvilke filer der er ændret.
- Windows-EXE og Android-APK (`native/build.sh`) bygges kun, når brugeren beder om det. Hæv da `versionCode` i `native/android/AndroidManifest.xml`. APK'en signeres med den samme testnøgle som de tidligere APK'er (ligger hos Codex, aldrig i Git).
- Tilføj **øverst** under Seneste ændringer en post med:
  - dato
  - agent
  - hvad der er ændret
  - berørte filer
  - noget, den næste bør vide (kendte begrænsninger, åbne idéer).

## Seneste ændringer
### 2026-12-22 · Claude · Prototype: Dit træk
- Ny `js/play.js`: Træning → Træningsbane → Dit træk. Spilleren placerer tre mand, tegner løb, vælger op til tre afleveringer (flad eller høj) på en tavle og spiller trækket i 3D. Trækket ligger i `U().play`. Det bruges kun på træningsbanen, ikke i kampe.
- Under trækket (`H.play.on`) løber spillerne selv, og spilleren timer hver aflevering med en ring (`playCue`, `playTap`). Når sidste aflevering er nået frem, gælder den normale styring. Forsvarerne følger deres mand med forsinkelse (`playDefend`), og en forsvarer, hvis mand står stille, dækker rummet i midten. Derfor hjælper et løb uden bold.
- Målt i simulering, 6 verdener med 40 forsøg hver: standardtrækket når frem i 95 % med præcis timing, 78 % med små fejl og 13 % ved 0,8 sekund for tidligt. Et kryds når frem i 100 % med lokkeløb og 22 % uden. Kendt hul: et lige løb gennem midten når frem i 98 % og giver mål i 82 % (standardtrækket 43 %).
- "PAUSE · DIT TRÆK" hedder nu "PAUSE · DIN TUR". Testet i Chromium ved 1400×900 og 844×390. Ingen fysisk enhedstest.
### 2026-12-22 · Claude · Igangværende kampe gemmes
- js/match.js: `S.live` er en kopi af `M` i karrierens gemte spil (`liveSnap`). `saveLive` gemmer ved mål, udskiftninger, faseskift, hver chance og hvert femte minut, og når appen skjules. `M.due` er en chance, der ikke er afgjort: den spilles igen efter genstart, og et mål, der allerede var gået ind, tæller. Bomskud står ved magt.
- Alle veje ind i en karriere går gennem `openCareer()`. Brug den i stedet for `renderHub()` efter indlæsning, ellers kan en kamp omgås. Kampen åbner på pause. Kan kopien ikke bruges, starter kampen forfra med en besked. Nye felter på `M` skal kunne laves til JSON, eller fjernes i `liveSnap`.
- Hovedmenuen viser "Kamp i gang" med stilling og minut. Under Indstillinger i kampen ligger "Gem kampen og gå til hovedmenuen". De ugentlige gendannelseskopier gemmes uden kampen. Genudsendelser af mål fra før genstarten gemmes ikke.
- Ny test: `tools/check_live.py` lukker og genåbner spillet i åbent spil, pause, chance, straffesparkskonkurrence og efter slutfløjt. Den og de øvrige check-scripts er bestået i Chromium ved 1400×900 og 844×390. Ingen fysisk enhedstest. Ingen ny EXE eller APK.
### 2026-12-21 · Claude · Balance: målsnit i Hurtig kamp, økonomi og småfejl
- js/match.js: `QUICK_FINISH = 1.8` i `autoChance`, kun når `U().auto` er slået til, og for begge hold. Hurtig kamp gav 1,6 mål pr. kamp mod 2,6 i `quickMatch`. Nu 2,58 mod 2,57 (1.200 kampe i fire verdener, neutral taktik). Kampe, hvor spilleren selv tager chancerne, er uændrede og ikke målt. "Alt frem" gav lidt flere point end Balance både før og nu (ca. 1,48 mod 1,40). Hold øje med det.
- js/game.js: `stadiumWeekly` (`SEAT_COST` 1.6 pr. plads pr. uge, også i `budgetForecast` og på Kontor), `successPay` (egne spillere kræver 20 % mere ved forlængelse efter et mesterskab og 10 % efter top 3, regnet af `wageFor`, så det ikke hober sig op) og `clubBudget` (andre klubbers saldo trækkes halvvejs mod et mål hver sommer). En passiv topklub i Danmark lagde ca. 4,5 mio. enheder til side pr. sæson, nu ca. 2,5. Små klubber i 2. division har fortsat overskud.
- Småfejl: "Released" og "(retired)" er oversat, stregen under knapperne på Transfers flugter (`.tbl .acts` er ikke længere flex på computer), og README nævner 11 lande.
- Testet: de tre check-scripts samt Transfers, Kontor og kontraktdialog i Chromium ved 1400×900, 844×390 og 390×800. Ingen ny EXE eller APK. Artefaktet er opdateret og indeholder nu også 0.5-serien.
### 2026-12-20 · Codex · Android 0.5.9
- native/android/AndroidManifest.xml versionCode 14, versionName 0.5.9. Udgivet fra 1b2ca36 med mindre touchcirkel. Opdateret site/Touchline.apk, site/SHA256.txt og site/index.html. Windows fortsat 0.5.8.
- Verificeret v2/v3 og samme certifikat som 0.5.8. Karriere og opdateringskopi testet i Chromium med begge APK-filers HTML. Ingen fysisk enhedstest.
### 2026-12-20 · Codex · 0.5.9 til afprøvning
- js/hl3d.js og js/hl.js bruger samme G3_CONTROL_RADIUS til cirkel og kamerastyring. Primært touchinput giver 10 meter, mus fortsat 16. Testet i Chromium ved 844×390 med simuleret touch. Swipe 11–15 meter fra boldholder drejer kameraet, medspillertræk tegner rute og træk indenfor sigter. Ingen native udgivelse.
### 2026-12-20 · Codex · Testudgivelse 0.5.8
- Bygget fra 586c738 med native/build.sh. native/android/AndroidManifest.xml har versionCode 13 og versionName 0.5.8. APK v2/v3 med samme certifikat som 0.5.7. Windows x64 er usigneret. Begge indeholder identisk testet HTML.
- Opdateret site/Touchline.exe, site/Touchline.apk, site/SHA256.txt og site/index.html til Pages og v0.5.8. Karriereskift fra 0.5.7 til 0.5.8 og opdateringskopi kontrolleret i Chromium. Ingen fysisk enhedstest.
### 2026-12-20 · Codex · 0.5.8 til afprøvning
- js/game.js, js/match.js og js/rules.js. Højst ét nyt kort samlet pr. kamp. Klaret udfordring har forrang, derefter kampbonus, derefter enten ét sølvkort i sidste ligarunde eller langsommere træningsoptjening. Tidligere sæsonpakke fjernet. Ved indlæsning ryddes kun beskeden om nye kort, hånden bevares.
- js/assistant.js, js/ui.js og index.html. Træning deler duties.cards med Delegér og har Fordel nu samt positionsfilter og sortering. Trup viser value(p) og sorterer begge veje. Hurtig kamp pauser 2,2 sekunder med målscorer og stilling. js/report.js viser kun Rent bur for målmænd, også ved gamle rapporter. Karakterer uændret.
- tools/check_career.py udvidet og bestået i Chromium. Særskilt test af kortfordeling, sortering og begge holds mål på 844×390. Cirka 11 kort på 32 runder over 500 simulerede sæsoner med sejr i halvdelen af kampene, normal træning og ingen manuelle udfordringer. Følg op med menneskelig spiltest. Ingen nye native builds.
### 2026-12-20 · Codex · Testudgivelse 0.5.7
- Bygget fra af7d8cd med native/build.sh. native/android/AndroidManifest.xml har versionCode 12 og versionName 0.5.7. Windows x64 er usigneret. APK v2/v3 verificeret med samme certifikat som 0.4.6-b20. Begge indeholder identisk testet HTML.
- Opdateret site/Touchline.exe, site/Touchline.apk, site/SHA256.txt og site/index.html til GitHub Pages og udgivelsen v0.5.7. Chromium-test fra gammel APK til ny med én kamp og intakt opdateringskopi. Ingen fysisk enhedstest.
### 2026-12-20 · Codex · 0.5.7 · Sprog og hjælp
- js/rules.js og index.html samler Sådan spiller du i otte emner med genveje til guide og træningsbane. js/ui.js, js/game.js, js/home.js og js/practice.js bruger ens navne på menuer, gemte spil og talentoptag. Rettet fejlagtig henvisning ved gemmefejl og modstridende beskeder om automatisk gemning.
- tools/check_career.py udvidet. Karriere, sikkerhedskopier og fysik bestået. Alle otte emner testet i Chromium ved 640×320, 844×390 og 1366×768 med simuleret touch. Ingen fysisk enhedstest. Sidste planlagte UX-batch, afvent brugerens vurdering. HTML-testversion alene, ingen ny EXE, APK eller ændring af downloadsiden.
### 2026-12-20 · Codex · 0.5.6 · Dribl og skyd
- js/practice.js og js/ui.js tilføjer Dribl og skyd i træningsmenuen og som trin 3 af 4 mellem straffespark og stikning. I denne øvelse kræves mindst tre meters fremdrift med bolden og et skud for at score. js/hl.js, js/hl3d.js og js/rules.js giver trinvis hjælp, DRIBL i hjørnet og kamera bag spilleren i øvelsen. Almindelig driblestyring er uændret.
- tools/check_career.py tester guide, gentagelse og scoring. tools/check_physics.py opretter nu verden før testkarrieren efter menuændringen i 0.5.0. Chromium med simuleret touch ved 844×390 fra træk til skud. Ingen fysisk enhedstest eller nye native builds. Afvent godkendelse før 0.5.7 om sprog og finpudsning.
### 2026-12-19 · Codex · 0.5.5 · Kampdag og kampafvikling
- js/ui.js og index.html viser hvem der spiller chancerne. Delegering fremhæver Hurtig kamp, mens Spil kamp altid vælger egne chancer for denne kamp. Livepanelet viser styring og pause. Indstillinger pauser kampen og samler lyd, genudsendelser og hjælp. Ved slutfløjt kan karakterer rulles separat.
- tools/check_career.py udvidet og bestået ved 1400×900 og 844×390. Desuden Chromium med simuleret touch ved 640×320, 844×390 og 1366×768 inkl. hurtig kamp til næste uge og separat test af skift mellem assistent og egen styring. Ingen fysisk enhedstest eller native builds. Afvent godkendelse før 0.5.6 om 3D-hjælp og Dribl og skyd.
### 2026-12-19 · Codex · 0.5.4 · Transfers, spejdning og forhandlinger
- js/ui.js, js/recruitment.js og index.html viser spejderfund som klikbare rækker. Prisfilter og liste bruger samme skøn som profilen. Filtre kan nulstilles. Bud og kontrakt viser saldo efter køb, aftalte klausuler og samlet ugeløn på kontrakttrinnet. Vilkår bevares ved modbud.
- tools/check_career.py udvidet og bestået ved 1400×900 og 844×390. Desuden Chromium med touch inkl. afviste bud, klubløs spiller, lys visning og smal skærm. Ingen fysisk enhedstest eller nye native builds. Afvent godkendelse før 0.5.5 om kampdag.
### 2026-12-19 · Codex · 0.5.3 · Trup, taktik og spillerprofiler
- js/ui.js og index.html tilføjer positionsfilter, status på egne spillerprofiler og Vælg afløser på en startspiller i Trup eller Taktik. Ledige kandidater sorteres efter ovrAs på pladsen, dernæst kondition. Tryk gennemfører og gemmer via tacSelect og save. Træk virker fortsat.
- tools/check_career.py udvidet og bestået ved 1400×900 og 844×390. Desuden Chromium med touch ved 640×320, 844×390 og 1366×768 inkl. gemning, skader og karantæne. Ingen fysisk enhedstest eller native builds. Afvent godkendelse før 0.5.4 om transfers, scouting og forhandlinger.
### 2026-12-19 · Codex · 0.5.2 · Mobilnavigation
- index.html og js/ui.js giver liggende telefoner seks faste genveje og Mere til Stab, Liga, Kontor og Sådan spiller du. Mindst 44 px høje trykflader i navigation og topbjælke. På smalle telefoner vises klublogo uden navn i topbjælken.
- tools/check_career.py opdateret og bestået ved 1400×900 og 844×390. Desuden Chromium med touch ved 640×320, 780×360 og 844×390. Ingen fysisk enhedstest eller native builds. Afvent godkendelse før 0.5.3 om trup, taktik og spillerprofiler.
- Godkendt til 0.5.6 efter straffespark i tutorialen: Dribl og skyd. Vis ét trin ad gangen. Træk pilen, hold fuld kraft til tydelig DRIBL-markering, slip og afslut tættere på mål.
### 2026-12-19 · Codex · 0.5.1 · Næste handling i kluboversigten
- js/home.js og index.html viser én direkte handling i kampkortet. Svarfrister denne uge prioriteres. Klubanlæg beholder hele listen. Ugeknappen fungerer som før.
- tools/check_career.py opdateret og bestået i Chromium ved 1400×900 og 844×390. Desuden testet udløbende bud, skade og kampdag i rækkefølge. Ingen native builds eller fysisk enhedstest. Afvent godkendelse før 0.5.2 om mobilnavigation og trykflader.
### 2026-12-19 · Codex · 0.5.0 · Hovedmenu og ny karriere
- index.html og js/ui.js adskiller hovedmenu, Mine karrierer og klubvalg. Første valg er Ny karriere eller Fortsæt spil med senest brugte plads. Verden genereres først ved oprettelse. Klublisten ruller over en fast bundlinje.
- Opdateret tools/check_career.py og tools/check_backups.py til det nye flow. Testet i Chromium på pc- og mobilstørrelser, inkl. genoptagelse, ligaskift og annulleret overskrivning ved tre fyldte pladser. Ingen fysisk enhedstest eller ny EXE/APK.
- Afvent brugerens vurdering før 0.5.1 om næste handling i kluboversigten. Derefter mobilnavigation, trup og taktik, transfers, kampdag, 3D-hjælp og sprog i separate batches.
### 2026-12-19 · Codex · Forsidebillede
- Gendannet site/kamp.webp fra 9bdc4a0 efter brugerens ønske. Behold de seks nye galleribilleder. Testet ved 320, 390, 768 og 1440 px.
### 2026-12-19 · Codex · Nye spilbilleder på downloadsiden
- site/ har et nyt kampmotiv og seks klikbare billeder fra build 20 med lyse og mørke eksempelkarrierer. Trofæerne er eksempeldata. Kampmotivet er taget med tilpasset kameravinkel i 3D-øvelsen Alene med målmanden. Ingen ændring af spillet eller downloadfilerne.
- Testet i Chromium ved 320, 390, 768 og 1440 px med åbning og lukning af alle billeder. Opdatér billed- og CSS-parametrene ved næste billedskift.

### 2026-12-18 · Codex · Android 0.4.6-b20
- APK fra 4ffcff7 med versionCode 11 og samme certifikat som 0.4.6. Spilindholdet matcher Windows build 20 byte for byte. EXE uændret. Opdateret site/Touchline.apk, site/index.html og site/SHA256.txt.
- Testet i Chromium med spilindhold fra begge APK’er. En karriere med en spillet kamp åbnede efter opdatering med intakt opdateringskopi. Ingen fysisk enhedstest.


### 2026-12-18 · Claude · Downloadsiden: Windows-EXE build 20
- `site/Touchline.exe` = build-20261218-20 (48289b0: ønskelisten som transfertabel). Links `?v=0.4.6-b20`. APK stadig 0.4.6.

### 2026-12-18 · Claude · Ønskelisten som transfertabel
- Ønskelisten på Transfers viser nu spillerne i samme tabelrækker som transferlisten (position, ansigt, klub, alder, niveau, potentiale, værdi, Spejd/Byd). Rækken er trukket ud i `tfRow(p, f)` + `TF_HEAD` i ui.js og bruges af `searchPanel` i recruitment.js. Egne spillere filtreres fra ønskelisten.

### 2026-12-18 · Claude · Downloadsiden: Windows-EXE build 19
- `site/Touchline.exe` = build-20261218-19 (813eecf: stadionmål vendt, groundskeeper). Links `?v=0.4.6-b19`. APK stadig 0.4.6.

### 2026-12-18 · Claude · Klubanlæg: stadionmål vendt, groundskeeper
- Stadionmålene i `hmBuild` stod drejet 180° (nettet ind på banen): nu `hmGoal(inner, 0, 0, 0, …)` og `hmGoal(inner, 0, 105, Math.PI, …)`.
- `hmMen`: en groundskeeper i grønt arbejdstøj (Jog med timeScale 0.45, v 1.4) går rundt om stadionbanen med en kridtvogn; `hmLap('stadium')` = x 0, z −58, a 52.5, b 34.

### 2026-12-18 · Claude · Downloadsiden: Windows-EXE build 18
- `site/Touchline.exe` = build-20261218-18 (d8062e8: 3D-mål, tribunefacader, ingen vejflimren). SHA256.txt opdateret, links `?v=0.4.6-b18`. APK er stadig 0.4.6.

### 2026-12-18 · Claude · Klubanlæg i 3D: ingen flimren, rigtige mål, tribunefacader
- Vejene flimrede (z-fighting): de flade lag lå få mm fra hinanden og kameraets near-plan var 2 m ved ~500 m afstand. Near er nu 15, og lagene ligger i faste trin: græs −0.05, fortov 0.05/0.07, gader 0.1/0.12, stier/p-pladser 0.08, baner 0.1, hovedvejen 0.16 øverst.
- `hmGoal` var en sort kasse (nettet brugte `map` med den sort/hvide nettekstur). Nu: hvide stolper og overligger, grå bagstænger og et net (tag, skrå bagside, sider) med `alphaMap` og maskestørrelse i meter.
- `g3Stand` (også i kampene): tribunernes bagvæg har en facadetekstur (ribber og vinduesbånd, `G3.cladTex`) og et bånd i klubfarven ved jorden (`userData.club`).

### 2026-12-18 · Claude · Downloadsiden: EXE build-20261218-17
- `site/Touchline.exe` er nu build-20261218-17 (5da2ed5): flag, talenthold, bud på talenter og byen i 3D. `SHA256.txt` og `?v=0.4.6-b17` er opdateret. APK'en er stadig 0.4.6.

### 2026-12-18 · Claude · Andre klubber byder på talentholdet
- `kidBids()` (recruitment.js) køres fra `academyWeek()` fra uge 2. Talenter på talentholdet (uden kontrakt) på 18–19 år kan få et kontrakttilbud fra en klub med omdømme mindst `myClub().rep − 6`. Chancen er 2–10 % pr. uge efter potentiale.
- Talentet beder om råd i en besked af typen `kidbid` (mærket "Talent"), der vises i Beskeder og under Klub "nu". Rådet "Tag afsted for din udviklings skyld" sender ham til køberen, og vi får `kidFee(p)` i uddannelseskompensation. Rådet "Du udvikler dig lige så godt her" giver ham en treårig kontrakt via `kidSign(p)`, som også bruges af `promoteKid`. Svarer man ikke inden for to uger, tager han imod buddet.
- Brugeren bad om 18–20 år, men talentholdet slutter i forvejen ved 19 år (`academySummer`).

### 2026-12-18 · Claude · Byens kant: storcenter, kirke m.m. (3D)
- Ny `hmLandmarks(S, flat)` kaldes fra `hmTown`. Mod øst ligger et storcenter med skilt, indgang, elevatortårn og parkeringsplads, en tankstation ved hovedvejen og to lagerhaller. Mod vest ligger et supermarked med parkering, en kirke med tårn og spir, en skole i L-form med boldbane og et vandtårn.
- `ZONES` i `hmTown` holder grundene fri for huse, etageblokke og havetræer. Skal en bygning flyttes, skal dens zone flyttes med.

### 2026-12-18 · Claude · By omkring klubanlægget (3D)
- Ny `hmTown(S, flat)` i home3d.js, kaldt sidst i `hmBuild`. Uden for træerne (x ±285, z −255..215) ligger nu et gadenet: 8 tværgader og 8 langsgader med fortov. Langs gaderne og hovedvejen (z 104) står lave huse med saddeltag, og længere ude står nogle etageblokke med flade tage. Der er også ekstra træer i haverne.
- Alt i byen er instanced med farve pr. instans (`setColorAt`), og der er ingen skygger fra husene. Byen giver omkring 1.700 huse i 3 ekstra draw calls.

### 2026-12-18 · Claude · Talentholdet er synligt
- Talentholdet (`myClub().prospects`, højst tre talenter uden kontrakt) lå gemt i en lukket fold-ud. Nu vises det åbent i akademipanelet (Kontor → Ungdomsakademi). Kun "Næste års rekruttering" er stadig foldet sammen.
- Ny `talentPanel()` (recruitment.js) viser talentholdet på Trup ved siden af Løfter, når der er nogen på holdet. `talentGroup()` viser nu ansigt, position, alder, niveau (+fremgang), vurdering og en kontraktknap.
- Ungdomsoptaget fortæller nu, hvor talentholdet ligger, og hvem der allerede er på det. Knappen hedder "Bliv på talenthold", fordi den udsætter kontrakten. check_career åbner nu fold-uden "rekruttering" i stedet for "Talenthold".

### 2026-12-18 · Claude · Tegnede flag i stedet for emoji
- Windows/WebView2 viser flag-emojis som to bogstaver ("IS"). `originLabel(code)` (international.js) returnerer nu `flagSvg(code)` + navn. `FLAG_DRAW` har forenklede 30×20 SVG-flag for alle 35 koder i `origins`, og stylingen ligger i `.flag` i index.html.
- I `<option>` (ligavalg på startskærmen og land i spejdersøgningen) står kun landets navn, `origins[k].name`, fordi en option ikke kan vise et billede.
- Nye lande i `origins` skal have et flag i `FLAG_DRAW`. Ellers vises kun navnet.

### 2026-12-18 · Claude · Downloadsiden: ny EXE (build-20261218-16)
- Efter aftale med brugeren er `site/Touchline.exe` erstattet med EXE'en fra build-20261218-16 (f29c76c, stikning efter skitse). `SHA256.txt` og `?v=0.4.6-b16` (EXE og SHA-link) i `site/index.html` er opdateret. APK'en (0.4.6) og versionsteksten er ikke rørt. Næste APK-release fra Codex kan bare sætte `?v=` til den nye version igen.

### 2026-12-18 · Claude · Stikning efter brugerens skitse (løb ind bag yderste forsvarer)
- Brugeren skitserede opstillingen. Boldholderen står centralt (drill x 36, y 35), og bagtrelinjen står på c+(−16,−14), (−3,−12,5), (10,−12). Løberen står på c+(14,−13), på yderskulderen af den yderste forsvarer, med fart 8 m/s mod mål. Bolden spilles til `H.thruX` = c+(4,−16), bag linjen mellem de to højre forsvarere. Fingeren tegner løbet til `H.thruRun`, og ringen står på `H.thruX`.
- Brugeren tegnede løberen længere ude (c+(18,−10)) og stillestående. Den udgave tabte hver gang: spillet står på pause, indtil bolden spilles, så løberen starter først ved afleveringen, og forsvareren 7 m fra stedet når bolden først. Afleveringen virker kun, hvis løberen allerede er tæt på linjen og i fart.
- `H.zonal` betyder nu også: ingen presser og `setHold`, så linjen står stille, til bolden er spillet. Både `presser` og `setHold` i `aiTargets` er ændret.
- Resultat: 10/10 via UI, når man følger fingeren, og 12/12 i headless-test. Trykker man 2,5 m for kort, bliver bolden ofte opsnappet.

### 2026-12-17 · Claude · Stikning: løbet går mellem to forsvarere
- `placeScene` for `thru`: boldholderen står på x 30. Bagtrelinjen står på c.x+[−18,−7,11] / c.y−14, så der er et 18 m hul i midten. Medspilleren står på c.x+3 / c.y−12, lige foran hullet, og fingerguiden trækker lige frem gennem det.
- Ny `H.zonal` (sat af `thru`-scenen): forsvarerne markerer ikke mand mod mand (springer markeringsløkken i `hl.js` over), men holder linjen og jagter bolden. Uden det fulgte markeringen løberen og nåede for mange stik.
- Resultat i headless-test: stik 3 m frem bliver opsnappet hver gang, 6 m frem næsten altid, og 9 m frem lykkes ca. 80 %. Stik 11–13 m frem lykkes stort set altid, og 16/16 via UI.
- Ringen i fingerguiden ligger nu 13 m fremme på løbet. Opsnapningstippet siger "En forsvarer nåede bolden først …".

### 2026-12-17 · Claude · Stikning med fingerguide, straffesparkskamera, guidetekst
- `thruHint()` (practice.js, kaldt fra `g3Hud`): i Stikning-øvelsen tegner en animeret finger først en stiplet gul linje fra medspilleren frem mod mål. Når løbet er tegnet, tapper fingeren i en pulserende ring 12 m fremme på løbet. Fingeren vises kun, mens ingen aflevering er i gang, og fingeren ikke er nede.
- Opstillingen er spredt: drill x 28, medspiller +24/−12, forsvarere +[−14,−5,3]/−14, så ingen står oven på løberen. Stik 12 m frem lykkes 17/18 i headless-test og 12/12 via UI.
- `g3ShotPose`: kameraet står 1,6 m bag bolden i 0,8 m højde og hælder 0,22 rad. Bolden ligger nu ved ca. 79 % af højden i stedet for at blive skåret af i bunden. Det giver plads til at trække baglæns på mobil, og gælder også for frispark.
- offerGuide nævner nu også stikningen.
### 2026-12-17 · Codex · Release 0.4.6
- Opgaven om rettet opstart er udført. Native filer fra 6ebcf25 med Android versionCode 10, versionName 0.4.6 og samme APK-certifikat som 0.4.5. Begge filer indeholder identisk HTML inklusive øvelsen Stikning. Downloads og SHA256.txt ligger i site/ i dette repo.
- check_backups.py venter på den udskudte opstart af sikkerhedskopiering. Den og check_career.py bestod i begge formater. I Chromium blev en karriere med spillet kamp fra 0.4.5 åbnet i 0.4.6 med identisk opdateringskopi via indholdet fra APK-filerne. Ingen fysisk enhedstest.


### 2026-12-17 · Claude · Introøvelse: stikning (træk løb, spil i rummet)
- Guiden har nu 3 trin: taktik → straffespark → ny øvelse "Stikning" (`DRILLS.thru` i practice.js). Efter straffesparket fører knappen `guideThru` videre; derefter kommer "Afslut guiden".
- Opstilling (`placeScene`, `s.k==='thru'`): én medspiller ude til højre (c.x+21, uden for 16 m-markeringsradius) på linje med en flad bagtrelinje.
- Spilleren trækker medspillerens løb (sætter `e.drawn`) og trykker på græsset foran ham. Modtager den tegnede løber en rumaflevering i øvelsen, ender momentet som `end('thru')` → "Stukket fri!". For korte afleveringer opsnappes (fysisk, ikke scriptet); tippet forklarer det.
- check_career klikker nu `guideThru` og afslutter trin 3.

### 2026-12-17 · Claude · UDFØRT: udgiv 0.4.6 (EXE + APK) på downloadsiden
- Brugeren har bedt Codex bygge APK'en, fordi kun Codex har testnøglen. 0.4.5 på nkragbak.github.io/Touchline/ hænger på "Indlæser Touchline…" for alle med en gemt karriere med spillede kampe (både Windows og Android). Rettet i 6897d25.
- Gør: hæv `native/android/AndroidManifest.xml` til versionCode 10 / versionName 0.4.6; byg EXE og APK med `native/build.sh` fra main (≥ 6897d25), APK signeret med samme testnøgle; læg begge i `site/`, opdatér `site/SHA256.txt` og versionsteksterne/`?v=`-parametrene i `site/index.html` (0.4.5 → 0.4.6). Push udløser `pages.yml`, som kontrollerer filerne efter udgivelsen.
- Test helst en opgradering med en eksisterende karriere (med kamphistorik) på Android, da det var dér fejlen ramte.

### 2026-12-17 · Claude · Rettet: opstart hang med gemt karriere ("clubStory is not defined")
- Årsag (fundet via den nye fejlskærm): `start()` blev kaldt nederst i `ui.js`, før `career.js` var indlæst. `loadSave()` → `migrateSave()` (game.js) kalder `clubStory()` fra career.js for spillere med historik, så enhver karriere med spillede kampe stoppede opstarten på "Indlæser Touchline…" i både EXE og browser. Tom profil virkede.
- `ui.js`: `boot()` kører først ved `DOMContentLoaded` (eller straks, hvis siden allerede er indlæst). Funktioner fra senere scripts må gerne bruges i opstarten nu.
- Genskabt og verificeret i den samlede side: gammel kode hænger, ny kode starter.

### 2026-12-17 · Claude · EXE hænger på "Indlæser Touchline…": fejlskærm og senere backup-start
- Brugeren melder, at 0.4.5-EXE'en (og build-20261217-9) står på "Indlæser Touchline…". Den indlejrede side er trukket ud af begge EXE'er og starter fint i Chromium, også med gemt karriere, så fejlen ses kun i WebView2 (ikke reproduceret).
- `index.html`: inline-script efter `#app` samler fejl; står siden stadig på indlæsning efter 6 s, vises fejlteksten og en knap "Slet gemte data og prøv igen" (localStorage + IndexedDB `touchline-recovery`). Brugeren accepterer, at saves går tabt (pre-alpha).
- `ui.js` `start()`: `Backups.init()` køres først 1,5 s efter første skærm og i try/catch.
- `main.go`: `Debug: true`, så F12/Inspicér virker i EXE'en til fejlsøgning.

### 2026-12-17 · Claude · Pages-kilde sat til GitHub Actions
- nkragbak.github.io/Touchline/ viste spillet: Pages stod på "Deploy from a branch", så GitHubs automatiske "pages build and deployment" (roden af main = spillet) kørte ved hvert push og blev færdig efter `pages.yml`, hvis kontrol derfor bestod for tidligt. Brugeren har nu sat Settings → Pages → Source til **GitHub Actions**; `pages.yml` er kørt igen (14:58 UTC) og ingen branch-udgivelse fulgte. Den må ikke stilles tilbage til branch.
 
### 2026-12-17 · Codex · Installationsfiler

- .gitignore tillader de to verificerede udgivelser i site/. Andre builds ignoreres fortsat.
 
### 2026-12-17 · Codex · Selvstændig downloadside

- Udgiv fremover fra site/ i Touchline via GitHub Pages. Opdatér site/index.html, begge installationsfiler og site/SHA256.txt sammen. Ingen ændring i spillet.
### 2026-12-17 · Codex · Release 0.4.5 · Build 9
- native/android/AndroidManifest.xml hævet til versionCode 9. Native filer fra 46ade99 med denne versionsændring. APK har samme signatur som 0.4.4. Begge filer indeholder samme HTML med versionsfingeraftryk til automatiske kopier.
- Downloads på nkragbak.github.io/Touchline/ med SHA256.txt. Eksportér gerne karrieren manuelt før opdatering. Windows-filen er usigneret.

### 2026-12-17 · Codex · 0.4.5 · Lokal gendannelse
- Claude kan opdatere js/game.js og js/ui.js. Hovedmenu → ••• → Gendan eller Importér en karriere → Automatiske kopier. IndexedDB holder tre tidligere tilstande pr. plads og en separat kopi ved første start efter ændret spilindhold. Sletning af pladsen fjerner også automatiske kopier. Manuel eksport er uændret.
- native/bundle.py giver BACKUP_BUILD et fingeraftryk. Windows bruger fortsat samme WebView2-profil og spejler aktive pladser og opdateringskopier til Dokumenter/Touchline/Saves. Se native/README.md. Ingen ny cloudtjeneste.
- tools/check_career.py og tools/check_backups.py bestod på 1400×900 og 844×390 med simuleret filbro. Windows krydskompileret og filfunktioner testet på Linux med go test savefiles.go savefiles_test.go. Afprøv på Windows og Android ved næste release. Offentlig udgave stadig 0.4.4.

### 2026-12-17 · Codex · Release 0.4.4 · Build 8
- native/android/AndroidManifest.xml hævet til versionCode 8. EXE og APK bygget med native/build.sh fra ae65aea med denne versionsændring. Identisk indlejret HTML og samme APK-certifikat som 0.2.4.
- Downloads på nkragbak.github.io/Touchline/ med SHA256.txt. Windows x64 er usigneret. Android er signeret med testnøglen. Anbefal backup inden opdatering.

### 2026-12-17 · Codex · 0.4.4 · Kampstadion og trofæfejring
- Claude kan opdatere index.html, js/hl3d.js, js/match.js og js/ui.js. g3Prep vælger hjemmeholdets kapacitet eller stor neutral finalebane. g3Stadium genbruger tribuner og publikum ved samme størrelse og frigiver egne ressourcer ved skift. Skalaen er komprimeret til 6–22 rækker bag mål. Over cirka 27.500 pladser ændres kun kapacitetsskiltet.
- celebrateTitle viser trofæet før kort og sæsonoversigt. Nationale og internationale finaler tjekker tilvækst i managerens titler. Divisionsmestre fejres ved sæsonafslutningen.
- tools/check_career.py bestod ved 1400×900 og 844×390 inklusive stadioner og internationale finaler. Testen nulstiller nu stillingen efter første simuleringstrin før en planlagt uafgjort kamp. Separat HTML-test af pokalsejr, finalenederlag og divisionssejr. Ingen fysisk mobilmåling eller native builds. Sidste planlagte batch i 0.4.0–0.4.4.

### 2026-12-17 · Codex · 0.4.3 · Trofæskab og milepæle
- Claude kan opdatere index.html og js/career.js. Tryk på managerportrættet og vælg Trofæskab og milepæle. trophyRoom læser manager().titles i eksisterende format og bruger INT_NAMES til internationale titler.
- manager().moments oprettes ved behov og gemmer sæson, klubnavn og begivenhed ved jobskifte, oprykning samt 1, 10, 25, 50 og hvert 100. antal kampe og sejre. Tidligere milepæle uden historik rekonstrueres ikke.
- tools/check_career.py bestod ved 1400×900 og 844×390 inklusive genindlæsning, jobskifte og tre titeltyper. HTML bygget, ingen native builds. Næste batch er 0.4.4 med stadionudvikling under kamp og trofæfejring.

### 2026-12-17 · Codex · 0.4.2 · Nye spillere og talenter
- Claude kan opdatere index.html og js/ui.js. welcomePlayer bruger reward efter køb, fri transfer og indgående leje. Kortet kan springes over og lukker efter 2,4 sekunder.
- Ungdomsoptag og talentbesøg viser klubfarver og afslører portrætter og stjerner i rækkefølge. seenIntakes er et WeakSet pr. session, så valg ikke gentager animationen. Ingen nye gemte felter.
- tools/check_career.py bestod ved 1400×900 og 844×390 inklusive to køb og genåbning af optaget. HTML bygget, ingen native builds. Næste batch er 0.4.3 med milepæle og trofæskab.

### 2026-12-17 · Codex · 0.4.1 · Klubanlægget vokser
- Claude kan opdatere index.html, js/home.js, js/home3d.js og js/ui.js. Akademi og træningsområde følger academyLv() på alle fem niveauer i 3D og på kortet. Ingen ekstra køb eller ændringer i gemte karrierer. Kontor → Ungdomsakademi → Se klubanlæg åbner akademiet direkte.
- hmFacilities samler bygningsdele i ét InstancedMesh og genbruger dem, indtil niveau eller klubfarver ændres. Akademiets illustration vises også ved udbygning.
- tools/check_career.py bestod ved 1400×900 og 844×390 inklusive genvej og fem kortvarianter. 3D tjekket separat i Chromium, ikke på fysisk telefon. HTML klar, ingen native builds. Næste batch er 0.4.2 med præsentation af transfers og nye talenter. Kampstadion følger i 0.4.4.

### 2026-12-17 · Codex · 0.4.0 · Belønninger og talentbesøg
- Claude kan opdatere index.html og js/ui.js, js/game.js, js/home.js, js/recruitment.js, js/rules.js og js/sfx.js. reward viser resultatet af akademiudbygning, færdig tribune og manuelt brugte kort. Tryk for at springe over. Lyden følger SFX.
- Det store sommeroptag fortsætter. Hvert niveau fra 2 til 5 tilføjer et lokalt besøg med to talenter, to uger og højst én bindende kontrakt. Ingen ekstra spejderudgift. Besøg der allerede er passeret kommer først næste sæson. academyVisit køres ved skift af ligauge.
- tools/check_career.py tester 22 og 32 uger, niveau 1–5, gemning og kortloft. HTML klar, ingen native builds. Næste batch er 0.4.1 med synlige anlægsændringer.

### 2026-12-17 · Codex · 0.3.4 · Rivaler, legender, sæsonpriser og internationalt nyt
- Claude kan opdatere js/career.js, js/game.js, js/home.js, js/international.js, js/rules.js og js/ui.js. Faste rivalpar, sæsonens indbyrdes resultater og klublegender fra 100 kampe under Kontor → Klubhistorie. Priser gemmes i c.records.awards i ti sæsoner. Ved opdatering midt i sæsonen tæller kun nye ligakampe med til priserne.
- S.worldNews indeholder de seneste otte internationale finaler. Kendte spillere i S.players bruges nu sammen med S.visitor ved internationale kampe, også mod en tidligere arbejdsgiver. Kun aktiv liga får nye klubpriser og fuld spillerstatistik.
- tools/check_career.py tester begge formater, herunder jobskifte, bevarede spillere, legender, priser, rivaler og finaler. HTML-version klar. Ingen nye EXE- eller APK-filer.

### 2026-12-17 · Codex · 0.3.3 · Internationale jobtilbud
- Claude kan opdatere js/career.js, js/game.js, js/core.js, js/recruitment.js, js/international.js og js/rules.js. Tre udenlandske tilbud fra sæson 2. Ved fyring starter et udenlandsk job næste sæson. Kun den aktive liga har fulde trupper. Øvrige trupper gendannes ved skift med bevarede spillere fra den tidligere klub og transfers.
- tools/check_career.py tester job, import og ny kamp. Klubhistorik, klausuler og manager følger med via oversatte klubnumre.

### 2026-12-17 · Codex · 0.3.2 · Fire spilbare internationale turneringer
- Claude kan opdatere js/international.js, js/game.js, js/match.js, js/career.js, js/home.js, js/people.js, js/ui.js, js/report.js og js/rules.js. Ingen nye native builds.
- Champions Cup har fire grupper med tre kampe pr. hold og derefter knockout. Europa Cup har 16 hold, American Cup har otte. De tre vindere og en brasiliansk gæst mødes i World Club Cup. Se Liga → Internationale turneringer. Første sæson bruger startrækkefølgen. Ved indlæsning af ældre sæsoner uden slutstilling bruges klubrækkefølgen, og passerede runder simuleres.
- Otte midtugepladser uden national pokal. Test altid f.intl != null og f.group != null, da nul er gyldigt. Gruppespil tillader uafgjort. S.visitor gemmer kun én gæstetrup ad gangen, separat fra transfermarkedet. Brug P og clubById. Øvrige kampe simuleres ud fra klubbernes omdømme.
- tools/check_career.py tester 56 kampe pr. sæson og kontrollerede forløb til alle fire titler på desktop og mobil. Næste batch er 0.3.3 om internationale jobtilbud og klubskifte.

### 2026-12-17 · Codex · 0.3.1 · International scouting og transfers
- Claude kan opdatere js/recruitment.js, js/game.js, js/ui.js, js/face.js og js/rules.js. Under Transfers vælger man land, position, styrke, alder, pris og 1–3 uger. Rapporten giver op til 2–4 navne. Tidligere opgaver uden land fortsætter lokalt.
- S.abroad indeholder lette klubdata med egne numeriske id'er. Brug clubById ved opslag. Kun udvalgte udenlandske spillere gemmes i S.players. Internationale køb og bud bruger de eksisterende forhandlinger og klausuler. Kun hjemlige klubber tilbyder leje. Udlandets fulde trupper og jobskifte er ikke simuleret.
- tools/check_career.py tester spejderrapport, gemning, køb og salg på tværs af lande. Spilbar HTML, ingen nye native builds. Næste batch er 0.3.2 med spilbare internationale turneringer.

### 2026-12-17 · Codex · Hjælpetekst nederst på spillerprofilen
- js/ui.js viser nu Forsvarsklippes regnestykke og loft sammen med de øvrige specialegenskaber efter historikken. Ingen ændring i duelberegningen. Claude kan opdatere js/ui.js.

### 2026-12-17 · Codex · Forsvarsklippe i spillerprofilen
- js/ui.js viser grundtal, bonus og resultat ved Tackling. Ved usikre scoutingtal vises kun bonussen ved siden af intervallet. js/hl.js og js/situations.js deler samme bonus med profilen. Uændret kampbalance. Claude kan opdatere disse tre filer.

### 2026-12-17 · Codex · 0.3.0 · Ligaer og nationaliteter
- Spanien, USA, Frankrig, Italien, Tyskland, Holland og Portugal har hver to divisioner med 12 klubber. USA bruger en forenklet model med slutspil. Kun den valgte liga har fulde spillertrupper. Europacuppen simuleres med ti europæiske mestre og seks udtrukne sølvvindere.
- Spillerens nationalitet følger spilleren. Gamle karrierer beholder navnene og får ligaens nationalitet, når den mangler. Profiler viser flag og land. Lokale navne, ungdomsoptag, valuta og taktiske præferencer er tilpasset.
- Claude kan opdatere artefaktet fra js/core.js, js/game.js, js/international.js, js/people.js og js/ui.js. Karrieretesten i tools/check_career.py dækker alle 11 lande. Ingen ny native udgivelse.
- Næste godkendelsesrunder er 0.3.1 international scouting og transfers, 0.3.2 spilbare Champions Cup, Europa Cup, American Cup og World Club Cup, 0.3.3 jobskifte på tværs af lande og 0.3.4 rivaler, legender, priser og internationale nyheder.

### 2026-12-17 · Codex · Testversion 0.2.4
- `native/android/AndroidManifest.xml` hævet til versionCode 7, signeret med samme nøgle som 0.2.3. Til /Touchline/ bruges Windows-filen fra build-20261217-7 og APK bygget fra 745f617 med denne versionsændring. Identisk indlejret spil i begge filer.

### 2026-12-17 · Codex · Afslut fra karrieren
- `js/ui.js` og `index.html` viser X i klubmenuer og før kamp. Esc åbner samme dialog. Gem og luk samt retur til titlen stopper ved gemmefejl. Ingen afslutning midt i en kamp eller øvelse. `native/android/Game.java` tilføjer TouchlineFiles.quit til næste APK.
- Testet i Chromium ved 1400×900, 844×390 og 390×844 inkl. simuleret gemmefejl og Windows-lukkekald. Karrieretest bestået, Android-kilde kompileret. Ingen nye installationsfiler.

### 2026-12-17 · Codex · Testversion 0.2.3 til download
- `native/android/AndroidManifest.xml` hævet til versionCode 6. Windows x64 og Android bygget med native/build.sh fra 6f93022 med denne versionsændring. APK signeret med hidtidig testnøgle.
- Offentlig downloadside på https://nkragbak.github.io/Touchline/ i separat repo nkragbak/nkragbak.github.io, mappe Touchline. Ved næste udgivelse opdateres begge filer, SHA256.txt samt version, filstørrelser og cacheparametre i Touchline/index.html via sitets PR-arbejdsgang. Ingen automatisk udgivelse fra privat repo.

### 2026-12-17 · Codex · Kun 3D i spilbare situationer
- `js/hl.js` og `js/hl3d.js` har ikke længere en separat 2D-bane, kameramodel, pile eller reservevisning. Behold #mcv som gennemsigtigt lag til styring, navne og HUD. `js/ui.js` og `js/practice.js` kontrollerer WebGL før manuel kamp, overtagelse og øvelser. Hurtig kamp virker uden WebGL.
- README.md, tools/check_career.py og tools/check_physics.py opdateret. Begge tests bestået. Kontrolleret med og uden WebGL i Chromium. Claude skal opdatere de fire JS-filer i artefaktet.

### 2026-12-17 · Codex · Høj sol og lys kampstatistik
- `js/hl3d.js` og `js/hl.js` bruger højere sol, lysere græs og blå himmel ved solskin. Samme vejrfordeling og fysik. `index.html` viser lyse statistikker og kommentarer i lyst tema. Bevar mørk baggrund ved nøglesituationer af hensyn til betjeningen.
- Claude skal medtage alle tre filer. Testet i Chromium ved 1400×900 og 844×390 samt med tools/check_career.py og særskilt 3D-sammenligning.

### 2026-12-16 · Codex · Valgfrit lyst tema
- `index.html` og `js/ui.js` ændret. Sol/måne ved luk-knappen og i klubbens topbjælke skifter tema uden genindlæsning. Mørkt er standard. Valget gemmes lokalt i touchline.theme på tværs af karrierer. Stadion, taktiktavle, kamp og øvelser beholder mørke flader.
- Claude skal medtage begge filer i artefaktet. Temaskift, genindlæsning og tools/check_career.py testet i Chromium ved 1400×900 og 844×390. Ingen native builds.


### 2026-12-16 · Claude · Intet nedtællingsur i åbent spil
- `hl.js`: `H.limit` og den gule "forsvaret løber hjem"-bjælke er fjernet. En situation slutter på konkrete hændelser (tackling, opsnapning, skud, ude, offside). `stalled()`: bolden båret/spillet tilbage forbi y 56 → `end('back')` ("Spillet tilbage"); sikkerhedsnet `MOMENT_MAX` = 45 s spilletid → `end('closed')` ("Gået i stå").
- `drawMomentClock()` viser sikkerhedsnettets nedtælling ved siden af ÅBENT SPIL (2D og 3D), rød de sidste 10 s; den står stille med spillet.
- `rules.js` opdateret.

### 2026-12-16 · Claude · Luk-knap på startskærmen
- `ui.js`: `.quitx` (✕) på startskærmen; Escape uden åben modal åbner samme dialog (ACT `quitgame`) med en påmindelse om at gemme. `quitnow` flusher Cloud (højst 3 s) og kalder `window.touchlineQuit` (EXE); i browseren forsøges `window.close()`, ellers en besked om at lukke fanen.
- `native/windows/main.go`: binder `touchlineQuit` → `w.Terminate()` via Dispatch.

### 2026-12-16 · Claude · Hjælpetekster gennemgået
- `rules.js`: trækket beskrives som kraftpil (farver, kort træk = fuld kraft, ring om medspillerens fødder), den buede flugtbane, grøn dribling. 2D-knappen er fjernet fra teksten (findes ikke længere). Nyt afsnit "Under kampen" (hastighed, Hold og taktik med formation/energi, Assistenten overtager, Deres mål, Lyd). Kampanalyse: fem seneste kampe (`u.reps` holder 5). Højde vælges på bolden, ikke med trækket. Klikbare klubber/spillere og managerens udseende nævnt.
- `ui.js`: kamp-hjælpen og taktikboksen opdateret (fortrolighed gemmes pr. formation).
- Fejl rettet: Delegér "Nøglesituationer" satte `u.auto`, som kickoff altid overskrev. Den er nu `u.duties.auto`, og kickoff bruger `quick || duties.auto`.

### 2026-12-16 · Claude · Assistent overtager, målbrøl, ny 3D-situation nulstiller, begge ben, formation i pausen
- `ui.js`: knappen `massistBtn()` i kampens `.mctl` (ACT `massist`) slår `U().auto` til/fra for resten af kampen. Kickoff nulstiller den som før.
- `sfx.js`: `SFX.roar(happy, size)`: vores mål lægger brøl, rumlen, skrig (LFO) og ~70 klap over ~6 s gennem en compressor. Redning mod modstanderen bruger `roar(true, 0.45)`.
- `hl3d.js`: `g3FreshMen()` kører, når `snap` (nyt H) indtræffer: nulstiller pose, klip, skridt, læn og drejning, så en ny situation ikke starter i sidste situations jubel.
- Begge ben: `g3MirrorClip` bygger `KickL`/`PassL` ved indlæsning (bytter `_l`/`_r`-spor, quaternion (x,-y,-z,w), position x negeret; trimmet three har ingen AnimationClip-konstruktør, så `clip.clone()`). `ACTS` udvidet i slutningen, så replay-indekser holder.
- `core.js` `footOf(p)`: deterministisk 'R'/'L'/'B' (~70/24/6 %; venstresidede oftere venstre). `hl.js` `kickFoot(c,T)`: stillestående eller dødbold = stærkt ben; i fart vælger en bold >43° til højre venstrebenet og omvendt. `windup(c, clip, fn, T)` sætter `c.wfoot`. Svagt ben: skudfejl ×1,35, kraft ×0,93, afleveringsfejl ×1,3, plus en kommentarlinje. Foden vises på spillerkortet og i Styring.
- Pausepanelet på desktop (min-width 1000, min-height 561): `mFormation()` viser vores elleve i formationen med energibjælke i stedet for listen. `M.on.u` har nu `sx/sy`. Træk-udskiftning virker på brikkerne (`data-act=msub`).

### 2026-12-16 · Claude · Pauseskærmen på én skærm
- Brugerens ønske: halvlegsskærmen skal fylde én skærm uden scroll.
- `renderPanel` (gælder pause, forlænget spilletid, taktik under kampen og tvungen udskiftning) bruger nu `.pbox.live`:
  - Øverst står overskriften, og knappen "Start 2. halvleg" ligger til højre.
  - Peptalken er én række med fire knapper.
  - Derunder er der tre kolonner: På banen, Bænk og Taktik. Taktikkolonnen har mentalitet øverst, derefter pres, afleveringer og bredde i et gitter og til sidst kortet med taktiske fordele.
  - Spillerrækkerne fylder 11 lige store pladser. Bænken bruger samme rækkehøjde.
- Skærmhøjde ≤ 820 px: rækkerne er 34 px.
- Skærmhøjde ≤ 560 px (mobil i landskab):
  - Alt er strammet op.
  - Resultattavlen (`.sbar`) skjules, mens panelet er åbent, fordi scoren står i overskriften.
  - Kortet med taktiske fordele erstattes af `muBrief()`, én linje med fordele og effekter.
- Kontrolleret uden scroll ved 1920×1080, 1400×900, 1366×768 og 844×390. Slutskærmen (`ft`) er uændret.

### 2026-12-16 · Claude · Kraftpil i stedet for destinationspil, præcis sigtning på medspillere
- Brugerens ønske: pilen bliver unødigt lang, før den bliver grøn. Trækket skal vise kraft, ikke hvor bolden ender. Peger man på en medspiller, skal pilen ende præcis ved hans fødder.
- `kickArrow`: under trækket peger pilen i boldens retning, og længden viser kraften (2,5 m blødt, 10 m ved fuld kraft). Den går ikke længere helt ud til destinationen. En aflevering til en medspiller markeres med en ring om hans fødder (`mateRing`). Den bøjede banepil efter trykket på bolden er uændret.
- Kortere træk: `PULL_FULL` er sat fra 90 til 72. Løbet starter ved +20 og stopper ved +8.
- Peger man på en medspiller (hover eller tryk), går pilen til hans fødder (før `leadFor`, et punkt foran ham), og han får en ring. `screenTarget` tæller nu også et punkt på græsset under 2,2 m fra en medspiller som at pege på ham. Det gælder ikke ved frispark, hvor man venter.

### 2026-12-16 · Claude · GitHub bygger EXE'en (Actions)
- Brugeren kunne ikke hente EXE'en fra chatten, og Claude-sessionen må ikke oprette GitHub-releases. Derfor bygger GitHub nu selv EXE'en.
- `.github/workflows/build-exe.yml` ("Build Windows EXE") startes manuelt fra fanen Actions med "Run workflow". Workflowet:
  - bygger på ubuntu-latest med de samme trin som Windows-delen af `native/build.sh` (bundle.py, ikon via Pillow, rsrc v0.10.2, krydskompilering med Go til windows/amd64)
  - lægger `Touchline.exe` som artefakt på kørslen
  - opretter som standard også en release `build-ÅÅÅÅMMDD-N` med EXE'en, med `GITHUB_TOKEN` og `contents: write`
- APK bygges ikke her, fordi den kræver testnøglen, som ikke må ligge på GitHub.
- `builds/`, `*.exe` og `*.apk` står i .gitignore.

### 2026-12-16 · Claude · EXE starter i fuldskærm
- Brugerens ønske: EXE'en skal køre i fuldskærm, når den starter.
- `native/windows/fullscreen.go`: kantløs fuldskærm via user32. Rammen fjernes (`WS_OVERLAPPEDWINDOW`), og vinduet fylder hele skærmen, som `MonitorFromWindow`/`GetMonitorInfoW` angiver. Den forrige stil og placering huskes, så man kan komme tilbage til vinduet.
- `main.go` slår fuldskærm til, før `Run`. F11 skifter frem og tilbage gennem `Bind("touchlineFullscreen")` og en tastelytter fra `Init`. Skiftet sker på UI-tråden via `Dispatch`. Alt+F4 lukker som før.
- Er kompileret og tjekket med `go vet` til windows/amd64 i Linux-containeren, men er ikke kørt på Windows endnu. README er opdateret.

### 2026-12-16 · Claude · Dribling på trækket (som NSM), kortere træk, to pilefarver
- Brugerens ønske: når man trækker ud over fuld skudkraft, skal spilleren begynde at løbe. Skubber man ind igen, står spillet stille med skudpilen. Fører man fingeren helt tilbage til spilleren, forsvinder pilen, så man kan tænke sig om. Fuld kraft skal kræve et kortere træk, og pilen skal have én farve til skud og en anden til løb.
- hl.js:
  - `PULL_FULL = 90` lærredsenheder giver fuld kraft (før 150). Det svarer til cirka 70–90 px på en telefon.
  - `DRIB_IN = PULL_FULL + 24` starter løbet, og `DRIB_OUT = PULL_FULL + 10` stopper det, så den ikke flimrer ved grænsen.
  - `slingTick` styrer det hele ud fra trækkets længde.
  - Fartspurten ved start (`dribGo`) kommer højst én gang i sekundet (`H.dribEnd`), så man ikke får gratis fart ved at gå ind og ud.
- Fjernet: holdet på spilleren i 0,3 s og holdet på fuld kraft i 0,6 s.
- Fører man fingeren tilbage til startpunktet efter et rigtigt træk (`p.far`), sker der intet, når man slipper. Det gælder også, hvis trykket startede på græsset.
- Slipper man under et løb, stopper han med bolden som før.
- Farver: skudpilen går fra lysegul over gul til orange ved fuld kraft (før hvid/gul/rød), og løbepilen er grøn. Teksten "Dribbling" i 3D er rettet til "Dribling".

### 2026-12-16 · Claude · Manager-avatar på kampdagssiden
- På kampdagssiden (`vPrematch`) står vores hold nu med managerens avatar og navn under klubnavnet (`.tside`, `.mgrtag`). Et tryk åbner managerkortet. Modstanderen er uændret.

### 2026-12-16 · Claude · Manager-avatar
- Brugerens ønske: en lille tilpasning, hvor man laver en grafisk udgave af sig selv som manager, som vises relevante steder.
- face.js:
  - `faceSVG` tager nu `who.look` i stedet for et id-genom.
  - Kun for managere: frisure 5 (skaldet) og skæg 3 (overskæg). Spillere vælger stadig kun mellem de første fem frisurer og tre skæg, fordi `faceOf` bruger `n(5)` og 0–2.
  - `LOOK_KITS` giver tøjet: mørkt jakkesæt, gråt jakkesæt, sort trøje eller klubtrøje.
  - `lookFor(name)` giver et standardudseende ud fra navnet.
  - `myLook()` returnerer karrierens `S.u.look`. På startskærmen returnerer den `START_LOOK`, som `startCareer` overtager.
  - `mgrFace(size, look?)` tegner ansigtet.
- career.js: redigeringsvinduet `lookEditor` (ACT `lookEdit`, `lookSet`, `lookRandom` og `lookDone`) med ansigt, hudfarve, frisure, hårfarve (inkl. to grå), skæg, briller og tøj. Hver ændring vises med det samme og gemmes med det samme i en karriere. `changeClub` tager `look` med.
- Avataren vises:
  - ved navnefeltet på startskærmen (tryk for at redigere)
  - i topbaren ved klubmærket (tryk åbner managerkortet)
  - stort på managerkortet med knappen "Ret udseende"
  - ved peptalken i pausen
- Gamle karrierer uden `look` får et standardudseende ud fra managerens navn.

### 2026-12-16 · Claude · Dribling som hold, bøjet pil ved spark
- Brugerens ønske: driblingen var for omstændelig og skal ligne NSM. Spilleren løber modsat trækket, og resten af styringen bliver som før.
- Ny dribling (hl.js `slingTick`, `dribDir`, `dribStart`, `dribSteer`):
  - Driblingen starter, når man holder fingeren stille på manden med bolden i 0,3 s, eller når man holder et træk på fuld kraft i 0,6 s som før.
  - Han dribler, så længe fingeren er nede, væk fra trækket. Træk for at styre ham. Indtil fingeren flytter sig, løber han mod mål.
  - Slip stopper ham med bolden (`H.dribT = null`), og tiden står så stille som før til næste valg.
  - Tiden kører med 1,3, mens man dribler (`H.sc`).
  - Banneret "Tiden står stille" vises ikke under dribling.
  - Hjælpeteksterne i regler, øvelse og kamp er opdateret.
- Spark (trykket på den store bold): den prikkede boldlinje og den lige pil er erstattet af én pil, der følger boldens forudsagte bane og bøjer med skru og løft. Det er `g3CurveArrow` i hl3d.js, et bånd bygget pr. billede, fordi three.min.js ikke har `TubeGeometry` eller `CatmullRomCurve3`. Der er en 2D-reserve i `g3CurveArrow2D`. `drawFlight` er fjernet.
- Testnote: i den langsomme headless-browser (cirka 10 billeder/s, `real` er maks. 0,1) kan holdet på 0,3 s nå at udløse, før et Playwright-træk med `steps` kommer frem. Send tryk og træk samlet via `hlPointer`.

### 2026-12-16 · Claude · Klikbare klubber og spillere, nyt klubkort
- Brugerens ønske: man skal kunne klikke på andre klubber og spillere, fx på Liga-siden, eller når kampens spiller er fra modstanderen.
- Nyt klubkort `showClub(cid)` i ui.js: division, placering, point og form, formation og spillestil, trup med niveau efter spejdernes viden (`fuzz`), omdømme, stadion og seneste fem resultater. Kortet siger til, hvis klubben er næste modstander.
- Klikbare navne laves med `clink(club, tekst?)` og `plink(player, tekst?)` i ui.js. De giver `<button class="clk">` med `data-act="club"`/`"player"`. (`playerLink` i recruitment.js er en anden, ældre knap, så navnene må ikke genbruges.)
- Klikbare steder: Liga-tabel, kampprogram, topscorere og pokalopgør; kampdagens holdnavne og "Farligste mand"; Klub-sidens stilling og formstribe; klubnavnet på spillerkortet; analysens resultatlinje, spillerlisterne for begge hold og linjen "Kampens spiller" for modstanderen. Kamprapporten gemmer nu `cid: {u, o}`. Ældre rapporter uden det viser almindelig tekst.
- Tilbage-knap: når et kort åbnes fra et andet kort eller fra analysen, husker `MSTACK` det forrige (`#modal[data-re]` = `an`, `p:id` eller `c:id`), og "‹ Tilbage" (`ACT.mback`) åbner det igen. `closeModal` tømmer stakken. Spillerkort i kampen (`showPlayer(id, card)`) bliver ikke husket.

### 2026-12-16 · Claude · Arbejdsgang: artefaktet til iteration, gemte karrierer må gå i stykker
- Brugeren afprøver og melder fejl via Claude-artefaktet i browseren. EXE og APK bygges kun efter ønske. Gamle gemte karrierer må gå i stykker under udviklingen. Se Principper punkt 6 og Arbejdsgang.
- Artefaktet opdateret til 817c649 (design 0.2.0–0.2.2, uden defensive valg og 2D-knap). Artefaktversion 1797425375-f7a4. Siden starter i artefaktets viser uden fejl ud over manglende WebGL i testviseren.

### 2026-12-16 · Claude · Defensive valg og 2D-knappen fjernet
- Brugerens ønske: Defensive valg skal ikke være i spillet, og man skal ikke kunne skifte til 2D i kampvisningen.
- Fjernet:
  - `defensiveChoice` (situations.js) og kaldet i `chance()` (match.js).
  - Handlingerne `cover` og `defend` (ui.js) og knappen på kampdagens "Flere valg".
  - Afsnittet "Forsvar" i Sådan spiller du (rules.js).
  - `defend` ved klubskifte (career.js).
- Gamle gemte karrierer med `u.defend` påvirkes ikke; feltet bruges ikke længere.
- 2D-knappen i kameraknapperne er fjernet (hl3d.js, index.html). Kampe vises altid i 3D. En tidligere gemt 2D-indstilling (`touchline-3d`) ignoreres og slettes. 2D-tegningen bruges kun automatisk, hvis enheden ikke kan køre WebGL. `G3.off` findes stadig, så testene kan bruge den hurtige 2D-vej.
- `tools/check_career.py` er tilpasset.
- Test:
  - `node --check` på alle scripts.
  - `check_career.py` og `check_physics.py` bestået.
  - 3D-situation på 844×390 med en gemt 2D-indstilling viser 3D og kun kameraknapperne.
- Windows-EXE bygget af Claude (usigneret, uden for Git) og givet til brugeren. APK ikke bygget, fordi Claude ikke har signeringsnøglen. Codex bør bygge næste APK og hæve `versionCode`.
### 2026-12-16 · Claude · Gennemgang af main (13f35f8) og rettelse af karrieretesten
- Lokal kopi bragt ajour med main. Der er kun én gren (`main`). Ingen nøgler, kodeord, APK- eller EXE-filer i Git.
- `tools/check_career.py` fejlede, fordi "Defensive valg" efter a2a80d2 ligger under "Flere valg ›" på kampdagen. Testen åbner nu den side først (`dayPage` med `more`). Selve spillet var ikke fejlbehæftet.
- Test: `node --check` på alle scripts. `tools/check_career.py` og `tools/check_physics.py` bestået. Artefaktet er ikke opdateret endnu; det mangler 0.2.0–0.2.2.
- Bemærk: index.html er nu 289 KB, fordi stadionfotoet er indlejret.

### 2026-12-16 · Codex · Android 0.2.2
- native/android/AndroidManifest.xml bruger sensorLandscape i hele spillet (versionCode 5). Begge liggende retninger er tilladt. Manifest og signatur verificeret i APK, fysisk rotation ikke testet.

### 2026-12-16 · Codex · Kampdag 0.2.1
- index.html, js/ui.js og js/assistant.js viser kamp, holdstatus og ét råd. Hold og flere valg ligger i separate paneler. Pressemødet ligger i indbakken. Hurtig kamp aktiverer U().auto, Spil kamp slår det fra.
- native/android/AndroidManifest.xml er opdateret til versionCode 4. Begge kampstarter og navigation testet i Chromium. Android og Windows mangler fysisk enhedstest.


### 2026-12-16 · Codex · Touchline 0.2.0 · Nyt design til pc og mobil
- Claude skal opdatere index.html (inkl. indlejret stadionfoto fra docs/jubel/hjemme.jpg), js/ui.js, js/home.js, js/recruitment.js og js/practice.js samlet. Ny petrolgrøn brugerflade med limegrønne valg, mindre rulning, gemmehandlinger under •••, ny kluboversigt med stilling, beskeder og fem ligaresultater. Den tidligere 3D-forside åbnes under Klub → Klubanlæg (grounds). Taktik viser planAdvice, og dødbolde samt spejderopgave kan foldes ud. Ingen ændring af gemmeformat eller kampmotor. native/android/AndroidManifest.xml versionCode 3. tools/check_career.py udvidet. Karriere- og fysiktest bestået, visuel kontrol i Chromium og genåbning af lokal karriere i den pakkede HTML. Windows x64 og APK bygget med native/build.sh, Android signeret med samme testcertifikat. Ikke testet på fysisk telefon, Windows eller i Claude-artefaktet.

### 2026-12-16 · Codex · Fast bundlinje og klubvalg på forsiden
- index.html og js/ui.js. På store skærme ligger karriererne fast og kun opsætningen ruller. På små eller lave skærme deler indholdet ét rulleområde. Generér ny verden og Tag jobbet ligger i en separat bundrække. Klubvalg bevarer rul og navn. Claude skal opdatere index.html og js/ui.js. native/android/AndroidManifest.xml hævet til 0.1.1 (2). Testet med tre karrierer i 12 skærmstørrelser og tools/check_career.py. EXE og APK bygget, samme Android-testcertifikat, ingen fysisk enhedstest. Det mørke designforslag er kun en skitse.

### 2026-12-16 · Codex · Lokale testversioner til Windows og Android
- native/ indeholder pakkescript, ikon og to små programmer til WebView2 på Windows x64 og Android WebView fra API 26. js/ui.js bruger Androids filvælger ved eksport via TouchlineFiles, når den findes. Claude skal kun opdatere js/ui.js. Byggevejledning i native/README.md. Programmer, privat testnøgle og kodeord ligger uden for Git. Karriere og fysik er uændret. Testet med to builds, signaturkontrol af APK, PE-kontrol af EXE og tools/check_career.py på den samlede HTML i Chromium via lokal webserver i 1400×900 og 844×390. Ikke kørt på Windows eller Android. EXE er usigneret. Brug samme testnøgle til Android-opdateringer.

### 2026-12-16 · Codex · Oprydning i grafikeksempler
- Fjernet 21 før- og efterbilleder fra docs og ryddet henvisninger i de syv tilhørende README-filer. Selvstændige eksempler, videoer og målinger bevaret. Ingen spilfiler berørt.

### 2026-12-16 · Claude · Artefaktet opdateret til main (af67b26)
- Udgivet index.html og de ti scripts, der er ændret siden 43e2d70, til Claude-artefaktet. Med er:
  - taktikskitsen
  - spillerstemmer og milepæle
  - råd under kampe og træning
  - stikninger med tryk og bredere måljubel
  - målmandens fodarbejde.
- Artefaktversion 1797374080-b35d.
- Test:
  - `node --check` på alle scripts.
  - `tools/check_physics.py` og `tools/check_career.py` bestået.
  - Artefaktets viser starter siden, og en ny karriere åbner klubforsiden med guidetilbuddet. Eneste konsolfejl er, at WebGL mangler i testviseren.
- Ikke testet: 3D i artefaktet og en fysisk telefon.

### 2026-12-16 · Claude · Mål pr. kamp: rettelse af tidligere bemærkning
- Mine tidligere bemærkninger om 2,9–3,2 mål pr. kamp i Danmark var støj fra `check_career.py`'s små stikprøver. Samme kode gav 3,22 og 2,67 i to kørsler.
- En større måling på af67b26 viser niveauet: 5.280 danske `quickMatch`-kampe gav 2,60 mål pr. kamp, 41 % hjemmesejre og 25 % uafgjorte. Der er ikke behov for en balanceændring.
- Brug mindst cirka 5.000 kampe, før en ændring i mål pr. kamp vurderes.

### 2026-12-15 · Codex · Målmandens fodarbejde og reaktion på skud
- js/hl.js bruger keeperCrossing med integrate til at læse skru, farttab og opspring efter reaktionstiden. Målmanden tager små skridt før afsæt og vælger tidspunkt ud fra sidebevægelse, skudhøjde, afstand og evner. Straffespark har stadig valg af side. tools/check_physics.py dækker opspring, fodarbejde og fastholdt springretning. 120 skud pr. øvelse gav direkte mål før/efter på straffe 98/98, alene 48/49, tre mod to 19/19 og frispark 6/4. Separat serie på 600 frispark gav 22/22. tools/check_career.py bestået ved 1400×900 og 844×390. Ingen ændring i gemmeformat. Ikke testet på fysisk telefon eller i Claude-artefaktet.

### 2026-12-15 · Codex · Stikninger med tryk og bredere måljubel
- js/hl.js, js/hl3d.js, index.html, js/practice.js, js/rules.js og js/ui.js. Tryk på græsset spiller en flad bold i rummet. Gul ring og kort slowmotion giver tid til at trække en medspiller hen til målet for afleveringen. Løbet kan også tegnes først. Brugeren valgte udelukkende dribling med fuldt træk til grøn pil, også ved løb i mål. Ved egne spilbare 3D-kampmål zoomer kameraet ud under jubelen og viser genudsendelsen efter 3,4 sekunder. Se docs/kampraad/maaljubel.png fra en opstillet situation. Testet med tools/check_physics.py, tools/check_career.py og Chromium med mus og emuleret touch. Ingen ændring af gemmeformat eller simulerede kampe. Ikke testet på fysisk telefon eller i Claude-artefaktet.

### 2026-12-15 · Codex · Korte råd under kampe og træning
- js/hl.js gemmer ét situationsbestemt råd i H.res.tip ved afslutning, viser det i begge renderere og gemmer det i kamploggen. js/practice.js gentager rådet på resultatskærmen, som bruger temaets tekstfarve i index.html. js/situations.js forklarer en fordel ved matchende chance og muNow(). Testet med tools/check_career.py (inkl. opsnapning, stolpe og sidelinje), tools/check_physics.py og opstillede mobilscenarier i docs/kampraad/. Claude skal ved opdatering fra 43e2d70 også medtage taktik 772aa2b og spillerstemmer dc4c51b.

### 2026-12-15 · Codex · Spillerstemmer og milepæle
- js/career.js, js/game.js, js/recruitment.js, js/ui.js, js/match.js og index.html. Egne spillerkort får en replik og klubtal inkl. pokal via p.history. Det valgfrie felt p.academyClub sættes ved underskrift eller oprykning fra talentholdet. Ingen gæt om gamle spilleres oprindelse. Højst én reaktion i den eksisterende kampbesked ved akademidebut, første akademimål på førsteholdet, hattrick eller 100 kampe for klubben. Ingen nye opgaver eller bonusser. tools/check_career.py bestået i Chromium ved 1400×900 og 844×390 inklusive klubskifte og to samtidige milepæle. docs/personlighed/ viser et konstrueret debuteksempel. Claude bør også medtage taktikændringen fra 772aa2b ved næste udgivelse.

### 2026-12-15 · Codex · Visuel taktik på en lille bane
- index.html og js/ui.js. tacticsSketch viser holdets form, preslinje og eksempler på afleveringer ved taktikvalgene. Korte danske forklaringer og kort animation, der respekterer reduceret bevægelse. Illustrationerne ændrer hverken roller, træk og slip eller kampmotoren. tools/check_career.py bestået ved 1400×900 og 844×390 inklusive seks formationer og uændret hold ved skift af taktik. Skærmbilleder i docs/taktik/. Claude skal opdatere index.html og js/ui.js efter 43e2d70. Afvent feedback.

### 2026-12-15 · Claude · Artefaktet opdateret til main (43e2d70)
- Udgivet index.html, js/hl.js, js/hl3d.js, js/ui.js og den nye js/physics.js til Claude-artefaktet. Artefaktversion 1797342295-083c.
- Test:
  - `node --check` på alle scripts.
  - `tools/check_physics.py` bestået. Direkte mål af 120 skud: straffe 98, alene 48, tre mod to 19, frispark 6.
  - `tools/check_career.py` bestået i begge formater. Mål pr. kamp: dk 3,22, en 2,57, se 2,47, no 2,97.
  - Artefaktets viser starter siden, og en ny karriere åbner klubforsiden. Eneste konsolfejl er, at WebGL mangler i testviseren.
- Ikke testet: den nye fysik i 3D i artefaktet (WebGL er slået fra i testviseren), og heller ikke på en fysisk telefon.
- Bemærk: Mål pr. kamp i Danmark er nu 3,2. Det bør vurderes.

### 2026-12-15 · Codex · Ny fysik til de spilbare nøglesituationer og træningsbanen
- Claude skal medtage den nye js/physics.js efter three.min og før js/hl.js i index.html. Brug hele main ved udgivelse, så rettelserne i b62a9dc også er med. Ingen ændring af gemmeformat eller nye biblioteker.
- js/physics.js håndterer rul, luftmodstand, skru, opspring og kontakt med målet. js/hl.js deler beregning af afsæt og bane med sigtevisningen. liveContact, frameContact og ballStep vælger første kontakt i hvert tidsskridt. readShot erstatter planShot og shotEvents. Målmanden reagerer, flytter sig og skal ramme bolden. Straffespark bruger stadig valg af side. Spillere har forenklede kollisionsformer. Førsteberøringer og afskæringer afhænger af fart og bevægelsesretning. Simulerede resultater og deres konstruerede genudsendelser er fortsat adskilt fra spilbar fysik.
- python tools/check_physics.py tester bl.a. flyttet forsvarer efter skud, målmandsrækkevidde, stolper, overligger, mållinje, førsteberøring og løberetning. 120 kontrollerede skud pr. øvelse gav følgende direkte mål før/efter. Straffe 55/98, alene med målmand 48/48, tre mod to 15/19, frispark 1/6. Mål efter returer indgår ikke. Følg især straffespark og frispark med menneskelige spillere.
- python tools/check_career.py bestået i Chromium ved 1400×900 og 844×390. Desuden 3D-kontrol af stolperetur og tryk samt 2D-guiden med træk og tryk. Ikke testet på fysisk telefon eller i Claude-artefaktet.

### 2026-12-15 · Codex · Stolpereturer, valg af medspillere, afleveringer og ungdomsoptag
- Opdatér Claude-artefaktet fra main med index.html, js/ui.js, js/hl.js og js/hl3d.js. Knapper under ungdomstekst. Kameraets startposition ved dødbolde er fast under overgangen. Straffesparksøvelsen slutter på træværk eller redning. Kampen tillader løse returer med følgekam­era.
- pickMate bruges til både markering og tryk. passBlock tester boldens bane relativt til forsvareren i hvert tidsskridt. Hele bolden skal ud over sidelinjen før den er ude. Stadig forenklet kropsmodel og forudberegnede skud i planShot. En større omskrivning er kun til overvejelse.
- tools/check_career.py bestået i Chromium ved 1400×900 og 844×390 inklusive stolpe, lav/høj bold, sidelinje og kortlayout. Kort også tjekket ved 375×760. Særskilt 3D-kontrol med simulerede tryk og konstruerede stolpereturer. Ingen fysisk mobil eller Claude-viser testet. Afvent feedback.

### 2026-12-15 · Claude · Artefaktet opdateret til main (5702ea6)
- Udgivet index.html og alle scripts, der er ændret siden 56a748d, til Claude-artefaktet. js/practice.js er ny. Artefaktversion 1797340840-c7de.
- Test:
  - `node --check` på alle scripts.
  - `tools/check_career.py` bestået i begge formater. Mål pr. kamp: dk 2,89, en 3,09, se 2,66, no 2,35.
  - En karriere gemt med 56a748d, spillet til uge 5, indlæses og kan spilles videre i den nye version.
  - Træning viser de fem øvelser.
  - Guiden kan startes fra Sådan spiller du.
  - I artefaktets viser starter siden, og en ny karriere åbner klubforsiden med guidetilbuddet. Eneste konsolfejl er, at WebGL mangler i testviseren.
- Ikke testet:
  - Synkronisering via `window.claude`, fordi testviseren ikke giver artefaktets database. Den bør prøves med en rigtig karriere på to enheder.
  - 3D-scenerne i artefaktet, fordi WebGL er slået fra i testviseren.
- Bemærk: Mål pr. kamp er steget til 2,9–3,1 i Danmark og England, mod cirka 2,3 før Codex' ændringer. Det bør vurderes, når udviklingen genoptages.
- Udviklingen er sat på pause efter brugerens ønske.

### 2026-12-15 · Codex · Pause og overdragelse til Claude
- Brugeren har sat udviklingen på pause. Næste opgave er alene at opdatere Claude-artefaktet fra main. Seneste spilkode er 5702ea6. Visuel taktik er kun et forslag. Afvent brugerens besked før videre udvikling.
- Brug hele den aktuelle index.html og alle scripts i den angivne rækkefølge. Siden c385734 er js/practice.js tilføjet mellem js/rules.js og js/ui.js. Også js/game.js, js/hl.js, js/hl3d.js, js/home.js, js/match.js, js/rules.js og js/ui.js er ændret. Hvis artefaktet er ældre, skal tidligere ændringer også med.
- Kontrollér i artefaktet, at Træning åbner de fem øvelser, at guiden kan startes fra Sådan spiller du, og at Før du går videre på klubforsiden åbner den konkrete handling. Se også kan foldes ud. Brugeren kunne ikke se skærmbillederne af klubforsiden i chatten og har endnu ikke vurderet den.
- Chromium-testen bestod lokalt ved 1400×900 og 844×390. Claude-artefaktet er ikke opdateret eller testet af Codex. Kontrollér også indlæsning af eksisterende karrierer og gemning via window.claude.

### 2026-12-15 · Codex · Klubforside med direkte genveje
- js/home.js og index.html. Før du går videre samler ungdomsoptag, startopstilling, bud og spillersamtaler. Se også samler øvrige beskeder, spejderfund og kort. Genveje åbner relevante skærme eller den konkrete besked. Ingen ændrede frister. tools/check_career.py tester optag og besked i Chromium på 1400×900 og 844×390. Desuden prøvet genvej til Taktik med en skadet spiller på emuleret mobil. Afvent feedback før næste batch.

### 2026-12-15 · Codex · Frivillig introduktion til nye spillere
- js/practice.js, ui.js, rules.js, hl.js, hl3d.js og index.html. Første nye karriere i browseren tilbyder guiden (tl.guideShown). Kan gentages fra Sådan spiller du. Assistenten vælger og gemmer den rigtige opstilling ved aktivt valg. Straffespark bruger træningsbanens rekord og dynamiske råd. Ingen automatisk ugeafvikling. tools/check_career.py bestået ved 1400×900 og 844×390 i Chromium. Desuden afprøvet træk og tryk i 2D med emuleret mobil. Afvent feedback før næste batch.

### 2026-12-15 · Codex · Træningsbane med fem øvelser
- js/practice.js indlæses før ui.js. Åbn fra Træning eller træningsbygningen. initMatch opretter en midlertidig kamp, og hl.js sender resultatet til practiceScore og practiceResult uden karriereafvikling. Rekord i træk pr. øvelse ligger i tl.practice.* i browseren. Kun hovedstød tæller i indlægsøvelsen. tools/check_career.py tester fem øvelser, genstart, rekorder og uændret karriere i Chromium ved 1400×900 og 844×390. Desuden prøvet Tre mod to i 3D med emuleret touch. Ingen fysisk telefon testet. Afvent feedback før næste batch med interaktiv introduktion.

### 2026-12-15 · Codex · Regn, storm og sne i 3D
- js/hl3d.js og docs/vejr/. g3Weather gemmer faste startdata i instanceMatrix og flytter nedbøren i vertex-shaderen. Vindstød, varierende fnug, ujævnt snedække og tydeligere linjer. g3StepWeather opdaterer tid og kameracentrum. Ingen ændring af kampfysik. node --check og tools/check_career.py bestået. Chromium med 22 spillere i regn og sne samt video med alle tre vejrtyper. Isolerede JavaScript-tider i docs/vejr/. Samlet FPS, RAM og GPU-tid ikke målt. Sidste planlagte grafikbatch, afvent brugerens vurdering.

### 2026-12-15 · Codex · Hjemme- og udeafsnit reagerer på mål
- js/hl3d.js, js/hl.js og docs/jubel/. g3StepCrowd bruger M.home og H.opp samt replay.arrive i begge typer genudsendelser. Tre ekstra byte pr. tilskuer til variation og afsnit. node --check og tools/check_career.py bestået. Testet i Chromium ved 1400×900 og 844×390 og med alle fire kombinationer af hjemmehold og målscorer. Samme antal tegnekald og trekanter i tribunetesten. FPS og samlet RAM ikke målt. Afvent vurdering før vejreffekterne.

### 2026-12-15 · Codex · Bænke, tekniske områder og hjørneflag
- js/hl3d.js og docs/sidelinje/. g3Dugout tegner hver bænk med ét InstancedMesh. Begge er flyttet til den frie sidelinje. g3View skjuler dem fra lave vinkler bag bænkene. g3TechnicalAreas og g3CornerFlags tegner opmærkning og foldede flag. node --check og tools/check_career.py bestået. Kameravinkler og holdfarver testet ved 1400×900 og 844×390 i Chromium. Tre ekstra tegnekald i billedet ved bænkene. FPS og RAM ikke målt. Afvent vurdering.

### 2026-12-15 · Codex · Mål og net i 3D
- js/hl3d.js og docs/maal/. g3Net samler fire paneler pr. mål. g3StepNet animerer bagnettet lokalt efter boldens dybde ved scoring og i genudsendelser. Målbedømmelse og boldfysik uændret. Testet med node --check, tools/check_career.py, træf i begge sider, faste kanter og nulstilling. I den viste stadionvinkel uden spillere faldt tegnekald fra 48 til 43 og trekanter steg fra 58.872 til 59.992. FPS og RAM ikke målt. Afvent vurdering.

### 2026-12-15 · Codex · Trøjenumre i 3D-kampe
- js/match.js og js/hl3d.js. M.shirts knytter numre til spiller-id ved kampstart, pr. hold 1 til målmanden, 2–11 til markspillere og fra 12 til bænken. Ingen faste sæsonnumre. g3PrintedShirt bruger én fælles tekstur og frigiver nummermaterialerne ved næste kamp. Se docs/troejenumre/. node --check og tools/check_career.py bestået. Chromium med udskiftning på begge hold ved 1400×900 og 844×390 gav fortsat 545 tegnekald. FPS og RAM ikke målt. Afvent vurdering.

### 2026-12-15 · Codex · Løb og driblinger i 3D
- js/hl3d.js og docs/loeb/. g3Animate blander løb og sprint efter tilbagelagt afstand med fælles skridtfase. Mindre hældning. g3Carry tilføjer kun visuel boldbevægelse i åbent spil. Genudsendelser bruger registreret boldposition. Ingen ændring i hl.js. Testet ved 30/60/120 simulerede billeder/s, pause, spark og banegrænse. node --check og tools/check_career.py bestået. Chromium med 22 spillere på desktop og mobil gav fortsat 545 tegnekald. Afvent vurdering.

### 2026-12-15 · Codex · Blødere ansigter i 3D
- js/hl3d.js og docs/ansigter/. g3FaceInk bruger én fælles 128×128-tekstur med ansigtstræk på huden i hvilepositur. Eyes skjules, kinderne rundes, og ansigtskonturen dæmpes. Samme smil på alle modeller. 2D uændret. node --check og tools/check_career.py bestået. Chromium med 22 spillere ved 1400×900 og 844×390 gav 545 tegnekald mod tidligere 611. FPS og RAM ikke målt. Afvent vurdering.

### 2026-12-15 · Codex · Fem frisurer på den animerede 3D-model
- js/hl3d.js og js/home3d.js. g3HairGeometry deler varianter af håret i samme rækkefølge som HAIRS i face.js. Kampen bruger faceOf, træningsanlægget bruger figurindeks. Simpel reservemodel har kun hårfarve. Ansigtsformer og skæg er fortsat kun varieret på portrætterne. Se docs/frisurer/. node --check og tools/check_career.py bestået. Chromium med 22 spillere på mobil og desktop gav uændrede tegnekald og trekanter. FPS og RAM ikke målt. Afvent vurdering.

### 2026-12-15 · Codex · Kraftigere ben og bredere hofter
- js/hl3d.js og docs/kropstyper/. Reviderede lår, lægge og hofter samt overkroppen på de to største varianter. Ny fordeling 15/60/25 efter spiller-id, så nogle eksisterende spillere skifter udseende ved opdateringen. Kontrolleret med node --check og Chromium i tre positurer samt 10.000 id’er. Billederne viser kun de tre aktuelle modeller.

### 2026-12-15 · Codex · Tre faste kropstyper i 3D
- js/hl3d.js og js/home3d.js. g3BuildType bruger spiller-id i kamp og figurindeks på træningsanlægget. Ca. 25 % slanke, 55 % atletiske og 20 % kraftige. g3BuildGeometry tilpasser den eksisterende models T-positur én gang pr. variant og deler positionerne mellem spillere. Ingen ændring af gemte spil eller evner. Sammenlign stående, sprint og spark i docs/kropstyper/. node --check og tools/check_career.py bestået. Chromium med 22 spillere ved 1400×900 og 844×390 gav samme antal tegnekald og trekanter som før. FPS og RAM ikke målt. Afvent vurdering før næste grafikændring.

### 2026-12-15 · Codex · Tyndere spillerkontur i 3D
- js/hl3d.js, g3OutlineMat. Standardbredden er reduceret fra 0,016 til 0,012. Lys og skygger fra grafik 3 er beholdt. node --check og visuel kontrol i Chromium ved 1400×900 og 844×390. Se docs/kontur/.

### 2026-12-15 · Codex · Grafik 3 – lys og skygger
- js/hl3d.js og docs/lys/. Lavere sol, højere stadionlys, mere lys i skyggesiden og blød overgang ved fødder og bold. Samme lyskilder og skyggeopløsning. Sammenlignet i Chromium med 22 spillere ved 1400×900 og 844×390. Uændrede tegnekald og trekanter i testscenen. FPS og RAM ikke målt. node --check og tools/check_career.py bestået. Afvent brugerens vurdering.

### 2026-12-15 · Codex · Kamera med én finger
- js/hl.js, hl3d.js, ui.js og rules.js. Ved åbent spil i 3D drejer et stryg fra tom plads uden for 16-metercirklen kameraet efter 8 CSS-pixel. Medspillere har forrang. Chromium med touch ved 844×390 testet for rotation, løberute og sigte. Dødbolde beholder styringen.

### 2026-12-15 · Codex · Grafik 2 – græsset i 3D
- js/hl3d.js og docs/bane/. Klippestriber følger feltets linjer, mere lokalt slid og færre gentagne penselstrøg ved teksturgenerering. Uændrede teksturstørrelser, lys og indstillinger. Chromium ved 1400×900 og 844×390 viste samme antal tegnekald og trekanter før og efter. Median for at generere begge græsteksturer faldt fra 158,4 til 142,7 ms i lokal test. FPS og RAM er ikke målt. node --check og tools/check_career.py bestået. Afvent brugerens vurdering før næste grafikændring.

### 2026-12-15 · Codex · Grafik 1 – publikum i 3D
- js/hl3d.js og docs/tribune/. g3FanAtlas tegner otte typer i to positurer på én tekstur (512×320). Det grønne område får trøjefarve i shaderen. Ét fælles mesh med fire trekanter pr. tilskuer afløser to med i alt 30. Runde hoveder, hår, arme, ben, halstørklæder og gruppevis jubel. Figurerne har begrænset dybde set fra siden. Ingen nye grafikvalg. Testet i Chromium ved 1400×900 og 844×390 inklusive check_career.py. Sammenligningsbillederne bruges kun i dokumentationen. Brugeren vurderer dette trin inden yderligere grafikarbejde.

### 2026-12-15 · Codex · Stabil startellever og relevante råd
- js/game.js, js/ui.js, js/people.js, js/assistant.js, js/rules.js og tools/check_career.py. bestXI fordeler spillerne samlet med den ungarske algoritme og fast id-rækkefølge. Gælder også modstanderen. Ingen tilfældig variation i kampplanen. Tjekket gentagne tryk, alle formationer, omvendt rækkefølge, skade og tilbagekomst i Chromium ved 1400×900 og 844×390. 4.000 quickMatch-kampe gav i snit 2,70 mål.

### 2026-12-15 · Codex · Driblemål og frisparksafleveringer
- js/hl.js, js/hl3d.js, js/rules.js og js/ui.js. Bolden ved fødderne tjekkes ved passage af mållinjen. Et tryk i målet inden for 16 meter giver en dribling gennem målet. 3D-frispark skelner mellem tryk på medspiller og træk til sigte. Playwright med mus og touch i 2D og 3D, én scoring og én afslutning ved frit mål.

### 2026-12-14 · Claude · Codex' ændringer udgivet som artefakt
- Hentet Codex' ti commits (fast-forward) og udgivet index.html og alle ændrede og nye scripts til Claude-artefaktet.
- Test:
  - `node --check` på alle scripts.
  - `tools/check_career.py` består i begge formater. Mål pr. kamp: dk 2,47, en 2,50, se 2,46, no 2,89.
  - Claudes egne Playwright-test af tryk og træk på taktikskærmen og i pausepanelet består.
- Bemærk: `check_career.py` finder Chromium med `which("chromium")`. Hvor den ikke ligger på PATH, kan man lægge et symlink til Playwrights Chromium på PATH.

### 2026-12-14 · Codex · Test og overdragelse til Claude
- AGENTS.md, README.md, tools/check_career.py. Node-syntaks og Playwright ved 1400×900 og 844×390 inklusive touch, 80 chancer pr. format, alle fire landes sæsonskifte, klubskifte, talenthold og videresalg. 4.000 quickMatch-kampe gav i sidste kørsel 2,73 mål pr. kamp på tværs af lande. Separat kontrol af én 3D- og 2D-situation pr. format og en gemt dansk karriere fra 7f11c1c, som nåede sæson 2 og blev genindlæst. Se overdragelsen ovenfor.

### 2026-12-14 · Codex · Sammenhæng i anbefalinger og aftaler
- js/{assistant,game,match,situations,ui}.js. Taktiske årsager i optakt og kamptekst, den relevante kant prioriteres, automatisk kortbrug også efter pokalkampe. Kontraktbeskeden opsummerer aftalerne. Bud på ønskelisten genkontrolleres efter klubskifte.

### 2026-12-14 · Codex · Talenthold, assistentens stil og budget
- js/{game,people,recruitment,ui}.js. Op til tre separate talenter i club.prospects træner til og med 19 år. Kontrakt fra første uge. Internationale talenter får nu udenlandske navne. Assistentens præference påvirker tætte valg. Kontoret viser skøn og betingede bonusser.

### 2026-12-14 · Codex · Afslutninger, hurtige frispark og spilleregler
- js/{hl,game,match,ui,rules}.js og index.html. Flyttet hjælpen til rules.js. Mål og udfordringer giver tilsammen højst ét kort pr. kamp, også mål i automatisk spil tæller. Ved baglinjen dækker keeperen nærmeste stolpe, og vinkelfejl skaleres. Fast direkte skud fra baglinjen gav 34/50 mål før og 8/78 efter i en syntetisk prøve. Test med rigtige spillere mangler.

### 2026-12-14 · Codex · Bænk i assistentens forslag
- js/assistant.js. Retter opslag til M.bench.u ved forslag og automatisk udskiftning. Testet efter tvungen lav kondition.

### 2026-12-14 · Codex · Udenlandske ligaer og Europacup
- index.html og js/{core,game,international,ui}.js. Sverige og Norge med to divisioner, egne navne og faste spilkurser. Europacuppen afvikles automatisk ved sæsonafslutningen. De andre landes øverste ligaer simuleres i kompakt form, ikke som separate spillertrupper. Klubber kan kun skiftes inden for landet. Se Liga.

### 2026-12-14 · Codex · Manager og klubskifte
- index.html og js/{career,match,game,ui,home}.js. Manager på forsiden, valg af klub ved opstart eller fyring. Fyring bevarer gemmepladsen. startCareer med switching bevarer liga og pokal. Historik fra første registrerede kamp (gamle sæsoner rekonstrueres ikke). Klubskift udskifter stab og nulstiller klubopgaver.

### 2026-12-14 · Codex · Ugeoverblik, delegation og analyse
- index.html og js/{assistant,game,home,match,people,report,ui}.js. Delegér på forsiden, alle valg er frivillige. Planer rangeres med usikkerhed, trætte spillere kan skiftes fra pausen. Seneste fem rapporter bruges fremover. Chromium uden konsolfejl i begge formater.

### 2026-12-14 · Codex · Rekruttering og ungdom
- index.html, js/{game,ui,recruitment}.js. Ønskeliste og to ugers spejderopgave under Transfers. Videresalg på spilleren, oprykningsgæld i S.bonuses, frikøb ved AI-bud og spilletid via promises. Kontor → Akademi styrer næste optag og ét træningsfokus. Internationale talenter bruger nuværende navnepulje. Testet i Chromium ved begge størrelser med stadionvisningen slået fra.

### 2026-12-14 · Codex · Taktik og situationer
- index.html, js/{game,ui,hl,match,situations}.js. attackScene vægter kampfordele og taktik og deler boldholder med optakten. Otte specialer afledes af id og position. Valgfrit forsvar i optakten er beslutninger, ikke fri styring. Afprøv især sværhedsgrad og returer (starter på andenbolden).

### 2026-12-14 · Claude · Repo og AGENTS.md
- Projektet er lagt i git (`main`). Tilføjet README.md, .gitignore og denne fil.

### 2026-12-14 · Claude · Pausepanelet: tryk viser spiller, træk skifter ud
- I "Hold og taktik" under kampen viser et tryk på en spiller spillerkortet med kondition og karakter i kampen, uden klubknapper. Udskiftning sker ved at trække en bænkspiller over på den, der skal ud, eller omvendt.
- Funktionerne er `mShowPlayer` og `mDragSub` i ui.js. Træk-koden er fælles med taktikskærmen via `TD_SEL`.
- Bemærk: Kondition-linjen på spillerkortet viser konditionen fra før kampen. Den aktuelle står i linjen "I kampen".

### 2026-12-14 · Claude · Taktikskærmen: tryk viser spiller, træk bytter
- Et tryk på en spiller på banen, bænken eller i reserverne åbner `showPlayer`. Man bytter kun ved at trække.
- På touch kræver reserverækker et hold på 260 ms, før man kan trække, så listen stadig kan rulles. Siden ruller med, når man trækker mod en kant (`tdAuto`).
- Reservelisten sorteres ikke længere efter den valgte position, fordi man ikke længere kan vælge en position ved tryk.

### 2026-12-14 · Claude · Taktiske fordele
- Ny fil: js/matchups.js. Der er fem fordele:
  - Fart i ryggen på forsvaret: +6 % angreb.
  - Pres på en svag opbygning: −6 % midtbane for modstanderen, halvt efter 60 min.
  - Overtal på midten: +6 % midtbane, eller +3 % mod direkte spil.
  - Overtal på en kant: +5 % angreb.
  - Styrke i luften: +5 % angreb.
- Fordelene vises åbent før kampen, på taktikskærmen, i panelet under kampen og i kampanalysen (minutter i kraft).
- De faste bonusser for pres, afleveringer og bredde er fjernet fra `ratings()`. Kun mentalitet er en fast afvejning.
- Modstanderen tilpasser én indstilling ved kampstart og i pausen. Det står i kampens feed.
- Kampplanerne Pres, Kanter og Kontra er nu genveje, der sætter taktikken. Assistentens anbefaling regner fordelene med.
- Kalibrering: tærsklerne er justeret efter fordelingen af spillerværdier.
  - Fart kræver en forskel på mindst 2.
  - Pres kræver en opbygning med aflevering ≤ 8,5.
  - Luften sammenligner den stærkeste angriber med den svageste midtstopper.
  - Cirka 30 % af kampene har ingen fordel. Mål pr. kamp gik fra 2,23 til 2,34.
- Berørte filer: matchups.js, game.js, people.js, match.js, ui.js, report.js og index.html (CSS).

### 2026-12 · Claude · Tidligere arbejde (kort)
- Layout til telefon på langs: navigationsskinne til venstre, besked om at dreje telefonen, og fuld skærm ved første tryk. 3D-kampen kører i fuld skærm.
- Synkronisering af gemte karrierer mellem enheder via artefaktets database (cloud.js). Det virker kun som Claude-artefakt.
- Layoutrunde på computer og mobil:
  - Kompakte lister og tabeller.
  - Canvas-tekst skaleres med `UIS`.
  - "Vis flere" på transferlisten.
  - Taktikbanen er gjort lav nok til at passe til skærmen.
- Rolleforkortelser og fulde rollenavne gjort ens (`ROLE_LONG`). Forklaring af forkortelserne på siden "Sådan spiller du".
- Hele spillet oversat til dansk.
