// Fix it: a fix or request typed anywhere in Greenlit becomes a ClickUp task.
//
// The ClickUp token is a secret on the Pages project (CLICKUP_TOKEN) and never reaches the browser.
// Every task goes to the Client Accounts list (Quick Start: Sales & CRM), named "<client> - <issue>",
// with its Client field set to Greenlit and assigned to Alexia: the defaults below, until the team
// saves other choices in the window's settings (the settings table, client '*', key 'fixit').
//
// Every request is written to the `fixes` table before ClickUp is asked, so nothing typed is ever
// lost: one ClickUp didn't take waits there until someone presses "Send them now".
const now = () => new Date().toISOString();
// the secret is CLICKUP_TOKEN; it was first saved in Cloudflare as ClickUp_Token, which works too
const token = env => String(env.CLICKUP_TOKEN || env.ClickUp_Token || '').trim();
const STUCK_MS = 2 * 60 * 1000;      // a send that never finished can be picked up again after this
const line = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

const LISTS = { 'default': { id: '901715175416', label: 'Quick Start: Sales & CRM / Client Accounts' } };
// the list's Client field gets this choice, found by name so nothing breaks if the field changes
const CLIENT_FIELD = 'client', CLIENT_VALUE = 'Greenlit';
// found by name in the ClickUp workspace, so it's right whoever's token is used
const ASSIGNEE = 'Alexia Rucker';

// screenshots per request; each is kept in R2 under fixes/<request id>/ until ClickUp has it
export const FIX_FILES_MAX = 10;

let READY = false;
export async function ensureFixes(env) {
  if (READY) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS fixes (id TEXT PRIMARY KEY, client TEXT, note TEXT NOT NULL, name TEXT, by_user TEXT,
    context TEXT NOT NULL, created_at TEXT NOT NULL, state TEXT NOT NULL, claimed_at TEXT, task_url TEXT, error TEXT)`).run();
  READY = true;
}

// ---------- ClickUp ----------
async function clickup(env, path, body) {
  let r;
  try {
    r = await fetch((env.CLICKUP_API || 'https://api.clickup.com/api/v2') + path, {
      method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(15000),
      headers: { Authorization: token(env), 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  } catch { throw new Error('ClickUp couldn’t be reached'); }
  const j = await r.json().catch(() => null);
  if (r.status === 401) throw new Error('ClickUp didn’t accept the token. It may have been reset.');
  if (r.status === 429) throw new Error('ClickUp is getting too many requests. Try again in a minute.');
  if (!r.ok || !j) throw new Error('ClickUp said no: ' + line(j && j.err, 200) + ' (' + r.status + ')');
  return j;
}

// The page sends each screenshot before the request. Sending again replaces it (same number).
export async function saveFixFile(env, id, n, ext, mime, name, bytes) {
  await ensureFixes(env);
  const was = await env.DB.prepare('SELECT state FROM fixes WHERE id = ?').bind(id).first();
  if (was && was.state === 'sent') return;
  const keep = line(name, 80).replace(/[^\w .()-]+/g, '') || 'screenshot-' + (n + 1) + '.' + ext;
  await env.FILES.put('fixes/' + id + '/' + n + '.' + ext, bytes, { httpMetadata: { contentType: mime }, customMetadata: { name: keep } });
}
// After the task is made: each screenshot goes onto it, and is then deleted here. Returns how many
// couldn't be attached.
const fileNo = o => Number(o.key.split('/').pop().split('.')[0]);
async function attachFiles(env, id, taskId, count) {
  if (!count) return 0;
  const listed = (await env.FILES.list({ prefix: 'fixes/' + id + '/', include: ['customMetadata'] })).objects;
  const mine = listed.filter(o => fileNo(o) < count).sort((a, b) => fileNo(a) - fileNo(b));
  let failed = count - mine.length;
  for (const o of mine) {
    try {
      const obj = await env.FILES.get(o.key); if (!obj) { failed++; continue; }
      const fd = new FormData();
      fd.append('attachment', new Blob([await obj.arrayBuffer()], { type: (obj.httpMetadata || {}).contentType || 'image/png' }), (obj.customMetadata || {}).name || o.key.split('/').pop());
      const r = await fetch((env.CLICKUP_API || 'https://api.clickup.com/api/v2') + '/task/' + taskId + '/attachment', {
        method: 'POST', body: fd, signal: AbortSignal.timeout(30000), headers: { Authorization: token(env) } });
      if (!r.ok) failed++;
    } catch { failed++; }
  }
  // what's left (attached now, or taken out of the request before it was sent) isn't needed any more
  if (listed.length) await env.FILES.delete(listed.map(o => o.key));
  return failed;
}

// ---------- settings ----------
const idOf = v => /^\d{1,24}$/.test(String(v == null ? '' : v)) ? String(v) : '';
const pickOf = v => v && idOf(v.id) ? { id: idOf(v.id), label: line(v.label, 160) } : null;
export async function fixitSettings(env) {
  const r = await env.DB.prepare(`SELECT data FROM settings WHERE client = '*' AND key = 'fixit'`).first();
  const s = (r && JSON.parse(r.data)) || {};
  return { lists: s.lists || LISTS, assignee: s.assignee || 'default' };
}
const named = teams => (teams || []).flatMap(t => t.members || []).map(m => m.user || {}).find(u => idOf(u.id) && line(u.username, 80).toLowerCase() === ASSIGNEE.toLowerCase());
// `slugs`: the clients a list can be chosen for, besides the one used for everything else
export async function saveFixitSettings(env, b, slugs) {
  const lists = {};
  for (const k of ['default', ...slugs]) { const p = pickOf((b.lists || {})[k]); if (p) lists[k] = p; }
  const assignee = b.assignee === 'none' ? 'none' : pickOf(b.assignee) || 'owner';
  await env.DB.prepare(`INSERT INTO settings (client, key, data, updated_at) VALUES ('*', 'fixit', ?, ?)
    ON CONFLICT (client, key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`).bind(JSON.stringify({ lists, assignee }), now()).run();
  return { lists, assignee };
}
// What the settings show: the ClickUp account, its spaces, and the people a task can go to
export async function fixitAccount(env) {
  await ensureFixes(env);
  const out = { settings: await fixitSettings(env), connected: false, waiting: await waitingCount(env), owner: '', spaces: [], people: [], error: '' };
  if (!token(env)) return out;
  try {
    const me = await clickup(env, '/user'), teams = (await clickup(env, '/team')).teams || [];
    out.connected = true; out.owner = line(me.user && me.user.username, 80);
    const people = new Map();
    for (const t of teams.slice(0, 5)) {
      for (const m of t.members || []) if (m.user && idOf(m.user.id)) people.set(idOf(m.user.id), line(m.user.username || m.user.email, 80));
      for (const s of (await clickup(env, '/team/' + t.id + '/space?archived=false')).spaces || []) out.spaces.push({ id: idOf(s.id), name: line(s.name, 80) });
    }
    if (out.settings.assignee === 'default') { const u = named(teams); out.settings.assignee = u ? { id: idOf(u.id), label: line(u.username, 80) } : 'owner'; }
    out.fieldNote = await clientFieldNote(env, (out.settings.lists.default || {}).id);
    out.people = [...people].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  } catch (err) { out.error = err.message; }
  return out;
}
// One space's lists, asked for a space at a time so a big workspace never runs into Cloudflare's
// limit on requests made from one request
export async function spaceLists(env, space) {
  const id = idOf(space); if (!id || !token(env)) return [];
  const [f, l] = await Promise.all([clickup(env, '/space/' + id + '/folder?archived=false'), clickup(env, '/space/' + id + '/list?archived=false')]);
  return [...(l.lists || []).map(x => ({ id: idOf(x.id), name: line(x.name, 80) })),
    ...(f.folders || []).flatMap(d => (d.lists || []).map(x => ({ id: idOf(x.id), name: line(d.name, 80) + ' / ' + line(x.name, 80) })))].filter(x => x.id);
}

// ---------- sending ----------
const waitingWhere = `(state = 'waiting' OR (state = 'sending' AND claimed_at < ?))`;
const stuckBefore = () => new Date(Date.now() - STUCK_MS).toISOString();
async function waitingCount(env) {
  return (await env.DB.prepare('SELECT COUNT(*) AS n FROM fixes WHERE ' + waitingWhere).bind(stuckBefore()).first()).n;
}

// Saves a request, then sends it. `id` is made by the page and kept until it hears back, so a
// request whose answer was lost and is sent again is still one task.
export async function sendFix(env, f, opts) {
  await ensureFixes(env);
  await env.DB.prepare(`INSERT INTO fixes (id, client, note, name, by_user, context, created_at, state) VALUES (?, ?, ?, ?, ?, ?, ?, 'waiting')
    ON CONFLICT (id) DO UPDATE SET note = excluded.note, name = excluded.name WHERE fixes.state = 'waiting'`)
    .bind(f.id, f.client || null, f.note, f.name, f.user, JSON.stringify(f.context), now()).run();
  return deliver(env, f.id, opts);
}
export async function retryFixes(env, opts) {
  await ensureFixes(env);
  // a few at a time; pressing it again sends the next ones. The ones tried longest ago go first, so
  // one ClickUp keeps refusing never holds up the rest.
  const rows = (await env.DB.prepare('SELECT id FROM fixes WHERE ' + waitingWhere + ' ORDER BY claimed_at, created_at LIMIT 10').bind(stuckBefore()).all()).results;
  let sent = 0, reason = '';
  for (const r of rows) { const x = await deliver(env, r.id, opts); if (x.sent) sent++; else if (x.reason) { reason = x.reason; break; } }
  return { sent, reason, waiting: await waitingCount(env) };
}

async function deliver(env, id, opts) {
  // claimed first, so two people pressing send never make the same task twice
  const got = await env.DB.prepare(`UPDATE fixes SET state = 'sending', claimed_at = ? WHERE id = ? AND ` + waitingWhere).bind(now(), id, stuckBefore()).run();
  const r = await env.DB.prepare('SELECT * FROM fixes WHERE id = ?').bind(id).first();
  if (!got.meta.changes) return r && r.state === 'sent' ? { sent: true, url: r.task_url } : { sent: false, reason: 'It’s already being sent' };
  try {
    if (!token(env)) throw new Error('ClickUp isn’t connected yet');
    const s = await fixitSettings(env), c = JSON.parse(r.context), slug = opts.slugs[r.client] || '';
    const list = (slug && s.lists[slug]) || s.lists.default;
    if (!list) throw new Error('No ClickUp list is chosen for ' + (r.client || 'this') + ' yet');
    let who = [];
    const u = s.assignee === 'default' ? named((await clickup(env, '/team')).teams) : null;
    if (u) who = [Number(u.id)];
    else if (s.assignee === 'default' || s.assignee === 'owner') { const me = await clickup(env, '/user'); if (me.user && idOf(me.user.id)) who = [Number(me.user.id)]; }
    else if (s.assignee !== 'none') who = [Number(s.assignee.id)];
    const field = await clientField(env, list.id);
    const t = await clickup(env, '/list/' + list.id + '/task', { name: taskName(r), description: taskText(r, c, opts, slug), assignees: who, notify_all: true,
      custom_fields: field.set ? [field.set] : undefined });
    const url = /^https:\/\//.test(t.url || '') ? t.url : 'https://app.clickup.com/t/' + t.id;
    await env.DB.prepare(`UPDATE fixes SET state = 'sent', task_url = ?, error = NULL WHERE id = ?`).bind(url, id).run();
    const lost = await attachFiles(env, id, t.id, c.files || 0);
    const note = [field.note, lost ? (lost === c.files ? 'The screenshots' : lost + ' of the screenshots') + ' couldn\u2019t be attached, so add ' + (lost === 1 ? 'it' : 'them') + ' in ClickUp.' : ''].filter(Boolean).join(' ');
    return { sent: true, url, list: list.label, note };
  } catch (err) {
    const reason = line(err && err.message, 300);
    await env.DB.prepare(`UPDATE fixes SET state = 'waiting', error = ? WHERE id = ?`).bind(reason, id).run();
    return { sent: false, reason };
  }
}

// The list's Client field, set to Greenlit. Looked up by name (kept for 10 minutes) and left alone,
// with a note saying why, when the list has no such field or no Greenlit choice.
const FIELDS = new Map();
async function clientField(env, listId) {
  const had = FIELDS.get(listId);
  if (had && Date.now() - had.at < 600000) return had.v;
  let v;
  try {
    const f = ((await clickup(env, '/list/' + listId + '/field')).fields || []).find(x => line(x.name, 80).toLowerCase() === CLIENT_FIELD);
    const opts = (f && f.type_config && f.type_config.options) || [];
    const o = opts.find(x => line(x.name || x.label, 80).toLowerCase() === CLIENT_VALUE.toLowerCase());
    v = !f ? { note: 'This ClickUp list has no Client field, so it was left empty.' }
      : /text/.test(f.type) ? { set: { id: f.id, value: CLIENT_VALUE } }
      : !o ? { note: 'The Client field has no \u201c' + CLIENT_VALUE + '\u201d choice in ClickUp yet, so it was left empty.' }
      : { set: { id: f.id, value: f.type === 'labels' ? [o.id] : o.id } };
  } catch (err) { return { note: 'The Client field couldn\u2019t be set: ' + err.message }; }
  FIELDS.set(listId, { at: Date.now(), v });
  return v;
}
// What Settings shows about the Client field
export async function clientFieldNote(env, listId) { return listId && token(env) ? (await clientField(env, listId)).note || '' : ''; }

// The task: "<client> - <the first line>" as its name (Greenlit itself when it's about no client), then the request in full and where it
// was sent from, with a link straight back to that post.
function taskName(r) {
  const first = line(r.note.split('\n').find(x => x.trim()) || r.note, 500);
  return (r.client || 'Greenlit') + ' - ' + (first.length > 90 ? first.slice(0, 87).replace(/\s+\S*$/, '') + '…' : first);
}
function taskText(r, c, opts, slug) {
  const link = c.postId && slug ? opts.origin + '/calendar/?client=' + slug + '&month=' + c.month + '#post=' + c.postId
    : slug && c.place === 'Graphic studio' ? opts.origin + '/' + slug + '/'
    : slug ? opts.origin + '/calendar/?client=' + slug + (c.month ? '&month=' + c.month : '') : opts.origin + '/';
  const day = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }); };
  return [r.note, '', ...['From: ' + (r.name || r.by_user) + (r.name && String(r.by_user).includes('@') ? ' (' + r.by_user + ')' : ''),
    r.client && 'Client: ' + r.client, 'Where: ' + (c.place || 'Greenlit'),
    c.iso && 'Post: ' + day(c.iso) + (c.topic ? ', ' + c.topic : ''), c.status && 'Status: ' + c.status, c.slide && 'Slide: ' + c.slide, c.files && 'Screenshots: ' + c.files + ' attached',
    'Link: ' + link].filter(Boolean)].join('\n');
}

// What a page may say about where a request came from: short, known fields only
export function fixContext(c) {
  c = c || {};
  const out = { place: line(c.place, 40), topic: line(c.topic, 200), status: line(c.status, 40) };
  if (/^\d{4}-\d{2}$/.test(c.month || '')) out.month = c.month;
  if (/^\d{4}-\d{2}-\d{2}$/.test(c.iso || '')) out.iso = c.iso;
  if (/^[\w-]{1,40}$/.test(c.postId || '') && out.month) out.postId = c.postId;
  if (Number.isInteger(c.slide) && c.slide > 0 && c.slide < 50) out.slide = c.slide;
  return out;
}
