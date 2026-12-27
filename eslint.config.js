// The quick check for everyday changes: npm run lint. It finds mistakes (misspelt names, forgotten variables, doubled keys), not matters of style.
'use strict';
const globals = require('globals');
const ours = Object.fromEntries(['ARCADE', 'BLD', 'CANDY', 'COMPARE', 'CREATURES', 'EAGLE', 'FRONT', 'FX', 'LAB', 'MUSIC', 'P3D', 'POOL', 'SFX', 'SHARED', 'SPLASH', 'SPR', 'TERRAIN', 'UNITS'].map((n) => [n, 'readonly']));
const rules = {
  'no-undef': 'error', 'no-unused-vars': ['warn', { vars: 'local', args: 'none', caughtErrors: 'none' }], 'no-dupe-keys': 'error', 'no-dupe-args': 'error', 'no-dupe-else-if': 'error', 'no-duplicate-case': 'error', 'no-const-assign': 'error', 'no-redeclare': ['error', { builtinGlobals: false }],
  'no-unreachable': 'error', 'no-self-assign': 'error', 'no-self-compare': 'error', 'use-isnan': 'error', 'valid-typeof': 'error', 'no-func-assign': 'error', 'no-import-assign': 'error', 'no-unsafe-negation': 'error', 'no-sparse-arrays': 'error', 'no-invalid-regexp': 'error', 'no-loss-of-precision': 'error', 'no-this-before-super': 'error', 'constructor-super': 'error', 'no-dupe-class-members': 'error', 'getter-return': 'error', 'no-unsafe-finally': 'error', 'no-compare-neg-zero': 'error',
};
module.exports = [
  { ignores: ['node_modules/', 'data/', 'logs/'] },
  { files: ['**/*.js'], languageOptions: { ecmaVersion: 2023, sourceType: 'commonjs', globals: globals.node }, linterOptions: { reportUnusedDisableDirectives: false }, rules },
  { files: ['public/**/*.js'], languageOptions: { sourceType: 'script', globals: { ...globals.browser, ...ours, importScripts: 'readonly', show: 'readonly' } } },
  { files: ['tools/**/*.js'], languageOptions: { globals: { ...globals.browser, ...ours } } }, // the tests also hold code that runs in the page
];
