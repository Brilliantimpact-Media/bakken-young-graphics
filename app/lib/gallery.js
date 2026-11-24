// Each client's gallery: every graphic on their calendar, plus the ones the team saved from the
// studio on their own (a flyer or one-off that isn't on a post). Saved ones have a row here and a
// PNG in R2 at graphics/<client>/gallery/<id>.png; calendar graphics are read from the months.
//
// A graphic's fingerprint is its layout and the library photos in it. Two graphics with the same
// fingerprint in the same quarter are a repeat, and the studios avoid making one. The team can
// start the count over at any time (the 'gallery' setting's resetAt); nothing is deleted by that.
//
// src/shared/gallery.js works out the same fingerprint in the studios; keep the two alike.

let ready = false;
export async function ensureGallery(env) {
  if (ready) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS gallery (
    client TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL,
    created_at TEXT NOT NULL, created_by TEXT, updated_at TEXT, PRIMARY KEY (client, id))`).run();
  ready = true;
}

// 'headline|ph-12,ph-40': the layout, then its library photos in order. A design with no library
// photo (a plain card, or someone's own upload) has no fingerprint, so it never counts as a repeat.
export function designKey(design) {
  const st = design && design.state;
  if (!st || !st.template) return '';
  const ids = new Set();
  // a library photo's own kind (outdoor, classroom…) can stand in for 'lib' here, so its id is what counts
  if (design.src && design.src.id && !['own', 'ground', 'collage'].includes(design.src.kind)) ids.add(String(design.src.id));
  (st.els || []).forEach(e => { if (e && e.type === 'image' && e.libId) ids.add(String(e.libId)); });
  ((st.bg && st.bg.cells) || []).forEach(c => { if (c && c.id) ids.add(String(c.id)); });
  if (!ids.size) return '';
  const tpl = st.template === 'duo' ? 'collage' : st.template;
  return tpl + '|' + [...ids].sort().join(',');
}

// The saved template a graphic was made from, so generation can turn through a client's looks
export const templateOf = design => ((((design || {}).state || {}).bg || {}).tpl || {}).id || '';

// Every graphic on the client's calendar (the current one on each post or slide; turned-down
// posts don't count), as gallery items
export function calendarItems(rows) {
  const out = [];
  for (const r of rows) {
    const posts = (JSON.parse(r.data).posts || []);
    for (const p of posts) {
      if (p.status === 'rejected' || !p.iso) continue;
      const base = { kind: 'post', month: r.month, postId: p.id, date: p.iso, label: p.title || p.hook || 'Post', status: p.status || '' };
      if (p.format === 'carousel' && (p.slideGraphics || []).some(g => g && g.graphic)) {
        p.slideGraphics.forEach((g, i) => {
          if (!g || !g.graphic || !g.graphic.url) return;
          out.push(Object.assign({}, base, { id: 'post:' + p.id + ':' + i, slide: i, url: g.graphic.url, at: g.graphic.savedAt || '', key: designKey(g.design), tpl: templateOf(g.design) }));
        });
      } else if (p.graphic && p.graphic.url) {
        out.push(Object.assign({}, base, { id: 'post:' + p.id, url: p.graphic.url, at: p.graphic.savedAt || '', key: designKey(p.design), tpl: templateOf(p.design), source: p.graphic.source || '' }));
      }
    }
  }
  return out;
}

export function savedItem(row) {
  const d = JSON.parse(row.data || '{}');
  return { kind: 'saved', id: row.id, url: '/api/file/' + encodeURIComponent(d.file), file: d.file, label: d.name || 'Graphic',
           date: row.created_at.slice(0, 10), at: row.updated_at || row.created_at, by: row.created_by || '', key: designKey(d.design), size: d.size || '' };
}
