'use strict';
/* ================= the club home in 3D =================
   The ground and everything around it as a small living world: the stadium in club colours, the squad jogging laps on
   the training pitch, kids at the academy, cars on the road. It borrows the match renderer (one WebGL context), sits in
   the home map's box under the building pins, and the pins follow the buildings as the camera moves.
   Falls back to the flat map when WebGL is unavailable, or when the player picks the flat map. */
const HM = { built: false, off: false, yaw: 0, pitch: 0.92, dist: 500, tx: 6, ty: 0, tz: 2, want: null, drag: null, idle: 0, t: 0, men: null, cars: [] };
/* where each building is (world metres; x to the right, z towards the camera) and how close to come when it is picked */
const HM_SPOT = {
  stadium: { p: [0, 33, -58], d: 300 }, training: { p: [-104, 4, 52], d: 185 }, dressing: { p: [4, 11, 44], d: 120 },
  office: { p: [58, 13, 42], d: 120 }, phone: { p: [50, 4, 86], d: 105 }, academy: { p: [112, 17, 64], d: 128 }
};
const HM_LOOK = { x: 6, z: 2, d: 500 };
HM.off = Store.getJSON('tl.home2d') === true;

function hmUse() { return !HM.off && typeof THREE !== 'undefined' && g3Init(); }

/* ---------- small builders ---------- */
function hmTex(w, h, draw, rx, ry) { const t = cvTex(w, h, draw, true); t.repeat.set(rx || 1, ry || 1); return t; }
/* a triangular prism: a pitched roof w wide (x), d deep (z), h high, ridge along x */
function hmPrism(w, d, h) {
  const x = w / 2, z = d / 2, P = [
    [-x, 0, z], [x, 0, z], [x, h, 0], [-x, 0, z], [x, h, 0], [-x, h, 0],
    [x, 0, -z], [-x, 0, -z], [-x, h, 0], [x, 0, -z], [-x, h, 0], [x, h, 0],
    [-x, 0, -z], [-x, 0, z], [-x, h, 0], [x, 0, z], [x, 0, -z], [x, h, 0]];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); g.computeVertexNormals(); return g;
}
/* walls with rows of windows painted on, so a box reads as a building */
function hmWallTex(wall, glass, floors, perM, frame) {
  return cvTex(128, 128 * floors, (g, W, Hh) => {
    g.fillStyle = wall; g.fillRect(0, 0, W, Hh);
    for (let f = 0; f < floors; f++) { g.fillStyle = frame || 'rgba(0,0,0,.18)'; g.fillRect(30, f * 128 + 36, 68, 56); g.fillStyle = glass; g.fillRect(34, f * 128 + 40, 60, 48); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(34, f * 128 + 40, 60, 10); }
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, Hh - 8, W, 8);
  }, true);
}
function hmHouse(parent, o) {
  const g = new THREE.Group(); g.position.set(o.x, 0, o.z); if (o.rot) g.rotation.y = o.rot; parent.add(g);
  const wt = hmWallTex(o.wall, o.glass || '#8ec9ec', o.floors || 1); wt.repeat.set(Math.round(o.w / 4), 1);
  const wd = hmWallTex(o.wall, o.glass || '#8ec9ec', o.floors || 1); wd.repeat.set(Math.round(o.d / 4), 1);
  const side = new THREE.MeshLambertMaterial({ map: wt }), end = new THREE.MeshLambertMaterial({ map: wd }), top = g3Mat(o.flat ? '#6d747c' : o.wall);
  const body = new THREE.Mesh(new THREE.BoxGeometry(o.w, o.h, o.d), [end, end, top, top, side, side]);
  body.position.y = o.h / 2; body.castShadow = body.receiveShadow = true; g.add(body);
  if (o.flat) { const p = new THREE.Mesh(new THREE.BoxGeometry(o.w + 0.6, 0.8, o.d + 0.6), g3Mat('#e6e8ea')); p.position.y = o.h + 0.2; p.castShadow = true; g.add(p); }
  else { const r = new THREE.Mesh(hmPrism(o.w + 1.2, o.d + 1.4, o.roofH || o.d * 0.38), g3Mat(o.roof, { flatShading: true })); r.position.y = o.h; r.castShadow = true; g.add(r); }
  if (o.door) { const dr = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.8, 0.3), g3Mat(o.door)); dr.position.set(o.doorX || 0, 1.4, o.d / 2 + 0.05); g.add(dr); }
  return g;
}
/* a mown pitch with its lines, w (x) by l (z) metres */
function hmPitchTex(w, l, kids) {
  return cvTex(512, Math.round(512 * l / w), (g, W, Hh) => {
    const s = W / w;
    for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? '#468a3c' : '#3d7c35'; g.fillRect(0, i * Hh / 10, W, Hh / 10 + 1); }
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = Math.max(2, 0.12 * s);
    const m = 2 * s; g.strokeRect(m, m, W - 2 * m, Hh - 2 * m);
    g.beginPath(); g.moveTo(m, Hh / 2); g.lineTo(W - m, Hh / 2); g.stroke();
    g.beginPath(); g.arc(W / 2, Hh / 2, (kids ? 3 : 7) * s, 0, 7); g.stroke();
    // the boxes at the two ends of the length
    const bd = (kids ? 5 : 12) * s, bw = (kids ? 12 : 26) * s;
    g.strokeRect(W / 2 - bw / 2, m, bw, bd); g.strokeRect(W / 2 - bw / 2, Hh - m - bd, bw, bd);
  });
}
function hmGoal(parent, x, z, rot, w, h) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; parent.add(g);
  const r = w > 5 ? 0.07 : 0.05, D = w > 5 ? 2 : 1.1, Dt = D * 0.55;
  const white = G3.hmGoalW || (G3.hmGoalW = g3Mat('#ffffff', { emissive: '#4a4a4a' })), grey = G3.hmGoalG || (G3.hmGoalG = g3Mat('#c4c9cd'));
  const rod = (a, b, rad, mat) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, A.distanceTo(B), 8), mat); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); m.castShadow = true; g.add(m); };
  // white frame: posts and bar; grey stanchions behind it that hold the net out
  for (const s of [-1, 1]) {
    rod([s * w / 2, 0, 0], [s * w / 2, h + r, 0], r, white);
    rod([s * w / 2, h, 0], [s * w / 2, h, -Dt], r * 0.45, grey);
    rod([s * w / 2, h, -Dt], [s * w / 2, 0, -D], r * 0.45, grey);
    rod([s * w / 2, 0.03, 0], [s * w / 2, 0.03, -D], r * 0.45, grey);
  }
  rod([-w / 2 - r, h, 0], [w / 2 + r, h, 0], r, white);
  rod([-w / 2, 0.03, -D], [w / 2, 0.03, -D], r * 0.45, grey);
  // the net: roof, sloping back and two sides, a mesh pattern in meters so it stays the same size on every goal
  const xyz = [], uv = [], idx = [], cell = 0.5;
  const quad = (P, side) => { const n = xyz.length / 3; for (const [px, py, pz] of P) { xyz.push(px, py, pz); uv.push((side ? pz : px) / cell, (py - (side ? 0 : pz)) / cell); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  quad([[-w / 2, h, 0], [w / 2, h, 0], [w / 2, h, -Dt], [-w / 2, h, -Dt]]);
  quad([[-w / 2, h, -Dt], [w / 2, h, -Dt], [w / 2, 0, -D], [-w / 2, 0, -D]]);
  for (const s of [-1, 1]) quad([[s * w / 2, 0, 0], [s * w / 2, h, 0], [s * w / 2, h, -Dt], [s * w / 2, 0, -D]], true);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const mat = G3.hmNetM || (G3.hmNetM = new THREE.MeshBasicMaterial({ color: '#f4f6f8', alphaMap: G3.netTex, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
  const net = new THREE.Mesh(geo, mat); net.renderOrder = 2; g.add(net);
}
function hmCar(col) {
  const g = new THREE.Group(), body = g3Mat(col, { flatShading: true }), glass = g3Mat('#26333f', { flatShading: true }), tyre = g3Mat('#1b1d20');
  const b = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.75, 4.2), body); b.position.y = 0.65; b.castShadow = true; g.add(b);
  const c = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, 2.2), glass); c.position.set(0, 1.3, -0.2); c.castShadow = true; g.add(c);
  for (const [x, z] of [[-0.85, 1.3], [0.85, 1.3], [-0.85, -1.3], [0.85, -1.3]]) { const w = new THREE.Mesh(G3.hmWheel || (G3.hmWheel = new THREE.CylinderGeometry(0.34, 0.34, 0.25, 10)), tyre); w.rotation.z = Math.PI / 2; w.position.set(x, 0.34, z); g.add(w); }
  return g;
}

/* ---------- the world ---------- */
// Both sites share a single batch of coloured boxes. Rebuild only after a level or kit change.
function hmFacilities(){
  const lv=academyLv(), [trim,accent]=kit(true), key=[lv,trim,accent].join('/');
  if(HM.facilities?.userData.key===key && HM.facilities.parent===HM.scene)return;
  const prev=HM.facilities;
  if(prev){
    prev.parent?.remove(prev);
    prev.geometry.dispose();
    prev.dispose();
  }
  const parts=[], white='#f5f2e7', steel='#324659', glass='#518ba4', stone='#acb6b9';
  const box=(x,y,z,w,h,d,color,angle=0)=>parts.push([x,y,z,w,h,d,color,angle]);
  function wing(x,z,w,d,n,wall){
    const h=n*4.5;
    box(x,h/2,z,w,h,d,wall);
    for(let i=0;i<n;i++){
      const y=2.25+i*4.5;
      box(x,y,z,w+.14,2.7,d+.14,glass);
      box(x,y-1.42,z,w+.22,.22,d+.22,steel);
      for(let j=1;j<w/3;j++)box(x-w/2+j*3,y,z,.22,2.8,d+.24,steel);
      for(let j=1;j<d/3;j++)box(x,y,z-d/2+j*3,w+.28,2.8,.22,steel);
    }
    for(const side of [-1,1])for(const offset of [-1,1])
      box(x+side*(w/2-.28),h/2,z+offset*(d/2-.28),.92,h,.92,wall);
    box(x,h,z,w+1,.7,d+1,white);
    box(x,h+.4,z,w-.5,.2,d-.5,stone);
    box(x,h-.6,z,w+.5,.6,d+.5,trim);
    if(lv>=4)for(let k=-1;k<=1;k++)for(let j=-1;j<=1;j++)
      box(x+j*w*.29,h+.8,z+k*d*.25,w*.27,.2,d*.21,'#234263',-.15);
  }
  function lights(x,z,h){
    box(x,h/2,z,.36,h,.36,steel);
    box(x,h,z,4,1.9,.45,steel);
    for(let i=-1;i<=1;i++)box(x+1.24*i,h,z+.28,1,1.45,.18,'#fffada');
  }
  function shelter(x,z,w){
    box(x,1.6,z-1,w,3.2,.3,steel);
    box(x,3.35,z,w+.6,.35,3.3,trim);
    for(const s of [-1,1])box(x+s*w/2,1.6,z,.25,3.2,2.5,white);
    for(let j=0;j<w-1;j++)box(x-w/2+j+1,.8,z,.85,.85,.9,j%2?white:trim);
  }
  // Academy forecourt and main entrance.
  const width=lv===1?16:lv===2?24:30;
  box(112,.05,79,width+3,.08,5,stone);
  if(lv<=2){
    box(112,2.4,70,width,4.8,12,lv===1?'#e7d2ab':white);
    for(let j=0;j<6;j++)box(112,5+j*.42,70,width-.05,.45,11-j*2,'#ede2c9');
    for(const s of [-1,1]){
      box(112,6.1,70+s*3.2,width+1,.45,7,lv===1?'#a55037':trim,s*.39);
      for(let k=4;k<width/2;k+=3)box(112+s*k,2.6,76,2,2,.15,glass);
    }
    if(lv===2)wing(94,70,12,12,1,white);
  }else{
    wing(112,70,30,15,2,white);
    if(lv>=4)wing(90,65,14,24,2,steel);
    if(lv>=5){
      wing(134,65,14,24,2,steel);
      wing(112,58,18,9,3,white);
      for(const x of [89,135])lights(x,30,12);
    }
  }
  box(112,2,lv<3?76:77.6,5,4,1,steel);
  if(lv>=2){
    box(112,4,78,10,.5,5,trim);
    for(const s of [-1,1]){
      box(112+s*4,2,80,.35,4,.35,white);
      box(112+s*10,.75,83,10,1.5,2,'#326c40');
      box(112+s*6,5,86,.18,10,.18,steel);
      box(113.5+s*6,8.8,86,3,2,.1,trim);
      box(113.5+s*6,8.8,86,3,.4,.15,accent);
    }
  }
  if(lv>=3){
    shelter(112,26,13);
    for(const x of [92,132]){
      box(x,.08,84,12,.14,9,stone);
      for(const z of [82,86]){
        box(x,.56,z,5,.9,1.3,'#b38858');
        for(const dx of [-4,4]){
          box(x+dx,.65,z,2,1.2,2,white);
          box(x+dx,1.7,z,1.9,1.2,1.9,'#33824b');
        }
      }
    }
  }
  // Training ground grows along the edges, clear of the players' running lanes.
  if(lv>=2)for(const x of [-110,-82])shelter(x,25,11);
  if(lv>=3)for(const x of [-132,-60])for(const z of [28,76])lights(x,z,15);
  if(lv>=4){
    wing(-148,52,22,42,2,white);
    for(const z of [34,70])box(-136,3,z,3,6,6,trim);
  }
  if(lv>=5){
    wing(-96,87,42,13,2,white);
    for(let j=0;j<4;j++)box(-96,1+j*.65,24-j*1.25,15,.8,1.25,j%2?trim:white);
    box(-96,6,23,17,.6,6,trim);
    for(const x of [-103,-89])box(x,3,21,.3,6,.3,steel);
  }
  const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),g3Mat('#ffffff'),parts.length);
  const o=new THREE.Object3D();
  parts.forEach(([x,y,z,w,h,d,color,a],i)=>{
    o.position.set(x,y,z);o.rotation.x=a;o.scale.set(w,h,d);o.updateMatrix();
    mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,new THREE.Color(color));
  });
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.userData.key=key;
  HM.scene.add(mesh);HM.facilities=mesh;
}
function hmBuild() {
  const S = HM.scene = new THREE.Scene(), c = myClub();
  S.background = new THREE.Color('#cfe0ea'); S.fog = new THREE.Fog('#cfdde6', 500, 1300);
  S.add(HM.hemi = new THREE.HemisphereLight('#dcebff', '#41603a', 0.5 * Math.PI));
  const sun = HM.sun = new THREE.DirectionalLight('#ffe4bd', 1.35 * Math.PI); sun.position.set(-120, 200, 150); S.add(sun); S.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
  const sc = sun.shadow.camera; sc.left = -170; sc.right = 170; sc.top = 150; sc.bottom = -150; sc.near = 10; sc.far = 600; sc.updateProjectionMatrix();
  S.add(HM.sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), new THREE.MeshBasicMaterial({ map: texSky('sun'), side: THREE.BackSide, fog: false, depthWrite: false })));
  HM.sky.renderOrder = -1;
  // ground: grass with soft mottling, a road along the front, paths between the buildings
  const gt = hmTex(256, 256, (g, W) => { g.fillStyle = '#5a9a4c'; g.fillRect(0, 0, W, W); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${g3Rand() < 0.5 ? '30,70,25' : '140,190,100'},${0.05 + g3Rand() * 0.08})`; g.beginPath(); g.arc(g3Rand() * W, g3Rand() * W, 3 + g3Rand() * 14, 0, 7); g.fill(); } }, 24, 24);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshLambertMaterial({ map: gt })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.05; ground.receiveShadow = true; S.add(ground);
  const flat = (w, d, mat, x, z, y = 0.02) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; S.add(m); return m; };
  const road = hmTex(64, 64, (g, W) => { g.fillStyle = '#5b6470'; g.fillRect(0, 0, W, W); g.fillStyle = '#e9e3cf'; g.fillRect(0, 30, 34, 4); }, 120, 1);
  flat(1600, 12, new THREE.MeshLambertMaterial({ map: road }), 0, 104, 0.16);
  const path = g3Mat('#d9d2bf');
  flat(250, 6, path, 10, 18, 0.08); flat(6, 80, path, 30, 58, 0.08); flat(5, 30, path, 112, 88, 0.08); flat(5, 24, path, -40, 30, 0.08);
  // the stadium, built from the match stands, turned so the main stand is at the back; empty seats in club colours
  const st = new THREE.Group(), inner = new THREE.Group(); st.add(inner); inner.position.z = -52.5; st.rotation.y = -Math.PI / 2; st.position.set(0, 0, -58); S.add(st);
  const keep = G3.scene; G3.scene = inner;
  try {
    const pitch = new THREE.Mesh(new THREE.PlaneGeometry(96, 129), G3.grassM); pitch.rotation.x = -Math.PI / 2; pitch.position.set(0, 0.01, 52.5); pitch.receiveShadow = true; inner.add(pitch);
    const stands = [
      g3Stand({ at: [-9, 52.5], face: 'x-', L: 112, tiers: [{ rows: 14 }, { rows: 16, gap: 2.8, boxes: true }], fascia: 'club', roofOver: 1.5 }),
      g3Stand({ at: [77, 52.5], face: 'x+', L: 112, tiers: [{ rows: 18 }], fascia: 'sponsor', roofOver: 2 }),
      g3Stand({ at: [34, -10], face: 'y-', L: 80, tiers: [{ rows: 22 }], fascia: 'club', roofOver: 3 }),
      g3Stand({ at: [34, 115], face: 'y+', L: 80, tiers: [{ rows: 22 }], fascia: 'club', roofOver: 3 })];
    const seat = {};
    for (const s of stands) {
      for (const r of s.rakes) { r.material = r.material.clone(); r.material.map = seat[r.userData.rows] || (seat[r.userData.rows] = texSeats(r.userData.rows, c.c1, c.c2, c.c1, 0)); r.material.needsUpdate = true; r.receiveShadow = true; }
      s.g.traverse(m => { if (m.isMesh) { m.castShadow = true; if (m.userData && m.userData.club) m.material = g3Mat(c.c1); } });
      const t = texSign(s.fascia.userData.sign === 'club' ? c.name : S_SPONSOR(), s.fascia.userData.sign === 'club' ? c.c1 : '#14213d');
      t.wrapS = THREE.RepeatWrapping; t.repeat.set(s.fascia.geometry.parameters.width / 40, 1); s.fascia.material = new THREE.MeshLambertMaterial({ map: t });
    }
    for (const [x, y] of [[-11, -11], [79, -11], [-11, 116], [79, 116]]) {
      mesh(new THREE.CylinderGeometry(0.22, 0.42, 34, 8), g3Mat('#9aa1a6'), x, y, 17).castShadow = true;
      const h = mesh(new THREE.BoxGeometry(4.2, 2.6, 0.5), g3Mat('#e9e6d6', { emissive: '#d9d4b8' }), x, y, 34.5); h.lookAt(0, 0, 52);
    }
  } finally { G3.scene = keep; }
  hmGoal(inner, 0, 0, 0, 7.32, 2.44); hmGoal(inner, 0, 105, Math.PI, 7.32, 2.44); // nets out behind the goal lines
  // training ground: a full-size pitch with goals and cones, then the squad on it (added once the player model is ready)
  const tp = flat(48, 72, new THREE.MeshLambertMaterial({ map: hmPitchTex(48, 72) }), -96, 52, 0.1); tp.rotation.z = Math.PI / 2;
  hmGoal(S, -130, 52, Math.PI / 2, 7.32, 2.44); hmGoal(S, -62, 52, -Math.PI / 2, 7.32, 2.44);
  // cones (this three.js build has no cone shape: a cylinder with a point does it)
  const coneG = new THREE.CylinderGeometry(0.04, 0.22, 0.4, 8), coneM = g3Mat('#ff7a1a');
  for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(coneG, coneM); m.position.set(-112 + i * 4.5, 0.2, 40 + (i % 2) * 3); S.add(m); }
  // clubhouse with the dressing rooms, the office block with a flag, the academy and its small pitch
  hmHouse(S, { x: 4, z: 40, w: 26, d: 14, h: 6, wall: '#efe7d6', roof: '#b5533a', door: '#6b4a33' });
  const off = hmHouse(S, { x: 58, z: 38, w: 30, d: 14, h: 9, floors: 2, wall: '#e7e3dc', glass: '#7fb6d8', flat: true, door: '#59636e' });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.6), new THREE.MeshLambertMaterial({ map: texSign(c.short + ' · KONTOR', c.c1) })); sign.position.set(0, 7.9, 7.06); off.add(sign);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 12, 8), g3Mat('#d8dde2')); pole.position.set(18, 6, 8); pole.castShadow = true; off.add(pole);
  HM.flag = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.6, 8, 1), g3Mat(c.c1, { side: THREE.DoubleSide })); HM.flag.position.set(20, 10.6, 8); HM.flag.castShadow = true; off.add(HM.flag);
  HM.flagP = HM.flag.geometry.attributes.position.array.slice();

  flat(20, 30, new THREE.MeshLambertMaterial({ map: hmPitchTex(20, 30, true) }), 112, 40, 0.1).rotation.z = Math.PI / 2;
  hmGoal(S, 98, 40, Math.PI / 2, 3, 2); hmGoal(S, 126, 40, -Math.PI / 2, 3, 2);
  // car park with the agents' cars, and the red phone box where the transfer calls come in
  const bays = hmTex(128, 64, (g, W, Hh) => { g.fillStyle = '#6a737d'; g.fillRect(0, 0, W, Hh); g.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i <= 8; i++) { g.fillRect(i * 16 - 1, 0, 2, 22); g.fillRect(i * 16 - 1, Hh - 22, 2, 22); } });
  flat(42, 26, new THREE.MeshLambertMaterial({ map: bays }), 52, 80, 0.08);
  const CARS = ['#c8102e', '#f4f4f2', '#1d6fb8', '#111827', '#9aa1a6', '#2f5d34', '#f2c200'];
  [[36, 70], [41, 70], [52, 70], [62, 70], [41, 90], [57, 90], [67, 90]].forEach(([x, z], i) => { const car = hmCar(CARS[i % CARS.length]); car.position.set(x, 0, z); if (z > 80) car.rotation.y = Math.PI; S.add(car); });
  const box = new THREE.Group(); box.position.set(30, 0, 80); S.add(box);
  const red = g3Mat('#c8102e', { flatShading: true });
  const bb = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.5, 1.1), red); bb.position.y = 1.25; bb.castShadow = true; box.add(bb);
  const bt = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.25, 1.3), red); bt.position.y = 2.6; box.add(bt);
  const bg = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.4, 1.14), g3Mat('#cfe6f2', { emissive: '#3a4a52' })); bg.position.y = 1.3; box.add(bg);
  // cars that drive along the road
  for (let i = 0; i < 4; i++) { const car = hmCar(CARS[(i * 3 + 1) % CARS.length]); car.userData = { s: i * 300, dir: i % 2 ? -1 : 1, v: 11 + i * 2 }; S.add(car); HM.cars.push(car); }
  // trees, kept off the buildings and pitches
  const keepOff = [[-95, 95, -140, 18], [-162, -50, 20, 96], [-10, 140, 22, 97], [-12, 20, 22, 60], [-400, 400, 96, 112]];
  const spots = [];
  for (let n = 0; spots.length < 150 && n < 4000; n++) {
    const x = -260 + g3Rand() * 520, z = -230 + g3Rand() * 420;
    if (keepOff.some(([a, b, c_, d]) => x > a - 6 && x < b + 6 && z > c_ - 6 && z < d + 6)) continue;
    spots.push([x, z, 0.7 + g3Rand() * 0.7]);
  }
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.4, 0.6, 4, 6), g3Mat('#6b4a33'), spots.length);
  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(4.2, 1), g3Mat('#3f7d3a', { flatShading: true }), spots.length);
  const o3 = new THREE.Object3D();
  spots.forEach(([x, z, s], i) => {
    o3.position.set(x, 2 * s, z); o3.scale.setScalar(s); o3.rotation.set(0, 0, 0); o3.updateMatrix(); trunk.setMatrixAt(i, o3.matrix);
    o3.position.set(x, 6 * s, z); o3.rotation.y = g3Rand() * 3; o3.scale.set(s, s * (0.9 + g3Rand() * 0.4), s); o3.updateMatrix(); crown.setMatrixAt(i, o3.matrix);
  });
  trunk.castShadow = crown.castShadow = true; S.add(trunk); S.add(crown);
  hmTown(S, flat);
  HM.cam = new THREE.PerspectiveCamera(28, 1.25, 15, 3000); // a near plane well out keeps depth precise enough that the flat layers below don't flicker
  HM.built = true;
}
/* the town round the ground, past the trees: a grid of streets lined with low houses and the odd block of flats.
   Two instanced meshes for walls and roofs, so it costs a few draw calls however many houses there are. */
function hmTown(S, flat) {
  const IN = { x0: -285, x1: 285, z0: -255, z1: 215 }, E = { x: 780, z0: -720, z1: 660 };
  const inside = (x, z, m = 0) => x > IN.x0 - m && x < IN.x1 + m && z > IN.z0 - m && z < IN.z1 + m;
  const rows = [-310, -430, -550, -670, 270, 390, 510, 630], cols = [-330, -450, -570, -690, 330, 450, 570, 690];
  const asphalt = new THREE.MeshLambertMaterial({ color: '#6b737c' }), walk = g3Mat('#c9c3b4');
  // streets: across the whole town outside the ground, the main road through the middle already runs at z 104
  for (const z of rows) { flat(2 * E.x, 10, asphalt, 0, z, 0.1); flat(2 * E.x, 14, walk, 0, z, 0.05); }
  for (const x of cols) { flat(10, E.z1 - E.z0, asphalt, x, (E.z0 + E.z1) / 2, 0.12); flat(14, E.z1 - E.z0, walk, x, (E.z0 + E.z1) / 2, 0.07); }
  const lots = [];
  const near = (v, list, m) => list.some(a => Math.abs(v - a) < m);
  // the plots of the bigger buildings on the edge of town (x0, x1, z0, z1): no houses or garden trees there
  const ZONES = [[345, 450, -140, 20], [345, 450, 112, 200], [-450, -345, -175, -70], [-450, -345, -10, 80], [-450, -345, 112, 200], [345, 450, -250, -170], [-450, -345, -250, -190]];
  const taken = (x, z, m = 0) => ZONES.some(([a, b, c, d]) => x > a - m && x < b + m && z > c - m && z < d + m);
  // houses face the street on both sides, kept off the crossings, the ground and the main road
  const line = (along, fixed, horiz) => {
    for (let t = -E.x + 8; t < E.x - 8; t += 15 + g3Rand() * 5) {
      for (const side of [-1, 1]) {
        const x = horiz ? t : fixed + side * 15, z = horiz ? fixed + side * 15 : t;
        if (inside(x, z, 12) || taken(x, z, 8) || Math.abs(z - 104) < 20 || z < E.z0 + 8 || z > E.z1 - 8) continue;
        if (near(horiz ? x : z, horiz ? cols : rows.concat([104]), 18)) continue;
        if (g3Rand() < 0.12) continue;   // a garden or a gap
        lots.push({ x, z, rot: horiz ? (side < 0 ? Math.PI : 0) : (side < 0 ? -Math.PI / 2 : Math.PI / 2) });
      }
    }
  };
  for (const z of rows.concat([104])) line(null, z, true);
  for (const x of cols) line(null, x, false);
  // a few blocks of flats in the middle of the blocks further out
  for (let n = 0; n < 40; n++) {
    const x = (g3Rand() * 2 - 1) * (E.x - 40), z = E.z0 + 40 + g3Rand() * (E.z1 - E.z0 - 80);
    if (inside(x, z, 40) || taken(x, z, 30) || Math.abs(z - 104) < 40 || near(x, cols, 34) || near(z, rows, 34)) continue;
    lots.push({ x, z, rot: g3Rand() < 0.5 ? 0 : Math.PI / 2, flats: true });
  }
  const WALL = ['#f2e6c9', '#e9d3b0', '#d98c5f', '#ece8df', '#c4553f', '#e8c87a', '#d8d2c6', '#b8b0a2'], ROOF = ['#8a3b2e', '#5b5f66', '#a1482f', '#3d4148', '#7a3a2a'];
  const wt = hmWallTex('#ffffff', '#9cc6de', 1); wt.repeat.set(2, 1);
  const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ map: wt }), lots.length);
  const roofs = new THREE.InstancedMesh(hmPrism(1, 1, 1), g3Mat('#ffffff', { flatShading: true }), lots.length);
  const o = new THREE.Object3D(), col = new THREE.Color();
  lots.forEach((l, i) => {
    const w = l.flats ? 26 + g3Rand() * 14 : 9 + g3Rand() * 4, d = l.flats ? 12 : 8 + g3Rand() * 2, h = l.flats ? 12 + Math.floor(g3Rand() * 3) * 3 : g3Rand() < 0.25 ? 7.5 : 4.5;
    o.rotation.set(0, l.rot, 0); o.position.set(l.x, h / 2, l.z); o.scale.set(w, h, d); o.updateMatrix(); walls.setMatrixAt(i, o.matrix);
    walls.setColorAt(i, col.set(l.flats ? '#d9d6cf' : WALL[Math.floor(g3Rand() * WALL.length)]));
    // flat roofs on the flats: a squashed prism under the parapet line
    o.position.set(l.x, h, l.z); o.scale.set(w + 1, l.flats ? 0.3 : d * 0.42, d + 1.2); o.updateMatrix(); roofs.setMatrixAt(i, o.matrix);
    roofs.setColorAt(i, col.set(l.flats ? '#6d747c' : ROOF[Math.floor(g3Rand() * ROOF.length)]));
  });
  walls.receiveShadow = true; S.add(walls); S.add(roofs);
  // gardens: a few more trees in among the houses
  const spots = [];
  for (let n = 0; spots.length < 260 && n < 6000; n++) {
    const x = (g3Rand() * 2 - 1) * E.x, z = E.z0 + g3Rand() * (E.z1 - E.z0);
    if (inside(x, z, 8) || taken(x, z, 4) || near(x, cols, 26) || near(z, rows.concat([104]), 26)) continue;
    spots.push([x, z, 0.6 + g3Rand() * 0.6]);
  }
  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(4.2, 1), g3Mat('#4a8540', { flatShading: true }), spots.length);
  spots.forEach(([x, z, s], i) => { o.rotation.set(0, g3Rand() * 3, 0); o.position.set(x, 4.5 * s, z); o.scale.setScalar(s); o.updateMatrix(); crown.setMatrixAt(i, o.matrix); });
  S.add(crown);
  hmLandmarks(S, flat);
}
/* the edge of town: a shopping centre, a supermarket and a petrol station by the main road, a church, a school,
   a water tower and some warehouses. Each one stands on a plot that hmTown keeps clear (ZONES). */
function hmLandmarks(S, flat) {
  const sign = (text, bg, w, h, parent, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: texSign(text, bg) })); m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m; };
  const box = (w, h, d, col, x, y, z, parent = S) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), g3Mat(col)); m.position.set(x, y, z); parent.add(m); return m; };
  const lot = (w, d, x, z, rows) => {
    const t = hmTex(128, 64, (g, W, Hh) => { g.fillStyle = '#6a737d'; g.fillRect(0, 0, W, Hh); g.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i <= 8; i++) { g.fillRect(i * 16 - 1, 0, 2, 22); g.fillRect(i * 16 - 1, Hh - 22, 2, 22); } }, Math.max(1, Math.round(w / 40)), 1);
    flat(w, d, new THREE.MeshLambertMaterial({ map: t }), x, z, 0.08);
    const CARS = ['#c8102e', '#f4f4f2', '#1d6fb8', '#111827', '#9aa1a6', '#2f5d34', '#f2c200', '#e8e4da'];
    for (let i = 0; i < rows; i++) { if (g3Rand() < 0.35) continue; const car = hmCar(CARS[Math.floor(g3Rand() * CARS.length)]); car.position.set(x - w / 2 + 3 + (i % Math.floor(w / 5)) * 5, 0, z + (Math.floor(i / Math.floor(w / 5)) % 2 ? d / 2 - 5 : -d / 2 + 5)); if (car.position.z > z) car.rotation.y = Math.PI; S.add(car); }
  };
  // shopping centre facing the ground, with its car park beside it
  const mall = hmHouse(S, { x: 405, z: -95, w: 60, d: 40, h: 11, floors: 2, flat: true, wall: '#dcd6ca', glass: '#7fb6d8', door: '#3d4a55', rot: -Math.PI / 2 });
  sign('STORCENTER', '#c2185b', 26, 2.6, mall, 0, 9.2, 20.1);
  box(22, 0.6, 6, '#e8eaec', 0, 4.4, 23, mall);
  for (const x of [-10, 10]) box(0.5, 4.4, 0.5, '#9aa1a6', x, 2.2, 25.5, mall);
  box(10, 4, 10, '#c2185b', 22, 13, 0, mall);   // the lift tower with the logo colour
  lot(70, 30, 398, -10, 28);
  // supermarket and petrol station by the main road
  const shop = hmHouse(S, { x: -398, z: 150, w: 40, d: 24, h: 7, flat: true, wall: '#f0ede6', glass: '#86b8d4', door: '#2f5d34', rot: -Math.PI });
  sign('SUPERMARKED', '#2f8a3a', 20, 2.2, shop, 0, 5.6, 12.1);
  lot(40, 22, -398, 124, 16);
  const pg = new THREE.Group(); pg.position.set(398, 0, 150); S.add(pg);
  box(26, 0.8, 16, '#f4f4f2', 0, 5.6, 0, pg); box(26, 0.5, 16.2, '#d32f2f', 0, 5.1, 0, pg);
  for (const [x, z] of [[-11, -6], [11, -6], [-11, 6], [11, 6]]) box(0.6, 5, 0.6, '#d8dde2', x, 2.5, z, pg);
  for (const x of [-6, 0, 6]) box(1, 1.6, 0.8, '#2b2f36', x, 0.8, 0, pg);
  const kiosk = hmHouse(pg, { x: 0, z: 22, w: 16, d: 8, h: 4, flat: true, wall: '#f4f4f2', glass: '#86b8d4', door: '#d32f2f', rot: Math.PI });
  const pole = box(0.6, 10, 0.6, '#9aa1a6', -16, 5, -12, pg); sign('BENZIN', '#d32f2f', 6, 1.6, pg, -16, 9, -11.6);
  // church: nave, tower and a pointed spire, with a small churchyard of trees round it
  const ch = hmHouse(S, { x: -398, z: -125, w: 14, d: 34, h: 9, wall: '#f3efe4', roof: '#7a3a2a', door: '#6b4a33', rot: Math.PI / 2 });
  const tower = box(8, 20, 8, '#f3efe4', -398 + 21, 10, -125);
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 5.6, 14, 4), g3Mat('#3f4a52', { flatShading: true })); spire.position.set(-398 + 21, 27, -125); spire.rotation.y = Math.PI / 4; S.add(spire);
  box(0.4, 2.4, 0.4, '#d4af37', -398 + 21, 35, -125);
  tower.castShadow = spire.castShadow = true;
  // school: two wings in an L and a small pitch
  hmHouse(S, { x: -405, z: 20, w: 50, d: 14, h: 8, floors: 2, flat: true, wall: '#e9c79a', glass: '#8ec9ec', door: '#7a3a2a' });
  hmHouse(S, { x: -373, z: 50, w: 14, d: 40, h: 8, floors: 2, flat: true, wall: '#e9c79a', glass: '#8ec9ec' });
  flat(24, 34, new THREE.MeshLambertMaterial({ map: hmPitchTex(24, 34, true) }), -410, 55, 0.1);
  // water tower on the hill side of town
  const wt = new THREE.Group(); wt.position.set(-400, 0, -220); S.add(wt);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3, 26, 12), g3Mat('#c9c4b8')); leg.position.y = 13; wt.add(leg);
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(9, 6, 8, 16), g3Mat('#b8b2a4')); tank.position.y = 30; wt.add(tank);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 9.4, 3, 16), g3Mat('#5b6470')); lid.position.y = 35.5; wt.add(lid);
  // warehouses on the industrial side
  for (const [z, col] of [[-232, '#8fa3b0'], [-190, '#b0a08f']]) {
    const w = hmHouse(S, { x: 398, z, w: 64, d: 24, h: 10, flat: true, wall: col, glass: '#5e6b75', door: '#4a525a' });
    for (const x of [-20, -8, 4]) box(8, 6, 0.3, '#e6e8ea', x, 3, 12.1, w);
  }
}
function S_SPONSOR() { return S.nation === 'dk' ? 'TOUCHLINE · SUPERLIGA' : 'TOUCHLINE · LIGA'; }
/* the squad training: laps in pairs round the pitch, a keeper in goal, the coach in the middle; kids at the academy */
function hmMen() {
  if (HM.men || !G3.tpl) return;
  const k = kit(true), shirt = k[2] && KIT_GLSL[k[2]] ? k[0] + '|' + k[1] + '|' + k[2] : k[0];
  const look = (s, i) => ({ Shirt: s[0], Shorts: s[1], Socks: s[2], Trim: s[3], Skin: ['#f1c7a5', '#d9a47c', '#a8714a', '#6b4429', '#e8b994'][i % 5], style: i % 5, Hair: HAIR[(i * 7) % HAIR.length], Eyes: '#1a1a22', Boots: BOOTS[(i * 3) % BOOTS.length] });
  const ours = [shirt, k[3], k[4], k[1]];
  const keep = G3.scene; G3.scene = HM.scene; HM.men = [];
  try {
    const add = (lk, o) => { const r = g3Model(lk, g3BuildType(HM.men.length)); r.ring.visible = false; r.team.visible = false; Object.assign(r, o); const a = r.mixer.clipAction(G3.clips[o.clip]); a.play(); a.time = Math.random() * 2; HM.men.push(r); return r; };
    for (let i = 0; i < 8; i++) add(look(ours, i), { clip: 'Jog', lap: 'train', s: (i >> 1) * 0.25 + (i & 1) * 0.004, lane: (i & 1) * 1.4, v: 4.2 });
    add(look(gkKit(true).concat(['#1a1a1a', '#f2c200']).slice(0, 4), 9), { clip: 'KeeperReady', at: [-128.5, 52], face: Math.PI / 2 });
    add(look(['#2d3640', '#2d3640', '#2d3640', '#ffffff'], 10), { clip: 'Idle', at: [-96, 46], face: 0 });
    // the groundskeeper: green overalls, a slow walk round the stadium pitch pushing the line marker
    const gk = add(look(['#3d6b3a', '#3d6b3a', '#2d3640', '#e9c46a'], 16), { clip: 'Jog', lap: 'stadium', s: 0.1, lane: 0, v: 1.4 });
    gk.mixer.clipAction(G3.clips.Jog).timeScale = 0.45;
    const cart = new THREE.Group(); cart.position.set(0, 0, 0.9); gk.g.add(cart);
    const cb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.6), g3Mat('#f2f2f0')); cb.position.y = 0.32; cb.castShadow = true; cart.add(cb);
    for (const x of [-0.27, 0.27]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 10), g3Mat('#2a2d31')); w.rotation.z = Math.PI / 2; w.position.set(x, 0.14, 0); cart.add(w); }
    const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 6), g3Mat('#9aa1a6')); hb.position.set(0, 0.7, -0.45); hb.rotation.x = -0.9; cart.add(hb);
    for (let i = 0; i < 5; i++) { const r = add(look(['#e9ecef', k[0], k[0], k[0]], i + 11), { clip: 'Jog', lap: 'kids', s: i * 0.2, lane: 0, v: 3.2 }); r.g.scale.setScalar(0.78); }
  } finally { G3.scene = keep; }
}
/* a lap: round the inside of a pitch, as a rounded rectangle */
function hmLap(which, s, lane) {
  const P = which === 'train' ? { x: -96, z: 52, a: 31 - lane, b: 20 - lane } : which === 'stadium' ? { x: 0, z: -58, a: 52.5, b: 34 } : { x: 112, z: 40, a: 12, b: 7 };
  const L = 2 * (2 * P.a + 2 * P.b), d = ((s % 1) + 1) % 1 * L;
  let x, z, dx, dz;
  if (d < 2 * P.a) { x = -P.a + d; z = -P.b; dx = 1; dz = 0; }
  else if (d < 2 * P.a + 2 * P.b) { x = P.a; z = -P.b + d - 2 * P.a; dx = 0; dz = 1; }
  else if (d < 4 * P.a + 2 * P.b) { x = P.a - (d - 2 * P.a - 2 * P.b); z = P.b; dx = -1; dz = 0; }
  else { x = -P.a; z = P.b - (d - 4 * P.a - 2 * P.b); dx = 0; dz = -1; }
  return { x: P.x + x, z: P.z + z, yaw: Math.atan2(dx, dz), L };
}
/* the next match's weather sets the light; an evening kick-off still has a daylight home */
function hmWeather() {
  const fx = S.week > 0 ? nextFix() : null, k = fx ? weatherFor(fx) : 'sun', key = k === 'night' ? 'sun' : k;
  if (HM.wx === key) return; HM.wx = key;
  const w = WX3[key], S_ = HM.scene;
  S_.fog.color.set(w.fog[0]); S_.background.set(w.fog[0]); S_.fog.near = w.fog[1] * 3.2; S_.fog.far = w.fog[2] * 2.6;
  HM.hemi.color.set(w.hemi[0]); HM.hemi.groundColor.set(w.hemi[1]); HM.hemi.intensity = w.hemi[2] * Math.PI * 1.1;
  HM.sun.color.set(w.sun[0]); HM.sun.intensity = w.sun[1] * Math.PI; HM.exp = w.exp;
  const m = HM.sky.material; if (m.map) m.map.dispose(); m.map = texSky(key); m.needsUpdate = true;
}

/* ---------- mounting, camera and the frame loop ---------- */
function home3DMount() {
  const box = document.querySelector('.hmapbox'); if (!box) return;
  const tog = document.querySelector('.h3tog'); if (tog) tog.textContent = HM.off ? '3D' : 'Kort';
  if (!hmUse()) { box.classList.remove('h3'); return; }
  if (!HM.built) { try { hmBuild(); } catch (e) { console.warn('3D home unavailable, using the map', e); HM.off = true; return; } }
  hmFacilities();
  const cvs = G3.r.domElement;
  if (cvs.parentElement !== box) box.insertBefore(cvs, box.firstChild);
  cvs.style.display = 'block'; box.classList.add('h3'); HM.box = box;
  HM.want = HSEL && HM_SPOT[HSEL] ? HSEL : null;
  if (!HM.bound) {
    HM.bound = true;
    cvs.addEventListener('pointerdown', hmDown); cvs.addEventListener('pointermove', hmMove); cvs.addEventListener('pointerup', hmUp); cvs.addEventListener('pointercancel', hmUp);
    cvs.addEventListener('wheel', e => { if (!HM.box || !HM.box.contains(cvs)) return; e.preventDefault(); HM.zoom = clamp((HM.zoom || 1) * (e.deltaY > 0 ? 1.1 : 0.9), 0.45, 1.5); HM.idle = 0; }, { passive: false });
  }
  if (!HM.ro) HM.ro = new ResizeObserver(() => hmSize()); HM.ro.disconnect(); HM.ro.observe(box);
  hmSize(); hmWeather();
  if (!HM.raf) { HM.last = performance.now(); HM.raf = requestAnimationFrame(hmFrame); }
}
function hmSize() {
  const b = HM.box; if (!b || !G3.r) return;
  const W = b.clientWidth, Hh = b.clientHeight; if (!W || !Hh) return;
  G3.r.setSize(W, Hh, false); G3.w = 0; // the match view re-sizes the canvas when it takes it back
  HM.cam.aspect = W / Hh; HM.cam.updateProjectionMatrix(); HM.W = W; HM.H = Hh;
}
const hmLive = () => HM.box && document.body.contains(HM.box) && !G3.active && G3.r.domElement.parentElement === HM.box;
function hmDown(e) { if (!hmLive()) return; HM.drag = { x: e.clientX, y: e.clientY, yaw: HM.yaw, pitch: HM.pitch, moved: false, id: e.pointerId }; HM.idle = 0; }
function hmMove(e) {
  const d = HM.drag; if (!d || !hmLive()) return;
  const dx = e.clientX - d.x, dy = e.clientY - d.y;
  if (!d.moved && Math.hypot(dx, dy) > 6) { d.moved = true; try { e.target.setPointerCapture(d.id); } catch (_) { /* fine */ } }
  if (d.moved) { HM.yaw = d.yaw - dx * 0.006; HM.pitch = clamp(d.pitch + dy * 0.004, 0.45, 1.3); HM.idle = 0; }
}
function hmUp(e) {
  const d = HM.drag; HM.drag = null; if (!d || d.moved || !hmLive()) return;
  // a tap: which building is under it?
  const r = G3.r.domElement.getBoundingClientRect();
  G3.nd.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  G3.ray.setFromCamera(G3.nd, HM.cam);
  const hit = G3.ray.intersectObjects(HM.scene.children, true)[0];
  if (!hit) return;
  if(hit.object===HM.facilities)return ACT.hsel({v:hit.point.x>0?'academy':'training'});
  let best = null, bd = 1e9;
  for (const id in HM_SPOT) { const p = HM_SPOT[id].p, dd = Math.hypot(hit.point.x - p[0], hit.point.z - p[2]); if (dd < bd) { bd = dd; best = id; } }
  if (best && bd < (best === 'stadium' ? 95 : 32)) ACT.hsel({ v: best });
}
function hmFrame() {
  HM.raf = 0;
  if (!hmLive()) return;
  const now = performance.now(), dt = Math.min(0.05, (now - HM.last) / 1000); HM.last = now; HM.t += dt; HM.idle += dt;
  hmMen();
  // camera: ease towards the picked building, or the whole ground; a slow drift when nobody is touching it
  const sp = HM.want && HM_SPOT[HM.want], still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tx = sp ? sp.p[0] : HM_LOOK.x, tz = sp ? sp.p[2] : HM_LOOK.z, td = (sp ? sp.d : HM_LOOK.d) * (HM.zoom || 1);
  const k = 1 - Math.exp(-dt * 2.6);
  HM.tx += (tx - HM.tx) * k; HM.tz += (tz - HM.tz) * k; HM.dist += (td - HM.dist) * k;
  const sway = still || HM.idle < 5 ? 0 : Math.sin((HM.t - 5) * 0.1) * 0.12 * Math.min(1, (HM.idle - 5) / 4);
  const yaw = HM.yaw + sway, cp = Math.cos(HM.pitch), cam = HM.cam;
  cam.position.set(HM.tx + Math.sin(yaw) * cp * HM.dist, Math.sin(HM.pitch) * HM.dist, HM.tz + Math.cos(yaw) * cp * HM.dist);
  cam.lookAt(HM.tx, 0, HM.tz); cam.updateMatrixWorld();
  HM.sun.target.position.set(HM.tx * 0.5, 0, HM.tz * 0.5); HM.sun.position.set(HM.tx * 0.5 - 120, 200, HM.tz * 0.5 + 150); HM.sun.target.updateMatrixWorld();
  // life: the squad's laps, the flag, the traffic
  for (const r of HM.men || []) {
    if (r.lap) { r.s += r.v * dt / hmLap(r.lap, 0, r.lane).L; const p = hmLap(r.lap, r.s, r.lane); r.g.position.set(p.x, 0, p.z); r.yaw += (((p.yaw - r.yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI) * Math.min(1, dt * 6); r.g.rotation.y = r.yaw; }
    else { r.g.position.set(r.at[0], 0, r.at[1]); r.g.rotation.y = r.face; }
    r.mixer.update(dt);
  }
  if (HM.flag) { const p = HM.flag.geometry.attributes.position, a = p.array, b = HM.flagP; for (let i = 0; i < a.length; i += 3) { const u = b[i] + 2; a[i + 2] = Math.sin(HM.t * 5 - u * 1.6) * 0.25 * u / 4; } p.needsUpdate = true; HM.flag.geometry.computeVertexNormals(); }
  for (const car of HM.cars) { const u = car.userData; u.s += u.v * dt; const x = ((u.s % 900) + 900) % 900 - 450; car.position.set(u.dir * x, 0, 104 + u.dir * 2.6); car.rotation.y = u.dir > 0 ? Math.PI / 2 : -Math.PI / 2; }
  // render with the home's light, then leave the renderer as the match left it
  const ex = G3.r.toneMappingExposure; G3.r.toneMappingExposure = HM.exp || 1;
  G3.r.render(HM.scene, cam);
  G3.r.toneMappingExposure = ex;
  hmPins();
  HM.raf = requestAnimationFrame(hmFrame);
}
/* keep each building's pin on its building */
function hmPins() {
  const v = G3.v;
  for (const el of HM.box.querySelectorAll('.hpin')) {
    const sp = HM_SPOT[el.dataset.v]; if (!sp) continue;
    v.set(sp.p[0], sp.p[1], sp.p[2]).project(HM.cam);
    const off = v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05;
    el.style.visibility = off ? 'hidden' : '';
    el.style.left = ((v.x + 1) * 50).toFixed(2) + '%'; el.style.top = ((1 - v.y) * 50).toFixed(2) + '%';
  }
}
Object.assign(ACT, {
  h3tog: () => { HM.off = !HM.off; Store.setJSON('tl.home2d', HM.off); if (HM.off && G3.r) G3.r.domElement.style.display = 'none'; renderView(); }
});
