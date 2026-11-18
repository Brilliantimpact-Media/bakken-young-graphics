// Each client's saved templates: a design the team made in the editor and kept to use again.
// `data` is { state, src, slots, thumb, size }: the design itself with the post's own photo and
// words taken out (the studio does that when it saves, src/shared/templates.js), a note of what
// the template takes (photos, a headline, a second line), and a small preview.
//
// A row whose id matches one of the studio's starter templates (<slug>/templates.json) stands in
// for that starter: that is what "Update default style" on a starter does. Archiving hides a
// template from the pickers and from Claude; nothing is deleted, and graphics already made keep
// their own design.
let ready = false;

export async function ensureTemplates(env) {
  if (ready) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS templates (
    client TEXT NOT NULL, id TEXT NOT NULL, name TEXT NOT NULL, description TEXT, data TEXT NOT NULL,
    created_at TEXT NOT NULL, created_by TEXT, updated_at TEXT, updated_by TEXT, archived_at TEXT,
    PRIMARY KEY (client, id))`).run();
  ready = true;
}

export function templateEntry(row) {
  let data = {}; try { data = JSON.parse(row.data || '{}'); } catch {}
  return { id: row.id, name: row.name, description: row.description || '', data,
    createdAt: row.created_at, createdBy: row.created_by || '', updatedAt: row.updated_at || row.created_at, updatedBy: row.updated_by || '',
    archivedAt: row.archived_at || '' };
}

export async function templateRows(env, client) {
  await ensureTemplates(env);
  return (await env.DB.prepare('SELECT * FROM templates WHERE client = ? ORDER BY created_at').bind(client).all()).results.map(templateEntry);
}
