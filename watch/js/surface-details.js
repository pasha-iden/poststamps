import * as THREE from './three.module.js';

export function engravedMaterial(canvas,options={}) {
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    const relief=document.createElement('canvas');relief.width=canvas.width;relief.height=canvas.height;
    const ctx=relief.getContext('2d');ctx.drawImage(canvas,0,0);
    const pixels=ctx.getImageData(0,0,relief.width,relief.height);
    for(let i=0;i<pixels.data.length;i+=4){const alpha=pixels.data[i+3]/255,value=220-alpha*(220-pixels.data[i]*0.65);pixels.data.set([value,value,value,255],i);}
    ctx.putImageData(pixels,0,0);
    return new THREE.MeshStandardMaterial({map:texture,bumpMap:new THREE.CanvasTexture(relief),bumpScale:0.035,metalness:0.7,roughness:0.72,...options});
}
export function engraving(width,height,draw) {
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=256;
    const ctx=canvas.getContext('2d');ctx.clearRect(0,0,1024,256);ctx.fillStyle='#353534';ctx.strokeStyle='#353534';draw(ctx);
    const material=engravedMaterial(canvas,{transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,height),material);mesh.castShadow=false;return mesh;
}
