const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const path=require('node:path'),os=require('node:os');
(async()=>{
 const browser=await chromium.connectOverCDP('http://127.0.0.1:9223');
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 try{
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/watch/js/watch.js',r=>r.fulfill({contentType:'text/javascript',body:''}));
  await page.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
  const canvas=page.locator('.light-geometry-canvas');
  const snapshot=()=>canvas.evaluate(c=>c.toDataURL());
  const checkDensity=async()=>assert(await canvas.evaluate(c=>{
   const r=c.parentElement.getBoundingClientRect();
   return Number(c.dataset.focusCount)===Math.max(1,Math.round(r.width*r.height/(1440*900/28)));
  }),'focus count scales with CSS area');
  await page.locator('#preorder').scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await checkDensity();
  const first=await snapshot();await page.waitForTimeout(500);
  assert.notEqual(await snapshot(),first,'visible animation');
  await page.screenshot({path:path.join(os.tmpdir(),'watch-preview','light-background.png')});
  await page.emulateMedia({reducedMotion:'reduce'});
  const frozen=await snapshot();await page.waitForTimeout(200);
  assert.equal(await snapshot(),frozen,'reduced motion is static');
  await page.setViewportSize({width:390,height:844});
  await page.waitForTimeout(200);
  await checkDensity();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.locator('#order-name').fill('Тест');
  assert.equal(await page.locator('#order-name').inputValue(),'Тест');
  await page.screenshot({path:path.join(os.tmpdir(),'watch-preview','light-background-mobile.png')});
  assert.deepEqual(errors,[]);
  console.log('PASS: animated background, reduced motion, mobile width, form interaction');
 }finally{await context.close();await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
