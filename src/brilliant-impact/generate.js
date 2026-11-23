// ---------- Generate (randomizer) — Brilliant Impact ----------
const LEARN_KEY = 'bi-learn-v1';
let learn = { look:{}, sub:{}, subTopic:{} };
try { const o = JSON.parse(localStorage.getItem(LEARN_KEY)||'null'); if (o && o.look) learn = o; } catch {}
function bump(kind, key){ if (!key) return; if (!learn[kind]) learn[kind] = {}; learn[kind][key] = (learn[kind][key]||0) + 1; try { localStorage.setItem(LEARN_KEY, JSON.stringify(learn)); } catch {} }
function learnFromCurrent(){ bump('look', S.look); }
function pick(options, kind){
  const weights = options.map(([v,w]) => w * (1 + (learn[kind]?.[v]||0)));
  let r = Math.random() * weights.reduce((a,b)=>a+b, 0);
  for (let i=0;i<options.length;i++) { r -= weights[i]; if (r <= 0) return options[i][0]; }
  return options[options.length-1][0];
}

// ---------- phrase bank: lines off their own graphics and website ----------
// A headline and its accent are written "main words / accent", as on their Canva pages.
const BANK = {
  story:    { label:'Story', heads:['Expanding the kingdom / one story at a time','Stories that / move hearts','Jesus reached hearts / through stories','Your ministry has a story / worth telling','Hidden stories / donors need to see'] },
  donors:   { label:'Donors', heads:['Donors need to / see your impact','Help donors / understand','A clear ask that / moves hearts','From skimming / to giving','Growth takes / donors'] },
  clarity:  { label:'Clarity', heads:['Website feels / off','Ready to fix the / gap?','We had no idea / you did all this','Three signs you’re a / best kept secret','If you confuse, / you’ll lose'] },
  steward:  { label:'Stewardship', heads:['Marketing is / stewardship','Hype marketing / louder','Stewardship marketing / clearer','It helps the right people / find you'] },
  engage:   { label:'Next step', heads:['Take your / next step','Comment on / this post!','Now it’s / your turn','Let’s tell / your story'] },
};
let topic = 'any';
function renderTopics(){
  const box = $('#topicChips'); box.innerHTML = '';
  for (const [k,l] of [['any','Any'],...Object.entries(BANK).map(([k,v]) => [k,v.label])])
    box.append(h('button',{class:'chip','aria-pressed':String(k===topic),onclick:()=>{ topic = k; renderTopics(); }}, l));
}
const splitAccent = line => { const m = String(line || '').split(/\s*\/\s*/); return { headline: m[0] || '', sub: m.slice(1).join(' ') }; };
function suggestText(key){
  const k = key === 'any' ? pick(Object.keys(BANK).map(x => [x, 1]), 'topic') : key;
  const line = pick(BANK[k].heads.map(x => [x,1]), 'head');
  return Object.assign(splitAccent(line), { topic: k });
}
function detectTopic(t){
  const x = t.toLowerCase();
  if (/donor|give|giving|generos/.test(x)) return 'donors';
  if (/story|stories|kingdom/.test(x)) return 'story';
  if (/website|clear|confus|message/.test(x)) return 'clarity';
  if (/steward|hype|marketing/.test(x)) return 'steward';
  if (/comment|next step|your turn|tag/.test(x)) return 'engage';
  return null;
}
const LIST_RE = /\b(tips|ways to|reasons|signs|steps)\b/i;
function parseBrief(txt){
  const lines = txt.split('\n').map(l => l.trim()).filter(Boolean);
  if (!lines.length) return { template:'headline', headline:'', sub:'', quote:'', attr:'' };
  const joined = lines.join(' '), count = joined.split(/\s+/).length;
  const quoted = /[“"]([^”"]{20,400})[”"]/.exec(joined);
  if (quoted) return { template:'quote', headline:'', sub:'', quote:'“' + quoted[1].trim() + '”', attr:(lines.find(l => /^[-–]\s*\S/.test(l)) || '').replace(/^[-–]\s*/, '') };
  if (/:\s*$/.test(lines[0]) || (LIST_RE.test(lines[0]) && lines.length > 1)) return { template:'list', headline:lines[0].replace(/:\s*$/, ''), items:lines.slice(1, 4), sub:'', quote:'', attr:'' };
  if (count > 26) { const tp = detectTopic(joined) || 'story', sgg = suggestText(tp); return Object.assign({ template:'headline', quote:'', attr:'' }, sgg); }
  const first = splitAccent(lines[0]);
  return { template: Math.random() < 0.25 ? 'note' : 'headline', headline:first.headline, sub:first.sub || lines.slice(1).join(' '), quote:'', attr:'' };
}

function heroPool(){
  const good = LIB.filter(p => !p.tags.includes('weak'));
  const fresh = good.filter(p => !photoMem.used[p.id]);
  return fresh.length >= 3 ? fresh : (good.length ? good : LIB);
}
async function setBackgroundPhoto(p){
  IMG.bg = await libImage(p.url); IMG.src = Object.assign({ kind:'lib' }, p);
  S.bg.kind = 'photo'; S.bg.cells = null; S.bg.zoom = 1; S.bg.ox = S.bg.oy = 0;
}
// Their graphics are mostly words on one of their pages; a photo only when the layout wants one
async function randomBackground(template){
  S.bg.seed = Math.floor(Math.random()*100000) + 1;
  S.bg.cells = null; S.bg.zoom = 1; S.bg.ox = S.bg.oy = 0;
  if (template === 'collage') {
    if (LIB.length < 3) return 'none';
    await makeCollage('all', heroPool().slice().sort(() => Math.random() - 0.5)); return 'collage';
  }
  if (template === 'photo' || template === 'logo') {
    if (!LIB.length) return 'none';
    const pool = heroPool(); await setBackgroundPhoto(pool[Math.floor(Math.random()*pool.length)]); return 'photo';
  }
  const page = TEMPLATE_PAGE[template] || 'lowpoly';
  const alt = template === 'headline' ? ['lowpoly', 'lowpoly', 'lowpoly-band'] : template === 'quote' ? ['grain-lines', 'grain', 'liberty'] : [page];
  S.bg.kind = 'paper'; S.bg.ground = alt[Math.floor(Math.random()*alt.length)]; S.bg.pageSet = true;
  IMG.bg = null; IMG.src = { kind:'ground', ground:S.bg.ground };
  return 'page';
}
function randomStyle(){ templateDefaults(); layout(); }
let genBusy = false;
async function generate(){
  if (genBusy) return; genBusy = true;
  const btn = $('#genGo'); btn.disabled = true; $('#genStatus').textContent = 'Building…';
  try {
    let brief = parseBrief($('#genText').value);
    if (!$('#genText').value.trim()) { const sgg = suggestText(topic); brief = { template:'headline', headline:sgg.headline, sub:sgg.sub, quote:'', attr:'' }; }
    const forced = document.querySelector('#genTpl button[aria-pressed="true"]').dataset.v;
    pushUndo();
    S.template = forced === 'auto' ? brief.template : forced;
    S.els = [];
    if (S.template === 'quote') { S.els.push(text('quote', brief.quote || '“' + (brief.headline || 'Stories that move hearts') + '”')); if (brief.attr) S.els.push(text('attr', brief.attr)); }
    else if (S.template !== 'logo') {
      if (brief.headline) S.els.push(text('headline', brief.headline));
      if (brief.sub) S.els.push(text('sub', brief.sub));
    }
    if (S.template === 'list') (brief.items || []).forEach((t,i) => { if (i < 3) S.els.push(text('item-'+(i+1), t)); });
    S.frameFor = null; S.bg.pageSet = false;
    if (await randomBackground(S.template) === 'none') { S.template = 'headline'; await randomBackground('headline'); toast('No photos in the library yet, so this one is words on their page'); }
    randomStyle();
    currentDraftId = null;
    $('#gen').hidden = true;
    syncControls(); renderInspector(); renderResults(); fitCanvas(); persist();
    toast('Generated. Press Generate again for another, or adjust this one.');
  } catch (err) {
    console.error(err); $('#genStatus').textContent = 'Couldn’t generate: ' + (err.message || err);
  } finally { btn.disabled = false; genBusy = false; }
}
async function shufflePhoto(){
  if (genBusy) return; genBusy = true;
  $('#loading').classList.add('show');
  try {
    pushUndo();
    S.els = S.els.filter(e => e.cell == null);
    await randomBackground(S.template);
    templateDefaults(); layout();
    syncControls(); renderInspector(); renderResults(); fitCanvas();
  } catch (err) { toast(err.message || String(err)); }
  finally { $('#loading').classList.remove('show'); genBusy = false; }
}
// another of their pages behind the same words
function shuffleLook(){
  pushUndo();
  const pages = Object.keys(GROUNDS).filter(g => g !== S.bg.ground);
  S.bg.kind = 'paper'; S.bg.ground = pages[Math.floor(Math.random()*pages.length)]; S.bg.pageSet = true;
  IMG.bg = null; IMG.src = { kind:'ground', ground:S.bg.ground };
  layout(); syncControls(); renderInspector(); render(); persist();
}
$('#genBtn').addEventListener('click', () => { $('#genStatus').textContent = ''; renderTopics(); $('#gen').hidden = false; setTimeout(() => $('#genText').focus(), 0); });
$('#suggestBtn').addEventListener('click', () => { const sgg = suggestText(topic); $('#genText').value = sgg.headline + (sgg.sub ? ' / ' + sgg.sub : ''); $('#genStatus').textContent = 'Press Suggest again for another, or edit it, then Generate.'; });
$('#genCancel').addEventListener('click', () => { $('#gen').hidden = true; });
$('#genGo').addEventListener('click', generate);
$('#genText').addEventListener('keydown', e => { if ((e.metaKey||e.ctrlKey) && e.key === 'Enter') generate(); });
$('#genTpl').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; document.querySelectorAll('#genTpl button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
$('#genStyle').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; document.querySelectorAll('#genStyle button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
$('#shufPhoto').addEventListener('click', shufflePhoto);
