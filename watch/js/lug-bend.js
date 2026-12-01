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
                for(const v of vertices) {
                    const raw=(v.p.y-13)/10.8,t=THREE.MathUtils.clamp(raw,0,1);
                    const slope=raw>0&&raw<1?6.4*t/10.8:0;
                    positions.push(11.9+(v.p.x-11.9)*0.84,13+(v.p.y-13)*0.85,(v.p.z-3.2*t*t)*0.8);
                    // Inverse-transpose of the bend and scale, not flat triangle normals.
                    const n=new THREE.Vector3(v.n.x/0.84,(v.n.y+slope*v.n.z)/0.85,v.n.z/0.8).normalize();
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
