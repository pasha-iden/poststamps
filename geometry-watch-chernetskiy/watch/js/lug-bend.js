import * as THREE from './three.module.js';

// Subdivide BEFORE bending: bending large planar triangles leaves visible chords
// and false creases on the otherwise smooth face. Keep the original outline/UVs.
export function bendLug(source) {
    const positions=[],normals=[],uv=[];
    function clip(poly,y,above) {
        const out=[];
        for(let i=0;i<poly.length;i++) {
            const a=poly[i],b=poly[(i+1)%poly.length];
            const ia=above?a.p.y>=y:a.p.y<=y,ib=above?b.p.y>=y:b.p.y<=y;
            if(ia)out.push(a);
            if(ia!==ib){const t=(y-a.p.y)/(b.p.y-a.p.y);out.push({p:a.p.clone().lerp(b.p,t),n:a.n.clone().lerp(b.n,t),uv:a.uv.clone().lerp(b.uv,t)});}
        }
        return out;
    }
    for(let i=0;i<source.attributes.position.count;i+=3) {
        const triangle=[0,1,2].map(j=>({p:new THREE.Vector3().fromBufferAttribute(source.attributes.position,i+j),n:new THREE.Vector3().fromBufferAttribute(source.attributes.normal,i+j),uv:new THREE.Vector2().fromBufferAttribute(source.attributes.uv,i+j)}));
        const lo=Math.floor(Math.min(...triangle.map(v=>v.p.y))*2),hi=Math.floor(Math.max(...triangle.map(v=>v.p.y))*2);
        for(let row=lo;row<=hi;row++) {
            const poly=clip(clip(triangle,row/2,true),(row+1)/2,false);
            for(let j=1;j<poly.length-1;j++) {
                const vertices=[poly[0],poly[j],poly[j+1]];
                const area=new THREE.Vector3().subVectors(vertices[1].p,vertices[0].p).cross(new THREE.Vector3().subVectors(vertices[2].p,vertices[0].p));
                if(area.lengthSq()<1e-14)continue;
                for(const vertex of vertices) {
                    // Fan triangles share vertices. Never deform the shared source:
                    // repeated deformation folded adjacent triangles over each other.
                    const v={p:vertex.p.clone(),n:vertex.n.clone(),uv:vertex.uv};
                    // Round only the inner / case-back corner of the free end.
                    // The outer (dial-side) corner keeps its original small bevel.
                    // Fade out before the root so the approved joint stays untouched.
                    const u=THREE.MathUtils.clamp((v.p.y-19)/4.43,0,1);
                    const weight=u*u*(3-2*u);
                    const dw=u>0&&u<1?6*u*(1-u)/4.43:0;
                    const dz=Math.min(0,v.p.z-2.8);
                    const arc=Math.sqrt(3.2*3.2-dz*dz);
                    const recess=3.2-arc;
                    const scaleY=1-dw*recess;
                    const ny=v.n.y/scaleY;
                    v.n.set(v.n.x,ny,v.n.z+weight*dz/arc*ny);
                    v.p.y-=weight*recess;
                    // Constant-curvature circular bend, preserving centreline length
                    // and rotating the thickness with it instead of shearing the lug.
                    const length=(23.43-13)*0.85;
                    const radius=length/THREE.MathUtils.degToRad(66);
                    const distance=(v.p.y-13)*0.85;
                    const angle=Math.max(0,distance)/radius;
                    const sin=Math.sin(angle),cos=Math.cos(angle);
                    const offset=(v.p.z-2)*0.8;
                    const y=distance>0?13+(radius+offset)*sin:13+distance;
                    const z=distance>0?1.6+radius*(cos-1)+offset*cos:v.p.z*0.8;
                    positions.push(11.9+(v.p.x-11.9)*0.84,y,z);
                    // Inverse-transpose of the circular bend, including radial stretch.
                    const tangent=v.n.y/(0.85*(distance>0?1+offset/radius:1));
                    const radial=v.n.z/0.8;
                    const n=new THREE.Vector3(v.n.x/0.84,tangent*cos+radial*sin,-tangent*sin+radial*cos).normalize();
                    normals.push(n.x,n.y,n.z);uv.push(v.uv.x,v.uv.y);
                }
            }
        }
    }
    const result=new THREE.BufferGeometry();
    result.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    result.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    result.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    source.dispose();return result;
}
