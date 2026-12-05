const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const browser=await chromium.connectOverCDP('http://127.0.0.1:9223');
 const context=await browser.newContext({viewport:{width:1200,height:900},reducedMotion:'reduce'});
 try {
  const page=await context.newPage();
  await page.route('**/watch/js/watch.js',async route=>{
   const response=await route.fetch();
   await route.fulfill({response,body:(await response.text()).replace("canvas.dataset.ready = 'true';","canvas.dataset.ready = 'true'; window.checkWatch={q:watch.quaternion.toArray(),count:tiles.length};")});
  });
  await page.goto('http://127.0.0.1:8765');
  await page.waitForSelector('#watch-model[data-ready=true]');
  const initial=await page.evaluate(()=>window.checkWatch.q);
  const box=await page.locator('#watch-model').boundingBox();
  await page.mouse.move(box.x+box.width/2,box.y+40);await page.mouse.down();
  await page.mouse.move(box.x+box.width/2,box.y+640,{steps:3});await page.mouse.up();
  await page.waitForFunction(q=>window.checkWatch.q.some((v,i)=>Math.abs(v-q[i])>0.1),initial);
  await page.locator('#watch-model').focus();
  await page.keyboard.press('Home');
  await page.waitForFunction(q=>window.checkWatch.q.every((v,i)=>Math.abs(v-q[i])<0.001),initial);
  // Full rotations on all three screen axes, including formerly locked roll.
  for(const key of ['ArrowRight','ArrowDown','e']) {
   const before=await page.evaluate(()=>window.checkWatch.q);
   for(let i=0;i<48;i++)await page.keyboard.press(key);
   await page.waitForFunction(q=>window.checkWatch.q.some((v,i)=>Math.abs(v-q[i])>0.1),before);
  }
  const state=await page.evaluate(()=>window.checkWatch);
  if(state.count!==114||state.q.some(v=>!Number.isFinite(v))||Math.abs(Math.hypot(...state.q)-1)>0.0001)throw Error(JSON.stringify(state));
  await page.screenshot({path:require('node:path').join(require('node:os').tmpdir(),'watch-preview/free-rotation.png')});
  console.log('PASS',state);
 } finally {await context.close();await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});
