import * as THREE from './three.module.js';
import { buildWatch } from './model.js';
import { createMaterials, createStudio } from './materials.js';

const canvas = document.querySelector('#watch-model');
const hero = document.querySelector('.hero');
const status = document.querySelector('#watch-status');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
try {
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene();
    const studio = createStudio(renderer);
    scene.environment = studio.texture;
    scene.environmentIntensity = 1.05;
    const { watch, tiles, secondsHand } = buildWatch(createMaterials());
    scene.add(watch);
    const camera = new THREE.PerspectiveCamera(30, 1, 1, 600);
    const light = new THREE.DirectionalLight(0xfffaf2, 3);
    light.position.set(-35, 65, 85);
    light.castShadow = true;
    light.shadow.mapSize.set(2048, 2048);
    Object.assign(light.shadow.camera, { left: -45, right: 45, top: 65, bottom: -65, near: 1, far: 220 });
    light.shadow.bias = -0.001;
    light.shadow.normalBias = 0.12;
    scene.add(light);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x242424, 0.4));
    let dragging = false, activePointer = null;
    watch.rotation.set(0.26, -0.52, -0.13);
    const homeRotation=watch.quaternion.clone(),targetRotation=homeRotation.clone();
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
        watch.quaternion.slerp(targetRotation,blend);
        for (const tile of tiles) {
            const pulse = motion.matches ? 0 : Math.pow(Math.max(0, Math.sin(t * tile.speed + tile.phase)), 6);
            tile.mesh.rotation.x = tile.base + tile.axisX * pulse * 0.182;
            tile.mesh.rotation.y = tile.baseY + tile.axisY * pulse * 0.182;
        }
        // Eight discrete beats per second, 0.75 degrees each; no interpolation.
        secondsHand.rotation.z = -Math.PI * 0.92 - (motion.matches ? 0 : Math.floor(t * 8) * Math.PI / 240);
        renderer.render(scene, camera);
        canvas.dataset.ready = 'true';
        if (visible && !document.hidden && (!motion.matches || dragging || watch.quaternion.angleTo(targetRotation)>0.001)) frame = requestAnimationFrame(draw);
    }
    function wake() { if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw); }
    function resize() {
        const { width, height } = canvas.getBoundingClientRect();
        if (!width || !height) return;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.position.z = 36 + Math.max(47 / Math.tan(Math.PI / 12), 36 / (Math.tan(Math.PI / 12) * camera.aspect));
        camera.updateProjectionMatrix();
        wake();
    }
    canvas.addEventListener('pointerdown', event => {
        if(activePointer!==null)return;
        dragging = true;activePointer=event.pointerId;lastBall.copy(ballPoint(event.clientX,event.clientY));
        canvas.setPointerCapture(event.pointerId); canvas.classList.add('is-dragging'); wake();
    });
    canvas.addEventListener('pointermove', event => {
        if (!dragging||event.pointerId!==activePointer) return;
        const next=ballPoint(event.clientX,event.clientY);
        turn.setFromUnitVectors(lastBall,next);
        targetRotation.premultiply(turn).normalize();lastBall.copy(next);wake();
    });
    const release = event => { if(event.pointerId!==activePointer)return;dragging = false;activePointer=null;canvas.classList.remove('is-dragging'); };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('lostpointercapture', release);
    canvas.addEventListener('keydown', event => {
        if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','q','e','Q','E'].includes(event.key)) return;
        event.preventDefault();
        if (event.key === 'Home') targetRotation.copy(homeRotation);
        else {
            const key=event.key.toLowerCase();
            const axis=new THREE.Vector3(key==='arrowup'||key==='arrowdown'?1:0,key==='arrowleft'||key==='arrowright'?1:0,key==='q'||key==='e'?1:0);
            const angle=['arrowleft','arrowup','q'].includes(key)?-0.15:0.15;
            targetRotation.premultiply(turn.setFromAxisAngle(axis,angle)).normalize();
        }
        wake();
    });
    new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); }).observe(canvas);
    document.addEventListener('visibilitychange', wake);
    motion.addEventListener('change', wake);
    canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); cancelAnimationFrame(frame); status.textContent = '3D-просмотр приостановлен. Обновите страницу.'; });
    hero.classList.add('has-watch');
    status.textContent = 'Поверните часы';
    resize();
} catch (error) {
    console.error('Watch renderer:', error);
    canvas.hidden = true;
    status.textContent = '3D-просмотр недоступен в этом браузере';
}
