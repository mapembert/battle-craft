// Runs only the tests related to what changed since the last check that passed (or since the last commit, the first time).
// npm run check | npm run check bunker solo (just those) | npm run check all | npm run check -- --plan (only says what it would run) | npm run check -- --sound (the test browser plays its sounds out loud)
'use strict';
const fs = require('fs'), path = require('path'), { spawn, spawnSync, execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '../..'), KEEP = path.join(ROOT, 'logs/checked'), args = process.argv.slice(2).filter((a) => !a.startsWith('--')), plan = process.argv.includes('--plan'); if (process.argv.includes('--sound')) process.env.SOUND = '1'; // the test browser is silent otherwise
const RULES = ['move', 'fight', 'economy', 'build', 'follow', 'gaps', 'upgrade', 'tech', 'fog', 'bunker', 'silo', 'lifter', 'bots', 'siege', 'teams', 'server', 'rejoin', 'watch'], PAGES = ['game', 'units', 'siege', 'build', 'upgrade', 'labs', 'splash', 'effects', 'solo', 'arsenal', 'friends', 'candy'];
const LATER = ['splash', 'friends', 'candy'], SLOW = ['server', 'rejoin', 'watch'], QUICK = RULES.filter((k) => !SLOW.includes(k)); // the quick rules take about 6 seconds together

// Files that belong to one subject: which rules (r) and pages (p) they touch.
const FILES = [
  [/^sim\.js$/, { r: QUICK }], [/^ai\.js$/, { r: ['bots', 'teams', 'watch'] }], [/^content\.js$|^content\/(buildings|rules)\.json$/, { r: QUICK }], [/^content\/units\.json$/, { r: QUICK }], [/^content\/maps\//, { r: ['move', 'bots', 'economy'], p: ['solo', 'candy'] }],
  [/^(server|profiles)\.js$/, { r: ['server', 'rejoin', 'watch'], p: ['solo', 'friends'] }], [/^tests\.js$/, { r: ['server'], p: ['arsenal'] }], [/^public\/shared\.js$/, { r: [...QUICK, 'server'], p: ['game', 'build'] }],
  [/^public\/(front\.js|index\.html)$/, { p: ['solo'] }], [/^public\/(splash.*|splash-lab\.js)$/, { p: ['splash', 'solo'] }], [/^public\/candy\.js$/, { p: ['candy', 'effects'] }], [/^public\/arcade\.js$/, { p: ['effects', 'solo'] }], [/^public\/(audio|music|effects|effects-lab)\.js$|^public\/effects\.html$/, { p: ['effects'] }],
  [/^public\/(units|units-lab)\.js$|^public\/units\.html$/, { p: ['units'] }], [/^public\/buildings/, { p: ['labs', 'build'] }], [/^public\/(pixel3d|pool|sprite-worker)\.js$/, { p: ['units', 'labs', 'game'] }], [/^public\/terrain\.js$/, { p: ['game'] }], [/^public\/(sprites\.js|style\.css)$/, { p: ['solo'] }], [/^public\/(lab\.css|test\.html)$/, { p: ['labs'] }],
];
// Files that hold many subjects: the words on the changed lines decide. One part always runs, to see that the file works at all.
const WORDS = {
  'public/client.js': { always: { p: ['solo'] }, p: { game: /\bcam\b|zoom|patrol|\bbox\b|group|route|snap|drawMini|smooth|wake/i, build: /laying|plot|place|sitePanel|botButton|siteButton|rally|onSites|choices/i, upgrade: /upgrade|hack|UPKEY/i, siege: /alarm|finish\(|ruins|razed|endTable|targetAt/i, arsenal: /showCard|studies|carriers|drop|board|inside|shelter|dooms|tagSpot|tagBeam|mark|missile|gunAim|gunShot|volley/i, candy: /CANDY|lamps|pains|shatter/, friends: /ping|\bmate\(|allies|fallen|\bteam|fogStart|moved|bc_was|m\.back/i, effects: /\bfx\.|SFX|MUSIC|\bsay\(|\bear\(|ambient|answer/ } },
};
const git = (...a) => { try { return execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return ''; } };
const flat = (s) => s.replace(/\r\n/g, '\n'), read = (f) => { try { return flat(fs.readFileSync(f, 'utf8')); } catch (e) { return ''; } };
const mine = [...new Set([...git('ls-files').split('\n'), ...git('ls-files', '--others', '--exclude-standard').split('\n')])].filter((f) => /\.(js|json|html|css)$/.test(f) && f !== 'package-lock.json' && !f.startsWith('docs/')), begun = fs.existsSync(KEEP);
const before = (f) => (begun ? read(path.join(KEEP, f)) : flat(git('show', 'HEAD:' + f))), changed = mine.filter((f) => read(path.join(ROOT, f)) !== before(f));

const rules = new Set(), pages = new Set(), why = [], add = (o, f) => { for (const k of o.r || []) rules.add(k); for (const k of o.p || []) pages.add(k); if (o.r || o.p) why.push(`  ${f}: ${[...(o.r === QUICK ? ['all quick rules'] : o.r || []), ...(o.p || []).map((k) => k + ' page')].join(', ')}`); };
// A changed test file: only the parts whose own lines changed.
function parts(f, now, old) { const cut = (s) => { const o = {}; let k = ''; for (const l of s.split('\n')) { const m = f.endsWith('smoke.js') ? /^\s*if \(want\('(\w+)'\)/.exec(l) : /^\s*(?:\} else )?if \(part === '(\w+)'/.exec(l); if (m) k = m[1]; o[k] = (o[k] || '') + l + '\n'; } return o; }, a = cut(now), b = cut(old); const l = Object.keys(a).filter((k) => k && a[k] !== b[k]); if (a[''] !== b[''] && !l.length) l.push(f.endsWith('smoke.js') ? 'move' : 'solo'); return l; } // the lines all parts share: one part shows they still work
if (args[0] === 'all') { for (const k of RULES) rules.add(k); for (const k of PAGES) pages.add(k); }
else if (args.length) { for (const k of args) { if (!RULES.includes(k) && !PAGES.includes(k)) { console.error(`No part called ${k}. Rules: ${RULES.join(', ')}. Pages: ${PAGES.join(', ')}`); process.exit(1); } if (RULES.includes(k)) rules.add(k); if (PAGES.includes(k)) pages.add(k); } }
else for (const f of changed) {
  const now = read(path.join(ROOT, f)), old = before(f); if (f === 'tools/sims/smoke.js') { add({ r: parts(f, now, old) }, f); continue; } if (f === 'tools/sims/browser.js') { add({ p: parts(f, now, old).filter((k) => PAGES.includes(k)) }, f); continue; }
  if (WORDS[f]) { const had = new Set(old.split('\n')), has = new Set(now.split('\n')), lines = [...[...has].filter((l) => !had.has(l)), ...[...had].filter((l) => !has.has(l))].join('\n'), w = WORDS[f]; add({ p: [...new Set([...w.always.p, ...Object.keys(w.p).filter((k) => w.p[k].test(lines))])] }, f); continue; }
  const hit = FILES.find(([r]) => r.test(f)); if (hit) add(hit[1], f); else if (/^public\//.test(f)) { add({ p: ['solo'] }, f); }
}
const R = RULES.filter((k) => rules.has(k)), P = PAGES.filter((k) => pages.has(k));
console.log(changed.length ? `Changed: ${changed.join(', ')}` : 'Nothing has changed since the last check.'); if (why.length) console.log(why.join('\n')); console.log(`Rules: ${R.join(', ') || 'none'}\nPages: ${P.join(', ') || 'none'}`); if (plan) process.exit(0);

const t0 = Date.now(); let bad = 0; for (const f of changed) if (f.endsWith('.js') && spawnSync(process.execPath, ['--check', path.join(ROOT, f)], { stdio: 'inherit' }).status) bad++; if (bad) { console.log('A file does not even load: stopped here.'); process.exit(1); }
const run = (file, a, name) => new Promise((done) => { const t = Date.now(), p = spawn(process.execPath, [path.join(__dirname, file), ...a], { cwd: ROOT }); let out = '', late = false; const stop = setTimeout(() => { late = true; p.kill(); }, 150000); for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { out += d; }); p.on('exit', (c) => { clearTimeout(stop); const l = out.split('\n'), wrong = l.filter((x) => /FAIL|Error|EADDR/.test(x) && !/JS errors 0/.test(x)), good = l.filter((x) => /^\s*ok /.test(x)).length; if (c || late || wrong.length) bad++; console.log(`${c || late || wrong.length ? 'FAIL' : 'ok  '} ${name}: ${good} checks, ${((Date.now() - t) / 1000).toFixed(0)} s${late ? ' (took too long, stopped)' : ''}`); if (c || wrong.length) console.log((wrong.length ? wrong : l.slice(-8)).join('\n').slice(0, 1500)); done(); }); });
(async () => { // at most four browsers at once: more makes the timings unreliable
  const todo = P.filter((k) => !LATER.includes(k)), jobs = R.length ? [run('smoke.js', R, 'rules')] : [], lane = async () => { while (todo.length) { const k = todo.shift(); await run('browser.js', [k], k + ' page'); } }; await Promise.all([...jobs, lane(), lane(), lane(), lane()]); for (const k of LATER) if (P.includes(k)) await run('browser.js', [k], k + ' page'); // they share a port with labs
  if (!bad && (!args.length || args[0] === 'all')) { if (begun) fs.rmSync(KEEP, { recursive: true }); for (const f of mine) { const to = path.join(KEEP, f), from = path.join(ROOT, f); if (!fs.existsSync(from)) continue; fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); } } // remembers what passed
  console.log(`${bad ? bad + ' FAILED' : 'All passed'} in ${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exitCode = bad ? 1 : 0;
})();
