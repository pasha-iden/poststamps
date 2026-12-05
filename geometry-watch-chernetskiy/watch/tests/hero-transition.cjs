const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const path=require('node:path'),os=require('node:os');
(async()=>{
 const browser=await chromium.connectOverCDP('http://127.0.0.1:9223');
 for(const [name,width,height] of [['desktop',1440,1000],['mobile',390,844]]){
  const context=await browser.newContext({viewport:{width,height}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/');
  await page.waitForSelector('#watch-model[data-ready=true]');
  assert.equal(await page.locator('#watch-model').count(),1);
  assert.equal(await page.locator('#watch-model').getAttribute('data-interactive'),'false');
  await page.screenshot({path:path.join(os.tmpdir(),'watch-preview','transition-'+name+'-hero.png')});
  const finish=await page.locator('[data-watch-view]').evaluate(e=>e.getBoundingClientRect().top+scrollY+35-Math.max(20,(innerHeight-(e.clientHeight-90))/2));
  await page.evaluate(y=>window.scrollTo({top:y/2,behavior:'instant'}),finish);
  await page.waitForFunction(()=>Number(document.querySelector('#watch-model').dataset.progress)>0.1);
  await page.screenshot({path:path.join(os.tmpdir(),'watch-preview','transition-'+name+'-middle.png')});
  await page.evaluate(y=>window.scrollTo({top:y+2,behavior:'instant'}),finish);
  await page.waitForSelector('#watch-model[data-interactive=true]');
  await page.screenshot({path:path.join(os.tmpdir(),'watch-preview','transition-'+name+'-viewer.png')});
  await page.locator('#watch-model').focus();await page.keyboard.press('ArrowRight');
  await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await page.waitForFunction(()=>document.querySelector('#watch-model').dataset.progress==='0.0000');
  assert.equal(await page.locator('#watch-model').getAttribute('tabindex'),'-1');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);console.log('PASS',name,'single canvas, hero/middle/viewer/return, no overflow/errors');
  await context.close();
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
