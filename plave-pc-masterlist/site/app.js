/* PLAVE photocard masterlist
   Plain JavaScript, no build step.
   Your list is saved online (netlify/functions/masterlist.mjs) and kept in sync
   on every device. Each device also keeps a copy so it works without signal.
   Album and card definitions live in data/albums.js. */
(() => {
  'use strict';

  const MEMBERS = window.MEMBERS || [];
  const ALBUMS = window.ALBUMS || [];
  const MEMBER = Object.fromEntries(MEMBERS.map(m => [m.id, m]));
  const STORE_KEY = 'plave-pc-masterlist-v1';
  const INK = '#141a2b';
  const STEEL = '#8e98b3';
  const SHOP_SUGGESTIONS = ['Weverse Shop', 'Ktown4u', 'Makestar', 'Aladin', 'Yes24', 'Synnara', 'Soundwave', 'Apple Music', 'With Muu', 'Shopee', 'Group order', 'Pop-up store'];
  const OTHER_SOURCES = [
    { id: 'trade', name: 'Trade' },
    { id: 'bought', name: 'Bought the card' },
    { id: 'gift', name: 'Gift' },
    { id: 'other', name: 'Other' },
  ];
  const SOURCE_NAME = Object.fromEntries(OTHER_SOURCES.map(s => [s.id, s.name]));
  const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const ICON = {
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  };

  /* ---------- helpers ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  function fmtDate(iso) {
    if (!iso) return '';
    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d)) return iso;
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function hexToRgb(h) {
    h = String(h).replace('#', '');
    if (h.length === 3) h = h.split('').map(x => x + x).join('');
    const n = parseInt(h, 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(a, b, t) {
    const A = hexToRgb(a), B = hexToRgb(b);
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
  }

  /* ---------- password lock ---------- */
  // SHA-256 in plain JavaScript, so the lock works in every browser.
  const sha256 = (() => {
    const K = [], H0 = [];
    const frac = x => ((x - Math.floor(x)) * 0x100000000) | 0;
    for (let n = 2, c = 0; c < 64; n++) {
      let prime = true;
      for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }
      if (!prime) continue;
      if (c < 8) H0[c] = frac(Math.pow(n, 1 / 2));
      K[c] = frac(Math.pow(n, 1 / 3));
      c++;
    }
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    return str => {
      const msg = Array.from(new TextEncoder().encode(str));
      const bits = msg.length * 8;
      msg.push(0x80);
      while (msg.length % 64 !== 56) msg.push(0);
      const hi = Math.floor(bits / 0x100000000), lo = bits >>> 0;
      for (let i = 3; i >= 0; i--) msg.push((hi >>> (i * 8)) & 255);
      for (let i = 3; i >= 0; i--) msg.push((lo >>> (i * 8)) & 255);
      let h = H0.slice();
      const w = new Array(64);
      for (let off = 0; off < msg.length; off += 64) {
        for (let i = 0; i < 16; i++) {
          const j = off + i * 4;
          w[i] = (msg[j] << 24) | (msg[j + 1] << 16) | (msg[j + 2] << 8) | msg[j + 3];
        }
        for (let i = 16; i < 64; i++) {
          const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
          const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
          w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
        }
        let [a, b, c, d, e, f, g, k] = h;
        for (let i = 0; i < 64; i++) {
          const t1 = (k + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
          const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
          k = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
        }
        h = [a, b, c, d, e, f, g, k].map((v, i) => (v + h[i]) | 0);
      }
      return h.map(v => (v >>> 0).toString(16).padStart(8, '0')).join('');
    };
  })();
  const SALT = 'plave-pc-masterlist:';
  const KEY_STORE = 'plave-pc-unlocked';   // holds sha256(SALT + password), never the password
  const SYNC_KEY = 'plave-pc-sync';
  const hashPassword = pw => sha256(SALT + pw);
  function readKey() {
    try { return localStorage.getItem(KEY_STORE) || sessionStorage.getItem(KEY_STORE) || null; }
    catch (e) { return null; }
  }
  function storeKey(k, remember) {
    try { (remember ? localStorage : sessionStorage).setItem(KEY_STORE, k); } catch (e) { /* this visit only */ }
  }
  function forget() {
    try { localStorage.removeItem(KEY_STORE); } catch (e) { /* ignore */ }
    try { sessionStorage.removeItem(KEY_STORE); } catch (e) { /* ignore */ }
  }
  let authKey = readKey();

  /* ---------- the list ----------
     state = { v, albums, shops, photos, ui }
     Everything except ui is saved online. This device keeps a copy so the site
     opens fast and still works with no signal; changes upload when it can. */
  const now = () => Date.now();
  const blankAlbum = () => ({ opened: [], other: [], labels: {}, tags: {}, cardAt: {}, removed: {}, clearedAt: 0 });
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  function normalizeData(s) {
    s = obj(s);
    const out = { v: 2, albums: {}, shops: Array.isArray(s.shops) ? s.shops.filter(x => typeof x === 'string') : [], photos: {} };
    const src = obj(s.albums);
    Object.keys(src).forEach(k => {
      const a = Object.assign(blankAlbum(), obj(src[k]));
      a.opened = Array.isArray(a.opened) ? a.opened.filter(o => o && o.id) : [];
      a.other = Array.isArray(a.other) ? a.other.filter(o => o && o.id) : [];
      ['labels', 'tags', 'cardAt', 'removed'].forEach(f => { a[f] = obj(a[f]); });
      a.clearedAt = +a.clearedAt || 0;
      a.opened.forEach(o => {
        o.slots = obj(o.slots);
        o.created = +o.created || 0;
        o.updated = +o.updated || o.created;
      });
      a.other.forEach(o => { o.created = +o.created || 0; o.updated = +o.updated || o.created; });
      out.albums[k] = a;
    });
    ALBUMS.forEach(a => { if (!out.albums[a.id]) out.albums[a.id] = blankAlbum(); });
    const ph = obj(s.photos);
    Object.keys(ph).forEach(k => { const p = obj(ph[k]); out.photos[k] = { at: +p.at || 0, del: !!p.del }; });
    return out;
  }
  function normalize(s) {
    s = obj(s);
    const out = normalizeData(s);
    out.ui = Object.assign({ album: ALBUMS[0] && ALBUMS[0].id, tab: 'collection', member: 'all', status: 'all' }, obj(s.ui));
    if (!ALBUMS.some(a => a.id === out.ui.album)) out.ui.album = ALBUMS[0] && ALBUMS[0].id;
    return out;
  }
  const dataOf = s => ({ v: 2, albums: s.albums, shops: s.shops, photos: s.photos });
  const withUi = (data, ui) => Object.assign(normalizeData(data), { ui });
  function hasAnything(s) {
    return Object.values(s.albums).some(a => a.opened.length || a.other.length || Object.keys(a.labels).length || Object.keys(a.tags).length)
      || Object.values(s.photos).some(p => !p.del);
  }

  // Combine two versions of the list (this device and online) without losing
  // anything either side added. Deletions win over older copies; for the same
  // album or card, the most recent edit wins.
  function mergeData(local, remote) {
    const out = { v: 2, albums: {}, shops: [], photos: {} };
    const ids = new Set(Object.keys(local.albums).concat(Object.keys(remote.albums)));
    ids.forEach(id => {
      const x = local.albums[id] || blankAlbum();
      const y = remote.albums[id] || blankAlbum();
      const m = blankAlbum();
      m.clearedAt = Math.max(x.clearedAt || 0, y.clearedAt || 0);
      [y.removed, x.removed].forEach(r => Object.keys(r).forEach(k => { m.removed[k] = Math.max(m.removed[k] || 0, r[k]); }));
      const keep = e => !(m.removed[e.id] >= e.updated) && (!m.clearedAt || e.updated > m.clearedAt);
      ['opened', 'other'].forEach(list => {
        const map = new Map();
        y[list].concat(x[list]).forEach(e => { const cur = map.get(e.id); if (!cur || e.updated >= cur.updated) map.set(e.id, e); });
        m[list] = Array.from(map.values()).filter(keep).sort((p, q) => p.created - q.created);
      });
      const cards = new Set([].concat(...[x, y].map(a => Object.keys(a.labels).concat(Object.keys(a.tags), Object.keys(a.cardAt)))));
      cards.forEach(c => {
        const tx = x.cardAt[c] || 0, ty = y.cardAt[c] || 0;
        const src = tx >= ty ? x : y, at = Math.max(tx, ty);
        if (m.clearedAt && at <= m.clearedAt) return;
        if (src.labels[c] !== undefined) m.labels[c] = src.labels[c];
        if (src.tags[c] !== undefined) m.tags[c] = src.tags[c];
        if (at) m.cardAt[c] = at;
      });
      out.albums[id] = m;
    });
    local.shops.concat(remote.shops).forEach(s => { if (!out.shops.some(t => t.toLowerCase() === s.toLowerCase())) out.shops.push(s); });
    out.shops = out.shops.slice(0, 20);
    new Set(Object.keys(local.photos).concat(Object.keys(remote.photos))).forEach(k => {
      const a = local.photos[k], b = remote.photos[k];
      out.photos[k] = !b || (a && a.at >= b.at) ? a : b;
    });
    return out;
  }

  // Make `target` win over whatever is online: bump its timestamps and mark
  // everything else as removed. Used to go back to an earlier day.
  function takeOver(target, current) {
    const t = normalizeData(JSON.parse(JSON.stringify(target)));
    const stamp = now();
    Object.keys(t.albums).forEach(id => {
      const a = t.albums[id], cur = current.albums[id] || blankAlbum();
      a.removed = {};
      a.clearedAt = 0;
      const keepIds = new Set(a.opened.concat(a.other).map(e => e.id));
      cur.opened.concat(cur.other).forEach(e => { if (!keepIds.has(e.id)) a.removed[e.id] = stamp; });
      a.opened.concat(a.other).forEach(e => { e.updated = stamp; });
      new Set(Object.keys(a.labels).concat(Object.keys(a.tags), Object.keys(cur.labels), Object.keys(cur.tags))).forEach(c => { a.cardAt[c] = stamp; });
    });
    Object.keys(current.photos).forEach(k => { if (!t.photos[k]) t.photos[k] = { at: stamp, del: true }; });
    Object.keys(t.photos).forEach(k => { t.photos[k].at = stamp; });
    return t;
  }

  // Add a backup on top of the current list. Nothing already logged is removed.
  function addOn(backup, current) {
    const b = normalizeData(JSON.parse(JSON.stringify(backup)));
    const stamp = now();
    Object.values(b.albums).forEach(a => {
      a.opened.concat(a.other).forEach(e => { e.updated = stamp; });
      a.removed = {};
      a.clearedAt = 0;
      Object.keys(a.cardAt).forEach(c => { a.cardAt[c] = 0; });
    });
    const merged = mergeData(current, b);
    Object.keys(merged.albums).forEach(id => {
      const bb = b.albums[id];
      if (!bb) return;
      bb.opened.concat(bb.other).forEach(e => { delete merged.albums[id].removed[e.id]; });
    });
    return merged;
  }

  function loadLocal() {
    try { const raw = localStorage.getItem(STORE_KEY); return normalize(raw ? JSON.parse(raw) : {}); }
    catch (e) { return normalize({}); }
  }
  let state = loadLocal();
  function saveLocal() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
    catch (e) { /* online copy still saves */ }
  }
  const save = saveLocal;

  // Sync bookkeeping for this device.
  function loadMeta() {
    let m = null;
    try { m = JSON.parse(localStorage.getItem(SYNC_KEY) || 'null'); } catch (e) { m = null; }
    if (!m || typeof m !== 'object') {
      // First run of the online version: anything already on this device needs uploading.
      m = { etag: null, dirty: hasAnything(state), ver: 0, up: [], del: [], photosMoved: false };
    }
    m.up = Array.isArray(m.up) ? m.up : [];
    m.del = Array.isArray(m.del) ? m.del : [];
    m.ver = +m.ver || 0;
    return m;
  }
  let meta = loadMeta();
  function saveMeta() { try { localStorage.setItem(SYNC_KEY, JSON.stringify(meta)); } catch (e) { /* ignore */ } }
  saveMeta();

  /* ---------- cards ---------- */
  function buildCards(album) {
    const out = [];
    const mainPool = album.pools[0].id;
    album.sets.forEach(set => {
      const pool = set.pool || mainPool;
      const push = c => out.push(Object.assign({ sub: '', members: [] }, c, { set: set.id, setName: set.name, pool }));
      if (Array.isArray(set.cards)) {
        set.cards.forEach((c, i) => push({ id: c.id || `${set.id}-${i + 1}`, label: c.label || `#${i + 1}`, sub: c.sub || '', members: c.members || [], img: c.img }));
      } else if (set.perMember) {
        const rounds = set.rounds || 1;
        for (let r = 1; r <= rounds; r++) {
          MEMBERS.forEach(m => push({
            id: rounds > 1 ? `${set.id}-${r}-${m.id}` : `${set.id}-${m.id}`,
            label: m.name,
            sub: rounds > 1 ? `Set ${r}` : '',
            members: [m.id],
          }));
        }
      } else {
        const count = set.count || 1;
        for (let i = 1; i <= count; i++) {
          push({
            id: `${set.id}-${String(i).padStart(2, '0')}`,
            label: `#${i}`,
            members: set.allMembers ? MEMBERS.map(m => m.id) : [],
          });
        }
      }
    });
    return out;
  }
  const cache = {};
  function info(album) {
    if (!cache[album.id]) {
      const list = buildCards(album);
      cache[album.id] = { list, byId: Object.fromEntries(list.map(c => [c.id, c])), main: album.pools[0].id };
    }
    return cache[album.id];
  }
  const curAlbum = () => ALBUMS.find(a => a.id === state.ui.album) || ALBUMS[0];
  const AS = album => state.albums[album.id];
  const poolOf = (album, id) => album.pools.find(p => p.id === id) || album.pools[0];
  const labelOf = (album, card) => AS(album).labels[card.id] || card.label;
  const membersOf = (album, card) => AS(album).tags[card.id] || card.members;
  const fullName = (album, card) => `${card.setName} ${labelOf(album, card)}${card.sub ? ` (${card.sub.toLowerCase()})` : ''}`;
  function verOf(album, id) { return album.versions.find(v => v.id === id); }
  function verColor(album, id) {
    const v = verOf(album, id);
    if (!v) return STEEL;
    return (MEMBER[v.member] && MEMBER[v.member].color) || v.color || STEEL;
  }

  // How many of each card you have, and where each copy came from.
  function tally(album) {
    const st = AS(album);
    const count = {}, sources = {};
    const add = (cid, d, src) => { count[cid] = (count[cid] || 0) + d; (sources[cid] = sources[cid] || []).push(src); };
    st.opened.forEach((o, i) => {
      Object.keys(o.slots).forEach(pool => (o.slots[pool] || []).forEach(cid => { if (cid) add(cid, 1, { kind: 'album', entry: o, no: i + 1 }); }));
    });
    st.other.forEach(x => add(x.cardId, x.type === 'out' ? -1 : 1, { kind: x.type, entry: x }));
    return { count, sources, n: cid => Math.max(0, count[cid] || 0) };
  }

  function livery(ids) {
    const cols = ids.map(id => MEMBER[id] && MEMBER[id].color).filter(Boolean);
    if (!cols.length) return 'linear-gradient(158deg,#5d6886 0%,#3a4562 45%,#222a40 100%)';
    if (cols.length === 1) { const c = cols[0]; return `linear-gradient(158deg,${c} 0%,${c} 40%,${mix(c, INK, 0.6)} 100%)`; }
    const step = 100 / cols.length;
    return `linear-gradient(118deg,${cols.map((c, i) => `${c} ${(i * step).toFixed(1)}% ${((i + 1) * step).toFixed(1)}%`).join(',')})`;
  }
  function markOf(album, card) {
    const ids = membersOf(album, card);
    if (ids.length === 1) return MEMBER[ids[0]] ? MEMBER[ids[0]].name[0] : '?';
    if (ids.length >= 4) return '★';
    if (ids.length >= 2) return ids.map(id => (MEMBER[id] ? MEMBER[id].name[0] : '')).join('');
    return String(card.label).replace(/^#/, '').slice(0, 3);
  }

  /* ---------- photos ---------- */
  const imgURL = {};
  let imgOK = 'indexedDB' in window;
  const imgKey = (album, card) => `${album.id}/${card.id}`;
  function imageFor(album, card) {
    const k = imgKey(album, card);
    if (imgURL[k]) return imgURL[k];
    if (card.img) return card.img;
    if (album.imageFolder) return `${album.imageFolder}${card.id}.${album.imageExt || 'jpg'}`;
    return '';
  }
  const ImgDB = {
    _db: null,
    open() {
      if (!this._db) {
        this._db = new Promise((res, rej) => {
          const r = indexedDB.open('plave-pc-images', 1);
          r.onupgradeneeded = () => r.result.createObjectStore('img');
          r.onsuccess = () => res(r.result);
          r.onerror = () => rej(r.error);
        });
      }
      return this._db;
    },
    async run(mode, fn) {
      const db = await this.open();
      return new Promise((res, rej) => {
        const tx = db.transaction('img', mode);
        const r = fn(tx.objectStore('img'));
        tx.oncomplete = () => res(r ? r.result : undefined);
        tx.onerror = () => rej(tx.error);
        tx.onabort = () => rej(tx.error);
      });
    },
    set(k, v) { return this.run('readwrite', s => s.put(v, k)); },
    del(k) { return this.run('readwrite', s => s.delete(k)); },
    async all() {
      const db = await this.open();
      return new Promise((res, rej) => {
        const out = {};
        const tx = db.transaction('img', 'readonly');
        const cur = tx.objectStore('img').openCursor();
        cur.onsuccess = () => { const c = cur.result; if (c) { out[c.key] = c.value; c.continue(); } };
        tx.oncomplete = () => res(out);
        tx.onerror = () => rej(tx.error);
      });
    },
  };
  const imgAt = {};   // when each cached photo on this device was made
  function setImg(key, blob) {
    if (imgURL[key]) URL.revokeObjectURL(imgURL[key]);
    if (blob) imgURL[key] = URL.createObjectURL(blob); else delete imgURL[key];
  }
  async function cachePhoto(key, blob, at) {
    setImg(key, blob);
    if (blob) imgAt[key] = at; else delete imgAt[key];
    if (!imgOK) return;
    try { if (blob) await ImgDB.set(key, { blob, at }); else await ImgDB.del(key); }
    catch (e) { /* the online copy still has it */ }
  }
  async function cachedBlob(key) {
    if (!imgOK) return null;
    try {
      const v = await ImgDB.run('readonly', s => s.get(key));
      return v instanceof Blob ? v : (v && v.blob instanceof Blob ? v.blob : null);
    } catch (e) { return null; }
  }
  async function loadImages() {
    if (!imgOK) return;
    try {
      const all = await ImgDB.all();
      Object.keys(all).forEach(k => {
        const v = all[k];
        const blob = v instanceof Blob ? v : (v && v.blob instanceof Blob ? v.blob : null);
        if (!blob) return;
        setImg(k, blob);
        imgAt[k] = v instanceof Blob ? 0 : (+v.at || 0);
      });
      // Photos added before online saving existed: queue them for upload once.
      if (!meta.photosMoved) {
        let moved = 0;
        Object.keys(imgAt).forEach(k => {
          if (!state.photos[k]) {
            const at = now();
            state.photos[k] = { at, del: false };
            imgAt[k] = at;
            if (!meta.up.includes(k)) meta.up.push(k);
            moved++;
          }
        });
        meta.photosMoved = true;
        if (moved) { meta.dirty = true; meta.ver++; saveLocal(); }
        saveMeta();
      }
      if (Object.keys(all).length) rerender();
    } catch (e) { imgOK = false; }
  }
  async function shrink(file) {
    const url = URL.createObjectURL(file);
    try {
      const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      const scale = Math.min(1, 520 / im.naturalWidth, 800 / im.naturalHeight);
      const w = Math.max(1, Math.round(im.naturalWidth * scale)), h = Math.max(1, Math.round(im.naturalHeight * scale));
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(im, 0, 0, w, h);
      return await new Promise((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error('blob'))), 'image/jpeg', 0.85));
    } finally { URL.revokeObjectURL(url); }
  }
  let photoTarget = null;
  function pickPhoto(album, card) {
    photoTarget = imgKey(album, card);
    const inp = $('#file-img');
    inp.value = '';
    inp.click();
  }
  $('#file-img').addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0];
    if (!f || !photoTarget) return;
    const key = photoTarget;
    photoTarget = null;
    let blob;
    try { blob = await shrink(f); } catch (err) { toast('That photo couldn’t be read. Try a JPG or PNG.'); return; }
    const at = now();
    await cachePhoto(key, blob, at);
    state.photos[key] = { at, del: false };
    meta.del = meta.del.filter(k => k !== key);
    if (!meta.up.includes(key)) meta.up.push(key);
    pendingBlobs[key] = blob;
    refresh();
    toast('Photo added');
  });
  async function removePhoto(album, card) {
    const key = imgKey(album, card);
    await cachePhoto(key, null, 0);
    state.photos[key] = { at: now(), del: true };
    meta.up = meta.up.filter(k => k !== key);
    if (!meta.del.includes(key)) meta.del.push(key);
    delete pendingBlobs[key];
    refresh();
    toast('Photo removed');
  }

  /* ---------- card tile ---------- */
  const flash = new Set();
  function tileHTML(album, card, t, opts = {}) {
    const n = t ? t.n(card.id) : 0;
    const have = opts.color || n > 0;
    const ids = membersOf(album, card);
    const src = imageFor(album, card);
    const label = labelOf(album, card);
    const sub = opts.showSet ? [card.setName, card.sub].filter(Boolean).join(', ') : card.sub;
    const badge = opts.noBadge ? '' : (opts.badge != null ? opts.badge : (n > 1 ? `×${n}` : (n === 1 ? '✓' : '')));
    const tag = opts.tag || 'button';
    const attrs = tag === 'button'
      ? `type="button" ${opts.attr || 'data-act="card"'} data-card="${esc(card.id)}" aria-label="${esc(fullName(album, card))}, ${n ? `have ${n}` : 'missing'}"`
      : 'aria-hidden="true"';
    const cls = ['pc', have ? 'is-have' : 'is-missing'];
    if (opts.selected) cls.push('is-selected');
    if (flash.has(card.id)) cls.push('flash');
    if (opts.cls) cls.push(opts.cls);
    return `<${tag} class="${cls.join(' ')}" ${attrs} style="--livery:${livery(ids)}">`
      + '<span class="pc-livery"></span>'
      + `<span class="pc-mark">${esc(markOf(album, card))}</span>`
      + (src ? `<img src="${esc(src)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : '')
      + `<span class="pc-name"><b>${esc(label)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>`
      + (badge ? `<span class="pc-badge">${esc(badge)}</span>` : '')
      + `</${tag}>`;
  }

  /* ---------- main screen ---------- */
  function heroHTML(album, t) {
    const { list, main } = info(album);
    const mainPool = poolOf(album, main);
    const cards = list.filter(c => c.pool === main);
    const have = cards.filter(c => t.n(c.id) > 0).length;
    const rows = Math.max(3, Math.ceil(cards.length / 20));
    const cols = Math.ceil(cards.length / rows);
    const squares = cards.map((c, i) => {
      const on = t.n(c.id) > 0;
      const odd = (Math.floor(i / cols) + (i % cols)) % 2;
      const cls = ['sq'];
      if (on) cls.push('on'); else if (odd) cls.push('odd');
      if (flash.has(c.id)) cls.push('flash');
      return `<i class="${cls.join(' ')}"${on ? ` style="--livery:${livery(membersOf(album, c))}"` : ''}></i>`;
    }).join('');
    const st = AS(album);
    const spares = list.reduce((s, c) => s + Math.max(0, t.n(c.id) - 1), 0);
    const extra = album.pools.filter(p => p.id !== main).map(p => {
      const pc = list.filter(c => c.pool === p.id);
      return `<div><dt>${esc(p.name)}</dt><dd><b>${pc.filter(c => t.n(c.id) > 0).length}</b><span>/${pc.length}</span></dd></div>`;
    }).join('');
    const done = cards.length > 0 && have === cards.length;
    return `<section class="hero${done ? ' is-done' : ''}">
      <div class="hero-title">
        <h1>${esc(album.title)}</h1>
        <p>${esc([album.subtitle, album.release].filter(Boolean).join(', '))}</p>
      </div>
      <div class="hero-grid" style="grid-template-columns:repeat(${cols},minmax(0,1fr))" role="img" aria-label="${have} of ${cards.length} ${esc(mainPool.name.toLowerCase())} collected">${squares}</div>
      <dl class="hero-stats">
        <div class="stat-main"><dt>${esc(mainPool.name)}</dt><dd><b>${have}</b><span>/${cards.length}</span></dd></div>
        <div><dt>Albums opened</dt><dd><b>${st.opened.length}</b></dd></div>
        <div><dt>Spares</dt><dd><b>${spares}</b></dd></div>
        ${extra}
      </dl>
      ${done ? `<p class="hero-done">Full set. Every ${esc(album.title)} ${esc(mainPool.item ? mainPool.item.toLowerCase() : 'card')} is yours.</p>` : ''}
    </section>`;
  }

  function tabsHTML(album, t) {
    const { list } = info(album);
    const spares = list.reduce((s, c) => s + Math.max(0, t.n(c.id) - 1), 0);
    const tabs = [['collection', 'Collection', 0], ['albums', 'My albums', AS(album).opened.length], ['trade', 'Trade', spares]];
    return `<nav class="tabs" role="tablist" aria-label="Sections">${tabs.map(([id, name, c]) =>
      `<button type="button" role="tab" aria-selected="${state.ui.tab === id}" data-act="tab" data-v="${id}" data-k="tab-${id}">${name}${c ? `<span class="tab-count">${c}</span>` : ''}</button>`).join('')}</nav>`;
  }

  function chipHTML({ id, name, color, small, on, attr }) {
    return `<button type="button" class="chip${on ? ' is-on' : ''}" ${attr} data-v="${esc(id)}" aria-pressed="${on}"${color ? ` style="--mc:${color}"` : ''}><span>${esc(name)}${small != null ? ` <small>${small}</small>` : ''}</span></button>`;
  }

  function viewCollection(album, t) {
    const { list, main } = info(album);
    const ui = state.ui;
    const mainCards = list.filter(c => c.pool === main);
    const owned = cs => cs.filter(c => t.n(c.id) > 0).length;
    const chips = [chipHTML({ id: 'all', name: 'All', small: `${owned(mainCards)}/${mainCards.length}`, on: ui.member === 'all', attr: 'data-act="member" data-k="m-all"' })]
      .concat(MEMBERS.map(m => {
        const cs = mainCards.filter(c => membersOf(album, c).includes(m.id));
        return chipHTML({ id: m.id, name: m.name, color: m.color, small: `${owned(cs)}/${cs.length}`, on: ui.member === m.id, attr: `data-act="member" data-k="m-${m.id}"` });
      })).join('');
    const statuses = [['all', 'All cards'], ['have', 'Have'], ['missing', 'Missing'], ['spares', 'Spares']];
    const seg = `<div class="seg" role="group" aria-label="Show">${statuses.map(([id, name]) =>
      `<button type="button" data-act="status" data-v="${id}" data-k="s-${id}" aria-pressed="${ui.status === id}">${name}</button>`).join('')}</div>`;
    const matchM = c => ui.member === 'all' || membersOf(album, c).includes(ui.member);
    const matchS = c => {
      const n = t.n(c.id);
      return ui.status === 'all' || (ui.status === 'have' && n > 0) || (ui.status === 'missing' && n === 0) || (ui.status === 'spares' && n > 1);
    };
    const sections = album.sets.map(set => {
      const all = list.filter(c => c.set === set.id);
      const shown = all.filter(c => matchM(c) && matchS(c));
      if (!shown.length) return '';
      const have = owned(all);
      const pool = poolOf(album, all[0].pool);
      const isExtra = pool.id !== main;
      const untagged = all.filter(c => !membersOf(album, c).length).length;
      const note = isExtra && pool.note ? pool.note : (untagged ? 'Tap a card to note who’s on it, so it shows up when you filter by member.' : '');
      return `<section class="set${isExtra ? ' set-extra' : ''}">
        <header class="set-head"><h2>${esc(set.name)}</h2><span class="set-count">${have} of ${all.length}</span></header>
        <div class="meter" aria-hidden="true"><i style="width:${(have / all.length * 100).toFixed(1)}%"></i></div>
        ${note ? `<p class="set-note">${esc(note)}</p>` : ''}
        <div class="pc-grid">${shown.map(c => tileHTML(album, c, t)).join('')}</div>
      </section>`;
    }).join('');
    const hiddenUntagged = ui.member !== 'all' ? list.filter(c => !membersOf(album, c).length).length : 0;
    const emptyMsg = {
      all: 'No cards are tagged with this member yet.',
      have: 'Nothing ticked here yet. Log an album and pick the cards you pulled.',
      missing: 'Nothing missing here. You have every card in this view.',
      spares: 'No spares yet. When you have more than one of a card, it shows up here.',
    }[ui.status];
    return `<div class="filters">
        <div class="chips" role="group" aria-label="Member">${chips}</div>
        ${seg}
        ${hiddenUntagged ? `<p class="set-note">${hiddenUntagged} ${hiddenUntagged === 1 ? 'card isn’t' : 'cards aren’t'} tagged with members yet, so ${hiddenUntagged === 1 ? 'it’s' : 'they’re'} hidden here. Open one under All to tag it.</p>` : ''}
      </div>
      ${sections ? `<div class="sets">${sections}</div>` : `<p class="empty-line">${esc(emptyMsg)}</p>`}`;
  }

  function viewAlbums(album) {
    const st = AS(album);
    if (!st.opened.length) {
      return `<div class="empty"><p>No albums logged yet. Log each album you open and pick the cards inside, and your collection fills in by itself.</p>
        <button type="button" class="btn btn-primary" data-act="log"><span>${ICON.plus}Log an album</span></button></div>`;
    }
    const byVer = album.versions.map(v => ({ v, n: st.opened.filter(o => o.version === v.id).length }));
    const maxV = Math.max(1, ...byVer.map(x => x.n));
    const shops = {};
    st.opened.forEach(o => { const k = (o.shop || '').trim() || 'Shop not noted'; shops[k] = (shops[k] || 0) + 1; });
    const shopRows = Object.entries(shops).sort((a, b) => b[1] - a[1]);
    const rows = st.opened.map((o, i) => ({ o, no: i + 1 })).reverse().map(({ o, no }) => {
      const v = verOf(album, o.version);
      const thumbs = album.pools.map(p => (o.slots[p.id] || []).map(cid => {
        const c = cid && info(album).byId[cid];
        return c ? tileHTML(album, c, null, { tag: 'span', color: true, noBadge: true, cls: 'pc-mini' }) : '<span class="pc-mini pc-empty" aria-hidden="true"></span>';
      }).join('')).join('<i class="pool-sep" aria-hidden="true"></i>');
      return `<li><button type="button" class="lap" data-act="entry" data-id="${esc(o.id)}" style="--mc:${verColor(album, o.version)}">
        <span class="lap-no">${no}</span>
        <span class="lap-main"><b>${esc(v ? `${v.name} cover` : 'Cover not set')}</b><span>${esc(o.shop || 'Shop not noted')}${o.date ? `, ${esc(fmtDate(o.date))}` : ''}</span>${o.note ? `<em>${esc(o.note)}</em>` : ''}</span>
        <span class="lap-cards">${thumbs}</span>
      </button></li>`;
    }).join('');
    return `<div class="albums-summary">
        <section><h2>Covers</h2><ul class="bars">${byVer.map(({ v, n }) =>
          `<li style="--mc:${verColor(album, v.id)}"><span>${esc(v.name)}</span><i style="width:${(n / maxV * 100).toFixed(1)}%"></i><b>${n}</b></li>`).join('')}</ul></section>
        <section><h2>Shops</h2><ul class="shops">${shopRows.map(([s, n]) => `<li><span>${esc(s)}</span><b>${n}</b></li>`).join('')}</ul></section>
      </div>
      <h2 class="list-title">Every album you’ve opened</h2>
      <ol class="laps">${rows}</ol>`;
  }

  function tradeText(album, t) {
    const { list } = info(album);
    const spares = list.filter(c => t.n(c.id) > 1);
    const wants = list.filter(c => t.n(c.id) === 0);
    const lines = [`PLAVE ${album.title} photocard trade`, '', 'Have:'];
    if (spares.length) spares.forEach(c => { const x = t.n(c.id) - 1; lines.push(`- ${fullName(album, c)}${x > 1 ? ` x${x}` : ''}`); });
    else lines.push('- no spares yet');
    lines.push('', 'Looking for:');
    if (wants.length) wants.forEach(c => lines.push(`- ${fullName(album, c)}`));
    else lines.push('- nothing, the set is complete');
    return lines.join('\n');
  }

  function viewTrade(album, t) {
    const { list, byId } = info(album);
    const spares = list.filter(c => t.n(c.id) > 1);
    const spareTotal = spares.reduce((s, c) => s + t.n(c.id) - 1, 0);
    const wants = list.filter(c => t.n(c.id) === 0);
    const hist = AS(album).other.slice().reverse().map(x => {
      const c = byId[x.cardId];
      if (!c) return '';
      const what = x.type === 'out' ? 'Traded away' : (SOURCE_NAME[x.source] || 'Other');
      return `<li><button type="button" class="src-row" data-act="card" data-card="${esc(c.id)}"><span class="src-tag${x.type === 'out' ? ' is-out' : ''}">${x.type === 'out' ? 'Out' : 'In'}</span><span><b>${esc(fullName(album, c))}</b><small>${esc([what, x.note, fmtDate(x.date)].filter(Boolean).join(', '))}</small></span></button></li>`;
    }).join('');
    return `<section class="trade-block">
        <header class="set-head"><h2>Spares</h2><span class="set-count">${spareTotal} ${spareTotal === 1 ? 'card' : 'cards'}</span></header>
        <p class="set-note">Copies beyond the one you keep. Tap a card to mark one as traded away.</p>
        ${spares.length ? `<div class="pc-grid pc-grid-wide">${spares.map(c => tileHTML(album, c, t, { showSet: true, badge: `+${t.n(c.id) - 1}` })).join('')}</div>` : '<p class="empty-line">No spares yet. Pull a card twice and it lands here.</p>'}
      </section>
      <section class="trade-block">
        <header class="set-head"><h2>Trade post</h2></header>
        <p class="set-note">Your spares and wants as a list you can paste into a trade post or DM.</p>
        <textarea class="trade-text" readonly rows="9" aria-label="Trade post text">${esc(tradeText(album, t))}</textarea>
        <button type="button" class="btn btn-primary" data-act="copy-trade"><span>Copy trade post</span></button>
      </section>
      <section class="trade-block">
        <header class="set-head"><h2>Still missing</h2><span class="set-count">${wants.length} ${wants.length === 1 ? 'card' : 'cards'}</span></header>
        ${wants.length ? `<div class="pc-grid pc-grid-wide">${wants.map(c => tileHTML(album, c, t, { showSet: true })).join('')}</div>` : '<p class="empty-line">You have every card. Nothing left to hunt.</p>'}
      </section>
      ${hist ? `<section class="trade-block"><header class="set-head"><h2>Cards in and out</h2></header><p class="set-note">Copies you got or gave away outside of albums.</p><ul class="src-list">${hist}</ul></section>` : ''}`;
  }

  function renderApp() {
    const album = curAlbum();
    if (!album) { $('#app').innerHTML = '<p class="empty-line" style="padding:24px">Add an album in data/albums.js to get started.</p>'; return; }
    const t = tally(album);
    const active = document.activeElement;
    const focusK = active && active.dataset ? active.dataset.k : null;
    const tab = state.ui.tab;
    const view = tab === 'albums' ? viewAlbums(album, t) : tab === 'trade' ? viewTrade(album, t) : viewCollection(album, t);
    const switcher = ALBUMS.length > 1
      ? `<nav class="album-switch chips" aria-label="Albums">${ALBUMS.map(a => {
          const { list, main } = info(a);
          const tt = tally(a);
          const cs = list.filter(c => c.pool === main);
          return chipHTML({ id: a.id, name: a.title, small: `${cs.filter(c => tt.n(c.id) > 0).length}/${cs.length}`, on: a.id === album.id, attr: `data-act="album" data-k="a-${esc(a.id)}"` });
        }).join('')}</nav>`
      : '';
    $('#app').innerHTML = `
      <header class="top">
        <div class="top-in">
          <a class="brand" href="./"><b>PLAVE</b><span>photocard masterlist</span></a>
          <div class="top-actions">
            ${syncPillHTML()}
            <button type="button" class="icon-btn" data-act="menu" data-k="menu" aria-label="Backup and settings">${ICON.menu}</button>
          </div>
        </div>
        ${switcher}
      </header>
      <main class="wrap">
        ${setupNoteHTML()}
        ${heroHTML(album, t)}
        ${tabsHTML(album, t)}
        <div class="view">${view}</div>
      </main>
      <button type="button" class="btn btn-primary fab" data-act="log" data-k="fab"><span>${ICON.plus}Log an album</span></button>`;
    if (focusK) { const el = document.querySelector(`#app [data-k="${focusK}"]`); if (el) el.focus({ preventScroll: true }); }
  }

  function renderLock(msg) {
    const stripes = MEMBERS.map(m => `<i style="--mc:${m.color}"></i>`).join('');
    $('#app').innerHTML = `
      <main class="lock">
        <div class="lock-card">
          <div class="lock-stripes" aria-hidden="true">${stripes}</div>
          <p class="brand"><b>PLAVE</b><span>photocard masterlist</span></p>
          <h1>Enter the password</h1>
          <form id="lock-form" novalidate>
            <label class="field" for="lock-pw"><span>Password</span></label>
            <div class="pw-wrap">
              <input type="password" id="lock-pw" autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false" aria-describedby="lock-err">
              <button type="button" class="pw-peek" data-act="peek" aria-pressed="false">Show</button>
            </div>
            <label class="check"><input type="checkbox" id="lock-remember" checked><span>Remember on this device</span></label>
            <p class="form-err" id="lock-err" role="alert"${msg ? '' : ' hidden'}>${esc(msg || '')}</p>
            <button type="submit" class="btn btn-primary lock-go"><span>Unlock</span></button>
          </form>
        </div>
      </main>`;
    const pw = $('#lock-pw');
    if (pw) pw.focus();
  }
  /* ---------- online saving ---------- */
  const pendingBlobs = {};       // photos added this visit, waiting to upload
  let syncStatus = 'idle';       // idle | loading | saving | saved | offline | error | setup
  let syncChain = Promise.resolve();
  let pushTimer = null, retryTimer = null, lastPull = 0;
  let unlocked = false;

  class SyncError extends Error {
    constructor(kind) { super(kind); this.kind = kind; }
  }
  async function api(method, path, body, isRaw) {
    const headers = { 'x-masterlist-key': authKey || '' };
    if (body !== undefined && !isRaw) headers['content-type'] = 'application/json';
    let res;
    try {
      res = await fetch(path, { method, headers, cache: 'no-store', body: body === undefined ? undefined : (isRaw ? body : JSON.stringify(body)) });
    } catch (e) { throw new SyncError('offline'); }
    if (res.status === 401) throw new SyncError('auth');
    const type = res.headers.get('content-type') || '';
    // A site uploaded without its online part answers with a web page, not data.
    if (!type.includes('application/json') && !(path.startsWith('/api/photo') && res.ok)) throw new SyncError('setup');
    return res;
  }
  // Run sync steps one at a time so two saves never cross.
  function queue(job) {
    const run = syncChain.then(job, job);
    syncChain = run.catch(() => {});
    return run;
  }

  function setStatus(st) {
    syncStatus = st;
    const el = document.querySelector('[data-k="sync"]');
    if (el) { el.outerHTML = syncPillHTML(); }
    const note = document.querySelector('.setup-note');
    if (st !== 'setup' && note) note.remove();
    if (st === 'setup' && !note && unlocked) renderApp();
  }
  function rerender() {
    if (!unlocked) return;
    renderApp();
    sheets.forEach(s => s.render());
  }

  function applyRemote(data, etag) {
    if (data) {
      const remote = normalizeData(data);
      const merged = meta.dirty ? mergeData(dataOf(state), remote) : remote;
      state = withUi(merged, state.ui);
      saveLocal();
    }
    meta.etag = etag || null;
    if (!data && hasAnything(state)) meta.dirty = true;
    saveMeta();
    rerender();
    photosDown();
  }

  function pull() {
    return queue(async () => {
      if (!authKey) return;
      if (!meta.dirty) setStatus(syncStatus === 'saved' ? 'saved' : 'loading');
      const res = await api('GET', '/api/collection');
      if (!res.ok) throw new SyncError('error');
      const body = await res.json();
      lastPull = now();
      if (body.etag !== meta.etag || !meta.dirty) applyRemote(body.data, body.etag);
    }).then(() => (meta.dirty || meta.up.length || meta.del.length ? push() : setStatus('saved')), onSyncError);
  }

  function schedulePush(delay = 700) {
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => { push(); }, delay);
  }

  function push() {
    clearTimeout(pushTimer);
    return queue(async () => {
      if (!authKey) return;
      if (!meta.dirty && !meta.up.length && !meta.del.length) { setStatus('saved'); return; }
      setStatus('saving');
      await photosUp();
      for (let tries = 0; meta.dirty && tries < 6; tries++) {
        const sentVer = meta.ver;
        const res = await api('PUT', '/api/collection', { data: dataOf(state), etag: meta.etag, checkpoint: meta.checkpoint || undefined });
        if (res.status === 409) {
          // Another device saved first: combine both lists, then try again.
          const cur = await res.json();
          if (cur.data) { state = withUi(mergeData(dataOf(state), normalizeData(cur.data)), state.ui); saveLocal(); rerender(); }
          meta.etag = cur.etag || null;
          saveMeta();
          continue;
        }
        if (!res.ok) throw new SyncError('error');
        const body = await res.json();
        meta.etag = body.etag || null;
        meta.checkpoint = null;
        if (meta.ver === sentVer) meta.dirty = false;
        saveMeta();
      }
      if (meta.dirty) throw new SyncError('error');
      setStatus('saved');
      photosDown();
    }).catch(onSyncError);
  }

  async function photosUp() {
    for (const key of meta.del.slice()) {
      await api('DELETE', `/api/photo?key=${encodeURIComponent(key)}`);
      meta.del = meta.del.filter(k => k !== key);
      saveMeta();
    }
    for (const key of meta.up.slice()) {
      const blob = pendingBlobs[key] || await cachedBlob(key);
      if (blob) {
        const res = await api('PUT', `/api/photo?key=${encodeURIComponent(key)}`, blob, true);
        if (res.status === 413) toast('One photo was too big to save online.');
        else if (!res.ok) throw new SyncError('error');
      }
      delete pendingBlobs[key];
      meta.up = meta.up.filter(k => k !== key);
      saveMeta();
    }
  }

  let downloading = false;
  async function photosDown() {
    if (downloading || !authKey) return;
    downloading = true;
    let changed = false;
    try {
      for (const key of Object.keys(state.photos)) {
        const p = state.photos[key];
        if (p.del) {
          if (imgURL[key]) { await cachePhoto(key, null, 0); changed = true; }
          continue;
        }
        if (imgURL[key] && (imgAt[key] || 0) >= p.at) continue;
        if (meta.up.includes(key)) continue;
        let res;
        try { res = await api('GET', `/api/photo?key=${encodeURIComponent(key)}`); }
        catch (e) { if (e.kind === 'offline' || e.kind === 'auth') break; continue; }
        if (!res.ok) continue;
        await cachePhoto(key, await res.blob(), p.at);
        changed = true;
      }
    } finally {
      downloading = false;
      if (changed) rerender();
    }
  }

  function onSyncError(e) {
    const kind = e && e.kind ? e.kind : 'error';
    if (kind === 'auth') {
      forget();
      authKey = null;
      unlocked = false;
      while (sheets.length) closeSheet(sheets[sheets.length - 1]);
      renderLock('The password was changed. Enter the new one. Anything you logged on this device is kept and will save once you’re in.');
      return;
    }
    setStatus(kind === 'setup' ? 'setup' : kind === 'offline' ? 'offline' : 'error');
    clearTimeout(retryTimer);
    if (kind !== 'setup') retryTimer = setTimeout(() => { if (meta.dirty || meta.up.length || meta.del.length) push(); else pull(); }, 30000);
  }

  // Every change to the list goes through here: save on this device, then online.
  function changed() {
    meta.dirty = true;
    meta.ver++;
    saveMeta();
    saveLocal();
    if (syncStatus !== 'setup') setStatus('saving');
    schedulePush();
  }

  window.addEventListener('online', () => { if (unlocked) pull(); });
  document.addEventListener('visibilitychange', () => {
    if (!unlocked) return;
    if (document.visibilityState === 'hidden') { if (meta.dirty) push(); }
    else if (now() - lastPull > 15000) pull();
  });
  window.addEventListener('pagehide', () => { if (unlocked && meta.dirty) push(); });

  const SYNC_TEXT = {
    idle: ['Saved', 'Saved online'],
    loading: ['Loading', 'Loading your list from online'],
    saving: ['Saving', 'Saving your changes online'],
    saved: ['Saved', 'Everything is saved online'],
    offline: ['Offline', 'No connection. Changes are kept on this device and save online when you’re back'],
    error: ['Not saved', 'Couldn’t save online. Tap to try again'],
    setup: ['Not set up', 'Online saving isn’t set up on this site yet'],
  };
  function syncPillHTML() {
    const [short, long] = SYNC_TEXT[syncStatus] || SYNC_TEXT.idle;
    return `<button type="button" class="sync is-${syncStatus}" data-act="sync" data-k="sync" title="${esc(long)}" aria-label="${esc(long)}"><i aria-hidden="true"></i><span>${esc(short)}</span></button>`;
  }
  function setupNoteHTML() {
    return syncStatus === 'setup'
      ? `<p class="setup-note" role="alert"><b>Online saving isn’t switched on for this copy of the site.</b> Your changes are only on this device right now. This happens when the site is uploaded by drag-and-drop. Deploy it from GitHub as in the README, then reopen this page and everything here uploads.</p>`
      : '';
  }

  /* ---------- password screen ---------- */
  function lockError(msg) {
    const err = $('#lock-err');
    if (!err) return;
    err.textContent = msg;
    err.hidden = false;
  }
  document.addEventListener('submit', async e => {
    if (e.target.id !== 'lock-form') return;
    e.preventDefault();
    const pw = $('#lock-pw');
    const go = $('.lock-go');
    const value = pw.value.trim();
    if (!value) { lockError('Type the password to open your masterlist.'); pw.focus(); return; }
    const key = hashPassword(value);
    const remember = $('#lock-remember').checked;
    go.disabled = true;
    go.firstElementChild.textContent = 'Checking…';
    const prevKey = authKey;
    authKey = key;
    try {
      const res = await api('GET', '/api/collection');
      if (!res.ok) throw new SyncError('error');
      const body = await res.json();
      storeKey(key, remember);
      unlocked = true;
      lastPull = now();
      applyRemote(body.data, body.etag);
      start(true);
      if (meta.dirty || meta.up.length || meta.del.length) push(); else setStatus('saved');
    } catch (err) {
      authKey = prevKey;
      go.disabled = false;
      go.firstElementChild.textContent = 'Unlock';
      const kind = err && err.kind;
      if (kind === 'auth') {
        lockError('That password doesn’t match. Try again.');
        const card = $('.lock-card');
        card.classList.remove('shake');
        void card.offsetWidth;
        card.classList.add('shake');
        pw.value = '';
        pw.focus();
      } else if (kind === 'offline') {
        lockError('Can’t reach the internet. Check your connection and try again.');
      } else if (kind === 'setup') {
        lockError('Online saving isn’t set up on this copy of the site, so it can’t check the password or load your list. It needs to be deployed from GitHub, not by drag-and-drop. The README has the steps.');
      } else {
        lockError('The site’s server had a problem. Wait a moment and try again.');
      }
    }
  });

  function lockNow() {
    if (meta.dirty || meta.up.length || meta.del.length) {
      toast('Some changes haven’t saved online yet. Connect to the internet first.');
      push();
      return;
    }
    forget();
    authKey = null;
    unlocked = false;
    while (sheets.length) closeSheet(sheets[sheets.length - 1]);
    // Your list is safe online, so remove this device's copy too.
    state = normalize({ ui: state.ui });
    try { localStorage.removeItem(STORE_KEY); localStorage.removeItem(SYNC_KEY); } catch (e) { /* ignore */ }
    meta = loadMeta();
    meta.photosMoved = true;
    saveMeta();
    Object.keys(imgURL).forEach(k => setImg(k, null));
    Object.keys(imgAt).forEach(k => delete imgAt[k]);
    if (imgOK) ImgDB.run('readwrite', s => s.clear()).catch(() => {});
    renderLock();
  }

  function refresh() {
    changed();
    renderApp();
    sheets.forEach(s => s.render());
    setTimeout(() => flash.clear(), 60);
  }

  /* ---------- sheets (pop-up panels) ---------- */
  const sheets = [];
  function openSheet({ label, render, onAction, onInput }) {
    const wrap = document.createElement('div');
    wrap.className = 'sheet-wrap';
    wrap.innerHTML = `<div class="sheet-scrim" data-sact="close"></div><section class="sheet" role="dialog" aria-modal="true" aria-label="${esc(label)}" tabindex="-1"><div class="sheet-body"></div></section>`;
    const panel = wrap.querySelector('.sheet');
    const body = wrap.querySelector('.sheet-body');
    const s = {
      wrap,
      back: document.activeElement,
      render() { const top = panel.scrollTop; body.innerHTML = render(); panel.scrollTop = top; },
    };
    wrap.addEventListener('click', e => {
      const el = e.target.closest('[data-sact]');
      if (!el || !wrap.contains(el) || el.disabled) return;
      if (el.dataset.sact === 'close') { closeSheet(s); return; }
      if (onAction) onAction(el.dataset.sact, el, e);
    });
    wrap.addEventListener('input', e => {
      const f = e.target.dataset && e.target.dataset.field;
      if (f && onInput) onInput(f, e.target.value);
    });
    document.body.appendChild(wrap);
    sheets.push(s);
    s.render();
    document.body.classList.add('has-sheet');
    requestAnimationFrame(() => { wrap.classList.add('open'); panel.focus({ preventScroll: true }); });
    return s;
  }
  function closeSheet(s) {
    s = s || sheets[sheets.length - 1];
    const i = sheets.indexOf(s);
    if (i < 0) return;
    sheets.splice(i, 1);
    s.wrap.classList.remove('open');
    setTimeout(() => s.wrap.remove(), reduceMotion ? 0 : 220);
    if (!sheets.length) document.body.classList.remove('has-sheet');
    if (s.back && document.contains(s.back)) s.back.focus({ preventScroll: true });
  }
  const sheetHead = title => `<header class="sheet-head"><h2>${esc(title)}</h2><button type="button" class="icon-btn" data-sact="close" aria-label="Close">${ICON.close}</button></header>`;

  /* ---------- one card ---------- */
  function openCard(cardId) {
    const album = curAlbum();
    const card = info(album).byId[cardId];
    if (!card) return;
    const ui = { mode: 'view', src: 'trade', date: today(), note: '', outDate: today(), outNote: '', name: '', tags: [] };
    let s;
    const render = () => {
      const t = tally(album);
      const n = t.n(card.id);
      const srcs = t.sources[card.id] || [];
      const ids = membersOf(album, card);
      const hasUpload = !!imgURL[imgKey(album, card)];
      const haveLine = n === 0 ? 'You don’t have this one yet.'
        : n === 1 ? 'You have 1 copy.'
        : `You have ${n} copies, so ${n - 1} ${n - 1 === 1 ? 'is a spare' : 'are spares'}.`;
      const memberLine = ids.length ? ids.map(id => (MEMBER[id] ? MEMBER[id].name : id)).join(', ') : 'Not tagged yet';
      const top = `<div class="card-top">
          <div class="card-big">${tileHTML(album, card, t, { tag: 'span' })}</div>
          <div class="card-facts">
            <p class="have-line">${haveLine}</p>
            <dl class="facts">
              <div><dt>Set</dt><dd>${esc([card.setName, card.sub].filter(Boolean).join(', '))}</dd></div>
              <div><dt>On the card</dt><dd>${esc(memberLine)}</dd></div>
            </dl>
            <div class="btn-row">
              <button type="button" class="btn btn-quiet btn-sm" data-sact="photo"><span>${hasUpload ? 'Change photo' : 'Add photo'}</span></button>
              ${hasUpload ? '<button type="button" class="btn btn-quiet btn-sm" data-sact="unphoto"><span>Remove photo</span></button>' : ''}
            </div>
          </div>
        </div>`;
      let body = '';
      if (ui.mode === 'view') {
        const rows = srcs.map(src => {
          if (src.kind === 'album') {
            const o = src.entry, v = verOf(album, o.version);
            return `<li><button type="button" class="src-row" data-sact="entry" data-id="${esc(o.id)}"><span class="src-tag" style="--mc:${verColor(album, o.version)}">Album #${src.no}</span><span><b>${esc(v ? `${v.name} cover` : 'Cover not set')}</b><small>${esc([o.shop || 'Shop not noted', fmtDate(o.date)].filter(Boolean).join(', '))}</small></span></button></li>`;
          }
          const x = src.entry;
          const what = x.type === 'out' ? 'Traded away' : (SOURCE_NAME[x.source] || 'Other');
          return `<li><div class="src-row"><span class="src-tag${x.type === 'out' ? ' is-out' : ''}">${x.type === 'out' ? 'Out' : 'In'}</span><span><b>${esc(what)}</b><small>${esc([x.note, fmtDate(x.date)].filter(Boolean).join(', '))}</small></span><button type="button" class="link-btn" data-sact="unother" data-id="${esc(x.id)}">Remove</button></div></li>`;
        }).join('');
        body = `<h3 class="sheet-h3">Where your copies came from</h3>
          ${rows ? `<ul class="src-list">${rows}</ul>` : '<p class="muted">Nothing logged for this card yet.</p>'}
          <div class="btn-row btn-row-main">
            <button type="button" class="btn btn-primary" data-sact="mode" data-v="add"><span>${ICON.plus}Add a copy</span></button>
            <button type="button" class="btn btn-quiet" data-sact="mode" data-v="out"${n < 1 ? ' disabled' : ''}><span>Trade one away</span></button>
          </div>
          <button type="button" class="link-btn" data-sact="mode" data-v="edit">Rename this card or tag who’s on it</button>`;
      } else if (ui.mode === 'add') {
        const per = poolOf(album, card.pool).perAlbum;
        const free = AS(album).opened.map((o, i) => {
          const arr = o.slots[card.pool] || [];
          let idx = -1, open = 0;
          for (let k = 0; k < per; k++) if (!arr[k]) { open++; if (idx < 0) idx = k; }
          return { o, no: i + 1, idx, open };
        }).filter(f => f.idx >= 0).reverse();
        const freeRows = free.map(f => {
          const v = verOf(album, f.o.version);
          return `<li><button type="button" class="src-row" data-sact="into" data-id="${esc(f.o.id)}" data-idx="${f.idx}"><span class="src-tag" style="--mc:${verColor(album, f.o.version)}">Album #${f.no}</span><span><b>${esc(v ? `${v.name} cover` : 'Cover not set')}</b><small>${esc([f.o.shop || 'Shop not noted', fmtDate(f.o.date), `${f.open} empty ${f.open === 1 ? 'slot' : 'slots'}`].filter(Boolean).join(', '))}</small></span></button></li>`;
        }).join('');
        body = `<h3 class="sheet-h3">Add a copy</h3>
          <h4 class="sheet-h4">From an album</h4>
          <ul class="src-list">${freeRows}
            <li><button type="button" class="src-row src-new" data-sact="newalbum"><span class="src-tag">New</span><span><b>An album I haven’t logged yet</b><small>Log it now with this card already picked</small></span></button></li>
          </ul>
          <h4 class="sheet-h4">Not from an album</h4>
          <div class="chips chips-wrap" role="group" aria-label="Where it came from">${OTHER_SOURCES.map(o => chipHTML({ id: o.id, name: o.name, on: ui.src === o.id, attr: 'data-sact="src"' })).join('')}</div>
          <div class="form-row">
            <label class="field"><span>Date</span><input type="date" data-field="date" value="${esc(ui.date)}"></label>
            <label class="field"><span>Note</span><input type="text" data-field="note" value="${esc(ui.note)}" placeholder="Who you traded with, price, event"></label>
          </div>
          <div class="btn-row btn-row-main">
            <button type="button" class="btn btn-primary" data-sact="addother"><span>Add copy</span></button>
            <button type="button" class="btn btn-quiet" data-sact="mode" data-v="view"><span>Back</span></button>
          </div>`;
      } else if (ui.mode === 'out') {
        body = `<h3 class="sheet-h3">Trade one away</h3>
          <p class="muted">Takes one copy off your count. The album it came from stays in your log.</p>
          <div class="form-row">
            <label class="field"><span>Date</span><input type="date" data-field="outDate" value="${esc(ui.outDate)}"></label>
            <label class="field"><span>Note</span><input type="text" data-field="outNote" value="${esc(ui.outNote)}" placeholder="Who you traded with, what you got"></label>
          </div>
          <div class="btn-row btn-row-main">
            <button type="button" class="btn btn-primary" data-sact="addout"><span>Mark as traded away</span></button>
            <button type="button" class="btn btn-quiet" data-sact="mode" data-v="view"><span>Back</span></button>
          </div>`;
      } else if (ui.mode === 'edit') {
        body = `<h3 class="sheet-h3">Name and members</h3>
          <label class="field"><span>Name on this card</span><input type="text" data-field="name" value="${esc(ui.name)}" placeholder="${esc(card.label)}"></label>
          <fieldset class="field"><legend>Who’s on it</legend>
            <div class="chips chips-wrap">${MEMBERS.map(m => chipHTML({ id: m.id, name: m.name, color: m.color, on: ui.tags.includes(m.id), attr: 'data-sact="tag"' })).join('')}</div>
          </fieldset>
          <div class="btn-row btn-row-main">
            <button type="button" class="btn btn-primary" data-sact="saveedit"><span>Save</span></button>
            <button type="button" class="btn btn-quiet" data-sact="resetedit"><span>Use original</span></button>
            <button type="button" class="btn btn-quiet" data-sact="mode" data-v="view"><span>Back</span></button>
          </div>`;
      }
      return sheetHead(fullName(album, card)) + top + body;
    };
    s = openSheet({
      label: fullName(album, card),
      render,
      onInput: (f, v) => { ui[f] = v; },
      onAction: (a, el) => {
        const st = AS(album);
        if (a === 'mode') {
          ui.mode = el.dataset.v;
          if (ui.mode === 'edit') { ui.name = labelOf(album, card); ui.tags = membersOf(album, card).slice(); }
          s.render();
        } else if (a === 'src') { ui.src = el.dataset.v; s.render(); }
        else if (a === 'tag') {
          const v = el.dataset.v;
          ui.tags = ui.tags.includes(v) ? ui.tags.filter(x => x !== v) : ui.tags.concat(v);
          s.render();
        } else if (a === 'into') {
          const o = st.opened.find(x => x.id === el.dataset.id);
          if (!o) return;
          const per = poolOf(album, card.pool).perAlbum;
          const arr = (o.slots[card.pool] || []).slice();
          while (arr.length < per) arr.push(null);
          arr[+el.dataset.idx] = card.id;
          o.slots[card.pool] = arr;
          o.updated = now();
          flash.add(card.id);
          ui.mode = 'view';
          refresh();
          toast(`Added to album #${st.opened.indexOf(o) + 1}`);
        } else if (a === 'newalbum') {
          ui.mode = 'view';
          s.render();
          openAlbumForm(null, { pool: card.pool, cardId: card.id });
        } else if (a === 'addother') {
          st.other.push({ id: uid(), type: 'in', cardId: card.id, source: ui.src, date: ui.date, note: ui.note.trim(), created: now(), updated: now() });
          ui.note = ''; ui.mode = 'view';
          flash.add(card.id);
          refresh();
          toast('Copy added');
        } else if (a === 'addout') {
          st.other.push({ id: uid(), type: 'out', cardId: card.id, date: ui.outDate, note: ui.outNote.trim(), created: now(), updated: now() });
          ui.outNote = ''; ui.mode = 'view';
          refresh();
          toast('Marked as traded away');
        } else if (a === 'unother') {
          st.other = st.other.filter(x => x.id !== el.dataset.id);
          st.removed[el.dataset.id] = now();
          refresh();
          toast('Removed');
        } else if (a === 'entry') {
          openAlbumForm(el.dataset.id);
        } else if (a === 'saveedit') {
          const name = ui.name.trim();
          if (name && name !== card.label) st.labels[card.id] = name; else delete st.labels[card.id];
          const tags = MEMBERS.map(m => m.id).filter(id => ui.tags.includes(id));
          const same = tags.length === card.members.length && tags.every(x => card.members.includes(x));
          if (same) delete st.tags[card.id]; else st.tags[card.id] = tags;
          st.cardAt[card.id] = now();
          ui.mode = 'view';
          refresh();
          toast('Card saved');
        } else if (a === 'resetedit') {
          delete st.labels[card.id];
          delete st.tags[card.id];
          st.cardAt[card.id] = now();
          ui.mode = 'view';
          refresh();
          toast('Original name and members restored');
        } else if (a === 'photo') { pickPhoto(album, card); }
        else if (a === 'unphoto') { removePhoto(album, card); }
      },
    });
  }

  /* ---------- log or edit an album ---------- */
  function openAlbumForm(entryId, prefill) {
    const album = curAlbum();
    const st = AS(album);
    const existing = entryId ? st.opened.find(o => o.id === entryId) : null;
    if (entryId && !existing) return;
    const no = existing ? st.opened.indexOf(existing) + 1 : st.opened.length + 1;
    const d = existing ? JSON.parse(JSON.stringify(existing)) : { id: uid(), version: '', shop: '', date: today(), note: '', slots: {} };
    album.pools.forEach(p => {
      const arr = d.slots[p.id] || [];
      d.slots[p.id] = Array.from({ length: Math.max(p.perAlbum, arr.length) }, (_, i) => arr[i] || null);
    });
    if (prefill && d.slots[prefill.pool]) d.slots[prefill.pool][0] = prefill.cardId;
    let err = '', confirmDel = false, s;
    const quickShops = () => {
      const used = state.shops.slice(0, 8);
      return used.concat(SHOP_SUGGESTIONS.filter(x => !used.includes(x))).slice(0, 10);
    };
    const render = () => {
      const t = tally(album);
      const vers = album.versions.map(v => {
        const on = d.version === v.id;
        return `<button type="button" class="ver${on ? ' is-on' : ''}" data-sact="ver" data-v="${esc(v.id)}" aria-pressed="${on}" style="--mc:${verColor(album, v.id)}"><i></i><span>${esc(v.name)}</span></button>`;
      }).join('');
      const pools = album.pools.map(p => {
        const slots = d.slots[p.id].map((cid, i) => {
          const c = cid && info(album).byId[cid];
          const item = p.item || p.name;
          return `<button type="button" class="slot${c ? ' is-filled' : ''}" data-sact="slot" data-pool="${esc(p.id)}" data-i="${i}" aria-label="${c ? `${esc(fullName(album, c))}. Change` : `Pick ${esc(item.toLowerCase())} ${i + 1}`}">${c ? tileHTML(album, c, t, { tag: 'span', color: true, noBadge: true, showSet: true }) : '<span class="slot-empty"><b>+</b><small>Pick</small></span>'}</button>`;
        }).join('');
        return `<fieldset class="slots"><legend>${esc(p.name)}${p.note ? ` <small>${esc(p.note)}</small>` : ''}</legend><div class="slot-row">${slots}</div></fieldset>`;
      }).join('');
      return sheetHead(existing ? `Album #${no}` : `Log album #${no}`)
        + `<fieldset class="field"><legend>${esc(album.versionType ? `Which ${album.versionType} cover?` : 'Which version?')}</legend><div class="ver-grid">${vers}</div></fieldset>
        <label class="field"><span>Bought from</span><input type="text" data-field="shop" value="${esc(d.shop)}" placeholder="Shop name" autocomplete="off"></label>
        <div class="chips chips-wrap chips-shops" role="group" aria-label="Shops">${quickShops().map(x => chipHTML({ id: x, name: x, on: d.shop === x, attr: 'data-sact="shop"' })).join('')}</div>
        <div class="form-row">
          <label class="field"><span>Date</span><input type="date" data-field="date" value="${esc(d.date)}"></label>
          <label class="field"><span>Note</span><input type="text" data-field="note" value="${esc(d.note)}" placeholder="Order number, price, anything"></label>
        </div>
        ${pools}
        ${err ? `<p class="form-err" role="alert">${esc(err)}</p>` : ''}
        <div class="btn-row btn-row-main">
          <button type="button" class="btn btn-primary" data-sact="save"><span>${existing ? 'Save changes' : 'Save album'}</span></button>
          ${existing ? `<button type="button" class="btn btn-danger" data-sact="del"><span>${confirmDel ? 'Tap again to delete' : 'Delete album'}</span></button>` : ''}
        </div>`;
    };
    s = openSheet({
      label: existing ? `Album #${no}` : 'Log an album',
      render,
      onInput: (f, v) => { d[f] = v; },
      onAction: (a, el) => {
        if (a === 'ver') { d.version = el.dataset.v; err = ''; s.render(); }
        else if (a === 'shop') { d.shop = el.dataset.v; s.render(); }
        else if (a === 'slot') {
          const pool = el.dataset.pool, i = +el.dataset.i;
          const p = poolOf(album, pool);
          const len = d.slots[pool].length;
          const title = len > 1 ? `${p.item || p.name} ${i + 1} of ${len}` : (p.item || p.name);
          openPicker(album, pool, title, d.slots[pool][i], cid => { d.slots[pool][i] = cid; s.render(); });
        } else if (a === 'save') {
          if (!d.version) { err = 'Pick which cover this album is.'; s.render(); return; }
          d.shop = (d.shop || '').trim();
          d.note = (d.note || '').trim();
          const cur = AS(album);
          const live = existing ? cur.opened.find(o => o.id === d.id) : null;
          const before = live ? Object.values(live.slots).flat() : [];
          Object.values(d.slots).flat().filter(Boolean).forEach(cid => { if (!before.includes(cid)) flash.add(cid); });
          d.updated = now();
          if (live) Object.assign(live, d);
          else { d.created = d.created || d.updated; delete cur.removed[d.id]; cur.opened.push(d); }
          if (d.shop) state.shops = [d.shop].concat(state.shops.filter(x => x.toLowerCase() !== d.shop.toLowerCase())).slice(0, 20);
          closeSheet(s);
          refresh();
          toast(existing ? `Album #${no} saved` : `Album #${no} logged`);
        } else if (a === 'del') {
          if (!confirmDel) { confirmDel = true; s.render(); return; }
          const cur = AS(album);
          cur.opened = cur.opened.filter(o => o.id !== d.id);
          cur.removed[d.id] = now();
          closeSheet(s);
          refresh();
          toast(`Album #${no} deleted`);
        }
      },
    });
  }

  /* ---------- card picker ---------- */
  function openPicker(album, poolId, title, current, onPick) {
    let mf = 'all', s;
    const cards = info(album).list.filter(c => c.pool === poolId);
    const render = () => {
      const t = tally(album);
      const chips = [chipHTML({ id: 'all', name: 'All', on: mf === 'all', attr: 'data-sact="mf"' })]
        .concat(MEMBERS.map(m => chipHTML({ id: m.id, name: m.name, color: m.color, on: mf === m.id, attr: 'data-sact="mf"' }))).join('');
      const sets = album.sets.map(set => {
        const cs = cards.filter(c => c.set === set.id && (mf === 'all' || membersOf(album, c).includes(mf)));
        if (!cs.length) return '';
        return `<section class="pick-set"><h3>${esc(set.name)}</h3><div class="pc-grid">${cs.map(c => tileHTML(album, c, t, { color: true, attr: 'data-sact="pick"', selected: c.id === current })).join('')}</div></section>`;
      }).join('');
      return sheetHead(`Pick ${title.toLowerCase()}`)
        + `<p class="muted picker-hint">The badge shows how many you already have.</p>
        <div class="chips" role="group" aria-label="Member">${chips}</div>
        ${sets || '<p class="muted">No cards tagged with this member yet. Pick from All.</p>'}
        ${current ? '<div class="btn-row btn-row-main"><button type="button" class="btn btn-quiet" data-sact="clear"><span>Empty this slot</span></button></div>' : ''}`;
    };
    s = openSheet({
      label: `Pick ${title.toLowerCase()}`,
      render,
      onAction: (a, el) => {
        if (a === 'mf') { mf = el.dataset.v; s.render(); }
        else if (a === 'pick') { onPick(el.dataset.card); closeSheet(s); }
        else if (a === 'clear') { onPick(null); closeSheet(s); }
      },
    });
  }

  /* ---------- backup and settings ---------- */
  const blobToDataURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
  function dataURLToBlob(u) {
    const [head, data] = String(u).split(',');
    const mime = (head.match(/data:([^;]+)/) || [])[1] || 'image/jpeg';
    const bin = atob(data || '');
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }
  async function exportBackup() {
    const images = {};
    for (const k of Object.keys(state.photos)) {
      if (state.photos[k].del) continue;
      const blob = pendingBlobs[k] || await cachedBlob(k);
      if (blob) { try { images[k] = await blobToDataURL(blob); } catch (e) { /* skip */ } }
    }
    const data = { app: 'plave-pc-masterlist', exported: new Date().toISOString(), state: dataOf(state), images };
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `plave-pc-backup-${today()}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    toast('Backup saved');
  }
  $('#file-backup').addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    let data;
    try {
      data = JSON.parse(await f.text());
      if (!data || data.app !== 'plave-pc-masterlist' || !data.state) throw new Error('not a backup');
    } catch (err) { toast('That file isn’t a masterlist backup.'); return; }
    const backup = normalizeData(data.state);
    const imgs = obj(data.images);
    const stamp = now();
    for (const k of Object.keys(imgs)) {
      let blob;
      try { blob = dataURLToBlob(imgs[k]); } catch (err) { continue; }
      backup.photos[k] = { at: stamp, del: false };
      pendingBlobs[k] = blob;
      await cachePhoto(k, blob, stamp);
      meta.del = meta.del.filter(x => x !== k);
      if (!meta.up.includes(k)) meta.up.push(k);
    }
    const before = Object.values(state.albums).reduce((n, a) => n + a.opened.length, 0);
    state = withUi(addOn(backup, dataOf(state)), state.ui);
    const after = Object.values(state.albums).reduce((n, a) => n + a.opened.length, 0);
    while (sheets.length) closeSheet(sheets[sheets.length - 1]);
    refresh();
    toast(after > before ? `Backup added: ${after - before} ${after - before === 1 ? 'album' : 'albums'} brought back` : 'Backup added. Everything in it was already here');
  });

  function versionLabel(id) {
    const before = /-(clear|restore)$/.exec(id);
    const d = before ? new Date(id.slice(0, 19) + 'Z') : new Date(id + ':00:00Z');
    const day = d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: before ? '2-digit' : undefined });
    if (before) return { title: `${day}, ${time}`, note: before[1] === 'clear' ? 'Right before you cleared an album' : 'Right before you went back' };
    return { title: `${day}, ${time}`, note: 'Your list at the end of that hour' };
  }
  async function openHistory() {
    let ids = null, err = '', pick = '', busy = false, s;
    const render = () => sheetHead('Go back to an earlier version')
      + `<p class="muted">The site keeps your list from each hour you change it, plus a copy right before any Clear, for 30 days. Going back replaces your list on every device, and the version you leave is kept too.</p>
      ${err ? `<p class="form-err" role="alert">${esc(err)}</p>` : ''}
      ${ids === null ? '<p class="muted">Loading…</p>'
        : ids.length ? `<ul class="src-list">${ids.map(id => {
            const l = versionLabel(id), sure = id === pick;
            return `<li><button type="button" class="src-row" data-sact="ver" data-v="${esc(id)}"${busy ? ' disabled' : ''}><span class="src-tag">${sure ? 'Sure?' : /-/.test(id.slice(13)) ? 'Before' : 'Saved'}</span><span><b>${esc(l.title)}</b><small>${esc(sure ? 'Tap again to go back to this version' : l.note)}</small></span></button></li>`;
          }).join('')}</ul>`
        : '<p class="muted">No earlier versions yet. They start once your list is saved online.</p>'}`;
    s = openSheet({
      label: 'Go back to an earlier version',
      render,
      onAction: async (a, el) => {
        if (a !== 'ver' || busy) return;
        const id = el.dataset.v;
        if (pick !== id) { pick = id; s.render(); return; }
        busy = true; s.render();
        try {
          await push();
          const res = await api('GET', `/api/versions?id=${encodeURIComponent(id)}`);
          if (!res.ok) throw new SyncError('error');
          const v = await res.json();
          state = withUi(takeOver(v.data, dataOf(state)), state.ui);
          meta.checkpoint = 'restore';
          while (sheets.length) closeSheet(sheets[sheets.length - 1]);
          refresh();
          photosDown();
          toast(`Back to ${versionLabel(id).title}`);
        } catch (e2) {
          busy = false; pick = '';
          err = e2.kind === 'offline' ? 'You’re offline. Connect and try again.' : 'Couldn’t load that version. Try again.';
          s.render();
        }
      },
    });
    try {
      const res = await api('GET', '/api/versions');
      ids = res.ok ? (await res.json()).versions || [] : [];
    } catch (e) {
      ids = [];
      err = e.kind === 'offline' ? 'You’re offline, so earlier versions can’t load.' : 'Earlier versions aren’t available on this copy of the site.';
    }
    if (sheets.includes(s)) s.render();
  }

  function openMenu() {
    const album = curAlbum();
    let confirmClear = false, s;
    const statusLine = {
      saved: 'Everything is saved online and shows on every device where you enter the password.',
      saving: 'Saving your latest changes online now.',
      loading: 'Loading your list from online.',
      offline: 'You’re offline. Changes are kept on this device and save online as soon as you’re connected.',
      error: 'Your latest changes haven’t saved online yet. They’re kept on this device and the site keeps trying.',
      setup: 'Online saving isn’t switched on for this copy of the site, so changes are only on this device. Deploy it from GitHub as in the README.',
      idle: 'Everything is saved online.',
    }[syncStatus];
    const render = () => sheetHead('Saving and settings')
      + `<p class="muted">${esc(statusLine)}</p>
      <div class="btn-row btn-row-main">
        <button type="button" class="btn btn-primary" data-sact="syncnow"><span>Sync now</span></button>
        <button type="button" class="btn btn-quiet" data-sact="history"><span>Earlier versions</span></button>
      </div>
      <h3 class="sheet-h3">Backup file</h3>
      <p class="muted">An extra copy you keep yourself, photos included. Adding a backup brings back everything in it and keeps everything already here.</p>
      <div class="btn-row">
        <button type="button" class="btn btn-quiet" data-sact="export"><span>Save a backup</span></button>
        <button type="button" class="btn btn-quiet" data-sact="import"><span>Add from a backup</span></button>
      </div>
      <h3 class="sheet-h3">Password</h3>
      <p class="muted">Every new phone or computer asks for the password once. Lock this one if it’s shared: it signs out and removes the copy kept here. Your list stays safe online.</p>
      <button type="button" class="btn btn-quiet" data-sact="lock"><span>Lock this device</span></button>
      <p class="muted small">To change the password, follow “Change the password” in the README.</p>
      <h3 class="sheet-h3">Start over</h3>
      <p class="muted">Clears every album, copy, trade and card name you’ve logged for ${esc(album.title)}, on every device. You can undo it from “Earlier versions”.</p>
      <button type="button" class="btn btn-danger" data-sact="clear"><span>${confirmClear ? 'Tap again to clear' : `Clear ${esc(album.title)}`}</span></button>
      <h3 class="sheet-h3">Adding albums</h3>
      <p class="muted">New albums go in <code>site/data/albums.js</code>. Copy the template at the bottom of that file and upload it to GitHub. Your logged cards stay put.</p>`;
    s = openSheet({
      label: 'Saving and settings',
      render,
      onAction: async a => {
        if (a === 'lock') lockNow();
        else if (a === 'syncnow') { closeSheet(s); toast('Syncing'); pull(); }
        else if (a === 'history') openHistory();
        else if (a === 'export') exportBackup();
        else if (a === 'import') { const inp = $('#file-backup'); inp.value = ''; inp.click(); }
        else if (a === 'clear') {
          if (!confirmClear) { confirmClear = true; s.render(); return; }
          await push();
          const st = AS(album);
          st.clearedAt = now();
          st.opened = []; st.other = []; st.labels = {}; st.tags = {};
          meta.checkpoint = 'clear';
          closeSheet(s);
          refresh();
          toast(`${album.title} cleared`);
        }
      },
    });
  }

  /* ---------- toast + clipboard ---------- */
  let toastTimer;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }
  async function copyText(text, done = 'Trade post copied', box = '.trade-text') {
    try { await navigator.clipboard.writeText(text); toast(done); return; } catch (e) { /* fall through */ }
    const ta = $(box);
    if (ta) {
      ta.focus();
      ta.select();
      try { if (document.execCommand('copy')) { toast(done); return; } } catch (e) { /* fall through */ }
    }
    toast('Select the text and copy it from the box');
  }

  /* ---------- events ---------- */
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el || el.closest('.sheet-wrap')) return;
    const a = el.dataset.act, v = el.dataset.v;
    if (a === 'tab') { state.ui.tab = v; save(); renderApp(); }
    else if (a === 'member') { state.ui.member = v; save(); renderApp(); }
    else if (a === 'status') { state.ui.status = v; save(); renderApp(); }
    else if (a === 'album') { state.ui.album = v; state.ui.member = 'all'; save(); renderApp(); window.scrollTo(0, 0); }
    else if (a === 'card') openCard(el.dataset.card);
    else if (a === 'log') openAlbumForm(null);
    else if (a === 'entry') openAlbumForm(el.dataset.id);
    else if (a === 'menu') openMenu();
    else if (a === 'sync') { toast(SYNC_TEXT[syncStatus] ? SYNC_TEXT[syncStatus][1] : 'Saved online'); pull(); }
    else if (a === 'copy-trade') { const al = curAlbum(); copyText(tradeText(al, tally(al))); }
    else if (a === 'peek') {
      const pw = $('#lock-pw');
      const show = pw.type === 'password';
      pw.type = show ? 'text' : 'password';
      el.textContent = show ? 'Hide' : 'Show';
      el.setAttribute('aria-pressed', String(show));
      pw.focus();
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && sheets.length) { e.preventDefault(); closeSheet(); }
  });

  let started = false;
  function start(force) {
    if (!force && !authKey) { renderLock(); return; }
    unlocked = true;
    renderApp();
    if (!started) { started = true; loadImages(); }
    if (!force) pull();     // remembered device: show this device's copy now, then refresh from online
  }
  start();
})();
