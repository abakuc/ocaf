import {ids,profiles,dimensions,actors} from '../demo/profile.mjs';
const closed=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
const tick={type:'integer',minimum:0,maximum:2147483647};
const context=closed(Object.fromEntries(dimensions.map(k=>[k,{type:'string',pattern:'^[A-Za-z0-9._-]{1,64}$'}])));
const people=['Alice','Bob','Carol'];
const payment=closed({initiator:{enum:actors.slice(1,5)},first:{enum:people},second:{enum:['None',...people]},
 pounds:{type:'integer',minimum:5000,maximum:150000,multipleOf:5000},override:{type:'boolean'}});
const schema={$schema:'https://json-schema.org/draft/2020-12/schema',
 ...closed({profile:{const:'ocaf.synthetic.v1'},id:{enum:ids},claim:{type:'string'},
 argument:{const:'Replay the control against the recorded inputs'},
 assumption:{const:'Identities and observations are complete and accurate'},
 owner:{const:'Example Risk Office'},producer:{const:'Synthetic Lab'},context,
 issued:tick,expires:tick,input:{},observed:{enum:['allow','block']},check:{enum:['pass','fail']}}),
 oneOf:ids.map((id,i)=>{
  const n=profiles[i].length-1;
  return {properties:{id:{const:id},claim:{const:'Recorded decision follows '+id},
   input:i?{type:'array',items:{type:'boolean'},minItems:n,maxItems:n}:payment}};
 })};
console.log(JSON.stringify(schema,null,2));
