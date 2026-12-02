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
    let tangSlope=0;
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
                let angle=start+v.y/RY;
                if(tail){
                    // The aperture stays rectangular on the face; its passage follows
                    // the straight diagonal tongue through the leather thickness.
                    const distance=Math.abs((angle-(Math.PI-0.15))*RY);
                    const influence=(1-THREE.MathUtils.smoothstep(distance,0.9,4.0))
                        *(1-THREE.MathUtils.smoothstep(Math.abs(v.x),1.85,4));
                    angle+=tangSlope*(v.z-2.03)*influence/RY;
                }
                const {center,normal}=strapFrame(angle),height=v.z-0.95+(tail?lift(angle):0);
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
        // A flattened leather return, tangent to the strap, instead of a separate roller.
        const section=new THREE.Shape();section.moveTo(0,0.95);
        section.bezierCurveTo(-1.9,0.95,-1.9,-1.45,0,-1.45);
        section.lineTo(3,-1.45);section.lineTo(3,-0.95);section.lineTo(0,-0.85);
        section.bezierCurveTo(-1.05,-0.85,-1.05,0.35,0,0.35);section.closePath();
        const foldGeometry=new THREE.ExtrudeGeometry(section,{depth:23.5,bevelEnabled:false,curveSegments:24});
        const {center,normal}=strapFrame(anchor),direction=tail?1:-1;
        const tangent=new THREE.Vector3(0,normal.z,-normal.y).multiplyScalar(direction);
        const fp=foldGeometry.attributes.position,fu=foldGeometry.attributes.uv;
        for(let i=0;i<fp.count;i++){
            const s=fp.getX(i),h=fp.getY(i),x=fp.getZ(i)-11.75;
            fu.setXY(i,(x+12)/24,((anchor-start)*RY+direction*s)/24);
        }
        const transform=new THREE.Matrix4().makeBasis(tangent,normal,new THREE.Vector3(1,0,0));
        transform.setPosition(center.clone().add(new THREE.Vector3(-11.75,0,0)));
        foldGeometry.applyMatrix4(transform);
        if(direction<0)for(const attribute of Object.values(foldGeometry.attributes))
            for(let i=0;i<attribute.count;i+=3)for(let k=0;k<attribute.itemSize;k++){
                const a=(i+1)*attribute.itemSize+k,b=(i+2)*attribute.itemSize+k;
                const value=attribute.array[a];attribute.array[a]=attribute.array[b];attribute.array[b]=value;
            }
        add(foldGeometry,m.leather);
        for(const direction of [-1,1])for(let i=0;i<4;i++) {
            const thread=place(add(new THREE.CapsuleGeometry(0.075,0.7,3,6),m.stitch),anchor+(tail?1:-1)*0.065,1.13);
            thread.rotateZ(Math.PI/2);thread.position.x=direction*(8.1+i*0.85);
        }
    }
    const buckleAngle=Math.PI-0.15,hingeY=5.3,hingeAngle=buckleAngle+hingeY/RY;
    // The lower half owns the axle; the upper perforated half passes freely through the frame.
    const buckle=new THREE.Group();group.add(buckle);
    const hingeLocal=new THREE.Vector3(0,hingeY,-3.1),hingeWorld=strapFrame(hingeAngle).center;
    const hingeNormal=strapFrame(hingeAngle).normal;
    const hingeRotation=-Math.atan2(hingeNormal.y,hingeNormal.z);
    const setBuckleAngle=rotation=>{
        buckle.rotation.x=rotation;
        buckle.position.copy(hingeWorld).sub(hingeLocal.clone().applyEuler(buckle.rotation));
        buckle.updateMatrixWorld(true);
    };
    const tailClearance=point=>{
        let angle=Math.atan2(point.y/RY,(point.z-CZ)/RZ);if(angle<0)angle+=Math.PI*2;
        const {center,normal}=strapFrame(angle);
        return point.clone().sub(center).dot(normal)-(lift(angle)+1.08);
    };
    // Pivot about the actual lower-strap axle until the bridge rests on the upper strap.
    let bestRotation=hingeRotation,bestGap=Infinity;
    for(let i=-500;i<=500;i++){
        const rotation=hingeRotation+i*0.001;setBuckleAngle(rotation);
        let gap=Infinity;
        for(let y=-6.8;y<=-0.7;y+=0.25)
            gap=Math.min(gap,tailClearance(buckle.localToWorld(new THREE.Vector3(4,y,-0.18))));
        if(gap>=0.04&&gap<bestGap){bestGap=gap;bestRotation=rotation;}
    }
    setBuckleAngle(bestRotation);
    group.userData.buckleClearance=bestGap;
    const holeFrame=strapFrame(buckleAngle);
    const holeTop=holeFrame.center.clone().addScaledVector(holeFrame.normal,lift(buckleAngle)+1.08);
    const tongueDirection=holeTop.clone().sub(hingeWorld).normalize();
    const holeTangent=new THREE.Vector3(0,holeFrame.normal.z,-holeFrame.normal.y);
    tangSlope=tongueDirection.dot(holeTangent)/tongueDirection.dot(holeFrame.normal);
    band(STRAP_START,Math.PI+0.62,true);
    band(hingeAngle,Math.PI*2-STRAP_START);
    const metal=(shape,depth)=>new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSize:0.18,bevelThickness:0.18,bevelSegments:3,curveSegments:12});
    // Solid floor at z=1.28; the upper 0.15 mm is cut through with lettering.
    const bridgeOutline=()=>{
        const s=new THREE.Shape();s.moveTo(-11.45,-6.8);s.lineTo(11.45,-6.8);
        s.quadraticCurveTo(11.9,-6.8,11.9,-6.35);s.lineTo(11.9,-1.15);
        s.quadraticCurveTo(11.9,-0.7,11.45,-0.7);s.lineTo(1.65,-0.7);
        s.lineTo(1.65,-1.4);s.quadraticCurveTo(1.65,-1.8,1.25,-1.8);
        s.lineTo(-1.25,-1.8);s.quadraticCurveTo(-1.65,-1.8,-1.65,-1.4);
        s.lineTo(-1.65,-0.7);s.lineTo(-11.45,-0.7);
        s.quadraticCurveTo(-11.9,-0.7,-11.9,-1.15);s.lineTo(-11.9,-6.35);
        s.quadraticCurveTo(-11.9,-6.8,-11.45,-6.8);s.closePath();return s;
    };
    // Both parts share the same finished envelope, including bevels.
    const bridgeHalfWidth=y=>{
        const corner=0.45,dy=y< -6.35?Math.max(0,-6.35-y):y> -1.15?Math.max(0,y+1.15):0;
        return 11.45+Math.sqrt(Math.max(0,corner*corner-Math.min(corner,dy)**2));
    };
    const bridgeBase=metal(bridgeOutline(),1.10),bp=bridgeBase.attributes.position;
    for(let i=0;i<bp.count;i++){
        const y=THREE.MathUtils.clamp(bp.getY(i),-6.8,-0.7),w=bridgeHalfWidth(y);
        bp.setXYZ(i,THREE.MathUtils.clamp(bp.getX(i),-w,w),y,bp.getZ(i));
    }
    bridgeBase.computeVertexNormals();add(bridgeBase,m.titanium,buckle);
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
    const holeLocal=buckle.worldToLocal(holeTop.clone());
    const straightDirection=holeLocal.clone().sub(hingeLocal);
    const tip=hingeLocal.clone().addScaledVector(straightDirection,(-1.4-hingeY)/straightDirection.y);
    // Narrow shank, with a curved taper confined to the nose (not a triangular blade).
    const tangLength=tip.distanceTo(hingeLocal),blade=new THREE.Shape();
    blade.moveTo(-0.55,0);blade.lineTo(0.55,0);
    blade.bezierCurveTo(0.55,tangLength*0.35,0.53,tangLength*0.65,0.47,tangLength*0.80);
    blade.bezierCurveTo(0.43,tangLength*0.90,0.27,tangLength-0.18,0.16,tangLength-0.05);
    blade.quadraticCurveTo(0,tangLength+0.07,-0.16,tangLength-0.05);
    blade.bezierCurveTo(-0.27,tangLength-0.18,-0.43,tangLength*0.90,-0.47,tangLength*0.80);
    blade.bezierCurveTo(-0.53,tangLength*0.65,-0.55,tangLength*0.35,-0.55,0);blade.closePath();
    const tangGeometry=new THREE.ExtrudeGeometry(blade,{depth:0.32,bevelEnabled:true,bevelSize:0.035,bevelThickness:0.06,bevelSegments:4,curveSegments:24});
    const tangAxis=tip.clone().sub(hingeLocal).normalize();
    const tangNormal=new THREE.Vector3(0,-tangAxis.z,tangAxis.y);
    const tangTransform=new THREE.Matrix4().makeBasis(new THREE.Vector3(1,0,0),tangAxis,tangNormal);
    tangTransform.setPosition(hingeLocal.clone().addScaledVector(tangNormal,-0.16));tangGeometry.applyMatrix4(tangTransform);
    add(tangGeometry,m.titanium,buckle).name='buckle-tang';
    group.userData.tangHoleCenter=holeTop.toArray();
    group.userData.tangDirection=tongueDirection.toArray();
    for(const sign of [-1,1]) {
        const cheek=new THREE.Shape();cheek.moveTo(-6.62,1.08);
        cheek.lineTo(-6.05,1.25);cheek.lineTo(-0.7,1.25);cheek.lineTo(5.7,-2.4);
        cheek.quadraticCurveTo(6.55,-2.55,6.55,-3.15);cheek.quadraticCurveTo(6.5,-3.85,5.4,-3.85);
        cheek.lineTo(-6.62,-0.25);cheek.closePath();
        const railGeometry=metal(cheek,0.85),rp=railGeometry.attributes.position;
        for(let i=0;i<rp.count;i++){
            const y=Math.max(-6.8,rp.getX(i));
            const x=rp.getZ(i)+sign*11.295-0.425;
            const width=y<=-0.7?bridgeHalfWidth(y):11.9;
            // No upper bevel beneath the cap: it previously recessed the side
            // by 0.18 mm, making the cap look wider despite matching bounds.
            const z=y<=-0.7&&rp.getY(i)>1.0?1.425:Math.min(1.425,rp.getY(i));
            rp.setXYZ(i,THREE.MathUtils.clamp(x,-width,width),y,z);
        }
        railGeometry.computeVertexNormals();
        add(railGeometry,m.titanium,buckle);
        const axle=add(new THREE.CylinderGeometry(0.28,0.28,0.12,24),m.dark,buckle);axle.rotation.z=Math.PI/2;axle.position.set(sign*11.895,hingeY,-3.1);
    }
    const axle=add(new THREE.CylinderGeometry(0.45,0.45,22.8,24),m.titanium,buckle);axle.rotation.z=Math.PI/2;axle.position.set(0,hingeY,-3.1);
    const fold=add(new THREE.CylinderGeometry(1.25,1.25,20.2,32),m.leather,buckle);fold.rotation.z=Math.PI/2;fold.position.set(0,hingeY,-3.1);
    for(const sign of [-1,1])for(let i=0;i<4;i++) {
        const stitch=place(add(new THREE.CapsuleGeometry(0.07,0.6,3,6),m.stitch),hingeAngle+0.07,1.12);
        stitch.rotateZ(Math.PI/2);stitch.position.x=sign*(6.8+i*0.8);
    }
    group.userData.buckleAttachment='lower';
    for(const angle of [Math.PI+0.22,Math.PI+0.47]) {
        const innerHalf=halfWidth(angle)+0.5;
        const outer=roundedRect(-innerHalf-0.8,-2.2,2*innerHalf+1.6,6.8,1.25);
        const inner=roundedRect(-innerHalf,-1.4,2*innerHalf,5.2,0.65);
        outer.holes.push(new THREE.Path(inner.getPoints(12)));
        const keeper=add(new THREE.ExtrudeGeometry(outer,{depth:3.3,bevelEnabled:true,bevelSize:0.25,bevelThickness:0.25,bevelSegments:4}),m.leather);
        const keeperUV=keeper.geometry.attributes.uv;
        for(let i=0;i<keeperUV.count;i++)keeperUV.setXY(i,keeperUV.getX(i)/24,keeperUV.getY(i)/24);
        keeper.geometry.rotateX(Math.PI/2);keeper.geometry.translate(0,1.65,0);place(keeper,angle);
    }
    group.userData.closed=true;return group;
}
