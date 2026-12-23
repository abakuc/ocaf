// Synthetic graph projection only. The result digests stand in for backend
// outputs. This never signs, retrieves or evaluates actual feed evidence.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';

const digest = bytes => 'sha256:' + createHash('sha256').update(bytes).digest('hex');
const canonical = object => JSON.stringify(object, (_, value) =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.keys(value).sort().map(k => [k, value[k]]))
    : value);

test('control fixture coverage and profile 2 dependency withdrawal', t => {
  const dir = mkdtempSync(join(tmpdir(), 'ocaf-feed-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  const file = join(dir, 'graph.json');
  const snapshot = join(dir, 'current.json');
  const source = readFileSync('specs/feed-controls.tsv', 'utf8');
  const rows = source.trimEnd().split('\n').slice(1);
  const rules = new Set();
  const binding = {artifact: 'feed', specification: 'controls', class: 'tested', method: 'seeded-test'};
  const graph = {
    schema: 'ocaf.graph.v2', artifacts: {feed: digest('synthetic-feed-a')},
    goals: {retention: digest('synthetic-retention-goal')},
    specifications: {controls: digest(source)}, tools: {checker: digest('synthetic-checker')},
    claims: {}, evidence: {},
  };
  const results = {};
  for (const row of rows) {
    const [control, ids, assumption, observation, falsifier] = row.split('\t');
    assert.ok(control && ids && assumption && observation && falsifier);
    assert.ok(!Object.hasOwn(graph.claims, control));
    for (const id of ids.split(' ')) rules.add(id);
    const procedure = 'replay-' + control;
    graph.tools[procedure] = digest(procedure);
    results[control] = digest('synthetic-owner|issuer-a|observer-b|policy-a|10|100|' + row);
    graph.evidence[control] = {
      ...binding, result: results[control], status: 'Verified', replay: null,
      tools: ['checker', procedure], property: control,
    };
    graph.claims[control] = {
      ...binding, assertion: 'verified', assumptions: [assumption], dependencies: [],
      evidence: [control], goal: 'retention', argument: 'Synthetic replay of ' + ids,
      property: {id: control, statement: observation}, scope: 'synthetic-feed',
      limitations: ['Synthetic graph only.'], qualification: {receipt: null, status: 'not_evaluated'},
      validity: {conditions: ['Issuer and policy remain current.'], issued: 10, expires: 100},
    };
  }
  assert.equal(rows.length, 11);
  assert.deepEqual([...rules].sort(), Array.from({length: 40}, (_, i) => 'U' + String(i+1).padStart(2,'0')));
  const bytes = canonical(graph);
  writeFileSync(file, bytes);
  const current = {
    schema: 'ocaf.current.v2', goals: graph.goals, specifications: graph.specifications,
    artifacts: graph.artifacts, tools: graph.tools, evidence: results,
  };
  function replay(tick, mutate, withdrawn) {
    const copy = structuredClone(current);
    mutate(copy);
    writeFileSync(snapshot, canonical(copy));
    const run = spawnSync(process.execPath,
      ['ocaf.mjs', 'graph', file, digest(bytes).slice(7), snapshot, String(tick)], {encoding:'utf8'});
    assert.equal(run.status, withdrawn.length ? 1 : 0, run.stderr);
    const report = JSON.parse(run.stdout);
    for (const key of Object.keys(graph.claims)) {
      assert.equal(report.claims[key].status, withdrawn.includes(key) ? 'withdrawn' : 'supported');
    }
  }
  const all = Object.keys(graph.claims);
  replay(10, () => {}, []);
  replay(99, () => {}, []);
  replay(9, () => {}, all);
  replay(100, () => {}, all);
  replay(10, c => { delete c.artifacts.feed; }, all);
  replay(10, c => { delete c.evidence.availability; }, ['availability']);
  replay(10, c => { c.tools['replay-integrity'] = digest('changed'); }, ['integrity']);
  replay(10, c => { c.evidence.authority = digest('other-issuer'); }, ['authority']);
});
