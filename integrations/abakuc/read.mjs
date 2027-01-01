import {createPublicKey, verify} from 'node:crypto';

const issuer = 'https://abakuc.com/auth';
const resource = 'https://abakuc.com/mcp';
const version = '2025-11-25';
const scope = 'release:read';
const requireValid = value => { if (!value) throw Error('Invalid workload observation'); };

function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  return '{' + Object.keys(value).sort().map(k =>
    JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
}

async function post(fetcher, url, headers, body, notification = false) {
  const r = await fetcher(url, {method:'POST', redirect:'error', credentials:'omit',
    signal:AbortSignal.timeout(15000), headers, body});
  requireValid(r.status === (notification ? 202 : 200));
  if (notification) return;
  requireValid(/^application\/json\b/i.test(r.headers.get('content-type')));
  const chunks = [];
  let size = 0;
  for await (const chunk of r.body) {
    size += chunk.length;
    requireValid(size <= 1048576);
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

// Only fixed read operations. Neither credentials nor raw tool responses leave the action.
export async function read(core, env, fetcher = fetch) {
  const {BINDING: binding, PIN: pin, TAG: tag, DIGEST: image_digest} = env;
  requireValid(env.GITHUB_EVENT_NAME === 'workflow_dispatch' && env.GITHUB_REF === 'refs/heads/main'
    && env.RUNNER_ENVIRONMENT === 'github-hosted' && typeof binding === 'string'
    && /^[A-Za-z0-9_-]{22,80}$/.test(binding));
  if (tag || image_digest) {
    requireValid(tag && /^[A-Za-z0-9][A-Za-z0-9._+-]{0,127}$/.test(tag)
      && /^sha256:[a-f0-9]{64}$/.test(image_digest) && /^[a-zA-Z0-9_-]{43}$/.test(pin));
  }
  const jwt = await core.getIDToken(issuer);
  requireValid(typeof jwt === 'string' && jwt.length > 0);
  const auth = await post(fetcher, issuer+'/token', {}, new URLSearchParams({
    grant_type:'urn:ietf:params:oauth:grant-type:token-exchange',
    subject_token_type:'urn:ietf:params:oauth:token-type:jwt',
    subject_token:jwt, resource, scope, binding
  }));
  requireValid(auth.token_type === 'Bearer' && auth.scope === scope &&
    auth.issued_token_type === 'urn:ietf:params:oauth:token-type:access_token' &&
    Number.isInteger(auth.expires_in) && auth.expires_in > 0 && auth.expires_in <= 300 &&
    typeof auth.access_token === 'string' && auth.access_token.length > 0 && !('refresh_token' in auth));
  core.setSecret(auth.access_token);
  let serial = 0;
  async function rpc(method, params, notify = false) {
    const id = notify ? undefined : ++serial;
    const response = await post(fetcher, resource, {
      Authorization:'Bearer '+auth.access_token, 'Content-Type':'application/json',
      Accept:'application/json, text/event-stream', 'MCP-Protocol-Version':version
    }, JSON.stringify({jsonrpc:'2.0', id, method, params}), notify);
    if (notify) return;
    requireValid(response.jsonrpc === '2.0' && response.id === id && !response.error && response.result);
    return response.result;
  }
  const hello = await rpc('initialize', {protocolVersion:version, capabilities:{},
    clientInfo:{name:'ocaf-read',version:'1'}});
  requireValid(hello.protocolVersion === version && hello.serverInfo?.name === 'abakuc' && hello.capabilities?.tools);
  await rpc('notifications/initialized', {}, true);
  const {tools, nextCursor} = await rpc('tools/list', {});
  requireValid(!nextCursor && tools.length === 2 &&
    ['get_release_keys','get_release_decision'].every(name =>
      tools.some(t => t.name === name && t.annotations?.readOnlyHint === true)));
  async function call(name, args) {
    const r = await rpc('tools/call', {name, arguments:args});
    requireValid(r.isError === false && r.structuredContent);
    return r.structuredContent;
  }
  const {keys} = await call('get_release_keys', {});
  requireValid(Array.isArray(keys) && keys.length && keys.every(k =>
    k.kid && k.jwk?.kty === 'OKP' && k.jwk.crv === 'Ed25519' &&
    /^[a-zA-Z0-9_-]{43}$/.test(k.jwk.x) && !('d' in k.jwk)));
  if (!tag) return 'release keys retrieved';
  const {kid, body, signature} = await call('get_release_decision', {tag, image_digest});
  requireValid(keys.some(k => k.kid === kid && k.jwk.x === pin));
  const publicKey = createPublicKey({format:'jwk',key:{kty:'OKP',crv:'Ed25519',x:pin}});
  requireValid(verify(null, Buffer.from(canonical(body)), publicKey, Buffer.from(signature,'base64url')));
  const issued = Date.parse(body.issued_at), expires = Date.parse(body.expires_at), now = Date.now();
  requireValid(body.schema === 1 && body.binding === binding && body.release.tag === tag &&
    body.release.image_digest === image_digest && issued <= now && now < expires && expires-issued <= 600000);
  requireValid(['open','accepted','changes_requested','superseded'].includes(body.state));
  return 'signed release record observed (' + body.state + ')';
}
