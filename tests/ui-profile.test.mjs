// SPDX-License-Identifier: MIT
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {actions, compare} from './ui-profile.mjs';

test('UI budgets are per metric, external and never inferred from missing samples', () => {
  const rows = compare({files: 10, stores: 0}, {files: 9, stores: 1, bytes: 0},
    {stores: 0, bytes: 0, latency: 100});
  assert.deepEqual(rows.map(r => [r.metric, r.delta, r.result]), [
    ['bytes', null, 'within'], ['files', -1, 'unrated'],
    ['latency', null, 'unmeasured'], ['stores', 1, 'over']
  ]);
  for (const v of [false, '0', NaN, Infinity, -1, 0.01, 2 ** 53]) {
    assert.throws(() => compare({}, {bytes: v}));
    assert.throws(() => compare({}, {}, {bytes: v}));
  }
});

test('UI actions are sound and include required paths even when others are optional', () => {
  const pending = {required:['reject'], permitted:['reject','approve']};
  actions({...pending, exposed:['reject']});
  assert.throws(() => actions({...pending, exposed:[]}), /missing action/);
  assert.throws(() => actions({...pending, exposed:['reject','settle']}), /unexpected action/);
  assert.throws(() => actions({...pending, permitted:['reject'], exposed:['reject','approve']}));
  assert.throws(() => actions({permitted:[], exposed:[]}));
  assert.throws(() => actions({required:[], permitted:Array(1), exposed:[]}));
});
