import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';

const pin=readFileSync('examples/graph.sha256','utf8').split('\n').find(l=>l.endsWith('examples/graph.json')).slice(0,64);
const run=(current,tick='10',digest=pin)=>spawnSync(process.execPath,['ocaf.mjs','graph','examples/graph.json',digest,current,tick],{encoding:'utf8'});

test('profile 2 CLI keeps supported claims and withdraws dependants',()=>{
  const ok=run('examples/graph-current.json');
  assert.equal(ok.status,0,ok.stderr);
  const report=JSON.parse(ok.stdout);
  assert.equal(report.graph,pin);
  assert.equal(report.claims['ledger-balance'].status,'supported');
  assert.equal(report.claims['ledger-reconciliation'].status,'not_established');
  const changed=run('examples/graph-changed.json');
  assert.equal(changed.status,1,changed.stderr);
  const after=JSON.parse(changed.stdout);
  assert.deepEqual(after.changed,['evidence:ledger-derivation']);
  assert.equal(after.claims['ledger-balance'].status,'withdrawn');
  assert.equal(after.claims['escrow-release'].status,'supported');
});

test('profile 2 CLI refuses a wrong pin, a wrong document and a bad tick',()=>{
  assert.equal(run('examples/graph-current.json','10','0'.repeat(64)).status,2);
  assert.match(run('examples/graph.json').stderr,/schema/);
  assert.equal(run('examples/graph-current.json','4294967296').status,2);
  assert.equal(run('examples/graph-current.json','100').status,1);
});

test('the replay pin names the derivation certificate',()=>{
  const graph=JSON.parse(readFileSync('examples/graph.json','utf8'));
  const certificate=JSON.parse(readFileSync('examples/graph-derivation.json','utf8'));
  const replay=graph.evidence['ledger-derivation'].replay;
  assert.equal(replay.pin,certificate.result.pin);
  assert.equal(replay.epoch,certificate.problem.context.epoch);
  assert.equal(graph.specifications['ledger-spec'],certificate.problem.context.specification);
  assert.equal(graph.artifacts['ledger-service'],certificate.problem.context.artifact);
});
