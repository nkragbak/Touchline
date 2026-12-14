'use strict';
/* ---------- tactical advantages ----------
   A handful of situations where how two sides line up and play meets their players' strengths. Each one has a plain
   condition, a bounded effect on the ratings of one side, and a counter. They are always shown openly: before the match
   (Taktiske fordele), during it (Hold og taktik) and in the analysis afterwards.
   A side is { lineup: [{ p, pos, side }], tac: { formation, mentality, press, style, width } }. */
const MU_CAP = 0.1; /* the most all advantages together can move one rating, either way */
const avgOf = (xs, k) => xs.length ? xs.reduce((t, x) => t + x.p.a[k], 0) / xs.length : 0;
const muCB = L => L.lineup.filter(x => x.pos === 'DF' && x.side === 'C');
const muFW = L => L.lineup.filter(x => x.pos === 'FW');
const muMid = L => L.lineup.filter(x => x.pos === 'MF' && x.side === 'C').length;
/* players working a flank: our wide midfielders and forwards, plus the full-back when we play wide */
const muFlankAtt = (L, sd) => L.lineup.filter(x => x.side === sd && (x.pos === 'MF' || x.pos === 'FW' || (x.pos === 'DF' && (L.tac.width ?? 1) === 2))).length;
/* players defending a flank: full-backs and wide midfielders (who tuck in when the side plays narrow) */
const muFlankDef = (L, sd) => L.lineup.filter(x => x.side === sd && x.pos === 'DF').length + L.lineup.filter(x => x.side === sd && x.pos === 'MF').length * ((L.tac.width ?? 1) === 0 ? 0.5 : 1);
const r1 = v => Math.round(v);
/* who covers a flank, in words: "1 til at dække", or "kun en kantspiller, der trækker ind" when the side plays narrow */
function muCover(L, sd) {
  const df = L.lineup.filter(x => x.side === sd && x.pos === 'DF').length, mf = L.lineup.filter(x => x.side === sd && x.pos === 'MF').length;
  if ((L.tac.width ?? 1) !== 0 || !mf) return df + mf ? `${df + mf} til at dække` : 'ingen til at dække';
  const wing = mf === 1 ? 'en kantspiller, der trækker ind' : `${mf} kantspillere, der trækker ind`;
  return df ? `${df === 1 ? 'en back' : df + ' backer'} og ${wing}` : `kun ${wing}`;
}

/* each rule looks at A (who would gain) against B; it returns null or the advantage */
const MU_RULES = [
  { k: 'pace', n: 'Fart i ryggen på forsvaret',
    test(A, B) {
      const high = (B.tac.press ?? 1) === 2 || (B.tac.mentality || 0) >= 1, fw = avgOf(muFW(A), 'pac'), cb = avgOf(muCB(B), 'pac');
      if (!muFW(A).length || !muCB(B).length) return null;
      return high && fw - cb >= 2 ? { mod: { att: 1.06 }, why: `angribere med fart ${r1(fw)} mod midtstoppere med fart ${r1(cb)}, og forsvaret ligger højt`, fix: 'ligge dybere (lavt pres, forsigtig) eller spille hurtigere midtstoppere' } : null;
    } },
  { k: 'press', n: 'Pres på en svag opbygning',
    test(A, B) {
      const bu = B.lineup.filter(x => (x.pos === 'DF' && x.side === 'C') || x.pos === 'GK'), pas = avgOf(bu, 'pas');
      if ((A.tac.press ?? 1) !== 2 || (B.tac.style ?? 1) === 2 || !bu.length) return null;
      return pas <= 8.5 ? { opp: { mid: 0.94 }, fades: true, why: `højt pres mod en opbygning, hvor midtstoppere og målmand i snit har ${r1(pas)} i aflevering`, fix: 'spille direkte, så bolden går over presset' } : null;
    } },
  { k: 'mid', n: 'Overtal på midten',
    test(A, B) {
      const a = muMid(A), b = muMid(B);
      if (a <= b) return null;
      const direct = (B.tac.style ?? 1) === 2;
      return { mod: { mid: direct ? 1.03 : 1.06 }, why: `${a} centrale midtbanespillere mod ${b}${direct ? ', men de spiller direkte hen over midten, så det tæller kun halvt' : ''}`, fix: direct ? '' : 'spille direkte, så bolden går hen over midtbanen, eller spille med flere centrale midtbanefolk' };
    } },
  { k: 'flank', n: 'Overtal på en kant',
    test(A, B) {
      if ((A.tac.width ?? 1) === 0) return null;
      let best = null;
      for (const sd of ['L', 'R']) {
        const a = muFlankAtt(A, sd), b = muFlankDef(B, sd === 'L' ? 'R' : 'L');
        if (a - b >= 1 && (!best || a - b > best.d)) best = { sd, a, b, d: a - b };
      }
      return best ? { mod: { att: 1.05 }, flank: best.sd, why: `${best.a} mand frem på ${best.sd === 'L' ? 'venstre' : 'højre'} kant mod ${muCover(B, best.sd === 'L' ? 'R' : 'L')}`, fix: 'spille med kantspillere eller wingbacks på den side, eller lade backen blive hjemme' } : null;
    } },
  { k: 'air', n: 'Styrke i luften',
    test(A, B) {
      const fw = muFW(A), cb = muCB(B);
      if (!fw.length || !cb.length || !((A.tac.style ?? 1) === 2 || (A.tac.width ?? 1) === 2)) return null;
      const big = Math.max(...fw.map(x => x.p.a.phy)), d = Math.min(...cb.map(x => x.p.a.phy));
      return big - d >= 1 ? { mod: { att: 1.05 }, why: `en angriber med fysik ${big} mod en midtstopper med ${d}, og bolden kommer i luften`, fix: 'holde bolden nede (korte afleveringer og normal bredde) eller spille stærkere midtstoppere' } : null;
    } }
];

/* every advantage in a meeting of two sides; s says who has it ('u' = side A, 'o' = side B) */
function matchups(A, B) {
  const out = [];
  for (const r of MU_RULES) for (const [s, X, Y] of [['u', A, B], ['o', B, A]]) {
    const t = r.test(X, Y); if (t) out.push({ k: r.k, n: r.n, s, ...t });
  }
  return out;
}
/* the multipliers for each side; an advantage that fades (pressing) is half as strong after an hour */
function muMods(list, min) {
  const m = { u: { att: 1, mid: 1, def: 1 }, o: { att: 1, mid: 1, def: 1 } };
  for (const x of list) {
    const f = x.fades && min > 60 ? 0.5 : 1, other = x.s === 'u' ? 'o' : 'u';
    for (const [k, v] of Object.entries(x.mod || {})) m[x.s][k] *= 1 + (v - 1) * f;
    for (const [k, v] of Object.entries(x.opp || {})) m[other][k] *= 1 + (v - 1) * f;
  }
  for (const s of ['u', 'o']) for (const k of ['att', 'mid', 'def']) m[s][k] = clamp(m[s][k], 1 - MU_CAP, 1 + MU_CAP);
  return m;
}
const muApply = (r, m) => ({ ...r, att: r.att * m.att, mid: r.mid * m.mid, def: r.def * m.def });
/* the net value of the advantages for side u, as one number (about +0.06 for one advantage) */
function muNet(list) { const m = muMods(list, 0); return (m.u.att / m.o.def + m.u.mid / m.o.mid + m.u.def / m.o.att) - 3; }
/* the effect in words, from the side that has it: "+6 % angreb" or "−6 % midtbane for dem" */
function muEffect(x, ours) {
  const k = { att: 'angreb', mid: 'midtbane', def: 'forsvar' };
  const own = Object.entries(x.mod || {}).map(([a, v]) => `+${Math.round((v - 1) * 100)} % ${k[a]}`);
  const opp = Object.entries(x.opp || {}).map(([a, v]) => `−${Math.round((1 - v) * 100)} % ${k[a]} for ${ours && x.s === 'o' ? 'os' : 'modstanderen'}`);
  return [...own, ...opp].join(', ');
}

/* the opponent's choice: from their usual style, try changing one setting, and take it if it clearly helps them */
const MU_KEYS = { press: [0, 1, 2], style: [0, 1, 2], width: [0, 1, 2] };
function muAdapt(U_, O) {
  const base = -muNet(matchups(U_, O)); let best = { v: base + 0.02, tac: null };
  for (const [k, vals] of Object.entries(MU_KEYS)) for (const v of vals) {
    if ((O.tac[k] ?? 1) === v) continue;
    const tac = { ...O.tac, [k]: v }, val = -muNet(matchups(U_, { ...O, tac }));
    if (val > best.v) best = { v: val, tac, k, val: v };
  }
  if (!best.tac) return null;
  // what the change does for them: advantages won, and ours taken away
  const before = matchups(U_, O), after = matchups(U_, { ...O, tac: best.tac }), has = (l, x) => l.some(y => y.k === x.k && y.s === x.s);
  best.gain = after.filter(x => x.s === 'o' && !has(before, x)).map(x => x.n.toLowerCase());
  best.stop = before.filter(x => x.s === 'u' && !has(after, x)).map(x => x.n.toLowerCase());
  return best;
}

/* the opponent as they will line up against us: their usual style, adapted when it clearly pays */
function muOpp(U_, O) { const a = muAdapt(U_, O); return a ? { ...O, tac: a.tac, adapt: a } : O; }
const muAdaptText = (a, who = 'De') => `${who} skifter til ${MU_WHAT[a.k][a.val]} for at ${[...(a.gain || []).map(n => 'få ' + n), ...(a.stop || []).map(n => 'slippe for vores ' + n)].join(' og ') || 'mindske vores fordel'}.`;

/* what-ifs for the player: single changes to our settings that switch an advantage on or off */
const MU_WHAT = { press: ['lavt pres', 'mellempres', 'højt pres'], style: ['korte afleveringer', 'blandede afleveringer', 'direkte spil'], width: ['smal bredde', 'normal bredde', 'bred'] };
/* with adapt, the opponent (O at their usual style) answers each change as they would at kickoff */
function muWhatIfs(U_, O, adapt) {
  const opp = u => adapt ? muOpp(u, O) : O;
  const now = matchups(U_, opp(U_)), key = x => x.k + x.s, has = new Set(now.map(key)), out = [];
  for (const [k, vals] of Object.entries(MU_KEYS)) for (const v of vals) {
    if ((U_.tac[k] ?? 1) === v) continue;
    const U2 = { ...U_, tac: { ...U_.tac, [k]: v } }, then = matchups(U2, opp(U2)), hk = new Set(then.map(key));
    const gain = then.filter(x => !has.has(key(x))), loss = now.filter(x => !hk.has(key(x)));
    if (!gain.length && !loss.length) continue;
    const d = muNet(then) - muNet(now);
    const parts = [...gain.map(x => x.s === 'u' ? `vi får ${x.n.toLowerCase()}` : `de får ${x.n.toLowerCase()}`), ...loss.map(x => x.s === 'u' ? `vi mister ${x.n.toLowerCase()}` : `deres ${x.n.toLowerCase()} forsvinder`)];
    out.push({ k, v, d, t: `Med ${MU_WHAT[k][v]}: ${parts.join(', ')}.` });
  }
  return out.sort((a, b) => b.d - a.d).slice(0, 3);
}

/* the card: who has which advantage, why, and what would change it */
function muCard(U_, O, opts = {}) {
  const O2 = opts.adapt ? muOpp(U_, O) : O, list = matchups(U_, O2), ours = list.filter(x => x.s === 'u'), theirs = list.filter(x => x.s === 'o');
  const item = x => `<li class="mu ${x.s === 'u' ? 'good' : 'bad'}"><b>${esc(x.n)}</b> <span class="mueff">${esc(muEffect(x, true))}${x.fades ? ', halvt efter 60 min.' : ''}</span>
    <small>${x.s === 'u' ? 'Vi har ' : 'De har '}${esc(x.why)}.${x.s === 'o' && x.fix ? ` Modtræk: ${esc(x.fix)}.` : ''}</small></li>`;
  const wi = opts.whatIf === false ? [] : muWhatIfs(U_, O, opts.adapt);
  return `<section class="panel mucard"><h3>Taktiske fordele</h3>
    ${list.length ? `<ul class="mul">${[...ours, ...theirs].map(item).join('')}</ul>` : `<p class="muted">Ingen af holdene har en taktisk fordel. Det afgøres på spillernes kvalitet.</p>`}
    ${wi.length ? `<h4>Hvis du ændrer taktikken</h4><ul class="muw">${wi.map(w => `<li class="${w.d > 0.001 ? 'up' : w.d < -0.001 ? 'down' : ''}">${esc(w.t)}</li>`).join('')}</ul>` : ''}
    ${O2.adapt ? `<p class="muadapt">${esc(muAdaptText(O2.adapt, 'Vi forventer, at de'))}</p>` : ''}
    ${opts.note ? `<p class="muted small">${opts.note}</p>` : ''}</section>`;
}
