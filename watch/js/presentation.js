// Only the hero has an entrance. No interception of native scrolling.
export function createPresentation(hero, canvas, onChange) {
    const state = { light: 0 };
    let started = false;
    state.reveal = () => {
        if (started) return;
        started = true;
        document.body.classList.add('hero-lit');
        const start = performance.now();
        function tick(now) {
            const t = Math.min(1, (now-start)/1000);
            state.light = t*t*(3-2*t);
            onChange();
            if (t < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
    };
    return state;
}
