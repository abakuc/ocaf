// SPDX-License-Identifier: MIT
// Observations for a test harness. These helpers cannot approve an OCAF case.
import assert from 'node:assert/strict';

// The accepted policy supplies limits. Missing samples must stay visible.
export function compare(before, after, limits = {}) {
  const keys = new Set([...Object.keys(before), ...Object.keys(after), ...Object.keys(limits)]);
  function read(row, key) {
    if (!Object.hasOwn(row, key) || row[key] == null) return null;
    assert.ok(Number.isSafeInteger(row[key]) && row[key] >= 0, key);
    return row[key];
  }
  return [...keys].sort().map(metric => {
    const start = read(before, metric), end = read(after, metric);
    const limit = read(limits, metric);
    const delta = start === null || end === null ? null : end - start;
    const result = end === null ? 'unmeasured' : limit === null ? 'unrated'
      : end > limit ? 'over' : 'within';
    return {metric, before: start, after: end, delta, limit, result};
  });
}

// Supply allowed actions from an independent policy for one subject at one revision.
// A required action prevents an empty interface from meeting a positive obligation.
export function actions({exposed, permitted, required}) {
  for (const items of [exposed, permitted, required]) {
    assert.ok(Array.isArray(items) && [...items].every(x => typeof x === 'string' && x.trim()));
  }
  for (const a of exposed) assert.ok(permitted.includes(a), 'unexpected action: ' + a);
  for (const a of required) assert.ok(exposed.includes(a), 'missing action: ' + a);
}
