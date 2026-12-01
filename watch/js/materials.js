import * as THREE from './three.module.js';
import { createLeatherMaterial } from './leather-material.js';

export function createMaterials() {
    let seed = 421;
    const random = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
    const grainCanvas = document.createElement('canvas');
    grainCanvas.width = grainCanvas.height = 256;
    const ctx = grainCanvas.getContext('2d');
    const data = ctx.createImageData(256,256);
    for (let i=0; i<data.data.length; i+=4) {
        const v = 90 + random()*75;
        data.data.set([v,v,v,255],i);
    }
    ctx.putImageData(data,0,0);
    const grain = new THREE.CanvasTexture(grainCanvas);
    grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
    grain.repeat.set(0.3,0.3);
    const coarseGrain=grain.clone();coarseGrain.repeat.set(0.12,0.12);
    const committedGrain=grain.clone();committedGrain.repeat.set(5,5);
    return {
        titanium: new THREE.MeshStandardMaterial({color:0xababaa,metalness:1,roughness:0.78,bumpMap:grain,bumpScale:0.002}),
        polished: new THREE.MeshStandardMaterial({color:0xb7b7b5,metalness:1,roughness:0.68,bumpMap:grain,bumpScale:0.002}),
        rim: new THREE.MeshStandardMaterial({color:0xb7b7b5,metalness:1,roughness:0.26}),
        face: new THREE.MeshStandardMaterial({color:0x92908c,metalness:1,roughness:0.48}),
        hands: new THREE.MeshStandardMaterial({color:0x989692,metalness:1,roughness:0.47,bumpMap:committedGrain,bumpScale:0.001}),
        seconds: new THREE.MeshStandardMaterial({color:0x282827,metalness:0.7,roughness:0.8,bumpMap:coarseGrain,bumpScale:0.003}),
        dark: new THREE.MeshStandardMaterial({color:0x242424,metalness:0.65,roughness:0.5}),
        leather: createLeatherMaterial(),
        lining: new THREE.MeshStandardMaterial({color:0x272321,roughness:0.9,bumpMap:grain,bumpScale:0.04}),
        leatherEdge: new THREE.MeshStandardMaterial({color:0x171717,roughness:0.78,bumpMap:grain,bumpScale:0.018}),
        stitch: new THREE.MeshStandardMaterial({color:0x33312e,roughness:0.9}),
        glass: new THREE.MeshPhysicalMaterial({color:0xffffff,metalness:0,roughness:0.02,transparent:true,opacity:0.08,depthWrite:false,ior:1.76,clearcoat:1,envMapIntensity:0.55}),
    };
}

export function createStudio(renderer) {
    const studio = new THREE.Scene(); studio.background = new THREE.Color(0x333333);
    const panel = (x,y,z,w,h,intensity) => {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(intensity,intensity,intensity),side:THREE.DoubleSide}));
        mesh.position.set(x,y,z); mesh.lookAt(0,0,0); studio.add(mesh);
    };
    panel(-45,50,65,45,90,5); panel(70,20,25,18,100,3); panel(0,-65,30,60,15,1.5);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const target = pmrem.fromScene(studio,0.03,1,300);
    studio.traverse(o=>{o.geometry?.dispose();o.material?.dispose();}); pmrem.dispose();
    return target;
}
