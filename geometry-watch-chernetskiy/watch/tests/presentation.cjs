const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const path=require('node:path'),os=require('node:os');
(async()=>{
 const browser=await chromium.connectOverCDP('http://127.0.0.1:9223');
 const context=await browser.newContext({viewport:{width:720,height:700},reducedMotion:'reduce'});
 try{
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#watch-hero-model')?.dataset.illumination==='1.0000');
  assert.equal(await page.locator('#watch-model').getAttribute('data-ready'),'true','viewer warmed before scrolling');
  assert.equal(await page.locator('.watch-presentation').count(),0);
  assert.equal(await page.locator('#hero .hero-photo').count(),0);
  assert(await page.evaluate(()=>document.querySelector('#geometry').getBoundingClientRect().top>=document.querySelector('#hero').getBoundingClientRect().bottom));
  assert.equal(await page.locator('.hero-copy').evaluate(e=>getComputedStyle(e).opacity),'1');
  assert(await page.evaluate(()=>window.dispatchEvent(new WheelEvent('wheel',{deltaY:100,cancelable:true}))));
  await page.screenshot({path:path.join(os.tmpdir(),'watch-preview','separate-hero.png'),timeout:20000});
  await page.locator('[data-watch-view]').evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
  await page.waitForTimeout(500);
  assert.equal(await page.locator('#watch-model').getAttribute('data-illumination'),'1.0000');
  await page.screenshot({path:path.join(os.tmpdir(),'watch-preview','separate-viewer.png'),timeout:20000});
  const before=await page.evaluate(()=>logWatchPose().quaternion);
  await page.locator('#watch-model').focus();await page.keyboard.press('ArrowRight');
  assert.notDeepEqual(await page.evaluate(()=>logWatchPose().quaternion),before);
  await page.setViewportSize({width:390,height:844});
  await page.waitForTimeout(500);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.locator('#hero').evaluate(e=>e.scrollIntoView({behavior:'instant'}));
  await page.waitForTimeout(500);
  await page.screenshot({path:path.join(os.tmpdir(),'watch-preview','mobile-hero.png')});
  assert.deepEqual(errors,[]);
  console.log('PASS: separate sections, hero entrance, native scroll, rotation, mobile width, no WebGL errors');
 }finally{await context.close();await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
