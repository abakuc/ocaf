const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch(process.env.OCAF_CHROMIUM==='bundled' ? {} : {channel:'chrome'});
 try{
  const page=await browser.newPage();
  page.setDefaultTimeout(7000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8080/');
  await page.waitForSelector('#download:visible');
  await page.waitForFunction(()=>document.querySelector('#hash').textContent.length===64);
  assert.equal(await page.textContent('#hash'),require('fs').readFileSync('examples/SHA256SUMS','utf8').slice(0,64));
  assert.equal(await page.textContent('#decision'),'Block');
  await require('./payment-ui.cjs')(browser,page);
  await page.selectOption('#second','Alice');
  assert.equal(await page.textContent('#decision'),'Allow');
  await page.selectOption('#change','policy');
  assert.equal(await page.textContent('#assessment'),'Reassess');
  await page.selectOption('#change','');
  await page.setViewportSize({width:320,height:740});
  for(let i=1;i<16;i++){
   await page.selectOption('#scenario',{index:i});
   assert.equal(await page.textContent('#decision'),'Block');
   for(const box of await page.locator('#facts input').all())await box.check();
   assert.equal(await page.textContent('#decision'),'Allow');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
