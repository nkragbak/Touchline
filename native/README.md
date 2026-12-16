# Lokale testversioner

Kør `bash native/build.sh /sti/til/udgivelser` på Linux. Brug Python 3 med Pillow, Go 1.24.4, rsrc 0.10.2 på PATH, Java 21 og følgende miljøvariable med absolutte stier.

- BUILD_TOOLS peger på Android Build Tools 35.0.0.
- ANDROID_JAR peger på android.jar fra Android SDK 35.
- ECJ peger på Eclipse Java Compiler 3.38.0 som jar.
- KEYSTORE peger på en privat PKCS12-fil med én signeringsnøgle. Angiv kodeordet i TOUCHLINE_PASS. Hold begge uden for Git.

Genbrug nøglen ved opdateringer og hæv versionCode i AndroidManifest.xml. En ny nøgle kræver afinstallation, som sletter lokale karrierer. Eksportér først. Brug en separat udgivelsesnøgle til en eventuel offentlig version.

Begge programmer indeholder samme HTML med scripts og skrifttyper. Windows x64 bruger WebView2 og gemmer profil samt spilside i %LOCALAPPDATA%/Touchline. Windows-programmet starter i kantløs fuldskærm. F11 skifter mellem fuldskærm og vindue, og Alt+F4 lukker. Android 8+ bruger systemets WebView. Adressen touchline.invalid håndteres internt uden internetadgang. Android bruger systemets dokumentvælger til sikkerhedskopier. Claude-synkronisering er ikke tilgængelig. Bevar adresse, profilsti og pakkenavn ved opdateringer.

Inden offentlig udgivelse skal signering, tredjepartslicenser og installation på fysiske enheder gennemgås.
