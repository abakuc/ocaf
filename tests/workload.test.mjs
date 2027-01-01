import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync, sign} from 'node:crypto';
import {read} from '../integrations/abakuc/read.mjs';

const {privateKey,publicKey} = generateKeyPairSync('ed25519');
const jwk = publicKey.export({format:'jwk'});
const env = {BINDING:'a'.repeat(32), PIN:jwk.x, TAG:'v1', DIGEST:'sha256:'+'1'.repeat(64),
  GITHUB_EVENT_NAME:'workflow_dispatch',GITHUB_REF:'refs/heads/main',RUNNER_ENVIRONMENT:'github-hosted'};

function rig(change = '') {
  const requests = [];
  const core = {getIDToken:async audience => {
    assert.equal(audience,'https://abakuc.com/auth');
    return 'fixture';
  },setSecret:value => assert.equal(value,'temporary')};
  const fetcher = async (url, req) => {
    assert.equal(req.redirect,'error');
    assert.equal(req.credentials,'omit');
    if (!requests.length) {
      assert.equal(url,'https://abakuc.com/auth/token');
      assert.equal(req.body.get('subject_token'),'fixture');
      assert.equal(req.body.get('binding'),env.BINDING);
      assert.equal(req.body.get('scope'),'release:read');
      assert.equal(req.body.get('resource'),'https://abakuc.com/mcp');
      requests.push('exchange');
      return Response.json({access_token:'temporary',token_type:'Bearer',expires_in:300,
        issued_token_type:'urn:ietf:params:oauth:token-type:access_token',
        scope:change==='scope'?'release:submit':'release:read'}, {status:change==='quota'?429:200});
    }
    assert.equal(url,'https://abakuc.com/mcp');
    assert.equal(req.headers.Authorization,'Bearer temporary');
    const {id,method,params} = JSON.parse(req.body);
    requests.push(params.name || method);
    const response = result => Response.json({id,jsonrpc:'2.0',result});
    if (method === 'initialize') return response({protocolVersion:'2025-11-25',serverInfo:{name:'abakuc'},capabilities:{tools:{}}});
    if (method === 'notifications/initialized') return new Response(null,{status:202});
    if (method === 'tools/list') return response({tools:['get_release_keys','get_release_decision'].map(name=>({name,annotations:{readOnlyHint:change!=='tools'}}))});
    const tool = structuredContent => response({isError:change==='refused',structuredContent});
    if (params.name === 'get_release_keys') return tool({keys:[{kid:'fixture',jwk}]});
    assert.deepEqual(params.arguments,{tag:'v1',image_digest:env.DIGEST});
    const now = Date.now() - (change==='expired'?700000:0);
    const body = {binding:change==='binding'?'another':env.BINDING,expires_at:new Date(now+600000).toISOString(),
      issued_at:new Date(now).toISOString(),release:{image_digest:env.DIGEST,tag:change==='candidate'?'v2':'v1'},
      schema:1,state:'changes_requested'};
    const signature = sign(null,Buffer.from(JSON.stringify(body)),privateKey).toString('base64url');
    if (change==='modified') body.state='accepted';
    return tool({kid:'fixture',body,signature});
  };
  return {requests,run:overrides => read(core,{...env,...overrides},fetcher)};
}

test('synthetic workload reads only the expected tools and preserves an adverse decision',async()=>{
  const r = rig();
  assert.equal(await r.run(),'signed release record observed (changes_requested)');
  assert.deepEqual(r.requests,['exchange','initialize','notifications/initialized','tools/list','get_release_keys','get_release_decision']);
  const keys = rig();
  assert.equal(await keys.run({TAG:'',DIGEST:'',PIN:''}),'release keys retrieved');
  assert.equal(keys.requests.length,5);
});
test('reject invalid jobs and incomplete candidates before exchange',async()=>{
  for(const override of [{TAG:''},{PIN:''},{BINDING:''},{GITHUB_REF:'refs/heads/topic'},
    {GITHUB_EVENT_NAME:'pull_request_target'},{RUNNER_ENVIRONMENT:'self-hosted'}]) {
    const r=rig();
    await assert.rejects(r.run(override));
    assert.deepEqual(r.requests,[]);
  }
});
test('reject excess authority, quota, tool failure and stale or mismatched records',async()=>{
  for(const change of ['scope','quota','tools','refused','expired','binding','candidate','modified'])
    await assert.rejects(rig(change).run(),/Invalid workload observation/);
  await assert.rejects(rig().run({PIN:'a'.repeat(43)}));
});
