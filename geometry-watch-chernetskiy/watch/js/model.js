import * as THREE from './three.module.js';
import { createDialLayout, dialOutline } from './dial-layout.js';
import { buildClosedStrap } from './strap.js';
import { bendLug } from './lug-bend.js';
import { technicalText, scriptText } from './back-lettering.js';
import { engravingContours } from './engraving-contours.js';

// Dimensions in millimetres; exterior reconstructed from the workshop photographs.
export function buildWatch(m, { illustration = false } = {}) {
    const watch = new THREE.Group();
    let drawingPart = 'case';
    const add = (geometry, material, x=0,y=0,z=0,parent=watch) => {
        const mesh = new THREE.Mesh(geometry,material);
        mesh.userData.drawingPart = drawingPart;
        mesh.position.set(x,y,z); mesh.castShadow=true; mesh.receiveShadow=true; parent.add(mesh); return mesh;
    };
    const cylinder = (radius,depth,mat,z,segments=128) => {
        const g = new THREE.CylinderGeometry(radius,radius,depth,segments); g.rotateX(Math.PI/2);
        return add(g,mat,0,0,z);
    };
    const profile = (points,mat,sharp=false) => {
        // Separate profile segments preserve sharp section corners while
        // keeping smooth circular normals around the cylinder.
        if(sharp){
            for(let i=1;i<points.length;i++)profile([points[i-1],points[i]],mat);
            return;
        }
        const g = new THREE.LatheGeometry(points.map(p=>new THREE.Vector2(...p)),128); g.rotateX(Math.PI/2);
        return add(g,mat);
    };
    const extrude = (shape,depth,bevel=0.12) => new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelSegments:3,steps:1,bevelSize:bevel,bevelThickness:bevel,curveSegments:24});
    const polygon = points => {
        const shape = new THREE.Shape(); shape.moveTo(...points[0]); points.slice(1).forEach(p=>shape.lineTo(...p)); shape.closePath(); return shape;
    };
    // Narrow only above the side plates (their bevel ends at z=0.74).
    // A continuous outer wall removes the recessed seam between stacked rings.
    profile([[17,-3.6],[18.9,-3.6],[18.9,0.74],[18.4,0.94],[18.4,3.6],[17.55,3.6],[17.55,0.85],[17,0.85],[17,-3.6]],m.titanium,true);
    // Two flat case sides with fine bevels, rather than a purely cylindrical shell.
    for(const sign of [-1,1]) {
        // The side itself reaches each lug root: no separate wedge-shaped connector.
        // Approved short chamfer and inward return. Keep this side outline fixed.
        const side = polygon([[sign*11.9,-14.87],[sign*18.5456,-10.283],[sign*18.8,-9.8],[sign*18.8,9.8],[sign*18.5456,10.283],[sign*11.9,14.87],[sign*15,11],[sign*15,-11]]);
        add(extrude(side,3.7,0.24),m.titanium,0,0,-3.2);
        for(const end of [-1,1]) {
            const s = new THREE.Shape();
            // Match the root to the side's return before bendLug applies its XY scale.
            // Extend the lug itself at full thickness, without a separate support.
            // End the root slightly inward along the approved side return.
            // The outward lip above it then forms the visible V-shaped corner.
            const jointX=17.75;
            const jointY=10.283+(18.5456-jointX)*(14.87-10.283)/(18.5456-11.9);
            const rootX=11.9+(jointX-11.9)/0.84;
            const rootY=13+(jointY-13)/0.85;
            s.moveTo(11.9,23.15); s.lineTo(11.9,15.2); s.lineTo(rootX,rootY);
            // Frontal reference: a short root lip, immediately followed by the
            // concave sweep to the strap; no tall straight extension at the root.
            s.lineTo(19.5,11.8);
            s.bezierCurveTo(15.3,14.8,13.5,19.05,13.5,23.15);
            // Straight tip with perpendicular sides in plan view; the inner
            // thickness corner is rounded separately by bendLug.
            s.lineTo(11.9,23.15);s.closePath();
            // Depth segments resolve the rounded end in side view, not a frontal cap.
            const g=bendLug(new THREE.ExtrudeGeometry(s,{depth:4,bevelEnabled:true,bevelSegments:6,steps:24,bevelSize:0.28,bevelThickness:0.28,curveSegments:32}));
            g.scale(sign,end,1);
            // Mirror all attributes together, retaining the smooth bent normals.
            if(sign*end<0)for(const attribute of Object.values(g.attributes)) {
                const size=attribute.itemSize,a=attribute.array;
                for(let i=0;i<attribute.count;i+=3)for(let k=0;k<size;k++) {
                    const b=(i+1)*size+k,c=(i+2)*size+k,tmp=a[b];a[b]=a[c];a[c]=tmp;
                }
            }
            add(g,m.titanium,0,0,-2.8);
        }
    }
    drawingPart = 'rim';
    const rim=profile([[17.55,3.6],[17.55,3.7],[17.61,3.76],[18.3,3.76],[18.4,3.64],[18.4,3.6]],m.rim);
    // The sub-millimetre lip is lit by the environment; shadow-map precision causes striping here.
    rim.castShadow=false;rim.receiveShadow=false;
    drawingPart = 'dial';
    cylinder(17.2,0.3,m.dark,0.65);
    const layout=createDialLayout();
    // One uninterrupted dial surface. Match the wall's angular tessellation
    // exactly: no overlapping extension ring and no mismatched circular edges.
    const border=new THREE.Shape();
    for(let i=0;i<128;i++){
        const angle=i*Math.PI*2/128,x=17.55*Math.sin(angle),y=-17.55*Math.cos(angle);
        if(i===0)border.moveTo(x,y);else border.lineTo(x,y);
    }
    border.closePath();
    const opening=new THREE.Path();
    const outline=dialOutline(layout).reverse();opening.moveTo(...outline[0]);outline.slice(1).forEach(p=>opening.lineTo(...p));opening.closePath();
    border.holes.push(opening);
    // Continue the seams at both protruding vertices beside each corner notch.
    // Recesses have titanium floors; they are not dark lines printed on top.
    const seamFloor=m.face.clone();seamFloor.color.multiplyScalar(0.65);
    for(let i=0;i<6;i++)for(const side of [-1,1]){
        const angle=i*Math.PI/3,cos=Math.cos(angle),sin=Math.sin(angle);
        const offset=side*2.5*Math.sqrt(3)/2;
        const end=Math.sqrt(17.53**2-offset**2);
        const points=[[16.28,offset-0.014],[end,offset-0.014],[end,offset+0.014],[16.28,offset+0.014]]
            .map(([r,t])=>[r*cos-t*sin,r*sin+t*cos]);
        const cut=polygon(points);border.holes.push(new THREE.Path(cut.getPoints()));
        add(extrude(cut,0.008,0),seamFloor,0,0,0.974);
    }
    // Same height as the resting facet tops (0.91 + 0.12 + 0.008 bevel).
    // A real opening, not a raised disk that would hide the tilting facets.
    add(extrude(border,0.12,0),m.face,0,0,0.918);

    drawingPart = 'triangles';
    const tiles=[];
    const candidates=layout.map((cell,index)=>({cell,index})).filter(({cell})=>Math.hypot(cell.cx,cell.cy)<15.4).map(({index})=>index);
    for(let i=candidates.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[candidates[i],candidates[j]]=[candidates[j],candidates[i]];}
    const animated=new Set(candidates.slice(0,114));
    let id=0;
    for(const {points,cx,cy} of layout) {
            const local=points.map(v=>[(v[0]-cx)*0.987,(v[1]-cy)*0.987]);
            const mesh=add(extrude(polygon(local),0.12,0.008),m.face,cx,cy,0.91);
            // Independent, stable texture placement; shared material and grain scale.
            const uv=mesh.geometry.attributes.uv,angle=id*2.399963229728653;
            const cos=Math.cos(angle),sin=Math.sin(angle);
            const offsetU=((id*0.754877666)%1)*64,offsetV=((id*0.569840291)%1)*64;
            for(let i=0;i<uv.count;i++){
                const u=uv.getX(i),v=uv.getY(i);
                uv.setXY(i,u*cos-v*sin+offsetU,u*sin+v*cos+offsetV);
            }
            mesh.castShadow=false;
            const tilted=Math.random()<1/3,base=tilted?(Math.random()-0.5)*0.15:0,baseY=tilted?(Math.random()-0.5)*0.09:0;
            mesh.rotation.x=illustration?0:base; mesh.rotation.y=illustration?0:baseY;
            if(animated.has(id)){const axis=Math.random()*Math.PI*2;tiles.push({mesh,base,baseY,phase:Math.random()*Math.PI*2,axisX:Math.cos(axis),axisY:Math.sin(axis),speed:0.45+Math.random()*0.27});}
            id++;
    }
    drawingPart = 'hands-and-emblem';
    // Skeletonised hands; each group rotates around the central spindle.
    function hand(length,width,angle,z,slotStart,slotEnd) {
        const shape=polygon([[-width*0.48,-2],[width*0.48,-2],[width*0.5,length-1.5],[0,length],[-width*0.5,length-1.5]]);
        const hole=new THREE.Path(); hole.moveTo(-width*0.19,slotStart);hole.lineTo(-width*0.19,slotEnd);hole.lineTo(width*0.19,slotEnd);hole.lineTo(width*0.19,slotStart);hole.closePath();shape.holes.push(hole);
        const group=new THREE.Group();group.position.z=z;group.rotation.z=angle;watch.add(group);
        add(extrude(shape,0.16,0.035),m.hands,0,0,0,group);return group;
    }
    hand(10,1.55,Math.PI/3,1.72,1.5,5.5);hand(14.1,1.2,-Math.PI/3,2.05,1.3,10.3);
    const secondsHand=new THREE.Group();secondsHand.position.z=2.47;watch.add(secondsHand);
    add(extrude(polygon([[-0.27,-4],[0.27,-4],[0,15.2]]),0.06,0.005),m.seconds,0,0,0,secondsHand);
    cylinder(0.65,0.4,m.seconds,2.53,64);
    // Closed metal cap with a shallow spherical dish, not a hole or decal.
    // Use exactly the second hand's material for the entire spindle head.
    const capProfile=[[0,2.71],[.24,2.71],[.24,2.81],[.23,2.825],[.21,2.83],[.16,2.83]];
    const bowlRadius=.16,bowlDepth=.055;
    const sphereRadius=(bowlRadius*bowlRadius+bowlDepth*bowlDepth)/(2*bowlDepth);
    const sphereEdge=Math.sqrt(sphereRadius*sphereRadius-bowlRadius*bowlRadius);
    for(let i=1;i<=20;i++){
        const r=bowlRadius*(1-i/20);
        capProfile.push([r,2.83-(Math.sqrt(sphereRadius*sphereRadius-r*r)-sphereEdge)]);
    }
    profile(capProfile,m.seconds);
    // Raised hexagonal badge: 10% taller, lowered by 90% of a triangle's height.
    const logoY=13.8-0.9*2.5*Math.sqrt(3)/2+0.2;
    const logoScale=1.05;
    const logoBottom=1.24,logoHeight=0.32*1.1*logoScale,recessDepth=0.085*logoScale;
    const badgeGeometry=g=>g.scale(logoScale,logoScale,1);
    const hex=()=>polygon(Array.from({length:6},(_,i)=>{
        const a=Math.PI/2+i*Math.PI/3;return [1.45*Math.cos(a),1.45*Math.sin(a)];
    }));
    // Three separate symmetric recesses: horseshoe, forked column and diamond.
    const mark=new THREE.Path();
    mark.moveTo(-0.74,0.34);
    mark.bezierCurveTo(-0.94,0.15,-1,-0.05,-0.96,-0.28);
    mark.bezierCurveTo(-0.88,-0.65,-0.49,-0.8,0,-0.8);
    mark.bezierCurveTo(0.49,-0.8,0.88,-0.65,0.96,-0.28);
    mark.bezierCurveTo(1,-0.05,0.94,0.15,0.74,0.34);
    mark.lineTo(0.43,0.12);mark.lineTo(0.66,0.02);
    mark.bezierCurveTo(0.82,-0.26,0.57,-0.58,0,-0.58);
    mark.bezierCurveTo(-0.57,-0.58,-0.82,-0.26,-0.66,0.02);
    mark.lineTo(-0.43,0.12);mark.closePath();
    const column=new THREE.Path();column.moveTo(0.19,-0.4);
    column.lineTo(0.19,0.11);column.lineTo(0.72,0.65);
    column.lineTo(0.42,0.65);column.lineTo(0,0.36);
    column.lineTo(-0.42,0.65);column.lineTo(-0.72,0.65);
    column.lineTo(-0.19,0.11);column.lineTo(-0.19,-0.4);column.closePath();
    const diamond=new THREE.Path();diamond.moveTo(0,1.03);
    diamond.lineTo(0.25,0.85);diamond.lineTo(0,0.68);diamond.lineTo(-0.25,0.85);diamond.closePath();
    const engravedHex=hex();engravedHex.holes.push(mark,column,diamond);
    // A solid titanium floor beneath both recesses, not a black decal or open hole.
    add(badgeGeometry(extrude(hex(),logoHeight-recessDepth,0)),m.face,0,logoY,logoBottom);
    add(badgeGeometry(extrude(engravedHex,recessDepth,0.008)),m.face,0,logoY,logoBottom+logoHeight-recessDepth);
    // Subtle cavity occlusion; retain titanium's metalness/roughness on the floor.
    const recessTitanium=m.face.clone();recessTitanium.color.multiplyScalar(0.7);
    for(const cut of [mark,column,diamond])add(badgeGeometry(new THREE.ShapeGeometry(new THREE.Shape(cut.getPoints(32)))),recessTitanium,0,logoY,logoBottom+logoHeight-recessDepth+0.001);
    drawingPart = 'glass';
    const crystal=cylinder(17.53,0.55,m.glass,3.32);crystal.castShadow=false;crystal.receiveShadow=false;
    drawingPart = 'case';

    const crownGroup=new THREE.Group();crownGroup.position.set(19.2,0,-3.2+3.7/2);crownGroup.rotation.z=-Math.PI/2;watch.add(crownGroup);
    // Shorten axially by 20%, keeping the inner contact at local y = -0.2.
    add(new THREE.CylinderGeometry(2.45,2.45,2.24,64),m.titanium,0,0.92,0,crownGroup);
    for(let i=0;i<24;i++) { const a=i*Math.PI*2/24; const tooth=add(new THREE.BoxGeometry(0.32,2,0.25),m.polished,Math.cos(a)*2.44,0.92,Math.sin(a)*2.44,crownGroup);tooth.rotation.y=-a; }
    add(new THREE.CylinderGeometry(2.33,2.33,0.16,64),m.titanium,0,2.08,0,crownGroup);
    // Raised titanium plaque on the flank, with real recessed lettering.
    const plaqueCanvas=document.createElement('canvas');plaqueCanvas.width=1024;plaqueCanvas.height=256;
    const pc=plaqueCanvas.getContext('2d');
    pc.translate(1024,256);pc.rotate(Math.PI);
    technicalText(pc,'KIRILL CHERNETSKIY',512,91,49,{tracking:.2});
    scriptText(pc,512,191,67);
    const plaqueOutline=()=>polygon([[-8.8,-1.3],[8.8,-1.3],[8.8,1.3],[-8.8,1.3]]);
    const plaqueCuts=engravingContours(plaqueCanvas,17.6,2.6);
    const plaquePart=(g,mat)=>{
        const mesh=add(g,mat,-19,0,-1.3);
        mesh.rotation.set(0,-Math.PI/2,Math.PI/2);return mesh;
    };
    plaquePart(extrude(plaqueOutline(),.16,.025),m.titanium);
    const plaqueTop=plaqueOutline();
    for(const shape of plaqueCuts)plaqueTop.holes.push(new THREE.Path(shape.getPoints()));
    plaquePart(extrude(plaqueTop,.10,0).translate(0,0,.16),m.titanium);
    const plaqueFloor=m.titanium.clone();plaqueFloor.color.multiplyScalar(.6);
    for(const shape of plaqueCuts){
        plaquePart(new THREE.ShapeGeometry(shape).translate(0,0,.19),plaqueFloor);
        for(const hole of shape.holes)plaquePart(extrude(new THREE.Shape(hole.getPoints()),.10,0).translate(0,0,.16),m.titanium);
    }
    drawingPart = 'back';
    // Solid back plate with recessed annular bands and etched lettering.
    cylinder(18.1,0.35,m.titanium,-3.95);
    profile([[17.2,-4.12],[18.1,-4.12],[18.1,-4.38],[17.95,-4.53],[17.2,-4.53],[17.2,-4.12]],m.titanium);
    const backShape=new THREE.Shape();backShape.absarc(0,0,16.98,0,Math.PI*2,false);
    const slotPath=new THREE.Path(),radius=15.45,slotHalfWidth=0.53,a0=-0.26,a1=5.62;
    slotPath.absarc(0,0,radius+slotHalfWidth,a0,a1,false);
    slotPath.absarc(radius*Math.cos(a1),radius*Math.sin(a1),slotHalfWidth,a1,a1+Math.PI,false);
    slotPath.absarc(0,0,radius-slotHalfWidth,a1,a0,true);
    slotPath.absarc(radius*Math.cos(a0),radius*Math.sin(a0),slotHalfWidth,a0+Math.PI,a0+Math.PI*2,false);
    slotPath.closePath();backShape.holes.push(slotPath);
    const grooveTitanium=m.titanium.clone();grooveTitanium.color.multiplyScalar(.63);
    const recess=add(new THREE.ShapeGeometry(new THREE.Shape(slotPath.getPoints(128))),grooveTitanium,0,0,-4.14);recess.rotation.y=Math.PI;
    const label=document.createElement('canvas');label.width=label.height=1024;const ctx=label.getContext('2d');
    technicalText(ctx,'KIRILL CHERNETSKIY',512,512,31,{arcRadius:405,startAngle:.55,tracking:.22});
    ctx.save();ctx.translate(650,300);ctx.rotate(.62);scriptText(ctx,0,0,36);ctx.restore();
    ctx.save();ctx.translate(365,745);ctx.rotate(.58);
    technicalText(ctx,'TITANIUM',0,0,27,{tracking:.23});
    technicalText(ctx,'3 ATM',0,39,25,{tracking:.23});ctx.restore();
    // Bottom inscription reads left-to-right while following the lower-left rim.
    const made='MADE IN RUSSIA',bottomRadius=423,step=.063;
    for(let i=0;i<made.length;i++){
        const a=-.42+(i-(made.length-1)/2)*step;
        ctx.save();ctx.translate(512+Math.sin(a)*bottomRadius,512+Math.cos(a)*bottomRadius);ctx.rotate(-a);
        technicalText(ctx,made[i],0,0,28);ctx.restore();
    }
    // Place the serial across the solid bridge between the two groove caps,
    // using the groove's own gap bisector instead of an unrelated text offset.
    const serialAngle=-(a0+a1-Math.PI*2)/2,serialRadius=14.1;
    ctx.save();ctx.translate(512+Math.cos(serialAngle)*serialRadius*1024/31,512+Math.sin(serialAngle)*serialRadius*1024/31);ctx.rotate(serialAngle);
    technicalText(ctx,'000/999',0,0,29,{tracking:.19});ctx.restore();
    // Machine every inscription into a 0.10 mm top layer. The base is the
    // metallic floor; letter counters remain solid islands at the surface.
    const letteringCuts=engravingContours(label,31);
    const base=add(extrude(backShape,.395,0),m.titanium,0,0,-4.16);base.rotation.y=Math.PI;
    for(const shape of letteringCuts)backShape.holes.push(new THREE.Path(shape.getPoints()));
    const cover=add(extrude(backShape,.10,0),m.titanium,0,0,-4.555);cover.rotation.y=Math.PI;
    const letterFloor=m.titanium.clone();letterFloor.color.multiplyScalar(.6);
    for(const shape of letteringCuts){
        const floor=add(new THREE.ShapeGeometry(shape),letterFloor,0,0,-4.565);floor.rotation.y=Math.PI;
        for(const hole of shape.holes){
            const island=add(extrude(new THREE.Shape(hole.getPoints()),.10,0),m.titanium,0,0,-4.555);island.rotation.y=Math.PI;
        }
    }
    const screwMat=new THREE.MeshStandardMaterial({color:0xb8a16b,metalness:0.85,roughness:0.4});
    const screw=cylinder(0.72,0.12,screwMat,-4.67,48);screw.position.set(11,8,-4.67);
    add(new THREE.TorusGeometry(.68,.09,12,48),screwMat,11,8,-4.75);
    const slot=add(new THREE.BoxGeometry(0.065,0.83,0.018),m.dark,11,8,-4.738);slot.rotation.z=-0.12;

    // The static drawing exporter uses the original, unbatched components.
    // This branch is never used by the interactive model.
    if (illustration) return {watch,tiles,secondsHand};
    const strap=buildClosedStrap(m);
    // Swap the complete assembly between 12 and 6 o'clock. Rotation about
    // the dial normal preserves the lining, buckle fit and pin/hole alignment.
    strap.rotation.z=Math.PI;
    // Bake the strap meshes with the other static parts below.
    strap.updateMatrixWorld(true);
    for(const mesh of [...strap.children].flatMap(child=>child.isMesh?[child]:[...child.children])) {
        const matrix=mesh.matrixWorld.clone();strap.remove(mesh);watch.add(mesh);mesh.matrix.copy(matrix);matrix.decompose(mesh.position,mesh.quaternion,mesh.scale);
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
    // Orbit around the centre of the closed wrist loop rather than around the dial plane.
    const model=new THREE.Group();model.name='geometry-watch';watch.position.z=29;model.add(watch);
    model.userData.facetCount=id;model.userData.closedStrap=true;
    return {watch:model,tiles,secondsHand};
}
