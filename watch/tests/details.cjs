const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.connectOverCDP(process.env.BROWSER_CDP||'http://127.0.0.1:9223');
 const context=await browser.newContext({viewport:{width:1000,height:1000},reducedMotion:'reduce'});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
 await page.route('http://127.0.0.1:8765/',r=>r.fulfill({contentType:'text/html',body:'<html><body style="margin:0;background:#252525"><canvas></canvas></body></html>'}));
 await page.goto('http://127.0.0.1:8765/');
 const stats=await page.evaluate(async()=>{
  const THREE=await import('/watch/js/three.module.js'),{buildWatch}=await import('/watch/js/model.js'),{createMaterials,createStudio}=await import('/watch/js/materials.js');
  const renderer=new THREE.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true});renderer.setSize(1000,1000);renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x252525);scene.environment=createStudio(renderer).texture;
  const materials=createMaterials(),model=buildWatch(materials);scene.add(model.watch);
  if(!materials.leather.userData.mapsLoaded)throw Error('Leather PBR maps failed to load');
  const {buildClosedStrap,strapFrame}=await import('/watch/js/strap.js');
  const strap=buildClosedStrap(materials);strap.updateMatrixWorld(true);
  const {center,normal}=strapFrame(Math.PI-0.63),ray=new THREE.Raycaster(center.clone().addScaledVector(normal,8),normal.clone().negate(),0,12);
  const holeOpen=ray.intersectObject(strap,true).length===0;
  ray.ray.origin.x=5;const leatherSolid=ray.intersectObject(strap,true).length>0;
  const buckleClearance=strap.userData.buckleClearance;
  const tangCenter=new THREE.Vector3().fromArray(strap.userData.tangHoleCenter);
  const tangNormal=strapFrame(Math.PI-0.15).normal;
  const tangRay=new THREE.Raycaster(tangCenter.clone().addScaledVector(tangNormal,5),tangNormal.clone().negate(),0,10);
  const tangInHole=tangRay.intersectObject(strap.getObjectByName('buckle-tang')).length>0;
  if(!Number.isFinite(buckleClearance)||buckleClearance<0.035||buckleClearance>0.1)throw Error('Buckle bridge must rest on the strap');
  if(!tangInHole)throw Error('Buckle tang must pass through selected hole');
  const light=new THREE.DirectionalLight(0xfffaf2,3);light.position.set(-35,65,85);scene.add(light);scene.add(new THREE.HemisphereLight(0xffffff,0x444444,1));
  const camera=new THREE.PerspectiveCamera(30,1,1,600);
  window.preview=(position,target=[0,0,0])=>{camera.fov=position[2]===-27?42:30;camera.updateProjectionMatrix();camera.position.set(...position);camera.lookAt(...target);light.position.set(position[0]-35,position[1]+65,position[2]);scene.environmentRotation.y=Math.atan2(position[0],position[2]);renderer.render(scene,camera);};
  let vertices=0,invalid=0;model.watch.traverse(o=>{if(o.isMesh){vertices+=o.geometry.attributes.position.count;for(const value of o.geometry.attributes.position.array)if(!Number.isFinite(value))invalid++;}});
  window.preview([60,55,195]);return {vertices,invalid,facets:model.watch.userData.facetCount,moving:model.tiles.length,holeOpen,leatherSolid,buckleClearance,tangInHole};
 });
 assert.equal(stats.invalid,0);assert.equal(stats.facets,282);assert(stats.moving>0);
 assert(stats.holeOpen,'strap holes must pass through the leather');assert(stats.leatherSolid,'leather beside the hole must be solid');
 const output=path.join(require('node:os').tmpdir(),'watch-preview');fs.mkdirSync(output,{recursive:true});
 for(const [name,position,target] of [['details-front',[60,55,195],[0,0,0]],['details-frontal',[0,0,118],[0,0,29]],['details-back',[-80,65,-180],[0,0,0]],['details-side',[-175,20,65],[0,0,0]],['details-buckle',[15,0,-125],[0,0,-32]],['details-cover',[0,0,-27],[0,0,25]],['details-logo',[0,13.8,43],[0,13.8,30.5]]]){
  if(process.env.PREVIEW_VIEWS&&!process.env.PREVIEW_VIEWS.split(',').includes(name))continue;
  await page.evaluate(({position,target})=>window.preview(position,target),{position,target});await page.screenshot({path:path.join(output,name+'.png'),timeout:60000});
 }
 assert.deepEqual(errors,[]);console.log('PASS model geometry and detail views',stats);await context.close();await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});
