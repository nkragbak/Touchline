'use strict';
/* ================= 3D match view =================
   A three.js scene for highlights, defensive moments and penalties against. The match logic in
   hl.js / match.js is unchanged: this file draws it and turns screen taps back into pitch spots.
   Mapping: pitch metres (x across 0-68, y out from the goal line, z up) -> three (X = x-34, Y = z, Z = y).
   The 2D canvas #mcv stays on top as a transparent overlay for aim lines, names and the HUD.
   If three.js or WebGL is missing, everything falls back to the 2D renderer in hl.js. */
/* the broadcast lens: a long lens from far away keeps players the same size across the screen, like a TV picture.
   TELE converts distances framed for the old wide lens (46 degrees) to the same framing through this one. */
const G3_FOV = 26, G3_WIDE = 46, TELE = Math.tan(G3_WIDE * Math.PI / 360) / Math.tan(G3_FOV * Math.PI / 360);
const G3 = { FOV: G3_FOV, us: 1, ghosts: {}, ok: false, tried: false, active: false, off: false, BR: 0.15, user: { yaw: 0, pitch: 0, zoom: 1 }, men: new Map(), mats: {}, sk: 0, touches: new Map(), last: 0 };
/* matches are always shown in 3D; the 2D drawing is only a fallback for a device that cannot run WebGL.
   G3.off is kept for tests that want the faster 2D path, and an old stored 2D choice is ignored */
Object.assign(G3.user, Store.getJSON('touchline-cam') || {}); G3.off = false; Store.del?.('touchline-3d');
function g3Save() { Store.setJSON('touchline-cam', G3.user); }

/* ---------- dispatchers used by hl.js / match.js ---------- */
function proj(x, y, z, cam) { return !cam && G3.active ? g3proj(x, y, z) : proj2(x, y, z, cam || (H ? H.cam : MO && MO.cam2)); }
function unGround(X, Y) { return G3.active ? g3un(X, Y, 'g') : unGround2(X, Y); }
function unGoal(X, Y) { return G3.active ? g3un(X, Y, 'goal') : unGoal2(X, Y); }
function hlRender() { if (g3Use()) return g3RenderHL(); g3Off(true); hlRender2D(); }
function g3Use() { return !G3.off && g3Init(); }
function g3ShotCam() { return !!(H && (H.kind === 'fk' || H.kind === 'pen') && H.wait && !H.over); }

/* ---------- set-up ---------- */
function g3Init() {
  if (G3.tried) return G3.ok;
  G3.tried = true;
  if (typeof THREE === 'undefined') return false;
  try {
    const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    r.domElement.id = 'mgl';
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    G3.r = r; G3.aniso = Math.min(8, r.capabilities.getMaxAnisotropy());
    G3.shadows = true; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = 7; r.toneMappingExposure = 1.0; // Khronos neutral: keeps kit colours true, softens the sunlit highlights
    G3.scene = new THREE.Scene();
    G3.cam = new THREE.PerspectiveCamera(G3.FOV, CW / CH, 0.05, 1500);
    G3.ray = new THREE.Raycaster(); G3.v = new THREE.Vector3(); G3.nd = new THREE.Vector2();
    g3Build();
    G3.ok = true;
    g3LoadModel();
    g3Attach();
  } catch (e) { console.warn('3D view unavailable, using 2D', e); G3.ok = false; }
  return G3.ok;
}
function g3Attach() {
  const w = cv && cv.parentElement; if (!w) return;
  if (G3.r && G3.r.domElement.parentElement !== w) w.insertBefore(G3.r.domElement, cv);
  if (!w.querySelector('.camctl')) {
    const d = document.createElement('div'); d.className = 'camctl';
    d.innerHTML = [['left', '↺', 'Drej kameraet til venstre (Q)'], ['right', '↻', 'Drej kameraet til højre (E)'], ['in', '+', 'Zoom ind'], ['out', '−', 'Zoom ud'], ['reset', '⌂', 'Nulstil kameraet (R)']]
      .map(([v, t, l]) => `<button class="rot" data-act="cam" data-v="${v}" title="${l}" aria-label="${l}">${t}</button>`).join('');
    w.appendChild(d);
  }
}
function g3Off(moment) {
  G3.active = false; if (G3.arrows) g3ArrowsReset();
  if (G3.r) G3.r.domElement.style.display = 'none';
  const w = cv && cv.parentElement; if (!w) return;
  w.classList.remove('g3'); w.classList.toggle('mo', !!moment);
}
function g3Hide() { g3Off(false); }
function g3On() {
  g3Attach();
  G3.active = true; G3.r.domElement.style.display = 'block';
  const w = cv.parentElement; w.classList.add('g3', 'mo');
  const W = cv.clientWidth, Hh = cv.clientHeight;
  G3.us = UIS;
  if (Math.abs(G3.cam.aspect - CW / CH) > 1e-3) { G3.cam.aspect = CW / CH; G3.cam.updateProjectionMatrix(); }
  if (W && (W !== G3.w || Hh !== G3.h)) { G3.w = W; G3.h = Hh; G3.r.setSize(W, Hh, false); }
}

/* ---------- textures ---------- */
const g3Rand = (() => { let s = 12345; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
function cvTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = G3.aniso; t.colorSpace = THREE.SRGBColorSpace;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function lum(hex) { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114) / 255; }
function texGrass() {
  // covers x -14..82 and y -12..117 (the whole pitch plus a surround)
  return cvTex(2048, 2048, (g, W, Hh) => {
    const SX = W / 96, SY = Hh / 129;
    g.setTransform(SX, 0, 0, SY, 14 * SX, 12 * SY);
    // Keep fine turf variation independent of the match RNG.
    let seed = 7463;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    g.fillStyle = '#306b42'; g.fillRect(-14, -12, 96, 129);
    g.save();
    g.beginPath(); g.rect(0, 0, 68, 105); g.clip();
    // The short bands line up with the six-yard box and penalty area.
    const cuts = [0, 5.5, 11, 16.5, 22.5, 28.5, 34.5, 40.5, 46.5, 52.5];
    for (let i = 0; i < cuts.length - 1; i++) {
      const w = cuts[i + 1] - cuts[i];
      for (const end of [0, 1]) {
        g.fillStyle = (i + end) % 2 ? '#529b52' : '#408944';
        g.fillRect(0, end ? 105 - cuts[i+1] : cuts[i], 68, w + 0.02);
      }
    }
    // A quieter second pass across the stripes and thin roller tracks.
    for (let x = 0; x < 68; x += 8.5) {
      g.fillStyle = 'rgba(207,232,137,.066)'; g.fillRect(x, 0, 4.25, 105);
      g.fillStyle = 'rgba(13,72,49,.05)'; g.fillRect(x+4.25, 0, 4.25, 105);
    }
    for (let y = .2; y < 105; y += .35 + random() * .65) {
      g.fillStyle = random() < .5 ? 'rgba(198,223,131,.035)' : 'rgba(9,65,41,.04)';
      g.fillRect(0, y, 68, .06 + random() * .16);
    }
    for (let i = 0; i < 260; i++) {
      const x = -14 + g3Rand() * 96, y = -12 + g3Rand() * 129, r = 2 + g3Rand() * 9, lush = g3Rand() < 0.5;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, lush ? 'rgba(12,75,47,.10)' : 'rgba(189,202,110,.085)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Overlapping scuffs rather than a single oval of bare earth.
    function wear(x, y, width, depth, count) {
      for (let i = 0; i < count; i++) {
        const px = x + (random() + random() - 1) * width;
        const py = y + (random() + random() - 1) * depth;
        const fine = i % 4;
        g.fillStyle = fine ? (i%2 ? 'rgba(187,151,87,.39)' : 'rgba(91,70,37,.22)') : 'rgba(201,176,90,.075)';
        g.beginPath();
        g.ellipse(px, py, fine ? .04 + random()*.1 : .24 + random()*.48,
          fine ? .04 : .17, random() * 1.4 - .7, 0, Math.PI*2);
        g.fill();
      }
    }
    for (const end of [0, 105]) {
      const dir = end ? -1 : 1;
      wear(34, end + dir*1.6, 5.6, 2.6, 1350);
      wear(34, end + dir*11, 1.4, 1.2, 130);
    }
    wear(34, 52.5, 8, 8, 1050);
    g.restore();
    for (let i = 0; i < 32000; i++) {
      g.fillStyle = random() < .5 ? 'rgba(246,255,194,.085)' : 'rgba(0,35,16,.095)';
      g.fillRect(-14 + random()*96, -12 + random()*129, .08 + random()*.13, .07);
    }
    g.strokeStyle = 'rgba(250,250,244,.96)'; g.lineWidth = 0.12;
    const L = (a, b, c, d) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); };
    g.strokeRect(0, 0, 68, 105); L(0, 52.5, 68, 52.5);
    g.beginPath(); g.arc(34, 52.5, 9.15, 0, 7); g.stroke();
    for (const [y, s] of [[0, 1], [105, -1]]) {
      g.strokeRect(13.84, Math.min(y, y + s * 16.5), 40.32, 16.5); g.strokeRect(24.84, Math.min(y, y + s * 5.5), 18.32, 5.5);
      g.beginPath(); s > 0 ? g.arc(34, 11, 9.15, 0.6448, 2.4968) : g.arc(34, 94, 9.15, -2.4968, -0.6448); g.stroke();
      g.fillStyle = '#fafaf4'; g.beginPath(); g.arc(34, y + s * 11, 0.16, 0, 7); g.fill();
      for (const x of [0, 68]) { g.beginPath(); g.arc(x, y, 1, 0, 7); g.stroke(); }
    }
    g.fillStyle = '#fafaf4'; g.beginPath(); g.arc(34, 52.5, 0.16, 0, 7); g.fill();
  });
}
/* close-up grass: a small tile of blades, repeated every 1.6 m and multiplied over the pitch. Its average is neutral,
   so from far away (where the mipmaps average it out) the pitch keeps its colour and only close up do blades show. */
function texGrassDetail() {
  const t = cvTex(256, 256, (g, W) => {
    g.fillStyle = 'rgb(160,160,160)'; g.fillRect(0, 0, W, W);
    for (let i = 0; i < 9000; i++) {
      const x = Math.random() * W, y = Math.random() * W, l = 2 + Math.random() * 5, v = 110 + Math.random() * 110 | 0, a = -Math.PI / 2 + (Math.random() - 0.5) * 0.9;
      g.strokeStyle = `rgb(${v},${v + 8},${v - 10})`; g.lineWidth = 0.8 + Math.random() * 0.8;
      // Only wrap blades within reach of an edge. Most need just one stroke.
      const dx = Math.cos(a)*l, dy = Math.sin(a)*l;
      const ox = x < 8 ? W : x > W-8 ? -W : 0, oy = y < 8 ? W : y > W-8 ? -W : 0;
      g.beginPath();
      g.moveTo(x,y); g.lineTo(x+dx,y+dy);
      if (ox) { g.moveTo(x+ox,y); g.lineTo(x+dx+ox,y+dy); }
      if (oy) { g.moveTo(x,y+oy); g.lineTo(x+dx,y+dy+oy); }
      if (ox && oy) { g.moveTo(x+ox,y+oy); g.lineTo(x+dx+ox,y+dy+oy); }
      g.stroke();
    }
  }, true);
  t.colorSpace = ''; return t; // NoColorSpace: the tile is data, not a colour
}
function grassMat() {
  G3.gu = G3.gu || { snow: { value: 0 }, wet: { value: 0 } };
  const m = new THREE.MeshPhongMaterial({ map: texGrass(), shininess: 5, specular: '#2a3320' }), det = texGrassDetail();
  m.onBeforeCompile = sh => {
    sh.uniforms.gDet = { value: det }; sh.uniforms.gSnow = G3.gu.snow; sh.uniforms.gWet = G3.gu.wet;
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float ln = smoothstep(0.17, 0.42, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b))); // the painted lines
      vec3 gd = texture2D(gDet, vMapUv * vec2(60.0, 80.6)).rgb;
      diffuseColor.rgb *= mix(vec3(1.0), gd * 1.6, 0.6);
      // weather: a dusting of snow that lies thickest between the blades; rain darkens the turf
      // the lines are swept and painted blue, as at a real snow match
      float patchiness = texture2D(gDet, vMapUv * vec2(5.0, 6.7)).g;
      float cover = clamp(0.39 + (gd.g - 0.63) * 0.85 + (patchiness - 0.63) * 1.15, 0.08, 0.72);
      float sn = gSnow * (1.0 - ln) * cover;
      float wet = gWet * (1.0 - ln) * clamp(0.17 + (patchiness - 0.63) * 0.38, 0.05, 0.32);
      diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - wet), vec3(0.84, 0.87, 0.9), sn);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.045, 0.18, 0.65), ln * gSnow);`).replace('void main() {', 'uniform sampler2D gDet;\nuniform float gSnow;\nuniform float gWet;\nvoid main() {');
  };
  return m;
}
function texNet() {
  const tex = cvTex(64, 64, g => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#fff';
    for (const p of [0, 32, 64]) {
      g.fillRect(p - 1, 0, 2, 64); g.fillRect(0, p - 1, 64, 2);
      for (const q of [0, 32, 64]) { g.beginPath(); g.arc(p, q, 2.4, 0, Math.PI * 2); g.fill(); }
    }
  }, true);
  tex.colorSpace = ''; // Linear coverage keeps distant threads visible between knots.
  return tex;
}
const SKIES = {
  sun: [['#3f7fc4', 0], ['#86b6e0', 0.36], ['#dbe9ef', 0.49], ['#c9d8cf', 0.52], ['#8fa88f', 1]],
  cloud: [['#7f8c98', 0], ['#a9b4bd', 0.36], ['#cfd6db', 0.49], ['#bcc6c2', 0.52], ['#7f9180', 1]],
  rain: [['#4e5964', 0], ['#76818b', 0.36], ['#a3acb3', 0.49], ['#959f9c', 0.52], ['#66766a', 1]],
  storm: [['#363f48', 0], ['#5a646d', 0.36], ['#89929a', 0.49], ['#7d8683', 0.52], ['#56645a', 1]],
  snow: [['#98a3ae', 0], ['#c3cad1', 0.36], ['#e4e8eb', 0.49], ['#dfe4e6', 0.52], ['#c5ccd0', 1]],
  night: [['#050b1c', 0], ['#0f1d3c', 0.3], ['#2c3f66', 0.47], ['#22304a', 0.52], ['#0d1420', 1]]
};
function texSky(k) {
  return cvTex(1024, 512, (g, W, Hh) => {
    const gr = g.createLinearGradient(0, 0, 0, Hh); for (const [c, at] of SKIES[k]) gr.addColorStop(at, c);
    g.fillStyle = gr; g.fillRect(0, 0, W, Hh);
    if (k === 'night') { for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + g3Rand() * 0.6})`; g.fillRect(g3Rand() * W, g3Rand() * 220, 1.4, 1.4); } return; }
    const n = k === 'sun' ? 46 : 140, a0 = k === 'sun' ? 0.35 : 0.22, tint = k === 'sun' ? '255,255,255' : k === 'snow' ? '236,240,244' : k === 'cloud' ? '214,220,226' : '150,160,170';
    for (let i = 0; i < n; i++) {
      const x = g3Rand() * W, y = (k === 'sun' ? 120 : 30) + g3Rand() * (k === 'sun' ? 125 : 215), s = 10 + g3Rand() * (k === 'sun' ? 26 : 44);
      for (let j = 0; j < 7; j++) { g.fillStyle = `rgba(${tint},${a0 + g3Rand() * 0.4})`; g.beginPath(); g.ellipse(x + (g3Rand() - 0.5) * s * 4, y + (g3Rand() - 0.5) * s * 0.6, s * (1 + g3Rand()), s * 0.45, 0, 0, 7); g.fill(); }
    }
  });
}
function texGlow() { return cvTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 1, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.18, 'rgba(255,250,230,.75)'); r.addColorStop(0.5, 'rgba(255,240,200,.18)'); r.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }); }
function texFlake() { return cvTex(32, 32, g => { const r = g.createRadialGradient(16, 16, 1, 16, 16, 15); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.5, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); }); }
/* light, sky, turf and the falling weather for this match */
const WX3 = {
  sun: { fog: ['#cfdde6', 150, 520], hemi: ['#d6e8ff', '#849574', 0.58], sun: ['#ffe1b9', 1.54], direction: [36, 30, 17], exp: 1.0 },
  cloud: { fog: ['#b9c3ca', 110, 460], hemi: ['#e3e9ee', '#4a5f48', 0.95], sun: ['#e9edf2', 0.55], exp: 1.05 },
  rain: { fog: ['#8d98a1', 60, 300], hemi: ['#c6d0d8', '#3a4b39', 0.78], sun: ['#dfe6ee', 0.38], exp: 0.97, wet: 0.7, glow: true },
  storm: { fog: ['#727d86', 40, 220], hemi: ['#b9c3cb', '#33433a', 0.72], sun: ['#dfe6ee', 0.28], exp: 0.95, wet: 1, glow: true },
  snow: { fog: ['#d3d9de', 60, 300], hemi: ['#f0f4f8', '#8f9a94', 0.95], sun: ['#eef2f6', 0.5], exp: 1.0, snow: 1, glow: true },
  night: { fog: ['#101a30', 150, 520], hemi: ['#b0c7ef', '#586779', 0.57], sun: ['#f5f8ff', 0.79], direction: [14, 40, 10], exp: 1.0, glow: true, lamps: true }
};
function g3Weather(k) {
  const w = WX3[k] || WX3.sun, S = G3.scene; G3.wx = k;
  G3.lightOffset = new THREE.Vector3(...(w.direction || [26, 32, 14]));
  S.fog.color.set(w.fog[0]); S.fog.near = w.fog[1]; S.fog.far = w.fog[2]; S.background.set(w.fog[0]);
  G3.hemi.color.set(w.hemi[0]); G3.hemi.groundColor.set(w.hemi[1]); G3.hemi.intensity = w.hemi[2] * Math.PI;
  G3.sun.color.set(w.sun[0]); G3.sun.intensity = w.sun[1] * Math.PI; G3.r.toneMappingExposure = w.exp;
  const sm = G3.sky.material; if (sm.map) sm.map.dispose(); sm.map = texSky(k); sm.needsUpdate = true;
  G3.gu.snow.value = w.snow || 0; G3.gu.wet.value = w.wet || 0;
  // wet turf catches the light
  G3.grassM.shininess = w.wet ? 26 + w.wet * 20 : 5; G3.grassM.specular.set(w.wet ? '#5d6a76' : '#2a3320');
  for (const g of G3.glows || []) g.visible = !!w.glow;
  G3.lampM.emissive.set(w.lamps ? '#ffffff' : w.glow ? '#efe9d2' : '#d9d4b8');
  G3.ball.material = g3BallMat(!!w.snow);
  // rain as falling streaks, snow as drifting flakes: one instanced quad each, kept in a box in front of the camera
  if (G3.fall) {
    const old = G3.fall;
    S.remove(old); old.dispose(); old.geometry.dispose(); old.material.dispose();
    G3.fall = null;
  }
  if (w.wet || w.snow) {
    const rain = !w.snow, storm = w.wet > 0.8;
    const n = rain ? (storm ? 6500 : 4200) : 4000;
    const mat = new THREE.MeshBasicMaterial({
      map: rain ? null : (G3.flakeT || (G3.flakeT = texFlake())),
      color: rain ? '#dceafd' : '#ffffff', transparent: true, depthWrite: false,
      opacity: rain ? (storm ? 0.55 : 0.43) : 0.94, side: THREE.DoubleSide
    });
    mat.forceSinglePass = true;
    const fall = G3.fall = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, n);
    // The last column holds four static random values instead of a per-frame transform.
    const data = fall.instanceMatrix.array;
    for (let i = 12; i < data.length; i += 16) {
      data[i] = g3Rand(); data[i + 1] = g3Rand(); data[i + 2] = g3Rand(); data[i + 3] = 0.75 + g3Rand() * 0.5;
    }
    const u = fall.userData = { t: 0, weather: { value: new THREE.Vector3() }, wind: storm ? 4.8 : rain ? 1.65 : 0.65 };
    mat.customProgramCacheKey = () => rain ? 'weather-rain' : 'weather-snow';
    mat.onBeforeCompile = sh => {
      sh.uniforms.weather = u.weather;
      sh.uniforms.wind = { value: u.wind };
      sh.vertexShader = 'uniform vec3 weather; uniform float wind; varying float visibility;\n' +
        sh.vertexShader.replace('#include <project_vertex>', `
          vec4 seed = instanceMatrix[3];
          float t = weather.x;
          float speed = seed.w * ${rain ? '17.0' : '1.45'};
          float gust = sin(t * .93 + seed.z * 1.7);
          vec2 offset = seed.xz * vec2(997.,991.);
          offset.x += wind * (t + .42 * gust);
          ${rain ? '' : `
            float drift = t * (1.1 + seed.x) + 32. * seed.y;
            offset += vec2(.45 * sin(drift), .32 * cos(drift * .8));
          `}
          vec2 ground = weather.yz + mod(offset - weather.yz + 30., 60.) - 30.;
          float base = max(0., cameraPosition.y - 22.);
          float height = base + mod(seed.y * 34. - t * speed - base, 34.);
          vec4 mvPosition = viewMatrix * vec4(ground.x, height, ground.y, 1.);
          float depth = -mvPosition.z;
          visibility = smoothstep(1.5, 5., depth) * (1. - smoothstep(36., 56., depth));
          ${rain ? `
            vec3 velocity = vec3(wind * (1. + .39 * cos(t * .93 + seed.z * 1.7)), -speed, 0.);
            vec2 streak = (mat3(viewMatrix) * velocity).xy * (.018 + .014 * seed.x);
            vec2 width = vec2(-streak.y, streak.x) / max(length(streak), .01);
            mvPosition.xy += position.y * streak + position.x * width * (.014 + seed.y * .017);
            visibility *= smoothstep(0., .24, height);
          ` : `
            mvPosition.xy += position.xy * (.085 + .17 * seed.x * seed.x);
            visibility *= (.58 + .42 * seed.z) * smoothstep(0., .12, height);
          `}
          gl_Position = projectionMatrix * mvPosition;`);
      sh.fragmentShader = 'varying float visibility;\n' + sh.fragmentShader.replace('#include <color_fragment>',
        '#include <color_fragment>\n diffuseColor.a *= visibility;');
    };
    fall.frustumCulled = false; fall.renderOrder = 3; S.add(fall);
  }
}
function g3StepWeather(dt) {
  const cam = G3.cam;
  if (G3.glows && G3.glows[0].visible) for (const g of G3.glows) g.quaternion.copy(cam.quaternion);
  if (!G3.fall) return;
  const u = G3.fall.userData, d = G3.v.set(0, 0, -1).applyQuaternion(cam.quaternion);
  u.t += dt;
  u.weather.value.set(u.t, cam.position.x + d.x * 26, cam.position.z + d.z * 26);
}
/* the ball's skin laid out for a sphere's u/v (see ballSkin in hl.js), plus a bump map that sinks the seams */
function texBall(snow) {
  const W = 768, Hh = 384, bump = document.createElement('canvas'); bump.width = W; bump.height = Hh;
  const bg = bump.getContext('2d'), bi = bg.createImageData(W, Hh);
  const t = cvTex(W, Hh, g => {
    const im = g.createImageData(W, Hh), D = im.data;
    for (let py = 0; py < Hh; py++) {
      const th = (py + 0.5) / Hh * Math.PI, st = Math.sin(th), ct = Math.cos(th);
      for (let px = 0; px < W; px++) {
        const ph = (px + 0.5) / W * Math.PI * 2, [r, gg, b, seam] = ballSkin(-Math.cos(ph) * st, ct, Math.sin(ph) * st, snow), o = (py * W + px) * 4, k = 1 - seam * 0.6;
        D[o] = r * k; D[o + 1] = gg * k; D[o + 2] = b * k; D[o + 3] = 255;
        const v = 255 - seam * 255; bi.data[o] = bi.data[o + 1] = bi.data[o + 2] = v; bi.data[o + 3] = 255;
      }
    }
    g.putImageData(im, 0, 0);
  });
  bg.putImageData(bi, 0, 0);
  const bt = new THREE.CanvasTexture(bump); bt.colorSpace = ''; bt.anisotropy = G3.aniso || 1;
  return { map: t, bump: bt };
}
function g3BallMat(snow) {
  const k = snow ? 'o' : 'w', C = G3.bm || (G3.bm = {});
  if (C[k]) return C[k];
  const t = texBall(snow);
  return (C[k] = new THREE.MeshPhongMaterial({ map: t.map, bumpMap: t.bump, bumpScale: 1.2, shininess: 55, specular: '#5a5a5a' }));
}
function texBlob() { return cvTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(12,18,26,.66)'); r.addColorStop(0.36, 'rgba(12,18,26,.38)'); r.addColorStop(0.72, 'rgba(12,18,26,.09)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }); }
function texSign(text, bg) {
  return cvTex(1024, 64, (g, W, Hh) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, Hh);
    g.fillStyle = lum(bg) > 0.65 ? '#14181c' : '#ffffff';
    g.font = '800 46px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text.toUpperCase(), W / 2, Hh / 2 + 2);
  });
}
const SPONSORS = {
  dk: [['FJORDBY BRYGHUS', '#0e3b5c', '#ffd23f'], ['BAGER HOLM', '#f4efe6', '#b3261e'], ['ØSTERHAVN FISK', '#1d6fb8', '#ffffff'], ['KRAGH EL-SERVICE', '#ffd400', '#111111'], ['NØRBY VVS', '#e2231a', '#ffffff'], ['SKOVLUND TØMRER', '#2f5d34', '#f4efe6'], ['PØLSEVOGNEN', '#ffffff', '#c8102e'], ['ANDELSKASSEN', '#14213d', '#ffffff']],
  en: [['MILLBROOK ALES', '#0e3b5c', '#ffd23f'], ['HARGREAVES PLUMBING', '#f4efe6', '#b3261e'], ['THE GOLDEN FRY', '#1d6fb8', '#ffffff'], ['DALTON MOTORS', '#ffd400', '#111111'], ['KESTREL BUILDERS', '#e2231a', '#ffffff'], ['NORTHGATE PRINT', '#2f5d34', '#f4efe6'], ['TOUCHLINE SPORT', '#ffffff', '#c8102e'], ['ASHFORD MUTUAL', '#14213d', '#ffffff']]
};
function texBoards(list) {
  return cvTex(2048, 64, (g, W, Hh) => {
    const n = list.length, pw = W / n;
    list.forEach(([t, bg, fg], i) => {
      g.fillStyle = bg; g.fillRect(i * pw, 0, pw, Hh); g.fillStyle = fg;
      g.font = '800 40px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const s = Math.min(1, (pw - 20) / g.measureText(t).width);
      g.save(); g.translate(i * pw + pw / 2, Hh / 2 + 2); g.scale(s, 1); g.fillText(t, 0, 0); g.restore();
    });
  }, true);
}

/* a stand's seats and the people in them: one texture row per row of seats, seats every 0.5 m (512 px = 25.6 m) */
function texSeats(rows, shirt, trim, seat, fill) {
  const t = cvTex(512, rows * 24, (g, W, Hh) => {
    const RH = 24, skins = ['#f1c9a5', '#e0ac85', '#c68863', '#8d5a3b', '#f3d2b5'], other = ['#2b2f36', '#d9d9d9', '#3c5a8a', '#6b2f2f', '#e6e1d3', '#4d6b3a', '#1f2328'];
    g.fillStyle = '#6f757c'; g.fillRect(0, 0, W, Hh);
    for (let r = 0; r < rows; r++) {
      const y = Hh - (r + 1) * RH; // canvas bottom is the front row
      g.fillStyle = '#5b6168'; g.fillRect(0, y + RH - 5, W, 5); // the step
      for (let x = 0; x < W; x += 10) {
        g.fillStyle = seat; g.fillRect(x + 1.5, y + RH - 14, 7, 9); // an empty seat
        if (g3Rand() > fill) continue;
        const k = g3Rand(), col = k < 0.34 ? shirt : k < 0.46 ? trim : other[(g3Rand() * other.length) | 0], dx = (g3Rand() - 0.5) * 2;
        g.fillStyle = col; g.fillRect(x + 1 + dx, y + RH - 17, 8, 12);
        g.fillStyle = skins[(g3Rand() * skins.length) | 0]; g.beginPath(); g.arc(x + 5 + dx, y + RH - 20, 3.2, 0, 7); g.fill();
        if (g3Rand() < 0.05) { g.fillStyle = shirt; g.fillRect(x - 2 + dx, y + RH - 27, 14, 3); g.fillStyle = trim; g.fillRect(x + 3 + dx, y + RH - 27, 4, 3); } // a scarf held up
      }
    }
  }, true);
  t.wrapT = 1001; return t; // ClampToEdgeWrapping (not exported by this build)
}
/* one stand, built in its own frame (x along the pitch, z away from it, y up) and turned to face the pitch.
   Each tier is a seating rake (rows 0.8 m deep, 0.45 m rise) on a front wall; a glass band of boxes can sit between
   tiers; a back wall rises to a cantilever roof with a fascia along its front edge, and gable walls close the ends. */
const STAND_RD = 0.8, STAND_RH = 0.45;
function g3Stand(o) {
  const g = new THREE.Group(), hl = o.L / 2;
  const conc = g3Mat('#b4b0a7'), clad = g3Mat('#9ea4ab'), steel = g3Mat('#dfe2e5'), under = g3Mat('#4a5058');
  const quad = (pts, uv, mat) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv.flat(), 2));
    geo.setIndex([0, 2, 1, 0, 3, 2]); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); g.add(m); return m;
  };
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; };
  const rakes = [];
  let z = 0, y = 1.3, front = 1.3;
  box(o.L, y, 0.3, conc, 0, y / 2, -0.15);
  o.tiers.forEach((t, i) => {
    if (i) {
      // the boxes: a band of tinted glass under a balcony wall in the club colour
      if (t.boxes) box(o.L, t.gap, 0.25, g3Mat('#30475e', { emissive: '#162433' }), 0, y + t.gap / 2, z + 0.4);
      y += t.gap; z += 0.6;
      const bal = box(o.L, 1.1, 0.3, g3Mat('#ffffff'), 0, y - 0.55, z - 0.15); bal.userData.club = true;
    }
    const z1 = z + t.rows * STAND_RD, y1 = y + t.rows * STAND_RH;
    // the rake, split into sections so an away end can wear the visitors' colours
    const cuts = o.away ? [[-hl, o.away[0]], [o.away[0], o.away[1], 'away'], [o.away[1], hl]] : [[-hl, hl]];
    for (const [a, b, who] of cuts) {
      if (b - a < 0.5) continue;
      const m = quad([[a, y, z], [b, y, z], [b, y1, z1], [a, y1, z1]], [[a / 25.6, 0], [b / 25.6, 0], [b / 25.6, 1], [a / 25.6, 1]], new THREE.MeshLambertMaterial({ color: '#ffffff' }));
      m.receiveShadow = true; m.userData = { rows: t.rows, away: who === 'away', a, b, y, z }; rakes.push(m);
    }
    // the underside of an upper tier, seen from the rows below
    if (i) quad([[-hl, y - 1.1, z], [-hl, y1 - 0.4, z1], [hl, y1 - 0.4, z1], [hl, y - 1.1, z]], [[0, 0], [0, 1], [1, 1], [1, 0]], under);
    z = z1; y = y1;
  });
  // back wall up to the roof, then the roof itself: high at the front, overhanging the front rows
  const roofY = y + 3.2, back = z + 0.4, roofFront = o.roofOver || 2, depth = back - roofFront + 1.5;
  box(o.L, roofY, 0.4, clad, 0, roofY / 2, back);
  const roof = box(o.L + 2, 0.45, depth, g3Mat('#8f979f'), 0, roofY + 0.4, roofFront + depth / 2 - 0.5); roof.rotation.x = 0.04; roof.castShadow = true;
  const top = [roof];
  for (let x = -hl + 6; x <= hl - 5; x += 12) { const beam = box(0.35, 0.9, depth, steel, x, roofY + 1.0, roofFront + depth / 2 - 0.5); beam.rotation.x = 0.04; top.push(beam); }
  const fascia = box(o.L + 2, 1.6, 0.3, g3Mat('#ffffff'), 0, roofY + 0.2, roofFront - 0.6); fascia.userData.sign = o.fascia;
  // gable ends: a fan from the front wall up the rake to the back
  for (const sx of [-hl, hl]) {
    const P = [[0, 0], [0, front + 0.3], [back + 0.2, roofY + 0.3], [back + 0.2, 0]];
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap(([zz, yy]) => [sx, yy, zz]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]); geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, g3Mat('#b9bcc1', { side: THREE.DoubleSide })));
  }
  // place it: the frame's z axis points away from the pitch
  g.rotation.y = { 'x-': -Math.PI / 2, 'x+': Math.PI / 2, 'y-': Math.PI, 'y+': 0 }[o.face];
  g.position.set(o.at[0] - 34, 0, o.at[1]);
  G3.scene.add(g);
  top.push(fascia);
  return { g, rakes, fascia, top, face: o.face, at: o.at, depth: back, roofY };
}
/* One small atlas, drawn once. Green is a dye mask for the club shirt.
   Eight silhouettes share the same two rows of poses: watching and cheering. */
const CROWD_FILL = 0.72;
function g3FanAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 320;
  const c = canvas.getContext('2d');
  function oval(x,y,w,h,color) {
    c.fillStyle=color; c.beginPath(); c.ellipse(x,y,w,h,0,0,Math.PI*2); c.fill();
  }
  function line(color,w,...pts) {
    c.strokeStyle=color; c.lineWidth=w; c.lineCap=c.lineJoin='round';
    c.beginPath(); for(let j=0;j<pts.length;j+=2)c.lineTo(pts[j],pts[j+1]); c.stroke();
  }
  const skins=['#edb084','#ae6e49','#ffd1a0','#714331','#dc9062','#f4bd94','#99593c','#ffd1ab'];
  const hair=['#352624','#241b19','#b97939','#17151a','#47261d','#694939','#211b1e','#58382a'];
  for(let i=0;i<8;i++) for(let cheer=0;cheer<2;cheer++){
    c.save(); c.translate(i*64,cheer*160);
    const skin=skins[i], cap=hair[i], dark='#232636', shirt='#00ed00';
    const wide=[1,.94,1.08,.9,1.04,.98,1.1,.96][i];
    c.translate(32,0); c.scale(wide,1);
    // Shoes, trousers, neck and the hair behind the ears.
    for(const s of [-1,1]){
      line(dark,11,6*s,93,8*s,149);
      line('#151829',7,8*s,152,12*s,152);
    }
    if(i===2 || i===5) oval(0,49,12,17,cap);
    line(skin,10,0,49,0,61);
    for(const s of [-1,1]){
      const up=cheer || (i===3 && s===1);
      const elbow=up?22*s:18*s, hand=up?(i%2?14:23)*s:(i%3?16:6)*s;
      const ey=up?37:80, hy=up?12:(i%3?98:73);
      line('#00b700',9,12*s,63,elbow,ey);
      line(i%2?skin:'#00d300',7,elbow,ey,hand,hy);
      oval(hand,hy,4.2,5,skin);
    }
    if (cheer && (i === 0 || i === 6)) {
      line(shirt, 8, -23, 10, 23, 10);
      for (const x of [-18, -12, 12, 18]) line('#fff5df', 3, x, 7, x, 13);
      for (const x of [-24, 24]) line(shirt, 5, x, 10, x, 21);
    }
    const shade=c.createLinearGradient(-17,58,14,92);
    shade.addColorStop(0,'#00ff00'); shade.addColorStop(.58,shirt); shade.addColorStop(1,'#009b00');
    c.fillStyle=shade; c.beginPath(); c.moveTo(-14,97); c.lineTo(-16,65);
    c.quadraticCurveTo(-16,58,-5,56); c.quadraticCurveTo(0,64,5,56);
    c.quadraticCurveTo(16,58,16,65); c.lineTo(14,97); c.fill();
    if(i===1||i===6) for(const x of [-9,0,9])line('#00ad00',4,x,63,x,94);
    if(i===0||i===4||i===7){
      line('#f4f0e2',6,-10,57,1,61,11,57);
      line('#00cc00',5,7,60,8,80);
      for(const y of [65,73])line('#faf6ec',2,5,y,10,y);
    }
    c.translate(i%3-1,0);
    oval(0,43,9.5,12,skin);
    oval(-9,44,2,3,skin); oval(9,44,2,3,skin);
    if(i!==6){
      oval(0,36,10,6,cap); line(cap,3,-8,43,-8,37,8,37,8,42);
      if(i===3||i===5)for(let k=-2;k<=2;k++)oval(k*4,34+k*k,4,5,cap);
      if(i===2)oval(-3,30,6,6,cap);
    }
    if(i===1||i===7){oval(0,35,10,7,shirt);line('#00b600',3,-9,38,12,38);}
    if(i===0||i===4)line(cap,4,-7,47,-4,52,3,52,7,47);
    for(const x of [-4,4])oval(x,43,1.1,1.4,dark);
    if(cheer)oval(0,48,2,2.4,'#532123');
    else line('#8d4936',1,-2,49,2,49);
    c.restore();
  }
  const tex=new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace;
  return tex;
}
function g3CrowdMat() {
  const m=new THREE.MeshLambertMaterial({map:g3FanAtlas(),alphaTest:0.42,side:THREE.DoubleSide});
  m.onBeforeCompile=sh=>{
    sh.uniforms.uT = G3.crowdU.t; sh.uniforms.uGoal = G3.crowdU.goal;
    sh.vertexShader = 'uniform float uT;\nuniform vec2 uGoal;\nattribute vec3 fan;\n' + sh.vertexShader.replace('#include <project_vertex>',`
      float ph = fan.x;
      float age = uGoal.x - fan.y * .48;
      float reaction = smoothstep(0., .14, age) * (1. - smoothstep(2.4, 4.2, age));
      float winning = 1. - abs(fan.z - uGoal.y);
      float joy = reaction * winning;
      float jump = max(0., sin(age * (9.5 + ph * 2.) + ph * 1.8));
      float cheer = step(.12 + .48 * ph, joy);
      vMapUv = (vMapUv + vec2(floor(ph*8.0),1.0-cheer)) / vec2(8.0,2.0);
      float sway = sin(uT * (1.45 + ph) + ph * 40.);
      vec3 pose = transformed;
      pose.x += pose.y * (.022 * sway + joy * .044 * (jump - .5));
      pose.y *= 1. + .009 * sway - .065 * reaction * (1. - winning);
      vec4 mvPosition = instanceMatrix * vec4(pose,1.);
      mvPosition.y += joy * jump * (.14 + ph * .22);
      mvPosition = modelViewMatrix * mvPosition;
      gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`
      float dye = max(0.0, diffuseColor.g - max(diffuseColor.r,diffuseColor.b));
      diffuseColor.rgb += dye * (vColor.rgb - vec3(0.,1.,0.));`);
  };
  return m;
}
function g3Crowd() {
  G3.crowdU = { t: { value: 0 }, goal: { value: new THREE.Vector2(-1, 0) } };
  const spots = [];
  for (const st of G3.stands) {
    st.g.updateMatrixWorld(true);
    for (const r of st.rakes) {
      const { a, b, y, z, rows, away } = r.userData;
      for (let row = 0; row < rows; row++) for (let x = a + 0.25; x < b; x += 0.5) {
        if (g3Rand() > CROWD_FILL) continue;
        const f = row + 0.55 + (g3Rand() - 0.5) * 0.15;
        spots.push({ m: st.g.matrixWorld, x: x + (g3Rand() - 0.5) * 0.12, y: y + f * STAND_RH, z: z + f * STAND_RD, rot: (g3Rand() - 0.5) * 0.5, s: 0.92 + g3Rand() * 0.16, away, k: g3Rand(), o: g3Rand(), sk: g3Rand() });
      }
    }
  }
  // Shallow curve keeps the silhouette readable from an oblique camera.
  const geo = new THREE.PlaneGeometry(0.86, 2.15, 2, 1);
  const pos = geo.attributes.position;
  pos.setZ(1,0.12); pos.setZ(4,0.12); geo.translate(0,1.075,0); geo.computeVertexNormals();
  const body = new THREE.InstancedMesh(geo, g3CrowdMat(), spots.length);
  // Three normalized bytes per supporter, assigned once. Neighbouring rows react together.
  const fans = new Uint8Array(spots.length * 3);
  const o = new THREE.Object3D();
  spots.forEach((p,i)=>{
    o.position.set(p.x,p.y,p.z); o.rotation.set(0, Math.PI+p.rot,0);
    o.scale.set(0.91+p.sk*.16,p.s,1); o.updateMatrix();
    body.setMatrixAt(i,o.matrix.premultiply(p.m));
    fans[i * 3] = Math.floor(p.sk * 255);
    fans[i * 3 + 1] = Math.floor(255 * (0.55 * Math.min(1, p.y / 13) + 0.25 * p.o + 0.1 * (1 + Math.sin(p.x * 0.55))));
    fans[i * 3 + 2] = p.away ? 255 : 0;
  });
  // The bundled THREE exposes InstancedBufferAttribute through instanceMatrix.
  geo.setAttribute('fan', new body.instanceMatrix.constructor(fans, 3, true));
  body.frustumCulled=false; body.receiveShadow=true; G3.scene.add(body);
  G3.crowd={ body, spots };
}
/* the crowd wears the clubs' colours: a third in the home shirt, some in the trim, the rest in everyday clothes */
function g3CrowdDress(home, away) {
  const C = G3.crowd; if (!C) return;
  const other = ['#2b2f36', '#d9d9d9', '#3c5a8a', '#6b2f2f', '#e6e1d3', '#4d6b3a', '#1f2328'].map(c => new THREE.Color(c));
  const H1 = new THREE.Color(home.c1), H2 = new THREE.Color(home.c2), A1 = new THREE.Color(away.c1), A2 = new THREE.Color(away.c2);
  C.spots.forEach((p, i) => C.body.setColorAt(i, p.k < 0.4 ? (p.away ? A1 : H1) : p.k < 0.52 ? (p.away ? A2 : H2) : other[(p.o * other.length) | 0]));
  C.body.instanceColor.needsUpdate = true;
}
// Replay scenes carry the scoring frame, including goals by the opponent.
function g3StepCrowd(dt, snap) {
  const u = G3.crowdU;
  if (!u || !G3.crowd) return;
  u.t.value += dt;
  const goal = u.goal.value;
  const scored = H.replay ? H.replay.i >= H.replay.arrive : H.res?.kind === 'goal';
  if (snap || !scored) goal.x = -1;
  if (scored) {
    goal.x = Math.min(5, Math.max(0, goal.x) + dt);
    goal.y = M.home !== !!H.opp ? 0 : 1;
  }
}
/* keep a camera out of the stands: never further back than the middle of the seats, and always above them */
function g3StandClamp(pos, look) {
  const out = p => Math.max(-9 - (p.x + 34), p.x + 34 - 77, -10 - p.z, p.z - 115);
  if (out(pos) > 12) {
    // slide in along the line to the look point until the camera is over the seats
    let lo = 0, hi = 1; const q = pos.clone();
    for (let i = 0; i < 16; i++) { const t = (lo + hi) / 2; q.copy(look).lerp(pos, t); if (out(q) > 12) hi = t; else lo = t; }
    const far = pos.clone(); pos.copy(look).lerp(far, lo);
  }
  const d = out(pos);
  if (d > 0) { const h = 1.3 + d * (STAND_RH / STAND_RD) + 3; if (pos.y < h) pos.y = h; }
  // a camera up in a stand works from the gantry: that stand's roof is lifted out of the way
  const px = pos.x + 34, py = pos.z;
  for (const st of G3.stands || []) {
    const f = st.face, behind = f === 'x+' ? px - st.at[0] : f === 'x-' ? st.at[0] - px : f === 'y-' ? st.at[1] - py : py - st.at[1];
    const show = behind < -3; for (const m of st.top) m.visible = show;
  }
}

/* ---------- static world ---------- */
const g3Mat = (c, o) => { const k = c + (o ? JSON.stringify(o) : ''); return G3.mats[k] || (G3.mats[k] = o && o.flatShading ? new THREE.MeshPhongMaterial(Object.assign({ color: c, shininess: 0, specular: '#000000' }, o)) : new THREE.MeshLambertMaterial(Object.assign({ color: c }, o || {}))); };
function mesh(geo, mat, x, y, z, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x - 34, z, y); (parent || G3.scene).add(m); return m; }
// One indexed mesh per goal. The four panels share the same attachment lines.
function g3Net(y0, s) {
  const geo = new THREE.BufferGeometry(), xyz = [], uv = [], indices = [];
  function panel(cols, rows, across, down, point, taper = 0) {
    const start = xyz.length / 3;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const u = i / cols, v = j / rows;
      const [x, h, depth] = point(u, v);
      xyz.push(x, h, y0 - s * depth);
      uv.push(u * (across - taper * v), v * down);
      if (i && j) {
        const a = start + j * (cols + 1) + i, b = a - cols - 1;
        indices.push(b - 1, b, a, b - 1, a, a - 1);
      }
    }
  }
  const span = GR - GL, bow = t => 4 * t * (1 - t);
  panel(32, 12, 30, 10, (u, v) => [
    span * (u - 0.5), BAR * v, 2 - 0.6 * v + 0.085 * bow(u) * bow(v)
  ]);
  const backCount = xyz.length / 3;
  panel(16, 4, 30, 6, (u, v) => [
    span * (u - 0.5), BAR - 0.09 * bow(u) * bow(v), 1.4 * v
  ]);
  for (const side of [-1, 1]) panel(6, 8, 7, 10, (u, v) => [
    side * (span / 2 + 0.045 * bow(u) * bow(v)), BAR * v, u * (2 - 0.6 * v)
  ], 1); // side panels narrow towards the roof
  geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  const mat = new THREE.MeshBasicMaterial({ alphaMap: G3.netTex, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false });
  mat.forceSinglePass = true;
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = 2; G3.scene.add(m);
  if (!y0) {
    const pos = geo.attributes.position;
    G3.net = { pos, rest: pos.array.slice(0, backCount * 3), count: backCount };
  }
}
function g3Goal(y0, s) {
  const white = g3Mat('#ffffff', { emissive: '#3a3a3a' }), grey = g3Mat('#bfc4c8');
  const post = new THREE.CylinderGeometry(0.065, 0.065, BAR, 10), bar = new THREE.CylinderGeometry(0.065, 0.065, GR - GL + 0.13, 10);
  for (const x of [GL, GR]) mesh(post, white, x, y0, BAR / 2);
  const cb = mesh(bar, white, 34, y0, BAR); cb.rotation.z = Math.PI / 2;
  const thin = new THREE.CylinderGeometry(0.025, 0.025, 1, 6);
  const rod = (a, b) => { const A = new THREE.Vector3(a[0] - 34, a[2], a[1]), B = new THREE.Vector3(b[0] - 34, b[2], b[1]); const m = new THREE.Mesh(thin, grey); m.position.copy(A).add(B).multiplyScalar(0.5); m.scale.y = A.distanceTo(B); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); G3.scene.add(m); };
  const yb = y0 - s * 2, yt = y0 - s * 1.4;
  rod([GL, yt, BAR], [GL, yb, 0]); rod([GR, yt, BAR], [GR, yb, 0]); rod([GL, yt, BAR], [GR, yt, BAR]); rod([GL, yb, 0.025], [GR, yb, 0.025]); rod([GL, y0, BAR], [GL, yt, BAR]); rod([GR, y0, BAR], [GR, yt, BAR]);
  for (const x of [GL, GR]) rod([x, y0, 0.025], [x, yb, 0.025]);
  g3Net(y0, s);
}
function g3Board(x, y, len, rot, tex) {
  const t = tex.clone(); t.needsUpdate = true; t.repeat.set(len / 40, 1); t.offset.x = g3Rand();
  const face = new THREE.MeshLambertMaterial({ map: t, emissive: '#222222' }), back = g3Mat('#1f2a33');
  const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.9, 0.12), [back, back, back, back, face, back]);
  m.position.set(x - 34, 0.45, y); m.rotation.y = rot; G3.boards.add(m);
}
// Along the clear touchline, facing the pitch. One batch of boxes per shelter.
function g3Dugout(z) {
  const parts = [], trim = [];
  function box(x, h, offset, depth, height, width, color, tilt = 0) {
    if (!color) trim.push(parts.length);
    parts.push([x, h, offset, depth, height, width, color, tilt]);
  }
  const steel = '#9eafb9', frame = '#233445', shade = '#172634';
  box(0, 0.045, 0, 2.15, 0.09, 7.3, frame);
  box(0.91, 0.74, 0, 0.09, 1.36, 7.14, shade);
  box(0.8, 1.61, 0, 0.09, 0.55, 7.14, '#455f71', 0.45);
  box(0.44, 1.99, 0, 0.1, 0.65, 7.14, '#607987', 1.05);
  box(-0.49, 2.17, 0, 1.35, 0.1, 7.32, frame, 0.03);
  box(-1.16, 2.14, 0, 0.075, 0.18, 7.34, null);
  box(-1.17, 2.04, 0, 0.07, 0.035, 7.34, steel);
  for (const a of [-3.6, 3.6]) {
    box(0.91, 0.74, a, 0.11, 1.4, 0.095, steel);
    box(0.8, 1.61, a, 0.12, 0.57, 0.095, steel, 0.45);
    box(0.44, 1.99, a, 0.12, 0.67, 0.095, steel, 1.05);
    box(-0.48, 2.17, a, 1.43, 0.12, 0.095, steel, 0.03);
    box(-0.97, 1.06, a, 0.065, 2.04, 0.065, steel);
    box(-0.04, 0.42, a, 1.92, 0.69, 0.08, frame);
    box(-0.04, 0.79, a, 1.92, 0.06, 0.09, steel);
  }
  box(0.08, 0.32, 0, 0.25, 0.24, 6.96, shade);
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.77;
    box(-0.02, 0.5, a, 0.61, 0.14, 0.65, null);
    box(0.3, 0.85, a, 0.17, 0.81, 0.63, null, -0.16);
    box(0.385, 1.31, a, 0.18, 0.24, 0.44, frame, -0.16);
    box(0.265, 1.14, a, 0.05, 0.045, 0.29, '#e3eaf0');
  }
  // Insulated drinks chest and handle at the end nearest the halfway line.
  const end = z < 52.5 ? 4.12 : -4.12;
  box(-0.53, 0.23, end, 0.53, 0.45, 0.76, '#e65120');
  box(-0.53, 0.49, end, 0.56, 0.09, 0.8, '#fafafa');
  box(-0.806, 0.31, end, 0.03, 0.08, 0.24, frame);
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(), g3Mat('#ffffff'), parts.length);
  const dummy = new THREE.Object3D();
  parts.forEach(([x, h, a, d, height, w, color, tilt], i) => {
    dummy.position.set(x, h, a); dummy.scale.set(d, height, w); dummy.rotation.z = tilt;
    dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, new THREE.Color(color || frame));
  });
  m.position.set(39, 0, z); m.userData.trim = trim; G3.scene.add(m);
  return m;
}
function g3TechnicalAreas() {
  const points = [];
  function dash(x, z, dx, dz) {
    points.push(x, 0.016, z, x + dx, 0.016, z + dz, x + dx, 0.016, z,
      x, 0.016, z, x, 0.016, z + dz, x + dx, 0.016, z + dz);
  }
  for (const bench of G3.dugouts) {
    const z = bench.position.z;
    for (let i = 0; i < 16; i++) dash(35, z - 4.65 + i * 0.6, 0.075, 0.36);
    for (const end of [-4.65, 4.65]) for (let i = 0; i < 9; i++) dash(35 + i * 0.6, z + end, 0.36, 0.075);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  G3.scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#edf0dc' })));
}
function g3CornerFlags() {
  const pole = new THREE.CylinderGeometry(0.022, 0.025, 1.55, 6);
  const flag = new THREE.PlaneGeometry(0.5, 0.34, 8, 2);
  const pos = flag.attributes.position, colors = [];
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) + 0.25;
    pos.setXYZ(i, u, pos.getY(i) - 0.24 * u * u, 0.058 * Math.sin(14 * u));
  }
  // Separate face colours at the centre seams keep the checks crisp.
  const cloth = flag.toNonIndexed(), p = cloth.attributes.position;
  for (let i = 0; i < p.count; i += 6) {
    const color = new THREE.Color(((i / 6) % 8 < 4) === (i < 48) ? '#ff4625' : '#ffdc27');
    for (let j = 0; j < 6; j++) colors.push(color.r, color.g, color.b);
  }
  cloth.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  cloth.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#251000' });
  for (const x of [0, 68]) for (const y of [0, 105]) {
    mesh(pole, g3Mat('#f4f4f4'), x, y, 0.775);
    const f = mesh(cloth, mat, x, y, 1.36);
    f.rotation.y = (x ? 0 : Math.PI) + (x ? 1 : -1) * (y ? -0.58 : 0.58);
  }
}
function g3Build() {
  const S = G3.scene;
  S.background = new THREE.Color('#cfe0ea');
  S.fog = new THREE.Fog('#cfdde6', 150, 520);
  S.add(G3.hemi = new THREE.HemisphereLight('#dcebff', '#41603a', 0.42 * Math.PI));
  // a warm afternoon sun; its shadow box follows the camera so the shadows stay sharp where you look
  const sun = G3.sun = new THREE.DirectionalLight('#ffe4bd', 1.45 * Math.PI); sun.position.set(-30, 34, 26); S.add(sun); S.add(sun.target);
  if (G3.shadows) {
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
    const sc = sun.shadow.camera; sc.left = -48; sc.right = 48; sc.top = 48; sc.bottom = -48; sc.near = 1; sc.far = 160; sc.updateProjectionMatrix();
  }
  G3.netTex = texNet(); G3.blob = texBlob();
  // sky dome
  const sky = G3.sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), new THREE.MeshBasicMaterial({ map: texSky('sun'), side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.renderOrder = -1; S.add(sky);
  // ground
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), g3Mat('#467a3c')); outer.rotation.x = -Math.PI / 2; outer.position.set(0, -0.04, 0); S.add(outer);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(96, 129), G3.grassM = grassMat());
  grass.rotation.x = -Math.PI / 2; grass.position.set(0, 0, 52.5); grass.receiveShadow = true; S.add(grass);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(96, 3), g3Mat('#b9ad98')); path.rotation.x = -Math.PI / 2; path.position.set(0, -0.01, -7.5); S.add(path);
  g3Goal(0, 1); g3Goal(105, -1);
  g3CornerFlags();
  G3.boards = new THREE.Group(); S.add(G3.boards);
  // the ground: a two-tier main stand with boxes on the far touchline, big single tiers behind both goals,
  // a stand behind the camera, open corners with the floodlight pylons
  G3.stands = [
    g3Stand({ at: [-9, 52.5], face: 'x-', L: 112, tiers: [{ rows: 14 }, { rows: 16, gap: 2.8, boxes: true }], fascia: 'club', roofOver: 1.5 }),
    g3Stand({ at: [77, 52.5], face: 'x+', L: 112, tiers: [{ rows: 18 }], fascia: 'sponsor', roofOver: 2 }),
    g3Stand({ at: [34, -10], face: 'y-', L: 80, tiers: [{ rows: 22 }], fascia: 'club', roofOver: 3 }),
    g3Stand({ at: [34, 115], face: 'y+', L: 80, tiers: [{ rows: 22 }], fascia: 'sponsor', roofOver: 3, away: [-40, -12] })
  ];
  try { g3Crowd(); } catch (e) { console.warn("Crowd unavailable", e); G3.crowd = null; }
  G3.dugouts = [g3Dugout(42), g3Dugout(63)];
  g3TechnicalAreas();
  // floodlights
  for (const [x, y] of [[-11, -11], [79, -11], [-11, 116], [79, 116]]) {
    mesh(new THREE.CylinderGeometry(0.22, 0.42, 34, 8), g3Mat('#9aa1a6'), x, y, 17);
    const h = mesh(new THREE.BoxGeometry(4.2, 2.6, 0.5), G3.lampM || (G3.lampM = g3Mat('#e9e6d6', { emissive: '#d9d4b8' })), x, y, 34.5);
    h.lookAt(0, 0, 52);
    // the glow of the lamps, shown in the evening and in dark weather
    const gl = new THREE.Mesh(G3.glowG || (G3.glowG = new THREE.PlaneGeometry(1, 1)), G3.glowM || (G3.glowM = new THREE.MeshBasicMaterial({ map: texGlow(), color: '#fff6e0', transparent: true, depthWrite: false, blending: 2, fog: false }))); // 2: additive
    gl.position.set(x - 34, 34.6, y); gl.scale.setScalar(16); gl.visible = false; gl.renderOrder = 2; S.add(gl); (G3.glows = G3.glows || []).push(gl);
  }
  // beech trees and village houses, instanced
  const trees = [];
  for (let i = 0; i < 16; i++) trees.push([-46 - g3Rand() * 10, -6 + i * 7.5 + g3Rand() * 3]);
  // nothing tall on the near (camera) touchline: that is where the TV gantry sits
  for (let i = 0; i < 16; i++) trees.push([-26 + i * 8 + g3Rand() * 3, -42 - g3Rand() * 8]);
  for (let i = 0; i < 12; i++) trees.push([-20 + i * 10 + g3Rand() * 3, 146 + g3Rand() * 8]);
  const dummy = new THREE.Object3D();
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.42, 5, 6), g3Mat('#5b4532'), trees.length);
  const crowns = ['#3f7a35', '#4f8c3a', '#2f6a30'].map(c => new THREE.InstancedMesh(new THREE.IcosahedronGeometry(3, 0), g3Mat(c, { flatShading: true }), trees.length));
  trees.forEach(([x, y], i) => {
    const s = 0.85 + g3Rand() * 0.55;
    dummy.position.set(x - 34, 2.5 * s, y); dummy.scale.set(s, s, s); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); trunk.setMatrixAt(i, dummy.matrix);
    crowns.forEach((c, j) => { dummy.position.set(x - 34 + (j - 1) * 1.4 * s, (6.5 + j * 1.1 + (j === 1 ? 1.2 : 0)) * s, y + (j - 1) * 0.8 * s); dummy.rotation.set(g3Rand() * 3, g3Rand() * 3, 0); const k = s * (0.9 + g3Rand() * 0.35); dummy.scale.set(k * 1.1, k, k * 1.1); dummy.updateMatrix(); c.setMatrixAt(i, dummy.matrix); });
  });
  S.add(trunk); crowns.forEach(c => S.add(c));
  const houses = []; for (let i = 0; i < 12; i++) houses.push([104 + (i % 2) * 16 + g3Rand() * 4, -24 + i * 13]);
  const hw = new THREE.InstancedMesh(new THREE.BoxGeometry(9, 4.6, 7), new THREE.MeshLambertMaterial({ color: '#ffffff' }), houses.length);
  const hg = new THREE.CylinderGeometry(1, 1, 9.6, 3, 1, false, Math.PI); hg.rotateX(Math.PI / 2); hg.rotateY(Math.PI / 2); hg.scale(1, 3 / 1.5, 7.6 / Math.sqrt(3));
  const hr = new THREE.InstancedMesh(hg, new THREE.MeshPhongMaterial({ color: '#ffffff', flatShading: true, shininess: 0, specular: '#000000' }), houses.length);
  const wallC = ['#e8c46a', '#efe9dd', '#b5452f', '#e8c46a', '#f3efe6'].map(c => new THREE.Color(c)), roofC = ['#8e3b2a', '#2f2b2b', '#9c4632'].map(c => new THREE.Color(c));
  houses.forEach(([x, y], i) => {
    dummy.rotation.set(0, (g3Rand() - 0.5) * 0.2, 0); dummy.scale.set(1, 1, 1);
    dummy.position.set(x - 34, 2.3, y); dummy.updateMatrix(); hw.setMatrixAt(i, dummy.matrix); hw.setColorAt(i, wallC[i % wallC.length]);
    dummy.position.set(x - 34, 4.6 + 1, y); dummy.updateMatrix(); hr.setMatrixAt(i, dummy.matrix); hr.setColorAt(i, roofC[i % roofC.length]);
  });
  S.add(hw); S.add(hr);
  // ball, shadows, markers
  G3.ball = new THREE.Mesh(new THREE.SphereGeometry(G3.BR, 40, 28), g3BallMat(false)); G3.ball.castShadow = true; S.add(G3.ball);
  G3.trail = [];
  G3.blobMat = new THREE.MeshBasicMaterial({ map: G3.blob, transparent: true, depthWrite: false });
  G3.flat = new THREE.PlaneGeometry(1, 1); G3.flat.rotateX(-Math.PI / 2);
  G3.discGeo = new THREE.CircleGeometry(0.62, 28); G3.discGeo.rotateX(-Math.PI / 2);
  G3.ballSh = new THREE.Mesh(G3.flat, G3.blobMat); G3.ballSh.renderOrder = 1; S.add(G3.ballSh);
  const ringMat = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const rg = new THREE.RingGeometry(0.62, 0.8, 40); rg.rotateX(-Math.PI / 2);
  G3.ringGeo = rg; G3.ringMats = { car: ringMat('#ff4b2b'), tgt: ringMat('#ffffff'), q: ringMat('#ffd23f'), def: ringMat('#ffd23f') };
  G3.range = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(16, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.09, depthWrite: false }));
  const edge = new THREE.Mesh(new THREE.RingGeometry(15.8, 16, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false }));
  G3.range.add(disc); G3.range.add(edge); G3.range.position.y = 0.03; G3.range.renderOrder = 1; S.add(G3.range);
  // shared body parts
  G3.box = new THREE.BoxGeometry(1, 1, 1);
  G3.head = new THREE.SphereGeometry(0.27, 14, 10);
  G3.hair = new THREE.SphereGeometry(0.285, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.5);
  // confetti
  G3.cf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 0.13), new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }), 380);
  G3.cf.visible = false; G3.cf.frustumCulled = false; S.add(G3.cf); G3.cfP = [];
}
/* per-match dressing: home colours in the stand, club name on the roof and the clubhouse, sponsors by league */
function g3Prep() {
  if (!M || G3.match === M) return;
  G3.match = M;
  for (const mat of g3Shirts.values()) mat.dispose();
  g3Shirts.clear();
  const home = M.home ? myClub() : oppClub();
  const swap = (m, t) => { if (m.material.map) m.material.map.dispose(); m.material.map = t; m.material.needsUpdate = true; };
  const away = M.home ? oppClub() : myClub(), texs = {};
  const seats = (rows, isAway) => texs[rows + (isAway ? 'a' : 'h')] || (texs[rows + (isAway ? 'a' : 'h')] = isAway ? texSeats(rows, away.c1, away.c2, '#7d838a', 0) : texSeats(rows, home.c1, home.c2, home.c1, 0));
  g3CrowdDress(home, away);
  G3.dugouts.forEach((bench, i) => {
    const color = new THREE.Color(kit(i === 0 ? M.home : !M.home)[0]);
    for (const index of bench.userData.trim) bench.setColorAt(index, color);
    bench.instanceColor.needsUpdate = true;
  });
  for (const st of G3.stands) {
    for (const r of st.rakes) swap(r, seats(r.userData.rows, r.userData.away));
    st.g.traverse(m => { if (m.userData && m.userData.club) m.material = g3Mat(home.c1); });
    const t = st.fascia.userData.sign === 'club' ? texSign(home.name, home.c1) : texSign(S.nation === 'dk' ? 'TOUCHLINE · SUPERLIGA' : 'TOUCHLINE · LIGA', '#14213d');
    t.wrapS = THREE.RepeatWrapping; t.repeat.set(st.fascia.geometry.parameters.width / 40, 1);
    if (st.fascia.material.map) st.fascia.material.map.dispose();
    st.fascia.material = new THREE.MeshLambertMaterial({ map: t });
  }
  const nat = S.nation === 'dk' ? 'dk' : 'en';
  if (G3.nat !== nat) {
    G3.nat = nat; G3.boards.clear();
    const t = texBoards(SPONSORS[nat]);
    g3Board(34, -4, 84, 0, t); g3Board(-3.5, 52, 112, Math.PI / 2, t); g3Board(34, 109, 84, Math.PI, t);
  }
  for (const r of G3.men.values()) G3.scene.remove(r.g);
  G3.men.clear();
  g3Weather(M.wx || 'sun');
}

/* ---------- players ---------- */
function g3Man(shirt, trim, skin, hair) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const box = (w, h, d, c, x, y, z, p) => { const m = new THREE.Mesh(G3.box, g3Mat(c)); m.userData.base = m.material; m.scale.set(w, h, d); m.position.set(x, y, z); (p || body).add(m); return m; };
  // chunky toy proportions: big head, broad body, thick short limbs
  box(0.74, 0.6, 0.46, shirt, 0, 1.12, 0);
  box(0.44, 0.08, 0.47, trim, 0, 1.43, 0);
  box(0.1, 0.5, 0.47, trim, 0, 1.1, 0.002);
  box(0.66, 0.26, 0.44, trim, 0, 0.72, 0);
  const limb = (x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); body.add(p); return p; };
  const legL = limb(-0.17, 0.62), legR = limb(0.17, 0.62);
  for (const l of [legL, legR]) { box(0.24, 0.2, 0.25, skin, 0, -0.12, 0, l); box(0.26, 0.3, 0.27, shirt, 0, -0.36, 0, l); box(0.27, 0.13, 0.38, '#1b1b1b', 0, -0.55, 0.05, l); }
  const armL = limb(-0.47, 1.36), armR = limb(0.47, 1.36);
  for (const a of [armL, armR]) { box(0.23, 0.24, 0.25, shirt, 0, -0.1, 0, a); box(0.19, 0.3, 0.2, skin, 0, -0.35, 0, a); box(0.21, 0.13, 0.22, skin, 0, -0.55, 0.01, a); }
  const hd = new THREE.Mesh(G3.head, g3Mat(skin)); hd.userData.base = hd.material; hd.position.set(0, 1.7, 0); hd.scale.set(1, 0.95, 1); body.add(hd);
  const hr = new THREE.Mesh(G3.hair, g3Mat(hair)); hr.userData.base = hr.material; hr.position.set(0, 1.73, -0.02); body.add(hr);
  const sh = new THREE.Mesh(G3.flat, G3.blobMat); sh.scale.set(1.35, 1, 1.35); sh.position.y = 0.02; sh.renderOrder = 1; g.add(sh);
  const ring = new THREE.Mesh(G3.ringGeo, G3.ringMats.car); ring.position.y = 0.035; ring.renderOrder = 1; ring.visible = false; ring.scale.setScalar(1.4); g.add(ring);
  g.scale.setScalar(1.1);
  G3.scene.add(g);
  return { g, body, legL, legR, armL, armR, ring, yaw: 0 };
}
const HAIR = ['#2b1d14', '#5a3b22', '#c9a063', '#8a5a2b', '#1a1a1a', '#e0c48a'];
const BOOTS = ['#1b1b1b', '#1b1b1b', '#f4f4f4', '#2a64d8', '#e8502a', '#1b1b1b', '#d9e021'];

/* ---------- animated player model (tools/build_player.py) ---------- */
const ACTS = ['Kick', 'Pass', 'Header', 'Slide', 'DiveL', 'DiveR', 'Celebrate', 'KneeSlide', 'KickL', 'PassL'];
const ONCE_HOLD = { DiveL: 1, DiveR: 1, KneeSlide: 1, Slide: 1 };   // stay in the last pose instead of returning to running
function g3LoadModel() {
  if (G3.tpl || G3.loading || typeof PLAYER_GLB === 'undefined' || !THREE.GLTFLoader) return;
  G3.loading = true;
  try {
    const s = atob(PLAYER_GLB), u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    new THREE.GLTFLoader().parse(u.buffer, '', g => {
      G3.tpl = g.scene; G3.clips = Object.fromEntries(g.animations.map(a => [a.name, a]));
      for (const n of ['Kick', 'Pass']) if (G3.clips[n]) try { G3.clips[n + 'L'] = g3MirrorClip(G3.clips[n], n + 'L'); } catch (e) { G3.clips[n + 'L'] = G3.clips[n]; }
      if (G3.active) { if (H) hlRender(); else if (MO) drawMoment(); }   // swap the simple players for the model right away, even while paused
    }, e => console.warn('Player model unavailable, using simple players', e));
  } catch (e) { console.warn('Player model unavailable, using simple players', e); }
}
/* The model only has right-footed strikes. A left-footed one swaps every _l and _r bone track and mirrors it across
   the body's left-right axis: rotations (x, -y, -z, w), positions with x negated. */
function g3MirrorClip(clip, name) {
  const swap = t => t.replace(/_l(\.|$)/, '\u0000$1').replace(/_r(\.|$)/, '_l$1').replace('\u0000', '_r');
  const tracks = clip.tracks.map(tr => {
    const t = tr.clone(); t.name = swap(tr.name); const v = t.values = tr.values.slice();
    if (tr.name.endsWith('.quaternion')) for (let i = 0; i < v.length; i += 4) { v[i + 1] = -v[i + 1]; v[i + 2] = -v[i + 2]; }
    else if (tr.name.endsWith('.position')) for (let i = 0; i < v.length; i += 3) v[i] = -v[i];
    return t;
  });
  const out = clip.clone(); out.name = name; out.tracks = tracks; return out;   // the trimmed three.js has no AnimationClip constructor
}
/* kit patterns, worked out on the body's own rest-pose position (metres: x across, y up), so they follow every move */
const KIT_GLSL = {
  stripes: 'kband(p.x, 0.14, 0.5)',
  pins: 'kband(p.x, 0.07, 0.13)',
  hoops: 'kband(p.y - 1.0, 0.13, 0.5)',
  halves: 'smoothstep(-0.004, 0.004, p.x)',
  sash: '1.0 - smoothstep(0.048, 0.056, abs((p.y - 1.22) + 1.3 * p.x) / 1.64)'
};
/* col: '#rrggbb', or 'shirt|second|pattern' for a patterned shirt */
// One shared face printed on the front of the head in rest-pose coordinates.
// The animated skin carries the features through every clip.
function g3FaceInk() {
  return cvTex(128, 128, g => {
    const ink = '#35201c';
    function oval(x, y, rx, ry, color) {
      g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI); g.fill();
    }
    function arc(x, y, w, bend, width, color) {
      g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y + bend, x + w, y); g.stroke();
    }
    for (const x of [40, 88]) {
      arc(x, 32, 10, -5, 4, '#412920');
      oval(x, 47, 11, 8, '#fff9ef');
      oval(x, 47, 6, 6.7, '#291c19');
      oval(x - 2, 44, 1.8, 1.8, '#ffffff');
      oval(x + (x < 64 ? -4 : 4), 64, 8, 3.5, 'rgba(207,89,69,.22)');
    }
    arc(64, 68, 4, 2, 2.5, 'rgba(80,35,20,.48)');
    arc(64, 84, 13, 8, 4, ink);
  });
}
// One atlas for both teams. Alpha covers the outline, red distinguishes the fill.
function g3Numbers() {
  return cvTex(480, 384, g => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 82px Arial, sans-serif';
    g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = '#000'; g.fillStyle = '#fff';
    for (let i = 0; i < 20; i++) {
      const x = 48 + (i % 5) * 96, y = 52 + Math.floor(i / 5) * 96;
      g.strokeText(String(i + 1), x, y, 76); g.fillText(String(i + 1), x, y, 76);
    }
  });
}
const g3Shirts = new Map();
function g3PrintedShirt(col, ghost, number) {
  const key = col + (ghost ? 'g' : '');
  if (g3Shirts.has(key)) return g3Shirts.get(key);
  const base = g3KitMat(col.slice(0, col.lastIndexOf('|')), ghost);
  const m = base.clone(), i = number - 1;
  const light = 0.213 * m.color.r + 0.715 * m.color.g + 0.072 * m.color.b > 0.38;
  const atlas = G3.numbers || (G3.numbers = g3Numbers());
  m.onBeforeCompile = sh => {
    base.onBeforeCompile(sh);
    sh.uniforms.numbers = { value: atlas };
    sh.uniforms.printCell = { value: new THREE.Vector3(i % 5, 3 - Math.floor(i / 5), light ? 1 : 0) };
    sh.vertexShader = 'varying vec3 shirtPos;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n shirtPos = position;');
    sh.fragmentShader = 'varying vec3 shirtPos;\nuniform sampler2D numbers;\nuniform vec3 printCell;\n' + sh.fragmentShader.replace('#include <alphatest_fragment>', `
      vec2 back = (shirtPos.xy - vec2(0.0, 1.295)) / vec2(0.272, 0.34);
      if (shirtPos.z > 0.035 && max(abs(back.x), abs(back.y)) < 0.5) {
        vec4 mark = texture2D(numbers, (printCell.xy + back + 0.5) / vec2(5.0, 4.0));
        vec3 ink = mix(vec3(0.009, 0.014, 0.023), vec3(1.0), abs(mark.r - printCell.z));
        diffuseColor.rgb = mix(diffuseColor.rgb, ink, mark.a);
      }
      #include <alphatest_fragment>`);
  };
  m.customProgramCacheKey = () => 'number-' + base.customProgramCacheKey();
  g3Shirts.set(key, m);
  return m;
}
function g3KitMat(col, ghost) {
  const [c1, c2, pat, number] = col.split('|');
  if (number) return g3PrintedShirt(col, ghost, Number(number));
  const k = col + (ghost ? 'g' : ''), M_ = G3.km || (G3.km = {});
  if (M_[k]) return M_[k];
  const m = new THREE.MeshLambertMaterial(ghost ? { color: c1, transparent: true, opacity: 0.3, depthWrite: false } : { color: c1 });
  if (pat === 'face') {
    const map = G3.faceInk || (G3.faceInk = g3FaceInk());
    m.onBeforeCompile = sh => {
      sh.uniforms.faceInk = { value: map };
      sh.vertexShader = 'varying vec3 facePos;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n facePos = position;');
      sh.fragmentShader = 'varying vec3 facePos;\nuniform sampler2D faceInk;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        if (facePos.y > 1.56 && facePos.z < -0.055) {
          vec2 uvFace = vec2(0.5) + (facePos.xy - vec2(0.0, 1.65)) / 0.18;
          vec4 ink = texture2D(faceInk, uvFace);
          diffuseColor.rgb = mix(diffuseColor.rgb, ink.rgb, ink.a);
        }`);
    };
    m.customProgramCacheKey = () => 'face';
  } else if (KIT_GLSL[pat]) {
    const u2 = { value: new THREE.Color(c2) };
    m.onBeforeCompile = sh => {
      sh.uniforms.kc2 = u2;
      sh.vertexShader = 'varying vec3 vKp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vKp = position;');
      sh.fragmentShader = 'varying vec3 vKp;\nuniform vec3 kc2;\nfloat kband(float v, float per, float duty) { float f = v / per, a = fwidth(f) * 0.8 + 0.002; return 1.0 - smoothstep(duty * 0.5 - a, duty * 0.5 + a, abs(fract(f) - 0.5)); }\n'
        + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  { vec3 p = vKp; diffuseColor.rgb = mix(diffuseColor.rgb, kc2, clamp(' + KIT_GLSL[pat] + ', 0.0, 1.0)); }');
    };
    m.customProgramCacheKey = () => 'kit-' + pat;
  }
  return (M_[k] = m);
}
/* a dark outline: the same skinned mesh drawn again from behind, pushed out along its normals */
function g3OutlineMat() {
  if (G3.olm) return G3.olm;
  const m = G3.olm = new THREE.MeshBasicMaterial({ color: '#0b1710', side: THREE.BackSide });
  m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed += normalize(normal) * ' + (G3.olw || 0.012).toFixed(4) + ' * (1.0 - 0.96 * smoothstep(1.55, 1.61, position.y) * (1.0 - smoothstep(-0.09, -0.05, position.z)));'); };
  return m;
}
// Fixed per player, independent of club, age and saved game. No match RNG.
function g3BuildType(id) {
  const roll = (Math.imul(id, 0x9e3779b1) >>> 0) / 4294967296;
  return roll < 0.15 ? 0 : roll < 0.75 ? 1 : 2;
}
const G3_BUILDS = [
  // torso, arm, thigh and calf radial changes in the model's rest pose
  [-0.15, -0.22, 0.21, 0.145],
  [-0.034, -0.14, 0.451, 0.333],
  [ 0.123, -0.05, 0.635, 0.472]
];
const g3BuildCache = new WeakMap();
function g3BuildGeometry(src, type, skin) {
  let variants = g3BuildCache.get(src);
  if (!variants) g3BuildCache.set(src, variants = []);
  if (variants[type]) return variants[type];
  // Share indices and weights. Only the reshaped skin needs new normals.
  const geo = new THREE.BufferGeometry(), pos = src.attributes.position.clone();
  geo.setIndex(src.index);
  for (const [name, attr] of Object.entries(src.attributes)) geo.setAttribute(name, attr);
  geo.setAttribute('position', pos);
  const [torso, arm, thigh, calf] = G3_BUILDS[type];
  const fade = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), w = Math.abs(x);
    if (skin && y > 1.56) {
      // Round the cheeks and soften the old eye sockets under the painted face.
      const cheek = fade(y, 1.56, 1.61) * (1 - fade(y, 1.65, 1.73));
      const front = fade(-z, 0.054, 0.085) * fade(y, 1.57, 1.62) * (1 - fade(y, 1.71, 1.76));
      const surface = -0.111 + 5.3 * x * x + 3 * (y - 1.67) ** 2;
      pos.setXYZ(i, x * (1 + 0.13 * cheek), y, z + front * (surface - z));
      continue;
    }
    if (y < 0.12 || y > 1.56) continue;
    // Legs taper into boots and knees. Blend into the pelvis across the shorts.
    const hip = fade(y, 0.72, 0.88);
    const leg = calf * fade(y, 0.13, 0.32) * (1 - fade(y, 0.35, 0.51))
      + thigh * fade(y, 0.45, 0.63) * (1 - hip);
    const upper = fade(y, 0.85, 1.27);
    const sleeve = fade(w, 0.16, 0.26) * upper;
    const trunk = (0.26 * thigh * hip * (1 - upper) + torso * upper)
      * (1 - fade(y, 1.44, 1.56)) * (1 - sleeve);
    const reach = arm * sleeve * (1 - fade(w, 0.55, 0.78));
    const axis = 0.045 - 0.06 * fade(y, 0.35, 0.62);
    // Keep the inseam clear and give the quadriceps a rounded front above the knee.
    const quad = thigh * fade(y, 0.49, 0.64) * (1 - fade(y, 0.64, 0.82));
    const front = quad * fade(axis - z, 0.01, 0.065);
    const lateral = (w - 0.094) * leg * fade(w, 0, 0.065) + 0.012 * quad * fade(w, 0, 0.09);
    pos.setXYZ(i, x + Math.sign(x) * lateral + x * trunk,
      y + (y - 1.435) * reach, z + (z - axis) * leg - 0.016 * front + z * trunk + (z - 0.068) * reach);
  }
  if (skin) {
    geo.setAttribute('normal', src.attributes.normal.clone());
    geo.computeVertexNormals();
  }
  return variants[type] = geo;
}
// Match HAIRS in face.js. Reshape the existing skinned cap once per style,
// so hair, outline and shadows follow the same head throughout each clip.
const g3HairCache = new WeakMap();
function g3HairGeometry(src, style) {
  if (!style) return src;
  let styles = g3HairCache.get(src);
  if (!styles) g3HairCache.set(src, styles = []);
  if (styles[style]) return styles[style];
  const geo = src.clone(), pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const top = clamp((y - 1.737) / 0.092, 0, 1);
    const front = clamp((0.075 - z) / 0.135, 0, 1);
    const sides = 1 - top;
    let dx = 0, dy = 0, dz = 0;
    if (style === 1) { // side part
      const part = Math.exp(-(((x + 0.035) / 0.016) ** 2));
      dx = top * front * 0.017;
      dy = front * top * (0.028 + x * 0.09 - 0.038 * part);
      dz = -front * top * 0.012;
    } else if (style === 2) { // swept quiff
      dx = 0.014 * front * top - 0.08 * sides * x;
      dy = 0.063 * top * top * front;
      dz = -0.024 * top * top * front;
    } else if (style === 3) { // buzz cut
      dx = -0.11 * x;
      dy = 0.008 * sides - 0.009 * top;
      dz = -0.075 * z;
    } else if (style === 4) { // tapered sides and textured crown
      const wave = Math.sin(x * 148 + z * 47) * Math.cos(z * 134 - x * 38);
      dx = x * ((0.12 + 0.09 * wave) * top - 0.11 * sides);
      dy = 0.008 * sides + top * (0.026 + 0.016 * wave);
      dz = -0.06 * z * sides;
    }
    pos.setXYZ(i, x + dx, y + dy, z + dz);
  }
  geo.computeVertexNormals();
  return styles[style] = geo;
}
function g3Model(look, type) {
  // g turns to face the run; lean tilts the body into it (forward with speed, sideways into turns)
  const g = new THREE.Group(), lean = new THREE.Group(), body = THREE.cloneSkinned(G3.tpl); body.rotation.y = Math.PI; g.add(lean); lean.add(body);
  const meshes = [], outl = [];
  body.traverse(m => {
    if (!m.isMesh || m.userData.outline) return;
    if (m.material.name === 'Eyes') { m.visible = false; return; }
    if (m.isSkinnedMesh && m.material.name === 'Hair') m.geometry = g3HairGeometry(m.geometry, look.style);
    else if (m.isSkinnedMesh && type != null && !['Eyes', 'Boots'].includes(m.material.name)) m.geometry = g3BuildGeometry(m.geometry, type, m.material.name === 'Skin');
    m.frustumCulled = false; m.castShadow = true;
    const names = Array.isArray(m.material) ? m.material.map(x => x.name) : [m.material.name];
    m.userData.cols = names.map(n => n === 'Skin' ? look.Skin + '||face' : look[n] || '#ff00ff');
    m.material = Array.isArray(m.material) ? m.userData.cols.map(c => g3KitMat(c)) : g3KitMat(m.userData.cols[0]);
    meshes.push(m);
  });
  for (const m of meshes) {
    if (!m.isSkinnedMesh) continue;
    // a skinned clone shares the original's skeleton, so the outline moves with the body
    const o = m.clone(false); o.material = Array.isArray(m.material) ? m.material.map(() => g3OutlineMat()) : g3OutlineMat();
    o.userData = { outline: true }; o.castShadow = false; o.frustumCulled = false; m.parent.add(o); outl.push(o);
  }
  const team = new THREE.Mesh(G3.discGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
  team.position.y = 0.025; team.renderOrder = 1; g.add(team);
  const sh = new THREE.Mesh(G3.flat, G3.blobMat); sh.scale.set(0.95, 1, 0.95); sh.position.y = 0.018; sh.renderOrder = 1; g.add(sh);
  const ring = new THREE.Mesh(G3.ringGeo, G3.ringMats.car); ring.position.y = 0.032; ring.renderOrder = 1; ring.visible = false; ring.scale.setScalar(1.25); g.add(ring);
  g.scale.setScalar(1.04); // about 1.9 m: a real footballer's height next to a 2.44 m crossbar
  G3.scene.add(g);
  const mixer = new THREE.AnimationMixer(body);
  return { g, lean, lx: 0, lz: 0, body, meshes, outl, team, ring, yaw: 0, mixer, acts: {}, w: {}, lt: {}, loco: 'Idle', model: true };
}
function g3Act(r, n) {
  let a = r.acts[n];
  if (!a) {
    a = r.acts[n] = r.mixer.clipAction(G3.clips[n]);
    if (ACTS.includes(n) && n !== 'Celebrate') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
    a.play(); a.setEffectiveWeight(0); r.w[n] = 0; r.lt[n] = 0;
  }
  return a;
}
/* pick and blend clips: running speed chooses idle/jog/sprint, a tagged move plays over it */
function g3Animate(r, it, sp, adt) {
  const C = G3.clips;
  // locomotion with a little hysteresis so players do not flicker between clips
  let loco = r.loco;
  if (sp < 0.4) loco = 'Idle'; else if (sp > 0.8 && sp < 5.4) loco = 'Jog'; else if (sp > 6) loco = 'Sprint'; else if (loco === 'Idle') loco = 'Jog';
  if (loco === 'Idle' && it.gk) loco = 'KeeperReady';
  if (it.cel && sp < (it.scorer ? 3 : 2)) loco = it.scorer ? 'KneeSlide' : 'Celebrate';
  r.loco = loco;
  // one-off move
  let one = null, t1 = 0;
  if (it.dk) { one = it.dk > 0 ? 'DiveL' : 'DiveR'; t1 = Math.min(1, Math.abs(it.dk)) * 0.73; }
  else if (it.act && C[it.act]) {
    one = it.act;
    t1 = it.actT != null ? it.actT : (r.oneName === one ? r.oneT + adt : 0);
    if (t1 > C[one].duration && !ONCE_HOLD[one]) one = null;
  }
  if (loco === 'KneeSlide') { one = 'KneeSlide'; t1 = r.oneName === one ? r.oneT + adt : 0; }
  r.oneName = one; r.oneT = t1;
  // Both clips lead with the left foot. Keep one cycle through speed changes.
  // The recorded phase advances 1.7 radians per metre, even in slow replays.
  const sprint = clamp((sp - 4.5) / 2.4, 0, 1);
  const run = loco === 'Jog' || loco === 'Sprint';
  const moving = clamp((sp - 0.35) / 2.5, 0, 1);
  const delta = it.phase - r.lastPhase;
  r.lastPhase = it.phase;
  if (r.stride == null || delta < 0 || delta > 3) r.stride = ((it.phase || 0) / (2 * Math.PI)) % 1;
  else if (run && adt > 0) {
    const metres = Number.isFinite(delta) ? delta / 1.7 : sp * adt;
    const length = (2.1 + 3.1 * moving) + 1.15 * sprint;
    r.stride = (r.stride + metres / length) % 1;
  }
  const target = one || loco;
  const blend = run && !one;
  const rate = r.started ? 1 - Math.exp(-adt * 14) : 1;
  r.started = true;
  if (blend) {
    if (moving < 1) g3Act(r, 'Idle');
    if (sprint < 1) g3Act(r, 'Jog');
    if (sprint > 0) g3Act(r, 'Sprint');
  } else g3Act(r, target);
  for (const n in r.acts) {
    const a = r.acts[n];
    const weight = blend ? (n === 'Idle' ? 1 - moving : n === 'Jog' ? moving * (1 - sprint) : n === 'Sprint' ? moving * sprint : 0) : +(n === target);
    r.w[n] += (weight - r.w[n]) * rate;
    if (!weight && r.w[n] < 0.001) r.w[n] = 0;
    a.enabled = r.w[n] > 0; a.setEffectiveWeight(r.w[n]);
    const d = C[n].duration;
    if (n === one) a.time = Math.min(d - 0.001, t1);
    else if (n === 'Jog' || n === 'Sprint') a.time = r.stride * d;
    else if (a.enabled && (!ACTS.includes(n) || n === 'Celebrate')) a.time = r.lt[n] = (r.lt[n] + adt) % d;
  }
  r.mixer.update(0);
}
function g3Ghost(r, on) {
  if (!!on === !!r.ghost) return;
  r.ghost = !!on;
  if (r.outl) for (const o of r.outl) o.visible = !r.ghost;
  if (r.model) { for (const m of r.meshes) { const c = m.userData.cols; m.material = Array.isArray(m.material) ? c.map(x => g3KitMat(x, r.ghost)) : g3KitMat(c[0], r.ghost); } return; }
  r.body.traverse(m => { if (!m.isMesh) return; const b0 = m.userData.base; m.material = r.ghost ? (G3.ghosts[b0.uuid] || (G3.ghosts[b0.uuid] = Object.assign(b0.clone(), { transparent: true, opacity: 0.3, depthWrite: false }))) : b0; });
}
/* A new moment starts from its own first frame: no pose, turn or speed carries over from the last one
   (a scorer still celebrating, a striker mid-kick). */
function g3FreshMen() {
  for (const r of G3.men.values()) {
    r.started = false; r.oneName = null; r.oneT = 0; r.loco = 'Idle'; r.px = null; r.psp = 0; r.stride = null; r.lastPhase = undefined;
    r.lx = 0; r.lz = 0; r.fresh = true; for (const n in r.lt) r.lt[n] = 0;
  }
}
/* list items: {key, x, y, vx, vy, phase, kit:[shirt,trim], skin, id, dk (signed dive 0..1), high, ring, fx, fy (point to face when idle),
   act (move name), actT (seconds into it), gk, cel, scorer, ghost}. adt: animation seconds this frame (0 while paused). */
function g3SyncMen(list, dt, adt = dt) {
  g3LoadModel();
  const seen = new Set();
  for (const it of list) {
    const sig = it.kit.join() + it.skin;
    let r = G3.men.get(it.key);
    if (r && (r.sig !== sig || (!r.model && G3.tpl))) { G3.scene.remove(r.g); r = null; }
    if (!r) {
      const pp = P(it.id), face = faceOf(it.id, pp?.age);
      const K = it.kit, number = M?.shirts?.[it.id];
      const shirt = [K[0], K[1], K[2], number].join('|');
      r = G3.tpl ? g3Model({ Shirt: shirt, Shorts: K[3] || K[1], Socks: K[4] || K[0], Trim: K[1], Skin: it.skin, Hair: face.hc, style: face.hair, Eyes: '#1a1a22', Boots: BOOTS[(it.id * 3) % BOOTS.length] }, g3BuildType(it.id))
        : g3Man(it.kit[0], it.kit[1], it.skin, face.hc);
      r.sig = sig; r.px = it.x; r.py = it.y; r.ph = 0; G3.men.set(it.key, r);
    }
    seen.add(it.key); r.g.visible = true;
    let vx = it.vx, vy = it.vy;
    if (r.px == null) { r.px = it.x; r.py = it.y; }
    if (vx == null) { vx = dt > 0 ? (it.x - r.px) / dt : 0; vy = dt > 0 ? (it.y - r.py) / dt : 0; r.ph += Math.hypot(vx, vy) * dt * 1.7; }
    const phase = it.phase != null ? it.phase : r.ph;
    r.px = it.x; r.py = it.y;
    r.g.position.set(it.x - 34, 0, it.y);
    const sp = Math.hypot(vx, vy);
    let want = r.yaw;
    if (it.dk) want = 0;
    else if (sp > 0.35) want = Math.atan2(vx, vy);
    else if (it.fx != null) want = Math.atan2(it.fx - it.x, it.fy - it.y);
    let d = want - r.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    // turn with a little weight: quick on the spot, wider at speed
    const fresh = r.fresh; r.fresh = false;
    const turn = fresh ? d : d * Math.min(1, dt * (sp > 4.5 ? 5.5 : 9));
    r.yaw += turn; r.g.rotation.y = r.yaw;
    if (r.lean) {
      const acc = dt > 0 && !fresh ? (sp - (r.psp || 0)) / dt : 0; r.psp = sp;
      const still = it.dk || it.cel || it.gk && sp < 1;
      const fx_ = still ? 0 : clamp(sp / 8, 0, 1) * 0.09 + clamp(acc * 0.012, -0.06, 0.08);
      const fz = still || fresh ? 0 : clamp(-(dt > 0 ? turn / dt : 0) * sp * 0.012, -0.19, 0.19);
      const k = Math.min(1, dt * 7); r.lx += (fx_ - r.lx) * k; r.lz += (fz - r.lz) * k;
      r.lean.rotation.set(r.lx, 0, r.lz);
    }
    if (r.model) g3Animate(r, it, sp, adt);
    else {
      const sw = clamp(sp / 6, 0, 1) * 0.85, s = Math.sin(phase);
      r.legL.rotation.x = s * sw; r.legR.rotation.x = -s * sw; r.armL.rotation.x = -s * sw * 0.8; r.armR.rotation.x = s * sw * 0.8;
      r.body.position.y = sp > 0.5 ? Math.abs(Math.cos(phase)) * 0.05 : 0;
      if (it.dk) { const k = Math.abs(it.dk); r.body.rotation.z = -Math.sign(it.dk) * k * 1.35; r.body.position.y = Math.sin(k * Math.PI * 0.8) * (it.high ? 0.65 : 0.25); r.armL.rotation.z = -k * 2.6; r.armR.rotation.z = k * 2.6; }
      else { r.body.rotation.z = 0; r.armL.rotation.z = 0; r.armR.rotation.z = 0; }
    }
    g3Ghost(r, it.ghost);
    r.ring.visible = !!it.ring; if (it.ring) r.ring.material = G3.ringMats[it.ring];
    if (r.team) { r.team.visible = !!it.disc && !!it.us && !it.ghost; if (it.disc) { r.team.material.color.set(it.disc); r.team.material.opacity = it.us ? 0.55 : 0.3; } }
  }
  for (const [k, r] of G3.men) if (!seen.has(k)) r.g.visible = false;
}
// Display only. The ball rolls ahead after each foot reaches forward.
// Fade the offset near a line so the visible crossing still matches the referee.
function g3Carry(b, r) {
  const c = b.owner, sp = Math.hypot(c.vx, c.vy);
  if (!r?.model || sp < 0.5 || c.gk || c.ownGk || r.oneName || r.stride == null) return b;
  const edge = Math.min(b.x, 68 - b.x, b.y, 105 - b.y);
  const strength = clamp((sp - 0.5) / 3, 0, 1) * clamp(edge / 0.85, 0, 1);
  const step = (2 * r.stride + 0.98) % 1;
  const roll = Math.sin(Math.PI * step);
  const lead = strength * (0.03 + 0.2 * roll * roll);
  const side = strength * 0.085 * Math.cos(2 * Math.PI * r.stride);
  return { x: b.x + (lead * c.vx + side * c.vy) / sp,
    y: b.y + (lead * c.vy - side * c.vx) / sp, z: b.z + 0.024 * strength * roll * roll };
}
function g3SyncBall(x, y, z, dt) {
  const b = G3.ball, lx = b.position.x, lz = b.position.z;
  b.position.set(x - 34, z + G3.BR, y);
  const dx = b.position.x - lx, dz = b.position.z - lz;
  if (Math.abs(dx) + Math.abs(dz) < 3) { b.rotation.x += dz / G3.BR; b.rotation.z -= dx / G3.BR; }
  const s = 0.55 * Math.max(0.35, 1 - z / 8);
  G3.ballSh.position.set(x - 34, 0.025, y); G3.ballSh.scale.set(s, 1, s);
}

/* ---------- camera ---------- */
function g3Base() {
  const b = H.ball;
  if (H.replay) { const f = g3Frame(), sd = H.shooter && H.shooter.x > 34 ? -1 : 1; return { x: f.b[0], y: Math.max(1, f.b[1]), z: 0.5, yaw: 1.95 * sd, pitch: 0.36, dist: 13 * TELE }; }
  if (H.cel) {
    const s = H.shooter || H.ents[0];
    const t = clamp((H.cel.t-0.45)/1.9,0,1), wide = t*t*(3-2*t);
    return { x: s.x, y: s.y+wide, z: 1, yaw: Math.PI - 0.85*Math.sign(H.cel.x-34 || 1),
      pitch: 0.22+0.12*wide, dist: (8+7*wide)*TELE };
  }
  if (H.kind === 'corner') return { x: 34 + (H.cornerX - 34) * 0.12 + (b.x - H.cornerX) * 0.3, y: 7 + b.y * 0.3, z: 0, yaw: -Math.sign(H.cornerX - 34) * 0.5, pitch: 0.78, dist: 30 * TELE };
  if (H.kind === 'pen' && !H.rebound) return { x: 34, y: 6, z: 0.5, yaw: 0.12, pitch: 0.52, dist: 19 * TELE };
  /* open play (and free-kicks once taken): the broadcast view. High in the stand to one side, attack running up
     the screen towards the far goal, about half the pitch in view. It pans gently after the ball, keeps a little
     more space ahead of it than behind, and moves in a touch as play reaches the box. */
  let far = 0; for (const e of H.ents) if (!e.ownGk && !e.gk) far = Math.max(far, Math.min(36, Math.hypot(e.x - b.x, e.y - b.y)));
  const near = b.y < 20 ? 0.82 : b.y < 30 ? 0.92 : 1;
  const dist = clamp(56 + far * 0.75, 62, 82) * near * (H.kind === 'fk' ? 0.9 : 1);
  return { x: b.x, y: b.y, z: 0, yaw: 1.15, pitch: 0.74, dist: dist * 1.08 };
}
function g3ShotPose() {
  const b = H.setPieceOrigin || H.ball, dx = b.x - 34, dy = b.y, n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n;
  const pos = new THREE.Vector3(b.x + ux * 1.0 - 34, 0.62, b.y + uy * 1.0);
  const D = n + 1, look = new THREE.Vector3(0, 0.62 - Math.tan(0.16) * D, 0);
  return { pos, look };
}
function g3View(dt, snap) {
  const v = g3Base(), u = H.cel && !H.replay ? { yaw:0, pitch:0, zoom:1 } : G3.user, k = snap ? 1 : 1 - Math.exp(-dt * 5), c = G3.cs || (G3.cs = { ...v });
  // the situation's view eases in; the player's own rotation and zoom apply at once
  const kp = snap ? 1 : 1 - Math.exp(-dt * 2.4);
  if (snap) Object.assign(c, v); else for (const key of ['x', 'y', 'z', 'yaw', 'pitch', 'dist']) c[key] += (v[key] - c[key]) * (key === 'x' || key === 'y' || key === 'z' ? kp : k);
  const fx = G3.fx || (G3.fx = { push: 0, shake: 0, flash: 0 });
  fx.push = Math.max(0, fx.push - dt * 1.4); fx.shake = Math.max(0, fx.shake - dt * 1.6); fx.flash = Math.max(0, fx.flash - dt * 2.6);
  const yaw = c.yaw + u.yaw, pitch = clamp(c.pitch + u.pitch, 0.08, 1.42), dist = c.dist * u.zoom * (1 - 0.16 * Math.sin(Math.min(1, fx.push) * Math.PI / 2));
  const look = new THREE.Vector3(c.x - 34, c.z, c.y);
  const pos = new THREE.Vector3(look.x + Math.sin(yaw) * Math.cos(pitch) * dist, look.y + Math.sin(pitch) * dist, look.z + Math.cos(yaw) * Math.cos(pitch) * dist);
  g3StandClamp(pos, look);
  const want = MO && MO.type === 'hl' && g3ShotCam() ? 1 : 0;
  G3.sk = snap ? want : G3.sk + (want - G3.sk) * (1 - Math.exp(-dt * 2.6));
  if (G3.sk > 0.002 && H) {
    const s = g3ShotPose(), e = G3.sk * G3.sk * (3 - 2 * G3.sk);
    pos.lerp(s.pos, e); look.lerp(s.look, e);
  }
  // the over-the-ball set-piece view keeps its wide lens
  const fov = G3.FOV + (G3_WIDE - G3.FOV) * (G3.sk > 0.002 ? G3.sk * G3.sk * (3 - 2 * G3.sk) : 0);
  if (Math.abs(G3.cam.fov - fov) > 0.01) { G3.cam.fov = fov; G3.cam.updateProjectionMatrix(); }
  if (fx.shake > 0) { const a = fx.shake * fx.shake * 0.35, t = performance.now() / 1000; pos.x += Math.sin(t * 53) * a; pos.y += Math.sin(t * 61 + 1) * a * 0.7; look.x += Math.sin(t * 47 + 2) * a * 0.5; }
  // Remove the shelter in the foreground when the camera moves behind it.
  for (const bench of G3.dugouts) bench.visible = pos.x < 37.7 || pos.y > 2.5 + (pos.x - 37.7) * 0.7;
  G3.cam.position.copy(pos); G3.cam.lookAt(look); G3.cam.updateMatrixWorld();
  if (G3.sun) { G3.sun.target.position.copy(look); G3.sun.position.copy(look).add(G3.lightOffset); G3.sun.target.updateMatrixWorld(); }
}
function g3proj(x, y, z) {
  const v = G3.v.set(x - 34, z, y).applyMatrix4(G3.cam.matrixWorldInverse);
  if (v.z > -0.25) return null;
  const f = (CH / 2) / Math.tan(G3.cam.fov * Math.PI / 360), d = -v.z;
  return [CW / 2 + v.x * f / d, CH / 2 - v.y * f / d, f / d];
}
function g3un(X, Y, kind) {
  G3.nd.set(X / CW * 2 - 1, -(Y / CH * 2 - 1));
  G3.ray.setFromCamera(G3.nd, G3.cam);
  const o = G3.ray.ray.origin, d = G3.ray.ray.direction;
  if (kind === 'g') { if (d.y >= -1e-4) return null; const t = -o.y / d.y; return { x: o.x + d.x * t + 34, y: o.z + d.z * t, t }; }
  const t = Math.abs(d.z) < 1e-5 ? -1 : -o.z / d.z;
  if (t < 0) return { x: -99, z: -99, t: Infinity };
  return { x: o.x + d.x * t + 34, z: o.y + d.y * t, t };
}
function g3Orbit(dx, dy) { const u = G3.user; u.yaw = (u.yaw - dx * 0.0065) % (Math.PI * 2); u.pitch = clamp(u.pitch + dy * 0.004, -0.55, 0.8); }
function g3Zoom(f) { G3.user.zoom = clamp(G3.user.zoom * f, 0.4, 2.2); g3Save(); }
function g3CamAct(v) {
  const u = G3.user;
  if (v === 'left') u.yaw -= 0.45; else if (v === 'right') u.yaw += 0.45; else if (v === 'in') u.zoom = clamp(u.zoom / 1.2, 0.4, 2.2); else if (v === 'out') u.zoom = clamp(u.zoom * 1.2, 0.4, 2.2); else if (v === 'reset') { u.yaw = 0; u.pitch = 0; u.zoom = 1; }
  g3Save();
}
function g3Pinch() { const p = [...G3.touches.values()]; return { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2, d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) }; }
/* right / middle mouse drag orbits; wheel zooms; two fingers orbit and pinch. Returns true when the event was a camera gesture. */
function g3Gesture(t, e) {
  if (!G3.active) { G3.touches.clear(); G3.pinch = null; G3.gest = false; return false; }
  if (e.pointerType === 'mouse') {
    if (t === 'down' && (e.button === 1 || e.button === 2)) { e.preventDefault(); G3.drag = { x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } return true; }
    if (!G3.drag) return false;
    if (t === 'move') { g3Orbit(e.clientX - G3.drag.x, e.clientY - G3.drag.y); G3.drag = { x: e.clientX, y: e.clientY }; }
    else if (t === 'up') { G3.drag = null; g3Save(); }
    return true;
  }
  const T = G3.touches;
  if (t === 'down') {
    T.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (T.size >= 2) { if (H) H.ptr = null; G3.pinch = g3Pinch(); G3.gest = true; return true; }
    return G3.gest;
  }
  if (t === 'move') {
    const prev = T.get(e.pointerId);
    if (!prev) return G3.gest;
    if (T.size === 1 && !G3.pinch && (prev.orbit || H?.ptr?.mode === 'orbit')) {
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      if (!prev.orbit && Math.hypot(dx, dy) < 8) return true;
      H.ptr = null;
      G3.gest = true;
      g3Orbit(dx, dy);
      T.set(e.pointerId, { x: e.clientX, y: e.clientY, orbit: true });
      return true;
    }
    T.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (T.size >= 2 && G3.pinch) { const p = g3Pinch(); g3Orbit((p.x - G3.pinch.x) * 1.3, (p.y - G3.pinch.y) * 1.3); if (p.d > 20 && G3.pinch.d > 20) G3.user.zoom = clamp(G3.user.zoom * G3.pinch.d / p.d, 0.4, 2.2); G3.pinch = p; }
    return G3.gest;
  }
  if (t === 'up') {
    const was = G3.gest; T.delete(e.pointerId);
    if (T.size < 2) G3.pinch = null;
    if (!T.size) { if (was) g3Save(); G3.gest = false; }
    return was;
  }
  return G3.gest;
}
document.addEventListener('keydown', e => {
  if (H && H.aim && e.key === 'Escape') { H.aim = null; H.ptr = null; if (M?.practice?.guided) guideShotTip(); e.preventDefault(); return; }
  if (MO && MO.type === 'rep' && (e.key === 'Escape' || e.key === ' ')) { oppRepEnd(); e.preventDefault(); return; }
  if (!G3.active || !MO || (e.target && e.target.matches && e.target.matches('input,textarea,select'))) return;
  const k = e.key.toLowerCase(), m = { q: 'left', e: 'right', '+': 'in', '=': 'in', '-': 'out', r: 'reset' }[k];
  if (m) { g3CamAct(m); e.preventDefault(); }
});

/* ---------- replay and celebration ---------- */
function g3Frame() {
  const R = H.rec, i = clamp(H.replay.i, 0, R.length - 1), a = R[Math.floor(i)], b = R[Math.min(R.length - 1, Math.floor(i) + 1)], f = i - Math.floor(i);
  const L = (p, q) => p + (q - p) * f;
  return { b: a.b.map((v, j) => L(v, b.b[j])), e: a.e.map((r, j) => r.map((v, k) => L(v, b.e[j][k]))) };
}
function g3Replay() {
  if (!H || !H.cel || !H.rec || H.goalFrame == null) return;
  const gf = H.goalFrame;
  H.replay = { arrive: gf, i: Math.max(0, gf - 140), end: Math.min(H.rec.length - 1, gf + 40), slow: [strikeFrame(H.rec, gf) - 3, gf + 6] };
  H.cel.t = 0;
  const el = document.getElementById('hlcel'); if (el) el.classList.add('rp');
}
const GOAL_HOW = ['gør det færdigt', 'banker den ind', 'vælger sit hjørne', 'fyrer den ind', 'overlister målmanden'];
function g3Celebrate() {
  const sh = H.shooter, ast = H.assist;
  // Give the scorer a stopping point so the knee slide can start before replay.
  const s = sh || H.ents[0];
  H.cel = { t: 0, x: clamp(s.x + (s.x < 34 ? -4 : 4), 2, 66), y: Math.max(3, s.y-1) };
  if (sh) { goal('u', sh.id, ast && ast !== sh.id ? ast : null, H.res.carried ? 'løber bolden i mål' : pick(GOAL_HOW), true); H.res.counted = true; H.res.txt0 = scoreText(); }
  const fl = document.getElementById('mflash'); if (fl) fl.classList.remove('on');
  g3Confetti(kit(true));
  const w = cv && cv.parentElement; if (!w) return;
  let el = document.getElementById('hlcel'); if (!el) { el = document.createElement('div'); el.id = 'hlcel'; w.appendChild(el); }
  const as = ast && ast !== (sh && sh.id) && P(ast) ? `<span>Assist: ${esc(pname(P(ast)))}</span>` : '';
  el.className = 'celebration';
  el.innerHTML = `<div class="celban hl"><b>MÅL!</b><i>${esc(scoreText())}</i></div>
    <div class="celinfo">${sh ? `<b>${esc(pname(sh.p))} ${clockMin()}′</b>` : ''}<span>${Math.max(1, Math.round(H.shotDist || 11))} m</span>${as}</div>
    ${H.grade ? `<div class="celgrade ${H.grade}"><b>${GRADE_N[H.grade][0]}</b>${H.goalCh ? `<span>${H.grade === 'perfect' ? '✓' : '✗'} ${esc(H.goalCh.t)}</span>` : ''}${H.cardWon ? `<span>+1 ${esc(ATTR_N[H.cardWon])}-kort</span>` : ''}</div>` : ''}
    <div class="celbtn"><button class="btn" data-act="hlreplay">Se igen</button><button class="btn go" data-act="hlcont">Fortsæt</button></div>`;
}
function g3EndCel() { const el = document.getElementById('hlcel'); if (el) el.remove(); if (G3.cf) { G3.cf.visible = false; G3.cfP = []; } }
function g3Confetti(k) {
  const cols = [k[0], k[1], '#ffffff', k[0]].map(c => new THREE.Color(c)), P_ = [];
  for (let i = 0; i < G3.cf.count; i++) {
    const side = i % 2 ? GL : GR, burst = i < 240;
    P_.push(burst ? { x: side + rf(-0.3, 0.3), y: rf(-0.5, 0.5), z: rf(0, 0.4), vx: rf(-2.5, 2.5) + (side < 34 ? -1 : 1), vy: rf(1.5, 6), vz: rf(8, 14), r: rf(0, 6), w: rf(2, 7), d: rnd() * 0.7 }
      : { x: rf(14, 54), y: rf(0, 22), z: rf(9, 18), vx: rf(-1, 1), vy: rf(-1, 1), vz: rf(-1.5, -0.5), r: rf(0, 6), w: rf(2, 7), d: rf(0, 2.5) });
    G3.cf.setColorAt(i, cols[i % cols.length]);
  }
  G3.cf.instanceColor.needsUpdate = true; G3.cfP = P_; G3.cf.visible = true;
}
function g3StepConfetti(dt) {
  if (!G3.cf.visible) return;
  const o = G3.dummy || (G3.dummy = new THREE.Object3D());
  G3.cfP.forEach((p, i) => {
    if (p.d > 0) { p.d -= dt; o.position.set(0, -50, 0); o.updateMatrix(); G3.cf.setMatrixAt(i, o.matrix); return; }
    if (p.z > 0.02) {
      p.vz = Math.max(p.vz - 9.8 * dt, -1.3); p.vx *= Math.pow(0.4, dt); p.vy *= Math.pow(0.4, dt);
      p.x += (p.vx + Math.sin(p.r * 3) * 0.6) * dt; p.y += p.vy * dt; p.z = Math.max(0.02, p.z + p.vz * dt); p.r += p.w * dt;
      o.rotation.set(p.r, p.r * 0.7, p.r * 0.3);
    } else o.rotation.set(-Math.PI / 2, 0, p.r);
    o.position.set(p.x - 34, p.z, p.y); o.updateMatrix(); G3.cf.setMatrixAt(i, o.matrix);
  });
  G3.cf.instanceMatrix.needsUpdate = true;
}

/* ---------- drawing a highlight ---------- */
function g3Dt() { const n = performance.now(), d = G3.last ? Math.min(0.05, (n - G3.last) / 1000) : 0.016; G3.last = n; return d; }
function g3RenderHL() {
  if (!cx || !H) return;
  g3On(); g3Prep();
  const dt = g3Dt(), snap = G3.lastScene !== H; G3.lastScene = H;
  if (snap) { G3.sk = 0; G3.cs = null; g3FreshMen(); }
  const mine = kit(true), opp = kit(false), b = H.ball;
  if (H.replay) { const sl = H.replay.slow, si = H.replay.i; H.replay.i += dt * 30 * 1.2 * (sl && si > sl[0] && si < sl[1] ? 0.4 : 1); if (H.replay.i >= H.replay.end) { H.replay = null; const el = document.getElementById('hlcel'); if (el) el.classList.remove('rp'); } }
  const f = H.replay ? g3Frame() : null;
  g3View(dt, snap);
  const aim = H.ptr && H.ptr.down ? { x: H.ptr.x, y: H.ptr.y, live: true } : H.hover;
  const pm = H.ptr && H.ptr.down ? H.ptr.mode : 'free';
  const tgt = pm === 'mate' ? { mode: 'mate', mate: H.ptr.ent } : pm === 'sling' || H.aim ? (() => { const pl = H.aim ? kickPlan(H.aim.u, H.aim.ct) : slingPlan(H.ptr); return pl && pl.mate ? { mode: 'mate', mate: pl.mate } : null; })() : aim && !H.over && !f ? screenTarget(aim.x, aim.y) : null;
  const bx = f ? f.b[0] : b.x, by = f ? f.b[1] : b.y, bz = f ? f.b[2] : b.z;
  const hideTaker = !f && G3.sk > 0.35 && g3ShotCam();
  const list = H.all.filter(e => !(hideTaker && e === b.owner)).map(e => { const i = H.all.indexOf(e);
    const r = f ? f.e[i] : null, own = !f && e === b.owner;
    return {
      key: e.id, id: e.id, x: r ? r[0] : e.x, y: r ? r[1] : e.y, vx: r ? r[2] : H.paused ? 0 : e.vx, vy: r ? r[3] : H.paused ? 0 : e.vy, phase: r ? r[4] : e.phase,
      dk: r ? r[5] : e.dive ? e.dive.k * e.dive.side : 0, high: r ? r[6] : e.dive && e.dive.high,
      act: r ? (r[7] >= 0 ? ACTS[r[7]] : null) : e.act ? e.act.n : null, actT: r ? r[8] : e.act ? H.t - e.act.t : null,
      disc: e.gk || e.ownGk ? null : ((e.side === 'a') !== !!H.opp ? mine[0] : opp[0]), us: (e.side === 'a') !== !!H.opp,
      gk: !!(e.gk || e.ownGk), cel: !f && !!H.cel && e.side === 'a', scorer: !f && !!H.cel && e === H.shooter,
      kit: e.gk ? gkKit(!!H.opp) : e.ownGk ? gkKit(true) : (e.side === 'a') !== !!H.opp ? mine : opp, skin: e.skin, fx: bx, fy: by, ghost: hideTaker && e.wall,
      ring: f || H.cel ? null : own && e.side === 'a' ? 'car' : tgt && tgt.mode === 'mate' && tgt.mate === e ? 'tgt' : H.queued && H.kick && H.kick.to === e ? 'q' : null
    };
  });
  g3SyncMen(list, dt, f ? dt * 1.2 : dt * (H.sc == null ? 1 : H.sc));
  if (!f && b.owner && !H.wait && !H.over && !H.windup) {
    const touch = g3Carry(b, G3.men.get(b.owner.id));
    g3SyncBall(touch.x, touch.y, touch.z, dt);
  } else g3SyncBall(bx, by, bz, dt);
  const c = b.owner, showRange = !f && !H.over && !H.wait && c && c.side === 'a';
  G3.range.visible = !!showRange; if (showRange) G3.range.position.set(c.x - 34, 0.03, c.y);
  g3StepConfetti(dt); g3StepNet(dt, snap, !!f, !!f || H.res?.kind === 'goal', bx, by, bz); g3StepCrowd(dt, snap); g3StepWeather(f ? dt : dt * (H.sc == null ? 1 : H.sc));
  G3.r.render(G3.scene, G3.cam);
  // ---- overlay ----
  cx.clearRect(0, 0, CW, CH); g3ArrowsReset();
  g3Vignette(); g3Trail(bx, by, bz, !f);
  if (f) { g3Tag('GENUDSENDELSE', '#ff5a36'); return; }
  if (H.cel) return;
  if (H.kind === 'open' && H.ptr && H.ptr.down && c) {
    const ol = offsideLine(); cx.strokeStyle = 'rgba(255,210,63,.6)'; cx.setLineDash([6, 6]); cx.lineWidth = 1.5; cx.beginPath(); let st = false;
    for (let x = 0; x <= 68; x += 4) { const p = proj(x, ol, 0); if (!p) { st = false; continue; } st ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1]); st = true; }
    cx.stroke(); cx.setLineDash([]);
  }
  if (H.dribT && c && c.side === 'a' && (!(aim && aim.live) || H.ptr?.drib)) g3Arrow(c, H.dribT, '#46e07a', 'Dribling');
  // names only where they matter: the man on the ball, the one you are aiming at, and the one the ball is going to
  const named = new Set([c, tgt && tgt.mate, H.kick && H.kick.to, H.ptr && H.ptr.down && H.ptr.mode === 'mate' ? H.ptr.ent : null]);
  for (const e of H.all) {
    if (e.gk || e.ownGk || !named.has(e)) continue;
    const p = proj(e.x, e.y, 2.6); if (!p || p[0] < -20 || p[0] > CW + 20) continue;
    const fs = clamp(p[2] * 0.42, 11, 15) * G3.us;
    cx.font = `600 ${fs}px Barlow, system-ui, sans-serif`; cx.textAlign = 'center';
    cx.lineWidth = 3; cx.strokeStyle = 'rgba(0,0,0,.55)'; cx.strokeText(e.p.ln, p[0], p[1]);
    cx.fillStyle = e === c ? '#ffd23f' : e.off && aim && aim.live ? '#ffb3a6' : '#fff'; cx.fillText(e.p.ln, p[0], p[1]);
  }
  for (const a of H.ents) {
    if (a.side !== 'a' || a === c) continue;
    const em = edgeMark(a); if (!em) continue;
    const left = em[0] < CW / 2, sel = tgt && tgt.mate === a;
    cx.fillStyle = sel ? '#ffffff' : mine[0]; cx.strokeStyle = sel ? mine[0] : '#fff'; cx.lineWidth = 2;
    cx.beginPath(); cx.moveTo(em[0] + (left ? -14 : 14), em[1]); cx.lineTo(em[0] + (left ? 8 : -8), em[1] - 13); cx.lineTo(em[0] + (left ? 8 : -8), em[1] + 13); cx.closePath(); cx.fill(); cx.stroke();
    cx.font = `600 ${13 * G3.us}px Barlow, sans-serif`; cx.textAlign = left ? 'left' : 'right'; cx.lineWidth = 3; cx.strokeStyle = 'rgba(0,0,0,.5)'; cx.strokeText(a.p.ln, em[0] + (left ? 12 : -12), em[1] + 18 + 10 * G3.us); cx.fillStyle = '#fff'; cx.fillText(a.p.ln, em[0] + (left ? 12 : -12), em[1] + 18 + 10 * G3.us);
  }
  if (tgt && !H.ptr) drawAim(tgt);
  drawControls();
  g3Hud();
}
/* aim arrows: real 3D arrows in the scene (lit, with a shadow), so they keep their direction when you turn the
   camera. A shot's arrow rises to the spot in the goal mouth it is aimed at. A small pool, reset every frame. */
G3.arrows = []; G3.arrN = 0;
function g3ArrowCol(col) {
  const m = /rgba?\(([^)]+)\)/.exec(col);
  if (!m) return { c: col, a: 1 };
  const v = m[1].split(',').map(Number);
  return { c: `rgb(${v[0]},${v[1]},${v[2]})`, a: v[3] == null ? 1 : v[3] };
}
function g3ArrowMesh() {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhongMaterial({ color: '#fff', emissive: '#fff', emissiveIntensity: 0.4, shininess: 30, transparent: true, side: THREE.DoubleSide });
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
  // the head: a flat triangular prism, base across x at z = 0, tip at z = 1, thickness along y (unit sizes, scaled)
  const L = [-0.5, -0.5, 0], R = [0.5, -0.5, 0], T = [0, -0.5, 1], L2 = [-0.5, 0.5, 0], R2 = [0.5, 0.5, 0], T2 = [0, 0.5, 1];
  const tris = [[L, T, R], [L2, R2, T2], [L, R, R2], [L, R2, L2], [R, T, T2], [R, T2, R2], [T, L, L2], [T, L2, T2]];
  const hg = new THREE.BufferGeometry();
  hg.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(2), 3)); hg.computeVertexNormals();
  const head = new THREE.Mesh(hg, mat);
  for (const m of [shaft, head]) { m.castShadow = true; g.add(m); }
  g.userData = { shaft, head, mat }; g.visible = false; G3.scene.add(g);
  return g;
}
function g3ArrowsReset() { for (const a of G3.arrows) a.visible = false; G3.arrN = 0; if (G3.carrow) G3.carrow.visible = false; }
/* a bent arrow along the ball's predicted flight (pts: [x, y, z] in pitch metres), so a curled or lifted kick shows
   its bend in the arrow itself. A ribbon rebuilt each frame, with the straight arrow's head on the end. */
function g3CurveArrow(pts, col) {
  if (pts.length < 3) return;
  if (!G3.active || !G3.scene) return g3CurveArrow2D(pts, col);
  const V = q => new THREE.Vector3(q[0] - 34, Math.max(0.3, q[2] + 0.25), q[1]);
  const n = pts.length, step = Math.max(1, Math.floor(n / 24)), vs = [];
  for (let i = 0; i < n; i += step) vs.push(V(pts[i]));
  if (vs.length < 2) return;
  const k = clamp(G3.cam.position.distanceTo(vs[0]) / 55, 0.6, 1.9), hl = 1.7 * k;
  // stop the tube where the head starts
  const end = V(pts[n - 1]); let back = 0, j = vs.length - 1;
  while (j > 0 && back < hl) { back += vs[j].distanceTo(vs[j - 1]); j--; }
  const body = vs.slice(0, Math.max(2, j + 1)), base = body[body.length - 1];
  if (body[0].distanceTo(end) < 1.5) return;
  let g = G3.carrow;
  if (!g) {
    const mat = new THREE.MeshPhongMaterial({ color: '#fff', emissive: '#fff', emissiveIntensity: 0.4, shininess: 30, transparent: true, side: THREE.DoubleSide });
    const head = g3ArrowMesh().userData.head.clone(); head.material = mat;
    g = G3.carrow = new THREE.Group(); g.add(head); g.userData = { head, mat, tube: null };
  }
  if (g.parent !== G3.scene) G3.scene.add(g);
  const { head, mat } = g.userData, cc = g3ArrowCol(col);
  mat.color.set(cc.c); mat.emissive.set(cc.c); mat.opacity = cc.a; mat.depthWrite = cc.a > 0.9;
  // the shaft: a flat ribbon, as wide as the straight arrow's, lying across the line of flight
  if (g.userData.tube) { g.remove(g.userData.tube); g.userData.tube.geometry.dispose(); }
  const w = 0.28 * k, pos = [], idx = [], up = new THREE.Vector3(0, 1, 0);
  body.forEach((v, i) => {
    const t = body[Math.min(i + 1, body.length - 1)].clone().sub(body[Math.max(i - 1, 0)]).normalize();
    const side = new THREE.Vector3().crossVectors(t, up); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize().multiplyScalar(w);
    pos.push(v.x + side.x, v.y + side.y, v.z + side.z, v.x - side.x, v.y - side.y, v.z - side.z);
    if (i) { const q = i * 2; idx.push(q - 2, q - 1, q, q - 1, q + 1, q); }
  });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const tube = new THREE.Mesh(geo, mat);
  tube.castShadow = true; g.add(tube); g.userData.tube = tube;
  head.scale.set(1.5 * k, 0.24 * k, Math.max(0.3, base.distanceTo(end))); head.position.copy(base); head.lookAt(end);
  g.visible = true;
}
function g3CurveArrow2D(pts, col) {
  const P = pts.map(q => proj(q[0], q[1], q[2] + 0.05)).filter(Boolean); if (P.length < 2) return;
  const b = P[P.length - 1], a = P[Math.max(0, P.length - 4)], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), s0 = 14;
  cx.strokeStyle = col; cx.fillStyle = col; cx.lineWidth = 5; cx.lineCap = 'round'; cx.lineJoin = 'round';
  cx.beginPath(); P.slice(0, -1).forEach((p, i) => (i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1])));
  cx.lineTo(b[0] - Math.cos(ang) * s0, b[1] - Math.sin(ang) * s0); cx.stroke(); cx.lineCap = 'butt'; cx.lineJoin = 'miter';
  cx.beginPath(); cx.moveTo(b[0], b[1]); cx.lineTo(b[0] - Math.cos(ang - 0.5) * s0 * 1.3, b[1] - Math.sin(ang - 0.5) * s0 * 1.3); cx.lineTo(b[0] - Math.cos(ang + 0.5) * s0 * 1.3, b[1] - Math.sin(ang + 0.5) * s0 * 1.3); cx.closePath(); cx.fill();
}
function g3Arrow(from, to, col, label) {
  if (!G3.active || !G3.scene) return g3Arrow2D(from, to, col, label);
  const z0 = Math.max(0.35, from.z || 0), z1 = to.z != null ? Math.max(0.3, to.z) : 0.35;
  const A = new THREE.Vector3(from.x - 34, z0, from.y), B = new THREE.Vector3(to.x - 34, z1, to.y);
  const dir = B.clone().sub(A), L0 = dir.length(); if (L0 < 1.2) return;
  dir.divideScalar(L0);
  // sized for the camera: the further away it is, the bigger, so it reads the same on screen
  const k = clamp(G3.cam.position.distanceTo(A) / 55, 0.6, 1.9);
  const start = A.clone().addScaledVector(dir, Math.min(0.7, L0 * 0.2)), L = L0 - Math.min(0.7, L0 * 0.2);
  const hl = Math.min(1.7 * k, L * 0.6), hw = 1.5 * k, sw = 0.55 * k, th = 0.24 * k;
  const g = G3.arrows[G3.arrN] || (G3.arrows[G3.arrN] = g3ArrowMesh()); G3.arrN++;
  const { shaft, head, mat } = g.userData, cc = g3ArrowCol(col);
  mat.color.set(cc.c); mat.emissive.set(cc.c); mat.opacity = cc.a; mat.depthWrite = cc.a > 0.9;
  g.position.copy(start); g.lookAt(B);
  const ls = Math.max(0.01, L - hl);
  shaft.scale.set(sw, th, ls); shaft.position.set(0, 0, ls / 2);
  head.scale.set(hw, th, hl); head.position.set(0, 0, ls);
  g.visible = true;
  if (label) {
    const b = proj(to.x, to.y, z1); if (!b) return;
    const u = G3.us; cx.font = `700 ${14 * u}px Barlow, sans-serif`; cx.textAlign = 'center';
    const w = cx.measureText(label).width + 14; cx.fillStyle = 'rgba(6,18,12,.78)'; cx.fillRect(b[0] - w / 2, b[1] + 10, w, 22 * u);
    cx.fillStyle = '#fff'; cx.fillText(label, b[0], b[1] + 10 + 16 * u);
  }
}
function g3Arrow2D(from, to, col, label) {
  const a = proj(from.x, from.y, 0.05), b = proj(to.x, to.y, 0.05); if (!a || !b) return;
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 8) return;
  const s0 = 14;
  cx.strokeStyle = col; cx.fillStyle = col; cx.lineWidth = 5; cx.lineCap = 'round';
  cx.beginPath(); cx.moveTo(a[0] + Math.cos(ang) * 10, a[1] + Math.sin(ang) * 10); cx.lineTo(b[0] - Math.cos(ang) * s0, b[1] - Math.sin(ang) * s0); cx.stroke(); cx.lineCap = 'butt';
  cx.beginPath(); cx.moveTo(b[0], b[1]); cx.lineTo(b[0] - Math.cos(ang - 0.5) * s0 * 1.3, b[1] - Math.sin(ang - 0.5) * s0 * 1.3); cx.lineTo(b[0] - Math.cos(ang + 0.5) * s0 * 1.3, b[1] - Math.sin(ang + 0.5) * s0 * 1.3); cx.closePath(); cx.fill();
  if (label) { const u = G3.us; cx.font = `700 ${14 * u}px Barlow, sans-serif`; cx.textAlign = 'center'; const w = cx.measureText(label).width + 14; cx.fillStyle = 'rgba(6,18,12,.78)'; cx.fillRect(b[0] - w / 2, b[1] + 10, w, 22 * u); cx.fillStyle = col; cx.fillText(label, b[0], b[1] + 10 + 16 * u); }
}
function g3Tag(t, col) { const u = G3.us; cx.font = `800 ${22 * u}px "Barlow Condensed", sans-serif`; cx.textAlign = 'left'; const w = cx.measureText(t).width + 20; cx.fillStyle = col; cx.fillRect(12, 12, w, 30 * u); cx.fillStyle = '#fff'; cx.fillText(t, 22, 12 + 23 * u); }
function g3Hud() {
  g3Tag({ open: 'ÅBENT SPIL', fk: 'FRISPARK', corner: 'HJØRNESPARK', pen: 'STRAFFESPARK' }[H.kind] || '', 'rgba(6,18,12,.78)');
  if (H.goalCh && !H.over) { const u = G3.us, t = '★ ' + H.goalCh.t; cx.font = `700 ${14 * u}px Barlow, sans-serif`; cx.textAlign = 'left'; const w = cx.measureText(t).width + 18, y = 12 + 34 * u + (H.paused ? 26 * u : 0); cx.fillStyle = 'rgba(255,210,63,.92)'; cx.fillRect(12, y, w, 24 * u); cx.fillStyle = '#10201a'; cx.fillText(t, 21, y + 17 * u); }
  if (!H.wait && !H.over && H.kind === 'open') {
    const left = clamp((H.limit - H.t) / 9, 0, 1);
    cx.fillStyle = 'rgba(0,0,0,.35)'; cx.fillRect(CW - 176, 14, 162, 10);
    cx.fillStyle = left < 0.3 ? '#ff5a36' : '#ffd23f'; cx.fillRect(CW - 175, 15, 160 * left, 8);
  }
  if (H.paused) { const y = 12 + 50 * G3.us, t = 'PAUSE · DIT TRÆK'; cx.textAlign = 'left'; cx.font = `700 ${15 * G3.us}px Barlow, sans-serif`; cx.lineWidth = 3; cx.strokeStyle = 'rgba(0,0,0,.5)'; cx.strokeText(t, 14, y); cx.fillStyle = '#fff'; cx.fillText(t, 14, y); }
  if (((H.ptr && H.ptr.down && !H.ptr.drib) || H.aim) && !H.over) { const y = 30 + 14 * G3.us; cx.textAlign = 'center'; cx.font = `700 ${15 * G3.us}px Barlow, sans-serif`; cx.lineWidth = 3; cx.strokeStyle = 'rgba(0,0,0,.5)'; cx.strokeText('TIDEN STÅR STILLE', CW / 2, y); cx.fillStyle = '#ffd23f'; cx.fillText('TIDEN STÅR STILLE', CW / 2, y); }
  if (H.over && H.banner && H.res.kind !== 'goal') {
    cx.font = '800 56px "Barlow Condensed", Barlow, sans-serif'; cx.textAlign = 'center';
    cx.lineWidth = 8; cx.strokeStyle = 'rgba(0,0,0,.55)'; cx.strokeText(H.banner, CW / 2, CH / 2 - 30); cx.fillStyle = '#fff'; cx.fillText(H.banner, CW / 2, CH / 2 - 30);
    if (H.grade) { const [g, col] = GRADE_N[H.grade]; cx.font = '800 26px "Barlow Condensed", Barlow, sans-serif'; cx.lineWidth = 6; cx.strokeText(g, CW / 2, CH / 2 + 4); cx.fillStyle = col; cx.fillText(g, CW / 2, CH / 2 + 4); }
  }
}

/* ---------- defensive moments and penalties against ---------- */

/* ---------- effects: strike push, goal and save shake, net bulge, ball trail ---------- */
function g3Fx(kind) {
  if (!G3.ok) return;
  const fx = G3.fx || (G3.fx = { push: 0, shake: 0, flash: 0 });
  if (kind === 'strike') fx.push = 1;
  if (kind === 'goal') fx.shake = 1;
  if (kind === 'save') { fx.shake = 0.6; fx.flash = 1; }
  if (kind === 'wood') { fx.shake = 0.5; }
}
function g3StepNet(dt, snap, replay, scored, x, y, z) {
  const net = G3.net;
  if (!net) return;
  const { pos, rest, count } = net;
  if (snap || net.replay !== replay) {
    if (net.hit) { pos.array.set(rest); pos.needsUpdate = true; }
    net.replay = replay; net.hit = null; net.struck = false;
  }
  // Recorded highlights can stop at 1.6 m depth. Live shots use ballStep's sloping back.
  if (!net.struck && scored && -y >= Math.min(replay ? 1.6 : 1.9, 1.9 - z * 0.2) - 0.09) {
    net.struck = true;
    net.hit = { t: 0, x: clamp(x - 34, -3.4, 3.4), h: clamp(z + G3.BR, 0.25, BAR - 0.25) };
  }
  const hit = net.hit;
  if (!hit) return;
  hit.t += dt;
  if (hit.t >= 1.25) {
    pos.array.set(rest); net.hit = null;
  } else {
    for (let i = 0; i < count; i++) {
      const px = rest[i * 3], h = rest[i * 3 + 1];
      const edge = clamp(Math.min((GR - GL) / 2 - Math.abs(px), h, BAR - h) / 0.42, 0, 1);
      if (!edge) continue;
      const d = Math.hypot(px - hit.x, h - hit.h);
      const t = Math.max(0, hit.t - d * 0.063);
      const ripple = 0.76 * edge * Math.exp(-4.8 * t - 1.05 * d) * Math.sin(17 * t);
      pos.setZ(i, rest[i * 3 + 2] - ripple);
    }
  }
  pos.needsUpdate = true;
}
function g3Trail(bx, by, bz, live) {
  const T = G3.trail, b = H && H.ball, sp = b && !b.owner ? Math.hypot(b.vx, b.vy, b.vz) : 0;
  if (live && sp > 16) T.push([bx, by, bz]); else if (T.length) T.shift();
  while (T.length > 14) T.shift();
  if (T.length < 2) return;
  cx.lineCap = 'round';
  for (let i = 1; i < T.length; i++) {
    const a = proj(T[i - 1][0], T[i - 1][1], T[i - 1][2] + G3.BR), c = proj(T[i][0], T[i][1], T[i][2] + G3.BR); if (!a || !c) continue;
    const k = i / T.length; cx.strokeStyle = `rgba(255,255,255,${0.55 * k})`; cx.lineWidth = Math.max(1.5, G3.BR * c[2] * 1.6 * k);
    cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(c[0], c[1]); cx.stroke();
  }
  cx.lineCap = 'butt';
}
function g3Vignette() {
  if (!G3.vig || G3.vigW !== CW) { G3.vigW = CW; const g = cx.createRadialGradient(CW / 2, CH * 0.55, Math.min(CW, CH) * 0.45, CW / 2, CH * 0.55, Math.hypot(CW, CH) * 0.62); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,12,4,.38)'); G3.vig = g; }
  cx.fillStyle = G3.vig; cx.fillRect(0, 0, CW, CH);
  const f = G3.fx && G3.fx.flash; if (f > 0) { cx.fillStyle = `rgba(255,255,255,${f * f * 0.55})`; cx.fillRect(0, 0, CW, CH); }
}
