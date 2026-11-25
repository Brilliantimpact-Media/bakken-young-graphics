// Builds app/public from the studios: runs the studio build, copies the welcome page, client
// list and each studio, adds the app-only pages (the client review page), and points every
// client's calendar at the app's own server (/api).
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const app = join(here, '..'), root = join(app, '..'), out = join(app, 'public');

execFileSync('python3', [join(root, 'src/make-springforth.py')], { stdio: 'inherit' });
execFileSync('python3', [join(root, 'src/make-integrity.py')], { stdio: 'inherit' });
execFileSync('python3', [join(root, 'src/make-brilliant-impact.py')], { stdio: 'inherit' });
execFileSync('python3', [join(root, 'src/build.py')], { stdio: 'inherit' });

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const skip = src => /Canva Photos|\.DS_Store/.test(src);
for (const f of ['index.html', 'clients.js']) cpSync(join(root, f), join(out, f));
for (const d of ['bakken-young', 'mcmillan', 'springforth', 'integrity-flooring', 'brilliant-impact']) {
  if (existsSync(join(root, d))) cpSync(join(root, d), join(out, d), { recursive: true, filter: src => !skip(src) });
}
cpSync(join(app, 'static'), out, { recursive: true });
// The review page is open to clients, but the client folders are behind the team login, so the
// page gets its own copy of each client's logo and colour for its feed preview.
{
  const list = Function('window', readFileSync(join(root, 'clients.js'), 'utf8') + '; return window.BI_CLIENTS;')({});
  const brand = {};
  mkdirSync(join(out, 'review', 'logos'), { recursive: true });
  for (const c of list) {
    if (c.logo && existsSync(join(root, c.logo))) cpSync(join(root, c.logo), join(out, 'review', 'logos', c.slug + '.png'));
    brand[c.slug] = { name: c.full || c.name, accent: c.accent || '', logo: c.logo && existsSync(join(root, c.logo)) ? 'logos/' + c.slug + '.png' : '' };
  }
  writeFileSync(join(out, 'review', 'brand.js'), 'window.REVIEW_BRAND = ' + JSON.stringify(brand) + ';\n');
}
// The welcome page with the client cards stays the front door; the calendar lives at /calendar/
// and each card opens that client's calendar there.
mkdirSync(join(out, 'calendar'), { recursive: true });
// the studio opened inside the calendar carries this build's stamp, so a browser never keeps
// using an older copy of it after an update
const stamp = Date.now().toString(36);
writeFileSync(join(out, 'calendar', 'index.html'), readFileSync(join(out, 'index.html'), 'utf8').split("/?embed=1'").join("/?embed=1&v=" + stamp + "'").split('src="/fixit.js"').join('src="/fixit.js?v=' + stamp + '"'));
let welcome = readFileSync(join(root, 'index.html'), 'utf8');
const swap = (from, to) => { if (!welcome.includes(from)) throw new Error('welcome page changed: ' + from); welcome = welcome.split(from).join(to); };
swap("a.href = c.slug + '/';", "a.href = 'calendar/?client=' + c.slug;");
swap('for (const c of list.filter(c => c.graphics !== false)) {', 'for (const c of list) {');
swap('Open studio <svg', 'Open calendar <svg');
swap("${c.tagline || 'Social graphics'}", 'Content calendar');
swap("<span class=\"who\">Client graphics</span>", "<span class=\"who\">Content calendars</span>");
swap('Which client are we making graphics for today?<small>Each client has its own templates, logo, colors and rules. Pick one to open its studio.</small>',
     'Which client are we planning for today?<small>Pick a client to open their content calendar: posts, approvals and graphics in one place.</small>');
// old links (bookmarks, earlier alert emails) went to /?client=…: send them on to the calendar
swap('<script src="clients.js', '<script>if (/[?&]client=/.test(location.search)) location.replace(\'calendar/\' + location.search + location.hash);</script>\n<script src="clients.js');
// For you: each person's own @mention notes from every client, apart from client activity
swap('</body>', '<script src="foryou.js?v=' + stamp + '"></script>\n<script src="/fixit.js?v=' + stamp + '"></script>\n</body>');
writeFileSync(join(out, 'index.html'), welcome);

// Fix it, in each studio opened on its own. Inside the calendar the post's own header has it, and
// a client editing from a review link never gets it (they aren't on the team login).
for (const d of ['bakken-young', 'mcmillan', 'springforth', 'integrity-flooring', 'brilliant-impact']) {
  const f = join(out, d, 'index.html'); if (!existsSync(f)) continue;
  const html = readFileSync(f, 'utf8'), at = html.lastIndexOf('</body>');
  if (at < 0) throw new Error(d + ' studio has no </body>');
  writeFileSync(f, html.slice(0, at) + `<script>if (!/^\\/review\\//.test(location.pathname) && !/[?&]embed=1/.test(location.search)) document.body.append(Object.assign(document.createElement('script'), { src: '/fixit.js?v=${stamp}' }));</script>\n` + html.slice(at));
}

// Every client gets the app's calendar, AI drafting, saving and review links.
// Each studio's content categories, read from its adapter (src/<slug>/studio.js, STUDIO.buckets),
// so the dashboard shows and offers exactly the categories the studio already uses.
const categories = {}, autoGraphics = {};
for (const d of ['bakken-young', 'mcmillan', 'springforth', 'integrity-flooring', 'brilliant-impact']) {
  const file = join(root, 'src', d, 'studio.js');
  // a captions-only client has no studio, so no categories from one yet
  const src = existsSync(file) ? readFileSync(file, 'utf8') : '';
  // a studio that can build a graphic from a post on its own (Spring Forth today)
  autoGraphics[d] = /\bspecsFor\s*:/.test(src);
  const m = src.match(/buckets:\s*(\[\]|\[[\s\S]*?\n\s*\]),/);
  categories[d] = m ? Function('return ' + m[1])().map(([prefix, label, color]) => ({ prefix, label, color })) : [];
}
writeFileSync(join(out, 'clients.js'), readFileSync(join(out, 'clients.js'), 'utf8') + `
window.BI_CATEGORIES = ${JSON.stringify(categories)};
window.BI_AUTO_GRAPHICS = ${JSON.stringify(autoGraphics)};
// App build: every client's calendar, AI drafting, graphics and review links go through the
// app's own server, with no Google Sheet. Past months live in the app too, and AI drafting
// learns the client's voice from them.
for (const c of window.BI_CLIENTS) {
  const cal = Object.assign({ postDays: ['Mon', 'Wed'], formats: ['static'], platforms: [] }, c.calendar || {}, { driveEndpoint: '/api' });
  delete cal.sheetId; delete cal.url;
  c.calendar = cal;
  c.categories = (window.BI_CATEGORIES || {})[c.slug] || [];
  c.autoGraphics = !!(window.BI_AUTO_GRAPHICS || {})[c.slug];
}
`);
console.log('app/public built');
