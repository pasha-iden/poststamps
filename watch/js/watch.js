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
    let targetX = 0.26, targetY = -0.52, dragging = false, lastX = 0, lastY = 0;
    watch.rotation.set(targetX, targetY, -0.13);
    let visible = true, frame = 0, previousTime = 0;
    function draw(time = 0) {
        frame = 0;
        const t = time / 1000;
        const blend = motion.matches ? 1 : 1 - Math.exp(-12 * Math.min(0.1, Math.max(0, time-previousTime)/1000));
        previousTime = time;
        watch.rotation.x += (targetX - watch.rotation.x) * blend;
        watch.rotation.y += (targetY - watch.rotation.y) * blend;
        for (const tile of tiles) {
            const pulse = motion.matches ? 0 : Math.pow(Math.max(0, Math.sin(t * tile.speed + tile.phase)), 6);
            tile.mesh.rotation.x = tile.base + tile.axisX * pulse * 0.07;
            tile.mesh.rotation.y = tile.base * 0.4 + tile.axisY * pulse * 0.07;
        }
        secondsHand.rotation.z = -Math.PI * 0.92 - (motion.matches ? 0 : t * Math.PI / 30);
        renderer.render(scene, camera);
        canvas.dataset.ready = 'true';
        if (visible && !document.hidden && (!motion.matches || dragging || Math.abs(targetY-watch.rotation.y) > 0.001 || Math.abs(targetX-watch.rotation.x) > 0.001)) frame = requestAnimationFrame(draw);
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
        dragging = true; lastX = event.clientX; lastY = event.clientY;
        canvas.setPointerCapture(event.pointerId); canvas.classList.add('is-dragging'); wake();
    });
    canvas.addEventListener('pointermove', event => {
        if (!dragging) return;
        targetY += (event.clientX-lastX) * 0.009;
        targetX = THREE.MathUtils.clamp(targetX + (event.clientY-lastY) * 0.007, -1.2, 1.2);
        lastX = event.clientX; lastY = event.clientY; wake();
    });
    const release = () => { dragging = false; canvas.classList.remove('is-dragging'); };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('lostpointercapture', release);
    canvas.addEventListener('keydown', event => {
        if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(event.key)) return;
        event.preventDefault();
        if (event.key === 'Home') { targetX = 0.26; targetY = -0.52; }
        else if (event.key === 'ArrowLeft') targetY -= 0.15;
        else if (event.key === 'ArrowRight') targetY += 0.15;
        else targetX = THREE.MathUtils.clamp(targetX + (event.key === 'ArrowUp' ? -0.1 : 0.1), -1.2, 1.2);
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
