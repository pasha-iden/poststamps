import * as THREE from './three.module.js';
import { createLeatherMaterial } from './leather-material.js';
import { titaniumMaterial } from './titanium-material.js';
import { CaseNoiseMaterial } from './case-noise-material.js';
import { MetalMaterial } from './metal-material.js';

// Set to false to restore the previous two-finish procedural shader exactly.
const USE_LEGACY_METAL_GRAIN = true;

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
    // Extruded faces use millimetre UVs: 5 repeats/mm made the grain subpixel.
    // Increase noise contrast only for the dial; keep the same grain pattern/size.
    const dialCanvas=document.createElement('canvas');dialCanvas.width=dialCanvas.height=256;
    const dialContext=dialCanvas.getContext('2d'),dialData=dialContext.createImageData(256,256);
    for(let i=0;i<data.data.length;i+=4){
        const v=128+(data.data[i]-128)*2.5;
        dialData.data.set([v,v,v,255],i);
    }
    dialContext.putImageData(dialData,0,0);
    const dialGrain=new THREE.CanvasTexture(dialCanvas);
    dialGrain.wrapS=dialGrain.wrapT=THREE.RepeatWrapping;
    dialGrain.repeat.set(0.0546875,0.0546875);
    const metalMaterial=(parameters,finish)=>USE_LEGACY_METAL_GRAIN
        ? (finish==='dial'
            ? new MetalMaterial({...parameters,bumpMap:dialGrain,bumpScale:0.18})
            : new CaseNoiseMaterial(parameters))
        : titaniumMaterial(parameters,finish);
    // Reflection-only cover: no transmission buffer, refraction or image blur.
    const glass=new THREE.MeshPhysicalMaterial({color:0xffffff,metalness:0,roughness:0.015,transparent:true,opacity:1,depthWrite:false,ior:1.5,clearcoat:0,envMapIntensity:0.85});
    glass.customProgramCacheKey=()=> 'sharp-reflection-glass-v1';
    glass.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
            float glassFacing=clamp(dot(normal,geometryViewDir),0.0,1.0);
            float glassAlpha=0.10+0.55*pow(1.0-glassFacing,5.0);
            outgoingLight=(reflectedLight.directSpecular+reflectedLight.indirectSpecular)/glassAlpha;
            diffuseColor.a=glassAlpha;
            #include <opaque_fragment>
        `);
    };
    return {
        titanium: metalMaterial({color:0xababaa,metalness:1,roughness:0.72},'case'),
        polished: metalMaterial({color:0xb7b7b5,metalness:1,roughness:0.62},'case'),
        rim: new MetalMaterial({color:0xb7b7b5,metalness:1,roughness:0.26}),
        face: metalMaterial({color:0x92908c,metalness:1,roughness:0.50},'dial'),
        hands: metalMaterial({color:0x989692,metalness:1,roughness:0.49},'dial'),
        seconds: metalMaterial({color:0x282827,metalness:0.7,roughness:0.8},'dial'),
        dark: new THREE.MeshStandardMaterial({color:0x242424,metalness:0.65,roughness:0.5}),
        leather: createLeatherMaterial(),
        lining: new THREE.MeshStandardMaterial({color:0x272321,roughness:0.9,bumpMap:grain,bumpScale:0.04}),
        leatherEdge: new THREE.MeshStandardMaterial({color:0x171717,roughness:0.78,bumpMap:grain,bumpScale:0.018}),
        stitch: new THREE.MeshStandardMaterial({color:0x33312e,roughness:0.9}),
        glass,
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
