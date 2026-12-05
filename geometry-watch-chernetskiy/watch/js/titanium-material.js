import * as THREE from './three.module.js';

// Object-space grain stays attached to rotating parts and does not depend on UVs.
// The prototype hooks also survive material.clone() on engraved recesses.
class TitaniumMaterial extends THREE.MeshStandardMaterial {
    customProgramCacheKey() { return 'titanium-grain-v1'; }
    onBeforeCompile(shader) {
        const dial=this.userData.grainFinish==='dial';
        shader.uniforms.metalGrain=new THREE.Uniform(new THREE.Vector4(
            dial?14:24, dial?0.0045:0.002, dial?0.17:0.08, dial?0.035:0.012
        ));
        shader.vertexShader=shader.vertexShader.replace('#include <common>',
            '#include <common>\nvarying vec3 metalPosition;');
        shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\nmetalPosition = position;');
        shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
            varying vec3 metalPosition;
            uniform vec4 metalGrain;
            float metalHash(vec3 p) {
                p=fract(p*0.1031);
                p+=dot(p,p.yzx+33.33);
                return fract((p.x+p.y)*p.z);
            }
            float metalNoise(vec3 p) {
                vec3 i=floor(p),f=fract(p);
                f=f*f*(3.0-2.0*f);
                return mix(mix(mix(metalHash(i),metalHash(i+vec3(1,0,0)),f.x),
                               mix(metalHash(i+vec3(0,1,0)),metalHash(i+vec3(1,1,0)),f.x),f.y),
                           mix(mix(metalHash(i+vec3(0,0,1)),metalHash(i+vec3(1,0,1)),f.x),
                               mix(metalHash(i+vec3(0,1,1)),metalHash(i+vec3(1,1,1)),f.x),f.y),f.z);
            }
            float filteredMetalNoise(vec3 p) {
                float footprint=max(length(dFdx(p)),length(dFdy(p)));
                return (metalNoise(p)-0.5)*(1.0-smoothstep(0.35,1.4,footprint));
            }
        `);
        shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
            #include <roughnessmap_fragment>
            vec3 grainPoint=mat3(0.36,-0.48,0.8,0.8,0.60,0.0,-0.48,0.64,0.60)*metalPosition*metalGrain.x;
            float metalRelief=filteredMetalNoise(grainPoint)
                +0.35*filteredMetalNoise(grainPoint*2.7+17.3);
            roughnessFactor=clamp(roughnessFactor+metalRelief*metalGrain.z,0.2,0.95);
            diffuseColor.rgb*=1.0+metalRelief*metalGrain.w;
        `);
        shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
            #include <normal_fragment_maps>
            vec3 metalDx=dFdx(-vViewPosition),metalDy=dFdy(-vViewPosition);
            vec3 metalR1=cross(metalDy,normal),metalR2=cross(normal,metalDx);
            float metalDet=dot(metalDx,metalR1);
            vec3 metalGradient=sign(metalDet)*metalGrain.y*
                (dFdx(metalRelief)*metalR1+dFdy(metalRelief)*metalR2);
            normal=normalize(abs(metalDet)*normal-metalGradient);
        `);
    }
}

export function titaniumMaterial(parameters,finish) {
    const material=new TitaniumMaterial(parameters);
    material.userData.grainFinish=finish;
    return material;
}
