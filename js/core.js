'use strict';
/* ---------- utilities ---------- */
/* Storage: every save and setting goes through here. In the browser it uses localStorage;
   a desktop build replaces Store.backend (for example with files on disk) and nothing else changes. */
const Store = {
  backend: {
    get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del: k => { try { localStorage.removeItem(k); } catch (e) { /* storage unavailable */ } }
  },
  get(k) { return this.backend.get(k); },
  set(k, v) { return this.backend.set(k, v); },
  del(k) { this.backend.del(k); },
  getJSON(k) { try { const s = this.get(k); return s ? JSON.parse(s) : null; } catch (e) { return null; } },
  setJSON(k, v) { return this.set(k, JSON.stringify(v)); }
};
const rnd = Math.random;
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const rf = (a, b) => a + rnd() * (b - a);
const pick = a => a[Math.floor(rnd() * a.length)];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function wpick(items, wf) {
  let t = 0; const ws = items.map(i => { const w = Math.max(0, wf(i)); t += w; return w; });
  let r = rnd() * t;
  for (let i = 0; i < items.length; i++) { r -= ws[i]; if (r <= 0) return items[i]; }
  return items[items.length - 1];
}
function poisson(l) { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= rnd(); } while (p > L); return k - 1; }
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const currencyLabel = (n=NAT()) => ({gbp:'£',usd:'$',eur:'€'}[n.cur] || 'kr.');
function money(v, n=NAT()) {
  const a = Math.abs(v) * n.rate, s = v < 0 ? '−' : '';
  if (currencyLabel(n) === 'kr.') {
    if (a >= 1e6) return s + (a / 1e6).toFixed(a >= 1e7 ? 1 : 2).replace('.', ',') + ' mio. kr.';
    if (a >= 1e3) return s + (Math.round(a / (a >= 1e5 ? 1000 : 50)) * (a >= 1e5 ? 1000 : 50)).toLocaleString('da-DK') + ' kr.';
    return s + Math.round(a) + ' kr.';
  }
  if (a >= 1e6) return s + currencyLabel(n) + (a / 1e6).toFixed(a >= 1e7 ? 1 : 2).replace('.', ',') + ' mio.';
  if (a >= 1e3) return s + currencyLabel(n) + (Math.round(a / 1e3) * 1e3).toLocaleString('da-DK');
  return s + currencyLabel(n) + Math.round(a);
}
/* convert between internal units and the displayed currency (for inputs) */
const toCur = v => Math.round(v * NAT().rate);
const fromCur = v => v / NAT().rate;
/* Danish decimals: 1,4 not 1.4 */
const dec = (v, n = 1) => Number(v).toFixed(n).replace('.', ',');
const avg = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
const odds = p => (p >= 0.72 ? 'Sandsynligt' : p >= 0.52 ? 'Lige chancer' : p >= 0.32 ? 'Risikabelt' : 'Usandsynligt');

/* ---------- name pools (all clubs and people are invented) ---------- */
const NATIONS = {
  dk: {
    split: true, // Superliga / 1st Division: 22 rounds, then top six and bottom six play each other twice more
    name: 'Danmark', cupName: 'Landspokalen', cur: 'dkk', rate: 7.5, mgr: 'Anders Kirkegaard',
    first: ['Mads','Mikkel','Frederik','Rasmus','Jonas','Emil','Mathias','Magnus','Oliver','Lucas','William','Noah','Victor','Christian','Andreas','Kasper','Jesper','Anders','Nikolaj','Simon','Thomas','Martin','Søren','Morten','Jakob','Tobias','Sebastian','Alexander','Oscar','Malthe','Gustav','Asger','Laurits','Villads','Carl','Johan','Kristian','Daniel','Patrick','Jeppe','Troels','Casper','Niels','Henrik','Lasse','Rune','Thor','Bjørn','Esben','Ulrik','Philip','Benjamin','Elias','Aksel','Jens','Erik','Anton','Valdemar','Sigurd','Marcus','Jonathan','Adam','Ali','Yusuf','Hamza','Kevin','Mikael','Christoffer','Nicolai','Theis','Bertram','August','Storm','Silas','Konrad','Ebbe','Halfdan','Kian','Albert','Arthur'],
    last: ['Jensen','Nielsen','Hansen','Pedersen','Andersen','Christensen','Larsen','Sørensen','Rasmussen','Jørgensen','Petersen','Madsen','Kristensen','Olsen','Thomsen','Christiansen','Poulsen','Johansen','Møller','Mortensen','Knudsen','Jakobsen','Mikkelsen','Frederiksen','Laursen','Henriksen','Lund','Schmidt','Holm','Kristiansen','Clausen','Simonsen','Svendsen','Andreasen','Iversen','Østergaard','Jeppesen','Vestergaard','Nissen','Lauridsen','Jepsen','Mogensen','Carlsen','Dam','Bertelsen','Lauritsen','Nygaard','Bach','Skov','Dahl','Krogh','Søndergaard','Bruun','Friis','Juhl','Brandt','Bang','Lindberg','Winther','Overgaard','Bundgaard','Kragh','Thygesen','Gregersen','Kirkegaard','Dalgaard','Hedegaard','Kofoed','Holst','Mølgaard','Toft','Riis','Steffensen','Ravn','Bjerre','Lykke','Hviid','Fogh','Nørgaard','Ebbesen','Brix','Kjeldsen','Ladefoged','Skytte','Agerskov','Hald','Engholm','Baadsgaard','Rosenkilde','Thorsen'],
    /* first twelve start in Division 1 */
    clubs: [
      // Real towns from the 2026/27 Superliga and 1st Division, in roughly their real pecking order. Club names are invented.
      ['AC København', 'KØB', '#1d4ed8', '#ffffff'], ['Herning BK', 'HER', '#111827', '#f5b700'],
      ['Brøndby FC', 'BRØ', '#f5b700', '#1e3a8a'], ['Aarhus BK', 'AAR', '#ffffff', '#0f172a'],
      ['Farum IF', 'FAR', '#c8102e', '#fde68a'], ['Odense FC', 'ODE', '#0284c7', '#ffffff'],
      ['Randers BK', 'RAN', '#1e40af', '#f8fafc'], ['Silkeborg FC', 'SIL', '#be123c', '#ffffff'],
      ['Viborg IF', 'VIB', '#15803d', '#ffffff'], ['Haderslev IF', 'HAD', '#0f172a', '#38bdf8'],
      ['Lyngby IF', 'LYN', '#2563eb', '#fde047'], ['Horsens BK', 'HOR', '#f59e0b', '#111827'],
      ['Vejle FC', 'VEJ', '#b91c1c', '#111827'], ['Aalborg IF', 'AAL', '#dc2626', '#f8fafc'],
      ['Fredericia IF', 'FRE', '#7c2d12', '#fdba74'], ['Hvidovre BK', 'HVI', '#e11d48', '#1e3a8a'],
      ['Esbjerg BK', 'ESB', '#0e7490', '#ffffff'], ['Gladsaxe BK', 'GLA', '#047857', '#ffffff'],
      ['Aarhus Nord IF', 'ANO', '#4338ca', '#fef08a'], ['Kolding AC', 'KOL', '#6d28d9', '#f5f5f5'],
      ['Hobro BK', 'HOB', '#a16207', '#111111'], ['Hillerød FC', 'HIL', '#ea580c', '#0f172a'],
      ['Køge FC', 'KØG', '#16a34a', '#052e16'], ['Hjørring IF', 'HJØ', '#ca8a04', '#1e293b']
    ],
    /* real people we never want to generate by accident */
    block: ['Christian Eriksen','Simon Kjær','Andreas Christensen','Thomas Delaney','Martin Braithwaite','Kasper Schmeichel','Peter Schmeichel','Michael Laudrup','Brian Laudrup','Morten Olsen','Kasper Hjulmand','Thomas Sørensen','Martin Jørgensen','Mathias Jensen','Christian Nørgaard','Rasmus Kristensen','Oliver Christensen','Lucas Andersen','Mikkel Hansen','Jonas Older','Andreas Skov','Daniel Agger','Jesper Grønkjær','Mads Hermansen','Victor Kristiansen','Jonas Wind','Rasmus Højlund','Mikkel Damsgaard','Morten Hjulmand','Joachim Andersen','Patrick Dorgu','Thomas Kahlenberg','Jesper Olsen','Kasper Dolberg','Anders Dreyer','Mathias Kvistgaarden','William Kvist','Magnus Kofoed']
  },
  en: {
    name: 'England', cupName: 'County Cup', cur: 'gbp', rate: 1, mgr: 'Alex Morrow',
    first: ['Alex','Ben','Carlos','Dmitri','Eli','Felix','Gabriel','Hugo','Ivan','Jonas','Kofi','Luca','Marco','Nils','Oscar','Pablo','Quinn','Rafael','Sami','Tomas','Ugo','Viktor','Wes','Yusuf','Zane','Aaron','Bram','Callum','Dario','Emil','Finn','Goran','Harvey','Isak','Jamal','Kai','Leon','Mats','Noah','Olu','Piet','Reece','Stefan','Theo','Umar','Vince','Will','Yann','Zeki','Adam','Bilal','Conor','Diego','Elias','Femi','Gus','Henrik','Idris','Joel','Karim','Lars','Mikel','Nico','Owen','Pavel','Rory','Sven','Toby','Valentin','Wilf','Ayo','Bjorn','Cian','Dane','Ezra','Fabio','Gil','Hamza','Ilan','Jude','Kian','Lewis','Moussa','Niall','Otis','Ruben','Seb','Tariq','Ulf','Mateo','Andre','Ciaran','Josip','Kwame','Lorenzo','Mads','Arno','Bastian'],
    last: ['Abbott','Achterberg','Adeyemi','Albescu','Almqvist','Barros','Bekele','Blackwood','Brandt','Caldwell','Carvalho','Castell','Dahlberg','Danso','Delacroix','Drummond','Eckhart','Ekwueme','Fairley','Falk','Ferreira','Fontaine','Gallagher','Garrow','Gerlach','Grieve','Halloran','Hartmann','Holm','Ibarra','Iversen','Jansen','Jovic','Kaczmarek','Kamara','Kessler','Kowal','Lambert','Larkin','Lindqvist','Lombardo','Lunde','Madsen','Mbeki','Merrow','Moreau','Navarro','Nkemelu','Novak','Nyberg','Okafor','Olsen','Oyelaran','Pellow','Petrov','Quint','Radcliffe','Reinholt','Rinaldi','Rook','Sabo','Salgado','Sandoval','Schuster','Sorensen','Strand','Szabo','Tanner','Thorne','Toivonen','Trask','Ulvang','Valdez','Varga','Vos','Wakeman','Welland','Westergaard','Whitlock','Yarrow','Brennock','Corrigan','Dunmore','Elstad','Fenwright','Gorski','Hask','Ilves','Jessop','Kirwan','Lachance','Mendrell','Norquist','Ostrander','Pryce','Quayle','Ruskin','Sallow','Tolland','Uddin','Verhaar','Wynter'],
    clubs: [
  // Real towns from the 2026/27 Premier League and Championship, in roughly their real pecking order. Club names are invented.
  ['Manchester Athletic', 'MAN', '#38bdf8', '#ffffff'], ['Liverpool Rovers', 'LIV', '#c8102e', '#ffffff'],
  ['Islington Town', 'ISL', '#dc2626', '#f8fafc'], ['Chelsea Town', 'CHE', '#1d4ed8', '#ffffff'],
  ['Newcastle Rovers', 'NEW', '#111827', '#f5f5f5'], ['Birmingham Athletic', 'BIR', '#7f1d1d', '#7dd3fc'],
  ['Tottenham Athletic', 'TOT', '#f8fafc', '#1e3a8a'], ['Nottingham Rovers', 'NOT', '#b91c1c', '#ffffff'],
  ['Brighton Athletic', 'BRI', '#0284c7', '#ffffff'], ['Bournemouth Town', 'BOU', '#be123c', '#111827'],
  ['Leeds Athletic', 'LEE', '#f8fafc', '#facc15'], ['Sunderland Athletic', 'SUN', '#dc2626', '#111827'],
  ['Croydon Rovers', 'CRO', '#1e40af', '#dc2626'], ['Fulham Rovers', 'FUL', '#ffffff', '#111827'],
  ['Brentford Town', 'BRE', '#e11d48', '#f8fafc'], ['Coventry Athletic', 'COV', '#7dd3fc', '#0f172a'],
  ['Ipswich Rovers', 'IPS', '#1d4ed8', '#f8fafc'], ['Hull Athletic', 'HUL', '#f59e0b', '#111827'],
  ['Wolverhampton Rovers', 'WOL', '#f59e0b', '#0f172a'], ['Stratford Rovers', 'STR', '#7f1d1d', '#93c5fd'],
  ['Burnley Athletic', 'BUR', '#881337', '#7dd3fc'], ['Leicester Rovers', 'LEI', '#1d4ed8', '#fde68a'],
  ['Middlesbrough Town', 'MID', '#dc2626', '#ffffff'], ['Sheffield Athletic', 'SHE', '#1e3a8a', '#f8fafc']
],
    block: []
  }
};
/* the 20 town clubs of the 10-a-division version, slot by slot (names unchanged, order changed) */
const V2_CLUBS = {
  dk: ['AC København','Herning BK','Brøndby FC','Aarhus BK','Farum IF','Odense FC','Randers BK','Silkeborg FC','Viborg IF','Haderslev IF','Aalborg IF','Vejle FC','Lyngby IF','Horsens BK','Fredericia IF','Hvidovre BK','Esbjerg BK','Kolding AC','Køge FC','Hobro BK'],
  en: ['Manchester Athletic','Liverpool Rovers','Islington Town','Chelsea Town','Newcastle Rovers','Birmingham Athletic','Tottenham Athletic','Nottingham Rovers','Brighton Athletic','Bournemouth Town','Leeds Athletic','Sunderland Athletic','Croydon Rovers','Fulham Rovers','Brentford Town','Coventry Athletic','Ipswich Rovers','Hull Athletic','Wolverhampton Rovers','Stratford Rovers']
};
/* club names before real towns were used: saves made then are renamed on load, slot by slot */
const OLD_CLUBS = { dk: ["FC Fjordby", "Skovlund IF", "Østerhavn BK", "Kragsø Boldklub", "Ravnsted FC", "AC Lyngholm", "Vesterbjerg IF", "Bøgelund BK", "Strandvig FC", "Mosevang IF", "Nørrevig IF", "Sølvbjerg BK", "Hvidkilde FC", "Ellehøj B 1921", "Tjørnelund IF", "Lindeskov FC", "Ørnevig BK", "Kildevang IF", "Rosenmark AC", "Fyrholm FC"], en: ["Haverlock City", "Marrowfield United", "Ironvale Athletic", "Copperbridge Rovers", "Strandmouth Albion", "Kelderby Town", "Gallowmere FC", "Saltmarsh County", "Thornwick Harriers", "Pellingham City", "Bramholt Rovers", "Quillon Wanderers", "Ostley Borough", "Fennick Albion", "Lowmere Rangers", "Cradleton Town", "Eskerby United", "Wexmoor Athletic", "Ravensholt FC", "Brindle Park"] };
const NAT = () => NATIONS[(typeof S !== 'undefined' && S && S.nation) || 'en'];
// A per-world cache keeps name generation cheap and stays out of career saves.
const usedNames = new WeakMap();
function personName(code = S.nation) {
  const n = origins[code] || NAT();
  if (!usedNames.has(S)) usedNames.set(S, new Set(Object.values(S.players).map(fullname)));
  const seen = usedNames.get(S);
  for (let i = 0; ; i++) {
    const f = pick(n.first), last = pick(n.last);
    const double = ['es','pt','mx','co','uy'].includes(code) && rnd() < .32;
    const second = double ? pick(n.last) : last;
    const l = (last === second ? last : last+' '+second).replaceAll('_',' ');
    const full = f+' '+l;
    if (n.block.includes(full) || (i < 25 && seen.has(full))) continue;
    seen.add(full);
    return [f,l];
  }
}

/* ---------- football model ---------- */
const POS = ['GK', 'DF', 'MF', 'FW'];
const ATTR = ['pac', 'sho', 'pas', 'dri', 'tac', 'phy', 'gk'];
const ATTR_N = { pac: 'Fart', sho: 'Afslutning', pas: 'Aflevering', dri: 'Dribling', tac: 'Tackling', phy: 'Fysik', gk: 'Målmandsspil' };
/* positions are stored as GK/DF/MF/FW; these are the Danish labels shown */
const POS_N = { GK: 'MV', DF: 'FS', MF: 'MB', FW: 'AN' };
const POS_LONG = { GK: 'Målmand', DF: 'Forsvarsspiller', MF: 'Midtbanespiller', FW: 'Angriber' };
const W = {
  GK: { gk: 0.75, phy: 0.1, pas: 0.1, pac: 0.05 },
  DF: { tac: 0.4, phy: 0.25, pac: 0.15, pas: 0.15, dri: 0.05 },
  MF: { pas: 0.35, dri: 0.2, tac: 0.15, sho: 0.1, phy: 0.1, pac: 0.1 },
  FW: { sho: 0.4, dri: 0.2, pac: 0.2, phy: 0.1, pas: 0.1 }
};
const KEY = { GK: ['gk'], DF: ['tac', 'phy', 'pac'], MF: ['pas', 'dri', 'tac'], FW: ['sho', 'dri', 'pac'] };
const TRAITS = {
  'Leader': 'Løfter holdets moral, når han spiller.',
  'Professional': 'Udvikler sig hurtigere og går senere tilbage.',
  'Big-game player': 'Skarpere i de afgørende situationer.',
  'Injury prone': 'Får oftere småskader.',
  'Hot-headed': 'Får lettere et gult kort.',
  'Ambitious': 'Vil have en større klub og en højere løn.',
  'Loyal': 'Forlænger gerne for mindre.',
  'Lazy': 'Udvikler sig langsomt i træningen.'
};
/* traits are stored by their English key; this is the name shown */
const TRAIT_N = { 'Leader': 'Leder', 'Professional': 'Professionel', 'Big-game player': 'Storkampsspiller', 'Injury prone': 'Skadesplaget', 'Hot-headed': 'Hidsigprop', 'Ambitious': 'Ambitiøs', 'Loyal': 'Loyal', 'Lazy': 'Doven' };
/* slot positions: x across (0-100), y from opponent goal (0) to own goal (100) */
const FORMATIONS = {
  '4-4-2': [['GK', 50, 93], ['DF', 14, 74], ['DF', 38, 78], ['DF', 62, 78], ['DF', 86, 74], ['MF', 14, 50], ['MF', 38, 54], ['MF', 62, 54], ['MF', 86, 50], ['FW', 38, 24], ['FW', 62, 24]],
  '4-3-3': [['GK', 50, 93], ['DF', 14, 74], ['DF', 38, 78], ['DF', 62, 78], ['DF', 86, 74], ['MF', 28, 54], ['MF', 50, 58], ['MF', 72, 54], ['FW', 16, 27], ['FW', 50, 21], ['FW', 84, 27]],
  '4-2-3-1': [['GK', 50, 93], ['DF', 14, 74], ['DF', 38, 78], ['DF', 62, 78], ['DF', 86, 74], ['MF', 36, 60], ['MF', 64, 60], ['MF', 16, 40], ['MF', 50, 42], ['MF', 84, 40], ['FW', 50, 19]],
  '4-5-1': [['GK', 50, 93], ['DF', 14, 74], ['DF', 38, 78], ['DF', 62, 78], ['DF', 86, 74], ['MF', 12, 48], ['MF', 31, 56], ['MF', 50, 52], ['MF', 69, 56], ['MF', 88, 48], ['FW', 50, 22]],
  '3-5-2': [['GK', 50, 93], ['DF', 26, 77], ['DF', 50, 79], ['DF', 74, 77], ['MF', 10, 50], ['MF', 30, 56], ['MF', 50, 50], ['MF', 70, 56], ['MF', 90, 50], ['FW', 38, 24], ['FW', 62, 24]],
  '5-3-2': [['GK', 50, 93], ['DF', 8, 66], ['DF', 29, 77], ['DF', 50, 79], ['DF', 71, 77], ['DF', 92, 66], ['MF', 28, 52], ['MF', 50, 56], ['MF', 72, 52], ['FW', 38, 24], ['FW', 62, 24]]
};

/* sides: every outfield player is at home on the left (L), in the centre (C) or on the right (R), or on two of them.
   A slot's side comes from where it sits across the pitch. */
const slotSide = x => x < 25 ? 'L' : x > 75 ? 'R' : 'C';
/* league form is stored as W/D/L; shown as V/U/T (vundet, uafgjort, tabt) */
const FORM_N = { W: 'V', D: 'U', L: 'T' };
const formTxt = a => a.map(r => FORM_N[r] || r).join(' ');
const ROLE_N = { GK: { C: 'MV' }, DF: { L: 'VB', C: 'MS', R: 'HB' }, MF: { L: 'VM', C: 'CM', R: 'HM' }, FW: { L: 'VK', C: 'AN', R: 'HK' } };
const SIDE_N = { L: 'venstre', C: 'central', R: 'højre' };
const sidesOf = p => p.pos === 'GK' ? 'C' : (p.side || 'C');
/* the short role label, e.g. RB, CM, LW/RW */
const roleOf = (p, pos = p.pos, side) => pos === 'GK' ? 'MV' : side ? ROLE_N[pos][side] : sidesOf(p).split('').map(c => ROLE_N[pos][c]).join('/');
/* the role written out, matching its short label: MS = midtstopper, VB = venstre back, VK = venstre kant ... */
const ROLE_LONG = { GK: { C: 'Målmand' }, DF: { L: 'Venstre back', C: 'Midtstopper', R: 'Højre back' }, MF: { L: 'Venstre midtbane', C: 'Central midtbane', R: 'Højre midtbane' }, FW: { L: 'Venstre kant', C: 'Angriber', R: 'Højre kant' } };
const roleLong = p => {
  if (p.pos === 'GK') return 'Målmand';
  const ts = sidesOf(p).split('').map(c => ROLE_LONG[p.pos][c].split(' ')), same = ts.length > 1 && ts.every(t => t.length === 2 && t[1] === ts[0][1]);
  const out = same ? ts.map(t => t[0].toLowerCase()).join(' eller ') + ' ' + ts[0][1] : ts.map(t => t.join(' ').toLowerCase()).join(' eller ');
  return out[0].toUpperCase() + out.slice(1);
};
/* playing on a side he isn't used to costs a little; a wide man in the middle or the other way round costs more */
function sideFit(p, side) {
  if (!side || p.pos === 'GK') return 1;
  const ss = sidesOf(p); if (ss.includes(side)) return 1;
  return side === 'C' || ss === 'C' ? 0.88 : 0.93;
}
/* the stronger foot: 'R', 'L' or 'B' (both). Fixed for each player; left-sided players are more often left-footed. */
const FOOT_N = { R: 'højre', L: 'venstre', B: 'begge' };
function footOf(p) {
  if (!p) return 'R';
  const u = faceRng(p.id * 13 + 5)(), s = sidesOf(p), l = s.includes('L') ? 0.45 : s === 'R' ? 0.08 : 0.2;
  return u < 0.07 ? 'B' : u < 0.07 + l ? 'L' : 'R';
}
const genSide = pos => genSideSeeded(pos, rnd());
function ensureSide(p) { if (!p.side) p.side = genSideSeeded(p.pos, faceRng(p.id * 7 + 3)()); return p; }
function genSideSeeded(pos, u) {
  if (pos === 'GK') return 'C';
  const t = { DF: [['C', 52], ['L', 20], ['R', 20], ['LR', 4], ['LC', 2], ['RC', 2]], MF: [['C', 42], ['L', 17], ['R', 17], ['LR', 10], ['LC', 7], ['RC', 7]], FW: [['C', 52], ['L', 14], ['R', 14], ['LR', 14], ['LC', 3], ['RC', 3]] }[pos];
  let a = u * t.reduce((s, x) => s + x[1], 0); for (const x of t) { a -= x[1]; if (a <= 0) return x[0]; } return 'C';
}
function ovrAs(p, pos, side) {
  const w = W[pos]; let s = 0;
  for (const k in w) s += p.a[k] * w[k];
  let v = s * 5 * sideFit(p, pos === 'GK' ? null : side);
  if (p.pos !== pos) {
    if (pos === 'GK' || p.pos === 'GK') v *= 0.35;
    else v *= Math.abs(POS.indexOf(pos) - POS.indexOf(p.pos)) > 1 ? 0.75 : 0.88;
  }
  return v;
}
const ovr = p => Math.round(ovrAs(p, p.pos));
const pname = p => p.fn[0] + '. ' + p.ln;
const fullname = p => p.fn + ' ' + p.ln;

function value(p) {
  const o = ovr(p);
  let v = 22000 * Math.pow(1.115, o - 40);
  const ag = p.age <= 21 ? 1.4 + Math.max(0, p.pot - o) / 22 : p.age <= 25 ? 1.2 : p.age <= 29 ? 1 : p.age <= 31 ? 0.7 : 0.4;
  v *= ag;
  if (p.inj > 4) v *= 0.8;
  return Math.max(5000, Math.round(v / 5000) * 5000);
}
function wageFor(p, repBoost = 0) {
  const o = ovr(p);
  let w = 180 + 9 * Math.pow(1.1, o - 30) * 10;
  if (p.trait === 'Ambitious') w *= 1.25;
  w *= 1 + repBoost;
  return Math.round(w / 25) * 25;
}

function genPlayer(pos, L, age, origin) {
  age = age ?? ri(17, 34);
  const base = L / 5, a = {};
  for (const k of ATTR) {
    let v;
    if (k === 'gk') v = pos === 'GK' ? base + rf(0, 2.5) : rf(1, 4);
    else if (pos === 'GK') v = (k === 'phy' || k === 'pas') ? base - rf(0, 3) : base - rf(3, 8);
    else if (KEY[pos].includes(k)) v = base + rf(-0.5, 3);
    else v = base - rf(0.5, 5);
    a[k] = clamp(Math.round(v), 1, 20);
  }
  if (age >= 31) a.pac = clamp(a.pac - ri(1, 3), 1, 20);
  if (age <= 20) a.phy = clamp(a.phy - ri(0, 2), 1, 20);
  const p = {
    id: S.uid++, fn: '', ln: '', age, pos, a, club: null,
    morale: ri(55, 80), fit: 100, inj: 0, ban: 0, yc: 0,
    trait: rnd() < 0.35 ? pick(Object.keys(TRAITS)) : null,
    form: [], apps: 0, gls: 0, ast: 0, rsum: 0, listed: false, contract: ri(1, 4), wage: 0
  };
  p.side = genSide(pos);
  // wide players lean on pace and crossing-type skills, central ones on strength and passing
  if (p.side.includes('L') || p.side.includes('R')) { if (pos !== 'GK') a.pac = clamp(a.pac + ri(0, 2), 1, 20); } else if (pos !== 'FW') a.phy = clamp(a.phy + ri(0, 1), 1, 20);
  p.nation = origin || (rnd() < .22 ? foreignOrigin() : S.nation);
  [p.fn, p.ln] = personName(p.nation);
  const o = ovr(p);
  const up = age <= 19 ? ri(6, 26) : age <= 22 ? ri(3, 16) : age <= 25 ? ri(0, 8) : ri(0, 2);
  p.pot = clamp(o + up, o, 94);
  p.wage = wageFor(p);
  return p;
}

const STAFF_ROLES = {
  assistant: ['Assistenttræner', 'Kamprapporter, peptalks og de nøglesituationer, du overlader til ham.'],
  attack: ['Offensivtræner', 'Afslutning, aflevering og dribling i træningen.'],
  defence: ['Defensivtræner', 'Tackling og målmandsspil i træningen.'],
  fitness: ['Fysisk træner', 'Fart, fysik og restitution mellem kampene.'],
  physio: ['Fysioterapeut', 'Færre skader og hurtigere comeback.'],
  scout: ['Chefspejder', 'Hvor hurtigt og præcist spillere bliver vurderet.'],
  youth: ['Ungdomstræner', 'Kvaliteten af årets ungdomsoptag.']
};
function genStaff(role, q) {
  const r = clamp(Math.round(q + rf(-3, 3)), 1, 20);
  const [fn, ln] = personName();
  return { id: S.uid++, fn, ln, age: ri(32, 64), role, r, wage: Math.round((150 + r * r * 6) / 25) * 25 };
}
