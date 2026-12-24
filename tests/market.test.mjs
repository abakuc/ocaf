import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {project} from '../interop/market.mjs'

const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const pin = data => 'sha256:'+hash(data)
const pins=Object.fromEntries(['goal','tool','specification','artifact'].map(k=>[k,pin(k)]))
const Digests=Object.fromEntries('cleanup images inputs instructions launch ledger.jsonl market.jsonl namespace profile schedule services sources status store.json'.split(' ').map(k=>[k,hash(k)]))
const reports=()=>['aws','cloudflare','gcp'].map(Profile=>({Profile,Digests:{...Digests},Rig:'a'.repeat(40),
  Semantics:hash('same'),Mismatches:null,Accounts:10,Transfers:158,Records:676,Deliveries:159}))

test('incomplete and self-attested market inputs cannot establish a control',()=>{
  for (const change of [x=>x.pop(),x=>delete x[0].Digests.cleanup,x=>x[1].Records--,
    x=>x[1].qualified=true,x=>x[1].Rig='b'.repeat(40),x=>x[0].Mismatches=['title']]) {
    const data=reports()
    change(data)
    const raw=JSON.stringify(data)
    assert.throws(()=>project(raw,pin(raw),pins))
  }
  assert.throws(()=>project(JSON.stringify(reports()),pin('wrong'),pins))
})

test('the existing graph checker withholds all six and withdraws stale references',t=>{
  const dir=mkdtempSync(join(tmpdir(),'market-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const raw=JSON.stringify(reports())
  const [graph,current]=project(raw,pin(raw),pins)
  writeFileSync(join(dir,'graph'),graph)
  const run=(context,tick)=>{
    writeFileSync(join(dir,'current'),context)
    return spawnSync(process.execPath,['ocaf.mjs','graph',join(dir,'graph'),hash(graph),join(dir,'current'),tick],{encoding:'utf8'})
  }
  const result=run(current,'10')
  assert.equal(result.status,0,result.stderr)
  const claims=Object.values(JSON.parse(result.stdout).claims)
  assert.equal(claims.length,6)
  assert.ok(claims.every(c=>c.status==='not_established'&&c.qualification==='not_evaluated'))
  assert.equal(run(current,'100').status,1)
  assert.equal(run(current.replace(pins.tool,pin('changed')),'10').status,1)
})
