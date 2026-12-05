import * as THREE from './three.module.js';

// Linear-light selective focus. Multisampling smooths silhouettes before blur;
// tone mapping and output conversion happen exactly once, in the final pass.
export function createHeroFocus(renderer) {
    const target = new THREE.WebGLRenderTarget(1, 1, {
        type: THREE.HalfFloatType, samples: 4, depthBuffer: true
    });
    const uniforms = {
        source: { value: target.texture },
        size: { value: new THREE.Vector2(1, 1) },
        strength: { value: 1 },
        pool: { value: 0 },
        illumination: { value: 0 },
        pixelRatio: { value: 1 }
    };
    const material = new THREE.ShaderMaterial({
        uniforms, depthTest: false, depthWrite: false,
        transparent: false,
        vertexShader: `varying vec2 vUv;
            void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}`,
        fragmentShader: `
            uniform sampler2D source;
            uniform vec2 size;
            uniform float strength, pixelRatio, pool, illumination;
            varying vec2 vUv;
            void main(){
                vec2 p=(vUv-0.5)*vec2(size.x/size.y,1.0);
                // Sharp band rises from bottom-left to top-right.
                float distanceToBand=abs(dot(p,normalize(vec2(-0.781286,1.0))));
                float radius=5.0*pixelRatio*strength*smoothstep(0.10,0.48,distanceToBand);
                vec4 center=texture2D(source,vUv);
                vec4 sum=vec4(center.rgb*center.a,center.a);
                float weight=1.0;
                if(radius>0.01){
                  for(int i=0;i<24;i++){
                    float f=float(i)+0.5;
                    float r=sqrt(f/24.0);
                    float angle=f*2.39996323;
                    vec2 offset=vec2(cos(angle),sin(angle))*r*radius/size;
                    vec4 s=texture2D(source,clamp(vUv+offset,0.5/size,1.0-0.5/size));
                    float w=exp(-2.0*r*r);
                    sum+=vec4(s.rgb*s.a,s.a)*w;
                    weight+=w;
                  }
                }
                float alpha=sum.a/weight;
                vec3 color=sum.rgb/max(sum.a,0.00001);
                // A background light pool, not an emissive halo on the metal.
                // Fit the field to BOTH canvas dimensions: no rectangular cut
                // at the sides of a narrow viewer. No hard radial cutoff.
                float poolRadius=length((vUv-0.5)*size)/(0.5*min(size.x,size.y));
                float poolFalloff=exp(-3.0*poolRadius*poolRadius)
                    *(1.0-smoothstep(0.65,1.0,poolRadius));
                float poolAlpha=pool;
                vec2 shadowUv=vUv-vec2(38.0,-55.0)*pixelRatio/size;
                float shadow=0.0;
                if(all(greaterThan(shadowUv,vec2(0.0))) && all(lessThan(shadowUv,vec2(1.0))))
                    shadow=texture2D(source,shadowUv).a;
                vec3 poolColor=vec3(0.032*illumination*poolFalloff)*(1.0-0.30*shadow);
                float combinedAlpha=alpha+poolAlpha*(1.0-alpha);
                vec3 combinedColor=color*alpha+poolColor*poolAlpha*(1.0-alpha);
                gl_FragColor=vec4(combinedColor/max(combinedAlpha,0.00001),combinedAlpha);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
                // Match the CSS #080808 backdrop at the edge of the opaque
                // viewer light pool. Add the floor in output (sRGB) space.
                gl_FragColor.rgb+=vec3(8.0/255.0)*pool*(1.0-alpha)*(1.0-0.30*shadow);
                // Canvas uses premultiplied alpha, including defocused edges.
                gl_FragColor.rgb*=gl_FragColor.a;
                // Same principle as the archived banner: one-pixel dither in
                // output space prevents visible 8-bit gradient bands.
                float noise=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
                float dither=(noise-0.5)/255.0*pool*illumination*(1.0-alpha)
                    *smoothstep(0.0,0.025,poolFalloff);
                gl_FragColor.rgb=max(vec3(0.0),gl_FragColor.rgb+vec3(dither));
            }`
    });
    const scene = new THREE.Scene();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    scene.add(quad);
    const camera = new THREE.Camera();
    const size = new THREE.Vector2();
    return {
        render(world, view, strength, pool = 0, illumination = 1) {
            renderer.getDrawingBufferSize(size);
            if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y);
            uniforms.size.value.copy(size);
            uniforms.strength.value = strength;
            uniforms.pool.value = pool;
            uniforms.illumination.value = illumination;
            uniforms.pixelRatio.value = renderer.getPixelRatio();
            renderer.setRenderTarget(target);
            renderer.render(world, view);
            renderer.setRenderTarget(null);
            renderer.render(scene, camera);
        }
    };
}
