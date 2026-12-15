// SPDX-License-Identifier: MIT
export const profiles = [
  ['Payment approval', 'distinct reviewers', 'enough approvals', 'no override'],
  ['Risk appetite', 'within approved exposure'],
  ['Four eyes', 'two approvals', 'different people'],
  ['Customer due diligence', 'onboarding complete', 'checks current'],
  ['Sanctions screening', 'screened', 'cleared'],
  ['AML investigation', 'evidence complete', 'closure approved'],
  ['Consumer outcomes', 'outcomes checked', 'adverse findings triaged'],
  ['Operational resilience', 'recovery exercised', 'impact tolerance met'],
  ['Third-party risk', 'supplier assessed', 'assessment current'],
  ['Data protection', 'destination permitted', 'purpose permitted'],
  ['Change management', 'candidate qualified', 'change approved'],
  ['Reporting', 'source recorded', 'transformation recorded'],
  ['Reconciliation', 'breaks visible', 'overdue breaks escalated'],
  ['AI governance', 'model approved', 'configuration approved'],
  ['Policy exception', 'owner approved', 'in scope', 'unexpired'],
  ['Access recertification', 'entitlement current', 'access reviewed']
];
export const ids = profiles.map((_, i) => 'RC-' + String(i + 1).padStart(3, '0'));
export const dimensions = ['obligation','policy','control','model','software','permissions','environment','procedure'];
export const actors = ['None','Alice','Bob','Agent','Service','Carol'];
const code = name => actors.indexOf(name);
const check = ok => { if (!ok) throw new Error('Invalid OCAF profile input'); };
const keys = (x, fields) => check(x && typeof x === 'object' && !Array.isArray(x)
  && JSON.stringify(Object.keys(x)) === JSON.stringify(fields));
const integer = n => check(Number.isInteger(n) && n >= 0 && n <= 2147483647);
export function context(value) {
  keys(value, dimensions);
  for (const version of Object.values(value)) check(typeof version === 'string' && /^[A-Za-z0-9._-]{1,64}$/.test(version));
  return value;
}
export function graph(id) {
  check(ids.includes(id));
  return [['obligation','policy'],['policy',id],...[...dimensions.slice(2)].map(d=>[d,id]),[id,'evidence'],['evidence','argument'],['argument','claim']];
}
export function impact(id, start, upstream=false) {
  const edges=graph(id).map(pair=>upstream ? pair.reverse() : pair);
  check(edges.flat().includes(start));
  const seen=new Set([start]);
  for(const node of seen) for(const [a,b] of edges) if(a===node) seen.add(b);
  return [...seen];
}
export function decide(core,id,input) {
  const i=ids.indexOf(id);
  check(i>=0);
  let mask;
  if (i === 0) {
    keys(input,['initiator','first','second','pounds','override']);
    integer(input.pounds);
    check(typeof input.override==='boolean');
    mask=core.payment(code(input.initiator),code(input.first),code(input.second),input.pounds,+input.override);
  } else {
    const n=profiles[i].length-1;
    check(Array.isArray(input)&&input.length===n&&input.every(x=>typeof x==='boolean'));
    mask=core.requirements((1<<n)-1,input.reduce((m,v,j)=>m|(+v<<j),0));
  }
  check(mask>=0);
  return {decision:mask===0?'allow':'block', unmet:profiles[i].slice(1).filter((_,j)=>mask & (1<<j))};
}
export function record(core,id,input,versions,issued,expires) {
  const {decision}=decide(core,id,input);
  integer(issued);integer(expires);check(issued<expires);
  return {profile:'ocaf.synthetic.v1',id,claim:'Recorded decision follows '+id,
    argument:'Replay the control against the recorded inputs',
    assumption:'Identities and observations are complete and accurate',
    owner:'Example Risk Office',producer:'Synthetic Lab',context:context(versions),
    issued,expires,input,observed:decision,check:'pass'};
}
export function verify(core,raw,current,tick) {
  integer(tick);context(current);
  const p=JSON.parse(raw);
  const expected=record(core,p.id,p.input,p.context,p.issued,p.expires);
  check(['allow','block'].includes(p.observed)&&['pass','fail'].includes(p.check));
  check(raw===JSON.stringify({...expected,observed:p.observed,check:p.check}));
  const changed=dimensions.filter(k=>p.context[k]!==current[k]);
  const mask=core.assess(+(changed.length===0),+(tick>=p.issued&&tick<p.expires),
    +(p.observed===expected.observed),+(p.check==='pass'));
  const reasons=['changed','outside_validity','conflict','failed_observation'].filter((_,i)=>mask & (1<<i));
  return {id:p.id,tick,assessment:mask===0?'supported_synthetic':'reassess',reasons,
    changed,observed:p.observed,replayed:expected.observed,independence:'unestablished',edges:graph(p.id)};
}
