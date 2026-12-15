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
  } else throw Error('verify CASE SHA256 CONTEXT TICK | oscal CASE SHA256 CONTEXT TICK PLAN COLLECTED | impact ID NODE | trace ID NODE');
} catch(error) {
  console.error(JSON.stringify({error:error instanceof SyntaxError?'Invalid JSON':error.message}));
  process.exitCode=2;
}
