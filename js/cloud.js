'use strict';
/* ---------- saves that follow you between devices ----------
   Each career slot stays in this browser as before (fast, works offline) and is also copied, compressed,
   into the player's private corner of the artifact's database (data/users/<their id>/), which only they can read.
   On opening the game, and whenever it comes back into view, each slot is compared by its last save time:
   the newer copy wins. A save that is bigger than one document is split into parts that share a generation id. */
const Cloud = {
  db: null, uid: null, ok: false, quiet: false, timers: {}, chain: Promise.resolve(), parts: {},
  CHUNK: 180000,
  key(k) { for (let n = 1; n <= SLOTS; n++) if (k === slotKey(n) || k === metaKey(n)) return n; return 0; },
  head(n) { return this.db.doc(`data/users/${this.uid}/save-${n}`); },
  part(n, k) { return this.db.doc(`data/users/${this.uid}/save-${n}-p${k}`); },
  later(n) { if (!this.ok) return; clearTimeout(this.timers[n]); this.timers[n] = setTimeout(() => this.queue(() => this.push(n)), 2500); },
  flush() { for (const n in this.timers) { clearTimeout(this.timers[n]); delete this.timers[n]; this.queue(() => this.push(+n)); } },
  queue(f) { this.chain = this.chain.then(f).catch(e => console.warn('Cloud save', e && (e.code || e.message || e))); return this.chain; },
  async pack(txt) {
    if (typeof CompressionStream !== 'function') return { z: 0, d: txt };
    const buf = await new Response(new Blob([txt]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
    const u = new Uint8Array(buf); let s = '';
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return { z: 1, d: btoa(s) };
  },
  async unpack(z, d) {
    if (!z) return d;
    const b = atob(d), u = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  },
  async push(n) {
    const raw = Store.get(slotKey(n)), meta = Store.getJSON(metaKey(n));
    const old = this.parts[n] || 0;
    if (!raw) { await this.head(n).set({ gone: true, at: Date.now() }); this.parts[n] = 0; }
    else {
      const p = await this.pack(raw), gen = Date.now().toString(36), ch = [];
      for (let i = 0; i < p.d.length; i += this.CHUNK) ch.push(p.d.slice(i, i + this.CHUNK));
      for (let k = 1; k < ch.length; k++) await this.part(n, k).set({ gen, d: ch[k] });
      await this.head(n).set({ v: 1, gen, z: p.z, parts: ch.length, d: ch[0], at: (meta && meta.at) || Date.now(), meta: meta || null });
      this.parts[n] = ch.length;
    }
    this.mark(n);
    for (let k = Math.max(1, this.parts[n]); k < old; k++) await this.part(n, k).delete();
  },
  same(a, b) { return !!a && !!b && a.nation === b.nation && a.club === b.club && a.mgr === b.mgr; },
  mark(n) { Store.set('tl.cloud-' + n, '1'); },
  async pull(n, h, to = n) {
    const ch = [h.d];
    for (let k = 1; k < h.parts; k++) { const s = await this.part(n, k).get(), b = s.exists && s.data(); if (!b || b.gen !== h.gen) return false; ch.push(b.d); }
    const txt = await this.unpack(h.z, ch.join(''));
    const s = JSON.parse(txt); if (!s || !s.u || !s.clubs) return false;
    this.quiet = true;
    try { Store.set(slotKey(to), txt); Store.setJSON(metaKey(to), h.meta || Object.assign(metaOf(s), { at: h.at })); } finally { this.quiet = false; }
    if (to !== n) this.later(to); else this.mark(n);
    return true;
  },
  /* compare every slot with its cloud copy; the newer one wins */
  async sync() {
    if (!this.ok) return;
    const got = [], moved = [], clash = [], heads = {};
    for (let n = 1; n <= SLOTS; n++) { const snap = await this.head(n).get(); heads[n] = snap.metadata && snap.metadata.fromCache ? undefined : snap.exists ? snap.data() : null; }
    for (let n = 1; n <= SLOTS; n++) {
      if (heads[n] === undefined) continue;
      const h = heads[n], raw = Store.get(slotKey(n)), lm = raw && slotMeta(n), la = (lm && lm.at) || 0;
      if (h && !h.gone) this.parts[n] = h.parts || 1;
      /* the first time this device meets the cloud, a different career in the same slot is kept, not overwritten */
      if (h && !h.gone && raw && !Store.get('tl.cloud-' + n) && !this.same(h.meta, lm)) {
        const free = [...Array(SLOTS)].map((_, i) => i + 1).find(k => k !== n && !Store.get(slotKey(k)) && !moved.includes(k) && !(heads[k] && !heads[k].gone));
        if (free && await this.pull(n, h, free)) { moved.push(free); got.push(free); await this.push(free); await this.push(n); }
        else clash.push(n);
        continue;
      }
      const busy = n === SLOT && S && S.u && (typeof M !== 'undefined' && M);
      if (h && h.gone) { if (raw && h.at > la && !busy) { this.quiet = true; deleteSlot(n); this.quiet = false; got.push(n); } else if (raw && la > h.at) await this.push(n); }
      else if (h && (!raw || h.at > la)) { if (!busy && await this.pull(n, h)) got.push(n); }
      else if (raw && (!h || la > h.at)) await this.push(n);
    }
    if (clash.length) toast(`Plads ${clash.join(' og ')} har en anden karriere på din Claude-konto end her, og der er ingen ledig plads. Slet eller eksportér den ene, så kan de synkroniseres.`);
    if (!got.length) return;
    if (!S || !S.u) { if (typeof renderStart === 'function' && document.querySelector('.start')) renderStart(); toast('Dine karrierer er hentet fra din Claude-konto.'); }
    else if (got.includes(SLOT) && !(typeof M !== 'undefined' && M)) {
      const s = loadSave(SLOT); if (s && s.u) { S = s; HSEL = null; PICK = null; renderHub(); toast('Hentede en nyere udgave af karrieren fra din anden enhed.'); }
      else { S = null; renderStart(); }
    }
  },
  async init() {
    if (!window.claude || typeof window.claude.use !== 'function') return;
    try {
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      const uid = db && user ? await user.id() : null;
      if (!uid) return;
      this.db = db; this.uid = uid; this.ok = true;
      await this.queue(() => this.sync());
      const sv = document.querySelector('.cloudnote'); if (sv) sv.hidden = false;
    } catch (e) { console.warn('Cloud saves unavailable', e && (e.code || e.message || e)); this.ok = false; }
  }
};
/* every write of a slot, from any path (saving, copying, importing, deleting), schedules its upload */
{
  const b = Store.backend, set = b.set, del = b.del;
  b.set = (k, v) => { const r = set(k, v); const n = Cloud.key(k); if (n && !Cloud.quiet) Cloud.later(n); return r; };
  b.del = k => { del(k); const n = Cloud.key(k); if (n && !Cloud.quiet) Cloud.later(n); };
}
document.addEventListener('visibilitychange', () => {
  if (!Cloud.ok) return;
  if (document.hidden) Cloud.flush();
  else Cloud.queue(() => Cloud.sync());
});
window.addEventListener('pagehide', () => Cloud.flush());
Cloud.init();
