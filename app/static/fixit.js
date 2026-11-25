// Fix it: a button that sends a fix or request to ClickUp from wherever the person is. One window
// for the calendar, the post and graphic editors, the all-clients page and the one-off studio; the
// page they're on is added for them (window.FIXIT_CONTEXT, when the page has more to say).
// The server side is app/lib/fixit.js.
(() => {
  const clients = () => window.BI_CLIENTS || [];
  const css = `
.fx{--fx-bg:var(--surface,var(--panel,#fff));--fx-in:var(--surface-2,var(--panel-2,#f7f9fa));--fx-ink:var(--ink,#16202a);--fx-mut:var(--muted,#5d6b73);--fx-line:var(--line,#dde3e6);
  border:1px solid var(--fx-line);border-radius:16px;padding:0;width:min(620px,calc(100vw - 32px));max-height:calc(100dvh - 32px);background:var(--fx-bg);color:var(--fx-ink);font-size:15px;line-height:1.5;font-family:inherit;box-shadow:0 16px 40px rgba(0,0,0,.35);text-align:left;overflow:auto}
.fx::backdrop{background:rgba(8,12,14,.6)}
.fx form{display:flex;flex-direction:column;gap:14px;padding:22px 24px}
.fx h2{margin:0;font-size:20px;line-height:1.25;font-weight:700;color:var(--fx-ink);text-transform:none;letter-spacing:0}
.fx p{margin:4px 0 0;color:var(--fx-mut);font-size:14px}
.fx label{display:flex;flex-direction:column;gap:6px;font-size:14px;font-weight:600;color:var(--fx-ink);margin:0;text-transform:none;letter-spacing:0}
.fx textarea,.fx input,.fx select{font-family:inherit;font-weight:400;font-size:15px;line-height:1.45;width:100%;box-sizing:border-box;color:var(--fx-ink);background:var(--fx-in);border:1px solid var(--fx-line);border-radius:10px;padding:10px 12px;margin:0}
.fx :is(input,select){height:auto;min-height:46px}
.fx textarea{min-height:140px;resize:vertical}
.fx textarea::placeholder{color:var(--fx-mut);opacity:.85}
.fx .fx-ctx{font-size:13px;color:var(--fx-mut);margin:0;overflow-wrap:anywhere}
.fx .fx-msg{margin:0;font-size:14px;color:var(--fx-ink)}
.fx .fx-msg:empty{display:none}
.fx .fx-msg.fx-bad{padding:10px 12px;border-radius:10px;background:rgba(200,120,0,.16)}
.fx .fx-msg.fx-done{padding:10px 12px;border-radius:10px;background:rgba(30,150,90,.16)}
.fx .fx-msg a{color:inherit;font-weight:700}
.fx-shots{display:flex;flex-direction:column;gap:8px;font-size:14px;font-weight:600}
.fx-drop{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;border:1.5px dashed var(--fx-line);border-radius:10px;background:var(--fx-in)}
.fx-drop.over{border-color:#3ad7e8}
.fx-drop span{font-size:13px;font-weight:400;color:var(--fx-mut)}
.fx-thumbs{display:flex;gap:8px;flex-wrap:wrap}
.fx-thumbs:empty{display:none}
.fx-thumb{position:relative;width:84px;height:84px;border-radius:8px;overflow:hidden;border:1px solid var(--fx-line);background:var(--fx-in)}
.fx-thumb img{width:100%;height:100%;object-fit:cover;display:block}
.fx button.fx-x{position:absolute;top:4px;right:4px;width:24px;height:24px;padding:0;border-radius:50%;border:0;background:rgba(0,0,0,.65);color:#fff;font-size:16px;line-height:24px}
.fx-head{display:flex;align-items:flex-start;gap:12px}
.fx-head>div{flex:1;min-width:0}
.fx button.fx-gear{flex:none;width:40px;height:40px;padding:0;display:grid;place-items:center;color:var(--fx-mut)}
.fx button.fx-gear[aria-expanded="true"]{color:var(--fx-ink);border-color:#3ad7e8}
.fx button.fx-gear .fx-i{width:20px;height:20px}
.fx-panel{border:1px solid var(--fx-line);border-radius:10px;padding:14px;background:var(--fx-in)}
.fx-panel[hidden]{display:none}
.fx-panel h3{margin:0;font-size:15px;color:var(--fx-ink)}
.fx .fx-set{display:flex;flex-direction:column;gap:12px;padding-top:10px}
.fx .fx-row{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;align-items:center}
.fx .fx-row .fx-grow{flex:1;font-size:13px;color:var(--fx-mut)}
.fx button{font-family:inherit;font-weight:600;font-size:15px;line-height:1;padding:11px 18px;border-radius:10px;border:1px solid var(--fx-line);background:transparent;color:var(--fx-ink);cursor:pointer}
.fx button.fx-go{border-color:transparent;color:#fff;background:linear-gradient(90deg,#7f54c2,#0a78ad)}
.fx button:disabled{opacity:.55;cursor:default}
.fx :is(button,textarea,input,select):focus-visible{outline:3px solid #3ad7e8;outline-offset:2px}
.fx-home{font:700 14px/1 "Nunito",sans-serif;display:inline-flex;align-items:center;gap:8px;padding:11px 16px;border-radius:10px;border:1px solid var(--line,#e6e9f0);background:#fff;color:#141824;cursor:pointer}
.fx-home:hover{border-color:#a44fd6}
.fx-home:focus-visible{outline:3px solid #3ad7e8;outline-offset:2px}
.fx-right{display:flex;align-items:center;gap:18px}
.fx-i{width:17px;height:17px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}`;
  document.head.append(Object.assign(document.createElement('style'), { textContent: css }));

  const el = (tag, attrs, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (k in n && typeof v !== 'string') n[k] = v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    n.append(...kids.flat().filter(x => x != null && x !== false));
    return n;
  };
  const wrench = () => { const t = document.createElement('template');
    t.innerHTML = '<svg class="fx-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>'; return t.content.firstChild; };
  async function api(action, body) {
    let r, j;
    try { r = await fetch('/api', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, ...body }) }); }
    catch { throw new Error('Couldn’t reach Greenlit. Check your connection.'); }
    try { j = await r.json(); } catch { throw new Error(r.redirected || r.status === 401 ? 'Your sign-in ran out. Reload the page and sign in again.' : 'Greenlit didn’t answer (' + r.status + ')'); }
    if (!j.ok) throw new Error(j.error || 'Something went wrong');
    return j;
  }
  const local = { get(k) { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
  const newId = () => 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);

  // the name on the team login, so nobody types it
  let whoP = null;
  const who = () => whoP || (whoP = fetch('/cdn-cgi/access/get-identity', { credentials: 'same-origin' }).then(r => r.ok ? r.json() : null)
    .then(id => { const n = String(id && (id.name || (id.idp_claims && id.idp_claims.name)) || '').trim(); return n && !n.includes('@') ? n : ''; }).catch(() => ''));

  // what was typed is kept while the page is open, until it's sent. `id` stays with it, so sending
  // again after a lost answer is still one task.
  const D = { note: '', id: newId(), files: [] };
  const FILES_MAX = 10, OK_TYPES = ['image/png', 'image/jpeg', 'image/webp'], MAX_BYTES = 15 * 1024 * 1024;
  const b64 = blob => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.onerror = rej; fr.readAsDataURL(blob); });
  // A screenshot ClickUp and the server both take: PNG, JPEG or WebP under 15 MB. Anything else the
  // browser can show (a GIF, an iPhone photo in Safari) is redrawn as one; a huge one is made smaller.
  async function usable(f) {
    if (OK_TYPES.includes(f.type) && f.size <= MAX_BYTES) return f;
    const bmp = await createImageBitmap(f);
    const k = Math.min(1, 3000 / Math.max(bmp.width, bmp.height));
    const cv = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
    cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
    const big = f.size > MAX_BYTES, type = big ? 'image/jpeg' : 'image/png';
    const out = await new Promise(res => cv.toBlob(res, type, 0.88));
    if (!out || out.size > MAX_BYTES) throw new Error('too big');
    return new File([out], (f.name || 'screenshot').replace(/\.\w+$/, '') + (big ? '.jpg' : '.png'), { type });
  }
  let open = null;

  function openFix() {
    if (open) return;
    const c = Object.assign({ place: 'Greenlit' }, window.FIXIT_CONTEXT ? window.FIXIT_CONTEXT() : {});
    const note = el('textarea', { required: true, maxLength: 5000, placeholder: c.postId ? 'The headline covers the logo on this graphic. Could it sit higher?' : 'What isn’t working, or what would help?' });
    note.value = D.note; note.oninput = () => { D.note = note.value; };
    const name = el('input', { type: 'text', maxLength: 60, autocomplete: 'name' });
    name.value = local.get('fixit-name') || local.get('cal-reviewer');
    if (!name.value) who().then(n => { if (n && !name.value) name.value = n; });
    const about = el('select', {}, el('option', { value: '' }, 'Greenlit itself, not one client'), clients().map(x => el('option', { value: x.name }, x.full || x.name)));
    about.value = c.client || '';
    const msg = el('p', { class: 'fx-msg', role: 'status' });
    const send = el('button', { class: 'fx-go', type: 'submit' }, 'Send');
    const where = ['Where: ' + c.place, c.iso && new Date(c.iso + 'T12:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }), c.topic && 'Post: ' + c.topic, c.slide && 'Slide ' + c.slide].filter(Boolean).join(' · ');
    // ClickUp settings, behind the gear at the top: most people never need them
    const set = el('div', { class: 'fx-panel', id: 'fxSettings', hidden: true }, el('h3', {}, 'ClickUp settings'));
    const gearIcon = () => { const t = document.createElement('template');
      t.innerHTML = '<svg class="fx-i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>'; return t.content.firstChild; };
    const gear = el('button', { type: 'button', class: 'fx-gear', title: 'ClickUp settings', 'aria-label': 'ClickUp settings', 'aria-expanded': 'false', 'aria-controls': 'fxSettings', onclick: () => {
      set.hidden = !set.hidden; gear.setAttribute('aria-expanded', String(!set.hidden));
      if (!set.hidden && !set.dataset.drawn) { set.dataset.drawn = '1'; settings(set); }
    } }, gearIcon());
    // screenshots: chosen, pasted or dropped; they stay with the draft until it's sent
    const thumbs = el('div', { class: 'fx-thumbs' });
    const drawThumbs = () => thumbs.replaceChildren(...D.files.map((f, i) => { const u = URL.createObjectURL(f);
      return el('div', { class: 'fx-thumb' }, el('img', { src: u, alt: f.name || 'Screenshot ' + (i + 1), onload: () => URL.revokeObjectURL(u) }),
        el('button', { type: 'button', class: 'fx-x', 'aria-label': 'Remove ' + (f.name || 'screenshot ' + (i + 1)), onclick: () => { D.files.splice(i, 1); drawThumbs(); } }, '\u00d7')); }));
    async function addFiles(list) {
      const imgs = [...list].filter(f => f && /^image\//.test(f.type));
      if (!imgs.length) { if (list.length) { msg.className = 'fx-msg fx-bad'; msg.textContent = 'Only pictures can be attached here.'; } return; }
      let bad = 0, over = 0;
      for (const f of imgs) {
        if (D.files.length >= FILES_MAX) { over++; continue; }
        try { D.files.push(await usable(f)); } catch { bad++; }
      }
      drawThumbs();
      msg.className = 'fx-msg' + (bad || over ? ' fx-bad' : '');
      msg.textContent = [over && 'Up to ' + FILES_MAX + ' screenshots can go with one request.', bad && (bad === 1 ? 'One picture' : bad + ' pictures') + ' couldn\u2019t be read. Try a PNG or JPEG.'].filter(Boolean).join(' ');
    }
    const picker = el('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: () => { addFiles(picker.files); picker.value = ''; } });
    const drop = el('div', { class: 'fx-drop' }, el('button', { type: 'button', onclick: () => picker.click() }, '+ Add screenshots'),
      el('span', {}, 'or paste one (\u2318V) or drag them here'), picker);
    drawThumbs();
    let busy = false;
    const form = el('form', { onsubmit: async e => {
      e.preventDefault(); if (busy) return;
      if (!note.value.trim()) { msg.className = 'fx-msg fx-bad'; msg.textContent = 'Say what needs fixing or adding first.'; note.focus(); return; }
      busy = true; send.disabled = true; send.textContent = 'Sending…'; msg.className = 'fx-msg'; msg.textContent = '';
      local.set('fixit-name', name.value.trim());
      // a post belongs to its client: choosing another one sends it without the post
      const context = about.value === (c.client || '') ? c : { place: c.place };
      try {
        const files = D.files.slice();
        for (let i = 0; i < files.length; i++) {
          send.textContent = 'Sending screenshot ' + (i + 1) + ' of ' + files.length + '\u2026';
          await api('fixit.file', { id: D.id, n: i, name: files[i].name || '', mime: files[i].type, data: await b64(files[i]) });
        }
        send.textContent = 'Sending\u2026';
        const j = await api('fixit.send', { id: D.id, client: about.value, note: note.value, name: name.value.trim(), context, files: files.length });
        D.note = note.value = ''; D.id = newId(); D.files = []; drawThumbs();
        msg.className = 'fx-msg ' + (j.sent ? 'fx-done' : 'fx-bad');
        msg.replaceChildren(...(j.sent ? ['Sent. It’s a task in ClickUp now. ', el('a', { href: j.url, target: '_blank', rel: 'noopener' }, 'Open the task'), j.note ? ' ' + j.note : '']
          : ['Saved, but not in ClickUp yet. ' + j.reason.replace(/\.?$/, '. ') + 'It’s kept safe, and the settings (the gear at the top) can send it once that’s sorted out.']));
        if (!j.sent && !set.hidden) settings(set);
      } catch (err) { msg.className = 'fx-msg fx-bad'; msg.textContent = 'Not sent: ' + err.message + ' What you typed is still here.'; }
      busy = false; send.disabled = false; send.textContent = 'Send'; msg.scrollIntoView({ block: 'nearest' });
    } },
      el('div', { class: 'fx-head' }, el('div', {}, el('h2', { id: 'fxTitle' }, 'Fix it: send a fix or request'), el('p', {}, 'It becomes a task in ClickUp’s Client Accounts list. The client, post and page are added for you.')), gear),
      set,
      el('label', {}, 'What needs fixing or adding?', note), el('div', { class: 'fx-shots' }, 'Screenshots (optional)', drop, thumbs), el('label', {}, 'About', about), el('label', {}, 'Your name', name),
      el('p', { class: 'fx-ctx' }, where), msg,
      el('div', { class: 'fx-row' }, el('button', { type: 'button', onclick: () => d.close() }, 'Close'), send));
    const d = open = el('dialog', { class: 'fx', 'aria-labelledby': 'fxTitle' }, form);
    // typing here never reaches the page's own shortcuts (a studio deletes pieces, Escape closes a post)
    // a picture pasted anywhere in the window is attached; text pastes as usual
    d.addEventListener('paste', e => { const f = [...(e.clipboardData && e.clipboardData.files || [])]; if (f.length) { e.preventDefault(); addFiles(f); } });
    d.addEventListener('dragover', e => { if ([...(e.dataTransfer && e.dataTransfer.types || [])].includes('Files')) { e.preventDefault(); drop.classList.add('over'); } });
    d.addEventListener('dragleave', e => { if (!d.contains(e.relatedTarget)) drop.classList.remove('over'); });
    d.addEventListener('drop', e => { if (e.dataTransfer && e.dataTransfer.files.length) { e.preventDefault(); drop.classList.remove('over'); addFiles(e.dataTransfer.files); } });
    for (const t of ['keydown', 'keyup', 'keypress', 'paste', 'copy', 'cut']) d.addEventListener(t, e => e.stopPropagation());
    d.addEventListener('close', () => { d.remove(); open = null; });
    document.body.append(d); d.showModal(); note.focus();
  }

  // Which ClickUp list each client's tasks go to, and who gets them. Everyone on the team shares it.
  async function settings(set) {
    const box = el('div', { class: 'fx-set' }, el('p', {}, 'Loading…'));
    const was = set.querySelector('.fx-set'); if (was) was.remove();
    set.append(box);
    let a;
    try { a = await api('fixit.account'); } catch (err) { box.replaceChildren(el('p', {}, err.message)); return; }
    const out = el('p', { class: 'fx-msg', role: 'status' }), kids = [];
    const say = (text, bad) => { out.className = 'fx-msg ' + (bad ? 'fx-bad' : 'fx-done'); out.textContent = text; };
    if (a.waiting) kids.push(el('div', { class: 'fx-row' }, el('span', { class: 'fx-grow' }, a.waiting + (a.waiting === 1 ? ' request is' : ' requests are') + ' saved and waiting to go to ClickUp.'),
      el('button', { type: 'button', disabled: !a.connected, onclick: async e => {
        e.target.disabled = true; say('Sending…');
        try { const j = await api('fixit.retry'); await settings(set);
          if (!j.reason) set.parentElement.querySelector(':scope > .fx-msg').textContent = '';
          const m = set.querySelector('.fx-msg'); m.className = 'fx-msg ' + (j.reason ? 'fx-bad' : 'fx-done');
          m.textContent = j.sent + ' sent.' + (j.reason ? ' Then it stopped: ' + j.reason + '.' : j.waiting ? ' ' + j.waiting + ' more to go.' : ''); }
        catch (err) { say(err.message, true); e.target.disabled = false; }
      } }, 'Send them now')));
    if (!a.connected) {
      kids.push(el('p', {}, a.error ? 'ClickUp is set up but didn’t answer: ' + a.error
        : 'ClickUp isn’t connected yet. Add a ClickUp API token in Cloudflare as a secret named CLICKUP_TOKEN.'), out);
      box.replaceChildren(...kids); return;
    }
    // every list, a space at a time
    const groups = []; let missed = 0;
    for (const s of a.spaces) { try { groups.push({ name: s.name, lists: (await api('fixit.lists', { space: s.id })).lists }); } catch { missed++; } }
    const labels = new Map(groups.flatMap(g => g.lists.map(l => [l.id, g.name + ' / ' + l.name])));
    const picker = (key, none) => {
      const cur = a.settings.lists[key];
      const s = el('select', {}, el('option', { value: '' }, none), groups.filter(g => g.lists.length).map(g => el('optgroup', { label: g.name }, g.lists.map(l => el('option', { value: l.id }, l.name)))));
      // a chosen list that couldn't be loaded just now stays chosen
      if (cur && !labels.has(cur.id)) { labels.set(cur.id, cur.label); s.append(el('option', { value: cur.id }, cur.label)); }
      s.value = cur ? cur.id : ''; return s;
    };
    const keys = [['default', 'Everything else (and any client without its own list)', 'Choose a list'], ...clients().map(c => [c.slug, c.full || c.name, 'Same as “Everything else”'])];
    const picks = keys.map(([k, label, none]) => ({ k, label, sel: picker(k, none) }));
    const person = el('select', {}, el('option', { value: 'owner' }, (a.owner || 'The person') + ' (connected ClickUp)'), el('option', { value: 'none' }, 'No one'), a.people.map(p => el('option', { value: p.id }, p.name)));
    const as = a.settings.assignee;
    if (as && as.id && !a.people.some(p => p.id === as.id)) person.append(el('option', { value: as.id }, as.label));
    person.value = as && as.id ? as.id : as;
    const save = el('button', { type: 'button', onclick: async () => {
      save.disabled = true;
      const lists = {}; for (const p of picks) if (p.sel.value) lists[p.k] = { id: p.sel.value, label: labels.get(p.sel.value) || '' };
      const assignee = /^\d+$/.test(person.value) ? { id: person.value, label: person.selectedOptions[0].textContent } : person.value;
      try { a.settings = (await api('fixit.save', { lists, assignee })).settings; say('Settings saved for the whole team.'); } catch (err) { say(err.message, true); }
      save.disabled = false;
    } }, 'Save settings');
    if (a.fieldNote) say(a.fieldNote, true);
    if (missed) say('Some ClickUp spaces couldn’t be loaded, so a list may be missing. Close this and try again.', true);
    box.replaceChildren(...kids, el('label', {}, 'Assign tasks to', person), ...picks.map(p => el('label', {}, 'ClickUp list: ' + p.label, p.sel)), out, el('div', { class: 'fx-row' }, save));
  }

  // The button, for a page to place: `cls` is that page's own button style
  const button = cls => el('button', { type: 'button', class: cls, title: 'Send a fix or request to ClickUp', onclick: openFix }, wrench(), 'Fix it');
  window.FixIt = { open: openFix, button };

  // the calendar places its own; the all-clients page and the one-off studio get it here
  const studio = document.querySelector('.top-actions'), home = document.querySelector('.top .who');
  if (studio) {
    const slug = location.pathname.split('/')[1];
    window.FIXIT_CONTEXT = () => ({ place: 'Graphic studio', client: (clients().find(c => c.slug === slug) || {}).name || '' });
    studio.prepend(button('btn sm'));
  } else if (home) {
    window.FIXIT_CONTEXT = () => ({ place: 'All clients page' });
    const right = el('div', { class: 'fx-right' }); home.before(right); right.append(home, button('fx-home'));
  }
})();
