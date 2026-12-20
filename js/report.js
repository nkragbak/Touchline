'use strict';
/* ================= post-match analysis =================
   matchReport() turns the live match into a plain object (names, not ids, so it survives transfers and retirements);
   analysisHTML(R) draws it: the xG race, both shot maps, the numbers, ratings with reasons and the assistant's verdict. */
function rgbDist(a, b) { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); }
function matchReport() {
  const c = myClub(), o = oppClub(), st = M.st, sl = st.sl || [];
  const col = { u: teamCol(kit(true)), o: teamCol(kit(false)) };
  // two kits that look alike on the chart: the opponents fall back to a neutral that stands apart
  if (rgbDist(col.u, col.o) < 110) col.o = rgbDist(col.u, '#e0b35a') > 120 ? '#e0b35a' : '#cfd8d2';
  const name = id => { const p = P(+id); return p ? pname(p) : '?'; };
  const subOn = {}, subOff = {};
  for (const x of M.subL || []) { subOn[x.in] = x.m; subOff[x.out] = x.m; }
  const players = s => Object.entries(M.played[s]).map(([id, pos]) => {
    id = +id;
    const mine = sl.filter(x => x.s === s && x.p === id), why = [];
    const g = M.ev.filter(e => e.s === s && e.p === id).length, a = M.ev.filter(e => e.s === s && e.ast === id).length;
    const sv = sl.filter(x => x.s !== s && x.gk === id && x.out === 'saved').length;
    const on = mine.filter(x => x.out === 'goal' || x.out === 'saved').length;
    if (g) why.push({ t: g > 1 ? `${g} mål` : 'Mål', k: 'g' });
    if (a) why.push({ t: a > 1 ? `${a} assister` : 'Assist', k: 'g' });
    if (mine.length && !g) why.push({ t: `${mine.length} skud${on ? `, ${on} på mål` : ''}`, k: '' });
    if (sv) why.push({ t: `${sv} ${sv > 1 ? 'redninger' : 'redning'}`, k: 'g' });
    if (pos === 'GK' && !M.g[s === 'u' ? 'o' : 'u'] && !subOn[id] && !subOff[id]) why.push({ t: 'Rent bur', k: 'g' });
    if ((pos === 'GK' || pos === 'DF') && M.g[s === 'u' ? 'o' : 'u'] >= 3) why.push({ t: `${M.g[s === 'u' ? 'o' : 'u']} mål imod`, k: 'b' });
    if (M.yc[id] === 2) why.push({ t: 'Udvist', k: 'b' }); else if (M.yc[id]) why.push({ t: 'Gult kort', k: 'b' });
    if (M.inj[id]) why.push({ t: 'Skadet', k: 'b' });
    if (subOn[id]) why.push({ t: `Ind ${subOn[id]}′`, k: '' }); else if (subOff[id]) why.push({ t: `Ud ${subOff[id]}′`, k: '' });
    else if ((M.fit[id] ?? 100) < 55 && !M.inj[id]) why.push({ t: `Træt (${Math.round(M.fit[id])}%)`, k: 'b' });
    // the same final rating finishMatch saves: a nudge for the result, and a clean-sheet bonus for our back line
    let r = (M.rat[id] ?? 6.2) + (M.g.u > M.g.o ? 0.2 : M.g.u < M.g.o ? -0.2 : 0) * (s === 'u' ? 1 : -1);
    if (s === 'u' && (pos === 'DF' || pos === 'GK') && M.g.o === 0) r += 0.5;
    if (!why.length) why.push({ t: r >= 6.6 ? 'Solid' : r < 6.1 ? 'Bagud på point' : 'Stille kamp', k: '' });
    return { id, n: name(id), pos, r: Math.round(clamp(r, 3, 10) * 10) / 10, fit: Math.round(M.fit[id] ?? 0), why, sub: !!subOn[id] };
  }).sort((a, b) => a.sub - b.sub || POS.indexOf(a.pos) - POS.indexOf(b.pos));
  const R = {
    id: M.no, s: S.season, wk: S.week, home: M.home, cup: !!M.fix.cup, tournament: M.fix.intl!=null ? intLabel(M.fix) : null, et: !!M.et, pens: M.pens ? { ...M.pens } : null,
    name: { u: c.short, o: o.short }, full: { u: c.name, o: o.name }, col, g: { ...M.g }, len: Math.max(M.et ? 120 : 90, M.min),
    st: { shots: { ...st.shots }, on: { ...st.on }, xg: { u: +st.xg.u.toFixed(2), o: +st.xg.o.toFixed(2) }, poss: { ...st.poss }, pass: { ...st.pass }, passOk: { ...st.passOk },
      corners: { ...st.corners }, fouls: { ...st.fouls }, yel: { ...st.yel }, red: { ...st.red }, grid: st.grid.slice() },
    mo: st.mo.map(m => (m ? [m.u, m.o] : [0, 0])),
    sl: sl.map(x => ({ s: x.s, m: x.m, n: name(x.p), xg: x.xg, d: x.d, off: x.off, h: x.h, out: x.out })),
    ev: M.ev.map(e => ({ s: e.s, m: e.min, n: name(e.p), a: e.ast ? name(e.ast) : null })),
    pl: { u: players('u'), o: players('o') },
    cid: { u: c.id, o: o.id },
    plan: M.plan ? { k: M.plan.k, mark: M.plan.mark != null ? name(M.plan.mark) : null } : null,
    mu: Object.entries(M.muMin || {}).map(([k, m]) => ({ s: k[0], n: M.muInfo[k].n, e: M.muInfo[k].e, m })).sort((a, b) => b.m - a.m)
  };
  R.tips = matchTips(R);
  const recent=(U().reps||[]).filter(x=>x.id!==R.id).slice(-4).concat(R);
  if(recent.length>1){
    const total=k=>recent.reduce((a,x)=>a+x.g[k],0), expected=k=>recent.reduce((a,x)=>a+x.st.xg[k],0);
    R.tips.unshift({tone:'n',t:`Seneste ${recent.length} kampe · ${total('u')}–${total('o')} i mål, ${dec(expected('u'))}–${dec(expected('o'))} i xG. ${expected('u')<expected('o')?'Se efter en taktisk fordel før næste kamp.':'Vi skaber mindst lige så meget som modstanderne.'}`});
  }
  return R;
}
/* the assistant's read of the match: what decided it and what to change */
function matchTips(R) {
  const st = R.st, T = [], g = R.g, xg = st.xg, us = R.name.u, them = R.name.o;
  const sh = s => R.sl.filter(x => x.s === s);
  const add = (w, tone, t) => T.push({ w, tone, t });
  // chances: who deserved what
  const dx = xg.u - xg.o;
  if (Math.abs(dx) < 0.35) add(2, 'n', `Ikke meget at vælge imellem på chancerne (xG ${dec(xg.u)} mod ${dec(xg.o)}).`);
  else if (dx > 0) add(2 + dx, g.u >= g.o ? 'g' : 'b', `Vi skabte de bedste chancer, xG ${dec(xg.u)} mod ${dec(xg.o)}${g.u < g.o ? ', og tabte alligevel. En anden dag er det en sejr.' : g.u === g.o ? '. Det burde have været en sejr.' : '. Et fortjent resultat.'}`);
  else add(2 - dx, g.u > g.o ? 'n' : 'b', `${them} havde de bedste chancer, xG ${dec(xg.o)} mod ${dec(xg.u)}${g.u > g.o ? '. Vi havde heldet med os.' : '.'}`);
  // finishing
  const fin = g.u - xg.u;
  if (fin >= 0.9) add(1.5 + fin, 'g', `Kynisk: ${g.u} mål på ${dec(xg.u)} xG.`);
  else if (fin <= -0.9) { const big = sh('u').filter(x => x.xg >= 0.3 && x.out !== 'goal').length; add(1.5 - fin, 'b', `Ødsle foran mål: ${g.u} på ${dec(xg.u)} xG${big ? `, og ${big} ${big > 1 ? 'store chancer' : 'stor chance'} brændt` : ''}. Overvej afslutningstræning, hvis det gentager sig.`); }
  // their finishing / our keeper
  const kp = g.o - xg.o, gk = R.pl.u.find(p => p.pos === 'GK');
  if (kp <= -0.9 && gk) add(1.4 - kp, 'g', `${gk.n} holdt os inde i kampen: ${g.o} mål imod på ${dec(xg.o)} xG imod.`);
  else if (kp >= 1) add(1.2 + kp, 'b', `${them} scorede ${g.o} på kun ${dec(xg.o)} xG. De var skarpe foran mål; forsvaret kunne ikke gøre meget mere.`);
  // shot quality
  const su = sh('u');
  if (su.length >= 8 && xg.u / su.length < 0.09) add(1.6, 'b', `${su.length} skud, men kun ${dec(xg.u)} xG: for mange fra lang afstand. Spil bolden tættere på, før I skyder.`);
  // spells of pressure, fifteen minutes at a time
  const win = (a, b, k) => R.mo.slice(a, b).reduce((s, m) => s + m[k], 0);
  let best = null;
  for (let a = 0; a + 15 <= R.mo.length; a += 5) { const u = win(a, a + 15, 0), o = win(a, a + 15, 1), sh_ = o / Math.max(1, u + o); if (o >= 12 && (!best || sh_ > best.sh)) best = { a, sh: sh_ }; }
  if (best && best.sh >= 0.66) add(1 + best.sh, 'b', `Deres bedste periode var fra ${best.a}′ til ${best.a + 15}′, med ${Math.round(best.sh * 100)}% af presset. En anden formation eller en tidligere udskiftning kunne have brudt den.`);
  // passing
  const acc = s => (st.pass[s] ? Math.round(st.passOk[s] / st.pass[s] * 100) : 0);
  if (st.pass.u > 30 && acc('u') < 72) add(1.4, 'b', `Vi blev ved med at give bolden væk (${acc('u')}% rigtige afleveringer). Kortere afleveringer eller en mindre risikabel mentalitet ville hjælpe os med at holde på den.`);
  else if (st.pass.u > 30 && acc('u') >= 85) add(0.8, 'g', `Rolige på bolden: ${acc('u')}% af afleveringerne fandt en medspiller.`);
  // where our play went
  const att = [0, 1, 2].map(l => st.grid.filter((_, i) => i % 3 === l && Math.floor(i / 3) >= 3).reduce((a, b) => a + b, 0));
  const tot = att.reduce((a, b) => a + b, 0);
  if (tot > 30) { const l = att.indexOf(Math.max(...att)), p = Math.round(att[l] / tot * 100); if (l !== 1 && p >= 44) add(0.9, 'n', `Det meste af vores spil på deres banehalvdel gik ned ad ${l === 0 ? 'venstre' : 'højre'} side (${p}%).`); }
  // fitness and discipline
  const tired = R.pl.u.filter(p => p.why.some(w => w.t.startsWith('Træt')));
  if (tired.length) add(1.3, 'b', `${tired.slice(0, 3).map(p => `${p.n} (${p.fit}%)`).join(', ')} var helt flade til sidst. Giv hvile eller rotér før næste kamp.`);
  if (st.red.u) add(1.8, 'b', 'Et rødt kort kostede os: at spille en mand i undertal ændrer hele kampen.');
  else if (st.yel.u >= 3) add(1, 'b', `${st.yel.u} gule kort. Hidsigpropper og et højt pres samler kort.`);
  // the game plan
  if (R.plan && R.plan.k === 'mark' && R.plan.mark) {
    const his = R.sl.filter(x => x.s === 'o' && x.n === R.plan.mark), g_ = his.filter(x => x.out === 'goal').length;
    if (g_) add(2.2, 'b', `Mandsopdækningen af ${R.plan.mark} stoppede ham ikke: han scorede${g_ > 1 ? ' ' + g_ + ' gange' : ''}.`);
    else add(1.7, 'g', `Mandsopdækningen af ${R.plan.mark} virkede: ${his.length ? `kun ${his.length} skud, ingen mål` : 'han fik ikke et eneste skud af'}.`);
  } else if (R.plan && R.plan.k !== 'none' && PLANS[R.plan.k]) add(0.7, 'n', `Kampplan: ${PLANS[R.plan.k].n.toLowerCase()}.`);
  return T.sort((a, b) => b.w - a.w).slice(0, 4);
}

/* ---------- drawing ---------- */
let ANR = null;
function analysisHTML(R) {
  const c = R.col, nm = R.name, H_ = R.home ? 'u' : 'o', A_ = R.home ? 'o' : 'u';
  const sw = s => `<i class="sw" style="background:${c[s]}"></i>`;
  const tn = s => R.cid ? clink(clubById(R.cid[s]), esc(R.full[s])) : esc(R.full[s]);
  const score = `${tn(H_)} ${R.g[H_]}–${R.g[A_]} ${tn(A_)}`;
  const res = R.pens ? (R.pens.u > R.pens.o ? 'Vundet efter straffespark' : 'Tabt efter straffespark') : R.g.u > R.g.o ? 'Sejr' : R.g.u === R.g.o ? 'Uafgjort' : 'Nederlag';
  // xG race: cumulative expected goals, minute by minute
  const W = 560, Hh = 190, pl = 30, pb = 22, pt = 10, len = R.len;
  const cum = { u: [0], o: [0] };
  for (let m = 1; m <= len; m++) for (const s of ['u', 'o']) cum[s][m] = cum[s][m - 1] + R.sl.filter(x => x.s === s && x.m === m).reduce((a, x) => a + x.xg, 0);
  const top = Math.max(1, Math.ceil(Math.max(cum.u[len], cum.o[len]) * 2) / 2);
  const X = m => pl + m / len * (W - pl - 6), Y = v => pt + (1 - v / top) * (Hh - pt - pb);
  const path = s => { let d = `M${X(0)},${Y(0)}`; for (let m = 1; m <= len; m++) if (cum[s][m] !== cum[s][m - 1]) d += `H${X(m).toFixed(1)}V${Y(cum[s][m]).toFixed(1)}`; return d + `H${X(len)}`; };
  let grid = '';
  for (let v = 0; v <= top + 1e-6; v += top > 2 ? 1 : 0.5) grid += `<line x1="${pl}" x2="${W - 6}" y1="${Y(v)}" y2="${Y(v)}" stroke="rgba(255,255,255,${v ? 0.08 : 0.25})"/><text x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end">${v % 1 ? dec(v) : v}</text>`;
  const ticks = (len > 90 ? [0, 15, 30, 45, 60, 75, 90, 105, 120] : [0, 15, 30, 45, 60, 75, 90]).map(t => `<text x="${X(t)}" y="${Hh - 6}" text-anchor="middle">${t}′</text>`).join('');
  const dash = rgbDist(c.u, c.o) < 110 ? ' stroke-dasharray="5 3"' : '';
  const gm = R.sl.filter(x => x.out === 'goal').map(x => `<circle cx="${X(x.m)}" cy="${Y(cum[x.s][x.m])}" r="5.5" fill="${c[x.s]}" stroke="#0c1d14" stroke-width="2"/>`).join('');
  const endLbl = ['u', 'o'].map(s => ({ s, y: Y(cum[s][len]) })).sort((a, b) => a.y - b.y);
  if (endLbl[1].y - endLbl[0].y < 14) { endLbl[0].y -= 7; endLbl[1].y += 7; }
  const race = `<section class="dcard"><h4>Forventede mål undervejs <small>xG ${dec(R.st.xg.u)} – ${dec(R.st.xg.o)}</small></h4>
    <div class="leg"><span>${sw('u')}${esc(nm.u)}</span><span>${sw('o')}${esc(nm.o)}${dash ? ' (stiplet)' : ''}</span><span><i class="gdot"></i>Mål</span></div>
    <div class="anwrap"><svg viewBox="0 0 ${W + 44} ${Hh}" class="msvg anrace" role="img" aria-label="Forventede mål samlet: ${esc(nm.u)} ${dec(R.st.xg.u)}, ${esc(nm.o)} ${dec(R.st.xg.o)}">
      ${grid}${ticks}<line x1="${X(45)}" x2="${X(45)}" y1="${pt}" y2="${Hh - pb}" stroke="rgba(255,255,255,.18)" stroke-dasharray="2 3"/>
      <path d="${path('o')}" fill="none" stroke="${c.o}" stroke-width="2"${dash}/><path d="${path('u')}" fill="none" stroke="${c.u}" stroke-width="2"/>${gm}
      ${endLbl.map(e => `<text x="${W - 2}" y="${e.y + 4}" class="lbl">${esc(nm[e.s])}</text>`).join('')}
      <line class="xh" x1="0" x2="0" y1="${pt}" y2="${Hh - pb}" stroke="rgba(255,255,255,.5)" visibility="hidden"/>
      <rect class="hit" x="${pl}" y="0" width="${W - pl}" height="${Hh - pb}" fill="transparent"/></svg></div></section>`;
  // shot maps: each side's attacking half, goal at the top
  const map = s => {
    const w = 250, h = 140, k = w / 68, gx = w / 2;
    const P_ = (d, off) => { const along = Math.sqrt(Math.max(0, d * d - off * off)); return [gx + off * k, 6 + along * k]; };
    const pitch = `<rect x="0" y="0" width="${w}" height="${h}" rx="4" fill="#123222"/><g fill="none" stroke="rgba(255,255,255,.4)" stroke-width="1.2"><rect x="${gx - 20.16 * k}" y="6" width="${40.32 * k}" height="${16.5 * k}"/><rect x="${gx - 9.16 * k}" y="6" width="${18.32 * k}" height="${5.5 * k}"/><line x1="2" x2="${w - 2}" y1="6" y2="6"/><path d="M${gx - 7.3 * k},${6 + 16.5 * k} A${9.15 * k},${9.15 * k} 0 0 0 ${gx + 7.3 * k},${6 + 16.5 * k}"/></g><rect x="${gx - 3.66 * k}" y="1" width="${7.32 * k}" height="5" fill="rgba(255,255,255,.75)"/><circle cx="${gx}" cy="${6 + 11 * k}" r="1.5" fill="rgba(255,255,255,.6)"/>`;
    const dots = R.sl.filter(x => x.s === s).sort((a, b) => b.xg - a.xg).map(x => {
      const [px, py] = P_(Math.min(x.d, 34), x.off), r = 3.5 + Math.sqrt(x.xg) * 9, goal = x.out === 'goal';
      const tip = `${x.m}′ ${x.n}${x.h ? ' (hovedstød)' : ''} · xG ${dec(x.xg, 2)} · ${{ goal: 'Mål', saved: 'Reddet', wide: 'Forbi', blocked: 'Blokeret' }[x.out] || 'Skud'}`;
      return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${r.toFixed(1)}" fill="${goal ? c[s] : 'rgba(18,50,34,.6)'}" stroke="${goal ? '#fff' : c[s]}" stroke-width="2" data-tip="${esc(tip)}"/>`;
    }).join('');
    const n = R.sl.filter(x => x.s === s).length;
    return `<div class="smap"><b>${sw(s)}${esc(nm[s])} <small>${n} skud · ${dec(R.st.xg[s])} xG</small></b><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(nm[s])} shot map">${pitch}${dots}</svg></div>`;
  };
  const maps = `<section class="dcard"><h4>Skudkort <small>større = bedre chance</small></h4>
    <div class="leg"><span><i class="gdot fill"></i>Mål</span><span><i class="gdot ring"></i>Ikke mål</span></div><div class="smaps">${map('u')}${map('o')}</div></section>`;
  // numbers
  const pct = (a, b) => (a + b ? Math.round(a / (a + b) * 100) : 50);
  const row = (l, a, b, fmt = v => v) => { const s = pct(a, b), none = !(a + b);
    return `<li><b>${fmt(a)}</b><span>${l}</span><b>${fmt(b)}</b><div class="split thin"><i style="width:${s}%;background:${none ? '#2c4a3a' : c[H_]}"></i><i style="width:${100 - s}%;background:${none ? '#2c4a3a' : c[A_]}"></i></div></li>`; };
  const st = R.st, acc = s => (st.pass[s] ? Math.round(st.passOk[s] / st.pass[s] * 100) : 0), big = s => R.sl.filter(x => x.s === s && x.xg >= 0.3).length;
  const stats = `<section class="dcard dtab"><h4><span>${sw(H_)}${esc(nm[H_])}</span><span>${esc(nm[A_])}${sw(A_)}</span></h4><ul class="srows">
    ${row('Boldbesiddelse', pct(st.poss[H_], st.poss[A_]), 100 - pct(st.poss[H_], st.poss[A_]), v => v + '%')}${row('Forventede mål', st.xg[H_], st.xg[A_], v => dec(v))}
    ${row('Skud', st.shots[H_], st.shots[A_])}${row('På mål', st.on[H_], st.on[A_])}${row('Store chancer', big(H_), big(A_))}
    ${row('Afleveringspræcision', acc(H_), acc(A_), v => v + '%')}${row('Hjørnespark', st.corners[H_], st.corners[A_])}${row('Frispark begået', st.fouls[H_], st.fouls[A_])}${row('Kort', st.yel[H_] + st.red[H_], st.yel[A_] + st.red[A_])}</ul></section>`;
  // ratings
  const all = [...R.pl.u, ...R.pl.o], motm = all.slice().sort((a, b) => b.r - a.r)[0];
  const rcls = r => (r >= 7.5 ? 'hi' : r >= 6.5 ? 'ok' : r >= 5.8 ? 'mid' : 'lo');
  const rrow = p => `<li class="${p === motm ? 'motm' : ''}"><span class="pos ${p.pos}">${POS_N[p.pos]}</span><b>${plink(P(p.id), esc(p.n))}${p === motm ? ' <em title="Kampens spiller">★</em>' : ''}</b><span class="why">${p.why.filter(w => p.pos === "GK" || w.t !== "Rent bur").map(w => `<i class="${w.k}">${esc(w.t)}</i>`).join('')}</span><span class="rt ${rcls(p.r)}">${dec(p.r)}</span></li>`;
  const theirBest = R.pl.o.slice().sort((a, b) => b.r - a.r)[0];
  const rat = `<section class="dcard"><h4>Vores karakterer <small>${theirBest ? `deres bedste: ${esc(theirBest.n)} ${dec(theirBest.r)}` : ''}</small></h4><ul class="anrat">${R.pl.u.map(rrow).join('')}</ul>
    ${motm && R.pl.o.includes(motm) ? `<p class="dsub">Kampens spiller: ${plink(P(motm.id), esc(motm.n))} (${R.cid ? clink(clubById(R.cid.o), esc(nm.o)) : esc(nm.o)}), ${dec(motm.r)}</p>` : ''}</section>`;
  const tips = `<section class="dcard antips"><h4>Assistentens vurdering</h4><ul>${R.tips.map(t => `<li class="${t.tone}"><i aria-hidden="true">${t.tone === 'g' ? '▲' : t.tone === 'b' ? '▼' : '•'}</i><span>${esc(t.t)}</span></li>`).join('') || '<li class="n"><i>•</i><span>Intet skilte sig ud. En helt almindelig eftermiddag.</span></li>'}</ul></section>`;
  const mus = R.mu ? `<section class="dcard anmu"><h4>Taktiske fordele <small>minutter i kraft</small></h4>${R.mu.length ? `<ul>${R.mu.map(x => `<li class="${x.s === 'u' ? 'g' : 'b'}"><i aria-hidden="true">${x.s === 'u' ? '▲' : '▼'}</i><span><b>${esc(x.n)}</b> for ${esc(nm[x.s])} · ${esc(x.e)}</span><em>${x.m} min.</em></li>`).join('')}</ul>` : '<p class="dsub">Ingen af holdene havde en taktisk fordel i kampen.</p>'}</section>` : '';
  const goals = R.ev.length ? `<p class="angoals">${R.ev.map(e => `${sw(e.s)}${esc(e.n)} ${e.m}′${e.a ? ` <small>(${esc(e.a)})</small>` : ''}`).join(' · ')}</p>` : '';
  return `<div class="anhead"><small>${res}${R.tournament ? ' · '+esc(R.tournament) : R.cup ? ' · pokal' : ''}${R.et && !R.pens ? ' · efter forlænget spilletid' : ''}${R.pens ? ` · ${R.pens.u}–${R.pens.o} i straffespark` : ''}</small><h2>${score}</h2>${goals}</div>
    <div class="dgrid"><div class="dcol">${tips}${mus}${race}${maps}</div><div class="dcol">${stats}${rat}</div></div><div class="antip" hidden></div>`;
}
function showAnalysis(R) {
  if (!R) return;
  ANR = R;
  modal(analysisHTML(R), false, 'an'); document.getElementById('modal').dataset.re = 'an';
  const box = document.querySelector('#modal .mbox'), tip = box.querySelector('.antip');
  const show = (txt, e) => { tip.hidden = false; tip.textContent = txt; const b = box.getBoundingClientRect(); let x = e.clientX - b.left + box.scrollLeft + 14, y = e.clientY - b.top + box.scrollTop + 14; if (x + 220 > box.clientWidth) x -= 240; tip.style.left = x + 'px'; tip.style.top = y + 'px'; };
  box.addEventListener('pointermove', e => {
    const t = e.target.closest('[data-tip]');
    const svg = e.target.closest('.anrace');
    const xh = box.querySelector('.anrace .xh');
    if (svg && e.target.classList.contains('hit')) {
      const r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal, sx = (e.clientX - r.left) / r.width * vb.width, len = ANR.len;
      const m = clamp(Math.round((sx - 30) / (560 - 36) * len), 0, len), X = 30 + m / len * (560 - 36);
      xh.setAttribute('x1', X); xh.setAttribute('x2', X); xh.setAttribute('visibility', 'visible');
      const cu = s => ANR.sl.filter(x => x.s === s && x.m <= m).reduce((a, x) => a + x.xg, 0);
      const now = ANR.sl.filter(x => x.m === m).map(x => `${ANR.name[x.s]}: ${x.n} ${x.out === 'goal' ? 'MÅL' : 'skud'} (${dec(x.xg, 2)})`).join('\n');
      return show(`${m}′  ·  ${ANR.name.u} ${dec(cu('u'), 2)}  ·  ${ANR.name.o} ${dec(cu('o'), 2)}${now ? '\n' + now : ''}`, e);
    }
    if (xh) xh.setAttribute('visibility', 'hidden');
    if (t) return show(t.dataset.tip, e);
    tip.hidden = true;
  });
  box.addEventListener('pointerleave', () => { tip.hidden = true; });
}
/* the last few reports are kept with the save so they can be opened again from the inbox */
function keepReport(R) {
  const u = U(); u.reps = (u.reps || []).filter(x => x.id !== R.id); u.reps.push(R);
  while (u.reps.length > 5) u.reps.shift();
}
