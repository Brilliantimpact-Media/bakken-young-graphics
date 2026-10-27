// ---------- Spring Forth: the studio adapter ----------
// What the shared calendar, options, month and Clear modules need to know about this studio.
const STUDIO = {
  slug: 'springforth', name: 'Spring Forth', filePrefix: 'SpringForth',
  // All four come off their own pages. Sky and deep blue were the obvious pair for the first
  // two buckets, but at dot size they are the same colour, so Equipping takes the green from
  // the pushpin on their cork-board quotes instead. ("enroll" also catches "Enrollement".)
  buckets: [
    ['inspir', 'Inspiring Growth', '#1cc1e0'],
    ['equip',  'Equipping',        '#02d594'],
    ['commun', 'Community',        '#ffc000'],
    ['enroll', 'Enrollment',       '#bb8a2d'],
  ],
  bucketTopics: { 'inspiring growth':'values', 'equipping':'philosophy', 'community':'community', 'enrollment':'enroll', 'enrollement':'enroll' },
  // a headline lands on a note card when the page is a bare photo
  applyHeadline(head){
    if (S.template === 'logo' || S.template === 'photo') { S.template = 'note'; templateDefaults(); }
    layout();
    const el = byId('headline');
    if (el) el.text = head;
    else { S.template = 'note'; templateDefaults(); layout(); const e2 = byId('headline'); if (e2) e2.text = head; }
  },
  // blank page: the paper and the wave frame. The photo stays loaded (just not shown on paper)
  // so Undo brings the graphic back whole.
  blank(){
    S.template = 'logo'; S.els = [];
    S.bg.kind = 'paper'; S.bg.ground = 'paper'; S.bg.cells = null; S.bg.dim = 0;
    IMG.src = { kind:'ground', ground:'paper' };
  },
  get frames(){ return FRAMES; },
  specsFor: (p, offered) => specsFor(p, offered),
  buildOption: o => buildOption(o),
  // AI art direction (src/shared/embed.js): the layouts it may choose, the photos it may see,
  // and how its choice becomes one of the specs buildOption already knows how to build
  aiTemplates: ['note', 'headline', 'photo', 'caption', 'duo', 'list', 'quote', 'collage', 'logo', 'illustrated', 'scene'],
  aiGrounds: ['paper', 'sky', 'deep', 'mint', 'cream'],
  // the crayon doodles the art director can use on an illustrated graphic, with what each is about
  aiStickers: () => (STICKERS || []).filter(d => d.themes && !/^badge-|^highlight-/.test(d.file)).map(d => ({ name: d.file.replace('.png', ''), themes: d.themes })),
  aiCandidates: (p, offered) => rankPhotos(p, offered || new Set()).filter(ph => !ph.tags.includes('weak')).slice(0, 16),
  specFromAI: (o, p) => specFromAI(o, p),
};

// One of the art director's options, as a buildOption spec. Anything it can't stand behind
// (a photo layout with no photo, a list without items, a quote that isn't in the caption)
// comes back null and the studio's own options fill in.
function specFromAI(o, p){
  const photos = (o.photoIds || []).map(id => LIB.find(ph => ph.id === id)).filter(Boolean);
  const frame = o.frame === 'none' ? 'none' : (FRAMES.find(f => f.name === o.frame) || null);
  const head = String(o.headline || '').trim();
  const s = { label: 'AI: ' + o.template, template: o.template, frame };
  if (o.ground && COLOR_GROUNDS[o.ground] && !['photo', 'caption', 'logo', 'quote'].includes(o.template)) {
    s.ground = o.ground;
    // the blue waves vanish into a blue page: those get the white footer
    if ((o.ground === 'sky' || o.ground === 'deep') && (!frame || frame === 'none' || frame.style !== 'c')) s.frame = FRAMES.find(f => f.style === 'c') || frame;
  }
  if (o.template === 'headline' || o.template === 'photo') { if (!photos[0] || !head) return null; s.photo = photos[0]; s.headline = head; }
  else if (o.template === 'logo') { if (!photos[0]) return null; s.photo = photos[0]; }
  else if (o.template === 'caption') { if (!photos[0] || !head) return null; Object.assign(s, { template:'photo', photo:photos[0], headline:head, textPos:'bl', frame: FRAMES.find(f => f.name === 'bottom wave') || frame }); }
  else if (o.template === 'duo') {
    const two = photos.filter((ph, i, a) => a.findIndex(x => x.group === ph.group) === i).slice(0, 2);
    if (two.length < 2) return null; s.photos = two; s.headline = head;
    s.stickers = (o.stickers || []).filter(n => IMG.stickers[n]).slice(0, 2);
  }
  else if (o.template === 'collage') { if (photos.length < 4) return null; s.photos = photos.slice(0, 4); s.headline = head; }
  else if (o.template === 'list') { const items = (o.items || []).map(t => String(t).trim()).filter(Boolean).slice(0, 3); if (items.length < 2 || !head) return null; s.items = items; s.headline = head; }
  else if (o.template === 'quote') {
    const q = String(o.quote || '').replace(/^[\s“"]+|[\s”"]+$/g, '');
    if (q.length < 20 || !String(p && p.post || '').includes(q.slice(0, 20))) return null;
    s.quote = '“' + q + '”'; s.attr = 'A Spring Forth parent';
  }
  else if (o.template === 'note') { if (!head) return null; s.headline = head; }
  else if (o.template === 'illustrated') {
    // a note card with themed doodles around it, for posts no photo really shows
    const names = (o.stickers || []).filter(n => IMG.stickers[n]).slice(0, 4);
    if (!head || names.length < 2) return null;
    Object.assign(s, { template: 'note', headline: head, stickers: names, label: 'AI: illustrated' });
  }
  else if (o.template === 'scene') {
    // the torn sky page with the headline in the sky and up to 3 doodles standing on the hills
    if (!head) return null;
    s.headline = head;
    s.stickers = (o.stickers || []).filter(n => IMG.stickers[n]).slice(0, 3);
    if (!frame || frame === 'none' || frame.wave !== 'bottom') s.frame = FRAMES.find(f => f.name === 'white footer');
    delete s.ground;
  }
  else return null;
  // enrollment posts keep their Now Enrolling badge on a full photo
  if (o.template === 'photo' && /enroll/i.test(String(p && p.bucket || ''))) { s.badge = true; s.frame = 'none'; }
  return s;
}

// Words in a post → photo tags (from springforth/library/manifest.json). Earlier tags in each
// row weigh a little more than later ones.
const CONTEXT_TAGS = [
  [/\bmath|number|fraction|multiplic|bad at|mess (?:this |it )?up|mistake|homework|worksheet|study|practice|do it later|procrastinat|struggl|work through|focus|concentrat/, ['schoolwork','focus','math','writing']],
  [/\bread|\bbooks?\b|stor(?:y|ies)|librar|\bdear\b|drop everything/, ['reading','focus']],
  [/\bwrit|journal|essay|spelling/, ['writing','schoolwork']],
  [/monster|hero|courage|brave|grit|growth|mindset|i can\b|persever|resilien|challeng/, ['hero','schoolwork','focus','challenge','growth']],
  [/\bbuil|creat|project|design|cardboard|engineer|invent/, ['building','project','hands-on']],
  [/scien|experiment|discover/, ['science','experiment','hands-on']],
  [/\bart\b|paint|draw|creativ/, ['art','creative']],
  [/chess|strateg|\bgames?\b/, ['chess','games','thinking']],
  [/exhibit|present|showcase|carnival|booth|entrepreneur|business|market/, ['exhibition','presenting','project']],
  [/parent|famil|\bmom|\bdad|at home|grandparent/, ['parents','family']],
  [/communit|together|friend|\bkind(?!\s+of)|help|belong|tribe|village/, ['community','friends','kindness','together']],
  [/outside|outdoor|nature|recess|\bfield\b|\bplay|fresh air|explor/, ['outdoor','play','nature']],
  [/field trip|\btrip\b|adventure|outing/, ['field-trip','fun']],
  [/enroll|\btours?\b|visit|open house|join us|apply|spots|new families/, ['whole-school','welcome','community']],
  [/leader|\blead\b|discussion|socratic|question|circle|debate|voice/, ['discussion','leadership','presenting']],
  [/feedback|encourag|praise/, ['feedback','discussion']],
  [/back to school|new year|welcome|first day|another year|celebrat|wraps? up/, ['celebration','whole-school','smiling']],
  [/sparks|youngest|little ones|kinder/, ['younger']],
  [/\bteens?\b|middle school|older learners/, ['older']],
  [/real.?world|real life|life skill|first aid|cook/, ['real-world','hands-on']],
];
const BUCKET_TAGS = {
  'inspiring growth':['schoolwork','focus','growth','hero'],
  'equipping':['parents','schoolwork','discussion'],
  'community':['community','parents','group','friends'],
  'enrollment':['whole-school','welcome','community','exhibition'],
  'enrollement':['whole-school','welcome','community','exhibition'],
};

function contextWants(p){
  const want = {};
  const add = (tags, w) => tags.forEach((t, i) => { want[t] = (want[t] || 0) + w - i*0.25; });
  const txt = ((p.hook || '') + ' ' + captionBody(p.post)).toLowerCase();
  for (const [re, tags] of CONTEXT_TAGS) if (re.test(txt)) add(tags, 3);
  // a photo idea written for the post (by Claude or by hand) says what the picture should be
  const idea = String(p.photoIdea || '').toLowerCase();
  if (idea) for (const [re, tags] of CONTEXT_TAGS) if (re.test(idea)) add(tags, 5);
  for (const part of String(p.bucket || '').split(/[\/,&]+/)) {
    // an enrollment post is about the school as a whole, whatever its caption mentions
    const key = part.trim().toLowerCase(), tags = BUCKET_TAGS[key];
    if (tags) add(tags, /^enroll/.test(key) ? 4 : 1.5);
  }
  return want;
}
// Best match first, one photo per shoot (no two crops of the same moment). Photos already
// offered for this post sink to the bottom rather than vanish, so a small library never runs dry.
// Words a post and a photo's description share (from library/manifest.json "desc", written by
// looking at each photo): "writing", "cards", "families", "map"... the strongest sign of a match.
const STOP = new Set('a an and the of to in on at for with by from is are be or as it its this that their they them our we you your kids kid child children learners learner students student studio school spring forth academy photo image showing shows show while into over'.split(' '));
// close enough to count as the same thing in a photo
const SYN = { concentrat:'think', focus:'think', thinking:'think', think:'think', hard:'think', draw:'art', paint:'art', craft:'art', color:'art',
  meal:'food', ingredient:'food', recipe:'food', cook:'food', mix:'food', bak:'food', famili:'family', parent:'family', mom:'family', dad:'family',
  read:'book', book:'book', writ:'write', notebook:'write', card:'write', outdoor:'outside', outside:'outside', field:'outside', game:'play', play:'play' };
const words = t => String(t || '').toLowerCase().replace(/[^a-z\s-]/g, ' ').split(/[\s-]+/).filter(w => w.length > 2 && !STOP.has(w)).map(w => w.replace(/(ing|ers|er|es|ies|s)$/, '')).map(w => SYN[w] || w);
function descMatch(p, ph){
  if (!ph.desc) return 0;
  const want = new Set(words([p.photoIdea, p.photoIdea, p.hook, p.title, p.description].join(' ')));
  return words(ph.desc).reduce((n, w) => n + (want.has(w) ? 1 : 0), 0);
}
function rankPhotos(p, offered){
  const want = contextWants(p);
  const scored = LIB.map(ph => {
    let s = 2.5 * descMatch(p, ph);
    for (const t of ph.tags) s += want[t] || 0;
    if (ph.tags.includes('weak')) s -= 4;
    if (photoMem.used[ph.id]) s -= 0.6;
    if (offered.has(ph.id)) s -= 100;
    return { ph, s: s + Math.random()*0.9 };
  }).sort((a, b) => b.s - a.s);
  const seen = new Set(), out = [];
  for (const { ph } of scored) { if (seen.has(ph.group)) continue; seen.add(ph.group); out.push(ph); }
  return out;
}

// A bulleted run in the caption ("- “I’m just bad at math,”") becomes the three-card list,
// headed by the line that introduces it.
function captionList(post){
  const lines = String(post || '').split('\n');
  const first = lines.findIndex(l => /^\s*(?:[-•–*]|\d+[.)])\s+\S/.test(l));
  if (first < 0) return null;
  const items = [];
  for (const l of lines.slice(first)) {
    const m = l.match(/^\s*(?:[-•–*]|\d+[.)])\s+(.+)/);
    if (!m) { if (items.length && l.trim()) break; continue; }
    // drop the sentence glue the caption hangs between bullets: a trailing ", or" / "and" / comma
    const t = m[1].trim().replace(/[,;]?\s+(?:or|and)\s*$/i, '').replace(/[,;]+$/, '').replace(/[,;](”|")$/, '$1');
    if (t.length <= 70) items.push(t);
  }
  if (items.length < 2) return null;
  let head = '';
  for (let i = first - 1; i >= 0 && !head; i--) head = lines[i].trim();
  head = head.length && head.length <= 70 ? head.replace(/[,.:;]?$/, ':') : 'Sound familiar?';
  return { headline: head, items: items.slice(0, 3) };
}
// A parent's words in quotation marks become the cork-board quote.
function captionQuote(post){
  const t = String(post || '');
  const q = (t.match(/[“"]([^”"]{30,260})[”"]/) || [])[1];
  if (!q) return null;
  const leads = /^\s*[“"]/.test(t);
  if (!leads && !/parent|mom|dad|family|our (?:kids|children)|my (?:child|son|daughter)/i.test(t)) return null;
  return { quote: '“' + q.trim() + '”', attr: 'A Spring Forth parent' };
}

// Build one complete graphic into S/IMG and hand back what's needed to put it back later.
async function buildOption(o){
  S.template = o.template === 'duo' ? 'collage' : o.template; S.els = []; S.bg.cells = null;
  if (o.textPos) S.textPos = o.textPos;
  // frame: one of FRAMES below, or 'none' for a bare photo (the badge layout)
  const fr = o.frame && o.frame !== 'none' ? o.frame : null;
  S.waveStyle = fr ? fr.style : 'a';
  S.wave = o.frame === 'none' ? 'none' : fr ? fr.wave : 'both';
  if (o.headline != null && o.template !== 'quote') S.els.push(text('headline', o.headline));
  if (o.template === 'quote') { S.els.push(text('quote', o.quote)); S.els.push(text('attr', o.attr)); }
  if (o.template === 'list') (o.items || []).forEach((t, i) => S.els.push(text('item-' + (i+1), t)));
  if (o.template === 'photo' || o.template === 'logo') {
    S.bg.seed = Math.floor(Math.random()*100000) + 1; S.bg.zoom = 1; S.bg.ox = S.bg.oy = 0;
    IMG.bg = await libImage(o.photo.url); IMG.src = Object.assign({ kind:'lib' }, o.photo); S.bg.kind = 'photo';
  } else if (o.template === 'duo') {
    await makeCollage('all', o.photos, 'duo');
  } else if (o.template === 'collage') {
    await makeCollage('all', o.photos);
  } else {
    await randomBackground(o.template);
  }
  // a page background in one of their colours instead of the paper, when asked (or now and then)
  const plain = S.bg.kind !== 'photo' && S.template !== 'quote';
  if (plain && !o.ground && o.template !== 'logo' && o.template !== 'scene' && Math.random() < 0.3) o.ground = ['mint', 'cream'][Math.floor(Math.random()*2)];
  if (plain && o.ground && COLOR_GROUNDS[o.ground] && o.template !== 'scene') S.bg.ground = o.ground;
  if (o.template === 'scene') { S.wave = 'bottom'; S.waveWas = null; S.els = S.els.filter(e => e.type !== 'wave'); }
  // blue waves vanish into a blue page, so the sky and deep-blue pages always get the white footer
  if (plain && (S.bg.ground === 'sky' || S.bg.ground === 'deep')) { S.waveStyle = 'c'; S.wave = 'bottom'; S.waveWas = null; S.els = S.els.filter(e => e.type !== 'wave'); }
  randomStyle();
  // a card the same colour as the page would vanish into it
  const clash = { mint:['#e5f4ee'], cream:['#f4ede0', '#faece2'], sky:['#00bcd1'] }[S.bg.ground] || [];
  if (clash.includes(S.noteFill)) { S.noteFill = S.bg.ground === 'mint' ? '#f4ede0' : '#e5f4ee'; layout(); }
  if (o.textPos) { S.textPos = o.textPos; layout(); }
  if (o.template === 'headline') { addPhoto(o.photo, await libImage(o.photo.url)); }
  if (o.badge) placeBadge('badge-now-enrolling');
  if (o.stickers && o.stickers.length) (o.template === 'scene' ? placeOnHills : placeStickers)(o.stickers);
  separateLogo();
  return { label: o.label, state: JSON.parse(snapshot()), bg: IMG.bg, src: IMG.src ? clone(IMG.src) : null, thumb: thumb(),
           photos: o.photo ? [o.photo.id] : (o.photos || []).map(x => x.id) };
}

// Doodles around the card: the first one biggest, each lapping a corner of the card, kept off
// the headline and inside the frame.
function placeStickers(names){
  const w = W(), hh = H(), note = byId('note'), head = byId('headline');
  const box = note ? { x:note.x, y:note.y, w:note.w, h:note.h } : { x:w*0.18, y:hh*0.3, w:w*0.64, h:hh*0.38 };
  const top = (waveCeiling(0, 1) + 0.01)*hh, floor = (waveFloor(0, 1) - 0.01)*hh;
  const spots = [[box.x + box.w - w*0.13, box.y + box.h - hh*0.05], [box.x - w*0.08, box.y - hh*0.06],
                 [box.x + box.w - w*0.10, box.y - hh*0.09], [box.x - w*0.07, box.y + box.h - hh*0.07]];
  const hb = head ? bbox(ctx, head) : null;
  names.slice(0, 4).forEach((n, i) => {
    const im = IMG.stickers[n]; if (!im) return;
    const sw = w*(i === 0 ? 0.24 : 0.17), sh = sw*im.naturalHeight/im.naturalWidth;
    let [x, y] = spots[i];
    x = Math.max(w*0.03, Math.min(w*0.97 - sw, x));
    y = Math.max(top, Math.min(floor - sh, y));
    // never on the words: slide up or down past the headline
    if (hb && x < hb.x + hb.w && x + sw > hb.x && y < hb.y + hb.h && y + sh > hb.y)
      y = (y + sh/2 < hb.y + hb.h/2) ? Math.max(top, hb.y - sh - hh*0.01) : Math.min(floor - sh, hb.y + hb.h + hh*0.01);
    S.els.push({ id:'sticker-' + i + '-' + Date.now().toString(36), type:'sticker', name:n, x, y, w:sw, rot:(Math.random() - 0.5)*0.26 });
  });
}

// Doodles standing on the torn page's hills, spread across the page, never up in the sky.
function placeOnHills(names){
  const w = W(), hh = H(), n = names.slice(0, 3);
  const xs = n.length === 1 ? [0.66] : n.length === 2 ? [0.12, 0.64] : [0.06, 0.40, 0.70];
  const ground = Math.min((TORN.hills + 0.19)*hh, (waveFloor(0, 1) - 0.005)*hh), room = ground - (TORN.sky[1] + 0.01)*hh;
  n.forEach((nm, i) => {
    const im = IMG.stickers[nm]; if (!im) return;
    const a = im.naturalHeight/im.naturalWidth;
    const sw = Math.min(w*0.22, room/a), sh = sw*a;
    S.els.push({ id:'sticker-' + i + '-' + Date.now().toString(36), type:'sticker', name:nm, x:xs[i]*w, y:ground - sh, w:sw, rot:(Math.random() - 0.5)*0.16 });
  });
}

// The footer's logo (shield and website together) becomes its own piece, in exactly the same
// spot, so the graphic looks as it always has but the logo can be switched, moved or deleted.
// Where the logo sits in each footer piece (1080 wide), measured from the artwork.
const FOOT_LOGO = { a:{ x:53, y:64, w:571, white:true }, b:{ x:53, y:140, w:571, white:true }, c:{ x:122, y:78, w:836, white:false },
  d:{ x:53, y:100, w:571, white:true } };   // d has no logo of its own: it takes the same spot as a
function separateLogo(){
  const foot = S.els.find(e => e.type === 'wave' && e.part !== 'top' && !e.flip && !e.bare);
  const g = foot && FOOT_LOGO[foot.style || 'a'];
  if (!g || !IMG.waves[(foot.style || 'a') + '-bottom-plain'] || S.els.some(e => e.type === 'logo')) return null;
  const k = foot.w / 1080;
  foot.bare = 'plain';
  const el = logoEl({ id: 'logo-footer', x: foot.x + g.x * k, y: foot.y + g.y * k, w: g.w * k, variant: g.white ? 'footer-white' : 'footer' });
  S.els.push(el);
  return el;
}

// When the footer changes, the logo that sat in it moves with it: into the new footer's own spot,
// white on the blue footers and in colour on the white one. With no footer, that logo goes too.
// A logo someone moved up out of the footer is left where they put it.
function fitFooterLogo(was){
  const logo = S.els.find(e => e.type === 'logo' && /^footer/.test(e.variant || ''));
  if (!logo || (was && logo.y + logo.w * 0.1 < was.y)) return;
  const foot = S.els.find(e => e.type === 'wave' && e.part === 'bottom' && !e.flip);
  if (!foot) { S.els = S.els.filter(e => e !== logo); if (S.sel === logo.id) S.sel = null; return; }
  const g = FOOT_LOGO[foot.style || 'a']; if (!g) return;
  const k = foot.w / 1080;
  Object.assign(logo, { x: foot.x + g.x * k, y: foot.y + g.y * k, w: g.w * k, rot: 0, variant: g.white ? 'footer-white' : 'footer' });
}

// Their posts use several borders, not just the blue wave, so the three options each get a
// different one: never the same twice in a set, and the full blue wave at most once.
const FRAMES = [
  { name:'blue wave',        style:'a', wave:'both',   weight:3 },
  { name:'bottom wave',      style:'a', wave:'bottom', weight:3 },
  { name:'white footer',     style:'c', wave:'bottom', weight:3 },
  { name:'plain wave',       style:'b', wave:'both',   weight:3 },
];
// The options a post gets, best first: what the month batch and the three-option view share.
function specsFor(p, offered){
  const head = headlineFor(p);
  const ranked = rankPhotos(p, offered);
  const list = captionList(p.post), quote = captionQuote(p.post);
  const bucket = String(p.bucket || '').toLowerCase();
  const specs = [];
  if (p.noHead && ranked.length) {
    // x in HOOK TEXT: the picture is the post — full photos in the frame, and a collage
    specs.push({ label:'Photo only', template:'logo', photo:ranked[0] });
    if (ranked[1]) specs.push(/enroll/.test(bucket)
      ? { label:'Enrolling badge', template:'logo', photo:ranked[1], frame:'none', badge:true }
      : { label:'Photo only', template:'logo', photo:ranked[1] });
    if (ranked.length >= 5) specs.push({ label:'Collage', template:'collage', photos:ranked.slice(2, 6) });
    else if (ranked[2]) specs.push({ label:'Photo only', template:'logo', photo:ranked[2] });
  } else if (ranked.length) {
    specs.push({ label:'Photo + headline', template:'headline', headline:head, photo:ranked[0] });
    // enrollment posts get the full photo with their Now Enrolling badge
    if (ranked[1]) specs.push(/enroll/.test(bucket)
      ? { label:'Enrolling badge', template:'photo', headline:head, photo:ranked[1], frame:'none', badge:true }
      : { label:'Full photo', template:'photo', headline:head, photo:ranked[1] });
  }
  if (p.noHead) { /* no writing on the page, so no list, quote or note card */ }
  else if (list) specs.push({ label:'List card', template:'list', headline:list.headline, items:list.items });
  else if (quote) specs.push({ label:'Parent quote', template:'quote', quote:quote.quote, attr:quote.attr });
  else if (/community|enroll/.test(bucket) && ranked.length >= 5) specs.push({ label:'Collage', template:'collage', headline:head, photos:ranked.slice(2, 6) });
  else specs.push({ label:'Note card', template:'note', headline:head });
  if (!p.noHead && specs.length < 3 && ranked[2]) specs.splice(1, 0, { label:'Photo + headline', template:'headline', headline:head, photo:ranked[2] });
  return specs;
}

