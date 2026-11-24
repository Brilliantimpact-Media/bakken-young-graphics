// ---------- Brilliant Impact: the studio adapter ----------
// What the shared calendar, options, month and Clear modules need to know about this studio.
// Their graphics are words first: grey capitals with a purple marker accent on their low-poly
// pages, serif quotes on soft gradients, and tips carousels. Photos are used when the team adds
// them, but no layout here depends on one.
const STUDIO = {
  slug: 'brilliant-impact', name: 'Brilliant Impact', filePrefix: 'BrilliantImpact',
  // most of their posts have no photo, so art direction runs with or without one
  wordsFirst: true,
  // the starter templates (brilliant-impact/templates.json, from their Canva designs) and any the
  // team saves lead generation; the coded layouts below stay as the fallback
  preferTemplates: true,
  keepWithTemplates: [],
  // a carousel slide's own text fills a template's second line
  slideTextSub: true,
  // a template's lines sit together until someone drags one; then each is its own text box
  looseStacks: true,
  // Each page is a look. Generation turns through them, so posts near each other on the calendar
  // are never on the same one (src/shared/variety.js).
  templateLook: t => { const bg = (t.data.state || {}).bg || {}; return bg.kind === 'photo' ? 'photo' : ({ 'lowpoly-band':'lowpoly', 'grain-lines':'grain' })[bg.ground] || bg.ground; },
  templateFits(t, p){
    const words = [p.title, p.hook, p.description, p.post].join(' ');
    if (this.templateLook(t) === 'liberty') return /independence day|memorial day|veterans? day|fourth of july|july 4|patriot|presidents.? day|flag day|constitution/i.test(words);
    if (t.id === 'bi-question') return p.bucket === 'Engagement' || /\?/.test((p.hook || '') + (p.title || ''));
    return true;
  },
  templateRules: 'Give three different options using three different templates, each true to the post. Their graphics are mostly words on their own designed pages, so a photo is never required. ' +
    'Follow each template’s own description of when to use it. Write headlines the way their graphics do: a short punchy line with its key word or phrase after a slash as the accent, for example "Ready to fix the / gap?" or "Website feels / off". ' +
    'Use a quote template only for a real quote that appears in the caption, copied exactly into quote, with the speaker’s name as the headline. ' +
    'Split a headline only where the accent is a complete word or phrase that lands the point ("Website feels / off"); never split a phrase in the middle ("One real / person?" is wrong). ' +
    'When a template takes a supporting sentence, give one in items: a full sentence from the caption’s meaning, not a fragment. ' +
    'Headlines: at most 8 words in all, true to the hook and caption; never add facts, numbers or claims that are not in them. Never use em dashes.',
  carouselRules: 'Design the carousel slide by slide. Give one option (it is used only as a fallback), then for each slide a template and a headline. ' +
    'Keep every slide in ONE look so the carousel reads as a set: either the purple low-poly set (Statement for the cover, Point and Point light for the middle slides, Closing slide last), ' +
    'the lavender tips set (Tips cover, then Tips slide for each numbered tip), the gradient set (Gradient headline for the cover, Gradient tip for the middle slides), or the crumpled paper set (Big idea on every slide). Never mix sets. ' +
    'Middle slides must use a template that holds the slide’s own text (Point, Point light, Tips slide, Gradient tip or Big idea), so nothing the slide says is lost; the slide’s text is added for you. ' +
    'Use the Closing slide only when the last slide asks people to comment, share or take a next step. ' +
    'Headlines: for Statement, Point and Big idea templates, the slide’s title as "main words / accent", splitting only where the accent is a complete word or phrase that lands the point; never split a phrase in the middle. ' +
    'For Tips slide the headline is ONE short label (One, Two, Three); for Gradient tip it is the tip itself with no slash. Never repeat the slide text in the headline.',
  carouselRulesFor(looks){
    const SETS = {
      lowpoly: 'the purple low-poly set: Statement for the cover, then Point and Point, light for the middle slides, with the Closing slide last only when the last slide asks people to comment or share',
      lavender: 'the lavender set: Tips cover for the cover, then Tips slide for each numbered tip, or Tips point for slides that aren’t numbered tips; use Tips point for a last slide that is an invitation',
      grain: 'the gradient set: Gradient headline for the cover, then Gradient tip for every other slide',
      pastel: 'the pastel set: Pastel encouragement for the cover, then Pastel point for every other slide',
      crumple: 'the crumpled paper set: Big idea for every slide',
    };
    return 'Design the carousel slide by slide. Give one option (it is used only as a fallback), then for each slide a template and a headline. ' +
      'Keep every slide in ONE set so the carousel reads as a piece. The sets open to this carousel (the others are on posts nearby, so they are resting): ' +
      looks.map(k => SETS[k] || 'the templates on the ' + k + ' page').join('; or ') + '. ' + (looks.length > 1 ? 'Choose the set whose feel best suits this post, and never mix sets. ' : '') +
      'Every slide after the cover must use a template that holds the slide’s own text, so nothing the slide says is lost; the slide’s text is added for you. ' +
      'Headlines: the slide’s title as "main words / accent" where the template has a second line, splitting only where the accent is a complete word or phrase that lands the point; never split a phrase in the middle. ' +
      'For Tips cover write "topic / who or what it is for", with a topic of at most 3 words. For Tips slide the headline is ONE short label (One, Two, Three); for Gradient tip and Tips point it is the title itself with no slash. ' +
      'Never repeat the slide text in the headline. Never use em dashes.';
  },
  optionLabel: o => ({ headline:'Statement', photo:'Photo + words', quote:'Quote', list:'Tips', note:'Soft quote', collage:'Collage', logo:'Photo only' })[o.template] || o.template,
  photoTemplates: ['photo', 'logo', 'collage'],
  // from their Canva posts and website: why stories matter for ministries, the signs a brand or
  // website is holding them back, practical marketing tips, stewardship over hype, the work they
  // do with clients, faith and encouragement, and posts that ask the audience to join in
  buckets: [
    ['story',     'Story & Mission',       '#7f54c2'],
    ['clarity',   'Brand & Website Clarity', '#0595ce'],
    ['marketing', 'Marketing Tips',        '#2c9fa8'],
    ['steward',   'Stewardship Marketing', '#5b5b5b'],
    ['client',    'Client Stories',        '#e248e1'],
    ['faith',     'Faith & Encouragement', '#c27a2c'],
    ['engage',    'Engagement',            '#3f7d4e'],
  ],
  bucketTopics: { 'story & mission':'story', 'brand & website clarity':'clarity', 'marketing tips':'clarity', 'stewardship marketing':'steward',
                  'client stories':'donors', 'faith & encouragement':'story', 'engagement':'engage' },
  applyHeadline(head){
    if (S.template === 'logo' || S.template === 'collage') { S.template = 'headline'; templateDefaults(); }
    const { headline, sub } = splitAccent(head);
    layout();
    const el = byId('headline');
    if (el) { el.text = headline; const s = byId('sub'); if (s) s.text = sub; else if (sub) S.els.push(text('sub', sub)); }
    else { S.template = 'headline'; templateDefaults(); S.els.push(text('headline', headline)); if (sub) S.els.push(text('sub', sub)); }
    layout();
  },
  // blank page: their low-poly page with nothing on it but the footer
  blank(){
    S.template = 'headline'; S.els = [text('headline', ''), text('sub', '')];
    S.bg.kind = 'paper'; S.bg.ground = 'lowpoly'; S.bg.cells = null; S.bg.dim = 0; S.bg.pageSet = true;
    IMG.src = { kind:'ground', ground:'lowpoly' };
    templateDefaults();
  },
  get frames(){ return []; },
  specsFor: (p, offered) => specsFor(p, offered),
  buildOption: o => buildOption(o),
  aiTemplates: ['headline', 'note', 'list', 'quote', 'photo', 'collage'],
  aiHints: {
    headline: 'their signature: big grey capitals on a low-poly purple page with a blue brush arrow, the accent word in purple marker on a teal brush stroke. Write the headline as "main words / accent"',
    note: 'a soft pastel gradient page with sparkles: a short encouraging line in serif, its last words in purple italics. Write it as "first words / italic words"',
    list: 'a tips page: the topic in blue marker, then exactly three short tips (at most 9 words each) in items',
    quote: 'a quote in white serif on their blue and purple gradient, the speaker in marker; only for a real quote in the caption, copied exactly into quote, with the speaker as the headline',
    photo: 'one full photo with the statement headline over it; only when a photo truly shows the post',
    collage: 'four photos on scrapbook paper; only for several real moments of one story',
  },
  aiGrounds: ['lowpoly', 'lowpoly-band', 'lavender', 'grain', 'grain-lines', 'pastel', 'liberty', 'paper', 'crumple', 'orbs', 'rising'],
  aiGroundsNote: 'lowpoly is their usual purple low-poly page and the default; lowpoly-band has a dark violet band across the top (closing slides); lavender is light and suits tips; grain and grain-lines are blue and purple gradients for quotes (white words); pastel is soft and suits encouragement; liberty is red, white and blue for patriotic days; paper is scrapbook paper; crumple is light grey crumpled paper; orbs is white with blurred colour at two corners; rising is white with blue facets along the foot.',
  aiRules: 'Give three different options using different layouts. Their graphics are mostly words on their own designed pages, so a photo is never required. ' +
    'Headlines: at most 8 words in all, written as "main words / accent" with the key word or phrase as the accent, true to the hook and caption; never add facts. Never use em dashes.',
  aiBrandNote: 'Brilliant Impact is a story-driven marketing partner for ministries (websites, video storytelling and marketing), run by Johnathan and Karissa. Faith is central and said plainly. Their graphics are bold and friendly: big grey capitals with one accent phrase in purple marker.',
  qaRules: 'it visibly fits THIS post and reads as a finished, professional graphic. These are words on designed pages, so no photo is needed, but fail it (rebuild: true) when: ' +
    'the words read as a broken phrase (a sentence cut in two, like "One real" over "person?"); the slide’s point is missing or the page is mostly empty with only a word or two of content; ' +
    'a circle, brush or arrow does not fit the words it marks (words running outside a circle, a brush much longer or shorter than its word); ' +
    'small supporting text is too small to read on a phone; or the text crowds the logo at the foot. A carousel slide also fails when it does not look like part of the same set as the others',
  aiStickers: () => [],
  logoNames: { lockup:'Logo', mark:'Bulb' },
  aiCandidates: (p, offered) => rankPhotos(p, offered || new Set()).filter(ph => !ph.tags.includes('weak')).slice(0, 12),
  specFromAI: (o, p) => specFromAI(o, p),
};

// One of the art director's options, as a buildOption spec, or null when it can't stand behind it.
function specFromAI(o, p){
  const photos = (o.photoIds || []).map(id => LIB.find(ph => ph.id === id)).filter(Boolean);
  const head = String(o.headline || '').trim();
  const ground = (STUDIO.aiGrounds.includes(o.ground) && o.ground) || null;
  const s = { label:'AI: ' + (STUDIO.optionLabel(o) || o.template), template:o.template, ground };
  if (o.template === 'headline' || o.template === 'note') { if (!head) return null; Object.assign(s, splitAccent(head)); }
  else if (o.template === 'photo') { if (!photos[0] || !head) return null; s.photo = photos[0]; Object.assign(s, splitAccent(head)); }
  else if (o.template === 'collage') { if (photos.length < 3) return null; s.photos = photos.slice(0, 4); }
  else if (o.template === 'list') {
    const items = (o.items || []).map(t => String(t).trim()).filter(Boolean).slice(0, 3);
    if (items.length < 2 || !head) return null;
    Object.assign(s, splitAccent(head)); s.items = items;
  }
  else if (o.template === 'quote') {
    const q = String(o.quote || '').replace(/^[\s“"]+|[\s”"]+$/g, '');
    if (q.length < 20 || !String(p && p.post || '').includes(q.slice(0, 20))) return null;
    s.quote = '“' + q + '”'; s.attr = head.replace(/^[-–\s]+/, '');
  }
  else return null;
  return s;
}

// Photos, when the team adds them: words in a post against each photo's tags and description.
const STOP = new Set('a an and the of to in on at for with by from is are be or as it its this that their they them our we you your brilliant impact photo image showing shows show'.split(' '));
const words = t => String(t || '').toLowerCase().replace(/[^a-z\s-]/g, ' ').split(/[\s-]+/).filter(w => w.length > 2 && !STOP.has(w)).map(w => w.replace(/(ing|ers|er|es|s)$/, ''));
function rankPhotos(p, offered){
  const want = new Set(words([p.photoIdea, p.photoIdea, p.hook, p.title, p.description, captionBody(p.post)].join(' ')));
  return LIB.map(ph => {
    let s = words(ph.desc + ' ' + ph.tags.join(' ')).reduce((n, w) => n + (want.has(w) ? 1 : 0), 0);
    if (photoMem.used[ph.id]) s -= 0.6;
    if (offered.has(ph.id)) s -= 100;
    return { ph, s: s + Math.random()*0.9 };
  }).sort((a, b) => b.s - a.s).map(x => x.ph);
}

// A run of bullets in the caption becomes the tips page, headed by the line above it.
function captionList(post){
  const lines = String(post || '').split('\n');
  const first = lines.findIndex(l => /^\s*(?:[-•–*✅✔]|\d+[.)])\s*\S/.test(l));
  if (first < 0) return null;
  const items = [];
  for (const l of lines.slice(first)) {
    const m = l.match(/^\s*(?:[-•–*✅✔]|\d+[.)])\s*(.+)/);
    if (!m) { if (items.length && l.trim()) break; continue; }
    const t = m[1].trim().replace(/[,;]+$/, '');
    if (t.length <= 70) items.push(t);
  }
  if (items.length < 2) return null;
  let head = '';
  for (let i = first - 1; i >= 0 && !head; i--) head = lines[i].trim();
  return { headline: head.length && head.length <= 50 ? head.replace(/[,.:;]?$/, '') : 'A few ideas', items: items.slice(0, 3) };
}
// Someone's words in quotation marks, with a name after them, become the quote page.
function captionQuote(post){
  const m = String(post || '').match(/[“"]([^”"]{30,320})[”"]\s*(?:\n|\s)*[-–]?\s*([A-Z][\w.]*(?: [A-Z][\w.]*){0,3})?/);
  return m ? { quote: '“' + m[1].trim() + '”', attr: m[2] || '' } : null;
}

// Build one complete graphic into S/IMG and hand back what's needed to put it back later.
async function buildOption(o){
  S.template = o.template; S.els = []; S.bg.cells = null; S.frameFor = null; S.logoOff = null; S.bg.zoom = 1; S.bg.ox = S.bg.oy = 0; S.bg.pageSet = false;
  if (o.headline != null) S.els.push(text('headline', o.headline));
  if (o.sub) S.els.push(text('sub', o.sub));
  if (o.template === 'quote') { S.els.push(text('quote', o.quote)); if (o.attr) S.els.push(text('attr', o.attr)); }
  if (o.template === 'list') (o.items || []).forEach((t, i) => S.els.push(text('item-' + (i+1), t)));
  if (o.template === 'collage') await makeCollage('all', o.photos);
  else if (o.photo) await setBackgroundPhoto(o.photo);
  else {
    await randomBackground(o.template);
    if (o.ground) { S.bg.ground = o.ground; IMG.src = { kind:'ground', ground:o.ground }; }
  }
  templateDefaults();
  layout();
  return { label: o.label, state: JSON.parse(snapshot()), bg: IMG.bg, src: IMG.src ? clone(IMG.src) : null, thumb: thumb(),
           photos: o.photo ? [o.photo.id] : (o.photos || []).map(x => x.id) };
}
function separateLogo(){ return null; }
function fitFooterLogo(){}

// The options a post gets, best first: what the month batch and the three-option view share.
function specsFor(p, offered){
  const head = splitAccent(headlineFor(p));
  const ranked = rankPhotos(p, offered);
  const list = captionList(p.post), quote = captionQuote(p.post);
  const specs = [];
  if (quote) specs.push({ label:'Quote', template:'quote', quote:quote.quote, attr:quote.attr });
  if (list) specs.push(Object.assign({ label:'Tips', template:'list', items:list.items }, splitAccent(list.headline)));
  specs.push(Object.assign({ label:'Statement', template:'headline' }, head));
  if (ranked[0]) specs.push(Object.assign({ label:'Photo + words', template:'photo', photo:ranked[0] }, head));
  specs.push(Object.assign({ label:'Soft quote', template:'note' }, head));
  if (specs.length < 4) specs.push(Object.assign({ label:'Statement', template:'headline', ground:'lowpoly-band' }, head));
  return specs.slice(0, 4);
}
