import * as THREE from './three.module.js';

// Dimensions in millimetres; exterior reconstructed from the workshop photographs.
export function buildWatch(m) {
    const watch = new THREE.Group();
    const add = (geometry, material, x=0,y=0,z=0,parent=watch) => {
        const mesh = new THREE.Mesh(geometry,material);
        mesh.position.set(x,y,z); mesh.castShadow=true; mesh.receiveShadow=true; parent.add(mesh); return mesh;
    };
    const cylinder = (radius,depth,mat,z,segments=128) => {
        const g = new THREE.CylinderGeometry(radius,radius,depth,segments); g.rotateX(Math.PI/2);
        return add(g,mat,0,0,z);
    };
    const profile = (points,mat) => {
        const g = new THREE.LatheGeometry(points.map(p=>new THREE.Vector2(...p)),128); g.rotateX(Math.PI/2);
        return add(g,mat);
    };
    const extrude = (shape,depth,bevel=0.12) => new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelSegments:3,steps:1,bevelSize:bevel,bevelThickness:bevel,curveSegments:24});
    const polygon = points => {
        const shape = new THREE.Shape(); shape.moveTo(...points[0]); points.slice(1).forEach(p=>shape.lineTo(...p)); shape.closePath(); return shape;
    };
    profile([[17,-3.6],[18.9,-3.6],[18.9,2],[17,2],[17,-3.6]],m.titanium);
    // Two flat case sides with fine bevels, rather than a purely cylindrical shell.
    for(const sign of [-1,1]) {
        const side = polygon([[sign*15,-13],[sign*18.8,-10.5],[sign*18.8,10.5],[sign*15,13]]);
        add(extrude(side,3.7,0.24),m.titanium,0,0,-3.2);
        for(const end of [-1,1]) {
            const s = new THREE.Shape();
            s.moveTo(11.9,23.4); s.lineTo(11.9,15.2); s.lineTo(18.6,12.9);
            s.lineTo(19.5,14.1);
            s.bezierCurveTo(15.8,16.6,14.1,19.7,13.5,23.4);
            s.closePath();
            const g=extrude(s,4.4,0.22); g.scale(sign,end,1);
            // Negative scale reverses winding; correct indices before normal generation.
            if(sign*end<0) { const pos=g.attributes.position; for(let i=0;i<pos.count;i+=3) { const b=new THREE.Vector3().fromBufferAttribute(pos,i+1), c=new THREE.Vector3().fromBufferAttribute(pos,i+2);pos.setXYZ(i+1,c.x,c.y,c.z);pos.setXYZ(i+2,b.x,b.y,b.z); } g.computeVertexNormals(); }
            add(g,m.titanium,0,0,-2.9);
        }
    }
    profile([[17,2],[19,2],[19.5,2.5],[19.5,3.45],[19.3,3.75],[18.2,3.75],[18.05,3.5],[18.05,2.4],[17,2]],m.polished);
    profile([[16.8,0.9],[17.2,0.9],[18.05,3.5],[18.2,3.5],[17.1,0.8],[16.8,0.9]],m.titanium);
    cylinder(17.2,0.3,m.dark,0.65);

    const tiles=[];
    const radius=17.1, side=2.7, h=side*Math.sqrt(3)/2;
    // Clip edge facets against a 128-sided circle; keep local pivots for physical tilting.
    function clip(points) {
        for(let edge=0;edge<128 && points.length;edge++) {
            const a=edge*Math.PI*2/128, nx=Math.cos(a),ny=Math.sin(a),d=radius*Math.cos(Math.PI/128);
            const result=[];
            for(let i=0;i<points.length;i++) {
                const p=points[i],q=points[(i+1)%points.length];
                const dp=p[0]*nx+p[1]*ny-d,dq=q[0]*nx+q[1]*ny-d;
                if(dp<=0) result.push(p);
                if((dp<=0)!==(dq<=0)) {const t=dp/(dp-dq); result.push([p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])]);}
            }
            points=result;
        }
        return points;
    }
    let id=0;
    for(let row=-9;row<9;row++) for(let col=-9;col<9;col++) {
        const x=col*side+(Math.abs(row%2)?side/2:0), y=row*h;
        for(const points of [[[x,y],[x+side,y],[x+side/2,y+h]],[[x,y],[x+side/2,y-h],[x+side,y]]]) {
            const p=clip(points); if(p.length<3) continue;
            const cx=p.reduce((s,v)=>s+v[0],0)/p.length,cy=p.reduce((s,v)=>s+v[1],0)/p.length;
            const local=p.map(v=>[(v[0]-cx)*0.987,(v[1]-cy)*0.987]);
            const mesh=add(extrude(polygon(local),0.12,0.008),m.face,cx,cy,0.91);
            mesh.castShadow=false;
            const base=id%3===0 ? Math.sin(id*2.399)*0.075 : 0;
            mesh.rotation.x=base; mesh.rotation.y=base*0.4;
            if(Math.hypot(cx,cy)<15.4 && id%5===0) tiles.push({mesh,base,phase:id*2.399,axisX:Math.cos(id*1.7),axisY:Math.sin(id*1.7),speed:0.45+(id%7)*0.045});
            id++;
        }
    }
    // Skeletonised hands; each group rotates around the central spindle.
    function hand(length,width,angle,z) {
        const shape=polygon([[-width*0.48,-2],[width*0.48,-2],[width*0.5,length-1.5],[0,length],[-width*0.5,length-1.5]]);
        const hole=new THREE.Path(); hole.moveTo(-width*0.19,2.5);hole.lineTo(-width*0.19,length-2.6);hole.lineTo(width*0.19,length-2.6);hole.lineTo(width*0.19,2.5);hole.closePath();shape.holes.push(hole);
        const group=new THREE.Group();group.position.z=z;group.rotation.z=angle;watch.add(group);
        add(extrude(shape,0.16,0.035),m.titanium,0,0,0,group);return group;
    }
    hand(10,1.55,Math.PI/3,1.72);hand(14.1,1.2,-Math.PI/3,2.05);
    const secondsHand=new THREE.Group();secondsHand.position.z=2.47;watch.add(secondsHand);
    add(extrude(polygon([[-0.12,-4],[0.12,-4],[0.075,15.2],[-0.075,15.2]]),0.06,0.01),m.dark,0,0,0,secondsHand);
    cylinder(0.65,0.4,m.dark,2.53,48);cylinder(0.24,0.12,m.polished,2.77,32);
    const logo=cylinder(1.45,0.32,m.titanium,1.4,6);logo.position.y=13.8;
    const emblem=new THREE.Mesh(new THREE.TorusGeometry(0.6,0.065,6,32,Math.PI*1.65),m.dark);emblem.position.set(0,13.8,1.59);watch.add(emblem);
    const crystal=cylinder(18.02,0.55,m.glass,3.32);crystal.castShadow=false;crystal.receiveShadow=false;

    const crownGroup=new THREE.Group();crownGroup.position.set(19.2,0,-0.25);crownGroup.rotation.z=-Math.PI/2;watch.add(crownGroup);
    add(new THREE.CylinderGeometry(2.45,2.45,2.8,64),m.titanium,0,1.2,0,crownGroup);
    for(let i=0;i<24;i++) { const a=i*Math.PI*2/24; const tooth=add(new THREE.BoxGeometry(0.32,2.5,0.25),m.polished,Math.cos(a)*2.44,1.2,Math.sin(a)*2.44,crownGroup);tooth.rotation.y=-a; }
    add(new THREE.CylinderGeometry(2.33,2.33,0.2,64),m.titanium,0,2.65,0,crownGroup);
    // Engraved plaque on the flat left flank.
    const plaqueCanvas=document.createElement('canvas');plaqueCanvas.width=1024;plaqueCanvas.height=256;
    const pc=plaqueCanvas.getContext('2d');pc.fillStyle='#888682';pc.fillRect(0,0,1024,256);
    pc.strokeStyle='#353430';pc.lineWidth=7;pc.strokeRect(22,22,980,212);
    pc.fillStyle='#292826';pc.textAlign='center';pc.font='bold 54px Arial';pc.fillText('KIRILL CHERNETSKIY',512,116);
    pc.font='italic 52px Georgia';pc.fillText('Geometry',512,186);
    const plaqueTexture=new THREE.CanvasTexture(plaqueCanvas);plaqueTexture.colorSpace=THREE.SRGBColorSpace;
    const plaque=add(new THREE.PlaneGeometry(17.6,2.6),new THREE.MeshStandardMaterial({map:plaqueTexture,metalness:0.65,roughness:0.55}),-19.06,0,-1.3);
    plaque.rotation.set(0,-Math.PI/2,Math.PI/2);
    for(const direction of [-1,1]) {
        const bar=add(new THREE.CylinderGeometry(0.45,0.45,24.5,24),m.polished,0,direction*22,-1.9);
        bar.rotation.z=Math.PI/2;
    }
    // Solid back plate with recessed annular bands and etched lettering.
    cylinder(18.1,0.9,m.titanium,-4.1);
    for(const r of [16.4,17.7]) { const ring=add(new THREE.TorusGeometry(r,0.16,8,128),m.dark,0,0,-4.62);ring.castShadow=false; }
    const label=document.createElement('canvas');label.width=label.height=1024;const ctx=label.getContext('2d');ctx.clearRect(0,0,1024,1024);ctx.fillStyle='#333333';ctx.textAlign='center';ctx.font='30px Arial';
    const text='KIRILL CHERNETSKIY';for(let i=0;i<text.length;i++){const a=(i-(text.length-1)/2)*0.085;ctx.save();ctx.translate(512+Math.sin(a)*390,512-Math.cos(a)*390);ctx.rotate(a);ctx.fillText(text[i],0,0);ctx.restore();}
    ctx.font='italic 30px Georgia';ctx.fillText('Geometry',512,280);ctx.font='24px Arial';ctx.fillText('TITANIUM',512,720);ctx.fillText('MADE IN RUSSIA',512,760);
    const texture=new THREE.CanvasTexture(label);texture.colorSpace=THREE.SRGBColorSpace;
    const backText=add(new THREE.PlaneGeometry(34,34),new THREE.MeshStandardMaterial({map:texture,transparent:true,roughness:0.7,depthWrite:false}),0,0,-4.58);backText.rotation.y=Math.PI;backText.castShadow=false;
    const screwMat=new THREE.MeshStandardMaterial({color:0xb8a16b,metalness:0.85,roughness:0.4});
    const screw=cylinder(0.8,0.12,screwMat,-4.66,32);screw.position.set(-11,8,-4.66);
    const slot=add(new THREE.BoxGeometry(0.13,1.05,0.04),m.dark,-11,8,-4.75);slot.rotation.z=-0.3;

    for(const direction of [-1,1]) {
        const g=new THREE.BoxGeometry(23,24,1.9,6,32,2);
        g.translate(0,31,0.8);
        const pos=g.attributes.position;
        for(let i=0;i<pos.count;i++) {
            const y=pos.getY(i), x=pos.getX(i), taper=1-Math.max(0,y-21)/29*0.13;
            const padding=0.22*Math.pow(1-Math.abs(x)/11.5,2);
            pos.setX(i,x*taper);
            pos.setZ(i,pos.getZ(i)+padding-Math.pow(Math.max(0,y-21)/29,1.6)*7);
        }
        g.computeVertexNormals();
        const mesh=add(g,m.leather,0,0,-1.65);if(direction<0)mesh.rotation.z=Math.PI;
        for(const sign of [-1,1]) for(let y=24;y<41;y+=1.35) {
            const z=-Math.pow((y-21)/29,1.6)*7+0.1;
            const stitch=add(new THREE.CapsuleGeometry(0.07,0.6,2,4),m.stitch,sign*(10.65-(y-24)*0.03),direction*y,z);
            stitch.rotation.z=0.06;
        }
    }
    // Bake static parts into material batches. Moving facets and hands keep their pivots.
    const moving=new Set(tiles.map(t=>t.mesh));
    const batches=new Map();
    for(const mesh of [...watch.children]) {
        if(!mesh.isMesh || moving.has(mesh)) continue;
        const key=`${mesh.material.uuid}/${mesh.castShadow}/${mesh.receiveShadow}`;
        if(!batches.has(key)) batches.set(key,[]);
        batches.get(key).push(mesh);
    }
    for(const meshes of batches.values()) {
        if(meshes.length<2) continue;
        const geometries=meshes.map(mesh=>{
            mesh.updateMatrix();
            const g=mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
            return g.applyMatrix4(mesh.matrix);
        });
        const merged=new THREE.BufferGeometry();
        for(const name of ['position','normal','uv']) {
            const count=geometries.reduce((sum,g)=>sum+g.attributes[name].array.length,0);
            const array=new Float32Array(count);let offset=0;
            for(const g of geometries) {array.set(g.attributes[name].array,offset);offset+=g.attributes[name].array.length;}
            merged.setAttribute(name,new THREE.BufferAttribute(array,name==='uv'?2:3));
        }
        const batch=add(merged,meshes[0].material);batch.castShadow=meshes[0].castShadow;batch.receiveShadow=meshes[0].receiveShadow;
        meshes.forEach(mesh=>{watch.remove(mesh);mesh.geometry.dispose();});
        geometries.forEach(g=>g.dispose());
    }
    watch.userData.facetCount=id;
    return {watch,tiles,secondsHand};
}
