// Offline projection into the existing profile. No input can grant qualification.
import {createHash} from 'node:crypto'
import {readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'

const controls = {
  conservation:'Posted debits and credits match the scale-seven movement at every prefix.',
  uniqueness:'Each site has one owner after purchase and retries add no second effect.',
  atomicity:'The linked round trip has both ordered legs and the expected link flag.',
  isolation:'Wrong credentials and foreign scope writes fail without additional effects.',
  recovery:'Replaying an acknowledged reserve after restart and one delivery preserves effects.',
  reconciliation:'All engine effects, delivery counters and provider completion records agree.'
}
const digest = bytes => 'sha256:'+createHash('sha256').update(bytes).digest('hex')
const canonical = obj => JSON.stringify(obj, (_,v) =>
  v && typeof v==='object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])) : v)

export function project(bytes, expected, pins) {
  if (digest(bytes)!==expected) throw Error('readback digest')
  const keys=['artifact','goal','specification','tool']
  if (Object.keys(pins).sort().join()!=keys.join() ||
      keys.some(k=>typeof pins[k]!=='string'||!/^sha256:[0-9a-f]{64}$/.test(pins[k])))
    throw Error('invalid pins')
  const results=JSON.parse(bytes)
  if (!Array.isArray(results)||results.length!==3) throw Error('incomplete profiles')
  for (const [i,name] of ['aws','cloudflare','gcp'].entries()) {
    const r=results[i]
    if (r.Profile!==name || r.Rig!==results[0].Rig || !/^[0-9a-f]{40}$/.test(r.Rig) ||
        r.Mismatches!==null || r.Semantics!==results[0].Semantics || !/^[0-9a-f]{64}$/.test(r.Semantics) ||
        r.Accounts!==10 || r.Transfers!==158 || r.Deliveries!==159 || r.Records!==676 ||
        Object.keys(r).sort().join()!=='Accounts,Deliveries,Digests,Mismatches,Profile,Records,Rig,Semantics,Transfers' ||
        ['cleanup','images','inputs','instructions','launch','ledger.jsonl','market.jsonl','namespace','profile','schedule','services','sources','status','store.json']
          .some(k=>!/^[0-9a-f]{64}$/.test(r.Digests[k]))) throw Error('invalid comparison')
  }
  const shared={artifacts:{market:pins.artifact},goals:{market:pins.goal},
    specifications:{rules:pins.specification},tools:{reader:pins.tool}}
  const graph={...shared,schema:'ocaf.graph.v2',claims:{},evidence:{}}
  const current={...shared,schema:'ocaf.current.v2',evidence:{}}
  for (const [id,statement] of Object.entries(controls)) {
    const scope={method:'seeded-test',artifact:'market',specification:'rules'}
    graph.claims[id]={...scope,goal:'market',assertion:'not_established',assumptions:['synthetic-inputs'],
      class:'tested',dependencies:[],evidence:[id],scope:'synthetic-market',property:{id,statement},
      argument:'A comparison is available. Independent observation and reviewer admission are outstanding.',
      limitations:['Two games of 96 turns. No broker crash, intermediate visibility or production claim.'],
      qualification:{receipt:null,status:'not_evaluated'},
      validity:{issued:0,expires:100,conditions:['Same sources, operator, schedule and tool.']}}
    graph.evidence[id]={...scope,property:id,class:'unknown',status:'Inconclusive',
      tools:['reader'],result:expected,replay:null}
    current.evidence[id]=expected
  }
  return [canonical(graph),canonical(current)]
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [report,pin,inputs,dir]=process.argv.slice(2)
  const [graph,current]=project(readFileSync(report),pin,JSON.parse(readFileSync(inputs)))
  for (const [name,data] of [['graph',graph],['current',current]])
    writeFileSync(join(dir,name+'.json'),data,{flag:'wx',mode:0o600})
  console.log(digest(graph).slice(7))
}
