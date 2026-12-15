import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {record,verify,decide,dimensions,ids,profiles,impact} from '../demo/profile.mjs';
const {instance:{exports:core}}=await WebAssembly.instantiate(readFileSync('demo/control.wasm'));
const raw=readFileSync('examples/payment.json','utf8');
const p=JSON.parse(raw), c=p.context;
const replay=(patch={},scope=c,t=10)=>verify(core,JSON.stringify({...p,...patch}),scope,t);
test('canonical denial is supported',()=>{
 assert.equal(JSON.stringify(record(core,p.id,p.input,c,0,100)),raw);
 assert.equal(replay().assessment,'supported_synthetic');
 const decision=fields=>decide(core,p.id,{...p.input,...fields}).decision;
 assert.equal(decision({pounds:50000}),'allow');
 assert.equal(decision({second:'Alice'}),'allow');
 for(const fields of [{},{second:'Bob'},{initiator:'Bob',second:'Alice'},{second:'Alice',override:true}]){
  assert.equal(decision(fields),'block');
 }
 assert.throws(()=>decision({pounds:4295022296}));
});
test('all control paths',()=>{
 for(const [i,id] of ids.entries()){
  assert.deepEqual(impact(id,'policy'),['policy',id,'evidence','argument','claim']);
  for(const key of dimensions) assert.ok(impact(id,'claim',true).includes(key));
  if(!i)continue;
  const facts=profiles[i].slice(1).map(()=>true);
  assert.equal(decide(core,id,facts).decision,'allow');
  facts.forEach((_,j)=>assert.deepEqual(decide(core,id,facts.map((_,k)=>k!==j)).unmet,[profiles[i][j+1]]));
  assert.throws(()=>decide(core,id,[1]));
 }
});
test('scope and time invalidate support without rewriting history',()=>{
 for(const key of dimensions)assert.deepEqual(replay({},{...c,[key]:'new'}).changed,[key]);
 assert.deepEqual(replay({issued:11}).reasons,['outside_validity']);
 assert.deepEqual(replay({observed:'allow',check:'fail'},c,100).reasons,['outside_validity','conflict','failed_observation']);
 assert.equal(replay({},c,99).assessment,'supported_synthetic');
});
test('closed transport',()=>{
 for(const x of [raw+'\n',raw.replace('{','{"id":"RC-001",'),'{','null'])assert.throws(()=>verify(core,x,c,10));
 for(const patch of [{verified:true},{claim:'Safe'},{expires:0},{id:'RC-000'},{input:{...p.input,first:'Agent'}}]) assert.throws(()=>replay(patch));
});
test('offline CLI pin and exit status',()=>{
 const pin=readFileSync('examples/SHA256SUMS','utf8').slice(0,64);
 const run=(hash,t)=>spawnSync(process.execPath,['ocaf.mjs','verify','examples/payment.json',hash,'examples/context.json',t]);
 assert.equal(run(pin,'10').status,0);
 assert.equal(run(pin,'100').status,1);
 assert.equal(run('0'.repeat(64),'10').status,2);
});
test('OSCAL represents a replay only and retains stale results',()=>{
 const pin=readFileSync('examples/SHA256SUMS','utf8').slice(0,64);
 const run=(hash,plan)=>spawnSync(process.execPath,['ocaf.mjs','oscal','examples/payment.json',hash,'examples/context.json','100',plan,'2026-12-15T00:00:00.000Z']);
 const result=run(pin,'https://example.org/plan');
 assert.equal(result.status,1);
 const [row]=JSON.parse(result.stdout)['assessment-results'].results;
 assert.equal(row.findings,undefined);
 const fields=Object.fromEntries(row.observations[0].props.map(x=>[x.name,x.value]));
 assert.equal(fields.assessment,'reassess');
 assert.equal(fields.packet,pin);
 assert.equal(run(pin,'file:///plan').status,2);
 assert.equal(run('0'.repeat(64),'https://example.org/plan').status,2);
});
test('review example stays unassessed and an obligation revision requires review',()=>{
 const review=JSON.parse(readFileSync('examples/segregation-review.json','utf8'));
 assert.equal(review.control,p.id);
 assert.equal(review.applicability,'unassessed');
 assert.equal(review.thresholdOrigin,'synthetic_policy');
 assert.equal(review.obligation,c.obligation);
 assert.equal(review.policy,c.policy);
 assert.equal(replay({},{...c,obligation:'O2'}).assessment,'reassess');
});
