// For you: the notes that @mention the person signed in, from every client, on the all-clients
// page. A client's own activity (approvals, change requests) stays in that client's calendar bell,
// so these don't get lost among it. The build adds this file to the welcome page.
(() => {
  const css = `
.fy{max-width:760px;margin:clamp(26px,5vh,48px) auto 0;text-align:left;background:#fff;border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow);overflow:hidden}
.fy-h{display:flex;align-items:center;gap:10px;padding:14px 18px;border-bottom:1px solid var(--line)}
.fy-h h2{margin:0;font:700 17px/1.2 "Exo 2",sans-serif;color:var(--ink)}
.fy-h .n{font:700 12px/1 "Exo 2",sans-serif;color:#fff;background:linear-gradient(90deg,var(--purple),var(--magenta));padding:5px 9px;border-radius:99px}
.fy-h .sub{flex:1;font-size:13px;color:var(--muted)}
.fy button{font:700 13px/1 "Nunito",sans-serif;color:var(--blue-deep);background:none;border:0;padding:6px 4px;cursor:pointer;border-radius:6px}
.fy button:hover{text-decoration:underline}
.fy button:focus-visible,.fy a:focus-visible{outline:3px solid var(--cyan);outline-offset:2px}
.fy-list{max-height:420px;overflow:auto}
.fy-i{display:flex;gap:12px;padding:14px 18px;border-bottom:1px solid var(--line);font-size:14px;line-height:1.45}
.fy-i:last-child{border-bottom:0}
.fy-i.unread{background:#f5f9fe}
.fy-i .dot{flex:none;width:9px;height:9px;border-radius:50%;margin-top:7px;background:transparent}
.fy-i.unread .dot{background:var(--magenta)}
.fy-i .b{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.fy-i .c{font:700 11px/1.3 "Exo 2",sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--purple)}
.fy-i .q{color:var(--muted);overflow-wrap:anywhere}
.fy-i .f{display:flex;flex-wrap:wrap;align-items:center;gap:4px 14px;font-size:12.5px;color:var(--muted)}
.fy-i .f a{font-weight:700;color:var(--blue-deep);text-decoration:none}
.fy-i .f a:hover{text-decoration:underline}
.fy-empty{padding:18px;font-size:14px;color:var(--muted)}
.fy-more{display:block;width:100%;text-align:center;border-top:1px solid var(--line)!important;padding:12px!important}
@media (max-width:640px){.fy-h{flex-wrap:wrap}.fy-h .sub{flex-basis:100%;order:3}}`;
  document.head.append(Object.assign(document.createElement('style'), { textContent: css }));

  const el = (tag, attrs, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) { if (v == null) continue; if (k.startsWith('on')) n[k] = v; else n.setAttribute(k, v); }
    n.append(...kids.flat().filter(k => k != null && k !== false));
    return n;
  };
  async function api(action, body) {
    const r = await fetch('/api', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action }, body || {})) });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || 'failed');
    return j;
  }
  const when = at => new Date(at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const day = iso => new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const link = n => '/calendar/?client=' + encodeURIComponent(n.slug) + '&month=' + encodeURIComponent(n.month) + (n.postId ? '#post=' + encodeURIComponent(n.postId) : '');

  const box = el('section', { class: 'fy', 'aria-labelledby': 'fyTitle', hidden: '' });
  const grid = document.getElementById('grid');
  grid.parentNode.insertBefore(box, grid);
  const S = { items: null, showRead: false, latest: null };

  function markRead(list) {
    list = list.filter(n => !n.read); if (!list.length) return;
    list.forEach(n => { n.read = true; });
    draw();
    api('notices.read', { ids: list.map(n => n.id) }).catch(() => {});
  }
  function item(n) {
    const topic = n.topic ? '“' + n.topic + '”' : n.iso ? 'the ' + day(n.iso) + ' post' : 'a post';
    return el('div', { class: 'fy-i' + (n.read ? '' : ' unread') },
      el('span', { class: 'dot', 'aria-hidden': 'true' }),
      el('div', { class: 'b' },
        el('span', { class: 'c' }, n.clientFull + (n.read ? '' : ' · New')),
        el('span', {}, el('b', {}, n.name || 'Someone'), ' mentioned you on ' + topic + '.'),
        n.note ? el('span', { class: 'q' }, '“' + n.note + '”') : null,
        el('div', { class: 'f' }, el('time', { datetime: n.at }, when(n.at)),
          n.slug ? el('a', { href: link(n), onclick: () => markRead([n]) }, 'Open post') : null,
          n.read ? null : el('button', { type: 'button', onclick: () => markRead([n]) }, 'Mark as read'))));
  }
  function draw() {
    const items = S.items || [], unread = items.filter(n => !n.read), read = items.filter(n => n.read);
    const list = S.showRead ? unread.concat(read) : unread;
    box.hidden = false;
    box.replaceChildren(
      el('div', { class: 'fy-h' },
        el('h2', { id: 'fyTitle' }, 'For you'),
        unread.length ? el('span', { class: 'n' }, unread.length + ' new') : null,
        el('span', { class: 'sub' }, 'Notes where a teammate @mentioned you, from every client'),
        unread.length > 1 ? el('button', { type: 'button', onclick: () => markRead(unread) }, 'Mark all as read') : null),
      list.length ? el('div', { class: 'fy-list' }, list.map(item))
        : el('div', { class: 'fy-empty' }, read.length ? 'You’re all caught up.' : 'Nothing for you yet. When a teammate types @ and your name in a post’s notes, it lands here.'),
      read.length ? el('button', { type: 'button', class: 'fy-more', 'aria-expanded': String(S.showRead), onclick: () => { S.showRead = !S.showRead; draw(); } },
        S.showRead ? 'Hide earlier notes' : 'Show earlier notes (' + read.length + ')') : '');
  }
  async function load() {
    if (document.hidden) return;
    try {
      const j = await api('notices.mine', {});
      const key = j.newest + '|' + j.unread;
      if (key === S.latest && S.items) return;
      S.latest = key; S.items = j.items; draw();
    } catch { if (!S.items) box.hidden = true; }
  }
  load();
  setInterval(load, 30000);
  document.addEventListener('visibilitychange', load);
  addEventListener('pageshow', e => { if (e.persisted) { S.latest = null; load(); } });
})();
