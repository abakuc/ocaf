#!/usr/bin/env node
// SPDX-License-Identifier: MIT
import {exportObservation} from './oscal.mjs';
import {openSync,readSync,closeSync,fstatSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {impact,verify} from './demo/profile.mjs';
const digest=b=>createHash('sha256').update(b).digest('hex');
function read(path) {
  const fd=openSync(path,'r');
  try {
    if(!fstatSync(fd).isFile()) throw Error('Regular files only');
    const bytes=Buffer.alloc(65537);
    let n=0;
    while(n<bytes.length){
      const got=readSync(fd,bytes,n,bytes.length-n,null);
      if(!got)break;
      n+=got;
    }
    if(n>65536||bytes.subarray(0,n).some(b=>b>127))throw Error('Expected ASCII up to 64 KiB');
    return bytes.subarray(0,n).toString();
  } finally {closeSync(fd)}
}
try {
  const [cmd,...args]=process.argv.slice(2);
  if(['impact','trace'].includes(cmd)&&args.length===2){
    console.log(JSON.stringify(impact(...args,cmd==='trace')));
  } else if((cmd==='verify'&&args.length===4)||(cmd==='oscal'&&args.length===6)){
    const [file,pin,scope,time]=args;
    const raw=read(file),current=read(scope);
    if(digest(raw)!==pin)throw Error('Digest mismatch');
    if(!/^(0|[1-9][0-9]{0,9})$/.test(time))throw Error('Invalid tick');
    const versions=JSON.parse(current);
    if(JSON.stringify(versions)!==current.trim())throw Error('Noncanonical context');
    const wasm=readFileSync(new URL('./demo/control.wasm',import.meta.url));
    const {instance}=await WebAssembly.instantiate(wasm);
    const report=verify(instance.exports,raw,versions,Number(time));
    const bound={...report,packet:pin,current:digest(current),checker:digest(wasm)};
    console.log(JSON.stringify(cmd==='oscal'?exportObservation(bound,args[4],args[5]):bound));
    if(report.reasons.length)process.exitCode=1;
  } else if(cmd==='graph'&&args.length===4){
    // Profile 2 glue: the Rust core admits and evaluates; this only moves bytes.
    const [file,pin,scope,time]=args;
    const raw=Buffer.from(read(file)),current=Buffer.from(read(scope));
    if(digest(raw)!==pin)throw Error('Digest mismatch');
    if(!/^(0|[1-9][0-9]{0,9})$/.test(time)||Number(time)>4294967295)throw Error('Invalid tick');
    const wasm=readFileSync(new URL('./demo/control.wasm',import.meta.url));
    const {instance:{exports:core}}=await WebAssembly.instantiate(wasm);
    const at=core.graph_input();
    new Uint8Array(core.memory.buffer).set(Buffer.concat([raw,current]),at);
    const n=core.graph_evaluate(raw.length,current.length,Number(time));
    if(!n)throw Error('Report too large');
    const out=JSON.parse(Buffer.from(core.memory.buffer,core.graph_output(),Math.abs(n)).toString());
    if(n<0)throw Error(out.error+(out.at?' at '+out.at:''));
    console.log(JSON.stringify({...out,graph:pin,current:digest(current),checker:digest(wasm)}));
    if(Object.values(out.claims).some(c=>c.status==='withdrawn'))process.exitCode=1;
  } else throw Error('verify CASE SHA256 CONTEXT TICK | oscal CASE SHA256 CONTEXT TICK PLAN COLLECTED | graph GRAPH SHA256 CURRENT TICK | impact ID NODE | trace ID NODE');
} catch(error) {
  console.error(JSON.stringify({error:error instanceof SyntaxError?'Invalid JSON':error.message}));
  process.exitCode=2;
}
