// ---------- Generate (randomizer) — Integrity Flooring ----------
const LEARN_KEY = 'ifl-learn-v1';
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

// ---------- phrase bank: lines off their own 2026 posts ----------
const BANK = {
  transform: { label:'Transformations', heads:['Huge transformation!','Fresh floors, new look!','Beautiful floors, done right.','New floors without the chaos','Done right','This one started down to the studs.','Is this really the same room?'],
               subs:['See the difference.','Same room, new floor.'] },
  showroom:  { label:'Showroom', heads:['Our showroom is waiting for you','Your floor, your way. We got it all.','Come by our showroom and get inspired!','Your vision, our passion','Our showroom gives you accurate perspectives','No guesswork. No uncertainty. Only accuracy.','Showroom visits don’t have to be stressful.'],
               subs:['Stop in and see the samples for yourself.','212 Commercial St, Stillwater, MN'] },
  products:  { label:'Products', heads:['Cozy carpet','Timeless LVP','Fresh countertops','Start fresh with premium carpet','Comfort in every step','Good floors, real budget.','Imagine what’s possible for your kitchen','Quality you can trust','Tough. Timeless. Laminate.','What flooring actually holds up?'],
               subs:['Carpet, LVP, hardwood and countertops.'] },
  promise:   { label:'Our promise', heads:['Flooring made easy','Beautiful floors that last','Your floor, your way','Trusted by your neighbors for 20+ years','New floors shouldn’t mean living in a construction zone.','Letting people into your home is a big deal.'],
               subs:['Beautiful floors, done right.','Straight answers, no sales pitch.'] },
  estimate:  { label:'Free estimates', heads:['Get your free estimate','Get on the books before the holidays','That floor on your someday list?','Your floors don’t have to stay on the someday list'],
               subs:['Free, no pressure estimate.','Contact us today!'] },
  tips:      { label:'Expert tips', heads:['3 tips for caring for your hardwood floors','Sweep, dust or vacuum daily','Wipe up spills right away','Use the right cleaner','Is it time to refinish your floors?','Most floors that look done for aren’t actually done for.','Refinish or replace?'],
               subs:['Little habits keep a floor looking new.'] },
  thanks:    { label:'Thank you', heads:['Thank you!','Thank you to our customers!','Thank you for your service.','Meet our crew'],
               subs:['Veteran-owned. Locally trusted.'] },
};
// the topic picked in the Generate window (it was never declared here, so opening that window failed)
let topic = 'any';
function renderTopics(){
  const box = $('#topicChips'); box.innerHTML = '';
  for (const [k,l] of [['any','Any'],...Object.entries(BANK).map(([k,v]) => [k,v.label])])
    box.append(h('button',{class:'chip','aria-pressed':String(k===topic),onclick:()=>{ topic = k; renderTopics(); }}, l));
}
function suggestText(key){
  const k = key === 'any' ? pick(Object.keys(BANK).map(x => [x, 1]), 'topic') : key;
  const head = pick(BANK[k].heads.map(x => [x,1]), 'head');
  const sub = Math.random() < 0.3 ? pick(BANK[k].subs.map(x => [x,1]), 'sub') : '';
  return { headline: head, sub, topic: k };
}
function detectTopic(t){
  const x = t.toLowerCase();
  if (/before|after|transform|refinish|sand|restor/.test(x)) return 'transform';
  if (/showroom|sample|stop in|stop by|visit/.test(x)) return 'showroom';
  if (/carpet|lvp|vinyl|countertop|laminate|tile/.test(x)) return 'products';
  if (/tip|clean|spill|care|sweep|mop/.test(x)) return 'tips';
  if (/thank|veteran|holiday|christmas|thanksgiving/.test(x)) return 'thanks';
  if (/estimate|on the books|someday/.test(x)) return 'estimate';
  if (/promise|easy|trust|done right/.test(x)) return 'promise';
  return null;
}
const LIST_RE = /\b(tips|ways to|reasons|signs of|try:|steps)\b/i;
const LABEL_RE = /^(before|during|after)[.!]?$/i;
function parseBrief(txt){
  const lines = txt.split('\n').map(l => l.trim()).filter(Boolean);
  if (!lines.length) return { template:'logo', headline:'', sub:'', quote:'', attr:'' };
  const joined = lines.join(' '), count = joined.split(/\s+/).length;
  const quoted = /[“"]([^”"]{20,400})[”"]/.exec(joined);
  if (quoted) return { template:'quote', headline:'', sub:'', quote:'“' + quoted[1].trim() + '”', attr:(lines.find(l => /^[-–—]\s*\S/.test(l)) || '- A happy customer') };
  if (LABEL_RE.test(lines[0])) return { template:'stage', headline:lines[0], sub:'', quote:'', attr:'' };
  if (/:\s*$/.test(lines[0]) || (LIST_RE.test(lines[0]) && lines.length > 1)) return { template:'list', headline:lines[0].replace(/:\s*$/, ''), items:lines.slice(1, 4), sub:'', quote:'', attr:'' };
  if (count > 26) { const tp = detectTopic(joined) || 'promise', sgg = suggestText(tp); return { template:'band', headline:sgg.headline, sub:'', quote:'', attr:'' }; }
  if (/thank|happy /i.test(lines[0])) return { template:'note', headline:lines[0], sub:lines.slice(1).join(' '), quote:'', attr:'' };
  return { template: Math.random() < 0.3 ? 'headline' : 'band', headline:lines[0], sub:lines.slice(1).join(' '), quote:'', attr:'' };
}

// Photos a layout can open on: finished floors first, since a before shot alone sells nothing.
function heroPool(){
  const good = LIB.filter(p => !p.tags.includes('weak') && !p.tags.includes('before') && !p.tags.includes('during'));
  const fresh = good.filter(p => !photoMem.used[p.id]);
  return fresh.length >= 3 ? fresh : (good.length ? good : LIB);
}
// One before and one after from the same job, or null when the library has no such job.
function pickPair(prefer){
  const jobs = {};
  for (const p of LIB) if (p.project && p.stage && !p.tags.includes('weak')) (jobs[p.project] = jobs[p.project] || {})[p.stage] = (jobs[p.project][p.stage] || []).concat(p);
  const done = Object.entries(jobs).filter(([, j]) => j.before && j.after);
  if (!done.length) return null;
  const ok = prefer ? done.filter(([k]) => prefer.has(k)) : [];
  const [, j] = (ok.length ? ok : done)[Math.floor(Math.random()*(ok.length ? ok : done).length)];
  return { before:j.before[Math.floor(Math.random()*j.before.length)], after:j.after[Math.floor(Math.random()*j.after.length)] };
}
async function setBackgroundPhoto(p){
  IMG.bg = await libImage(p.url); IMG.src = Object.assign({ kind:'lib' }, p);
  S.bg.kind = 'photo'; S.bg.cells = null; S.bg.zoom = 1; S.bg.ox = S.bg.oy = 0;
}
async function randomBackground(template){
  S.bg.seed = Math.floor(Math.random()*100000) + 1;
  S.bg.cells = null; S.bg.zoom = 1; S.bg.ox = S.bg.oy = 0;
  if (template === 'note') {
    S.bg.kind = 'paper'; S.bg.ground = 'paper'; IMG.bg = null; IMG.src = { kind:'ground', ground:'paper' };
    return 'paper';
  }
  if (template === 'collage') {
    if (LIB.length < 3) return 'none';
    await makeCollage('all', heroPool().slice().sort(() => Math.random() - 0.5)); return 'collage';
  }
  if (!LIB.length) return 'none';
  if (template === 'beforeafter') {
    const pair = pickPair();
    if (pair) { await setBackgroundPhoto(pair.after); addPhoto(pair.before, await libImage(pair.before.url)); return 'photo'; }
  }
  if (template === 'stage') {
    const stage = /before/i.test(byId('headline')?.text || '') ? 'before' : /during/i.test(byId('headline')?.text || '') ? 'during' : 'after';
    const from = LIB.filter(p => p.stage === stage);
    if (from.length) { await setBackgroundPhoto(from[Math.floor(Math.random()*from.length)]); return 'photo'; }
  }
  const pool = heroPool(), favs = pool.filter(p => photoMem.favs[p.id]);
  const from = favs.length >= 3 && Math.random() < 0.35 ? favs : pool;
  await setBackgroundPhoto(from[Math.floor(Math.random()*from.length)]);
  return 'photo';
}
function randomStyle(){ templateDefaults(); layout(); }
let genBusy = false;
async function generate(){
  if (genBusy) return; genBusy = true;
  const btn = $('#genGo'); btn.disabled = true; $('#genStatus').textContent = 'Building…';
  try {
    let brief = parseBrief($('#genText').value);
    if (brief.template === 'logo' && !$('#genText').value.trim() && topic !== 'any') { const sgg = suggestText(topic); brief = { template:'band', headline:sgg.headline, sub:sgg.sub, quote:'', attr:'' }; }
    const forced = document.querySelector('#genTpl button[aria-pressed="true"]').dataset.v;
    pushUndo();
    S.style = document.querySelector('#genStyle button[aria-pressed="true"]').dataset.v;
    S.template = forced === 'auto' ? brief.template : forced;
    S.els = [];
    if (S.template === 'quote') { S.els.push(text('quote', brief.quote || '“' + (brief.headline || 'Great work!') + '”')); S.els.push(text('attr', brief.attr || '- A happy customer')); }
    else if (S.template !== 'logo') {
      if (brief.headline) S.els.push(text('headline', brief.headline));
      if (brief.sub) S.els.push(text('sub', brief.sub));
    }
    if (S.template === 'list') (brief.items || []).forEach((t,i) => { if (i < 3) S.els.push(text('item-'+(i+1), t)); });
    if (await randomBackground(S.template) === 'none') { S.template = 'note'; await randomBackground('note'); toast('No photos in the library yet, so this is a card'); }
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
function shuffleLook(){
  pushUndo();
  S.look = S.look === 'red' ? 'charcoal' : 'red';
  layout(); syncControls(); renderInspector(); render(); persist();
}
$('#genBtn').addEventListener('click', () => { $('#genStatus').textContent = ''; renderTopics(); $('#gen').hidden = false; setTimeout(() => $('#genText').focus(), 0); });
$('#suggestBtn').addEventListener('click', () => { const sgg = suggestText(topic); $('#genText').value = sgg.headline + (sgg.sub ? '\n' + sgg.sub : ''); $('#genStatus').textContent = 'Press Suggest again for another, or edit it, then Generate.'; });
$('#genCancel').addEventListener('click', () => { $('#gen').hidden = true; });
$('#genGo').addEventListener('click', generate);
$('#genText').addEventListener('keydown', e => { if ((e.metaKey||e.ctrlKey) && e.key === 'Enter') generate(); });
$('#genTpl').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; document.querySelectorAll('#genTpl button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
$('#genStyle').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; document.querySelectorAll('#genStyle button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
$('#shufPhoto').addEventListener('click', shufflePhoto);
