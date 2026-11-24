// ---------- saved templates (shared) ----------
// A template is a design someone made in the editor and kept to use again: the whole page as it
// was (layout, fades, lines, logo, type, layer order), with the post's own photo and words taken
// out. Templates are data, per client, in the app's database (app/lib/templates.js); a studio can
// also ship starter templates as data in <slug>/templates.json. Nothing here is a coded layout.
//
//   • Layouts, Templates lists them; clicking one puts it on the page with the photo and words
//     already there. "Save this design" keeps the page as a new template, or updates the template
//     it came from (its default style). Each template can be renamed, copied, described, archived.
//   • While a template is on the page the layout is held still: changing the headline or photo
//     never rebuilds it. Words size themselves (pieces.js), and the logo follows the post's business.
//   • Generation uses them with no code or prompt change: the art director is sent every
//     template's name, description and what it takes (STUDIO.aiTemplates / aiHints), and the
//     studio builds its choice by filling the template.
//   • A carousel can use a different template on each slide (tplCarousel).
const TPL = { list: [], loaded: false, loading: null, style: undefined, design: null };
const tplOn = () => !!(S.bg && S.bg.tpl);
const tplOff = () => { if (S.bg && S.bg.tpl) delete S.bg.tpl; };
const tplById = id => TPL.list.find(t => t.id === id) || null;
// the older coded looks were asked for by name: templates stay out of the way
const tplWanted = () => !(TPL.style && TPL.style !== 'team' && (STUDIO.styles || []).concat('all').includes(TPL.style));
const tplPreferred = () => !!STUDIO.preferTemplates && tplWanted();
const tplActive = () => TPL.list.filter(t => !t.archivedAt);
async function tplApi(action, body){
  const r = await fetch('/api', { method:'POST', headers:{ 'Content-Type':'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action, client: STUDIO.name }, body || {})) });
  const j = await r.json();
  if (!j.ok) throw new Error(j.error || 'The app didn’t answer');
  return j;
}
function tplLoad(force){
  if (TPL.loading && !force) return TPL.loading;
  TPL.loading = (async () => {
    let starters = [], rows = [], online = false;
    try { const r = await fetch('templates.json', { cache:'no-store' }); if (r.ok) starters = (await r.json()).templates || []; } catch {}
    try { rows = (await tplApi('tpl.list', { archived: true })).templates || []; online = true; } catch {}
    try { TPL.design = (await tplApi('settings.get', { key:'design' })).data || {}; } catch { TPL.design = TPL.design || {}; }
    const byId = new Map(rows.map(t => [t.id, t]));
    TPL.list = starters.map(t => Object.assign({ starter: true }, t, byId.get(t.id) ? Object.assign({}, byId.get(t.id), { starter: true, changed: true }) : {}))
      .concat(rows.filter(t => !starters.some(s => s.id === t.id)));
    TPL.online = online; TPL.loaded = true;
    try { tplRenderList(); } catch {}
    return TPL.list;
  })();
  return TPL.loading;
}

// ---------- what a design's pieces are for ----------
const tplSlot = el => el.type !== 'text' ? '' : el.role === 'emphasis' ? 'headline' : el.role === 'support' ? 'sub'
  : /^(headline|sub|body|quote|attr|item-\d+)$/.test(el.id) ? el.id : '';
function tplSlots(state){
  const els = state.els || [], has = k => els.some(e => tplSlot(e) === k);
  return { photos: (state.bg && state.bg.kind === 'photo' ? 1 : 0) + els.filter(e => e.type === 'image' && e.cell == null).length,
    headline: has('headline'), sub: has('sub'), body: has('body'), twoStyle: els.some(e => e.role === 'emphasis') && els.some(e => e.role === 'support'),
    quote: has('quote'), items: els.filter(e => /^item-\d+$/.test(tplSlot(e))).length };
}
// What the art director is told a template is: the team's own description, then what it takes.
function tplHint(t){
  const s = (t.data && t.data.slots) || {}, takes = [];
  takes.push(s.photos > 1 ? s.photos + ' photos' : s.photos ? 'one photo' : 'no photo');
  if (s.twoStyle) takes.push('a two-part headline written as "WORD / supporting phrase": one strong word of at most 11 letters that is shown huge, then a slash, then 2 to 5 words shown smaller under it (for example "BEAUTIFUL / floors that last")');
  else if (s.headline) takes.push('a headline' + (s.sub ? ' (a second line may follow a slash)' : ''));
  else takes.push('no words at all: leave the headline empty');
  // a body is the supporting sentence under the headline: a carousel slide's own text, or one the art director writes
  if (s.body) takes.push('one supporting sentence of at most 22 words, true to the caption, as the first entry in items (on a carousel slide the slide’s own text is used instead)');
  if (s.items) takes.push(s.items + ' short lines in items');
  if (s.quote) takes.push('a quote copied from the caption');
  return 'saved template “' + t.name + '”. ' + (t.description ? t.description.replace(/\s+/g, ' ').trim().replace(/[.]?$/, '. ') : '') + 'Takes ' + takes.join('; ') + '.';
}

// ---------- keeping the page as a template ----------
function tplCapture(){
  const state = JSON.parse(snapshot());
  delete state.sel;
  if (state.bg) { delete state.bg.tpl; state.bg.ox = state.bg.oy = 0; state.bg.zoom = 1; if (state.bg.cells) state.bg.cells = null; }
  // an uploaded photo can't be reused, and a library photo belongs to the post, so frames are kept empty
  (state.els || []).forEach(e => {
    if (e.type === 'image') { e.src = ''; delete e.libId; e.zoom = 1; e.px = e.py = 0; }
    if (e.type === 'text' && e.fit) delete e.fit.got;
    if (e.type === 'logo' && STUDIO.brandVariant) e.tb = { brand: S.brand || '', variant: e.variant, w: e.w / W(), cx: (e.x + e.w / 2) / W(), y: e.y / H(), h: bbox(ctx, e).h / H() };
  });
  state.els = (state.els || []).filter(e => e.cell == null);
  return { state, slots: tplSlots(state), thumb: thumb(), size: S.size };
}

// ---------- putting a template on the page ----------
function tplBrand(){
  if (!STUDIO.brandVariant || !S.brand) return;
  for (const e of S.els) {
    if (e.type !== 'logo' || !e.tb || e.tbFor === S.brand) continue;
    const w = W(), hh = H(), t = e.tb;
    if (S.brand === t.brand || !t.brand) { e.variant = t.variant; e.w = t.w * w; }
    else {
      e.variant = STUDIO.brandVariant(t.variant, S.brand);
      // the other business's logo takes the same room: as tall as the first, no wider than it can be
      e.w = t.w * w; const a = logoAspect(e);
      e.w = Math.min(w * 0.7, Math.max(t.w * w * 0.55, (t.h * hh) / (a || 1)));
    }
    const nh = e.w * logoAspect(e);
    e.x = t.cx * w - e.w / 2;
    e.y = t.y + t.h / 2 < 0.5 ? t.y * hh : (t.y + t.h) * hh - nh;      // hangs from its top edge up top, sits on its bottom edge lower down
    e.tbFor = S.brand;
  }
}
// "BEAUTIFUL / floors that last", or a plain line: the big word and the line under it
function tplTwo(line){
  const s = String(line || '').trim();
  const m = s.split(/\s*[\/|\n]\s*/).filter(Boolean);
  if (m.length >= 2) return [m[0], m.slice(1).join(' ')];
  const w = s.replace(/[.!]+$/, '').split(/\s+/).filter(Boolean);
  if (w.length <= 1) return [w[0] || '', ''];
  // no slash given: the first word that carries meaning is the big one, and what follows it sits under
  const weak = /^(a|an|the|our|your|my|this|that|these|those|its|it’s|it's|is|are|we|to|for|of|in|on|at|and|with|new|get|how|why|what|when)$/i;
  let i = w.findIndex(x => x.replace(/[^a-z]/gi, '').length >= 4 && !weak.test(x));
  if (i < 0) i = 0;
  const big = w[i].replace(/[,;:]+$/, ''), after = w.slice(i + 1, i + 6);
  return [big, after.join(' ')];
}
async function tplApply(t, fill){
  fill = fill || {};
  const st = clone(t.data.state);
  Object.assign(S, st); S.sel = null;
  S.bg.tpl = { id: t.id, name: t.name };
  if (fill.brand && STUDIO.brandVariant) S.brand = fill.brand;
  const lib = typeof LIB !== 'undefined' ? LIB : [];
  const photos = (fill.photos || [fill.photo]).filter(Boolean).slice();
  const used = new Set(photos.map(p => p.id));
  const next = () => photos.shift() || (() => { const p = lib.find(x => !used.has(x.id) && !(x.tags || []).includes('weak') && x.stage !== 'before' && x.stage !== 'during') || lib[0]; if (p) used.add(p.id); return p; })();
  IMG.bg = null; IMG.src = null;
  if (S.bg.kind === 'photo') {
    const p = next();
    if (p && (p.url || p.data)) { IMG.bg = p.img || await libImage(p.url); IMG.src = p.data ? { kind:'own', data:p.data } : Object.assign({ kind:'lib' }, p); S.bg.zoom = 1; S.bg.ox = S.bg.oy = 0; }
    else { S.bg.kind = 'paper'; IMG.src = { kind:'ground', ground: S.bg.ground }; }
  } else IMG.src = { kind:'ground', ground: S.bg.ground };
  for (const e of S.els) {
    if (e.type !== 'image') continue;
    const p = next(); if (!p || !p.url) continue;
    try { await libImage(p.url); e.src = p.url; e.libId = p.id; } catch {}
  }
  S.els = S.els.filter(e => e.type !== 'image' || e.src);
  const slots = t.data.slots || tplSlots(st);
  let head = fill.headline, sub = fill.sub;
  // a template with no second line shows the whole headline as one phrase, never a stray slash
  if (head != null && !slots.sub) head = String(head).replace(/\s+\/\s+/g, ' ');
  if (head != null && slots.twoStyle && !sub) [head, sub] = tplTwo(head);
  else if (head != null && slots.sub && !sub && /\s\/\s/.test(head)) [head, sub] = tplTwo(head);
  const put = (k, v) => { if (v == null) return; S.els.forEach(e => { if (tplSlot(e) === k) e.text = String(v); }); };
  put('headline', head); put('sub', head != null ? (sub || '') : sub); put('quote', fill.quote); put('attr', fill.attr);
  // a body takes the slide's text, or the art director's supporting sentence; with new words and none, the sample goes
  const body = fill.body != null ? fill.body : slots.body && (fill.items || [])[0] != null ? fill.items[0] : head != null ? '' : undefined;
  put('body', body);
  (fill.items || []).forEach((v, i) => { if (!(slots.body && i === 0 && fill.body == null)) put('item-' + (i + 1), v); });
  S.els.forEach(e => { if (e.type === 'logo') delete e.tbFor; });
  tplBrand();
  if (STUDIO.photoChanged) try { STUDIO.photoChanged(); } catch {}
}
// what's on the page now, to carry into a template picked by hand
function tplCurrentFill(){
  const txt = k => { const e = S.els.find(x => tplSlot(x) === k); return e ? e.text : undefined; };
  const lib = typeof LIB !== 'undefined' ? LIB : [], photos = [];
  if (S.bg.kind === 'photo' && IMG.src) photos.push(IMG.src.data ? { data: IMG.src.data, img: IMG.bg } : IMG.src);
  S.els.forEach(e => { if (e.type === 'image' && e.src && e.cell == null) photos.push(lib.find(p => p.url === e.src) || { url: e.src, id: e.libId }); });
  const head = txt('headline'), sub = txt('sub');
  return { photos, headline: head, sub, body: txt('body'), quote: txt('quote'), attr: txt('attr'), brand: S.brand };
}
async function tplUse(t){
  pushUndo();
  const fill = tplCurrentFill();
  // words that were only the old layout's sample text don't follow; the template's own stand in
  if (!fill.headline) { delete fill.headline; delete fill.sub; delete fill.body; }
  await tplApply(t, fill);
  try { currentDraftId = null; } catch {}
  syncControls(); renderQuickFields(); renderInspector(); renderResults(); fitCanvas(); render();
  try { persist(); } catch {}
  tplRenderList();
}

// ---------- a template holds its layout still ----------
if (typeof layout === 'function') {
  const _layout = layout;
  layout = function(){
    if (!tplOn()) return _layout.apply(this, arguments);
    tplBrand(); S.sel = null;
  };
}
if (typeof templateDefaults === 'function') {
  const _td = templateDefaults;
  templateDefaults = function(){ if (!tplOn()) return _td.apply(this, arguments); };
}
if (typeof useDesign === 'function') { const _ud = useDesign; useDesign = function(){ tplOff(); return _ud.apply(this, arguments); }; }
if (typeof renderQuickFields === 'function') {
  const _qf = renderQuickFields;
  renderQuickFields = function(){
    if (!tplOn()) return _qf.apply(this, arguments);
    const box = $('#quickFields'), sec = $('#textSec'); if (!box) return;
    const names = { headline:'Headline', sub:'Second line', body:'Supporting text', quote:'Quote', attr:'Name' };
    const list = S.els.filter(e => tplSlot(e));
    if (sec) sec.style.display = list.length ? '' : 'none';
    box.innerHTML = '';
    for (const e of list) {
      const k = tplSlot(e), two = e.role === 'emphasis' ? 'Big word' : e.role === 'support' ? 'Line under it' : (names[k] || 'Line ' + k.replace('item-', ''));
      const inp = h('textarea', { id:'qf-' + e.id, rows: 2, value: e.text || '' });
      inp.addEventListener('input', () => { e.text = inp.value; render(); });
      inp.addEventListener('focus', () => pushUndo());
      box.append(h('div', { class:'field' }, h('label', { for:'qf-' + e.id }, two), inp));
    }
  };
}
// picking one of the studio's own layouts, clearing the page or generating puts the template away
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#tiles, #genGo, #clearBtn, #designTiles, #styleSeg')) tplOff(); }, true);
{
  const blank = STUDIO.blank; if (blank) STUDIO.blank = function(){ tplOff(); return blank.apply(this, arguments); };
}

// ---------- generation: templates beside the studio's own layouts ----------
function tplSpec(t, p, photos, head){
  const s = (t.data && t.data.slots) || {};
  const o = { label: t.name, tpl: t.id, template: 'tpl:' + t.id, brand: typeof brandOf === 'function' ? brandOf(p) : (p && p.brand), photos: (photos || []).slice(0, Math.max(1, s.photos || 1)) };
  if (o.photos[0]) o.photo = o.photos[0];
  if (s.headline) o.headline = head || '';
  return o;
}
{
  const base = { t: STUDIO.aiTemplates, hints: STUDIO.aiHints, fromAI: STUDIO.specFromAI, build: STUDIO.buildOption, specs: STUDIO.specsFor, label: STUDIO.optionLabel, rules: STUDIO.aiRules };
  const ids = () => tplWanted() ? tplActive().map(t => 'tpl:' + t.id) : [];
  if (base.fromAI) {
    Object.defineProperty(STUDIO, 'aiTemplates', { configurable: true, get: () => tplPreferred() ? ids().concat(STUDIO.keepWithTemplates || []) : (base.t || []).concat(ids()) });
    Object.defineProperty(STUDIO, 'aiHints', { configurable: true, get: () => Object.assign({}, base.hints || {}, Object.fromEntries(tplActive().map(t => ['tpl:' + t.id, tplHint(t)]))) });
    Object.defineProperty(STUDIO, 'aiRules', { configurable: true, get: () => tplPreferred() && STUDIO.templateRules ? STUDIO.templateRules : base.rules });
    STUDIO.specFromAI = function(o, p){
      if (!/^tpl:/.test(String(o.template || ''))) return base.fromAI(o, p);
      const t = tplById(o.template.slice(4)); if (!t) return null;
      const lib = typeof LIB !== 'undefined' ? LIB : [], s = t.data.slots || {};
      // a template has no Before or During label, so only a finished floor goes on one
      const photos = (o.photoIds || []).map(id => lib.find(ph => ph.id === id)).filter(ph => ph && ph.stage !== 'before' && ph.stage !== 'during');
      if (s.photos && !photos.length) return null;
      const head = String(o.headline || '').trim();
      if (s.headline && !head) return null;
      // a quote has to be in the caption word for word, and a list has to fill every line: without
      // them the template would be left showing its own sample words
      const same = x => String(x || '').toLowerCase().replace(/[“”"‘’']/g, '').replace(/\s+/g, ' ').trim();
      const quote = same(o.quote);
      if (s.quote && (quote.length < 12 || !same(p && p.post).includes(quote))) return null;
      if (s.items && (o.items || []).filter(x => String(x || '').trim()).length < s.items + (s.body ? 1 : 0)) return null;
      const sp = tplSpec(t, p, photos, head);
      sp.label = 'AI: ' + t.name; sp.items = o.items || []; sp.quote = o.quote || '';
      return sp;
    };
  }
  if (base.build) STUDIO.buildOption = async function(o){
    if (!o.tpl) { tplOff(); return base.build(o); }
    const t = tplById(o.tpl); if (!t) throw new Error('That template is no longer there');
    await tplApply(t, { photos: o.photos, headline: o.headline, sub: o.sub, body: o.body, items: o.items, quote: o.quote || undefined, brand: o.brand });
    return { label: o.label, state: JSON.parse(snapshot()), bg: IMG.bg, src: IMG.src ? clone(IMG.src) : null, thumb: thumb(), photos: (o.photos || []).map(x => x.id) };
  };
  if (base.specs) STUDIO.specsFor = function(p, offered){
    const own = base.specs(p, offered);
    if (!tplPreferred() || !tplActive().length) return own;
    // the photos the studio ranked for this post, in order, one shoot each
    const photos = [], seen = new Set();
    own.forEach(s => [s.photo].concat(s.photos || []).forEach(ph => { if (ph && !seen.has(ph.id) && ph.stage !== 'before' && ph.stage !== 'during') { seen.add(ph.id); photos.push(ph); } }));
    const head = p.noHead ? '' : (p.hook || '');
    // with no photo, only templates that need none can be offered (a words-first studio's pages)
    const fits = tplActive().filter(t => { const s = t.data.slots || {}; return (head ? true : !s.headline) && (photos.length || !s.photos) && t.data.fallback !== false; });
    if (!fits.length) return own;
    // words lead with a headline template, a photo-only post with one that has none; the day of
    // the month turns the order so a calendar doesn't repeat one template
    const day = p.date ? p.date.getDate() : 0;
    const order = fits.map((t, i) => ({ t, k: ((t.data.slots || {}).headline ? (head ? 0 : 9) : (head ? 1 : 0)) * 100 + ((i + day) % fits.length) })).sort((a, b) => a.k - b.k).map(x => x.t);
    const mine = order.slice(0, 3).map((t, i) => tplSpec(t, p, photos.slice(i).concat(photos.slice(0, i)), head));
    const drop = STUDIO.dropWithTemplates || [];
    return mine.concat(own.filter(s => !drop.includes(s.template)));
  };
  if (base.label) STUDIO.optionLabel = o => o.tpl ? ((tplById(o.tpl) || {}).name || 'Template') : base.label(o);
}
// A carousel where each slide has its own template: the recipe the team set (first slide, the
// rest), or the art director's pick for each slide, or a headline template first and photo-only
// ones after it. Returns null to leave the carousel to the studio's one-design way.
async function tplCarousel(post, plan, offered, kit){
  const all = tplActive();
  if (!tplPreferred() || !all.length) return null;
  const slides = (post.slides && post.slides.length) ? post.slides : [{ title: post.hook || post.title || '', text: '' }];
  const rec = (TPL.design && TPL.design.carousel) || {};
  const withHead = all.filter(t => (t.data.slots || {}).headline), bare = all.filter(t => !(t.data.slots || {}).headline);
  const ai = plan && plan.slides && plan.slides.length ? plan.slides : [];
  const vary = varietyCarousel(post, ai);
  const pick = i => {
    const set = tplById(i === 0 ? rec.first : rec.rest);
    if (set && !set.archivedAt && !(vary && varietyPicked())) return set;
    // a studio that turns through its looks: this carousel's look, and its slides
    if (vary) return vary(i, slides[i], slides.length);
    const a = ai[i] && /^tpl:/.test(String(ai[i].template || '')) && tplById(ai[i].template.slice(4));
    // a slide brings a title and text only, so a template that needs a quote or a list can't be one
    const fits = t => !(t.data.slots || {}).quote && !(t.data.slots || {}).items;
    if (a && fits(a)) return a;
    // templates marked with a carousel role (cover, point, closing) take their own place
    const role = r => all.filter(x => tplHas(x, r) && fits(x));
    if (role('cover').length) {
      const last = i === slides.length - 1 && /comment|share|tag|your turn|next step|let us know|tell us/i.test((slides[i].title || '') + ' ' + (slides[i].text || ''));
      const set = i === 0 ? role('cover') : last && role('closing').length ? role('closing') : role('point').length ? role('point') : role('cover');
      return set[(i ? i - 1 : 0) % set.length];
    }
    const ok = all.filter(fits).length ? all.filter(fits) : all;
    if (i === 0) return withHead.find(fits) || ok[0];
    return bare.length ? bare[(i - 1) % bare.length] : ok[i % ok.length];
  };
  const built = [];
  for (let i = 0; i < slides.length; i++) {
    const t = pick(i), want = ai[i] && kit.libPhoto(ai[i].photoId);
    const groups = new Set([...offered].map(kit.groupOf));
    const ph = want && want.stage !== 'before' && want.stage !== 'during' && !offered.has(want.id) && !groups.has(want.group || want.id) ? want : kit.freshPhoto(post, i, offered);
    if (ph) offered.add(ph.id);
    const p = kit.postLike(post, i), 
      // a numbered label (One, Two) only belongs on a numbered slide
      wrote = ai[i] && tplById(String(ai[i].template || '').slice(4)), head = (ai[i] && !(wrote && wrote.data.numbered && !t.data.numbered) && ai[i].headline) || slides[i].title || '';
    const sp = tplSpec(t, p, ph ? [ph] : [], head);
    // the slide's own text goes in a template's body; a studio whose templates carry a second line
    // (and no body) fills that from it instead
    if ((t.data.slots || {}).body) sp.body = slides[i].text || '';
    else if (STUDIO.slideTextSub && (t.data.slots || {}).sub && slides[i].text && !/\s\/\s/.test(head)) sp.sub = slides[i].text;
    const b = await kit.buildClean(sp);
    b.label = 'Slide ' + (i + 1);
    built.push(b);
  }
  return built;
}

// ---------- Layouts, Templates ----------
(() => {
  if (typeof CLIENT_EDIT !== 'undefined' && CLIENT_EDIT) { tplLoad(); return; }
  const css = document.createElement('style');
  css.textContent = `
.tp-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.tp-card{position:relative;border:1px solid var(--line-strong);border-radius:8px;background:var(--panel-2);padding:4px 4px 5px;cursor:pointer;text-align:center;font:inherit;color:inherit;min-width:0}
.tp-card:hover{border-color:var(--accent)}
.tp-card[aria-pressed="true"]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent) inset}
.tp-card img,.tp-card .ph{display:block;width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:5px;background:var(--line)}
.tp-card b{display:block;font-size:10.5px;font-weight:600;line-height:1.2;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tp-more{position:absolute;top:6px;right:6px;width:20px;height:20px;border:0;border-radius:6px;background:rgba(0,0,0,.6);color:#fff;font-size:13px;line-height:1;cursor:pointer;opacity:0}
.tp-card:hover .tp-more,.tp-more:focus{opacity:1}
.tp-menu{position:fixed;z-index:9200;min-width:200px;background:var(--panel);border:1px solid var(--line-strong);border-radius:10px;box-shadow:0 14px 40px rgba(0,0,0,.4);padding:5px;display:flex;flex-direction:column}
.tp-menu button{border:0;background:none;color:var(--ink);font:inherit;text-align:left;padding:7px 10px;border-radius:6px;cursor:pointer}
.tp-menu button:hover{background:var(--panel-2)}
.tp-scrim{position:fixed;inset:0;z-index:9300;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px}
.tp-dlg{width:420px;max-width:100%;max-height:90vh;overflow:auto;background:var(--panel);color:var(--ink);border:1px solid var(--line-strong);border-radius:14px;padding:18px;box-shadow:0 20px 60px rgba(0,0,0,.5)}
.tp-dlg h3{margin:0 0 4px;font-size:16px}
.tp-dlg .hint{margin:0 0 12px}
.tp-dlg input[type=text],.tp-dlg textarea{width:100%;box-sizing:border-box}
.tp-pick{display:flex;flex-direction:column;gap:6px;margin-bottom:12px}
.tp-pick label{display:flex;gap:8px;align-items:flex-start;border:1px solid var(--line-strong);border-radius:9px;padding:9px 10px;cursor:pointer}
.tp-pick label:has(input:checked){border-color:var(--accent)}
.tp-pick small{display:block;color:var(--muted);font-size:12px;margin-top:2px}
.tp-foot{display:flex;gap:8px;justify-content:flex-end;margin-top:14px;align-items:center}
.tp-foot span{flex:1;font-size:12px;color:var(--muted)}`;
  document.head.append(css);

  const left = document.getElementById('left'); if (!left) return;
  const grid = h('div', { class:'tp-grid' });
  const note = h('p', { class:'hint', style:'margin:8px 0 0' });
  const saveBtn = h('button', { class:'btn sm', style:'width:100%;margin-top:8px', title:'Keep this design to use again, or update the template it came from', onclick: () => saveDialog() }, 'Save this design…');
  const sec = h('div', { class:'sec', id:'tplSec' }, h('h2', {}, 'Templates'), grid, note, saveBtn);
  const first = [...left.children].find(n => n.classList.contains('sec') && n.querySelector('#tiles'));
  if (first) first.before(sec); else left.prepend(sec);

  function closeMenu(){ document.querySelector('.tp-menu')?.remove(); }
  document.addEventListener('click', e => { if (!e.target.closest('.tp-menu, .tp-more')) closeMenu(); });
  function menuFor(t, at){
    closeMenu();
    const rec = (TPL.design && TPL.design.carousel) || {};
    const item = (label, fn) => h('button', { type:'button', onclick: () => { closeMenu(); fn(); } }, label);
    const m = h('div', { class:'tp-menu', role:'menu' },
      item('Rename or describe…', () => editDialog(t)),
      item('Make a copy', () => run(async () => { await tplApi('tpl.save', { name: t.name + ' copy', description: t.description, data: t.data }); toast('Copied'); })),
      item('Update with the design on the page', () => confirmUpdate(t)),
      item(rec.first === t.id ? '✓ First slide of carousels' : 'Use for the first slide of carousels', () => setRecipe('first', rec.first === t.id ? '' : t.id)),
      item(rec.rest === t.id ? '✓ Other slides of carousels' : 'Use for the other slides of carousels', () => setRecipe('rest', rec.rest === t.id ? '' : t.id)),
      item('Archive', () => run(async () => {
        // a starter has no row of its own until it is changed, so archiving one saves it first
        await tplApi('tpl.save', { id: t.id, name: t.name, description: t.description, data: t.changed || !t.starter ? undefined : t.data, archived: true });
        toast('“' + t.name + '” archived. Graphics already made with it are unchanged.'); })));
    const r = at.getBoundingClientRect();
    m.style.left = Math.min(r.left, innerWidth - 220) + 'px'; m.style.top = Math.min(r.bottom + 4, innerHeight - 260) + 'px';
    document.body.append(m);
  }
  async function run(fn){ try { await fn(); await tplLoad(true); } catch (err) { toast(String(err && err.message || err)); } }
  function setRecipe(k, id){
    run(async () => {
      const d = Object.assign({}, TPL.design || {}); d.carousel = Object.assign({}, d.carousel || {}); if (id) d.carousel[k] = id; else delete d.carousel[k];
      await tplApi('settings.save', { key:'design', data: d });
      toast(id ? 'New carousels will use it for ' + (k === 'first' ? 'the first slide' : 'the other slides') : 'Carousel setting cleared');
    });
  }
  window.tplRenderList = function(){
    const list = tplActive(), cur = tplOn() && S.bg.tpl.id;
    sec.hidden = !list.length && !TPL.online;
    grid.replaceChildren(...list.map(t => {
      const card = h('div', { class:'tp-card', role:'button', tabindex:'0', 'aria-pressed': String(t.id === cur), title: t.description || t.name },
        t.data && t.data.thumb ? h('img', { src: t.data.thumb, alt:'' }) : h('span', { class:'ph' }), h('b', {}, t.name));
      card.addEventListener('click', e => { if (e.target.closest('.tp-more')) return; try { hideWelcome(); } catch {} tplUse(t).catch(err => toast(String(err.message || err))); });
      card.addEventListener('keydown', e => { if (e.key === 'Enter') card.click(); });
      if (TPL.online) { const b = h('button', { class:'tp-more', type:'button', title:'Rename, copy, archive…', 'aria-label':'Template options' }, '⋯'); b.addEventListener('click', e => { e.stopPropagation(); menuFor(t, b); }); card.append(b); }
      return card;
    }));
    note.textContent = !TPL.online ? 'Open the studio from the calendar to save your own templates.' : list.length ? 'Click one to use it with this photo and these words.' + (STUDIO.brandVariant ? ' They work for either business: the logo follows Brand.' : '') : 'No templates yet. Design a graphic, then save it here to use again.';
    saveBtn.hidden = !TPL.online;
  };
  const _render = render; let lastCur;
  render = function(){ const r = _render.apply(this, arguments); const c = tplOn() ? S.bg.tpl.id : ''; if (c !== lastCur) { lastCur = c; try { tplRenderList(); } catch {} } return r; };

  function modal(title, hint, body, actions){
    const scrim = h('div', { class:'tp-scrim' }), close = () => scrim.remove();
    const foot = h('div', { class:'tp-foot' }, h('span'), h('button', { class:'btn sm', onclick: close }, 'Cancel'), ...actions(close));
    scrim.append(h('div', { class:'tp-dlg', role:'dialog', 'aria-label': title }, h('h3', {}, title), h('p', { class:'hint' }, hint), ...body, foot));
    scrim.addEventListener('pointerdown', e => { if (e.target === scrim) close(); });
    scrim.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') close(); });
    document.body.append(scrim);
    return { close, say: t => { foot.firstChild.textContent = t; } };
  }
  const nameField = v => h('input', { type:'text', value: v || '', maxlength: 80, placeholder:'e.g. White fade showcase' });
  const descField = v => h('textarea', { rows: 3, maxlength: 600, placeholder:'When should this be used? For example: finished rooms where the ceiling or windows distract from the floor.', value: v || '' });
  function editDialog(t){
    const name = nameField(t.name), desc = descField(t.description);
    const m = modal('Template details', 'The description is shown to the team and tells Claude when to choose this template.', [
      h('div', { class:'field' }, h('label', {}, 'Name'), name), h('div', { class:'field' }, h('label', {}, 'When to use it'), desc)],
      close => [h('button', { class:'btn sm primary', onclick: () => run(async () => {
        if (!name.value.trim()) throw new Error('Give the template a name');
        await tplApi('tpl.save', { id: t.id, name: name.value, description: desc.value, data: t.changed || !t.starter ? undefined : t.data }); close(); toast('Saved'); }) }, 'Save')]);
    setTimeout(() => name.focus(), 0);
  }
  function confirmUpdate(t){
    modal('Update “' + t.name + '”?', 'The design on the page becomes this template’s default style. Graphics made from now on use it; graphics already made stay as they are.', [],
      close => [h('button', { class:'btn sm primary', onclick: () => run(async () => {
        await tplApi('tpl.save', { id: t.id, name: t.name, description: t.description, data: tplCapture() });
        S.bg.tpl = { id: t.id, name: t.name }; close(); toast('“' + t.name + '” updated'); }) }, 'Update default style')]);
  }
  // One window for keeping a design: as a new template, or as the default style of the one it
  // came from. On a carousel slide it can also carry the design to other slides.
  function saveDialog(){
    const from = tplOn() && tplById(S.bg.tpl.id);
    const name = nameField(''), desc = descField('');
    const rNew = h('input', { type:'radio', name:'tpHow', checked: true }), rUpd = h('input', { type:'radio', name:'tpHow' });
    const fields = h('div', {}, h('div', { class:'field' }, h('label', {}, 'Name'), name), h('div', { class:'field' }, h('label', {}, 'When to use it (optional)'), desc));
    const sync = () => { fields.hidden = !rNew.checked; };
    rNew.onchange = rUpd.onchange = sync;
    const car = typeof EMBED_API !== 'undefined' && EMBED_API && EMBED_API.carousel();
    const sNone = h('input', { type:'radio', name:'tpScope', checked: true }), sRest = h('input', { type:'radio', name:'tpScope' }), sAll = h('input', { type:'radio', name:'tpScope' });
    const m = modal('Save this design', 'The layout, fades, lines, logo, type and layer order are kept. This post’s photo and words are not: each new graphic brings its own.', [
      h('div', { class:'tp-pick' },
        h('label', {}, rNew, h('span', {}, 'Save as a new template', h('small', {}, 'Adds it to Templates. Claude can use it straight away.'))),
        from ? h('label', {}, rUpd, h('span', {}, 'Update default style', h('small', {}, 'Changes “' + from.name + '” for graphics made from now on. Graphics already made stay as they are.'))) : null),
      fields,
      car ? h('div', {}, h('div', { class:'subh' }, 'Also use this design on'),
        h('div', { class:'tp-pick' },
          h('label', {}, sNone, h('span', {}, 'This slide only')),
          car.after ? h('label', {}, sRest, h('span', {}, 'The slides after this one', h('small', {}, car.after + ' slide' + (car.after === 1 ? '' : 's') + ', each keeping its own photo'))) : null,
          car.total > 1 ? h('label', {}, sAll, h('span', {}, 'All slides', h('small', {}, 'Every slide gets this design with its own photo'))) : null)) : null],
      close => [
        car ? h('button', { class:'btn sm', title:'Carry the design to the other slides without saving a template', onclick: async () => {
          const scope = sAll.checked ? 'all' : sRest.checked ? 'rest' : ''; if (!scope) { m.say('Pick which slides first'); return; }
          close(); try { await EMBED_API.restyle(scope); } catch (err) { toast(String(err.message || err)); } } }, 'Apply to slides only') : null,
        h('button', { class:'btn sm primary', onclick: async () => {
          try {
            if (rUpd.checked && from) await tplApi('tpl.save', { id: from.id, name: from.name, description: from.description, data: tplCapture() });
            else {
              if (!name.value.trim()) { m.say('Give the template a name'); name.focus(); return; }
              const j = await tplApi('tpl.save', { name: name.value, description: desc.value, data: tplCapture() });
              S.bg.tpl = { id: j.id, name: name.value.trim() };
            }
            const scope = car && (sAll.checked ? 'all' : sRest.checked ? 'rest' : '');
            close(); await tplLoad(true);
            toast(rUpd.checked && from ? '“' + from.name + '” updated for new graphics' : 'Saved to Templates');
            if (scope) await EMBED_API.restyle(scope);
          } catch (err) { m.say(String(err && err.message || err)); }
        } }, 'Save')].filter(Boolean));
    sync(); setTimeout(() => name.focus(), 0);
  }
  tplLoad();
})();
