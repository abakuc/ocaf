import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const source=process.argv[2];
if(!/^[a-f0-9]{40}$/.test(source))throw Error('Invalid source');
const assets=['context.json','control.wasm','derivation-replay.json','graph-changed-replay.json','graph-changed.json','graph-current.json','graph-derivation.json','graph-replay.json','graph.json','latinum-changed.json','latinum-console-context.json','latinum-console-observation.json','latinum-console-replay.json','latinum-console.json','latinum-context.json','latinum-observation.json','latinum-recovery.json','latinum-replay.json','observation.json','ocaf.mjs','oscal.mjs','payment.json','profile.mjs','replay.json'].map(name=>{
 const data=readFileSync('transport/assets/'+name);
 return {name,role:name==='control.wasm'?'browser_wasm':'metadata',sha256:'sha256:'+createHash('sha256').update(data).digest('hex'),size:data.length};
});
console.log(JSON.stringify({assets,schema:'unimatrix.release.v1',source,version:'ocaf-synthetic.1'}));
