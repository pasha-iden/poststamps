import * as THREE from './three.module.js';

// Periodic, softly connected microrelief, rather than independent pixel heights.
export function createDialGrain() {
    const size=512;
    const height=document.createElement('canvas'),rough=document.createElement('canvas');
    height.width=height.height=rough.width=rough.height=size;
    const hc=height.getContext('2d'),rc=rough.getContext('2d');
    const hp=hc.createImageData(size,size),rp=rc.createImageData(size,size);
    const fract=x=>x-Math.floor(x);
    const hash=(x,y,n)=>fract(Math.sin(x*127.1+y*311.7+n*74.7)*43758.5453);
    function noise(x,y,cells,seed) {
        x=x/size*cells;y=y/size*cells;
        const ix=Math.floor(x),iy=Math.floor(y);
        let u=x-ix,v=y-iy;u=u*u*(3-2*u);v=v*v*(3-2*v);
        const a=hash(ix%cells,iy%cells,seed),b=hash((ix+1)%cells,iy%cells,seed);
        const c=hash(ix%cells,(iy+1)%cells,seed),d=hash((ix+1)%cells,(iy+1)%cells,seed);
        return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v;
    }
    for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
        const patches=noise(x,y,24,1),medium=noise(x,y,128,2);
        const fine=noise(x,y,256,3),broad=noise(x,y,56,4);
        const strength=0.35+0.65*patches;
        // Sparse rounded peaks interspersed with subdued, finer-grained areas.
        const peaks=Math.pow(medium,3);
        const relief=0.5+strength*((medium-0.5)*0.43+(fine-0.5)*0.18
            +(broad-0.5)*0.15+peaks*0.24);
        const h=Math.round(relief*255);
        const r=Math.round(238-33*peaks+12*(patches-0.5));
        const i=(y*size+x)*4;
        hp.data.set([h,h,h,255],i);rp.data.set([r,r,r,255],i);
    }
    hc.putImageData(hp,0,0);rc.putImageData(rp,0,0);
    const texture=canvas=>{
        const map=new THREE.CanvasTexture(canvas);
        map.wrapS=map.wrapT=THREE.RepeatWrapping;
        map.repeat.set(0.07,0.07);map.anisotropy=8;
        return map;
    };
    return {bumpMap:texture(height),roughnessMap:texture(rough)};
}
