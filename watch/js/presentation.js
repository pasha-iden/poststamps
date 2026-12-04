// Two discrete scenes. Scroll is consumed only at the presentation boundary;
// the rest of the document retains native scrolling.
export function createPresentation(hero, canvas, onChange) {
    const product = document.querySelector('#geometry');
    const header = document.querySelector('.navigation');
    const stage = document.createElement('div');
    stage.className = 'watch-presentation';
    hero.before(stage);
    stage.append(hero, product);
    const state = { view: 0, busy: true, light: 0 };
    let lastInput = -Infinity, releaseAfter = 0, accumulated = 0;
    let touchY = null, touchHandled = false;
    const top = () => stage.getBoundingClientRect().top + scrollY;
    const atTop = () => scrollY <= top() + 2;
    const heroLayers = [header, ...hero.querySelectorAll('.hero-copy,.hero-bottom')];
    const productLayers = [...product.querySelectorAll('.section-top,.model-copy,.view-label,#watch-status')];
    function paint(heroOpacity, productOpacity) {
        hero.style.setProperty('--copy-opacity', heroOpacity);
        product.style.setProperty('--copy-opacity', productOpacity);
        for (const element of heroLayers) element.style.opacity = heroOpacity;
        for (const element of productLayers) element.style.opacity = productOpacity;
        header.style.opacity = heroOpacity;
        header.inert = state.busy || state.view !== 0;
        hero.inert = state.busy || state.view !== 0;
        product.inert = state.busy || state.view !== 1;
        stage.dataset.view = String(state.view);
        stage.dataset.transitioning = String(state.busy);
        onChange();
    }
    async function fade(elements, from, to, duration) {
        const animations = elements.map(element => element.animate(
            [{opacity:from},{opacity:to}], {duration,easing:'ease-in-out',fill:'forwards'}
        ));
        await Promise.all(animations.map(animation => animation.finished));
        elements.forEach(element => { element.style.opacity = to; });
        animations.forEach(animation => animation.cancel());
    }
    function fadeLight(from, to) {
        return new Promise(resolve => {
            const start = performance.now();
            function tick(now) {
                const t = Math.min(1, (now-start)/1000);
                state.light = from+(to-from)*t*t*(3-2*t);
                onChange();
                if (t < 1) requestAnimationFrame(tick);
                else resolve();
            }
            requestAnimationFrame(tick);
        });
    }
    async function transition(next) {
        if (state.busy || state.view === next) return;
        const previous = state.view;
        state.busy = true;
        scrollTo({ top: top(), behavior: 'instant' });
        paint(previous === 0 ? 1 : 0, previous === 1 ? 1 : 0);
        await fadeLight(1, 0);
        // Prepare the new projection and its first GPU frame in darkness,
        // before starting either text animation (especially on first entry).
        await new Promise(resolve => {
            state.onRendered = view => {
                if (view !== next) return;
                state.onRendered = null;
                resolve();
            };
            state.view = next;
            onChange();
        });
        await fade(previous === 0 ? heroLayers : productLayers, 1, 0, 500);
        paint(0,0);
        await fade(next === 0 ? heroLayers : productLayers, 0, 1, 500);
        await fadeLight(0, 1);
        state.busy = false;
        releaseAfter = performance.now()+250;
        paint(next === 0 ? 1 : 0, next === 1 ? 1 : 0);
    }
    let revealed = false;
    state.reveal = async () => {
        if (revealed) return;
        revealed = true;
        // Called only after the actual model has rendered, not merely loaded.
        await fadeLight(0, 1);
        state.busy = false;
        paint(state.view === 0 ? 1 : 0, state.view === 1 ? 1 : 0);
    };
    function consume(delta) {
        const now = performance.now(), idle = now-lastInput;
        lastInput = now;
        if (state.busy || now < releaseAfter) return true;
        // A wheel/trackpad inertia tail is still the same gesture.
        if (releaseAfter && idle < 220) return true;
        releaseAfter = 0;
        if (!atTop()) return false;
        if ((state.view === 0 && delta > 0) || (state.view === 1 && delta < 0)) {
            accumulated = idle > 220 ? delta : accumulated+delta;
            if (Math.abs(accumulated) >= 12) { accumulated = 0; transition(1-state.view); }
            return true;
        }
        return false;
    }
    window.addEventListener('wheel', event => {
        if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
        if (consume(event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1))) event.preventDefault();
    }, { passive: false });
    window.addEventListener('touchstart', event => {
        touchHandled = false;
        touchY = event.touches.length === 1 && !(event.target === canvas && state.view === 1 && !state.busy)
            ? event.touches[0].clientY : null;
    }, { passive: true });
    window.addEventListener('touchmove', event => {
        if (state.busy || touchHandled) { event.preventDefault(); lastInput = performance.now(); return; }
        if (touchY === null || event.touches.length !== 1) return;
        const delta = touchY-event.touches[0].clientY;
        if (Math.abs(delta) > 12 && consume(delta)) { event.preventDefault(); touchHandled = true; }
    }, { passive: false });
    window.addEventListener('keydown', event => {
        if (event.target.closest('input,textarea,select,[contenteditable=true]') || event.target === canvas) return;
        const direction = ['ArrowDown','PageDown',' '].includes(event.key) ? (event.shiftKey ? -1 : 1)
            : ['ArrowUp','PageUp'].includes(event.key) ? -1 : 0;
        if (direction && consume(direction*100)) event.preventDefault();
    });
    document.addEventListener('click', event => {
        const link = event.target.closest('a[href="#geometry"],a[href="#hero"]');
        if (!link) return;
        event.preventDefault();
        if (state.busy) return;
        scrollTo({ top: top(), behavior: 'instant' });
        transition(link.hash === '#geometry' ? 1 : 0);
    });
    window.addEventListener('scroll', () => {
        if (state.busy && !atTop()) scrollTo({ top: top(), behavior: 'instant' });
    }, { passive: true });
    // Deep links to the product should open the complete second state.
    if (location.hash === '#geometry' || scrollY > top()+2) state.view = 1;
    paint(state.view === 0 ? 1 : 0, state.view === 1 ? 1 : 0);
    return state;
}
