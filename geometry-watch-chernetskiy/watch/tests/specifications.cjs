const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const path=require('node:path'),os=require('node:os');
(async()=>{
 const browser=await chromium.connectOverCDP('http://127.0.0.1:9223');
 const context=await browser.newContext({viewport:{width:1440,height:1100}});
 try{
  const page=await context.newPage();
  await page.route('**/watch/js/watch.js',r=>r.fulfill({contentType:'text/javascript',body:''}));
  await page.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
  const section=page.locator('#specifications');
  for(const width of [1440,390]){
   await page.setViewportSize({width,height:1100});
   await section.scrollIntoViewIfNeeded();
   await page.locator('.engineering-drawing').evaluate(e=>e.decode());
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.equal(await section.locator('.engineering-labels>div').count(),9);
   assert.equal(await section.locator('dl').count(),1,'one unified specification list');
   assert.equal(await section.locator('.engineering-labels').evaluate(e=>getComputedStyle(e).display),width>760?'grid':'block');
   await section.screenshot({path:path.join(os.tmpdir(),'watch-preview','specs-'+width+'.png')});
  }
  console.log('PASS: static assembly loaded, nine specifications, desktop/mobile without horizontal overflow');
 }finally{await context.close();await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
