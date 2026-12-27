// Bots against bots: the game on the /test page, as chosen there.
'use strict';
const SH = require('./public/shared.js');

// q: { sides: 'robots.hard.0,swarm.expert.1', map, speed } from the page's address; never trust it. sides: force, level and team of each. The person watches from the first side, which a computer plays (`plays`). Returns the game, or why not
function bots(q, C, levels) {
  const sides = String(q.sides || '').split(',').slice(0, SH.MAX_PLAYERS + 1).map((t) => { const [force, level, team] = t.split('.'); return { force, level, team: +team }; }), map = String(q.map), speed = +q.speed;
  if (sides.length < 2 || sides.length > SH.MAX_PLAYERS || sides.some((p) => !Object.hasOwn(C.rules.forces, p.force) || !Object.hasOwn(levels, p.level) || ![0, 1, 2, 3].includes(p.team))) return 'Choose 2 to 4 sides on the test page first';
  if (!Object.hasOwn(C.maps, map)) return 'Unknown map'; const room = SH.parseMap(C.maps[map]).starts.length; if (sides.length > room) return `That map is for ${room} players at most`; if (new Set(sides.map((p) => p.team)).size < 2) return 'Everybody is on the same team. Put somebody on another one';
  return { k: 'bots', name: 'Bots against bots', map, sides, plays: sides[0].level, watch: true, speed: speed && SH.SPEEDS.includes(speed) ? speed : 1 };
}
module.exports = { bots };
