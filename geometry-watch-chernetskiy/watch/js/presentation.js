// Only the hero has an entrance. No interception of native scrolling.
export function createPresentation(hero, canvas, onChange) {
    const state = { light: 0 };
    let started = false;
    state.reveal = () => {
        if (started) return;
        started = true;
        const minimumDelay = 650;
        function schedule() {
            const textStart = Number(document.body.dataset.heroTextStarted);
            const remaining = Math.max(0, textStart + minimumDelay - performance.now());
            setTimeout(() => {
                const start = performance.now();
                function tick(now) {
                    const t = Math.min(1, (now-start)/1400);
                    state.light = t*t*(3-2*t);
                    onChange();
                    if (t < 1) requestAnimationFrame(tick);
                }
                requestAnimationFrame(tick);
            }, remaining);
        }
        if (document.body.dataset.heroTextStarted) schedule();
        else window.addEventListener('hero-text-started', schedule, {once:true});
    };
    return state;
}
