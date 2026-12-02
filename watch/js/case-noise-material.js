import * as THREE from './three.module.js';
import { MetalMaterial } from './metal-material.js';

// Color noise only, attached to the metal. No bump or normal perturbation.
export class CaseNoiseMaterial extends MetalMaterial {
    customProgramCacheKey(){return 'case-color-noise-linear-lighting-v3';}
    onBeforeCompile(shader){
        super.onBeforeCompile(shader);
        shader.vertexShader=shader.vertexShader.replace('#include <common>',
            '#include <common>\nvarying vec3 caseNoisePosition;');
        shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\ncaseNoisePosition=position;');
        shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
            varying vec3 caseNoisePosition;
            float caseHash(vec3 p){
                p=fract(p*0.1031);p+=dot(p,p.yzx+33.33);
                return fract((p.x+p.y)*p.z);
            }
            float caseNoise(vec3 p){
                vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
                return mix(mix(mix(caseHash(i),caseHash(i+vec3(1,0,0)),f.x),
                    mix(caseHash(i+vec3(0,1,0)),caseHash(i+vec3(1,1,0)),f.x),f.y),
                    mix(mix(caseHash(i+vec3(0,0,1)),caseHash(i+vec3(1,0,1)),f.x),
                    mix(caseHash(i+vec3(0,1,1)),caseHash(i+vec3(1,1,1)),f.x),f.y),f.z);
            }
        `);
        shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
            #include <color_fragment>
            vec3 grainPoint=caseNoisePosition*8.0;
            float footprint=max(length(dFdx(grainPoint)),length(dFdy(grainPoint)));
            float grainVisibility=1.0-smoothstep(0.7,2.0,footprint);
            diffuseColor.rgb*=1.0+(caseNoise(grainPoint)-0.5)*0.32*grainVisibility;
        `);
    }
}
