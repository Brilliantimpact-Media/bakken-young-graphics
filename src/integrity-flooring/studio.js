// ---------- Integrity Flooring: the studio adapter ----------
// What the shared calendar, options, month and Clear modules need to know about this studio.
// The category colours come off their posts: the deep red, the warm grey of their review text,
// and the oak and walnut of the floors themselves, since red is their only brand colour.
const STUDIO = {
  slug: 'integrity-flooring', name: 'Integrity Flooring', filePrefix: 'IntegrityFlooring',
  // the looks a graphic can be built in (clients.js lists the same ones for the dashboard)
  styles: ['classic', 'reveal', 'gallery'],
  // The team's own templates (templates.json and the ones they save) lead generation: the older
  // looks above are only used when one of them is picked by name. A few layouts no template
  // replaces stay on offer beside them.
  preferTemplates: true,
  keepWithTemplates: ['quote', 'collage'],
  // Johnathan doesn't like the tilted before photo over the after (November 2026): it stays
  // under Older looks for anyone who picks it, but the new direction never offers it
  dropWithTemplates: ['beforeafter'],
  // the same template serves both businesses: only the logo changes
  brandVariant(v, brand){
    const white = /-white$/.test(v) ? '-white' : '', base = String(v).replace('-white', '');
    if (base === 'footer') return v;
    return (brand === 'larrys' ? 'mark' : base === 'mark' ? 'wordmark' : base) + white;
  },
  templateRules: 'Give three different options, each with a real photo that shows what the caption and image idea describe. The floor is the point of every graphic: choose the layout that keeps it most visible, and never add decoration. ' +
    'Follow each saved template’s own description of when to use it. As a guide: when the photo tells the story by itself (a finished job, a transformation, an install), use a template with no words. ' +
    'Use a statement headline template only for promotional, brand or service messages where strong copy helps, and write its headline as WORD / supporting phrase. ' +
    'When the top of the photo is busy (ceiling, walls, windows, furniture) and pulls attention from the floor, prefer a template with a white fade at the top. ' +
    'Make the three options three different templates, and do not lean on the same one for every post. ' +
    'Use quote only when the caption contains a real review, copied exactly. ' +
    'Never show a before or during photo as if it were a finished floor. Headlines must be true to the hook and caption: never add facts, materials or products that are not in them.',
  carouselRules: 'Design the carousel slide by slide. Give one option (it is used only as a fallback), then for each slide: the photo that best fits it, a template, and a headline. ' +
    'Not every slide needs words. For a project showcase, introduce it on the first slide with a statement headline template (headline written as WORD / supporting phrase), ' +
    'then let the remaining slides show the photography with templates that have no words (leave their headline empty), varying the template from slide to slide. ' +
    'Give a later slide a headline only when the slide makes a separate point the photo cannot. Every slide needs a visibly different moment: never two near-identical shots or two crops of the same scene.',
  // a photo swapped in on a carousel slide has to reach Gallery's photo piece too
  photoChanged(){ if (S.style === 'gallery') layout(); },
  // what an option is called in the list: its look, then its layout
  optionLabel: o => ({ classic:'Canva', reveal:'Reveal', gallery:'Gallery' })[o.style || S.style || 'classic'] + ': ' +
    ({ band:'photo + line', headline:'photo + line', photo:'big word', stage:'labelled photo', beforeafter:'before + after', quote:'review', list:'checklist', collage:'grid', note:'card', logo:'photo only' })[o.template],
  photoTemplates: ['band', 'stage', 'beforeafter', 'quote', 'list'],
  buckets: [
    // none red or yellow: on the calendar those mean Integrity and Larry's
    ['transform', 'Transformations',     '#2f5f9a'],
    ['product',   'Products & Showroom', '#9a6a2f'],
    ['expert',    'Expert Tips',         '#5c4b55'],
    ['review',    'Reviews & Trust',     '#3f7d4e'],
    ['estimate',  'Free Estimates',      '#6a4fa3'],
    ['commun',    'Team & Community',    '#2c7a74'],
  ],
  bucketTopics: { 'transformations':'transform', 'products & showroom':'showroom', 'expert tips':'tips', 'reviews & trust':'promise', 'free estimates':'estimate', 'team & community':'thanks' },
  // a headline needs a layout that has room for one
  applyHeadline(head, p){
    if (p) S.brand = brandOf(p);
    if (S.template === 'logo') { S.template = 'band'; templateDefaults(); }
    layout();
    const el = byId('headline');
    if (el) el.text = head;
    else { S.template = 'note'; templateDefaults(); S.els.push(text('headline', head)); }
    layout();
  },
  // blank page: their oak floor with the thank-you card. The photo stays loaded (just not shown)
  // so Undo brings the graphic back whole.
  blank(){
    S.template = 'note'; S.els = [];
    S.bg.kind = 'paper'; S.bg.ground = 'paper'; S.bg.cells = null; S.bg.dim = 0;
    IMG.src = { kind:'ground', ground:'paper' };
    templateDefaults();
  },
  get frames(){ return FRAMES; },
  specsFor: (p, offered) => specsFor(p, offered),
  buildOption: o => buildOption(o),
  // AI art direction (src/shared/embed.js): the layouts it may choose, what each one is, the
  // photos it may see, and how its choice becomes one of the specs buildOption can build
  aiTemplates: ['band', 'headline', 'photo', 'stage', 'beforeafter', 'quote', 'list', 'collage', 'note', 'logo'],
  aiHints: {
    band: 'a full photo with a red band at the foot carrying the headline in white capitals, under the Larry’s logo; their go-to for products, the showroom and offers',
    headline: 'a full photo under a red band at the top with the headline in white capitals; for promotions and seasonal offers, and the layout for carousels',
    photo: 'a huge one or two word headline in red over a white fade at the top of a full photo, with the Integrity logo on a red footer; for bold statements (the first word is the huge one, put the rest in the second line)',
    stage: 'one full photo labelled Before, During or After in big white italics; for a single step of a job',
    beforeafter: 'the signature post: a full After photo with the Before photo tilted over its corner, both labelled; the first choice for any finished job. List the after photo first, then the before photo from the same job',
    quote: 'a five star customer review on a white panel over a floor photo; only when the caption contains a real review, copied exactly',
    list: 'a headline on a red band and exactly three short check marked lines (at most 8 words each) over a photo; for promises, tips or steps',
    collage: 'four photos in a grid; for showing several moments of one job, or several rooms',
    note: 'a white thank-you card on their oak floor with a short message; for thank-yous and holidays, when no photo fits',
    logo: 'one full photo with the logo and no words; for photo-only posts',
  },
  aiRules: 'Give three different options, each with a real photo that shows what the caption and image idea describe, unless a thank-you or holiday note suits the post better. ' +
    'For any finished job use beforeafter, with the before and after photos from the same job (their file names and tags say which job and which stage). Never show a before or during photo as if it were a finished floor. ' +
    'Headlines: at most 7 words, short enough to read on a phone, true to the hook and caption; you may tighten the hook but never change its meaning or add facts.',
  aiBrandNote: 'Their feed is two businesses: Integrity Flooring (hardwood refinishing and installs) and Larry’s Floor Covering, a division of Integrity Flooring (the Stillwater showroom: carpet, LVP, laminate, countertops). The right logos are added for you from the post’s hashtags, so pick a layout and photos that suit that business.',
  aiStickers: () => [],
  // the Branding panel: every frame piece here is plain, and logos are added on their own
  logoNames: { lockup:'Integrity', wordmark:'Integrity + tagline', mark:'Larry’s', footer:'Division tag' },
  // posts are one business each, so the Brand switch offers no "both"

  borderPicks: [
    { style:'a', part:'bottom', bare:'', name:'Dark fade', dark:true },
    { style:'b', part:'bottom', bare:'', name:'Red band', dark:true },
    { style:'d', part:'bottom', bare:'', name:'Light fade', dark:true },
    { style:'d', part:'top', bare:'', name:'Red top band', dark:true },
    { style:'c', part:'top', bare:'', name:'White fade at the top', dark:true },
    { style:'a', part:'top', bare:'', name:'Thin red rule', dark:true },
  ],
  aiCandidates: (p, offered) => {
    const ranked = rankPhotos(p, offered || new Set()).filter(ph => !ph.tags.includes('weak') && ph.pick !== false && (!ph.brand || ph.brand === brandOf(p)));
    // a post about a job needs both halves of it in front of the art director, first in line
    const pair = wantsPair(p) && pickJob(p, offered || new Set());
    const lead = pair ? [pair.after, pair.before] : [];
    return lead.concat(ranked.filter(ph => !lead.includes(ph))).slice(0, 16);
  },
  specFromAI: (o, p) => specFromAI(o, p),
};

// One of the art director's options, as a buildOption spec. Anything it can't stand behind
// (a photo layout with no photo, a quote that isn't in the caption) comes back null and the
// studio's own options fill in.
function specFromAI(o, p){
  const photos = (o.photoIds || []).map(id => LIB.find(ph => ph.id === id)).filter(Boolean);
  const head = String(o.headline || '').trim();
  const s = { label:'AI: ' + o.template, template:o.template, brand:brandOf(p), kicker:kickerFor(p), hook:head };
  const hero = photos.find(ph => ph.stage !== 'before') || photos[0];
  if (o.template === 'band' || o.template === 'headline' || o.template === 'photo') {
    if (!hero || !head) return null;
    s.photo = hero; s.headline = head;
    if (o.template === 'photo' && (S.style || 'classic') === 'classic') { const w = head.split(/\s+/); s.headline = w[0]; s.sub = w.slice(1).join(' '); }
  }
  else if (o.template === 'stage') {
    if (!photos[0]) return null;
    s.photo = photos[0]; s.headline = photos[0].stage ? photos[0].stage[0].toUpperCase() + photos[0].stage.slice(1) : (head || 'After');
  }
  else if (o.template === 'logo') { if (!hero) return null; s.photo = hero; }
  else if (o.template === 'beforeafter') {
    const after = photos.find(ph => ph.stage === 'after');
    const before = after && (photos.find(ph => ph.stage === 'before' && ph.project === after.project) || LIB.find(ph => ph.stage === 'before' && ph.project === after.project));
    if (!after || !before) return null;
    s.photo = after; s.before = before;
  }
  else if (o.template === 'collage') { if (photos.length < 4) return null; s.photos = photos.slice(0, 4); s.headline = head; }
  else if (o.template === 'list') {
    const items = (o.items || []).map(t => String(t).trim()).filter(Boolean).slice(0, 3);
    if (items.length < 2 || !head || !hero) return null;
    s.items = items; s.headline = head; s.photo = hero;
  }
  else if (o.template === 'quote') {
    const q = String(o.quote || '').replace(/^[\s“"]+|[\s”"]+$/g, '');
    if (q.length < 20 || !String(p && p.post || '').includes(q.slice(0, 20)) || !hero) return null;
    s.quote = '“' + q + '”'; s.attr = (captionQuote(p.post) || {}).attr || '- A happy customer'; s.photo = hero;
  }
  else if (o.template === 'note') { if (!head) return null; s.headline = head; }
  else return null;
  return s;
}

// Which business a post is for: one of them, never both, until they merge in March 2027.
function brandOf(p){
  // the calendar sets every post's business; the words only decide for a post without one
  if (p && (p.brand === 'integrity' || p.brand === 'larrys')) return p.brand;
  const t = [p && p.post, p && p.hook, p && p.title].join(' ');
  const li = /#Larrys/i.test(t), it = /#Integrity(?:Flooring)?\b/i.test(t);
  if (li && !it) return 'larrys';
  if (it) return 'integrity';
  if (/larry[’']s/i.test(t)) return 'larrys';
  return /products/i.test(String(p && p.bucket || '')) ? 'larrys' : 'integrity';
}

// Words in a post → photo tags (from integrity-flooring/library/manifest.json). Earlier tags in
// each row weigh a little more than later ones.
const CONTEXT_TAGS = [
  [/\bhardwood|wood floor|\boak\b|maple|hickory|refinish|sand(?:ing|ed)?\b|stain/, ['hardwood','refinish','oak','maple']],
  [/\bcarpet|\bcozy|plush|\bsoft\b/, ['carpet','bedroom','stairs']],
  [/\blvp\b|luxury vinyl|\bvinyl\b|waterproof|laminate/, ['lvp','vinyl','samples']],
  [/\bpets?\b|\bdogs?\b|\bkids\b|muddy|high.traffic|busy (?:home|family|entry)/, ['lvp','vinyl','carpet']],
  [/gaps?\b|cracks?\b|water damage|cupping|lacing|laced/, ['worn','hardwood','refinish']],
  [/stair|\bsteps?\b|runner/, ['stairs']],
  [/kitchen|countertop|corian|cambria|quartz/, ['countertop','kitchen']],
  [/showroom|sample|stop (?:in|by)|come by|visit|store|inspir/, ['showroom','samples','displays','store']],
  [/commercial|\bbar\b|restaurant|business|hoggpen/, ['commercial','bar']],
  [/rustic|reclaimed|plank|character/, ['rustic','plank']],
  [/\bdark\b|\bdeep\b|espresso|walnut/, ['dark','stain']],
  [/\bclean|\bcare\b|spill|sweep|\bmop\b|maintain/, ['cleaner','product']],
  [/\bcrew|\bteam|technician|hiring|join|wolfgang|meet\b|craftsm/, ['team','crew']],
  [/customer|estimate|consult|help you choose|design/, ['team','showroom','customer']],
  [/before\b|old floor|worn|tired|damage|scratch/, ['before','worn']],
  [/during|process|behind the scenes|in progress|sanding|coat/, ['during','crew','sanding','finish']],
  [/after\b|finished|transform|new floor|reveal/, ['after']],
  [/thanksgiving/, ['thanksgiving','holiday']],
];
const BUCKET_TAGS = {
  'transformations':['after','hardwood','refinish'],
  'products & showroom':['showroom','samples','product'],
  'reviews & trust':['after','hardwood'],
  'expert tips':['after','hardwood'],
  'free estimates':['after','hardwood','refinish'],
  'team & community':['team','crew'],
};
function contextWants(p){
  const want = {};
  const add = (tags, w) => tags.forEach((t, i) => { want[t] = (want[t] || 0) + w - i*0.25; });
  const txt = ((p.hook || '') + ' ' + captionBody(p.post)).toLowerCase();
  for (const [re, tags] of CONTEXT_TAGS) if (re.test(txt)) add(tags, 3);
  // a photo idea written for the post (by Claude or by hand) says what the picture should be
  const idea = String(p.photoIdea || '').toLowerCase();
  if (idea) for (const [re, tags] of CONTEXT_TAGS) if (re.test(idea)) add(tags, 5);
  const tags = BUCKET_TAGS[String(p.bucket || '').trim().toLowerCase()];
  if (tags) add(tags, 1.5);
  // each business shows its own kind of floor unless the words above say otherwise
  add(brandOf(p) === 'larrys' ? ['carpet','lvp','showroom','vinyl','countertop'] : ['hardwood','refinish'], 1.5);
  return want;
}
// Words a post and a photo's description share: the strongest sign of a match.
const STOP = new Set('a an and the of to in on at for with by from is are be or as it its this that their they them our we you your new floor floors flooring integrity larry photo image showing shows show same room'.split(' '));
const words = t => String(t || '').toLowerCase().replace(/[^a-z\s-]/g, ' ').split(/[\s-]+/).filter(w => w.length > 2 && !STOP.has(w)).map(w => w.replace(/(ing|ers|er|es|s)$/, ''));
function descMatch(p, ph){
  if (!ph.desc) return 0;
  const want = new Set(words([p.photoIdea, p.photoIdea, p.hook, p.title, p.description].join(' ')));
  return words(ph.desc).reduce((n, w) => n + (want.has(w) ? 1 : 0), 0);
}
// Best match first, one photo per shot. Photos already offered sink to the bottom rather than
// vanish, and a before or mid-job photo only comes up when the post asks for one.
function rankPhotos(p, offered){
  const want = contextWants(p);
  const scored = LIB.map(ph => {
    let s = 2.5 * descMatch(p, ph);
    for (const t of ph.tags) s += want[t] || 0;
    if (ph.tags.includes('weak')) s -= 4;
    if ((ph.stage === 'before' || ph.stage === 'during') && !want[ph.stage]) s -= 6;
    if (photoMem.used[ph.id]) s -= 0.6;
    if (offered.has(ph.id)) s -= 100;
    // once the team has sorted the library into verified folders and switched the rule on (Photo
    // library, Folders): a business only gets photos from its own folders, and unsorted ones wait
    if (ph.pick === false) s -= 1000;
    if (ph.brand && ph.brand !== brandOf(p)) s -= 1000;
    return { ph, s: s + Math.random()*0.9 };
  }).sort((a, b) => b.s - a.s);
  const seen = new Set(), out = [];
  for (const { ph } of scored) { if (seen.has(ph.group)) continue; seen.add(ph.group); out.push(ph); }
  return out;
}
const wantsPair = p => /transform/i.test(String(p.bucket || '')) || /\bbefore\b|\bafter\b|transform|refinish/i.test((p.hook || '') + ' ' + (p.post || '') + ' ' + (p.photoIdea || ''));
// The job that best fits the post: the best-ranked after photo with a before from its project.
function pickJob(p, offered){
  for (const ph of rankPhotos(p, offered)) {
    if (ph.stage !== 'after' || offered.has(ph.id)) continue;
    const before = LIB.filter(b => b.stage === 'before' && b.project === ph.project && !b.tags.includes('weak') && !offered.has(b.id));
    if (before.length) return { after:ph, before:before[Math.floor(Math.random()*before.length)] };
  }
  return null;
}

// A run of bullets in the caption becomes the check-marked list, headed by the line above it.
function captionList(post){
  const lines = String(post || '').split('\n');
  const first = lines.findIndex(l => /^\s*(?:[-•–*✅✔]|\d+[.)])\s*\S/.test(l));
  if (first < 0) return null;
  const items = [];
  for (const l of lines.slice(first)) {
    const m = l.match(/^\s*(?:[-•–*✅✔]|\d+[.)])\s*(.+)/);
    if (!m) { if (items.length && l.trim()) break; continue; }
    const t = m[1].trim().replace(/[,;]+$/, '');
    if (t.length <= 60) items.push(t);
  }
  if (items.length < 2) return null;
  let head = '';
  for (let i = first - 1; i >= 0 && !head; i--) head = lines[i].trim();
  return { headline: head.length && head.length <= 50 ? head.replace(/[,.:;]?$/, '') : 'Flooring made easy', items: items.slice(0, 3) };
}
// A customer's words in quotation marks become the five star review.
function captionQuote(post){
  const t = String(post || '');
  const m = t.match(/[“"]([^”"]{30,420})[”"]\s*(?:\n|\s)*[-–—]?\s*([A-Z][\w.]*(?: [A-Z][\w.]*)?)?/);
  if (!m) return null;
  if (!/^\s*[“"]|review|customer|★|⭐|five star|5 star|homeowner/i.test(t)) return null;
  return { quote: '“' + m[1].trim() + '”', attr: m[2] ? '- ' + m[2] : '- A happy customer' };
}

// Build one complete graphic into S/IMG and hand back what's needed to put it back later.
async function buildOption(o){
  S.template = o.template; S.els = []; S.bg.cells = null; S.frameFor = null; S.logoOff = null; S.brand = o.brand || 'integrity'; S.style = o.style || S.style || 'classic'; S.bg.zoom = 1; S.bg.ox = S.bg.oy = 0;
  const modern = S.style !== 'classic';
  // the newer looks lead every graphic with a real line: the post's hook on a before and after,
  // and the review's own punchline on a review
  const line = o.template === 'quote' ? (modern ? pullLine(o.quote) || o.hook : null) : modern && o.template === 'beforeafter' ? o.hook || o.headline : o.headline;
  if (line != null) S.els.push(text('headline', line));
  if (o.sub) S.els.push(text('sub', o.sub));
  if (modern && o.kicker) S.els.push(text('num-2', o.kicker));
  if (o.template === 'quote') { S.els.push(text('quote', o.quote)); S.els.push(text('attr', o.attr)); }
  if (o.template === 'list') (o.items || []).forEach((t, i) => S.els.push(text('item-' + (i+1), t)));
  if (o.template === 'collage') await makeCollage('all', o.photos);
  else if (o.photo) await setBackgroundPhoto(o.photo);
  else await randomBackground(o.template);
  templateDefaults();
  // a photo-only post can run under either name; with no words, only the footers suit it
  if (o.template === 'logo' && o.frame && o.frame.style && o.frame.style !== 'b') { S.waveStyle = o.frame.style; S.wave = 'bottom'; }
  if (o.template === 'beforeafter') addPhoto(o.before, await libImage(o.before.url));
  layout();
  return { label: o.label, state: JSON.parse(snapshot()), bg: IMG.bg, src: IMG.src ? clone(IMG.src) : null, thumb: thumb(),
           photos: (o.photo ? [o.photo.id] : (o.photos || []).map(x => x.id)).concat(o.before ? [o.before.id] : []) };
}
// Logos here are always their own pieces, so there's nothing to split out of the footer art.
function separateLogo(){ return null; }
// The review's shortest full sentence, when it's short enough to be the headline.
function pullLine(q){
  const parts = String(q || '').replace(/[“”"]/g, '').split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(s => s && s.split(/\s+/).length <= 7 && s.split(/\s+/).length >= 2);
  return parts.sort((a, b) => a.length - b.length)[0] || '';
}
// Gallery's small label: what the post is about, from its own words.
function kickerFor(p){
  const t = [p.hook, p.post, p.photoIdea].join(' ').toLowerCase();
  return /countertop/.test(t) ? 'Countertops' : /\blvp\b|luxury vinyl/.test(t) ? 'Luxury vinyl' : /laminate/.test(t) ? 'Laminate' : /carpet/.test(t) ? 'Carpet'
    : /refinish/.test(t) ? 'Refinish' : /hardwood/.test(t) ? 'Hardwood' : '';
}
function fitFooterLogo(){}

// The frames a post can wear. Each layout has its own (TEMPLATE_FRAME); these are the choices
// for a plain photo, and what the Branding panel offers.
const FRAMES = [
  { name:'Integrity footer', style:'a', wave:'both', weight:3 },
  { name:'Larrys header',    style:'b', wave:'both', weight:2 },
  { name:'Integrity red footer', style:'c', wave:'both', weight:2 },
  { name:'Larrys footer',    style:'d', wave:'both', weight:1 },
];
// The options a post gets, best first: what the month batch and the three-option view share.
function specsFor(p, offered){
  const head = headlineFor(p);
  const ranked = rankPhotos(p, offered);
  const list = captionList(p.post), quote = captionQuote(p.post);
  const job = wantsPair(p) ? pickJob(p, offered) : null;
  const specs = [], brand = brandOf(p);
  if (p.noHead && ranked.length) {
    if (job) specs.push({ label:'Before + after', template:'beforeafter', photo:job.after, before:job.before, headline:'After', hook:head });
    specs.push({ label:'Photo only', template:'logo', photo:ranked[0] });
    if (ranked[1]) specs.push({ label:'Photo only', template:'logo', photo:ranked[1], frame:FRAMES[3] });
    if (ranked.length >= 6) specs.push({ label:'Collage', template:'collage', photos:ranked.slice(2, 6) });
    return specs.map(s => Object.assign(s, { brand, kicker:kickerFor(p), hook:s.hook || head }));
  }
  if (quote && ranked[0]) specs.push({ label:'Five star review', template:'quote', quote:quote.quote, attr:quote.attr, photo:ranked[0] });
  if (job) specs.push({ label:'Before + after', template:'beforeafter', photo:job.after, before:job.before, headline:'After', hook:head });
  if (list && ranked[0]) specs.push({ label:'Checklist', template:'list', headline:list.headline, items:list.items, photo:ranked[0] });
  if (ranked[0]) specs.push({ label:'Red band', template:'band', headline:head, photo:ranked[0] });
  if (ranked[1]) specs.push({ label:'Top band', template:'headline', headline:head, photo:ranked[1] });
  if (job) specs.push({ label:'After photo', template:'stage', headline:'After', photo:job.after });
  if (specs.length < 3) specs.push({ label:'Card', template:'note', headline:head });
  return specs.slice(0, 4).map(s => Object.assign(s, { brand, kicker:kickerFor(p), hook:s.hook || head }));
}
