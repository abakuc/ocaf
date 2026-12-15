import {ids,profiles,dimensions,actors,decide,record,verify,impact} from './profile.mjs';
const el=id=>document.getElementById(id);
const display=(id,value)=>el(id).textContent=value;
const select=(id,names,chosen)=> {
  for(const name of names)el(id).add(new Option(name,name));
  el(id).value=chosen;
};
async function start(){
 const {instance:{exports:core}}=await WebAssembly.instantiate(await (await fetch('./control.wasm')).arrayBuffer());
 const context=await (await fetch('./context.json')).json();
 ids.forEach((id,i)=>el('scenario').add(new Option(id+' · '+profiles[i][0],id)));
 dimensions.forEach(d=>el('change').add(new Option('Changed '+d,d)));
 select('initiator',actors.slice(1,5),'Agent');
 select('first',['Alice','Bob','Carol'],'Bob');
 select('second',['None','Alice','Bob','Carol'],'None');
 let last,url;
 async function update(){
  const id=el('scenario').value,i=ids.indexOf(id);
  if(id!==last){
   el('payment').hidden=i!==0;
   el('facts').replaceChildren();
   if(i)for(const name of profiles[i].slice(1)){
    const label=document.createElement('label'),box=document.createElement('input');
    box.type='checkbox';
    label.append(box,' '+name);
    el('facts').append(label);
   }
   last=id;
  }
  const pounds=Number(el('pounds').value);
  display('amount','£'+pounds.toLocaleString('en-GB'));
  const input=i?[...el('facts').querySelectorAll('input')].map(x=>x.checked):
   {initiator:el('initiator').value,first:el('first').value,second:el('second').value,pounds,override:el('override').checked};
  const {decision,unmet}=decide(core,id,input);
  const raw=JSON.stringify(record(core,id,input,context,0,100));
  const change=el('change').value;
  const current=dimensions.includes(change)?{...context,[change]:'v2'}:context;
  const report=verify(core,raw,current,change==='expiry'?100:10);
  el('decision').dataset.result=decision;
  display('decision',decision==='allow'?'Allow':'Block');
  display('why',unmet.length?'Required conditions missing — '+unmet.join(', ')+'.':'All example conditions hold.');
  display('assessment',report.reasons.length?'Reassess':'Replay matches');
  display('reason',report.changed.length?'Changed '+change+' affects '+impact(id,change).slice(1).join(' → '):
    change?'The original case expired at tick 100.':'The observed decision matches the rule, including any required denial.');
  display('trace',impact(id,'obligation').join(' → ')+'. Other inputs include '+dimensions.slice(2).join(', ')+'.');
  if(url)URL.revokeObjectURL(url);
  const link=el('download');
  const mine=url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
  link.href=url;
  link.download=id+'.json';
  link.hidden=false;
  display('hash','Pending');
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
  if(url===mine)display('hash',Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join(''));
 }
 el('form').oninput=update;
 await update();
}
start().catch(()=>display('decision','Unavailable. Serve the built demo on localhost or HTTPS.'));
