# Touchline

Et fodboldmanagerspil i browseren, på dansk. Du styrer en klub i ét af 11 lande: trup, taktik, transfers, stab og økonomi, og du spiller nøglesituationerne i kampene selv i 3D.

Spillet er ren JavaScript uden byggetrin. Åbn `index.html` i en browser, eller server mappen med en simpel webserver:

```bash
python3 -m http.server 8000
```

## Filer

| Fil | Indhold |
|---|---|
| `index.html` | Layout, al CSS og indlæsning af scripts |
| `js/core.js` | Konstanter, navne, roller, hjælpefunktioner |
| `js/game.js` | Sæson, ligaer, ratings, hurtige kampe, økonomi |
| `js/people.js` | Klubstil, kampplaner, pressemøder, spillerønsker |
| `js/matchups.js` | Taktiske fordele mellem to opstillinger |
| `js/match.js` | Den levende kamp, minut for minut |
| `js/hl.js`, `js/hl3d.js`, `js/player.js` | Nøglesituationerne i 3D og spillermodellen |
| `js/practice.js`, `js/play.js` | Træningsbanen og prototypen Dit træk |
| `js/ui.js` | Skærmene og handlingerne |
| `js/report.js` | Kampanalysen |
| `js/home.js`, `js/home3d.js` | Klubbens forside og stadion i 3D |
| `js/cloud.js` | Synkronisering af gemte karrierer, når spillet kører som Claude-artefakt |
| `js/face.js`, `js/sfx.js` | Ansigter og lyd |
| `tools/build_player.py` | Blender-script, der bygger 3D-spilleren |
| `js/situations.js` | Taktiske situationer, forsvarsvalg og specialer |
| `js/assistant.js` | Delegation og råd før og under kampen |
| `js/career.js` | Managerprofil, klubskifte og spillerhistorik |
| `js/recruitment.js` | Spejderopgaver, ungdom, budget og kontraktvilkår |
| `js/international.js` | Ni ekstra ligaer, nationaliteter, udenlandske tabeller og internationale turneringer |
| `js/rules.js` | Sådan spiller du |
| `tools/check_career.py` | Valgfri browsertest med Playwright og Chromium |

## Tredjepart

- three.js (`js/three.min.js`), MIT-licens.
- Skrifttypen Barlow (`fonts/`), SIL Open Font License.
- Animationer fra Quaternius' Universal Animation Library, CC0.
