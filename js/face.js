'use strict';
/* ---------- faces ----------
   Every player and staff member gets a face built from a fixed kit of parts, picked from their id:
   10 face templates (head + eyes + brows + nose + mouth), 5 hairstyles, 5 hair colours, 6 skin tones,
   facial hair, and for staff glasses and greying. Nothing is stored: the same id always gives the same face. */
const SKINS = ['#f6d3b3', '#eabf98', '#d39b72', '#b07650', '#8a5535', '#5e3a22'];
const HAIRC = ['#1d1a18', '#3b2a1e', '#6b4a2e', '#c9a061', '#a4502a'];
const GREYS = ['#8f959b', '#b9bec3'];
const HEADS = [
  '<ellipse cx="32" cy="30" rx="15" ry="16.5"/>',
  '<ellipse cx="32" cy="30" rx="13.6" ry="17.2"/>',
  '<path d="M17 23Q17 12.5 32 12.5Q47 12.5 47 23V35Q47 46.5 32 47Q17 46.5 17 35Z"/>',
  '<path d="M18.5 24Q18.5 11.5 32 11.5Q45.5 11.5 45.5 24V36Q45 48.5 32 48.5Q19 48.5 18.5 36Z"/>',
  '<path d="M16 26Q16 12.5 32 12.5Q48 12.5 48 26Q48 38 40 44Q36 47 32 47Q28 47 24 44Q16 38 16 26Z"/>'
];
const EYES = [
  (k) => `<circle cx="26" cy="30" r="1.8" fill="${k}"/><circle cx="38" cy="30" r="1.8" fill="${k}"/>`,
  (k) => `<ellipse cx="26" cy="30" rx="2.7" ry="1.9" fill="#fff"/><ellipse cx="38" cy="30" rx="2.7" ry="1.9" fill="#fff"/><circle cx="26.3" cy="30" r="1.35" fill="${k}"/><circle cx="38.3" cy="30" r="1.35" fill="${k}"/>`,
  (k) => `<path d="M24 30.2h4.2M36 30.2h4.2" stroke="${k}" stroke-width="1.7" stroke-linecap="round"/>`,
  (k) => `<circle cx="26" cy="30" r="2.1" fill="${k}"/><circle cx="38" cy="30" r="2.1" fill="${k}"/><circle cx="26.7" cy="29.3" r=".65" fill="#fff"/><circle cx="38.7" cy="29.3" r=".65" fill="#fff"/>`
];
const BROWS = [
  (c) => `<path d="M23.2 25.8h5.6M35.2 25.8h5.6" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/>`,
  (c) => `<path d="M23 26.4Q26 24 29 25.8M35 25.8Q38 24 41 26.4" stroke="${c}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
  (c) => `<path d="M23 25.6h6M35 25.6h6" stroke="${c}" stroke-width="2.7" stroke-linecap="round"/>`,
  (c) => `<path d="M23 25Q26 25.6 29 26.8M35 26.8Q38 25.6 41 25" stroke="${c}" stroke-width="2" fill="none" stroke-linecap="round"/>`
];
const NOSES = [
  (d) => `<path d="M31.6 31.5Q29.6 35.6 32.3 36" stroke="${d}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`,
  (d) => `<path d="M32.6 30L30.4 35.4H33.4" stroke="${d}" stroke-width="1.3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  (d) => `<path d="M28.8 35.2Q32 38 35.2 35.2" stroke="${d}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`,
  (d) => `<ellipse cx="32" cy="35" rx="2" ry="1.3" fill="${d}"/>`
];
const MOUTHS = [
  () => `<path d="M28 39.6Q32 42.8 36 39.6" stroke="#5a2a22" stroke-width="1.5" fill="none" stroke-linecap="round"/>`,
  () => `<path d="M29 40.2H35" stroke="#5a2a22" stroke-width="1.5" stroke-linecap="round"/>`,
  () => `<path d="M28.6 40Q32 41.6 35.4 40" stroke="#5a2a22" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
  () => `<path d="M29 40.6Q33 41.2 36 38.8" stroke="#5a2a22" stroke-width="1.5" fill="none" stroke-linecap="round"/>`
];
/* the ten faces: [head, eyes, brows, nose, mouth] */
const FACES = [[0, 0, 3, 0, 1], [1, 1, 0, 1, 3], [2, 3, 2, 2, 2], [3, 0, 3, 1, 3], [4, 1, 0, 3, 2], [0, 2, 2, 1, 1], [1, 3, 3, 0, 0], [2, 1, 3, 3, 1], [3, 3, 0, 2, 2], [4, 2, 2, 0, 3]];
/* hair: [behind the head, over the head] */
const HAIRS = [
  // short crop
  ['', '<path d="M16.5 27Q15 9 32 8.5Q49 9 47.5 27Q46 18 40 16.5Q32 19 24 16.5Q18 18 16.5 27Z"/>'],
  // side part
  ['', '<path d="M16 29Q14 8 33 7.5Q50 8.5 48 28Q47 17.5 42 15Q34 18.5 27 17.5Q20 18 17.5 24Z"/><path d="M27 17.5Q31 11 42 15" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="1"/>'],
  // quiff, short at the sides
  ['', '<path d="M17 26Q15.5 11 25 8.5Q33 3.5 43 6.5Q49.5 10 47 26Q46 18 40.5 16Q33 18.5 25 16.5Q19 18 17 26Z"/><path d="M27 11Q34 7 42 9" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="1.2"/>'],
  // buzz cut
  ['', '<path d="M17 25Q16.5 10.5 32 10Q47.5 10.5 47 25Q45 15.5 32 14.8Q19 15.5 17 25Z" opacity=".85"/>'],
  // fade with a short textured top
  ['', '<path d="M17 25Q16.5 11.5 32 11Q47.5 11.5 47 25Q45 16 32 15.5Q19 16 17 25Z" opacity=".55"/>' + [[22, 13.2], [26, 10.8], [30, 9.8], [34, 9.8], [38, 10.8], [42, 13.2], [28, 13], [36, 13], [32, 12.2]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6"/>`).join('')],
  // bald, short at the sides (managers only: players pick from the first five)
  ['', '<path d="M16.4 31Q15.6 22.5 18.6 18.5Q18 25 19 31Z"/><path d="M47.6 31Q48.4 22.5 45.4 18.5Q46 25 45 31Z"/>'],
];
const BEARDS = [
  '',
  // stubble
  '<path d="M18.5 33Q19.5 47.5 32 48Q44.5 47.5 45.5 33Q42 42 32 42.3Q22 42 18.5 33Z" opacity=".28"/>',
  // short trimmed beard along the jaw
  '<path d="M18.5 32.5Q19.5 47.6 32 48.2Q44.5 47.6 45.5 32.5Q44.5 43.5 32 45.4Q19.5 43.5 18.5 32.5Z"/><path d="M28 38.9Q32 37.2 36 38.9" stroke-width="1.3" fill="none" stroke="currentColor" opacity=".9"/>',
  // moustache (managers only)
  '<path d="M26.8 39.2Q29 36.6 32 37.8Q35 36.6 37.2 39.2Q34.5 38.6 32 39.4Q29.5 38.6 26.8 39.2Z"/>'
];
function faceRng(id) {
  let a = (id * 2654435761) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/* the genome; also used for the 3D model's skin and hair */
function faceOf(id, age = 25, staff = false) {
  const r = faceRng(id), n = k => Math.floor(r() * k);
  const face = n(10), hair = n(5), hci = n(5), ski = n(6);
  const f = { face, hair, hc: HAIRC[ski >= 3 ? hci % 2 : hci], skin: SKINS[ski], beard: 0, glasses: false };
  const fr = r(), gr = r(), br = r(), gl = r();
  if (age >= 19) f.beard = fr < 0.6 ? 0 : fr < 0.88 ? 1 : 2;
  if (staff && age >= 45 && gr < (age - 40) / 30) f.hc = GREYS[age >= 56 ? 1 : 0];
  if (staff && gl < 0.35) f.glasses = true;
  return f;
}
function shade(hex, k) {
  const v = parseInt(hex.slice(1), 16), c = s => Math.round(((v >> s) & 255) * k);
  return `rgb(${c(16)},${c(8)},${c(0)})`;
}
const FACE_CACHE = new Map();
/* who: a player or a staff member; c1/c2: shirt colours (club kit, or grey for the unattached) */
function faceSVG(who, size = 32, c1 = '#8a94a6', c2 = '#ffffff') {
  const staff = !!who.role, key = `${who.look ? JSON.stringify(who.look) : who.id}|${who.age >= 45 ? who.age : 0}|${size}|${c1}|${c2}`;
  let s = FACE_CACHE.get(key); if (s) return s;
  const f = who.look || faceOf(who.id, who.age, staff), [h, e, b, no, m] = FACES[f.face];
  const sk = f.skin, dk = shade(sk, 0.8), hair = HAIRS[f.hair];
  const ink = '#241a16', brow = f.hc === GREYS[1] ? '#7b8086' : shade(f.hc, f.hc === HAIRC[3] ? 0.75 : 1);
  s = `<svg class="face" width="${size}" height="${size}" viewBox="6 6 52 52" aria-hidden="true">`
    + `<path d="M5 64Q7 50.5 22 48.5H42Q57 50.5 59 64Z" fill="${c1}"/><path d="M26.5 48.5L32 55.5L37.5 48.5" fill="none" stroke="${c2}" stroke-width="2.4"/>`
    + `<path d="M27 40H37V50Q32 53 27 50Z" fill="${dk}"/>`
    + (hair[0] ? `<g fill="${f.hc}">${hair[0]}</g>` : '')
    + `<ellipse cx="16.8" cy="31" rx="2.8" ry="4.2" fill="${dk}"/><ellipse cx="47.2" cy="31" rx="2.8" ry="4.2" fill="${dk}"/>`
    + `<g fill="${sk}">${HEADS[h]}</g>`
    + (f.beard ? `<g fill="${f.hc}" color="${f.hc}">${BEARDS[f.beard]}</g>` : '')
    + EYES[e](ink) + BROWS[b](brow) + NOSES[no](dk) + MOUTHS[m]()
    + `<g fill="${f.hc}">${hair[1]}</g>`
    + (f.glasses ? `<g fill="rgba(255,255,255,.18)" stroke="#1f2328" stroke-width="1.3"><rect x="21.5" y="27" width="9" height="6.4" rx="2.4"/><rect x="33.5" y="27" width="9" height="6.4" rx="2.4"/></g><path d="M30.5 29.6Q32 28.6 33.5 29.6" stroke="#1f2328" stroke-width="1.2" fill="none"/>` : '')
    + '</svg>';
  FACE_CACHE.set(key, s);
  return s;
}
/* a face in its owner's kit: club colours for players and staff at a club, grey for free agents */
function face(who, size = 32) {
  const cid = who.role ? S.u.club : who.club, c = cid != null ? clubById(cid) : null;
  const c1 = c ? (c.kit && c.kit.c1) || c.c1 : '#8a94a6', c2 = c ? (c.kit && c.kit.c2) || c.c2 : '#ffffff';
  return faceSVG(who, size, c1 === '#ffffff' || c1 === '#f8fafc' || c1 === '#f5f5f5' ? c2 : c1, c1 === '#ffffff' || c1 === '#f8fafc' || c1 === '#f5f5f5' ? '#ffffff' : c2);
}

/* ---------- the manager: a face you put together yourself ---------- */
const LOOK_HAIRC = HAIRC.concat(GREYS);
const LOOK_KITS = { suit: ['Mørkt jakkesæt', '#1d2a3c', '#ffffff'], grey: ['Gråt jakkesæt', '#5b6470', '#ffffff'], black: ['Sort trøje', '#17191c', '#3a3f45'], club: ['Klubtrøje', null, null] };
let START_LOOK = null;
function lookFor(name) {
  let h = 7; for (const ch of String(name || 'Manager')) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
  const f = faceOf(h % 100000, 44, true);
  return { face: f.face, hair: f.hair, hc: f.hc, skin: f.skin, beard: f.beard, glasses: f.glasses, kit: 'suit' };
}
/* the look being worn: the career's, or the one picked on the start screen */
function myLook() { return S && S.u ? (S.u.look ||= lookFor(S.u.name)) : (START_LOOK ||= lookFor('')); }
function mgrFace(size = 40, look = myLook()) {
  let [, c1, c2] = LOOK_KITS[look.kit] || LOOK_KITS.suit;
  if (!c1) { const c = S && S.u ? myClub() : (typeof pickClub !== 'undefined' && pickClub != null && S ? clubById(pickClub) : null); c1 = c ? (c.kit && c.kit.c1) || c.c1 : '#8a94a6'; c2 = c ? (c.kit && c.kit.c2) || c.c2 : '#fff'; if (/^#f[0-9a-f]{5}$/i.test(c1)) [c1, c2] = [c2, '#ffffff']; }
  return faceSVG({ id: 'mgr', age: 40, look }, size, c1, c2);
}
