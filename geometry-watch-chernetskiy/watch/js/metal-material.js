import * as THREE from './three.module.js';

export class MetalMaterial extends THREE.MeshStandardMaterial {
    constructor(parameters={}){
        super({envMapIntensity:0.45,...parameters});
    }
    customProgramCacheKey(){return 'metal-linear-lighting-v2';}
    onBeforeCompile(shader){
        // Reduce metal lighting before display tone mapping, without a plateau.
        // Linear attenuation preserves differences created by grain and normals.
        // Leather, glass and the shared studio illumination remain unchanged.
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
            outgoingLight*=0.55;
            #include <opaque_fragment>
        `);
    }
}
