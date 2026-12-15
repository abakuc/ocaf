// SPDX-License-Identifier: MIT
import {randomUUID} from 'node:crypto';
export function exportObservation(report,plan,collected) {
  if (!/^https:\/\/[^\s]+$/.test(plan) || plan.length>2048 || new URL(plan).username ||
      new URL(plan).password || new Date(collected).toISOString()!==collected)
    throw Error('Expected an HTTPS plan and ISO UTC timestamp with milliseconds');
  const title='Synthetic control replay '+report.id;
  return {'assessment-results':{
    uuid:randomUUID(),
    metadata:{title,'last-modified':collected,version:'1','oscal-version':'1.2.3'},
    'import-ap':{href:plan},
    results:[{
      uuid:randomUUID(),title,start:collected,
      description:'Single synthetic replay. Independent operation and regulatory compliance remain unevaluated.',
      'reviewed-controls':{'control-selections':[{'include-controls':[{'control-id':report.id.toLowerCase()}]}]},
      observations:[{
        uuid:randomUUID(),methods:['TEST'],collected,
        description:'Replay result '+report.assessment+'. Observed '+report.observed+'. Expected '+report.replayed+'.',
        props:Object.entries(report).filter(([key])=>key!=='edges').map(([name,value])=>({
          ns:'https://github.com/abakuc/ocaf',name,value:Array.isArray(value)?JSON.stringify(value):String(value)
        }))
      }]
    }]
  }};
}
