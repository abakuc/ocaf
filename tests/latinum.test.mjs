import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';

const pin='ac7b92a4ed9dc61471f3709dbdcd23b8be6bf0d31960e8a1f1d6108a859d6580';
const packet='examples/latinum-recovery.json';
const run=(context,tick,digest=pin)=>spawnSync(process.execPath,[
  'ocaf.mjs','verify',packet,digest,'examples/latinum-'+context+'.json',String(tick)
],{encoding:'utf8'});

test('Latinum recovery evidence cannot establish an impact tolerance',()=>{
  const result=run('context',10);
  assert.equal(result.status,0,result.stderr);
  const report=JSON.parse(result.stdout);
  assert.equal(report.id,'RC-008');
  assert.equal(report.assessment,'supported_synthetic');
  assert.equal(report.replayed,'block');
  assert.equal(report.observed,'block');
  assert.equal(report.packet,pin);
  assert.equal(run('context',10,'0'.repeat(64)).status,2);
});

test('Latinum reassessment follows software change and expiry',()=>{
  for(const [scope,tick,reason] of [['changed',10,'changed'],['context',100,'outside_validity']]){
    const result=run(scope,tick);
    assert.equal(result.status,1,result.stderr);
    const report=JSON.parse(result.stdout);
    assert.equal(report.assessment,'reassess');
    assert.deepEqual(report.reasons,[reason]);
    if(scope==='changed')assert.deepEqual(report.changed,['software']);
  }
});

test('console upgrade invalidates previous evidence and still needs a measured target',()=>{
  const old=run('console-context',10);
  assert.equal(old.status,1,old.stderr);
  assert.deepEqual(JSON.parse(old.stdout).changed,['software']);
  for(const [context,tick,exit] of [['console-context',10,0],['context',10,1],['console-context',100,1]]){
    const result=spawnSync(process.execPath,[
      'ocaf.mjs','verify','examples/latinum-console.json','de47e2a0a511bc14c539a66f26a5430d52c69713748919861d23ba28bc65f074',
      'examples/latinum-'+context+'.json',String(tick)
    ],{encoding:'utf8'});
    assert.equal(result.status,exit,result.stderr);
    const report=JSON.parse(result.stdout);
    assert.equal(report.assessment,exit?'reassess':'supported_synthetic');
    if(!exit) assert.equal(report.replayed,'block');
  }
});
