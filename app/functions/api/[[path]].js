// Graphic Generator API — Cloudflare Pages Function.
//
// Team requests (everything except /api/review…) come through Cloudflare Access in production,
// which signs people in and adds their email to the request. The client review endpoints are
// open, but only to someone holding that month's unguessable review token.
//
//   POST /api                    { action, … }   the studio's calendar, graphics (saved, uploaded, kept), AI and review links
//   GET  /api/file/<key>                          a stored file (graphics, the messaging guide)
//   GET  /api/review?t=…                          the month a review link shows
//   GET  /api/review/file?t=…&k=…                 a graphic on that month
//   POST /api/review             { t, postId, decision, note, name }   the client's answer
//
// Storage: D1 (DB) holds months, review links, responses and guide records; R2 (FILES) holds
// the PNGs and the guide files.
import Anthropic from '@anthropic-ai/sdk';
import { ensureTable, photoRows, uploadEntry, staticManifest, builtinChanges, withChanges, folderConfig } from '../../lib/library.js';
import { ensureGallery, designKey, calendarItems, savedItem } from '../../lib/gallery.js';
import { ensureTemplates, templateRows } from '../../lib/templates.js';
import { sendFix, retryFixes, fixContext, saveFixFile, FIX_FILES_MAX, fixitAccount, saveFixitSettings, spaceLists } from '../../lib/fixit.js';

const MODEL = 'claude-opus-5-5';
const SOFT_PHOTO = 100;     // a photo's sharpness score under this is soft (src/shared/sharpness.py)
export const CLIENT_SLUGS = { 'Spring Forth': 'springforth', 'Bakken-Young': 'bakken-young', 'McMillan': 'mcmillan', 'Integrity Flooring': 'integrity-flooring', 'Brilliant Impact': 'brilliant-impact' };
const CLIENT_NAMES = { 'Spring Forth': 'Spring Forth Academy', 'Bakken-Young': 'Bakken-Young Funeral & Cremation Services', 'McMillan': 'McMillan Precision Electric Motors', 'Integrity Flooring': 'Integrity Flooring', 'Brilliant Impact': 'Brilliant Impact' };
// The clients whose months can be sent for review on a private link (clients.js marks the same
// ones with review: true). Links for any other client don't open.
export const REVIEW_CLIENTS = ['Spring Forth', 'Integrity Flooring'];
// A calendar that runs more than one business (Integrity Flooring and Larry's, until they merge in
// March 2027) names the business for every date; each post stays with that one.
const ONE_BRAND = 'Each date names the one business its post is for. Write every post entirely for that business: its own website, hashtags and platforms from the messaging guide. Do not mention, tag or link the other business, and on a holiday greet from that business alone.';
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json' } });
const now = () => new Date().toISOString();

export async function onRequest({ request, env, params, waitUntil }) {
  const parts = params.path || [];
  const url = new URL(request.url);
  // Writes only from the app's own pages. A browser always sends Origin on a cross-site POST, so a
  // page elsewhere can't make a signed-in team member's browser change anything here.
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin) return json({ ok: false, error: 'Requests from other sites aren’t allowed' }, 403);
  }
  try {
    if (parts[0] === 'review') {
      if (parts[1] === 'file' && request.method === 'GET') return reviewFile(env, url);
      if (parts[1] === 'design' && request.method === 'GET') return json(await reviewDesign(env, url.searchParams.get('t'), url.searchParams.get('post')));
      if (parts[1] === 'graphic' && request.method === 'POST') return json(await reviewGraphic(env, await request.json()));
      if (parts[1] === 'text' && request.method === 'POST') return json(await reviewText(env, await request.json()));
      if (request.method === 'GET') return json(await reviewGet(env, url.searchParams.get('t')));
      if (request.method === 'POST') return json(await reviewRespond(env, await request.json()));
      return json({ ok: false, error: 'method' }, 405);
    }
    const user = teamUser(request, env);
    if (!user) return json({ ok: false, error: 'Sign in through the team login first' }, 401);
    // everyone who signs in joins the team list, so they can be @mentioned
    if (!SEEN.has(user) && user.includes('@')) { SEEN.add(user); const w = seen(env, user); if (waitUntil) waitUntil(w); else await w; }
    if (parts[0] === 'file' && request.method === 'GET') return fileGet(env, parts.slice(1).join('/'));
    if (parts.length === 0 && request.method === 'POST') {
      const b = await request.json();
      const fn = ACTIONS[b.action];
      if (!fn) return json({ ok: false, error: 'unknown action' }, 400);
      const ctx = { user, origin: url.origin };
      Object.defineProperty(b, '_ctx', { value: ctx, enumerable: false });     // for helpers a few calls down (project notes)
      return json(await fn(env, b, ctx));
    }
    return json({ ok: false, error: 'not found' }, 404);
  } catch (err) {
    return json({ ok: false, error: String(err && err.message || err), data: err && err.data }, err && err.status || 500);
  }
}

// Cloudflare Access puts the signed-in person's email on every request it lets through.
export function teamUser(request, env) {
  // locally, a test can sign in as someone else with an x-dev-user header
  if (env.AUTH_MODE === 'off') return request.headers.get('x-dev-user') || 'local';
  return request.headers.get('cf-access-authenticated-user-email');
}

const SETTING_KEYS = ['events', 'account', 'design', 'folders'];

const ACTIONS = {
  ping: async (env, b) => ({ ok: true, ai: !!env.ANTHROPIC_API_KEY || env.AI_FAKE === '1', guide: !!(await guideRow(env, b.client)), app: true }),

  // ---------- graphics ----------
  save: async (env, b) => {
    const key = ['graphics', b.client, b.month, b.filename].join('/');
    await env.FILES.put(key, b64ToBytes(b.png), { httpMetadata: { contentType: 'image/png' } });
    return { ok: true, id: key, url: '/api/file/' + encodeURIComponent(key) };
  },
  // A finished graphic made elsewhere (Canva, Photoshop, Figma), stored exactly as uploaded. Every
  // upload gets its own file, so the one it replaces stays in the post's earlier graphics.
  'graphic.upload': async (env, b) => {
    const ext = UPLOAD_TYPES[b.mime];
    if (!ext) return { ok: false, error: 'Upload a PNG, JPEG or WebP image' };
    if (!(b.client in CLIENT_SLUGS)) return { ok: false, error: 'Unknown client' };
    if (!/^[A-Z][a-z]+ \d{4}$/.test(b.month || '') || !/^[\w-]{1,40}$/.test(b.postId || '') || (b.slideId && !/^[\w-]{1,40}$/.test(b.slideId))) return { ok: false, error: 'bad request' };
    const bytes = b64ToBytes(String(b.data || ''));
    if (!bytes.length) return { ok: false, error: 'That file is empty' };
    if (bytes.length > UPLOAD_MAX) return { ok: false, error: 'That file is larger than 15 MB' };
    if (!looksLike(bytes, ext)) return { ok: false, error: 'That file isn\u2019t a ' + ext.toUpperCase() + ' image' };
    const name = (b.prefix ? String(b.prefix).replace(/[^\w-]/g, '') + '_' : '') + b.postId + (b.slideId ? '_slide-' + b.slideId : '') + '_upload-' + Date.now().toString(36) + '.' + ext;
    const key = ['graphics', b.client, b.month, 'uploads', name].join('/');
    await env.FILES.put(key, bytes, { httpMetadata: { contentType: b.mime } });
    return { ok: true, id: key, url: '/api/file/' + encodeURIComponent(key) };
  },
  // A copy of a saved graphic under its own name, for a post's earlier graphics. The studio
  // re-saves the same file as it autosaves, so a version kept for later needs a file of its own.
  'graphic.keep': async (env, b) => {
    const id = String(b.id || '');
    if (!(b.client in CLIENT_SLUGS) || !id.startsWith('graphics/' + b.client + '/') || id.includes('..')) return { ok: false, error: 'bad request' };
    const obj = await env.FILES.get(id);
    if (!obj) return { ok: false, error: 'That graphic isn\u2019t in storage any more' };
    const slash = id.lastIndexOf('/'), dot = id.lastIndexOf('.');
    const base = id.slice(slash + 1, dot > slash ? dot : undefined), ext = dot > slash ? id.slice(dot) : '';
    const key = id.slice(0, slash) + '/history/' + base + '-' + Date.now().toString(36) + ext;
    await env.FILES.put(key, obj.body, { httpMetadata: { contentType: obj.httpMetadata?.contentType || 'image/png' } });
    return { ok: true, id: key, url: '/api/file/' + encodeURIComponent(key) };
  },
  status: async (env, b) => {
    const prefix = ['graphics', b.client, b.month].join('/') + '/';
    const list = await env.FILES.list({ prefix });
    return { ok: true, files: list.objects.map(o => o.key.slice(prefix.length)) };
  },

  // ---------- the gallery (lib/gallery.js) ----------
  // Every graphic the client has: the calendar's and the ones saved from the studio, with when the
  // repeat count last started over
  'gallery.list': async (env, b) => {
    if (!(b.client in CLIENT_SLUGS)) return { ok: false, error: 'Unknown client' };
    await ensureGallery(env);
    const months = (await env.DB.prepare('SELECT month, data FROM months WHERE client = ?').bind(b.client).all()).results;
    const saved = (await env.DB.prepare('SELECT * FROM gallery WHERE client = ?').bind(b.client).all()).results.map(savedItem);
    const reset = (await settingsGet(env, b.client, 'gallery')) || {}, hidden = reset.hidden || {};
    // a calendar graphic taken out of the gallery stays out until its post gets a new one
    const items = calendarItems(months).filter(it => hidden[it.id] !== it.url).concat(saved);
    return { ok: true, items, resetAt: reset.resetAt || '', resetBy: reset.resetBy || '' };
  },
  // One saved graphic with its editable design, to open it in the studio again
  'gallery.get': async (env, b) => {
    await ensureGallery(env);
    const r = await env.DB.prepare('SELECT * FROM gallery WHERE client = ? AND id = ?').bind(b.client, String(b.id || '')).first();
    if (!r) return { ok: false, error: 'That graphic isn’t in the gallery any more' };
    return { ok: true, item: savedItem(r), design: JSON.parse(r.data).design || null };
  },
  // A graphic from the studio. With an id, the same graphic saved again (its file and design are
  // replaced); without one, a new graphic.
  'gallery.save': async (env, b, ctx) => {
    if (!(b.client in CLIENT_SLUGS)) return { ok: false, error: 'Unknown client' };
    const bytes = b64ToBytes(String(b.png || ''));
    if (!bytes.length || !looksLike(bytes, 'png')) return { ok: false, error: 'That graphic didn’t come through' };
    if (bytes.length > UPLOAD_MAX) return { ok: false, error: 'That graphic is larger than 15 MB' };
    await ensureGallery(env);
    const at = now();
    let id = /^[\w-]{4,40}$/.test(b.id || '') ? b.id : '';
    const was = id ? await env.DB.prepare('SELECT * FROM gallery WHERE client = ? AND id = ?').bind(b.client, id).first() : null;
    if (!was) id = Date.now().toString(36) + '-' + randomToken().slice(0, 6).replace(/[^\w]/g, 'x');
    // a new file on every save, so a browser never shows the old picture from its cache
    const file = ['graphics', b.client, 'gallery', id + '-' + Date.now().toString(36) + '.png'].join('/');
    await env.FILES.put(file, bytes, { httpMetadata: { contentType: 'image/png' } });
    const design = b.design && b.design.state ? b.design : null;
    const data = JSON.stringify({ file, name: String(b.name || '').slice(0, 120), size: String(b.size || '').slice(0, 20), key: designKey(design), design });
    if (was) {
      await env.DB.prepare('UPDATE gallery SET data = ?, updated_at = ? WHERE client = ? AND id = ?').bind(data, at, b.client, id).run();
      const old = JSON.parse(was.data).file; if (old && old !== file) await env.FILES.delete(old);
    } else {
      await env.DB.prepare('INSERT INTO gallery (client, id, data, created_at, created_by, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(b.client, id, data, at, ctx.user, at).run();
    }
    const row = await env.DB.prepare('SELECT * FROM gallery WHERE client = ? AND id = ?').bind(b.client, id).first();
    return { ok: true, item: savedItem(row) };
  },
  // Graphics out of the gallery: a saved one is deleted for good; a calendar one only leaves the
  // gallery (and the repeat count) and stays on its post. { ids:[{ id, url }] }
  'gallery.remove': async (env, b) => {
    if (!(b.client in CLIENT_SLUGS)) return { ok: false, error: 'Unknown client' };
    await ensureGallery(env);
    const list = (Array.isArray(b.ids) ? b.ids : []).filter(x => x && typeof x.id === 'string').slice(0, 500);
    const set = (await settingsGet(env, b.client, 'gallery')) || {};
    set.hidden = set.hidden || {};
    let deleted = 0, hidden = 0;
    for (const x of list) {
      if (x.id.startsWith('post:')) { set.hidden[x.id] = String(x.url || ''); hidden++; continue; }
      const r = await env.DB.prepare('SELECT data FROM gallery WHERE client = ? AND id = ?').bind(b.client, x.id).first();
      if (!r) continue;
      const f = JSON.parse(r.data).file; if (f) await env.FILES.delete(f);
      await env.DB.prepare('DELETE FROM gallery WHERE client = ? AND id = ?').bind(b.client, x.id).run();
      deleted++;
    }
    if (hidden) await saveGallerySetting(env, b.client, set);
    return { ok: true, deleted, hidden };
  },
  // Start the repeat count over: graphics saved before now no longer count as used. Nothing is removed.
  'gallery.reset': async (env, b, ctx) => {
    if (!(b.client in CLIENT_SLUGS)) return { ok: false, error: 'Unknown client' };
    const set = Object.assign((await settingsGet(env, b.client, 'gallery')) || {}, { resetAt: now(), resetBy: ctx.user });
    await saveGallerySetting(env, b.client, set);
    return { ok: true, resetAt: set.resetAt, resetBy: set.resetBy };
  },

  // ---------- saved templates (lib/templates.js) ----------
  // Designs the team kept to use again, per client. The studio lists them beside its own layouts,
  // and sends them to the art director with each one's description, so a new template is used in
  // generation as soon as it is saved, with nothing to deploy.
  'tpl.list': async (env, b) => {
    if (!(b.client in CLIENT_SLUGS)) return { ok: false, error: 'Unknown client' };
    const rows = await templateRows(env, b.client);
    return { ok: true, templates: b.archived ? rows : rows.filter(t => !t.archivedAt) };
  },
  // Save a new template, or change one: its design (Update default style), its name or its
  // description. Only the fields sent are changed. `copyOf` makes a copy under a new name.
  'tpl.save': async (env, b, ctx) => {
    if (!(b.client in CLIENT_SLUGS)) return { ok: false, error: 'Unknown client' };
    await ensureTemplates(env);
    const clean = (v, n) => String(v == null ? '' : v).trim().slice(0, n), at = now();
    let id = clean(b.id, 60);
    if (id && !/^[\w-]{1,60}$/.test(id)) return { ok: false, error: 'bad request' };
    const had = id ? await env.DB.prepare('SELECT * FROM templates WHERE client = ? AND id = ?').bind(b.client, id).first() : null;
    let data = b.data;
    if (b.copyOf) {
      const from = await env.DB.prepare('SELECT * FROM templates WHERE client = ? AND id = ?').bind(b.client, clean(b.copyOf, 60)).first();
      if (from && data == null) data = JSON.parse(from.data);
    }
    if (data != null) {
      if (typeof data !== 'object' || !data.state || !Array.isArray(data.state.els)) return { ok: false, error: 'That design didn’t come through' };
      if (JSON.stringify(data).length > 900000) return { ok: false, error: 'That design is too large to keep as a template (an uploaded photo may be inside it)' };
    }
    const name = clean(b.name, 80), desc = b.description == null ? null : clean(b.description, 600);
    if (had) {
      await env.DB.prepare(`UPDATE templates SET name = ?, description = ?, data = ?, updated_at = ?, updated_by = ?, archived_at = ? WHERE client = ? AND id = ?`)
        .bind(name || had.name, desc == null ? had.description : desc, data != null ? JSON.stringify(data) : had.data, at, ctx.user,
              b.archived == null ? had.archived_at : (b.archived ? at : null), b.client, id).run();
    } else {
      if (data == null) return { ok: false, error: 'That design didn’t come through' };
      if (!name) return { ok: false, error: 'Give the template a name' };
      if (!id) id = 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      await env.DB.prepare(`INSERT INTO templates (client, id, name, description, data, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(b.client, id, name, desc || '', JSON.stringify(data), at, ctx.user, at, ctx.user).run();
    }
    const rows = await templateRows(env, b.client);
    return { ok: true, id, template: rows.find(t => t.id === id) || null };
  },

  // ---------- the shared calendar ----------
  'cal.list': async (env, b) => {
    const r = await env.DB.prepare('SELECT month, rev, updated_at FROM months WHERE client = ? ORDER BY month').bind(b.client).all();
    return { ok: true, months: r.results.map(x => ({ month: x.month, rev: x.rev, updatedAt: x.updated_at })) };
  },
  'cal.get': async (env, b) => ({ ok: true, data: await monthData(env, b.client, b.month) }),
  'cal.save': async (env, b) => {
    const cur = await monthData(env, b.client, b.month);
    if ((cur ? cur.rev : 0) !== (b.rev || 0)) throw Object.assign(new Error('conflict'), { status: 409, data: cur });
    const rev = (cur ? cur.rev : 0) + 1, at = now();
    const data = Object.assign({}, b.data);
    delete data.rev; delete data.month; delete data.updatedAt;
    // A save from the team can't undo anything the client did that this copy hadn't seen yet:
    // if the stored post carries a newer client answer or edit, the client's fields are kept.
    if (cur) for (const p of data.posts || []) { const was = (cur.posts || []).find(x => x.id === p.id); if (!was) continue;
      mergeClient(was, p); }
    if (cur && cur.clientApproved && !data.clientApproved) data.clientApproved = cur.clientApproved;
    // what's been shared with the client is set by sending the month, never undone by a team save
    if (cur && cur.sharing && !data.sharing) data.sharing = cur.sharing;
    if (cur) for (const p of data.posts || []) { const was = (cur.posts || []).find(x => x.id === p.id); if (was && was.sharedAt && !p.sharedAt) p.sharedAt = was.sharedAt; }
    const res = await env.DB.prepare(
      `INSERT INTO months (client, month, data, rev, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (client, month) DO UPDATE SET data = excluded.data, rev = excluded.rev, updated_at = excluded.updated_at
       WHERE months.rev = ?`).bind(b.client, b.month, JSON.stringify(data), rev, at, rev - 1).run();
    if (!res.meta.changes) throw Object.assign(new Error('conflict'), { status: 409, data: await monthData(env, b.client, b.month) });
    return { ok: true, rev, updatedAt: at };
  },

  // Start a month over: its posts, the graphics saved for it, and its client review link (with
  // the client's answers) are all removed. The dashboard asks for the month's name first.
  'cal.reset': async (env, b) => {
    if (!/^\d{4}-\d{2}$/.test(b.month || '')) return { ok: false, error: 'month' };
    const [y, m] = b.month.split('-').map(Number);
    const label = new Date(y, m - 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    // the month's graphics go, except any file another month still uses (a post moved there)
    const others = (await env.DB.prepare('SELECT data FROM months WHERE client = ? AND month != ?').bind(b.client, b.month).all()).results;
    const keep = new Set();
    others.forEach(o => (JSON.parse(o.data).posts || []).forEach(p => {
      graphicsOf(p).forEach(id => keep.add(id));
    }));
    let files = 0;
    const prefix = ['graphics', b.client, label].join('/') + '/';
    for (let cursor; ;) {
      const list = await env.FILES.list({ prefix, cursor });
      const gone = list.objects.map(o => o.key).filter(k => !keep.has(k));
      if (gone.length) { await env.FILES.delete(gone); files += gone.length; }
      if (!list.truncated) break; cursor = list.cursor;
    }
    const tokens = (await env.DB.prepare('SELECT token FROM reviews WHERE client = ? AND month = ?').bind(b.client, b.month).all()).results.map(r => r.token);
    const stmts = [env.DB.prepare('DELETE FROM months WHERE client = ? AND month = ?').bind(b.client, b.month),
                   env.DB.prepare('DELETE FROM reviews WHERE client = ? AND month = ?').bind(b.client, b.month)];
    tokens.forEach(t => stmts.push(env.DB.prepare('DELETE FROM responses WHERE token = ?').bind(t)));
    await env.DB.batch(stmts);
    return { ok: true, files, reviews: tokens.length };
  },

  // ---------- the photo library (lib/library.js) ----------
  // Every photo the client has: built-in ones (removed or not) and the team's uploads
  'library.list': async (env, b, ctx) => {
    const slug = CLIENT_SLUGS[b.client]; if (!slug) return { ok: false, error: 'Unknown client' };
    const base = await builtinPhotos(env, ctx, slug);
    const rows = await photoRows(env, b.client);
    const gone = new Map(rows.filter(r => r.builtin && r.removed_at).map(r => [r.file, r]));
    const ch = builtinChanges(rows);
    const photos = rows.filter(r => !r.builtin).map(r => Object.assign(uploadEntry(r), { upload: true, addedBy: r.added_by, removedAt: r.removed_at || '' }))
      .concat(base.map(x => Object.assign(withChanges(x, ch.get(x.file)), { removedAt: gone.has(x.file) ? gone.get(x.file).removed_at : '' })));
    return { ok: true, photos, hasStages: base.some(x => x.stage), folders: await folderConfig(env, b.client, (await builtinManifest(env, ctx, slug)).folders), usage: await photoUsage(env, b.client) };
  },
  // One new photo (the browser sends it already resized, with a thumbnail). Claude looks at it and
  // tags it with the library's own words, so the calendar can match it to posts straight away.
  'library.upload': async (env, b, ctx) => {
    const slug = CLIENT_SLUGS[b.client]; if (!slug) return { ok: false, error: 'Unknown client' };
    const bytes = b64ToBytes(String(b.data || '')), thumb = b64ToBytes(String(b.thumb || ''));
    if (!bytes.length || !thumb.length) return { ok: false, error: 'That file is empty' };
    if (bytes.length > UPLOAD_MAX) return { ok: false, error: 'That photo is larger than 15 MB' };
    if (!looksLike(bytes, 'jpg') || !looksLike(thumb, 'jpg')) return { ok: false, error: 'That file isn’t a photo' };
    const id = Date.now().toString(36) + '-' + randomToken().slice(0, 6).replace(/[^\w]/g, 'x');
    await env.FILES.put('library/' + b.client + '/' + id + '.jpg', bytes, { httpMetadata: { contentType: 'image/jpeg' } });
    await env.FILES.put('library/' + b.client + '/' + id + '-thumb.jpg', thumb, { httpMetadata: { contentType: 'image/jpeg' } });
    let data, warning = '';
    try { data = await tagPhoto(env, b, await builtinPhotos(env, ctx, slug), String(b.data)); }
    catch (err) { data = { kind: 'other', tags: [], desc: '' }; warning = 'Saved, but AI couldn’t tag it: ' + err.message; }
    data.name = String(b.name || '').slice(0, 120);
    // how sharp it is (measured in the browser, like sharpness.py does the built-in photos); a soft
    // photo is tagged so the studios leave it out of automatic picks
    const sharp = Number(b.sharp);
    if (Number.isFinite(sharp) && sharp >= 0) { data.sharp = Math.round(sharp * 10) / 10;
      data.tags = (data.tags || []).filter(t => t !== 'soft').concat(sharp < SOFT_PHOTO ? ['soft'] : []); }
    const row = { client: b.client, file: 'u/' + id + '.jpg', builtin: 0, data: JSON.stringify(data), added_at: now(), added_by: ctx.user };
    await env.DB.prepare('INSERT INTO photos (client, file, builtin, data, added_at, added_by) VALUES (?, ?, 0, ?, ?, ?)')
      .bind(row.client, row.file, row.data, row.added_at, row.added_by).run();
    return { ok: true, photo: Object.assign(uploadEntry(row), { upload: true, addedBy: ctx.user, removedAt: '' }), warning };
  },
  // The team's corrections to an uploaded photo's tags, description, kind or job
  // A photo's details. Uploads keep theirs in their own row; a change to one of the studio's
  // built-in photos is kept in a row for that file (lib/library.js builtinChanges).
  'library.update': async (env, b, ctx) => {
    const slug = CLIENT_SLUGS[b.client]; if (!slug) return { ok: false, error: 'Unknown client' };
    await ensureTable(env);
    const file = String(b.file || '');
    if (!/^(u\/)?[\w.-]{1,120}$/.test(file) || file.includes('..')) return { ok: false, error: 'bad request' };
    const base = file.startsWith('u/') ? null : (await builtinPhotos(env, ctx, slug)).find(x => x.file === file);
    await savePhotoDetails(env, b.client, file, b, base);
    return { ok: true };
  },
  // The same change to many photos at once: move them to a folder, give them one description
  // (replacing each photo's own, or added under it), or one job name.
  'library.bulk': async (env, b, ctx) => {
    const slug = CLIENT_SLUGS[b.client]; if (!slug) return { ok: false, error: 'Unknown client' };
    await ensureTable(env);
    const files = (b.files || []).map(String).filter(f => /^(u\/)?[\w.-]{1,120}$/.test(f) && !f.includes('..')).slice(0, 500);
    if (!files.length || !b.set || typeof b.set !== 'object') return { ok: false, error: 'bad request' };
    const base = new Map((files.some(f => !f.startsWith('u/')) ? await builtinPhotos(env, ctx, slug) : []).map(x => [x.file, x]));
    for (const f of files) await savePhotoDetails(env, b.client, f, b.set, base.get(f));
    return { ok: true, count: files.length };
  },
  // Taking photos out of the library, or putting them back. Files are never deleted.
  'library.remove': async (env, b, ctx) => {
    await ensureTable(env);
    const files = (b.files || []).map(String).filter(f => /^(u\/)?[\w.-]{1,120}$/.test(f) && !f.includes('..'));
    if (!files.length || !(b.client in CLIENT_SLUGS)) return { ok: false, error: 'bad request' };
    const at = now();
    await env.DB.batch(files.map(f => f.startsWith('u/')
      ? env.DB.prepare('UPDATE photos SET removed_at = ?, removed_by = ? WHERE client = ? AND file = ?').bind(at, ctx.user, b.client, f)
      : env.DB.prepare(`INSERT INTO photos (client, file, builtin, removed_at, removed_by) VALUES (?, ?, 1, ?, ?)
          ON CONFLICT (client, file) DO UPDATE SET removed_at = excluded.removed_at, removed_by = excluded.removed_by`).bind(b.client, f, at, ctx.user)));
    return { ok: true, removedAt: at };
  },
  'library.restore': async (env, b) => {
    await ensureTable(env);
    const files = (b.files || []).map(String);
    if (!files.length) return { ok: false, error: 'bad request' };
    await env.DB.batch(files.map(f => f.startsWith('u/')
      ? env.DB.prepare('UPDATE photos SET removed_at = NULL, removed_by = NULL WHERE client = ? AND file = ?').bind(b.client, f)
      : env.DB.prepare('UPDATE photos SET removed_at = NULL, removed_by = NULL WHERE client = ? AND file = ? AND builtin = 1').bind(b.client, f)));
    // a built-in photo's row is only needed while it holds a removal or the team's changes
    await env.DB.prepare('DELETE FROM photos WHERE client = ? AND builtin = 1 AND removed_at IS NULL AND data IS NULL').bind(b.client).run();
    return { ok: true };
  },

  // ---------- the messaging guide ----------
  'guide.save': async (env, b) => {
    // a PDF or plain text only, whatever type the browser claims, so the file can never be a web page
    if (!(b.client in CLIENT_SLUGS)) return { ok: false, error: 'Unknown client' };
    const bytes = b64ToBytes(String(b.data || ''));
    if (!bytes.length) return { ok: false, error: 'That file is empty' };
    if (bytes.length > 20 * 1024 * 1024) return { ok: false, error: 'That file is too big (20 MB max)' };
    const pdf = b.mime === 'application/pdf';
    if (pdf && !(bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46)) return { ok: false, error: 'That file isn’t a PDF' };
    const mime = pdf ? 'application/pdf' : 'text/plain; charset=utf-8';
    const key = ['guides', b.client, 'messaging-guide.' + (pdf ? 'pdf' : 'txt')].join('/');
    await env.FILES.put(key, bytes, { httpMetadata: { contentType: mime } });
    await env.DB.prepare(`INSERT INTO guides (client, r2_key, mime, name, updated_at) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT (client) DO UPDATE SET r2_key = excluded.r2_key, mime = excluded.mime, name = excluded.name, updated_at = excluded.updated_at`)
      .bind(b.client, key, pdf ? 'application/pdf' : 'text/plain', String(b.name || 'Messaging guide').slice(0, 200), now()).run();
    return { ok: true };
  },
  'guide.get': async (env, b) => {
    const g = await guideRow(env, b.client);
    return { ok: true, guide: g ? { name: g.name, updatedAt: g.updated_at, url: '/api/file/' + encodeURIComponent(g.r2_key) } : null };
  },

  // ---------- per-client settings: the event calendar and the account's strategy ----------
  'settings.get': async (env, b) => {
    if (!SETTING_KEYS.includes(b.key)) return { ok: false, error: 'unknown setting' };
    return { ok: true, data: await settingsGet(env, b.client, b.key) };
  },
  'settings.save': async (env, b) => {
    if (!SETTING_KEYS.includes(b.key)) return { ok: false, error: 'unknown setting' };
    await env.DB.prepare(`INSERT INTO settings (client, key, data, updated_at) VALUES (?, ?, ?, ?)
      ON CONFLICT (client, key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`)
      .bind(b.client, b.key, JSON.stringify(b.data == null ? null : b.data), now()).run();
    return { ok: true };
  },

  // ---------- writing with Claude (words only: no graphics are made here) ----------
  // A month's content calendar, a week of dates at a time. Posts already on the month (approved,
  // written by hand, or drafted earlier) are passed in so nothing repeats; this only ever adds.
  'ai.draft': async (env, b) => {
    const month = b.monthKey || '';
    const events = month ? await monthEvents(env, b.client, month) : [];
    b.events = events;
    const already = (b.already || []).map(p => '- ' + p.iso + ' [' + p.bucket + (p.format ? ', ' + p.format : '') + '] ' + (p.title || p.hook || '') + ': ' + String(p.post || '').slice(0, 140)).join('\n');
    const evText = events.map(e => '- ' + e.date + (e.end ? ' to ' + e.end : '') + ': ' + e.title + (e.kind && e.kind !== 'event' ? ' (' + e.kind + ')' : '') + (e.details ? '. ' + e.details : '')).join('\n');
    const user =
      'Plan and write posts for ' + b.month + ', one for each of these dates:\n' +
      b.dates.map(d => '- ' + d.iso + ' (' + d.day + ')' + (d.brand ? ' for ' + d.brand : '')).join('\n') + '\n\n' +
      (new Set(b.dates.map(d => d.iso)).size < b.dates.length ? 'A date listed twice gets two separate posts that day, one for each business named, each on its own topic.\n\n' : '') +
      (b.dates.some(d => d.brand) ? ONE_BRAND + '\n\n' : '') +
      (evText ? 'EVENT CALENDAR for this month (the only events you may mention; use their names and dates exactly):\n' + evText + '\n' +
        'Build posts around the meaningful ones (performances, banquets, fairs, celebrations, special activities, community events), ' +
        'for example an announcement a week or two before and a recap after. Do not make posts about routine closures or days off ' +
        'unless they matter to families. Never invent details an event does not list.\n\n' : 'There is no event calendar for this month, so do not mention specific events or dates beyond holidays everyone knows.\n\n') +
      (b.notes ? 'Notes from the team for this month (use these; do not add others; each idea goes in the few posts it fits, not all of them): ' + b.notes + '\n\n' : '') +
      (already ? 'Already on the calendar this month (keep them; do not repeat their topics, hooks or openings):\n' + already + '\n\n' : '') +
      'Across the month, balance the categories, vary the topics and formats (pick the format that suits each idea), include ' +
      'enrollment and practical parent help where it fits the client, and fit the season. No generic filler. Use each date exactly as given.';
    return { ok: true, posts: await claude(env, b, user, 20000), events };
  },
  // A new take on one post, with the reviewer's feedback; everything else on the calendar stays.
  'ai.regen': async (env, b) => {
    const p = b.post, month = String(p.iso || '').slice(0, 7);
    const brandLine = b.brand ? 'This post is for ' + b.brand + '. ' + ONE_BRAND + '\n\n' : '';
    const events = month ? await monthEvents(env, b.client, month) : [];
    b.events = events;
    const others = (b.others || []).map(o => '- ' + o.iso + ' [' + o.bucket + '] ' + (o.title || o.hook || '')).join('\n');
    const user =
      brandLine +
      (b.instruction ? 'Rewrite this post. Instruction from the reviewer: ' + b.instruction : b.toFormat ? 'Adapt this post to a new format, keeping its idea.' : 'Write a fresh concept for this date: a different angle from the one below.') + '\n\n' +
      'Current post:\nDate: ' + p.iso + '\nTitle: ' + (p.title || '') + '\nCategory: ' + (p.bucket || '') + '\nFormat: ' + (p.format || '') +
      '\nDescription: ' + (p.description || '') + '\nHook: ' + (p.hook || '') + '\nCaption:\n' + (p.post || '') + '\n' +
      ((p.slides || []).length ? 'Slides:\n' + p.slides.map((sl, i) => (i + 1) + '. ' + (sl.title || '(no words yet)') + (sl.text ? ': ' + sl.text : '')).join('\n') + '\n' : '') + '\n' +
      ((p.feedback || []).length ? 'Earlier feedback on it:\n' + p.feedback.map(f => '- ' + f.note).join('\n') + '\n\n' : '') +
      (events.length ? 'EVENT CALENDAR for the month (the only events you may mention):\n' + events.map(e => '- ' + e.date + ': ' + e.title + (e.details ? '. ' + e.details : '')).join('\n') + '\n\n' : '') +
      (others ? 'Other posts this month (do not repeat them):\n' + others + '\n\n' : '') +
      (b.toFormat ? 'Change the format to ' + b.toFormat + ' (' + (FORMAT_HINTS[b.toFormat] || b.toFormat) + '). ' +
        (b.toFormat === 'carousel' ? 'Turn the idea into ' + (b.slideCount ? b.slideCount : '3 to 6') + ' slides that build from a hook slide to a closing invitation, and adjust the caption so it introduces the carousel (for example inviting people to swipe). '
          : 'Fold the carousel into one strong idea: one hook for the single graphic, and a caption that carries the key points the slides made. Return no slides. ') +
        'Keep the topic and the message; change only what the new format needs. ' : '') +
      'Keep the date. Keep the category' + (b.toFormat ? '' : ' and format') + ' unless the instruction asks to change ' + (b.toFormat ? 'it' : 'them') + '. Return exactly one post.';
    return { ok: true, posts: await claude(env, b, user, 8000) };
  },
  // ---------- art direction for a graphic (after the post is approved) ----------
  // Claude sees the approved post and thumbnails of the best-matching library photos, and picks
  // the layout, a headline sized for the graphic, the photos and the border. The studio builds
  // the result in the client's own templates; nothing here changes the approved words.
  'ai.design': async (env, b) => {
    const p = b.post || {}, carousel = p.format === 'carousel';
    const cands = (b.candidates || []).slice(0, 16);
    if (env.AI_FAKE === '1' && !env.ANTHROPIC_API_KEY) {
      const ids = cands.map(c => c.id), t = b.templates || ['headline'], off = Math.floor(Math.random() * t.length);
      const pickT = i => t[(i + off) % t.length];
      return { ok: true, fake: true, options: [0, 1, 2].map(i => ({ template: carousel ? 'headline' : pickT(i), headline: (p.hook || p.title || 'Sample headline').split(' ').slice(0, 6).join(' '),
        items: pickT(i) === 'list' ? ['First idea', 'Second idea', 'Third idea'] : [], quote: '', photoIds: ids.slice(i * 4, i * 4 + 4), frame: (b.frames || ['none'])[i % (b.frames || ['none']).length],
        stickers: i === 0 ? (b.stickers || []).slice(0, 3).map(x => x.name) : [], ground: (b.grounds || ['paper'])[(i + off) % (b.grounds || ['paper']).length], reason: 'sample' })).map((o, i) => i === 0 && (b.stickers || []).length ? Object.assign(o, { template: 'illustrated' }) : o),
        slides: carousel ? (p.slides || []).map((sl, i) => Object.assign({ headline: sl.title, photoId: ids[i] || ids[0] || '' }, (b.slideTemplates || []).length ? { template: b.slideTemplates[i % b.slideTemplates.length] } : {})) : [] };
    }
    // a studio can describe its own layouts (STUDIO.aiHints); the rest fall back to the shared list
    const hints = Object.assign({}, TEMPLATE_HINTS, b.templateHints || {});
    const templates = (b.templates || []).filter(t => hints[t]);
    const stickers = (b.stickers || []).filter(x => x && x.name);
    const grounds = (b.grounds || []).filter(Boolean);
    const slideT = (b.slideTemplates || []).filter(t => hints[t]);
    const schema = designSchema(templates, b.frames || [], cands.map(c => c.id), stickers.map(x => x.name), grounds, slideT);
    const content = [];
    cands.forEach(c => {
      if (c.image) content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: c.image } });
      content.push({ type: 'text', text: 'Photo ' + c.id + (c.desc ? ': ' + c.desc : '') + ' (tags: ' + (c.tags || []).join(', ') + ')' });
    });
    content.push({ type: 'text', text:
      'The approved post:\nTitle: ' + (p.title || '') + '\nCategory: ' + (p.bucket || '') + '\nFormat: ' + (p.format || 'static') +
      '\nHook (headline the team wrote): ' + (p.noHead ? '(none: photo only, no words on the graphic)' : (p.hook || '')) +
      '\nDescription: ' + (p.description || '') + '\nCreative direction: ' + (p.notes || '') + '\nImage idea: ' + (p.photoIdea || '') +
      '\nCaption:\n' + String(p.post || '').slice(0, 1500) +
      (carousel ? '\n\nCarousel slides (keep their order and meaning):\n' + (p.slides || []).map((sl, i) => (i + 1) + '. ' + sl.title + (sl.text ? ' / ' + sl.text : '')).join('\n') : '') +
      '\n\nLayouts you can use:\n' + templates.map(t => '- ' + t + ': ' + hints[t]).join('\n') +
      '\nBorders: ' + (b.frames || []).join(', ') + ', or none.' +
      (grounds.length ? '\nPage backgrounds: ' + grounds.join(', ') + ' (' + (b.groundsNote || 'paper is their crumpled paper and the usual choice; sky and deep are their blues and mint and cream their card colours') + '). Vary them across options so the feed is not all paper; keep strong contrast.' : '') +
      (stickers.length ? '\nDoodle stickers for the illustrated and scene layouts: ' + stickers.map(x => x.name + ' (' + (x.themes || []).join(', ') + ')').join('; ') + '.' : '') + '\n\n' +
      (carousel && slideT.length && b.carouselRules ? b.carouselRules
        : carousel
        ? 'Design the carousel: give one option (its layout and border apply to every slide; use headline or photo layout), then for each slide a headline of at most 7 words and the photo that best fits it. Every slide needs a visibly different moment: never two near-identical shots or two crops of the same scene.'
        : b.designRules ? b.designRules
        : 'Give three different options. At least two must use a real photo (headline, photo or collage layout) that shows what the caption and image idea describe; ' +
          'use a note card only when the whole message is one to three words, and a list only for real tips or questions in the caption. ' +
          'If none of the photos truly shows what the post is about (for example cooking, writing cards, a holiday), make one option illustrated or scene, with doodles that fit the topic, and put it first. ' +
          'Headlines: at most 7 words (a note card: at most 3), short enough to read on a phone, true to the hook and caption; you may tighten the hook but never change its meaning or add facts.') +
      ' Pick photos that really show what the post is about, with faces and action where possible; never pick a blurry or dark one. ' +
      (p.noHead ? 'This post has no words on the graphic: use photo or collage layouts with an empty headline. ' : '') +
      'Never use em dashes.' });
    const system = [{ type: 'text', text: 'You are the art director for ' + (b.clientFull || b.client) + '’s social media graphics. ' +
      'You choose layouts, headlines and photos so each graphic supports its approved post at a glance, and looks like the brand’s own posts.' +
      (b.brandNote ? ' ' + b.brandNote : '') }];
    const out = await callClaude(env, { system, content, schema, maxTokens: 4000, effort: 'low' });
    return { ok: true, options: out.options || [], slides: out.slides || [] };
  },

  // ---------- QA for finished graphics, before anyone sees them ----------
  // Claude looks at each rendered graphic and says whether it's ready to post; for one that
  // isn't, a shorter headline or a rebuild. The studio applies the fix and checks again.
  'ai.qa': async (env, b) => {
    const items = (b.items || []).slice(0, 8), p = b.post || {};
    if (env.AI_FAKE === '1' && !env.ANTHROPIC_API_KEY)
      return { ok: true, fake: true, results: items.map((it, i) => ({ index: i, pass: i !== 1, score: i !== 1 ? 8 : 4, problems: i !== 1 ? [] : ['Sample: headline crowds the card'], shorterHeadline: i !== 1 ? '' : String(it.headline || '').split(' ').slice(0, 4).join(' '), rebuild: false })) };
    const content = [];
    items.forEach((it, i) => {
      content.push({ type: 'text', text: 'Graphic ' + i + (it.label ? ' (' + it.label + ')' : '') + (it.headline ? ', headline: "' + it.headline + '"' : ', no headline') });
      content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: it.image } });
    });
    content.push({ type: 'text', text:
      'The post these are for: "' + (p.title || '') + '" (' + (p.bucket || '') + '). Hook: ' + (p.hook || '(none)') + '. Image idea: ' + (p.photoIdea || '') + '.\n\n' +
      'Check each graphic as a designer would before it goes to the client. It passes only if ALL of these hold:\n' +
      '- every piece of text is fully visible: nothing cut off by the edge, the borders or the card\n' +
      '- no text overlaps other text, the logo, the tape on a note card, or a face\n' +
      '- there is no stray, duplicate or placeholder text that does not belong to this post\n' +
      '- the headline reads easily at phone size (strong contrast, not crammed, at most about 7 words)\n' +
      (b.qaRules ? '- ' + String(b.qaRules).slice(0, 1500) + '\n' :
      '- it visibly fits THIS post: the photo shows what the caption and image idea describe (for example kids writing, building, reading or with families). ' +
        'A graphic with no photo passes only if it is a short value phrase, a list of tips, or an illustrated card whose doodles clearly fit the topic; a plain text card for a post about people or an activity fails with rebuild: true\n') +
      '- doodle stickers never cover the words\n' +
      '- the photo is clear, well lit, and not a near-duplicate of another graphic here\n' +
      '- spacing looks balanced and intentional, like a professional brand post\n' +
      (b.carousel ? 'These are the slides of ONE carousel, in order. They must share one design, and each slide must show a visibly different photo: ' +
        'if a slide\u2019s photo looks like the same moment or scene as an earlier slide (even a different crop or a near-identical shot), fail it with rebuild: true.\n' : '') +
      'Score 1 to 10. For one that fails, give either a shorter headline (same meaning, no new facts, no em dashes) when length or ' +
      'crowding is the problem, or rebuild: true when the layout or photo itself is wrong.' });
    const schema = { type: 'object', properties: { results: { type: 'array', items: { type: 'object', properties: {
      index: { type: 'integer' }, pass: { type: 'boolean' }, score: { type: 'integer' }, problems: { type: 'array', items: { type: 'string' } },
      shorterHeadline: { type: 'string', description: 'empty unless a shorter headline would fix it' }, rebuild: { type: 'boolean' } },
      required: ['index', 'pass', 'score', 'problems', 'shorterHeadline', 'rebuild'], additionalProperties: false } } }, required: ['results'], additionalProperties: false };
    const system = [{ type: 'text', text: 'You are a strict design QA reviewer for ' + (b.clientFull || b.client) + '’s social graphics. You only pass graphics a professional designer would post as they are.' }];
    const out = await callClaude(env, { system, content, schema, maxTokens: 3000, effort: 'low' });
    return { ok: true, results: out.results || [] };
  },

  // The words for one carousel slide, written to fit between the slides around it
  'ai.slide': async (env, b) => {
    const p = b.post || {}, slides = p.slides || [], i = Math.max(0, Math.min(slides.length - 1, b.index || 0));
    if (env.AI_FAKE === '1' && !env.ANTHROPIC_API_KEY) return { ok: true, slide: { title: 'Sample slide ' + (i + 1) + (b.instruction ? ': ' + b.instruction : ''), text: 'A supporting line for slide ' + (i + 1) } };
    const { system, content } = await voiceContext(env, b);
    content.push({ type: 'text', text:
      'This carousel post is being built slide by slide. Write slide ' + (i + 1) + ' of ' + slides.length + '.\n\n' +
      (b.brand ? 'It is for ' + b.brand + ' only. ' + ONE_BRAND + '\n\n' : '') +
      'Topic: ' + (p.title || '') + '\nCategory: ' + (p.bucket || '') + '\nHook: ' + (p.hook || '') + '\nDescription: ' + (p.description || '') + '\nCaption:\n' + (p.post || '') + '\n\n' +
      'The slides, in order (slide ' + (i + 1) + ' is the one to write; leave the others as they are):\n' +
      slides.map((sl, k) => (k + 1) + '. ' + (k === i ? '>>> THIS SLIDE' + (sl.title ? ' (now: ' + sl.title + (sl.text ? ': ' + sl.text : '') + ')' : '') : (sl.title || '(empty)') + (sl.text ? ': ' + sl.text : ''))).join('\n') + '\n\n' +
      (b.instruction ? 'What this slide should be about, from the team: ' + b.instruction + '\n\n' : '') +
      'Make it fit its place: the first slide hooks, middle slides each carry one point, the last one closes with an invitation. Do not repeat another slide. ' +
      'Return the words on the slide (title, under 10 words) and one supporting line (text).' });
    const schema = { type: 'object', properties: { title: { type: 'string' }, text: { type: 'string' } }, required: ['title', 'text'], additionalProperties: false };
    const out = await callClaude(env, { system, content, schema, maxTokens: 1500, effort: 'low' });
    return { ok: true, slide: { title: out.title || '', text: out.text || '' } };
  },
  // A new caption from revision notes (the team's own, or the client's change requests). Only the caption changes: the topic, headline,
  // graphic and everything else on the post stay as they are.
  'ai.caption': async (env, b) => {
    const p = b.post || {}, notes = (b.notes || []).map(n => String(n || '').trim()).filter(Boolean);
    if (!notes.length) return { ok: false, error: 'Write what needs to change first' };
    if (env.AI_FAKE === '1' && !env.ANTHROPIC_API_KEY)
      return { ok: true, fake: true, post: 'Sample rewrite (' + notes[notes.length - 1] + '): ' + String(p.post || '').split(/\s+/).slice(0, 30).join(' ') };
    const { system, content } = await voiceContext(env, b);
    const len = captionLength(b.examples);
    content.push({ type: 'text', text:
      (b.brand ? 'This post is for ' + b.brand + '. ' + ONE_BRAND + '\n\n' : '') +
      'Rewrite only the caption of this post, following the revision notes from ' + (b.from === 'client' ? 'the client' : 'the team') + '.\n\n' +
      'Revision notes (oldest first; follow all of them, and if two disagree the newest wins):\n' + notes.map(n => '- ' + n).join('\n') + '\n\n' +
      'The post:\nDate: ' + (p.iso || '') + '\nTopic: ' + (p.title || '') + '\nCategory: ' + (p.bucket || '') + '\nFormat: ' + (p.format || '') +
      '\nHeadline on the graphic: ' + (p.hook || '') + '\nDescription: ' + (p.description || '') +
      ((p.slides || []).length ? '\nSlides:\n' + p.slides.map((sl, i) => (i + 1) + '. ' + (sl.title || '') + (sl.text ? ': ' + sl.text : '')).join('\n') : '') +
      '\n\nCurrent caption (start from this; the team may already have edited it by hand):\n' + (p.post || '') + '\n\n' +
      'Do what the notes ask: that can mean a new angle, new content (for example, about a holiday or a tradition), or a different length. ' +
      'Keep what they don\u2019t ask to change, keep every link exactly as written, and keep the hashtags unless a note says otherwise. ' +
      'You may write about general, well-known things a note asks for, but never invent specific names, dates, numbers, prices or quotes; ' +
      'use [CONFIRM: what is needed] where a detail is missing. ' +
      (len ? 'If no note asks for a length, keep it to about ' + len[0] + ' to ' + len[1] + ' words. ' : '') +
      'Never use em dashes. ' + HUMAN_STYLE + ' Return the caption exactly as it should be posted.' });
    const schema = { type: 'object', properties: { caption: { type: 'string' } }, required: ['caption'], additionalProperties: false };
    const out = await callClaude(env, { system, content, schema, maxTokens: 3000, effort: 'low' });
    return { ok: true, post: out.caption };
  },
  // kept for older studio pages: the same as regenerating with an instruction
  'ai.rewrite': async (env, b) => ACTIONS['ai.regen'](env, b),
  // Read an uploaded school or event calendar (PDF, image or text) into a list of events to check.
  'ai.events': async (env, b) => {
    if (env.AI_FAKE === '1' && !env.ANTHROPIC_API_KEY) return { ok: true, events: fakeEvents() };
    const content = [];
    if (b.mime === 'application/pdf') content.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: b.data }, title: b.name || 'Event calendar' });
    else if (/^image\/(png|jpeg|gif|webp)$/.test(b.mime || '')) content.push({ type: 'image', source: { type: 'base64', media_type: b.mime, data: b.data } });
    else content.push({ type: 'text', text: 'EVENT CALENDAR:\n' + (b.text || '') });
    content.push({ type: 'text', text:
      'List every dated item on this calendar' + (b.year ? ' (the school year starting in ' + b.year + ')' : '') + '. Copy names, dates and details ' +
      'exactly as written; never guess a date or add an event that is not there. Use kind "closure" for no-school days and breaks, ' +
      '"holiday" for holidays, "deadline" for due dates and registrations, and "event" for performances, banquets, fairs, celebrations, ' +
      'activities and community events.' });
    const system = [{ type: 'text', text: 'You copy dated items from a school or organization calendar into a structured list. Accuracy matters more than completeness.' }];
    return { ok: true, events: (await callClaude(env, { system, content, schema: EVENT_SCHEMA, maxTokens: 16000 })).events };
  },

  // ---------- client review links ----------
  'review.create': async (env, b, ctx) => {
    if (!REVIEW_CLIENTS.includes(b.client)) return { ok: false, error: 'Client review isn\u2019t turned on for this client yet' };
    // one link per month: making it again returns the same link, so one already sent keeps working
    const had = await env.DB.prepare('SELECT token FROM reviews WHERE client = ? AND month = ? ORDER BY created_at LIMIT 1').bind(b.client, b.month).first();
    const token = had ? had.token : randomToken();
    if (!had) await env.DB.prepare('INSERT INTO reviews (token, client, month, created_by, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(token, b.client, b.month, ctx.user, now()).run();
    // Sending the month shares every post that's ready: out of draft, not rejected, and not still
    // asking the team to [CONFIRM] a fact. Posts written later wait until the month is sent again.
    const r = await reviewByToken(env, token);
    for (let attempt = 0; attempt < 3; attempt++) {
      const data = await monthData(env, b.client, b.month);
      if (!data) return { ok: true, url: ctx.origin + '/review/?t=' + token, shared: 0, newlyShared: 0, held: [], waiting: 0 };
      const posts = data.posts || [], at = now();
      // (a month sent before posts were shared one by one also keeps whatever its client could already see)
      const legacy = !!had && data.sharing !== 'posts';
      const fresh = posts.filter(p => !p.sharedAt && reviewable(p) && (!needsConfirm(p) || (legacy && forClient(p, data, r))));
      fresh.forEach(p => { p.sharedAt = at; });
      data.sharing = 'posts';
      const held = posts.filter(p => reviewable(p) && needsConfirm(p) && !p.sharedAt).map(p => ({ id: p.id, iso: p.iso, title: p.title || p.hook || '' }));
      const waiting = posts.filter(p => !reviewable(p) && !p.sharedAt).length;
      const rev = data.rev + 1, store = Object.assign({}, data); delete store.rev; delete store.month; delete store.updatedAt;
      const res = await env.DB.prepare('UPDATE months SET data = ?, rev = ?, updated_at = ? WHERE client = ? AND month = ? AND rev = ?')
        .bind(JSON.stringify(store), rev, at, b.client, b.month, data.rev).run();
      if (!res.meta.changes) continue;
      return { ok: true, url: ctx.origin + '/review/?t=' + token, rev, shared: posts.filter(p => forClient(p, data, r)).length, newlyShared: fresh.length, held, waiting };
    }
    return { ok: false, error: 'Someone else was saving this month. Please try again' };
  },

  // ---------- live updates and notifications ----------
  // The open calendar asks every few seconds: the month's revision (did anyone, often a client,
  // save it?), the newest response from this client and the newest note for this team member.
  // Three one-row reads; the full lists are only fetched when one of those changes.
  // A client's activity shows only in that client's calendar (its bell); notes that @mention
  // someone are theirs alone and show on the all-clients page, under For you.
  live: async (env, b, ctx) => {
    await ensureTeam(env);
    const [m, r, n] = await env.DB.batch([
      env.DB.prepare('SELECT rev FROM months WHERE client = ? AND month = ?').bind(b.client || '', b.month || ''),
      env.DB.prepare('SELECT MAX(r.id) AS latest FROM responses r JOIN reviews v ON v.token = r.token WHERE v.client = ?').bind(b.client || ''),
      env.DB.prepare('SELECT MAX(id) AS latest FROM mentions WHERE to_user = ?').bind(String(ctx.user).toLowerCase())]);
    return { ok: true, rev: m.results[0] ? m.results[0].rev : 0, latest: latestKey(r, n) };
  },
  // one client's activity, for its calendar's bell
  'notices.list': async (env, b, ctx) => {
    if (!(b.client in CLIENT_SLUGS)) return { ok: false, error: 'bad request' };
    return { ok: true, ...(await notices(env, ctx.user, b.client)) };
  },
  // this team member's own notifications, across every client, for the all-clients page
  'notices.mine': async (env, b, ctx) => ({ ok: true, ...(await myNotices(env, ctx.user)) }),
  'notices.read': async (env, b, ctx) => {
    const all = (Array.isArray(b.ids) ? b.ids : []).slice(0, 100);
    const ids = all.map(Number).filter(n => Number.isInteger(n) && n > 0);
    // a mention's id is "m" and its number
    const mids = all.map(x => /^m(\d+)$/.exec(String(x))).filter(Boolean).map(x => Number(x[1]));
    const at = now();
    await ensureTeam(env);
    const q = ids.map(id => env.DB.prepare('INSERT OR IGNORE INTO notice_reads (user, response_id) VALUES (?, ?)').bind(ctx.user, id))
      .concat(mids.map(id => env.DB.prepare('UPDATE mentions SET read_at = ? WHERE id = ? AND to_user = ? AND read_at IS NULL').bind(at, id, ctx.user)));
    if (q.length) await env.DB.batch(q);
    return { ok: true };
  },

  // ---------- the team and @mentions ----------
  // Everyone who has signed in, plus anyone added by hand, with the name shown after the @
  'team.list': async (env, b, ctx) => ({ ok: true, me: ctx.user, members: await teamMembers(env) }),
  // the name the team login gives a person, kept unless someone has already set one for them
  'team.hello': async (env, b, ctx) => {
    const name = cleanName(b.name);
    if (!name || !ctx.user.includes('@')) return { ok: true };
    await ensureTeam(env);
    const me = ctx.user.toLowerCase();
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO team (email, name, seen_at) VALUES (?, ?, ?)
        ON CONFLICT (email) DO UPDATE SET name = COALESCE(team.name, excluded.name)`).bind(me, name, now()),
      // mentions written to this name before they had signed in since @mentions came in are theirs now
      env.DB.prepare('UPDATE mentions SET to_user = ? WHERE to_user = ?').bind(me, 'name:' + name.toLowerCase())]);
    return { ok: true };
  },
  // names changed, people added before they've signed in, or taken off the list
  'team.save': async (env, b) => {
    await ensureTeam(env);
    const q = [];
    for (const m of (Array.isArray(b.members) ? b.members : []).slice(0, 100)) {
      const email = String(m.email || '').trim().toLowerCase();
      if (!EMAIL_RE.test(email)) return { ok: false, error: 'That doesn\u2019t look like an email address: ' + email };
      q.push(env.DB.prepare(`INSERT INTO team (email, name, seen_at) VALUES (?, ?, NULL)
        ON CONFLICT (email) DO UPDATE SET name = excluded.name`).bind(email, cleanName(m.name) || null));
    }
    for (const e of (Array.isArray(b.remove) ? b.remove : []).slice(0, 100)) q.push(env.DB.prepare('DELETE FROM team WHERE email = ?').bind(String(e).toLowerCase()));
    if (q.length) await env.DB.batch(q);
    return { ok: true, members: await teamMembers(env) };
  },
  // A note that @mentions people: each one gets it in their own notifications. (An email goes too only
  // if Resend is ever set up: RESEND_API_KEY and ALERT_EMAIL_FROM. It isn't, by choice, for now.)
  'mention.send': async (env, b, ctx) => {
    if (!(b.client in CLIENT_SLUGS) || !/^\d{4}-\d{2}$/.test(b.month || '') || !/^[\w-]{1,40}$/.test(b.postId || '')) return { ok: false, error: 'bad request' };
    const note = String(b.note || '').trim().slice(0, 2000);
    if (!note) return { ok: false, error: 'note' };
    const members = await teamMembers(env), me = String(ctx.user).toLowerCase();
    const to = [...new Set((Array.isArray(b.to) ? b.to : []).map(e => String(e).toLowerCase()))]
      .filter(e => e !== me && members.some(m => m.email === e)).slice(0, 20);
    // someone known only by the name on their notes (not signed in since @mentions came in): it waits
    // under that name and becomes theirs when they next open the calendar
    for (const n of (Array.isArray(b.toNames) ? b.toNames : []).slice(0, 10)) {
      const name = cleanName(n);
      if (name && !members.some(m => m.name.toLowerCase() === name.toLowerCase())) to.push('name:' + name.toLowerCase());
    }
    if (!to.length) return { ok: true, sent: 0, emailed: 0 };
    const byName = cleanName(b.byName) || (members.find(m => m.email === me) || {}).name || prettyName(me);
    const topic = String(b.topic || '').slice(0, 200), iso = /^\d{4}-\d{2}-\d{2}$/.test(b.iso || '') ? b.iso : null, at = now();
    await env.DB.batch(to.map(e => env.DB.prepare(`INSERT INTO mentions (to_user, by_user, by_name, client, month, post_id, topic, iso, note, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(e, me, byName, b.client, b.month, b.postId, topic, iso, note, at)));
    const emailed = await mailMention(env, to.filter(e => e.includes('@')), { byName, client: b.client, month: b.month, postId: b.postId, topic, iso, note });
    return { ok: true, sent: to.length, emailed };
  },

  // ---------- Fix it: a fix or request becomes a ClickUp task (app/lib/fixit.js) ----------
  'fixit.send': async (env, b, ctx) => {
    const note = String(b.note || '').replace(/\r/g, '').trim().slice(0, 5000);
    if (!note) return { ok: false, error: 'Say what needs fixing or adding first' };
    if (!/^[\w-]{8,60}$/.test(b.id || '') || (b.client && !(b.client in CLIENT_SLUGS))) return { ok: false, error: 'bad request' };
    const context = Object.assign(fixContext(b.context), { files: Math.max(0, Math.min(FIX_FILES_MAX, Number(b.files) | 0)) });
    return { ok: true, ...(await sendFix(env, { id: b.id, client: b.client || '', note, name: cleanName(b.name), user: ctx.user, context }, { slugs: CLIENT_SLUGS, origin: ctx.origin })) };
  },
  // One screenshot for a request, sent before the request itself; it's attached to the ClickUp task
  'fixit.file': async (env, b) => {
    const ext = UPLOAD_TYPES[b.mime], n = Number(b.n);
    if (!/^[\w-]{8,60}$/.test(b.id || '') || !Number.isInteger(n) || n < 0 || n >= FIX_FILES_MAX) return { ok: false, error: 'bad request' };
    if (!ext || typeof b.data !== 'string') return { ok: false, error: 'Screenshots can be PNG, JPEG or WebP images' };
    const bytes = b64ToBytes(b.data);
    if (bytes.length > UPLOAD_MAX) return { ok: false, error: 'That screenshot is larger than 15 MB' };
    if (!looksLike(bytes, ext)) return { ok: false, error: 'That file isn\u2019t the image it says it is' };
    await saveFixFile(env, b.id, n, ext, b.mime, String(b.name || ''), bytes);
    return { ok: true };
  },
  'fixit.account': async env => ({ ok: true, ...(await fixitAccount(env)) }),
  'fixit.lists': async (env, b) => ({ ok: true, lists: await spaceLists(env, b.space) }),
  'fixit.save': async (env, b) => ({ ok: true, settings: await saveFixitSettings(env, b, Object.values(CLIENT_SLUGS)) }),
  'fixit.retry': async (env, b, ctx) => ({ ok: true, ...(await retryFixes(env, { slugs: CLIENT_SLUGS, origin: ctx.origin })) }),
};

// What one client did on their review links, newest first, for the bell in that client's calendar.
// Each response row is one notification; the rows written together by "Approve the whole month"
// become one. A notification is unread until this team member opens or marks it (anything older
// than 30 days counts as read, so a first visit isn't a wall of old activity). The notes that
// @mention this team member aren't listed here (they're on the all-clients page); only how many
// are unread, and the newest few, so the calendar can say one arrived.
const MONTH_NOTE = 'Approved with the whole month';
async function notices(env, user, client) {
  const rows = (await env.DB.prepare(`SELECT r.id, r.post_id, r.decision, r.note, r.name, r.created_at, v.client, v.month
    FROM responses r JOIN reviews v ON v.token = r.token WHERE v.client = ? ORDER BY r.id DESC LIMIT 200`).bind(client).all()).results;
  const items = [], months = new Map();
  for (const x of rows) {
    const whole = x.note === MONTH_NOTE;
    const prev = whole && items.find(i => i.kind === 'month' && i.client === x.client && i.month === x.month && i.at === x.created_at);
    if (prev) { prev.count++; continue; }
    if (items.length >= 50) break;
    const kind = whole ? 'month' : x.decision === 'edited' || /^Edited the (text|graphic)$/.test(x.note || '') ? 'edited' : x.decision;
    items.push({ id: x.id, kind, client: x.client, clientFull: CLIENT_NAMES[x.client] || x.client, slug: CLIENT_SLUGS[x.client] || null,
      month: x.month, postId: whole ? null : x.post_id, name: x.name || '', note: whole ? '' : (x.note || ''), at: x.created_at, count: 1 });
    if (!whole) months.set(x.client + '|' + x.month, [x.client, x.month]);
  }
  // each post's topic and date, read from inside the month's JSON without loading it all
  const pairs = [...months.values()];
  const found = pairs.length ? await env.DB.batch(pairs.map(([c, m]) => env.DB.prepare(
    `SELECT json_extract(p.value, '$.id') AS id, json_extract(p.value, '$.title') AS title, json_extract(p.value, '$.hook') AS hook, json_extract(p.value, '$.iso') AS iso
     FROM months, json_each(months.data, '$.posts') AS p WHERE months.client = ? AND months.month = ?`).bind(c, m))) : [];
  const posts = new Map();
  found.forEach((res, i) => res.results.forEach(p => posts.set(pairs[i].join('|') + '|' + p.id, p)));
  const read = new Set(items.length ? (await env.DB.prepare(`SELECT response_id FROM notice_reads WHERE user = ? AND response_id >= ?`)
    .bind(user, items[items.length - 1].id).all()).results.map(r => r.response_id) : []);
  const old = new Date(Date.now() - 30 * 864e5).toISOString();
  items.forEach(i => {
    const p = i.postId && posts.get(i.client + '|' + i.month + '|' + i.postId);
    i.topic = p ? (p.title || p.hook || '') : '';
    i.iso = p ? p.iso : null;
    i.gone = !!i.postId && !p;
    i.read = read.has(i.id) || i.at < old;
  });
  const mine = await myNotices(env, user);
  const latest = (rows.length ? rows[0].id : 0) + '-' + mine.newest;
  return { items, latest, unread: items.filter(i => !i.read).length,
    mine: { unread: mine.unread, fresh: mine.items.filter(i => !i.read).slice(0, 5) } };
}
// The notes that @mentioned this team member, from every client, newest first
async function myNotices(env, user) {
  await ensureTeam(env);
  const mine = (await env.DB.prepare('SELECT * FROM mentions WHERE to_user = ? ORDER BY id DESC LIMIT 100').bind(String(user).toLowerCase()).all()).results;
  const items = mine.map(x => ({ id: 'm' + x.id, kind: 'mention', client: x.client, clientFull: CLIENT_NAMES[x.client] || x.client, slug: CLIENT_SLUGS[x.client] || null,
    month: x.month, postId: x.post_id, name: x.by_name || prettyName(x.by_user || ''), note: x.note || '', at: x.created_at,
    topic: x.topic || '', iso: x.iso, read: !!x.read_at }));
  return { items, newest: mine.length ? mine[0].id : 0, unread: items.filter(i => !i.read).length };
}
const latestKey = (r, n) => ((r.results[0] && r.results[0].latest) || 0) + '-' + ((n.results[0] && n.results[0].latest) || 0);

// ---------- the team list ----------
// Made on first use. `team` is everyone who can be @mentioned (they joined by signing in, or were
// added by hand); `mentions` is one row per person named in a note, read or not.
const SEEN = new Set();
let TEAM_READY = false;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const cleanName = v => String(v || '').replace(/[\u0000-\u001f<>@]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
// "jane.doe@x.com" reads as "Jane Doe" until a name is set
const prettyName = email => String(email).split('@')[0].split(/[._-]+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join(' ') || email;
async function ensureTeam(env) {
  if (TEAM_READY) return;
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS team (email TEXT PRIMARY KEY, name TEXT, seen_at TEXT)'),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS mentions (id INTEGER PRIMARY KEY AUTOINCREMENT, to_user TEXT NOT NULL, by_user TEXT, by_name TEXT,
      client TEXT NOT NULL, month TEXT NOT NULL, post_id TEXT, topic TEXT, iso TEXT, note TEXT, created_at TEXT NOT NULL, read_at TEXT)`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS mentions_to ON mentions (to_user, id)')]);
  TEAM_READY = true;
}
async function seen(env, user) {
  try { await ensureTeam(env);
    await env.DB.prepare(`INSERT INTO team (email, name, seen_at) VALUES (?, NULL, ?) ON CONFLICT (email) DO UPDATE SET seen_at = excluded.seen_at`).bind(user.toLowerCase(), now()).run();
  } catch {}
}
async function teamMembers(env) {
  await ensureTeam(env);
  return (await env.DB.prepare('SELECT email, name, seen_at FROM team').all()).results
    .map(r => ({ email: r.email, name: r.name || prettyName(r.email), signedIn: !!r.seen_at }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
// The mention email, one per person, through Resend (the same RESEND_API_KEY and ALERT_EMAIL_FROM
// as the client alerts). Returns how many went out; without those settings it's 0 and the bell
// still has it.
async function mailMention(env, to, m) {
  if (!env.RESEND_API_KEY || !env.ALERT_EMAIL_FROM) return 0;
  const site = env.APP_URL || 'https://greenlit.brilliantimpact.com';
  const link = site + '/calendar/?client=' + (CLIENT_SLUGS[m.client] || '') + '&month=' + m.month + '#post=' + m.postId;
  const [y, mo, d] = (m.iso || '').split('-').map(Number);
  const day = m.iso ? new Date(Date.UTC(y, mo - 1, d)).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }) : '';
  const about = [day, m.topic].filter(Boolean).join(': ') || 'a post';
  const esc = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const subject = m.byName + ' mentioned you on ' + (CLIENT_NAMES[m.client] || m.client) + (m.topic ? ': ' + m.topic : '');
  const text = m.byName + ' mentioned you in a note on ' + about + ' (' + (CLIENT_NAMES[m.client] || m.client) + ').\n\n' + m.note + '\n\nOpen the post: ' + link;
  const html = '<div style="font-family:-apple-system,Segoe UI,sans-serif;font-size:15px;line-height:1.5;color:#1e2622;max-width:560px">'
    + '<p><b>' + esc(m.byName) + '</b> mentioned you in a note on <b>' + esc(about) + '</b> (' + esc(CLIENT_NAMES[m.client] || m.client) + ').</p>'
    + '<blockquote style="margin:16px 0;padding:12px 16px;background:#f3f5f2;border-left:4px solid #19441f;border-radius:6px;white-space:pre-line">' + esc(m.note) + '</blockquote>'
    + '<p><a href="' + esc(link) + '" style="display:inline-block;background:#19441f;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600">Open the post</a></p></div>';
  let n = 0;
  await Promise.all(to.map(async e => { try {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.ALERT_EMAIL_FROM, to: [e], subject, text, html }) });
    if (r.ok) n++;
  } catch {} }));
  return n;
}

// ---------- email alerts ----------
// When a client answers on their review link, the team gets an email. Sent through Resend when
// the RESEND_API_KEY, ALERT_EMAIL_TO (comma separated) and ALERT_EMAIL_FROM secrets are set;
// without them nothing is sent and nothing breaks.
async function alertTeam(env, r, subject, lines) {
  if (!env.RESEND_API_KEY || !env.ALERT_EMAIL_TO || !env.ALERT_EMAIL_FROM) return;
  const [y, m] = r.month.split('-').map(Number);
  const label = new Date(y, m - 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const who = (CLIENT_NAMES[r.client] || r.client) + ', ' + label;
  const site = env.APP_URL || 'https://greenlit.brilliantimpact.com';
  const text = lines.filter(Boolean).join('\n') + '\n\nOpen the calendar: ' + site + '/calendar/?client=' + (CLIENT_SLUGS[r.client] || '') + '&month=' + r.month;
  try {
    await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.ALERT_EMAIL_FROM, to: String(env.ALERT_EMAIL_TO).split(',').map(x => x.trim()).filter(Boolean), subject: subject + ' (' + who + ')', text }) });
  } catch {}
}

// ---------- helpers ----------
const clone = o => JSON.parse(JSON.stringify(o));
// When a client last answered or edited a post, and how to keep what they did
function mergeClient(was, p) {
  // Lays what the client did since this copy was made onto it, and nothing else: a decision
  // brings its status, a text edit its words, a graphic edit its graphic. The team's other edits stay.
  const since = clientAt(p);
  if (!(clientAt(was) > since)) return p;
  p.client = was.client; p.clientComments = was.clientComments;
  if (was.client && was.client.at > since && was.client.decision !== 'edited') { p.status = was.status; p.approved = was.approved; }
  if ((was.previous || []).some(v => v.by && v.by !== 'team' && v.at > since)) ['title', 'hook', 'post', 'slides', 'previous'].forEach(f => { if (f in was) p[f] = was[f]; });
  if (was.graphic && was.graphic.by === 'client' && (was.graphic.savedAt || '') > since) ['graphic', 'design', 'graphicOriginal', 'hook'].forEach(f => { if (f in was) p[f] = was[f]; });
  return p;
}
function clientAt(p) {
  const times = [p && p.client && p.client.at].concat((p && p.clientComments || []).map(c => c.at), (p && p.previous || []).filter(v => v.by && v.by !== 'team').map(v => v.at));
  return times.filter(Boolean).sort().pop() || '';
}
// The posts a client sees on their review link: not drafts, and not posts the team turned down
// What a client's review link shows. A post reaches the client only once the team has shared it
// ("Send for client review" marks each ready post with sharedAt), so a draft written or rewritten
// after the link went out stays with the team until they share again. Months sent before posts
// were shared one by one show the posts that were on the calendar when their link was made.
const reviewable = p => p.status !== 'draft' && !(p.status === 'rejected' && !(p.client && p.client.decision === 'declined'));
const forClient = (p, data, r) => {
  if (!p || !reviewable(p)) return false;
  if (data && data.sharing === 'posts') return !!p.sharedAt;
  return !(p.createdAt && r && r.created_at && p.createdAt > r.created_at);
};
// a post that still asks the team to confirm a fact isn't ready for a client
const needsConfirm = p => /\[CONFIRM/i.test([p.title, p.hook, p.post, p.description].concat((p.slides || []).flatMap(sl => [sl.title, sl.text])).join(' '));
async function monthData(env, client, month) {
  const r = await env.DB.prepare('SELECT data, rev, updated_at FROM months WHERE client = ? AND month = ?').bind(client, month).first();
  if (!r) return null;
  return Object.assign(JSON.parse(r.data), { month, rev: r.rev, updatedAt: r.updated_at });
}
function guideRow(env, client) {
  return client ? env.DB.prepare('SELECT * FROM guides WHERE client = ?').bind(client).first() : null;
}
// Stored files open as images, PDFs or plain text only. Anything else (including an older file
// saved with another type) downloads instead of opening, and no stored file can ever run script.
const INLINE_TYPES = /^(image\/(png|jpeg|webp|gif)|application\/pdf|text\/plain)(;|$)/i;
async function fileGet(env, key) {
  let name; try { name = decodeURIComponent(key); } catch { return new Response('Not found', { status: 404 }); }
  const obj = await env.FILES.get(name);
  if (!obj) return new Response('Not found', { status: 404 });
  const type = obj.httpMetadata?.contentType || 'application/octet-stream', inline = INLINE_TYPES.test(type);
  const headers = { 'content-type': inline ? type : 'application/octet-stream', 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff' };
  // (a PDF is left out: browsers won't show one in a sandboxed page, and a PDF can't run page script)
  if (!/^application\/pdf/i.test(type)) headers['content-security-policy'] = "sandbox; default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'";
  if (!inline) headers['content-disposition'] = 'attachment';
  return new Response(obj.body, { headers });
}
// Every file a post points at: its graphic, its slides, the client's original, and earlier graphics.
function graphicsOf(p) {
  const out = [], add = g => { if (g && g.id) out.push(g.id); };
  add(p.graphic); add(p.graphicOriginal);
  (p.slideGraphics || []).forEach(g => add(g && g.graphic));
  (p.graphicHistory || []).forEach(h => { add(h.graphic); (h.slideGraphics || []).forEach(g => add(g && g.graphic)); });
  return out;
}
const UPLOAD_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
const UPLOAD_MAX = 15 * 1024 * 1024;
// The file's first bytes match the type it claims to be
function looksLike(b, ext) {
  if (ext === 'png') return b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  if (ext === 'jpg') return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (ext === 'webp') return b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50;
  return false;
}
function b64ToBytes(b64) {
  const bin = atob(b64), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function bytesToB64(buf) {
  const bytes = new Uint8Array(buf); let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function randomToken() {
  const b = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// ---------- Claude ----------
// Post formats the app knows. Each client's account settings say which of these it uses.
const FORMAT_HINTS = {
  static: 'a single image',
  carousel: 'several coordinated slides in one post; outline each slide',
  reel: 'a short vertical video',
  story: 'a vertical story frame',
};

// The schema follows the client: its own categories and formats are the only values allowed.
function postSchema(b) {
  const cats = (b.buckets || []).filter(Boolean), formats = (b.formats || ['static']).filter(Boolean);
  const platforms = (b.platforms || []).filter(Boolean);
  // a client with two businesses can have a post for each on the same date, so each post says whose it is
  const biz = [...new Set((b.dates || []).map(d => d.brand).filter(Boolean))];
  const schema = {
    type: 'object',
    properties: {
      posts: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            iso: { type: 'string', description: 'The post date, YYYY-MM-DD, exactly as given' },
            title: { type: 'string', description: 'The post topic, 3 to 8 words, for the team calendar' },
            description: { type: 'string', description: 'One or two sentences on what the post is about and why it matters to the audience' },
            bucket: cats.length ? { type: 'string', enum: cats } : { type: 'string' },
            format: { type: 'string', enum: formats },
            platforms: platforms.length ? { type: 'array', items: { type: 'string', enum: platforms } } : { type: 'array', items: { type: 'string' } },
            event: { type: 'string', description: 'The event or holiday this post connects to, exactly as named in the event calendar, or an empty string' },
            hook: { type: 'string', description: 'The headline printed on the graphic, 3 to 10 words, no hashtags or emojis' },
            post: { type: 'string', description: 'The full caption' },
            slides: {
              type: 'array', description: 'Carousel only: the slides in order (empty for any other format)',
              items: { type: 'object', properties: { title: { type: 'string' }, text: { type: 'string' } }, required: ['title', 'text'], additionalProperties: false },
            },
            notes: { type: 'string', description: 'Creative direction for the graphic: what it should show and feel like' },
            photoIdea: { type: 'string', description: 'One short line describing an ordinary photo from their own library that suits it' },
          },
          required: ['iso', 'title', 'description', 'bucket', 'format', 'platforms', 'event', 'hook', 'post', 'slides', 'notes', 'photoIdea'],
          additionalProperties: false,
        },
      },
    },
    required: ['posts'],
    additionalProperties: false,
  };
  if (biz.length) {
    const item = schema.properties.posts.items;
    item.properties.business = { type: 'string', enum: biz, description: 'The business this post is for, exactly as given with its date' };
    item.required.push('business');
  }
  return schema;
}

// The layouts a studio can build, described for the art director
const TEMPLATE_HINTS = {
  note: 'a short phrase in handwriting on a taped paper note card, no photo; for one value word or a punchy idea',
  headline: 'headline at the top with a framed real photo below it; the dependable default',
  photo: 'one full photo filling the frame with the headline over it; for a strong photo and a very short headline',
  caption: 'one full photo with a short caption (2 to 5 words) in white capitals low on the left, like their STUDENT LED posts; for a striking photo and a label-like phrase',
  duo: 'two framed photos stacked on a slant with an optional headline above and up to 2 doodles; their most used layout, for showing two moments of the same story (pick two clearly different photos)',
  list: 'a headline and exactly three short cards (at most 8 words each); for tips, questions or steps',
  quote: 'a parent quote pinned on a cork board; only when the caption contains a real quote, copied exactly',
  collage: 'four photos in a grid with an optional short headline; for community, events and many moments',
  logo: 'one full photo with no words; for photo-only posts',
  scene: 'their torn sky page (sky, a cloud and green hills) with the headline in the sky and up to 3 crayon doodles standing on the hills (kids, turkey, pumpkin...); a cheerful, seasonal alternative to illustrated when no photo fits, best with a white footer',
  illustrated: 'a note card with the headline and 2 to 4 themed crayon doodle stickers around it (turkey, pumpkin, leaves, kids, books, flag...); for holidays and seasonal posts, and whenever no photo really shows the post',
};
function designSchema(templates, frames, ids, stickers, grounds, slideTemplates) {
  const st = slideTemplates && slideTemplates.length ? slideTemplates : null;
  const opt = { type: 'object', properties: {
    template: { type: 'string', enum: templates.length ? templates : ['headline'] },
    headline: { type: 'string' },
    items: { type: 'array', items: { type: 'string' }, description: 'the items a layout asks for in its description (the list layout: exactly three); otherwise empty' },
    quote: { type: 'string', description: 'quote layout only: the parent quote copied from the caption; otherwise empty' },
    photoIds: { type: 'array', items: ids.length ? { type: 'string', enum: ids } : { type: 'string' }, description: 'as many photos as the layout asks for (one usually, four for a collage); empty for note, list and quote' },
    frame: { type: 'string', enum: frames.concat(['none']) },
    ground: { type: 'string', enum: grounds.length ? grounds : ['paper'], description: 'page background behind cards and framed photos (ignored on full-photo layouts)' },
    stickers: { type: 'array', items: stickers.length ? { type: 'string', enum: stickers } : { type: 'string' }, description: 'illustrated layout only: 2 to 4 doodles, most fitting first; otherwise empty' },
    reason: { type: 'string', description: 'one short line on why this fits the post' },
  }, required: ['template', 'headline', 'items', 'quote', 'photoIds', 'frame', 'stickers', 'ground', 'reason'], additionalProperties: false };
  return { type: 'object', properties: {
    options: { type: 'array', items: opt },
    slides: { type: 'array', description: 'carousel only, one per slide in order; otherwise empty', items: { type: 'object', properties: {
      headline: { type: 'string' }, photoId: ids.length ? { type: 'string', enum: ids } : { type: 'string' },
      ...(st ? { template: { type: 'string', enum: st, description: 'the layout for this slide' } } : {}) }, required: ['headline', 'photoId'].concat(st ? ['template'] : []), additionalProperties: false } },
  }, required: ['options', 'slides'], additionalProperties: false };
}

const EVENT_SCHEMA = {
  type: 'object',
  properties: {
    events: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          date: { type: 'string', description: 'YYYY-MM-DD' },
          end: { type: 'string', description: 'Last day YYYY-MM-DD for a multi-day event, otherwise an empty string' },
          title: { type: 'string' },
          details: { type: 'string', description: 'Times, places and notes exactly as written, or an empty string' },
          kind: { type: 'string', enum: ['event', 'holiday', 'closure', 'deadline', 'other'] },
        },
        required: ['date', 'end', 'title', 'details', 'kind'],
        additionalProperties: false,
      },
    },
  },
  required: ['events'],
  additionalProperties: false,
};

// AI_FAKE=1 (local testing only, in .dev.vars): sample posts instead of calling Claude
function fakePosts(b) {
  const pick = (list, i) => (list && list.length ? list[i % list.length] : '');
  if (b.post) {
    const format = b.toFormat || b.post.format, n = b.slideCount || 3;
    const slides = format !== 'carousel' ? [] : (!b.toFormat && (b.post.slides || []).length) ? b.post.slides
      : Array.from({ length: n }, (x, i) => ({ title: 'Rewritten slide ' + (i + 1), text: 'Supporting line ' + (i + 1) }));
    return [Object.assign({}, b.post, { format, slides, title: (b.post.title || 'Post') + ' (regenerated)', post: '(regenerated: ' + (b.instruction || (b.toFormat ? 'as ' + b.toFormat : 'fresh take')) + ') ' + b.post.post,
      notes: b.post.notes || '', photoIdea: b.post.photoIdea || '', event: b.post.event || '', platforms: b.post.platforms || [] })];
  }
  return b.dates.map((d, i) => {
    const n = (b.already || []).length + i, format = pick(b.formats || ['static'], n);
    const ev = (b.events || []).find(e => e.date.slice(0, 7) === d.iso.slice(0, 7));
    return { iso: d.iso, business: d.brand, title: 'Sample topic for ' + d.iso.slice(5), description: 'What this sample post is about.',
      bucket: pick(b.buckets || ['Post'], n), format, platforms: (b.platforms || []).slice(), event: i === 0 && ev ? ev.title : '',
      hook: 'Sample hook for ' + d.iso.slice(5), post: 'Sample post for ' + d.iso + (b.notes ? '. ' + b.notes : '') + '.\n\nCall to action.',
      slides: format === 'carousel' ? [{ title: 'Slide one', text: 'Opening idea' }, { title: 'Slide two', text: 'The detail' }, { title: 'Slide three', text: 'The invitation' }] : [],
      notes: 'Bright, real classroom moment.', photoIdea: 'a child reading a book at a table' };
  });
}
function fakeEvents() {
  return [{ date: '2026-11-20', end: '', title: 'Sample event from the uploaded calendar', details: '', kind: 'event' }];
}

// How every caption should read: like a person on the client's team wrote it, not a model
const HUMAN_STYLE = 'Write like a person, not an AI: use contractions the way people talk (you\u2019re, we\u2019re, don\u2019t, isn\u2019t, ' +
  'won\u2019t, it\u2019s, that\u2019s, we\u2019ve), vary sentence length, and skip stock phrases (in today\u2019s world, look no further, ' +
  'we\u2019re thrilled, more than just, elevate, seamless, testament to), groups of three, rhetorical questions in a row and ' +
  'filler adjectives. Plain, specific, warm.';
// Hashtags close every caption unless the client said not to use them
const HASHTAG_RULE = '3 to 5 hashtags on their own last line: use the client\u2019s own set from the messaging guide, account ' +
  'strategy or past posts when there is one (always their business tag, rotating the rest from post to post), add a seasonal ' +
  'tag (for example #HappyHolidays) where the date fits, and leave hashtags out only if the guide or strategy says not to use them';

// The client's voice: past posts and the messaging guide, the same for every request in a month
async function voiceContext(env, b) {
  // the calendar sends every post the client wrote: the newest 36 show the voice, all of them set the length
  const examples = (b.examples || []).slice(-36).map(p => '[' + p.bucket + '] ' + (p.hook ? 'Hook: ' + p.hook + '\n' : '') + p.post).join('\n\n---\n\n');
  const len = captionLength(b.examples);
  const system = [{ type: 'text', text:
    'You plan and write social media content for ' + (b.clientFull || b.client) + '. A person on the agency team reviews every ' +
    'post before any graphic is made, so write strong first drafts they only need to tweak.\n\n' +
    'Voice: follow the messaging guide when there is one; it is authoritative. The past posts show the voice, rhythm, length, ' +
    'audience and recurring programs in practice. Match how they sound.\n\n' +
    'Facts: never invent events, dates, names, statistics, prices or quotes. You may mention programs and traditions that appear ' +
    'in the guide or the past posts, and events that appear in the event calendar you are given. When a post needs a detail you ' +
    'do not have, write [CONFIRM: what is needed] in its place.\n\n' +
    'Style: never use em dashes. Use commas, periods, colons or parentheses instead. ' + HUMAN_STYLE + '\n\n' +
    'Ideas: an idea, theme or claim from the account strategy or the team\u2019s notes belongs in the few posts it suits ' +
    '(two or three a month unless the team says how many), not in every post. Never build back-to-back posts on the same claim; ' +
    'rotate through the client\u2019s other strengths and programs.\n\n' +
    'Each post has: a title (the topic, for the team calendar); a description (what it is about); a category, one of: ' +
    ((b.buckets || []).join(', ') || 'none set') + '; a format, one of: ' +
    (b.formats || ['static']).map(f => f + ' (' + (FORMAT_HINTS[f] || f) + ')').join(', ') + '; the platforms it goes to' +
    ((b.platforms || []).length ? ' (' + b.platforms.join(', ') + ', usually all of them)' : '') + '; the event it connects to, if any; ' +
    'a hook, the headline printed on the graphic, 3 to 10 words; the caption, written like the past posts, ' +
    (len ? 'about ' + len[0] + ' to ' + len[1] + ' words (the length of their own past posts; keep to it even where the messaging guide allows longer), '
      : 'usually 60 to 150 words, ') + 'short paragraphs, ending with a clear call to action, then ' + HASHTAG_RULE + '; for a carousel, ' +
    '3 to 6 slides, each with a short title (the words on that slide, under 10 words) and a line of supporting text, building ' +
    'from a hook slide to a closing invitation; creative notes for the graphic; and a photo idea, one short line describing an ' +
    'ordinary photo from their own library (for example: a child working on math at a desk; families at a project table).' +
    (b.strategy ? '\n\nACCOUNT STRATEGY (from the team):\n' + b.strategy : '') }];
  if (examples) system.push({ type: 'text', text: 'PAST POSTS:\n\n' + examples });
  const content = [];
  const g = await guideRow(env, b.client);
  if (g) {
    const obj = await env.FILES.get(g.r2_key);
    if (obj) {
      if (g.mime === 'application/pdf') content.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: bytesToB64(await obj.arrayBuffer()) }, title: 'Messaging guide' });
      else system.push({ type: 'text', text: 'MESSAGING GUIDE:\n' + await obj.text() });
    }
  }
  // everything before the varying request is the same for a whole month's drafting: cache it
  (content.length ? content : system)[(content.length ? content : system).length - 1].cache_control = { type: 'ephemeral' };
  return { system, content };
}

// How long the client's own captions run: the middle of their past posts, to the nearest 10 words.
// The calendar sends only posts the client wrote, never AI drafts, so this can't creep longer.
function captionLength(examples) {
  const n = (examples || []).map(p => String(p.post || '').split(/\s+/).filter(Boolean).length).filter(x => x >= 10).sort((a, c) => a - c);
  if (n.length < 8) return null;
  const at = q => Math.round(n[Math.floor(q * (n.length - 1))] / 10) * 10;
  return [Math.max(30, at(0.2)), Math.max(60, at(0.8))];
}

async function claude(env, b, userText, maxTokens) {
  if (env.AI_FAKE === '1' && !env.ANTHROPIC_API_KEY) return fakePosts(b);
  const { system, content } = await voiceContext(env, b);
  content.push({ type: 'text', text: (await projectNotes(env, b)) + userText });
  return (await callClaude(env, { system, content, schema: postSchema(b), maxTokens })).posts;
}

async function callClaude(env, { system, content, schema, maxTokens, effort }) {
  if (!env.ANTHROPIC_API_KEY) throw new Error('No Anthropic API key is set up yet');
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  let res;
  try {
    res = await client.beta.messages.create({
      model: MODEL,
      max_tokens: maxTokens,
      // if a safety classifier declines, the API retries on its recommended fallback model
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: effort || 'medium', format: { type: 'json_schema', schema } },
      system,
      messages: [{ role: 'user', content }],
    });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) throw new Error('The Anthropic API key was rejected');
    if (err instanceof Anthropic.RateLimitError) throw new Error('Claude is busy right now. Try again in a minute.');
    if (err instanceof Anthropic.APIError) throw new Error('Claude API error ' + err.status + ': ' + err.message);
    throw err;
  }
  if (res.stop_reason === 'refusal') throw new Error('Claude declined this one');
  if (res.stop_reason === 'max_tokens') throw new Error('The answer ran too long; try fewer posts at a time');
  return JSON.parse(res.content.filter(c => c.type === 'text').map(c => c.text).join(''));
}

// The events on a client's event calendar that touch a month (YYYY-MM)
async function monthEvents(env, client, month) {
  const all = (await settingsGet(env, client, 'events')) || [];
  return (Array.isArray(all) ? all : []).filter(e => e && e.date && (e.date.slice(0, 7) === month || (e.end && e.date.slice(0, 7) <= month && e.end.slice(0, 7) >= month)));
}
// the gallery's own setting: when the repeat count last started over, and calendar graphics taken out
function saveGallerySetting(env, client, data) {
  return env.DB.prepare(`INSERT INTO settings (client, key, data, updated_at) VALUES (?, 'gallery', ?, ?)
    ON CONFLICT (client, key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`).bind(client, JSON.stringify(data), now()).run();
}
async function settingsGet(env, client, key) {
  const r = await env.DB.prepare('SELECT data FROM settings WHERE client = ? AND key = ?').bind(client, key).first();
  return r ? JSON.parse(r.data) : null;
}

// ---------- the photo library ----------
// The photos built into a client's studio (its static manifest)
// One photo's details, changed: only the fields sent. `descMode: 'append'` adds the text under
// what's there (project notes shared by a set of photos) instead of replacing it.
async function savePhotoDetails(env, client, file, set, base) {
  const upload = file.startsWith('u/');
  const r = await env.DB.prepare('SELECT data, builtin FROM photos WHERE client = ? AND file = ?').bind(client, file).first();
  if (upload && !r) return;
  let d = {}; try { d = JSON.parse((r && r.data) || '{}') || {}; } catch {}
  const clean = (v, n) => String(v || '').trim().slice(0, n || 300);
  // notes added to one of the studio's own photos go under the description it came with
  if (base && d.desc == null && set.descMode === 'append') d.desc = base.desc || '';
  if (set.kind != null) d.kind = clean(set.kind) || 'other';
  if (set.desc != null) { const t = clean(set.desc, 3000); d.desc = set.descMode === 'append' && d.desc && t && !d.desc.includes(t) ? (d.desc + '\n' + t).slice(0, 3000) : (set.descMode === 'append' && !t ? d.desc : t); }
  if (set.tags != null) d.tags = [...new Set((Array.isArray(set.tags) ? set.tags : []).map(t => clean(t).toLowerCase()).filter(t => t && t !== 'new'))].slice(0, 20);
  for (const k of ['project', 'stage']) if (set[k] != null) { d[k] = clean(set[k]); if (!d[k] && upload) delete d[k]; }
  if (set.folder != null) { d.folder = clean(set.folder, 60); if (!d.folder) delete d.folder; }
  if (upload) await env.DB.prepare('UPDATE photos SET data = ? WHERE client = ? AND file = ?').bind(JSON.stringify(d), client, file).run();
  else await env.DB.prepare(`INSERT INTO photos (client, file, builtin, data) VALUES (?, ?, 1, ?)
    ON CONFLICT (client, file) DO UPDATE SET data = excluded.data`).bind(client, file, JSON.stringify(d)).run();
}
// Where each library photo has been used: the posts whose saved graphic has it, newest first.
async function photoUsage(env, client) {
  const rows = (await env.DB.prepare('SELECT month, data FROM months WHERE client = ? ORDER BY month DESC LIMIT 18').bind(client).all()).results;
  const use = {};
  const add = (id, p) => { if (!id) return; const k = String(id); (use[k] = use[k] || []); if (use[k].length < 12 && !use[k].some(u => u.iso === p.iso && u.title === (p.title || ''))) use[k].push({ iso: p.iso, title: p.title || p.hook || '' }); };
  const scan = (d, p) => { if (!d || !d.state) return; if (d.src && d.src.id) add(d.src.id, p);
    (d.state.els || []).forEach(e => { if (e && e.type === 'image' && e.libId) add(e.libId, p); });
    ((d.state.bg && d.state.bg.cells) || []).forEach(c => { if (c && c.id) add(c.id, p); }); };
  for (const r of rows) { let m; try { m = JSON.parse(r.data); } catch { continue; }
    for (const p of (m.posts || [])) { scan(p.design, p); (p.slideGraphics || []).forEach(sg => scan(sg && sg.design, p)); } }
  return use;
}
// Project notes for the writer: what the team wrote on the library's photos, one line per job (or
// per photo with no job). Only real notes go in; a photo with a few words of description is left out.
async function projectNotes(env, b) {
  const slug = CLIENT_SLUGS[b.client], ctx = b._ctx;
  if (!slug || !ctx) return '';
  try {
    const rows = await photoRows(env, b.client), ch = builtinChanges(rows), gone = new Set(rows.filter(r => r.removed_at).map(r => r.file));
    const cfg = await folderConfig(env, b.client, (await builtinManifest(env, ctx, slug)).folders), fname = new Map(cfg.list.map(f => [f.id, f.name]));
    const all = rows.filter(r => !r.builtin && !r.removed_at).map(uploadEntry)
      .concat((await builtinPhotos(env, ctx, slug)).filter(x => !gone.has(x.file)).map(x => withChanges(x, ch.get(x.file))));
    const jobs = new Map();
    for (const x of all) {
      const d = String(x.desc || '').trim(); if (d.length < 60) continue;
      const k = x.project || x.file, j = jobs.get(k) || { name: x.project || '', folder: fname.get(x.folder) || '', notes: [] };
      if (!j.notes.some(n => n === d || n.includes(d))) j.notes.push(d);
      jobs.set(k, j);
    }
    const lines = [...jobs.values()].slice(0, 40).map(j => '- ' + (j.name ? 'Job "' + j.name + '"' : 'Photo') + (j.folder ? ' (' + j.folder + ')' : '') + ': ' + j.notes.join(' / ').replace(/\s+/g, ' ').slice(0, 700));
    if (!lines.length) return '';
    return 'PROJECT NOTES from the photo library. These are real jobs the team has photos of, in the team’s own words. When a post is about one of them, use these details to be specific and accurate. ' +
      'They are the only source for project details: never state a flooring material, product, brand, colour, installation or finishing method, room, location or timeline that is not written here or in the messaging guide. ' +
      'If the notes do not say it, leave it out or keep it general.\n' + lines.join('\n').slice(0, 9000) + '\n\n';
  } catch { return ''; }
}
async function builtinManifest(env, ctx, slug) {
  return staticManifest(await env.ASSETS.fetch(new Request(ctx.origin + '/' + slug + '/library/manifest.json')));
}
async function builtinPhotos(env, ctx, slug) {
  return ((await builtinManifest(env, ctx, slug)).images || []).map(x => Object.assign({}, x, { builtin: true }));
}
// Claude describes and tags a new photo in the words the library already uses
async function tagPhoto(env, b, base, b64) {
  const kinds = [...new Set(base.map(x => x.kind).filter(Boolean).concat('other'))];
  const hasStages = base.some(x => x.stage);
  if (env.AI_FAKE === '1' && !env.ANTHROPIC_API_KEY) return { kind: kinds[0], tags: ['sample', 'uploaded'], desc: 'Sample description of ' + (b.name || 'the photo') };
  const count = {};
  base.forEach(x => (x.tags || []).forEach(t => { if (!/^\d{4}-\d{2}/.test(t) && t !== 'weak') count[t] = (count[t] || 0) + 1; }));
  const vocab = Object.keys(count).sort((x, y) => count[y] - count[x]).slice(0, 120);
  const samples = base.filter(x => x.desc).slice(0, 8).map(x => '- ' + x.kind + ' | ' + (x.tags || []).join(', ') + ' | ' + x.desc).join('\n');
  const schema = { type: 'object', properties: {
    kind: { type: 'string', enum: kinds },
    tags: { type: 'array', items: { type: 'string' }, description: '3 to 8 tags' },
    desc: { type: 'string', description: 'one plain sentence, under 15 words, saying who or what is in the photo and what is happening' },
    weak: { type: 'boolean', description: 'true if the photo is blurry, dark, mostly empty, or people are tiny or hard to see' },
    stage: { type: 'string', enum: ['before', 'during', 'after', ''] } },
    required: ['kind', 'tags', 'desc', 'weak', 'stage'], additionalProperties: false };
  const system = [{ type: 'text', text: 'You catalog photos for ' + (CLIENT_NAMES[b.client] || b.client) + '’s social media photo library. ' +
    'The calendar matches posts to photos by their tags and description, so describe only what is actually visible. Never use em dashes.' }];
  const content = [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b64 } }, { type: 'text', text:
    'Catalog this photo.\n\nKind, one of: ' + kinds.join(', ') + '.\n\n' +
    'Tags: pick from the library’s own tags wherever one fits (these are what posts are matched on); add a new short lowercase tag only for something important none of them cover.\n' +
    'Library tags: ' + vocab.join(', ') + '\n\n' +
    (samples ? 'How existing photos are cataloged (kind | tags | description):\n' + samples + '\n\n' : '') +
    (hasStages ? 'Stage: before, during or after for a flooring job photo; empty for anything else.' : 'Stage: always empty.') }];
  const out = await callClaude(env, { system, content, schema, maxTokens: 1500, effort: 'low' });
  const tags = [...new Set((out.tags || []).map(t => String(t).trim().toLowerCase()).filter(Boolean))].slice(0, 10);
  if (out.weak) tags.push('weak');
  const d = { kind: out.kind || 'other', tags, desc: String(out.desc || '').replace(/\s*—\s*/g, ', ') };
  if (hasStages && out.stage) { d.stage = out.stage; if (!d.tags.includes(out.stage)) d.tags.push(out.stage); }
  return d;
}

// ---------- the client review page's endpoints ----------
async function reviewByToken(env, t) {
  if (!t) return null;
  const r = await env.DB.prepare('SELECT * FROM reviews WHERE token = ?').bind(t).first();
  return r && REVIEW_CLIENTS.includes(r.client) ? r : null;
}
async function reviewGet(env, t) {
  const r = await reviewByToken(env, t);
  if (!r) return { ok: false, error: 'This review link isn’t valid' };
  const data = await monthData(env, r.client, r.month);
  if (!data) return { ok: false, error: 'This month isn’t available' };
  const [y, m] = r.month.split('-').map(Number);
  const label = new Date(y, m - 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });
  const rows = (await env.DB.prepare('SELECT post_id, decision, note, name, created_at FROM responses WHERE token = ? ORDER BY id').bind(t).all()).results;
  const thread = id => rows.filter(x => x.post_id === id && (x.note || x.decision !== 'comment'))
    .map(x => ({ decision: x.decision, note: x.note, name: x.name, at: x.created_at }));
  const full = (CLIENT_NAMES[r.client] || r.client);
  return { ok: true, client: r.client, clientFull: full, slug: CLIENT_SLUGS[r.client] || null, month: r.month, label, clientApproved: data.clientApproved || null,
    posts: (data.posts || []).filter(p => forClient(p, data, r)).sort((a, b2) => a.iso < b2.iso ? -1 : 1).map(p => ({
      id: p.id, iso: p.iso, bucket: p.bucket, hook: p.noHead ? '' : p.hook, post: p.post, title: p.title || '', format: p.format || '',
      description: p.description || '', photoIdea: p.photoIdea || '', platforms: p.platforms || [],
      slides: (p.slides || []).map((sl, i) => ({ title: sl.title, text: sl.text,
        graphic: p.slideGraphics && p.slideGraphics[i] && p.slideGraphics[i].graphic ? '/api/review/file?t=' + encodeURIComponent(t) + '&k=' + encodeURIComponent(p.slideGraphics[i].graphic.id) : null })),
      graphic: p.graphic && p.graphic.id ? '/api/review/file?t=' + encodeURIComponent(t) + '&k=' + encodeURIComponent(p.graphic.id) : null,
      client: p.client || null, thread: thread(p.id), editable: !!(p.design && p.design.state) })) };
}
async function reviewFile(env, url) {
  const t = url.searchParams.get('t'), k = url.searchParams.get('k');
  const r = await reviewByToken(env, t);
  if (!r) return new Response('Not found', { status: 404 });
  const data = await monthData(env, r.client, r.month);
  // only the graphics on this link's own month
  const ids = p => [p.graphic && p.graphic.id].concat((p.slideGraphics || []).map(g => g && g.graphic && g.graphic.id));
  if (!data || !(data.posts || []).some(p => forClient(p, data, r) && ids(p).includes(k))) return new Response('Not found', { status: 404 });
  return fileGet(env, encodeURIComponent(k));
}
async function reviewRespond(env, b) {
  const r = await reviewByToken(env, b.t);
  if (!r) return { ok: false, error: 'This review link isn’t valid' };
  // approved | changes | declined set the post's status; comment is feedback without a decision
  if (!['approved', 'changes', 'declined', 'comment'].includes(b.decision)) return { ok: false, error: 'decision' };
  if ((b.decision === 'changes' || b.decision === 'comment') && !String(b.note || '').trim()) return { ok: false, error: 'Please write your feedback first' };
  const at = now(), note = String(b.note || '').slice(0, 4000), name = String(b.name || '').slice(0, 120);
  if (b.postId === '*') return reviewApproveAll(env, r, b.t, name, at);
  // the answer goes on the post itself, so the team sees it in the calendar, and into the
  // responses (the team's notifications) once it's saved, so a post that's gone sends no alert
  for (let attempt = 0; attempt < 3; attempt++) {
    const data = await monthData(env, r.client, r.month);
    const post = data && (data.posts || []).find(p => p.id === b.postId && forClient(p, data, r));
    if (!post) return { ok: false, error: 'That post isn’t on this month any more' };
    if (b.decision !== 'comment') { post.client = { decision: b.decision, note, name, at }; setStatusFromClient(post, b.decision); }
    post.clientComments = (post.clientComments || []).concat(note ? [{ decision: b.decision, note, name, at }] : []).slice(-30);
    const rev = data.rev + 1, store = Object.assign({}, data); delete store.rev; delete store.month; delete store.updatedAt;
    const res = await env.DB.prepare('UPDATE months SET data = ?, rev = ?, updated_at = ? WHERE client = ? AND month = ? AND rev = ?')
      .bind(JSON.stringify(store), rev, at, r.client, r.month, data.rev).run();
    if (res.meta.changes) {
      await env.DB.prepare('INSERT INTO responses (token, post_id, decision, note, name, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(b.t, b.postId, b.decision, note, name, at).run();
      const verb = { approved: 'approved', changes: 'asked for changes on', declined: 'declined', comment: 'left feedback on' }[b.decision];
      await alertTeam(env, r, (name || 'The client') + ' ' + verb + ' a post', [(post.title || post.hook || post.iso) + ' (' + post.iso + ')', note ? '\u201c' + note + '\u201d' : '']);
      return { ok: true, client: post.client || null, entry: { decision: b.decision, note, name, at } };
    }
  }
  return { ok: false, error: 'Please try again' };
}

// A client's answer moves the post along the same workflow the team uses. A post that already has
// its graphic stays approved when the client approves it.
function setStatusFromClient(p, decision, at) {
  const to = { approved: 'approved', changes: 'revision', declined: 'rejected' }[decision];
  if (!to) return;
  // a client's approval can't overrule the team: a post the team sent back for revision or
  // rejected keeps that status (the client's answer is still on the post for the team to see)
  if (to === 'approved' && p.status !== 'review' && p.status !== 'approved') return;
  p.status = to; p.approved = to === 'approved'; p.statusAt = at || now();
}

// "Approve the whole month": every post the client hasn't answered yet is approved. Posts they
// asked to change or declined keep that answer, so one click can't undo their feedback.
async function reviewApproveAll(env, r, t, name, at) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const data = await monthData(env, r.client, r.month);
    if (!data) return { ok: false, error: 'This month isn’t available' };
    const open = (data.posts || []).filter(p => forClient(p, data, r) && !needsConfirm(p) && (!p.client || p.client.decision === 'edited'));
    open.forEach(p => {
      p.client = { decision: 'approved', note: '', name, at }; setStatusFromClient(p, 'approved');
      p.clientComments = (p.clientComments || []).concat([{ decision: 'approved', note: 'Approved with the whole month', name, at }]).slice(-30);
    });
    data.clientApproved = { name, at };
    const rev = data.rev + 1, store = Object.assign({}, data); delete store.rev; delete store.month; delete store.updatedAt;
    const res = await env.DB.prepare('UPDATE months SET data = ?, rev = ?, updated_at = ? WHERE client = ? AND month = ? AND rev = ?')
      .bind(JSON.stringify(store), rev, at, r.client, r.month, data.rev).run();
    if (!res.meta.changes) continue;
    if (open.length) await env.DB.batch(open.map(p => env.DB.prepare('INSERT INTO responses (token, post_id, decision, note, name, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(t, p.id, 'approved', 'Approved with the whole month', name, at)));
    await alertTeam(env, r, (name || 'The client') + ' approved the month', [open.length + ' post' + (open.length === 1 ? '' : 's') + ' approved at once.']);
    return { ok: true, approved: open.map(p => p.id), kept: (data.posts || []).length - open.length, at };
  }
  return { ok: false, error: 'Please try again' };
}

// ---------- the client editing a post's words ----------
// The topic, the headline on the graphic and the caption (and a carousel's slide words). The
// earlier wording is kept on the post, and the team sees who changed it and when.
async function reviewText(env, b) {
  const r = await reviewByToken(env, b.t);
  if (!r) return { ok: false, error: 'This review link isn’t valid' };
  const name = String(b.name || '').slice(0, 120), at = now();
  const clip = (v, n) => String(v == null ? '' : v).slice(0, n);
  for (let attempt = 0; attempt < 3; attempt++) {
    const data = await monthData(env, r.client, r.month);
    const post = data && (data.posts || []).find(p => p.id === b.postId && forClient(p, data, r));
    if (!post) return { ok: false, error: 'That post isn’t on this month any more' };
    post.previous = (post.previous || []).concat([{ title: post.title || '', hook: post.hook || '', post: post.post || '', slides: clone(post.slides || []), at, by: name || 'Client' }]).slice(-8);
    if (b.title != null) post.title = clip(b.title, 200);
    if (b.hook != null && !post.noHead) post.hook = clip(b.hook, 200);
    if (b.post != null) post.post = clip(b.post, 6000);
    if (Array.isArray(b.slides) && Array.isArray(post.slides)) b.slides.slice(0, post.slides.length).forEach((sl, i) => { post.slides[i].title = clip(sl.title, 200); post.slides[i].text = clip(sl.text, 600); });
    post.clientComments = (post.clientComments || []).concat([{ decision: 'edited', note: 'Edited the text', name, at }]).slice(-30);
    const rev = data.rev + 1, store = Object.assign({}, data); delete store.rev; delete store.month; delete store.updatedAt;
    const res = await env.DB.prepare('UPDATE months SET data = ?, rev = ?, updated_at = ? WHERE client = ? AND month = ? AND rev = ?')
      .bind(JSON.stringify(store), rev, at, r.client, r.month, data.rev).run();
    if (res.meta.changes) {
      await env.DB.prepare('INSERT INTO responses (token, post_id, decision, note, name, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(b.t, b.postId, 'edited', 'Edited the text', name, at).run();
      await alertTeam(env, r, (name || 'The client') + ' edited a post\u2019s text', [(post.title || post.hook || post.iso) + ' (' + post.iso + ')']);
      return { ok: true, post: { title: post.title, hook: post.noHead ? '' : post.hook, post: post.post, slides: (post.slides || []).map(sl => ({ title: sl.title, text: sl.text })) }, entry: { decision: 'edited', note: 'Edited the text', name, at } };
    }
  }
  return { ok: false, error: 'Please try again' };
}

// ---------- the client editing a graphic ----------
async function reviewDesign(env, t, postId) {
  const r = await reviewByToken(env, t);
  if (!r) return { ok: false, error: 'This review link isn’t valid' };
  const data = await monthData(env, r.client, r.month);
  const post = data && (data.posts || []).find(p => p.id === postId && forClient(p, data, r));
  if (!post || !post.design || !post.design.state) return { ok: false, error: 'This graphic can’t be edited here' };
  return { ok: true, design: post.design, label: r.client + ', ' + post.iso };
}

/** b: { t, postId, png (base64), design, name } — the client's edited graphic replaces the post's */
async function reviewGraphic(env, b) {
  const r = await reviewByToken(env, b.t);
  if (!r) return { ok: false, error: 'This review link isn’t valid' };
  if (!b.png || b.png.length > 30e6) return { ok: false, error: 'That graphic is too large' };
  const [y, m] = r.month.split('-').map(Number);
  const label = new Date(y, m - 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });
  const at = now(), name = String(b.name || '').slice(0, 120);
  // a new file each time (written once, before any retry); the team's original stays in storage
  // and is remembered on the post
  const first = await monthData(env, r.client, r.month);
  const post0 = first && (first.posts || []).find(p => p.id === b.postId && forClient(p, first, r));
  if (!post0) return { ok: false, error: 'That post isn\u2019t on this month any more' };
  const base = (post0.graphic && post0.graphic.id ? post0.graphic.id.split('/').pop() : post0.iso + '_' + post0.id + '.png').replace(/(-client-\d+)?\.png$/, '');
  const key = ['graphics', r.client, label, base + '-client-' + Date.now() + '.png'].join('/');
  await env.FILES.put(key, b64ToBytes(b.png), { httpMetadata: { contentType: 'image/png' } });
  for (let attempt = 0; attempt < 3; attempt++) {
    const data = attempt === 0 ? first : await monthData(env, r.client, r.month);
    const post = data && (data.posts || []).find(p => p.id === b.postId && forClient(p, data, r));
    if (!post) return { ok: false, error: 'That post isn\u2019t on this month any more' };
    if (post.graphic && !post.graphicOriginal) post.graphicOriginal = post.graphic;
    post.graphic = { id: key, url: '/api/file/' + encodeURIComponent(key), savedAt: at, by: 'client' };
    if (b.design && b.design.state) {
      post.design = b.design;
      // the headline they typed on the graphic becomes the post's headline too
      const hl = (b.design.state.els || []).find(e => e.id === 'headline');
      if (hl && typeof hl.text === 'string' && !post.noHead) post.hook = hl.text.replace(/\n+/g, ' ').trim();
    }
    post.client = { decision: 'edited', note: 'Edited the graphic', name, at };
    post.clientComments = (post.clientComments || []).concat([{ decision: 'edited', note: 'Edited the graphic', name, at }]).slice(-30);
    const rev = data.rev + 1, store = Object.assign({}, data); delete store.rev; delete store.month; delete store.updatedAt;
    const res = await env.DB.prepare('UPDATE months SET data = ?, rev = ?, updated_at = ? WHERE client = ? AND month = ? AND rev = ?')
      .bind(JSON.stringify(store), rev, at, r.client, r.month, data.rev).run();
    if (res.meta.changes) {
      await env.DB.prepare('INSERT INTO responses (token, post_id, decision, note, name, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(b.t, b.postId, 'edited', 'Edited the graphic', name, at).run();
      await alertTeam(env, r, (name || 'The client') + ' edited a graphic', [(post.title || post.hook || post.iso) + ' (' + post.iso + ')']);
      return { ok: true };
    }
  }
  return { ok: false, error: 'Please try again' };
}
