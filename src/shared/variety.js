// ---------- template variety across the calendar (shared) ----------
// A studio whose adapter has STUDIO.templateLook turns through its looks (the page a template is
// on) instead of designing every post as if it were the only one. Before a graphic is generated,
// the looks on the posts nearest to it by date are worked out, and only the looks that have rested
// longest are offered: to the art director, and to the studio's own options when AI is off.
// A carousel stays in one look from its cover to its last slide.
const VARIETY = { nearby: [], made: new Map() };
const VARIETY_DAYS = 60;          // a look not seen for this long counts as never used
const varietyOn = () => !!STUDIO.templateLook && tplPreferred() && tplActive().length > 1;
const tplLook = t => STUDIO.templateLook(t) || t.id;
const tplHas = (t, role) => [].concat((t.data && t.data.role) || []).includes(role);
const tplIdOf = design => ((((design || {}).state || {}).bg || {}).tpl || {}).id || '';

// The dashboard sends what's on the posts it has open; the gallery knows the other months.
function varietyContext(msg){
  if (Array.isArray(msg.nearby)) { VARIETY.nearby = msg.nearby; VARIETY.made.clear(); }
}
function varietyMade(post, built){
  const ids = (built || []).map(b => tplIdOf(b)).filter(Boolean);
  if (post && post.id && ids.length) VARIETY.made.set(post.id, { postId: post.id, iso: post.iso, ids });
}
// every other post with a graphic: its date and its templates
function varietyOthers(){
  const by = new Map();
  for (const it of (typeof GALLERY !== 'undefined' && GALLERY.items) || []) {
    if (!it.tpl || !it.postId) continue;
    const had = by.get(it.postId) || { postId: it.postId, iso: it.date, ids: [] };
    had.ids.push(it.tpl); by.set(it.postId, had);
  }
  for (const n of VARIETY.nearby) if (n && n.postId) by.set(n.postId, n);
  for (const n of VARIETY.made.values()) by.set(n.postId, n);
  return [...by.values()];
}
const varietyDay = iso => { const [y, m, d] = String(iso || '').split('-').map(Number); return Date.UTC(y || 2000, (m || 1) - 1, d || 1) / 864e5; };
// Days to the nearest other post wearing each look (or using each template); the post's own
// graphic counts as the nearest of all, so generating again brings a different look.
function varietyGaps(post, keyOf){
  const at = varietyDay(post.iso), gaps = new Map();
  const own = [tplIdOf(post.design)].concat((post.slideGraphics || []).map(g => tplIdOf(g && g.design)));
  const note = (id, gap) => { const t = tplById(id); if (!t) return; const k = keyOf(t); if (!gaps.has(k) || gap < gaps.get(k)) gaps.set(k, gap); };
  for (const o of varietyOthers()) {
    if (o.postId === post.id) { own.push(...o.ids); continue; }
    const gap = Math.abs(varietyDay(o.iso) - at);
    if (gap < VARIETY_DAYS) (o.ids || []).forEach(id => note(id, gap));
  }
  own.filter(Boolean).forEach(id => note(id, -1));
  return k => gaps.has(k) ? gaps.get(k) : Infinity;
}
// a steady shuffle, so equal choices differ from post to post but not from one try to the next
const varietyMix = s => { let n = 7; for (const c of String(s)) n = (n * 31 + c.charCodeAt(0)) >>> 0; return n; };

const varietyQuote = p => /[“"][^”"]{30,320}[”"]/.test(String(p.post || ''));
// Could this template carry this post? ai: whether the art director is there to write its words
function varietyFits(t, post, ai){
  const s = (t.data && t.data.slots) || {}, photos = (typeof LIB !== 'undefined' ? LIB : []).length;
  if (s.photos > photos) return false;
  if (STUDIO.templateFits && !STUDIO.templateFits(t, post)) return false;
  if (post.format === 'carousel') return !!s.headline && !s.quote && !s.items;
  if (t.data.slideOnly || tplHas(t, 'closing')) return false;
  if (s.quote && !varietyQuote(post)) return false;
  if (post.noHead) return !s.headline;
  return ai || t.data.fallback !== false;
}
// The templates to offer this post, rested looks only, most rested first; null leaves it as it was.
function tplOffer(post, ai){
  if (!varietyOn()) return null;
  const all = tplActive().filter(t => varietyFits(t, post, ai)), by = new Map();
  all.forEach(t => { const k = tplLook(t); if (!by.has(k)) by.set(k, []); by.get(k).push(t); });
  // a carousel needs a look with a cover and a slide that holds each point's own text
  if (post.format === 'carousel') for (const [k, l] of by) if (!l.some(t => tplHas(t, 'cover')) || !l.some(t => tplHas(t, 'point'))) by.delete(k);
  if (by.size < 2) return null;
  const look = varietyGaps(post, tplLook), tpl = varietyGaps(post, t => t.id);
  const order = [...by.keys()].sort((a, b) => (look(b) === look(a) ? varietyMix(post.id + a) - varietyMix(post.id + b) : look(b) - look(a)));
  const unseen = order.filter(k => look(k) === Infinity);
  // looks the nearby posts don't have at all come before any of theirs, even when only one is left
  const n = unseen.length || Math.max(1, Math.min(2, order.length - 1));
  const list = k => by.get(k).slice().sort((a, b) => (tpl(b.id) === tpl(a.id) ? 0 : tpl(b.id) - tpl(a.id)));
  let looks = order.slice(0, n);
  // a static post is offered three different templates, so there's always something that suits it
  while (post.format !== 'carousel' && looks.length < order.length - 1 && looks.reduce((m, k) => m + by.get(k).length, 0) < 3) looks = order.slice(0, looks.length + 1);
  return { looks, templates: looks.flatMap(list) };
}
// The art director's rules for this post: the studio's own, plus which looks are resting.
function varietyRules(post, offer, rules){
  if (!offer) return rules || '';
  if (post.format === 'carousel') return STUDIO.carouselRulesFor ? STUDIO.carouselRulesFor(offer.looks) : rules || '';
  return (rules || '') + ' Only looks the nearby posts have not used are listed, so the feed keeps changing. Each option must be on a different kind of page where the list allows it, and the first option is the one that will be used: choose it for how well its page suits this post, not because it is the safest.';
}
// The art director's options with a different look first each time, in its own order otherwise
function varietySpread(specs){
  if (!varietyOn()) return specs;
  const seen = new Set(), first = [], later = [];
  specs.forEach(s => { const t = s.tpl && tplById(s.tpl), k = t ? tplLook(t) : ''; if (!k || seen.has(k)) later.push(s); else { seen.add(k); first.push(s); } });
  return first.concat(later);
}
// One carousel's templates: the art director's own picks when they keep to one offered look,
// and that look's cover and point slides for any that don't.
function varietyCarousel(post, ai){
  const offer = tplOffer(post, true);
  if (!offer) return null;
  const aiT = i => ai[i] && /^tpl:/.test(String(ai[i].template || '')) ? tplById(ai[i].template.slice(4)) : null;
  const cover = aiT(0), k = cover && offer.looks.includes(tplLook(cover)) ? tplLook(cover) : offer.looks[0];
  const set = offer.templates.filter(t => tplLook(t) === k);
  const covers = set.filter(t => tplHas(t, 'cover')), points = set.filter(t => tplHas(t, 'point') && !t.data.numbered), closing = set.filter(t => tplHas(t, 'closing'));
  return (i, slide, n) => {
    if (i === 0) return covers.includes(cover) ? cover : covers[0];
    const last = i === n - 1 && /comment|share|tag|your turn|next step|let us know|tell us/i.test((slide.title || '') + ' ' + (slide.text || ''));
    // a numbered slide is for a one word label; a phrase goes on the look's other slide
    const phrase = String((ai[i] || {}).headline || slide.title || '').trim().split(/\s+/).length > 2;
    const a = aiT(i) && aiT(i).data.numbered && phrase && points.length ? null : aiT(i);
    if (a && set.includes(a) && (tplHas(a, 'point') || (last && tplHas(a, 'closing')))) return a;
    if (last && closing.length) return closing[0];
    const ps = points.length ? points : set.filter(t => tplHas(t, 'point'));
    return ps[(i - 1) % ps.length];
  };
}
// with AI off, or when its options run out: the studio's template options in the same rotation
if (STUDIO.specsFor) {
  const base = STUDIO.specsFor;
  STUDIO.specsFor = function(p, offered){
    const own = base(p, offered), offer = p && p.format !== 'carousel' ? tplOffer(p, false) : null;
    if (!offer) return own;
    const head = p.noHead ? '' : (p.hook || ''), photos = own.flatMap(s => [s.photo].concat(s.photos || [])).filter((ph, i, l) => ph && l.indexOf(ph) === i);
    if (!head && offer.templates.some(t => (t.data.slots || {}).headline)) return own;
    const mine = varietySpread(offer.templates.map(t => tplSpec(t, p, photos, head))).slice(0, 3);
    return mine.length ? mine.concat(own.filter(s => !s.tpl)) : own;
  };
}
