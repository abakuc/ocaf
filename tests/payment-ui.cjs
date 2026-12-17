// SPDX-License-Identifier: MIT
const assert = require('node:assert/strict');
const fs = require('node:fs');
const crypto = require('node:crypto');

module.exports = async function paymentUI(browser, page) {
  const {actions, compare} = await import('./ui-profile.mjs');
  const demand = {permitted:['download'], required:['download']};
  const exposed = p => p.locator('a:visible,button:visible,input[type=submit]:visible')
    .evaluateAll(nodes => nodes.map(n => n.id));
  actions({...demand, exposed:await exposed(page)});

  // The downloaded packet must be the exact independently pinned denial fixture.
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#download')]);
  const bytes = fs.readFileSync(await download.path());
  assert.deepEqual(bytes, fs.readFileSync('examples/payment.json'));
  const digest = crypto.createHash('sha256').update(bytes).digest('hex');
  assert.equal(digest, fs.readFileSync('examples/SHA256SUMS','utf8').slice(0,64));

  // Exercise a complete reviewer change without a pointer or programmatic focus.
  await page.reload();
  await page.waitForSelector('#download:visible');
  for (const id of ['scenario','initiator','first','second']) {
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), id);
  }
  await page.keyboard.press('ArrowDown');
  assert.equal(await page.inputValue('#second'), 'Alice');
  assert.equal(await page.textContent('#decision'), 'Allow');
  await page.keyboard.press('Home');
  assert.equal(await page.textContent('#decision'), 'Block');
  const updated = await page.evaluate(() => {
    const result = document.querySelector('#decision');
    return result.closest('[aria-live]')?.getAttribute('aria-live');
  });
  assert.equal(updated,'polite');

  // Independent expected outcomes from specs/protocol.md. No profile or Wasm import.
  const totals = await page.evaluate(() => {
    const el = id => document.getElementById(id);
    const domains = {initiator:['Alice','Bob','Agent','Service'],
      first:['Alice','Bob','Carol'], second:['None','Alice','Bob','Carol']};
    for (const [id,values] of Object.entries(domains)) {
      const actual = [...el(id).options].map(o => o.value);
      if (JSON.stringify(actual) !== JSON.stringify(values)) throw Error(id+' domain changed');
    }
    const counts = {Allow:0, Block:0};
    for (const who of domains.initiator)
      for (const first of domains.first)
        for (const second of domains.second)
          for (let amount=5000; amount<=150000; amount+=5000)
            for (const override of [false,true]) {
              el('initiator').value = who;
              el('first').value = first;
              el('second').value = second;
              el('pounds').value = String(amount);
              if (el('pounds').valueAsNumber !== amount) throw Error('amount bounded incorrectly');
              el('override').checked = override;
              const reviewers = second === 'None' ? [first] : [first,second];
              const expected = !override && !reviewers.includes(who) &&
                new Set(reviewers).size === reviewers.length &&
                reviewers.length >= (amount > 50000 ? 2 : 1) ? 'Allow' : 'Block';
              el('override').dispatchEvent(new Event('input',{bubbles:true}));
              const actual = el('decision').textContent;
              if (actual !== expected) throw Error(JSON.stringify({who,first,second,amount,override,expected,actual}));
              counts[actual]++;
            }
    return counts;
  });
  assert.equal(totals.Allow + totals.Block, 2880);
  await page.reload();
  await page.waitForSelector('#download:visible');
  for (const change of ['obligation','policy','control','model','software','permissions','environment','procedure','expiry']) {
    await page.selectOption('#change',change);
    assert.equal(await page.textContent('#assessment'),'Reassess');
    await page.selectOption('#change','');
    assert.equal(await page.textContent('#assessment'),'Replay matches');
  }
  for (const width of [320,1280]) {
    await page.setViewportSize({width,height:740});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  const failed = await browser.newPage();
  try {
    await failed.route('**/control.wasm', route => route.abort());
    await failed.goto('http://127.0.0.1:8080/');
    await failed.getByText(/^Unavailable/).waitFor({timeout:7000});
    actions({exposed:await exposed(failed),permitted:[],required:[]});
    assert.equal(await failed.textContent('#assessment'),'');
  } finally { await failed.close(); }

  const files = ['index.html','app.mjs','profile.mjs','context.json','control.wasm','style.css'];
  const metrics = {moduleBytes:0,wasmBytes:0,assetBytes:0};
  const assets = {};
  for (const file of files) {
    const data = fs.readFileSync('demo/'+file);
    assets[file] = crypto.createHash('sha256').update(data).digest('hex');
    metrics.assetBytes += data.length;
    if (file.endsWith('.mjs')) metrics.moduleBytes += data.length;
    if (file.endsWith('.wasm')) metrics.wasmBytes += data.length;
  }
  const fresh = await browser.newPage();
  try {
    const requests = [];
    fresh.on('request', r => requests.push(r.url()));
    await fresh.goto('http://127.0.0.1:8080/');
    await fresh.waitForFunction(() => document.querySelector('#hash').textContent.length===64);
    const load = await fresh.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0];
      const rows = [nav,...performance.getEntriesByType('resource')];
      return {transferBytes:rows.reduce((n,e)=>n+e.transferSize,0),
        decodedBytes:rows.reduce((n,e)=>n+e.decodedBodySize,0), observedReadyMs:performance.now()};
    });
    const initial = requests.length;
    await fresh.selectOption('#second','Alice');
    await fresh.waitForFunction(pin => {
      const hash = document.querySelector('#hash').textContent;
      return hash.length===64 && hash!==pin;
    },digest);
    assert.equal(await fresh.textContent('#decision'),'Allow');
    // RC-001 is local by contract. A reviewer change needs no network.
    const costs = compare({}, {...metrics,initialRequests:initial,reviewRequests:requests.length-initial},
      {reviewRequests:0});
    console.log(JSON.stringify({browser:browser.version(),assets,digest,totals,requests,load,costs}));
    assert.equal(costs.find(c=>c.metric==='reviewRequests').result,'within');
  } finally { await fresh.close(); }
};
