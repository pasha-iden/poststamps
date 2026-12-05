const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
 const browser=await chromium.connectOverCDP('http://127.0.0.1:9223');
 for(const [name,width,height] of [['desktop',1440,1000],['mobile',390,844]]){
  const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/');
  await page.locator('#geometry').scrollIntoViewIfNeeded();
  await page.waitForSelector('#watch-model[data-ready=true]');
  assert.deepEqual(await page.locator('main > section').evaluateAll(nodes=>nodes.map(n=>n.id)),['hero','geometry','specifications','workshop','guarantee','preorder','contacts']);
  assert.equal(await page.locator('#titanium').count(),0);
  assert.equal(await page.locator('#geometry #watch-model').count(),1);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
  assert(await page.locator('img').evaluateAll(nodes=>nodes.every(n=>n.complete&&n.naturalWidth>0)),'photos loaded');
  await page.locator('#order-name').fill('Проверка');
  await page.locator('#order-contact').fill('test@example.com');
  await page.locator('button[type=submit]').click();
  assert.match(await page.locator('#form-status').textContent(),/не отправлена/);
  await page.locator('#watch-model').focus();await page.keyboard.press('ArrowRight');
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:path.join(require('node:os').tmpdir(),'watch-preview','page-'+name+'.png'),fullPage:true});
  assert.deepEqual(errors,[]);console.log('PASS',name,'sections, model, photos, form, no overflow/errors');
  await context.close();
 }
 await browser.close();
})().catch(error=>{console.error(error);process.exit(1)});
