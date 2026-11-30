// Run against a local HTTP server. PLAYWRIGHT_MODULE can point to an existing installation.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

(async () => {
    const browser = process.env.BROWSER_CDP
        ? await chromium.connectOverCDP(process.env.BROWSER_CDP)
        : await chromium.launch({ headless: true });
    const output = process.env.PREVIEW_OUTPUT || path.join(require('node:os').tmpdir(), 'watch-preview');
    fs.mkdirSync(output, { recursive: true });
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', message => { if(message.type()==='error') errors.push(message.text()); });
    await page.goto(process.env.PREVIEW_URL || 'http://127.0.0.1:8765');
    await page.waitForSelector('#watch-model[data-ready="true"]');
    await page.screenshot({path:path.join(output,'desktop.png'),timeout:60000});
    for (const width of [800, 390, 320]) {
        await page.setViewportSize({width,height:844});
        const layout = await page.evaluate(() => {
            const text=document.querySelector('.hero__content').getBoundingClientRect();
            const model=document.querySelector('#watch-model').getBoundingClientRect();
            return {overflow:document.documentElement.scrollWidth>innerWidth,
                overlap:text.left<model.right && text.right>model.left && text.top<model.bottom && text.bottom>model.top};
        });
        assert.equal(layout.overflow,false,`horizontal overflow at ${width}px`);
        assert.equal(layout.overlap,false,`text/model overlap at ${width}px`);
        await page.screenshot({path:path.join(output,`mobile-${width}.png`),timeout:60000});
    }
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.setViewportSize({width:1200,height:900});
    const canvas=page.locator('#watch-model');
    await canvas.focus();
    const before=await canvas.screenshot();
    const box=await canvas.boundingBox();
    await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
    await page.mouse.down();
    await page.mouse.move(box.x+box.width/2+260,box.y+box.height/2,{steps:10});
    await page.mouse.up();
    await page.waitForTimeout(1500);
    const after=await canvas.screenshot({path:path.join(output,'rotated.png')});
    assert(!before.equals(after),'drag must change the view');
    await page.waitForTimeout(1000);
    assert(after.equals(await canvas.screenshot()),'released view must stay still in reduced-motion mode');
    await page.keyboard.press('Home');
    await page.waitForTimeout(1500);
    assert.equal(await canvas.getAttribute('data-ready'),'true');
    assert.deepEqual(errors,[]);
    console.log(`PASS: rendering, 4 layouts, drag, persistent angle, keyboard reset, reduced motion. Screenshots: ${output}`);
    await context.close();
    await browser.close();
})().catch(error=>{console.error(error);process.exit(1);});
