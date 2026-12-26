// Runs in the background for POOL: draws one sprite at a time and sends its pixels back.
'use strict';
self.window = self; importScripts('pixel3d.js', 'buildings.js', 'units.js');
onmessage = (e) => { const [kind, args] = e.data, v = (kind === 'unit' ? UNITS : BLD).paint(...args); postMessage(v, [v.data.buffer]); };
