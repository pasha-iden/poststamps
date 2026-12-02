import * as THREE from './three.module.js';

export class MetalMaterial extends THREE.MeshStandardMaterial {
    customProgramCacheKey(){return 'metal-highlight-shoulder-v1';}
    onBeforeCompile(shader){
        // Compress only bright metal lighting, before display tone mapping.
        // Leave leather, glass, low values and the grain/roughness untouched.
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
            float metalPeak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
            if(metalPeak>0.38){
                float compressedPeak=0.38+0.32*(1.0-exp(-(metalPeak-0.38)/0.32));
                outgoingLight*=compressedPeak/metalPeak;
            }
            #include <opaque_fragment>
        `);
    }
}
