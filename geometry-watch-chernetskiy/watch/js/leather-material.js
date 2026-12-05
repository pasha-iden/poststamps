import * as THREE from './three.module.js';

const loader=new THREE.TextureLoader();
const maps=await Promise.all(['normal','surface'].map(async name=>{
    const texture=await loader.loadAsync(new URL(`../assets/leather/${name}.webp`,import.meta.url).href);
    texture.colorSpace=THREE.NoColorSpace;
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.repeat.set(.42,.42);
    texture.offset.set(.12,.08);
    texture.anisotropy=8;
    return texture;
})).catch(error=>{console.warn('Leather maps unavailable; using plain leather fallback.',error);return null;});

export function createLeatherMaterial(){
    const material=new THREE.MeshPhysicalMaterial({
        color:0x151414,metalness:0,roughness:.65,
        normalMap:maps?.[0]??null,normalScale:new THREE.Vector2(1.7,1.7),
        roughnessMap:maps?.[1]??null,
        ior:1.46,specularIntensity:.8,
        clearcoat:.06,clearcoatRoughness:.5,
        clearcoatNormalMap:maps?.[0]??null,clearcoatNormalScale:new THREE.Vector2(.7,.7),
        sheen:.06,sheenColor:new THREE.Color(0x665f58),sheenRoughness:.85,
    });
    // Keep Three's physical lighting/shadows. Only remap measured surface data:
    // R = height/cavity, G = roughness. No painted highlights in the base color.
    material.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
            #include <roughnessmap_fragment>
            #ifdef USE_ROUGHNESSMAP
                vec2 leatherSurface=texture2D(roughnessMap,vRoughnessMapUv).rg;
                roughnessFactor=mix(0.36,0.72,leatherSurface.g);
                diffuseColor.rgb*=mix(0.68,1.06,smoothstep(0.15,0.85,leatherSurface.r));
            #endif
        `);
    };
    material.customProgramCacheKey=()=> 'calf-leather-pbr-v1';
    material.userData.textureSource='ambientCG Leather030 (CC0)';
    material.userData.mapsLoaded=!!maps;
    return material;
}
