import * as THREE from './three.module.js';

const RY=33, RZ=35.5, CZ=-28;
export const STRAP_START=Math.asin(22/RY);
export function strapFrame(angle) {
    const normal=new THREE.Vector3(0,RZ*Math.sin(angle),RY*Math.cos(angle)).normalize();
    return {center:new THREE.Vector3(0,RY*Math.sin(angle),CZ+RZ*Math.cos(angle)),normal};
}

// Two complete leather lengths follow the wrist ellipse; they overlap at the buckle.
export function buildClosedStrap(materials) {
    const group=new THREE.Group();group.name='closed-strap';
    function band(start,end,tail=false) {
        const rings=128, corners=5, section=4*corners, positions=[],uv=[],indices=[];
        let arcLength=0,previousCenter=null;
        for(let i=0;i<=rings;i++) {
            const t=i/rings,angle=start+(end-start)*t,{center,normal}=strapFrame(angle);
            if(previousCenter)arcLength+=center.distanceTo(previousCenter);
            previousCenter=center.clone();
            const halfWidth=10+2*Math.min(1,Math.abs(angle-Math.PI)/(Math.PI-STRAP_START));
            const lift=tail?2*THREE.MathUtils.smoothstep(angle,Math.PI-0.18,Math.PI):0;
            for(let corner=0;corner<4;corner++) for(let j=0;j<corners;j++) {
                const phi=corner*Math.PI/2+j/(corners-1)*Math.PI/2;
                const sx=corner===0||corner===3?1:-1,sy=corner<2?1:-1;
                const x=sx*(halfWidth-0.4)+Math.cos(phi)*0.4;
                const v=sy*0.55+Math.sin(phi)*0.4+lift;
                positions.push(x,center.y+normal.y*v,center.z+normal.z*v);
                // Include thickness in U so the cut leather edges do not collapse to one texel column.
                uv.push((x+12+(v-lift)*0.7)/24,arcLength/24);
            }
        }
        for(let i=0;i<rings;i++)for(let j=0;j<section;j++) {
            const a=i*section+j,b=i*section+(j+1)%section,c=a+section,d=b+section;
            indices.push(a,c,b,b,c,d);
        }
        // Close both leather ends, including the tucked-in tail.
        for(const row of [0,rings])for(let j=1;j<section-1;j++) {
            const a=row*section,b=a+j,c=a+j+1;
            indices.push(...(row===0?[a,b,c]:[a,c,b]));
        }
        const geometry=new THREE.BufferGeometry();
        geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
        geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
        geometry.setIndex(indices);geometry.computeVertexNormals();
        const mesh=new THREE.Mesh(geometry,materials.leather);mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
        // Stitching lies on the outer skin, not on the spring bars.
        for(let angle=start+0.07;angle<end-0.06;angle+=0.047) {
            const {center,normal}=strapFrame(angle);
            const width=10+2*Math.min(1,Math.abs(angle-Math.PI)/(Math.PI-STRAP_START))-0.9;
            const lift=tail?2*THREE.MathUtils.smoothstep(angle,Math.PI-0.18,Math.PI):0;
            for(const sign of [-1,1]) {
                const stitch=new THREE.Mesh(new THREE.CapsuleGeometry(0.055,0.65,2,4),materials.stitch);
                stitch.position.copy(center).addScaledVector(normal,0.98+lift);stitch.position.x=sign*width;
                const tangent=new THREE.Vector3(0,RY*Math.cos(angle),-RZ*Math.sin(angle)).normalize();
                stitch.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),tangent);group.add(stitch);
            }
        }
    }
    band(STRAP_START,Math.PI+0.24,true);
    band(Math.PI,Math.PI*2-STRAP_START);
    // Closed tang buckle at the underside of the wrist. Its prong enters the overlapped strap.
    const buckle=new THREE.Group();buckle.position.set(0,0,CZ-RZ-2.2);group.add(buckle);
    for(const sign of [-1,1]) {
        const rail=new THREE.Mesh(new THREE.CapsuleGeometry(0.65,10,4,12),materials.titanium);
        rail.position.x=sign*10.8;buckle.add(rail);
        const crossbar=new THREE.Mesh(new THREE.CapsuleGeometry(0.65,21.6,4,12),materials.titanium);
        crossbar.rotation.z=Math.PI/2;crossbar.position.y=sign*5.5;buckle.add(crossbar);
    }
    const pin=new THREE.Mesh(new THREE.CapsuleGeometry(0.3,9.5,3,8),materials.titanium);
    pin.position.z=-0.65;buckle.add(pin);
    // Leather keeper over the tucked tail, immediately after the buckle.
    const keeperFrame=strapFrame(Math.PI+0.32);
    const keeper=new THREE.Mesh(new THREE.BoxGeometry(21,3.8,1.1),materials.leather);
    keeper.position.copy(keeperFrame.center).addScaledVector(keeperFrame.normal,2.1);
    keeper.rotation.x=-0.32;group.add(keeper);
    group.userData.closed=true;
    return group;
}
