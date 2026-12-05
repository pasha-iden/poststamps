// Offline conversion only. Source archive in tmp is never requested by the site.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs'),path=require('node:path');
(async()=>{
 const browser=await chromium.connectOverCDP('http://127.0.0.1:9223');
 const context=await browser.newContext();
 try{
  const page=await context.newPage();await page.goto('http://127.0.0.1:8765/');
  const maps=await page.evaluate(async()=>{
   const load=async name=>{const image=new Image();image.src=`/tmp/leather-research/Leather030-2k/Leather030_2K-JPG_${name}.jpg`;await image.decode();return image;};
   const [normal,rough,height]=await Promise.all(['NormalGL','Roughness','Displacement'].map(load));
   const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
   const ctx=canvas.getContext('2d');ctx.drawImage(normal,0,0,1024,1024);
   const normalURL=canvas.toDataURL('image/webp',.92);
   canvas.width=canvas.height=1024;ctx.drawImage(rough,0,0,1024,1024);const r=ctx.getImageData(0,0,1024,1024);
   ctx.drawImage(height,0,0,1024,1024);const h=ctx.getImageData(0,0,1024,1024);
   for(let i=0;i<r.data.length;i+=4){r.data[i+1]=r.data[i];r.data[i]=h.data[i];r.data[i+2]=0;}
   ctx.putImageData(r,0,0);
   return {normal:normalURL,surface:canvas.toDataURL('image/webp',.85)};
  });
  const output=path.resolve('watch/assets/leather');fs.mkdirSync(output,{recursive:true});
  let total=0;for(const [name,url] of Object.entries(maps)){const bytes=Buffer.from(url.split(',')[1],'base64');fs.writeFileSync(path.join(output,`${name}.webp`),bytes);total+=bytes.length;console.log(name,bytes.length);}
  if(total>1000000)throw Error(`Material exceeds 1 MB: ${total}`);
  console.log('Total transfer bytes:',total);
 }finally{await context.close();await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});
