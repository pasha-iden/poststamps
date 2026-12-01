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
    grain.repeat.set(0.3,0.3);
    const coarseGrain=grain.clone();coarseGrain.repeat.set(0.12,0.12);
    const committedGrain=grain.clone();committedGrain.repeat.set(5,5);
    const skin = document.createElement('canvas'); skin.width=skin.height=512;
    // Periodic cellular relief: connected creases between irregular leather grains.
    const c = skin.getContext('2d'), pixels=c.createImageData(512,512), cells=48;
    const roughCanvas=document.createElement('canvas');roughCanvas.width=roughCanvas.height=512;
    const roughContext=roughCanvas.getContext('2d'),roughPixels=roughContext.createImageData(512,512);
    const colourCanvas=document.createElement('canvas');colourCanvas.width=colourCanvas.height=512;
    const colourContext=colourCanvas.getContext('2d'),colourPixels=colourContext.createImageData(512,512);
    const seeds=Array.from({length:cells*cells},()=>[random(),random(),0.8+random()*0.4,0.75+random()*0.4]);
    for(let y=0;y<512;y++) for(let x=0;x<512;x++) {
        const px=x/512*cells+0.48*Math.sin(y/512*Math.PI*10)+0.12*Math.sin(y/512*Math.PI*32),py=y/512*cells+0.36*Math.sin(x/512*Math.PI*8),cx=Math.floor(px),cy=Math.floor(py);
        let first=Infinity,second=Infinity,pebbleHeight=1;
        for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++) {
            const sx=cx+dx,sy=cy+dy,s=seeds[((sy+cells)%cells)*cells+(sx+cells)%cells];
            const d=((sx+s[0]-px)**2+(sy+s[1]-py)**2)/s[2];
            if(d<first){second=first;first=d;pebbleHeight=s[3];}else if(d<second)second=d;
        }
        const crease=Math.min(1,(Math.sqrt(second)-Math.sqrt(first))*4);
        // Rounded pebbles with deep narrow creases, rather than flat polygonal cells.
        const dome=Math.min(1,Math.sqrt(crease)*(0.55+0.45*Math.exp(-first*3))*pebbleHeight);
        const v=35+180*dome+random()*8;
        pixels.data.set([v,v,v,255],(y*512+x)*4);
        const rough=155+65*(1-dome);
        roughPixels.data.set([rough,rough,rough,255],(y*512+x)*4);
        const colour=165+60*dome+random()*5;
        colourPixels.data.set([colour,colour,colour,255],(y*512+x)*4);
    }
    c.putImageData(pixels,0,0);
    // Soften the relief's angular creases into rounded leather pores, not stone-like cracks.
    const softSkin=document.createElement('canvas');softSkin.width=softSkin.height=512;
    const softContext=softSkin.getContext('2d');softContext.filter='blur(0.65px)';
    for(let y=-512;y<=512;y+=512)for(let x=-512;x<=512;x+=512)softContext.drawImage(skin,x,y);
    roughContext.putImageData(roughPixels,0,0);
    colourContext.putImageData(colourPixels,0,0);
    const leatherColour=new THREE.CanvasTexture(colourCanvas);leatherColour.colorSpace=THREE.SRGBColorSpace;
    leatherColour.wrapS=leatherColour.wrapT=THREE.RepeatWrapping;
    const leatherRoughness=new THREE.CanvasTexture(roughCanvas);
    leatherRoughness.wrapS=leatherRoughness.wrapT=THREE.RepeatWrapping;
    const leatherBump = new THREE.CanvasTexture(softSkin);
    leatherBump.wrapS=leatherBump.wrapT=THREE.RepeatWrapping;
    leatherBump.repeat.set(1,1);
    return {
        titanium: new THREE.MeshStandardMaterial({color:0xababaa,metalness:1,roughness:0.78,bumpMap:grain,bumpScale:0.002}),
        polished: new THREE.MeshStandardMaterial({color:0xb7b7b5,metalness:1,roughness:0.68,bumpMap:grain,bumpScale:0.002}),
        rim: new THREE.MeshStandardMaterial({color:0xb7b7b5,metalness:1,roughness:0.26}),
        face: new THREE.MeshStandardMaterial({color:0x92908c,metalness:1,roughness:0.48}),
        hands: new THREE.MeshStandardMaterial({color:0x989692,metalness:1,roughness:0.47,bumpMap:committedGrain,bumpScale:0.001}),
        seconds: new THREE.MeshStandardMaterial({color:0x282827,metalness:0.7,roughness:0.8,bumpMap:coarseGrain,bumpScale:0.003}),
        dark: new THREE.MeshStandardMaterial({color:0x242424,metalness:0.65,roughness:0.5}),
        leather: new THREE.MeshStandardMaterial({color:0x181818,map:leatherColour,roughness:0.86,roughnessMap:leatherRoughness,bumpMap:leatherBump,bumpScale:0.32}),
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
