// Player profiles: a name keyed by a random token kept in the player's browser.
// Files live in data/ (or BC_DATA for tests).
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DIR = process.env.BC_DATA || path.join(__dirname, 'data');
fs.mkdirSync(DIR, { recursive: true });
const FILE = path.join(DIR, 'profiles.json');
let db = {}, dirty = false;
if (fs.existsSync(FILE)) db = JSON.parse(fs.readFileSync(FILE, 'utf8')); // a damaged file stops the server rather than being overwritten

function flush() { // atomic: temp file, then rename
  if (!dirty) return;
  fs.writeFileSync(FILE + '.tmp', JSON.stringify(db)); fs.renameSync(FILE + '.tmp', FILE); dirty = false;
}
setInterval(() => { try { flush(); } catch (e) { console.error('[profiles]', e.message); } }, 2000).unref();
process.on('exit', flush);

const cleanName = (s) => String(s || '').replace(/[^\w .\-']/g, '').trim().slice(0, 16) || 'Commander';

function login(token, name) {
  if (typeof token !== 'string' || !Object.hasOwn(db, token)) {
    token = crypto.randomBytes(16).toString('hex'); db[token] = { name: cleanName(name), created: Date.now() }; dirty = true;
  }
  return { token, name: rename(token, name) };
}
function rename(token, name) {
  const p = db[token];
  if (name && cleanName(name) !== p.name) { p.name = cleanName(name); dirty = true; }
  return p.name;
}

module.exports = { DIR, login, rename, flush };
