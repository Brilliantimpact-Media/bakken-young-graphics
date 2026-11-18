// Each client's photo library, as the studios see it: the photos built into the site
// (<slug>/library/manifest.json) minus the ones the team removed, plus the photos the team uploaded
// in the app. Uploads live in R2 at library/<client>/<id>.jpg (and <id>-thumb.jpg) and are served
// at <slug>/library/u/<id>.jpg, so a design keeps the same relative photo address everywhere: the
// studio, the calendar's Graphic Editor and a client's review link.
//
// A removed photo only leaves the library: its file stays, so graphics already made with it still open.

// photos uploaded within this many days are tagged `new`, and the studios lean towards them
const NEW_DAYS = 45;
let ready = false;

export async function ensureTable(env) {
  if (ready) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS photos (
    client TEXT NOT NULL, file TEXT NOT NULL, builtin INTEGER NOT NULL DEFAULT 0, data TEXT,
    added_at TEXT, added_by TEXT, removed_at TEXT, removed_by TEXT, PRIMARY KEY (client, file))`).run();
  ready = true;
}

export async function photoRows(env, client) {
  await ensureTable(env);
  return (await env.DB.prepare('SELECT * FROM photos WHERE client = ?').bind(client).all()).results;
}

// An upload's manifest entry
export function uploadEntry(row) {
  const d = JSON.parse(row.data || '{}');
  const fresh = row.added_at && Date.now() - Date.parse(row.added_at) < NEW_DAYS * 864e5;
  const tags = (d.tags || []).filter(t => t !== 'new');
  return Object.assign({}, d, { file: row.file, thumb: row.file.replace(/\.(\w+)$/, '-thumb.$1'), group: d.group || row.file,
    tags: fresh ? tags.concat('new') : tags, added: row.added_at });
}

// What the team changed on a built-in photo (its description, tags, job or folder): a row for
// that file with builtin = 1 and the changes in `data`. The photo itself is still the studio's.
export function builtinChanges(rows) {
  const m = new Map();
  for (const r of rows) if (r.builtin && r.data) { try { m.set(r.file, JSON.parse(r.data)); } catch {} }
  return m;
}
export const withChanges = (x, ch) => ch ? Object.assign({}, x, ch, { tags: ch.tags || x.tags || [] }) : x;

// Folders are labels on a photo (`folder`, a folder's id), kept in the client's 'folders'
// setting as { list:[{ id, name, parent, brand, auto }], enforce }. A photo's address never
// changes when it moves, so graphics made with it keep working. Until `enforce` is switched on
// folders only organise; once it is on, a photo in a folder set to one business is only picked
// for that business, and photos in no folder (or in a folder with automatic picks off) are left
// out of automatic picks. They can always be picked by hand.
// A studio's library can bring starting folders (manifest.json `folders`, with each built-in photo's
// `folder`); once the team saves folders of their own, theirs are used.
export async function folderConfig(env, client, defaults) {
  const r = await env.DB.prepare('SELECT data FROM settings WHERE client = ? AND key = ?').bind(client, 'folders').first();
  let d = null; try { d = r ? JSON.parse(r.data) : null; } catch {}
  const list = (d && Array.isArray(d.list)) ? d.list : (Array.isArray(defaults) ? defaults : []);
  return { list, enforce: !!(d && d.enforce) };
}
export function folderFlags(x, cfg) {
  if (!cfg.enforce) return x;
  const byId = new Map(cfg.list.map(f => [f.id, f]));
  let f = byId.get(x.folder), brand = '', auto = !!f;
  for (let i = 0; f && i < 8; i++) { if (!brand && f.brand) brand = f.brand; if (f.auto === false) auto = false; f = byId.get(f.parent); }
  return Object.assign({}, x, brand ? { brand } : {}, auto ? {} : { pick: false });
}

export async function staticManifest(res) {
  try { return res && res.ok ? await res.json() : { images: [] }; } catch { return { images: [] }; }
}

// The manifest the studio loads: built-in photos still in the library, then the uploads, newest first
export async function libraryManifest(env, client, staticRes) {
  const base = await staticManifest(staticRes);
  const rows = await photoRows(env, client);
  const gone = new Set(rows.filter(r => r.removed_at).map(r => r.file));
  const uploads = rows.filter(r => !r.builtin && !r.removed_at).sort((a, b) => a.added_at < b.added_at ? 1 : -1).map(uploadEntry);
  const ch = builtinChanges(rows), cfg = await folderConfig(env, client, base.folders);
  const images = uploads.concat((base.images || []).filter(x => !gone.has(x.file)).map(x => withChanges(x, ch.get(x.file)))).map(x => folderFlags(x, cfg));
  return new Response(JSON.stringify(Object.assign({}, base, { images })), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}

// An uploaded photo or its thumbnail, by its name under library/u/
export async function libraryFile(env, client, name) {
  if (!/^[\w-]{1,80}\.(jpg|png|webp)$/.test(name)) return new Response('Not found', { status: 404 });
  const obj = await env.FILES.get('library/' + client + '/' + name);
  if (!obj) return new Response('Not found', { status: 404 });
  return new Response(obj.body, { headers: { 'content-type': obj.httpMetadata?.contentType || 'image/jpeg', 'cache-control': 'private, max-age=31536000, immutable' } });
}
