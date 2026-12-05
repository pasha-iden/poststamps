// Offline asset generation only; no extra WebGL renderer on the public page.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const browser=await chromium.connectOverCDP('http://127.0.0.1:9223');
 const context=await browser.newContext({viewport:{width:1800,height:900},deviceScaleFactor:1});
 try{
  const page=await context.newPage();page.on('pageerror',e=>console.error(e));
  await page.goto('http://127.0.0.1:8765/watch/tools/drawing.html');
  await page.waitForFunction(()=>window.drawingReady,{},{timeout:60000});
  await page.locator('canvas').screenshot({path:'assets/drawings/geometry-assembly.png'});
  console.log(JSON.stringify(await page.evaluate(()=>window.drawingAnchors)));
 }finally{await context.close();await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
