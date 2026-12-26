// Procedural pixel art from text templates: rows of characters looked up in a palette, '.' = transparent.
// For small things such as units; buildings are models in buildings.js. Same idea as Risk of Evil's sprites.js, plus player colours: palette entries set to 'team' take the owner's colour.
'use strict';
window.SPR = (() => {
  const defs = {}, cache = {};
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  function build(rows, pal, color) {
    const c = canvas(Math.max(...rows.map((r) => r.length)), rows.length), x = c.getContext('2d');
    rows.forEach((row, y) => [...row].forEach((ch, i) => { const p = pal[ch]; if (ch !== '.' && p) { x.fillStyle = p === 'team' ? color : p; x.fillRect(i, y, 1, 1); } }));
    return c;
  }
  function flip(c) { const f = canvas(c.width, c.height), x = f.getContext('2d'); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(c, 0, 0); return f; }

  return {
    make(name, frames, pal) { defs[name] = { frames, pal }; },
    // { r, l }: facing right and left, in the player's colour
    get(name, frame = 0, color = '#ffffff') {
      const d = defs[name], f = frame % d.frames.length, key = name + '|' + f + '|' + color;
      if (!cache[key]) { const r = build(d.frames[f], d.pal, color); cache[key] = { r, l: flip(r) }; }
      return cache[key];
    },
  };
})();
