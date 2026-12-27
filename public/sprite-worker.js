// Runs in the background for POOL: draws one sprite at a time and sends its pixels back.
'use strict';
self.window = self; importScripts('pixel3d.js', 'buildings.js', 'units.js', 'creatures.js', 'creatures-more.js', 'grove.js', 'swarm.js');
onmessage = (e) => { const [kind, args] = e.data; if (kind === 'creature' && !self.CREATURES.def[args[0]]) importScripts('creatures-deep.js'); const v = (kind === 'unit' ? UNITS : kind === 'creature' ? CREATURES : BLD).paint(...args); postMessage(v, [v.data.buffer]); };
