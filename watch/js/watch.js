import * as THREE from './three.module.js';
import { buildWatch } from './model.js';
import { createMaterials, createStudio } from './materials.js';
import { createHeroFocus } from './hero-focus.js';
import { createPresentation } from './presentation.js';

const canvas = document.querySelector('#watch-model');
const container = canvas.closest('[data-watch-view]') || canvas.parentElement;
const hero = document.querySelector('[data-watch-hero]');
const status = document.querySelector('#watch-status');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
try {
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const heroProcessing = hero ? createHeroFocus(renderer) : null;
    const scene = new THREE.Scene();
    const studio = createStudio(renderer);
    scene.environment = studio.texture;
    scene.environmentIntensity = 1.05;
    const { watch, tiles, secondsHand } = buildWatch(createMaterials());
    scene.add(watch);
    const heroDepthFade = { value: hero ? 1 : 0 };
    if (hero) {
        // Camera-space depth: keep the face/lugs clear; fade only the rear.
        scene.fog = new THREE.Fog(0x000000, 206, 232);
        const materials = new Set();
        watch.traverse(object => {
            if (object.material) for (const material of [].concat(object.material)) materials.add(material);
        });
        for (const material of materials) {
            const previousCompile = material.onBeforeCompile;
            const previousKey = material.customProgramCacheKey();
            material.onBeforeCompile = function (shader, renderer) {
                previousCompile.call(this, shader, renderer);
                shader.uniforms.heroDepthFade = heroDepthFade;
                shader.fragmentShader = 'uniform float heroDepthFade;\n' + shader.fragmentShader.replace(
                    '#include <fog_fragment>',
                    THREE.ShaderChunk.fog_fragment.replace('fogColor, fogFactor', 'fogColor, fogFactor * heroDepthFade')
                );
            };
            material.customProgramCacheKey = () => previousKey + ':hero-depth-fade-v1';
        }
    }
    const camera = new THREE.PerspectiveCamera(30, 1, 1, 600);
    const light = new THREE.DirectionalLight(0xfffaf2, 3);
    light.position.set(-35, 65, 85);
    light.castShadow = true;
    light.shadow.mapSize.set(2048, 2048);
    Object.assign(light.shadow.camera, { left: -45, right: 45, top: 65, bottom: -65, near: 1, far: 220 });
    light.shadow.bias = -0.001;
    light.shadow.normalBias = 0.12;
    scene.add(light);
    const fillLight = new THREE.HemisphereLight(0xffffff, 0x242424, 0.4);
    scene.add(fillLight);
    let dragging = false, activePointer = null;
    watch.rotation.set(0.26, -0.52, -0.13);
    const homeRotation=watch.quaternion.clone(),targetRotation=homeRotation.clone();
    const heroRotation=new THREE.Quaternion(-0.1267443071103802,-0.26376054168933033,-0.14565324344892866,0.945066870615867);
    const heroFocus=new THREE.Vector3(0,0,29).applyQuaternion(heroRotation);
    const cameraFocus=new THREE.Vector3();
    let interactive=!hero,progress=hero?0:1,layoutDirty=true;
    let bufferWidth=0,bufferHeight=0,fitDistance=210;
    let presentation = null;
    // Export the settled target, not the slightly lagging animated rotation.
    window.logWatchPose = function () {
        const rotation = interactive ? targetRotation : watch.quaternion;
        const euler = new THREE.Euler().setFromQuaternion(rotation, 'XYZ');
        const rect = canvas.getBoundingClientRect();
        const pose = {
            rotationSource: interactive ? 'interactive-target' : 'displayed',
            quaternion: rotation.toArray(),
            rotationRadians: { x: euler.x, y: euler.y, z: euler.z, order: euler.order },
            position: watch.position.toArray(),
            scale: watch.scale.toArray(),
            camera: { position: camera.position.toArray(), quaternion: camera.quaternion.toArray(), fov: camera.fov, aspect: camera.aspect, zoom: camera.zoom },
            viewport: { width: innerWidth, height: innerHeight },
            canvas: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
            transitionProgress: progress
        };
        console.log('[watch-pose]\n' + JSON.stringify(pose, null, 2));
        return pose;
    };
    let poseLogTimer;
    function schedulePoseLog() {
        clearTimeout(poseLogTimer);
        poseLogTimer = setTimeout(() => { if (interactive) window.logWatchPose(); }, 250);
    }
    if(hero){
        document.body.append(canvas);
        canvas.classList.add('watch-travelling');
        canvas.tabIndex=-1;
    }
    function updateLayout(){
        if(!hero)return;
        const from=hero.getBoundingClientRect(),to=container.getBoundingClientRect();
        const targetHeight=to.height-90;
        progress=presentation ? presentation.view : 0;
        const nextInteractive=progress===1 && !presentation?.busy;
        if(interactive&&!nextInteractive){
            dragging=false;
            if(activePointer!==null&&canvas.hasPointerCapture(activePointer))canvas.releasePointerCapture(activePointer);
            activePointer=null;canvas.classList.remove('is-dragging');
        }
        interactive=nextInteractive;canvas.dataset.interactive=String(interactive);
        canvas.dataset.progress=progress.toFixed(4);canvas.tabIndex=interactive?0:-1;
        const width=THREE.MathUtils.lerp(from.width,to.width,progress);
        const height=THREE.MathUtils.lerp(from.height,targetHeight,progress);
        canvas.style.left=THREE.MathUtils.lerp(from.left,to.left,progress)+'px';
        canvas.style.top=THREE.MathUtils.lerp(from.top,to.top+35,progress)+'px';
        canvas.style.width=width+'px';canvas.style.height=height+'px';
        canvas.style.opacity='1';
        visible=to.bottom>0&&from.top<innerHeight;
        canvas.style.visibility=visible?'visible':'hidden';
        const w=Math.max(1,Math.round(width)),h=Math.max(1,Math.round(height));
        if(w!==bufferWidth||h!==bufferHeight){
            renderer.setSize(w,h,false);bufferWidth=w;bufferHeight=h;
            camera.aspect=w/h;camera.updateProjectionMatrix();
        }
        const finalAspect=to.width/targetHeight;
        fitDistance=36+Math.max(47/Math.tan(Math.PI/12),36/(Math.tan(Math.PI/12)*finalAspect));
        layoutDirty=false;
    }
    const lastBall=new THREE.Vector3(),turn=new THREE.Quaternion();
    function ballPoint(x,y) {
        const rect=canvas.getBoundingClientRect(),radius=Math.min(rect.width,rect.height)*0.45;
        const point=new THREE.Vector3((x-rect.left-rect.width/2)/radius,(rect.top+rect.height/2-y)/radius,0);
        const squared=point.x*point.x+point.y*point.y;
        point.z=squared<=0.5?Math.sqrt(1-squared):0.5/Math.sqrt(squared);
        return point.normalize();
    }
    let visible = true, frame = 0, previousTime = 0;
    function draw(time = 0) {
        frame = 0;
        const t = time / 1000;
        const blend = motion.matches ? 1 : 1 - Math.exp(-12 * Math.min(0.1, Math.max(0, time-previousTime)/1000));
        previousTime = time;
        if(hero){
            if(layoutDirty)updateLayout();
            if(interactive)watch.quaternion.slerp(targetRotation,blend);
            else watch.quaternion.slerpQuaternions(heroRotation,targetRotation,progress);
            cameraFocus.copy(heroFocus).multiplyScalar(1-progress);
            // Same viewpoint as the interactive scene: magnify/crop the lens,
            // never move the camera toward the metal or sideways.
            camera.position.set(0,0,fitDistance);
            scene.fog.near=fitDistance-5;
            scene.fog.far=fitDistance+21;
            heroDepthFade.value=1-progress;
            camera.quaternion.identity();
            camera.zoom=THREE.MathUtils.lerp((fitDistance-heroFocus.z)/57,1,progress);
            camera.updateProjectionMatrix();
            const focusDistance=fitDistance-cameraFocus.z;
            camera.projectionMatrix.elements[8]=camera.projectionMatrix.elements[0]*cameraFocus.x/focusDistance;
            camera.projectionMatrix.elements[9]=camera.projectionMatrix.elements[5]*cameraFocus.y/focusDistance;
            camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
        }else watch.quaternion.slerp(targetRotation,blend);
        for (const tile of tiles) {
            const pulse = motion.matches ? 0 : Math.pow(Math.max(0, Math.sin(t * tile.speed + tile.phase)), 6);
            tile.mesh.rotation.x = tile.base + tile.axisX * pulse * 0.182;
            tile.mesh.rotation.y = tile.baseY + tile.axisY * pulse * 0.182;
        }
        // Eight discrete beats per second, 0.75 degrees each; no interpolation.
        secondsHand.rotation.z = -Math.PI * 0.92 - (motion.matches ? 0 : Math.floor(t * 8) * Math.PI / 240);
        const illumination = presentation?.light ?? 1;
        light.intensity = 3 * illumination;
        fillLight.intensity = 0.4 * illumination;
        scene.environmentIntensity = 1.05 * illumination;
        canvas.dataset.illumination = illumination.toFixed(4);
        if(heroProcessing)heroProcessing.render(scene,camera,1-progress,progress,illumination);
        else renderer.render(scene, camera);
        canvas.dataset.ready = 'true';
        presentation?.onRendered?.(progress);
        presentation?.reveal();
        if(hero)document.body.classList.add('watch-transition-ready');
        if (visible && !document.hidden && (!motion.matches || dragging || (interactive&&watch.quaternion.angleTo(targetRotation)>0.001))) frame = requestAnimationFrame(draw);
    }
    function wake() { if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw); }
    function resize() {
        if(hero){layoutDirty=true;visible=true;wake();return;}
        const { width, height } = canvas.getBoundingClientRect();
        if (!width || !height) return;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.position.z = 36 + Math.max(47 / Math.tan(Math.PI / 12), 36 / (Math.tan(Math.PI / 12) * camera.aspect));
        camera.updateProjectionMatrix();
        wake();
    }
    canvas.addEventListener('pointerdown', event => {
        if(!interactive||activePointer!==null)return;
        dragging = true;activePointer=event.pointerId;lastBall.copy(ballPoint(event.clientX,event.clientY));
        canvas.setPointerCapture(event.pointerId); canvas.classList.add('is-dragging'); wake();
    });
    canvas.addEventListener('pointermove', event => {
        if (!dragging||event.pointerId!==activePointer) return;
        const next=ballPoint(event.clientX,event.clientY);
        turn.setFromUnitVectors(lastBall,next);
        targetRotation.premultiply(turn).normalize();lastBall.copy(next);wake();
    });
    const release = event => { if(event.pointerId!==activePointer)return;dragging = false;activePointer=null;canvas.classList.remove('is-dragging');schedulePoseLog(); };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('lostpointercapture', release);
    canvas.addEventListener('keydown', event => {
        if(!interactive)return;
        if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','q','e','Q','E'].includes(event.key)) return;
        event.preventDefault();
        if (event.key === 'Home') targetRotation.copy(homeRotation);
        else {
            const key=event.key.toLowerCase();
            const axis=new THREE.Vector3(key==='arrowup'||key==='arrowdown'?1:0,key==='arrowleft'||key==='arrowright'?1:0,key==='q'||key==='e'?1:0);
            const angle=['arrowleft','arrowup','q'].includes(key)?-0.15:0.15;
            targetRotation.premultiply(turn.setFromAxisAngle(axis,angle)).normalize();
        }
        schedulePoseLog();
        wake();
    });
    if(hero){
        presentation=createPresentation(hero,canvas,()=>{layoutDirty=true;visible=true;wake();});
        const observer=new ResizeObserver(resize);observer.observe(hero);observer.observe(container);observer.observe(document.body);
        window.addEventListener('scroll',()=>{layoutDirty=true;visible=true;wake();},{passive:true});
        window.addEventListener('resize',resize);
    }else{
        new ResizeObserver(resize).observe(canvas);
        new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); }).observe(canvas);
    }
    document.addEventListener('visibilitychange', wake);
    motion.addEventListener('change', resize);
    canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); cancelAnimationFrame(frame); status.textContent = '3D-просмотр приостановлен. Обновите страницу.'; });
    container.classList.add('has-watch');
    status.textContent = 'Поверните часы';
    resize();
} catch (error) {
    console.error('Watch renderer:', error);
    canvas.hidden = true;
    status.textContent = '3D-просмотр недоступен в этом браузере';
}
