import * as THREE from './three.module.js';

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
    grain.repeat.set(5,5);
    const skin = document.createElement('canvas'); skin.width=skin.height=512;
    // Periodic cellular relief: connected creases between irregular leather grains.
    const c = skin.getContext('2d'), pixels=c.createImageData(512,512), cells=42;
    const seeds=Array.from({length:cells*cells},()=>[random(),random()]);
    for(let y=0;y<512;y++) for(let x=0;x<512;x++) {
        const px=x/512*cells,py=y/512*cells,cx=Math.floor(px),cy=Math.floor(py);
        let first=Infinity,second=Infinity;
        for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++) {
            const sx=cx+dx,sy=cy+dy,s=seeds[((sy+cells)%cells)*cells+(sx+cells)%cells];
            const d=(sx+s[0]-px)**2+(sy+s[1]-py)**2;
            if(d<first){second=first;first=d;}else if(d<second)second=d;
        }
        const crease=Math.min(1,(Math.sqrt(second)-Math.sqrt(first))*6);
        const v=65+100*Math.sin(crease*Math.PI/2)+random()*9;
        pixels.data.set([v,v,v,255],(y*512+x)*4);
    }
    c.putImageData(pixels,0,0);
    const leatherBump = new THREE.CanvasTexture(skin);
    leatherBump.wrapS=leatherBump.wrapT=THREE.RepeatWrapping;
    leatherBump.repeat.set(1,1);
    return {
        titanium: new THREE.MeshStandardMaterial({color:0x989692,metalness:1,roughness:0.47,bumpMap:grain,bumpScale:0.001}),
        polished: new THREE.MeshStandardMaterial({color:0xb7b6b2,metalness:1,roughness:0.22}),
        face: new THREE.MeshStandardMaterial({color:0x92908c,metalness:1,roughness:0.48}),
        dark: new THREE.MeshStandardMaterial({color:0x242424,metalness:0.65,roughness:0.5}),
        leather: new THREE.MeshStandardMaterial({color:0x111111,roughness:0.65,bumpMap:leatherBump,bumpScale:0.28}),
        lining: new THREE.MeshStandardMaterial({color:0x272321,roughness:0.9,bumpMap:grain,bumpScale:0.04}),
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
