# Lokale testversioner

Kør `bash native/build.sh /sti/til/udgivelser` på Linux. Brug Python 3 med Pillow, Go 1.24.4, rsrc 0.10.2 på PATH, Java 21 og følgende miljøvariable med absolutte stier.

- BUILD_TOOLS peger på Android Build Tools 35.0.0.
- ANDROID_JAR peger på android.jar fra Android SDK 35.
- ECJ peger på Eclipse Java Compiler 3.38.0 som jar.
- KEYSTORE peger på en privat PKCS12-fil med én signeringsnøgle. Angiv kodeordet i TOUCHLINE_PASS. Hold begge uden for Git.

Genbrug nøglen ved opdateringer og hæv versionCode i AndroidManifest.xml. En ny nøgle kræver afinstallation, som sletter lokale karrierer. Eksportér først. Brug en separat udgivelsesnøgle til en eventuel offentlig version.

Begge programmer indeholder samme HTML med scripts og skrifttyper. Windows x64 bruger WebView2 og gemmer profil samt spilside i %LOCALAPPDATA%/Touchline. Windows-programmet starter i kantløs fuldskærm. F11 skifter mellem fuldskærm og vindue, og Alt+F4 lukker. Android 8+ bruger systemets WebView. Adressen touchline.invalid håndteres internt uden internetadgang. Android bruger systemets dokumentvælger til sikkerhedskopier. Claude-synkronisering er ikke tilgængelig. Bevar adresse, profilsti og pakkenavn ved opdateringer.

Inden offentlig udgivelse skal signering, tredjepartslicenser og installation på fysiske enheder gennemgås.

## Gemmefiler fra 0.4.5

Den aktive karriere er stadig i localStorage. Windows skriver derudover importérbare JSON-kopier i Windows-mappen Dokumenter/Touchline/Saves, også når Dokumenter er omdirigeret. Plads-1.json følger spillet. Plads-1-foer-opdatering.json er fra før det seneste skift af spilindhold. Sletning i spillet fjerner også de tilhørende automatiske filer.

IndexedDB gemmer tre tidligere tilstande pr. plads ved ugeskift eller erstatning samt en separat kopi ved første start med ændret spilindhold. bundle.py indsætter et fingeraftryk af den samlede HTML. Ved udvikling uden bundling skal BACKUP_BUILD i js/game.js opdateres ved versionsskift sammen med markøren i bundle.py. Manuel eksport anbefales fortsat inden afinstallation eller rydning af appdata.
