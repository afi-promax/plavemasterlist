// PLAVE photocard masterlist: online saving.
// Runs on Netlify as a serverless function and keeps your list in Netlify Blobs,
// so every phone and computer sees the same collection.
//
// Password: namyejun (built in, stored only as a scrambled check below).
// To change it, add an environment variable called MASTERLIST_PASSWORD in Netlify
// (Project configuration > Environment variables) and redeploy. See README.md.

import { getStore } from '@netlify/blobs';
import { createHash, timingSafeEqual } from 'node:crypto';

const BUILT_IN_CHECK = '67e8ec84df320c155ae4f274e0f27bdd23a408054b825243b8affe19e59446dd';
const SALT = 'plave-pc-masterlist:';
const KEEP_DAYS = 30;
const MAX_COLLECTION_BYTES = 4 * 1024 * 1024;
const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
const PHOTO_KEY = /^[a-z0-9][a-z0-9_-]{0,63}\/[a-z0-9][a-z0-9_-]{0,63}$/i;
const VERSION_ID = /^\d{4}-\d{2}-\d{2}T\d{2}(:\d{2}:\d{2}-(clear|restore))?$/;
const MAX_VERSIONS = 400;

const sha = s => createHash('sha256').update(s).digest('hex');

function expectedCheck() {
  const pw = String(process.env.MASTERLIST_PASSWORD || '').trim();
  return pw ? sha(sha(SALT + pw)) : BUILT_IN_CHECK;
}

// The browser sends sha256(SALT + password). We hash it once more and compare,
// so nothing in this file can be used to log in.
function authorized(req) {
  const key = String(req.headers.get('x-masterlist-key') || '').trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(key)) return false;
  const a = Buffer.from(sha(key), 'hex');
  const b = Buffer.from(expectedCheck(), 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

const openStore = () => getStore({ name: 'plave-masterlist', consistency: 'strong' });

async function readCollection(store) {
  const got = await store.getWithMetadata('collection', { type: 'json' });
  return got ? { data: got.data, etag: got.etag || null } : { data: null, etag: null };
}

// Earlier versions, kept 30 days:
//  - the latest list in each hour you change something ("2026-12-23T05")
//  - the list right before a Clear or a Go back ("2026-12-23T05:20:11-clear")
async function keepVersion(store, data, label) {
  const iso = new Date().toISOString();
  const id = label ? `${iso.slice(0, 19)}-${label}` : iso.slice(0, 13);
  await store.setJSON(`versions/${id}`, { saved: iso, data });
}
async function prune(store) {
  const { blobs } = await store.list({ prefix: 'versions/' });
  const cutoff = new Date(Date.now() - KEEP_DAYS * 864e5).toISOString().slice(0, 13);
  const keys = blobs.map(b => b.key).sort();
  const old = keys.filter(k => k.slice('versions/'.length, 'versions/'.length + 13) < cutoff);
  const over = keys.filter(k => !old.includes(k)).slice(0, Math.max(0, keys.length - old.length - MAX_VERSIONS));
  for (const k of old.concat(over)) await store.delete(k);
}

async function handleCollection(req, store) {
  if (req.method === 'GET') return json(await readCollection(store));
  if (req.method !== 'PUT') return json({ error: 'method' }, 405);

  const text = await req.text();
  if (text.length > MAX_COLLECTION_BYTES) return json({ error: 'too-big' }, 413);
  let body;
  try { body = JSON.parse(text); } catch (e) { return json({ error: 'bad-json' }, 400); }
  if (!body || typeof body.data !== 'object' || body.data === null || Array.isArray(body.data)) {
    return json({ error: 'bad-data' }, 400);
  }

  // Only save if nobody else saved since this device last loaded.
  // Otherwise send back the newer list so the device can combine the two.
  if (body.checkpoint === 'clear' || body.checkpoint === 'restore') {
    try {
      const before = await readCollection(store);
      if (before.data) await keepVersion(store, before.data, body.checkpoint);
    } catch (e) { /* keep going: the save matters more */ }
  }
  const opts = body.etag ? { onlyIfMatch: body.etag } : { onlyIfNew: true };
  const res = await store.setJSON('collection', body.data, opts);
  if (!res || !res.modified) {
    const cur = await readCollection(store);
    return json({ error: 'conflict', data: cur.data, etag: cur.etag }, 409);
  }
  let etag = res.etag;
  if (!etag) {
    const meta = await store.getMetadata('collection');
    etag = meta ? meta.etag : null;
  }
  try { await keepVersion(store, body.data); await prune(store); } catch (e) { /* the save itself worked */ }
  return json({ etag });
}

async function handlePhoto(req, store, url) {
  const key = url.searchParams.get('key') || '';
  if (!PHOTO_KEY.test(key)) return json({ error: 'bad-key' }, 400);
  const blobKey = `photos/${key}`;

  if (req.method === 'GET') {
    const data = await store.get(blobKey, { type: 'arrayBuffer' });
    if (data === null) return json({ error: 'no-photo' }, 404);
    return new Response(data, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, no-store' } });
  }
  if (req.method === 'PUT') {
    const buf = await req.arrayBuffer();
    if (!buf.byteLength) return json({ error: 'empty' }, 400);
    if (buf.byteLength > MAX_PHOTO_BYTES) return json({ error: 'too-big' }, 413);
    await store.set(blobKey, buf);
    return json({ ok: true });
  }
  if (req.method === 'DELETE') {
    await store.delete(blobKey);
    return json({ ok: true });
  }
  return json({ error: 'method' }, 405);
}

async function handleVersions(req, store, url) {
  if (req.method !== 'GET') return json({ error: 'method' }, 405);
  const id = url.searchParams.get('id');
  if (id) {
    if (!VERSION_ID.test(id)) return json({ error: 'bad-id' }, 400);
    const v = await store.get(`versions/${id}`, { type: 'json' });
    return v ? json(v) : json({ error: 'no-version' }, 404);
  }
  const { blobs } = await store.list({ prefix: 'versions/' });
  const ids = blobs.map(b => b.key.slice('versions/'.length)).filter(v => VERSION_ID.test(v)).sort().reverse();
  return json({ versions: ids });
}

export default async (req) => {
  const url = new URL(req.url);
  if (!authorized(req)) return json({ error: 'wrong-password' }, 401);
  try {
    const store = openStore();
    if (url.pathname === '/api/collection') return await handleCollection(req, store);
    if (url.pathname === '/api/photo') return await handlePhoto(req, store, url);
    if (url.pathname === '/api/versions') return await handleVersions(req, store, url);
    return json({ error: 'not-found' }, 404);
  } catch (e) {
    console.error(e);
    return json({ error: 'server' }, 500);
  }
};

export const config = { path: ['/api/collection', '/api/photo', '/api/versions'] };
