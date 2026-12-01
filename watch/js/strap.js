import * as THREE from './three.module.js';
import { engravingContours } from './engraving-contours.js';

const RY=33, RZ=35.5, CZ=-28;
export const STRAP_START=Math.asin(22/RY);
export function strapFrame(angle) {
    const center=new THREE.Vector3(0,RY*Math.sin(angle),CZ+RZ*Math.cos(angle));
    let dy=RY*Math.cos(angle),dz=-RZ*Math.sin(angle);
    // Redistribute the fit across each full shoulder, not a short bend at the
    // lugs. Quintic blending gives continuous tangent AND curvature at the join.
    // The overlap, buckle and keepers retain their original curve and positions.
    const shoulderLength=Math.PI-0.72-STRAP_START;
    for(const sign of [-1,1]) {
        const anchor=sign===1?STRAP_START:2*Math.PI-STRAP_START;
        const distance=(angle-anchor)*sign;
        if(distance< -0.02||distance>shoulderLength)continue;
        const t=THREE.MathUtils.clamp(distance/shoulderLength,0,1);
        const weight=1-t*t*t*(10+t*(-15+6*t));
        const derivative=distance>0?-30*t*t*(1-t)*(1-t)*sign/shoulderLength:0;
        const shiftY=sign*(19.4-22);
        const shiftZ=-4.6-(CZ+RZ*Math.cos(STRAP_START));
        center.y+=shiftY*weight;center.z+=shiftZ*weight;
        dy+=shiftY*derivative;dz+=shiftZ*derivative;
    }
    const normal=new THREE.Vector3(0,-dz,dy).normalize();
    return {center,normal};
}
function roundedRect(x,y,w,h,r) {
    const s=new THREE.Shape();s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);
    s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);
    s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s;
}
export function buildClosedStrap(m) {
    const group=new THREE.Group();group.name='closed-strap';
    const add=(g,mat,parent=group)=>{const mesh=new THREE.Mesh(g,mat);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh;};
    const place=(mesh,angle,offset=0)=>{
        const {center,normal}=strapFrame(angle);mesh.position.copy(center).addScaledVector(normal,offset);
        mesh.rotation.x=-Math.atan2(normal.y,normal.z);return mesh;
    };
    const halfWidth=angle=>10+2*Math.min(1,Math.abs(angle-Math.PI)/(Math.PI-STRAP_START));
    const lift=angle=>2.25*THREE.MathUtils.smoothstep(angle,Math.PI-0.28,Math.PI-0.05);
    function band(start,end,tail=false) {
        const length=(end-start)*RY,s=new THREE.Shape(),steps=160;
        const widthAt=y=>halfWidth(start+y/RY)-(tail?3.5*THREE.MathUtils.smoothstep(y,length-5,length):0);
        s.moveTo(-widthAt(0),0);
        for(let i=0;i<=steps;i++){const y=length*i/steps;s.lineTo(widthAt(y),y);}
        for(let i=steps;i>=0;i--){const y=length*i/steps;s.lineTo(-widthAt(y),y);}s.closePath();
        if(tail) for(const angle of [Math.PI-0.63,Math.PI-0.39,Math.PI-0.15,Math.PI+0.09,Math.PI+0.33]) {
            const hole=roundedRect(-1.65,(angle-start)*RY-0.7,3.3,1.4,0.22);
            s.holes.push(new THREE.Path(hole.getPoints(12)));
        }
        const g=new THREE.ExtrudeGeometry(s,{depth:1.9,bevelEnabled:true,bevelSize:0.13,bevelThickness:0.13,bevelSegments:2,steps:1,curveSegments:8});
        const positions=[],uv=[],groups=[];
        function emit(a,b,c,material) {
            const first=positions.length/3;
            for(const v of [a,b,c]) {
                const angle=start+v.y/RY,{center,normal}=strapFrame(angle),height=v.z-0.95+(tail?lift(angle):0);
                positions.push(v.x,center.y+normal.y*height,center.z+normal.z*height);uv.push((v.x+12)/24,v.y/24);
            }
            groups.push({start:first,count:3,materialIndex:material});
        }
        function clip(poly,y,above) {
            const out=[];
            for(let i=0;i<poly.length;i++) {
                const a=poly[i],b=poly[(i+1)%poly.length],insideA=above?a.y>=y:a.y<=y,insideB=above?b.y>=y:b.y<=y;
                if(insideA)out.push(a);
                if(insideA!==insideB)out.push(a.clone().lerp(b,(y-a.y)/(b.y-a.y)));
            }
            return out;
        }
        function triangle(a,b,c,material) {
            // Shared horizontal cuts prevent cracks when the perforated band is bent.
            const lo=Math.floor(Math.min(a.y,b.y,c.y)),hi=Math.floor(Math.max(a.y,b.y,c.y));
            for(let row=lo;row<=hi;row++) {
                const poly=clip(clip([a,b,c],row,true),row+1,false);
                for(let i=1;i<poly.length-1;i++) {
                    if(new THREE.Vector3().subVectors(poly[i],poly[0]).cross(new THREE.Vector3().subVectors(poly[i+1],poly[0])).lengthSq()>1e-14)emit(poly[0],poly[i],poly[i+1],material);
                }
            }
        }
        for(const part of g.groups)for(let i=part.start;i<part.start+part.count;i+=3){
            const vertices=[0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(g.attributes.position,i+j));
            triangle(...vertices,part.materialIndex===1?2:vertices.every(v=>v.z<0.01)?1:0);
        }
        for(let material=0;material<3;material++) {
            const p=[],t=[];
            for(const part of groups)if(part.materialIndex===material){p.push(...positions.slice(part.start*3,(part.start+3)*3));t.push(...uv.slice(part.start*2,(part.start+3)*2));}
            const bent=new THREE.BufferGeometry();bent.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
            bent.setAttribute('uv',new THREE.Float32BufferAttribute(t,2));
            if(material<2){
                // Smooth normals along the curved skin; independent triangle
                // normals produced transverse bands in specular reflections.
                const normals=[];
                for(let i=0;i<t.length;i+=2){
                    const n=strapFrame(start+t[i+1]*24/RY).normal;
                    n.multiplyScalar(material===0?1:-1);normals.push(n.x,n.y,n.z);
                }
                bent.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
            }else bent.computeVertexNormals();
            add(bent,[m.leather,m.lining,m.leatherEdge][material]);
        }
        g.dispose();
        const anchor=tail?start:end;
        const fold=add(new THREE.CylinderGeometry(1.35,1.35,23.5,24),m.leather);fold.rotation.z=Math.PI/2;fold.position.copy(strapFrame(anchor).center);
        for(const direction of [-1,1])for(let i=0;i<4;i++) {
            const thread=place(add(new THREE.CapsuleGeometry(0.075,0.7,3,6),m.stitch),anchor+(tail?1:-1)*0.065,1.13);
            thread.rotateZ(Math.PI/2);thread.position.x=direction*(8.1+i*0.85);
        }
    }
    band(STRAP_START,Math.PI+0.62,true);
    const buckleAngle=Math.PI-0.15,hingeY=5.3,hingeAngle=buckleAngle+hingeY/RY;
    band(hingeAngle,Math.PI*2-STRAP_START);
    // The lower half owns the axle; the upper perforated half passes freely through the frame.
    const buckle=new THREE.Group();place(buckle,buckleAngle,2.85);group.add(buckle);
    const metal=(shape,depth)=>new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSize:0.18,bevelThickness:0.18,bevelSegments:3,curveSegments:12});
    // Solid floor at z=1.28; the upper 0.15 mm is cut through with lettering.
    const bridgeOutline=()=>roundedRect(-12.2,-6.8,24.4,6.1,0.45);
    add(metal(bridgeOutline(),1.10),m.titanium,buckle);
    const label=document.createElement('canvas');label.width=1024;label.height=256;
    const ctx=label.getContext('2d');ctx.font='52px Arial';ctx.textAlign='center';
    ctx.fillText('KIRILL CHERNETSKIY',512,148);
    const cuts=engravingContours(label,21,3),bridgeTop=bridgeOutline();
    const located=path=>path.getPoints().map(p=>new THREE.Vector2(-p.x,-p.y-3.9));
    for(const cut of cuts)bridgeTop.holes.push(new THREE.Path(located(cut)));
    const cap=shape=>new THREE.ExtrudeGeometry(shape,{depth:0.15,bevelEnabled:false,curveSegments:12}).translate(0,0,1.28);
    add(cap(bridgeTop),m.titanium,buckle);
    for(const cut of cuts)for(const counter of cut.holes)
        add(cap(new THREE.Shape(located(counter))),m.titanium,buckle);
    const tangGeometry=metal(roundedRect(-1.25,-1.15,2.5,6.65,0.3),0.55);
    const tangPositions=tangGeometry.attributes.position;
    for(let i=0;i<tangPositions.count;i++) {
        const y=tangPositions.getY(i),height=THREE.MathUtils.lerp(0.35,-3.1,THREE.MathUtils.smoothstep(y,-0.65,1.1));
        tangPositions.setZ(i,tangPositions.getZ(i)+height);
    }
    tangGeometry.computeVertexNormals();add(tangGeometry,m.titanium,buckle);
    for(const sign of [-1,1]) {
        const cheek=new THREE.Shape();cheek.moveTo(-6.5,0);cheek.lineTo(5.5,-4);cheek.quadraticCurveTo(7,-4.05,7,-2.8);
        cheek.lineTo(6.7,-2.25);cheek.lineTo(-6.5,1.1);cheek.closePath();
        const railGeometry=metal(cheek,0.85),rp=railGeometry.attributes.position;
        for(let i=0;i<rp.count;i++)rp.setXYZ(i,rp.getZ(i),rp.getX(i),rp.getY(i));
        railGeometry.computeVertexNormals();
        const rail=add(railGeometry,m.titanium,buckle);rail.position.set(sign*11.4-0.425,0,0);
        const axle=add(new THREE.CylinderGeometry(0.43,0.43,0.12,16),m.titanium,buckle);axle.rotation.z=Math.PI/2;axle.position.set(sign*12,hingeY,-3.1);
    }
    const axle=add(new THREE.CylinderGeometry(0.45,0.45,22.8,24),m.titanium,buckle);axle.rotation.z=Math.PI/2;axle.position.set(0,hingeY,-3.1);
    const fold=add(new THREE.CylinderGeometry(1.25,1.25,20.2,32),m.leather,buckle);fold.rotation.z=Math.PI/2;fold.position.set(0,hingeY,-3.1);
    for(const sign of [-1,1])for(let i=0;i<4;i++) {
        const stitch=place(add(new THREE.CapsuleGeometry(0.07,0.6,3,6),m.stitch),hingeAngle+0.07,1.12);
        stitch.rotateZ(Math.PI/2);stitch.position.x=sign*(6.8+i*0.8);
    }
    group.userData.buckleAttachment='lower';
    for(const angle of [Math.PI+0.22,Math.PI+0.47]) {
        const outer=roundedRect(-11.5,-1.7,23,6.3,1.1),inner=roundedRect(-10.5,-0.7,21,4.3,0.65);
        outer.holes.push(new THREE.Path(inner.getPoints(12)));
        const keeper=add(new THREE.ExtrudeGeometry(outer,{depth:3.3,bevelEnabled:true,bevelSize:0.18,bevelThickness:0.18,bevelSegments:2}),m.leather);
        const keeperUV=keeper.geometry.attributes.uv;
        for(let i=0;i<keeperUV.count;i++)keeperUV.setXY(i,keeperUV.getX(i)/24,keeperUV.getY(i)/24);
        keeper.geometry.rotateX(Math.PI/2);keeper.geometry.translate(0,1.65,0);place(keeper,angle);
    }
    group.userData.closed=true;return group;
}
