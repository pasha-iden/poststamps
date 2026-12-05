// One continuous equilateral lattice across all three light sections.
// Original banner's isolated focal excitation, adapted to a light background.
(() => {
    const root = document.querySelector('[data-light-geometry]');
    const canvas = root?.querySelector('canvas');
    const ctx = canvas?.getContext('2d', {alpha:true});
    if (!ctx) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const side = 52, height = side * Math.sqrt(3) / 2;
    // Reference density: the original 28 foci on a 1440 × 900 CSS-pixel hero.
    // Fixed reference area, not the current viewport, keeps mobile density equal.
    const areaPerFocus = 1440 * 900 / 28;
    let width=0, tall=0, cells=[], grid=[], frame=0, visible=false;
    let clock=0, last=0, lastPaint=0;
    const random=(a,b)=>a+Math.random()*(b-a);

    function measure() {
        const bounds=root.getBoundingClientRect();
        width=bounds.width; tall=bounds.height;
        if (!width || !tall) return;
        // Keep large desktop canvases within a modest pixel budget.
        const ratio=Math.min(devicePixelRatio||1,1.5,Math.sqrt(4000000/(width*tall)));
        canvas.width=Math.ceil(width*ratio);canvas.height=Math.ceil(tall*ratio);
        ctx.setTransform(ratio,0,0,ratio,0,0);
        cells=[];
        const edges=new Map();
        const edgeKey=p=>p.map(v=>v.toFixed(4)).join(',');
        // ResizeObserver recalculates the total for the whole continuous field.
        // CSS area intentionally ignores devicePixelRatio / backing resolution.
        const focusCount=Math.max(1,Math.round(width*tall/areaPerFocus));
        canvas.dataset.focusCount=String(focusCount);
        const foci=Array.from({length:focusCount},()=>({
            x:side+Math.random()*Math.max(1,width-side*2),
            y:side+Math.random()*Math.max(1,tall-side*2),
            radius:side*random(1.15,1.6)
        }));
        const excitationCenters=[];
        for(let row=0;row*height<tall;row++){
            const shift=(row%2)*side/2;
            for(let col=-1;col*side<width;col++){
                const x=col*side+shift,y=row*height;
                for(const points of [
                    [[x,y],[x+side,y],[x+side/2,y+height]],
                    [[x,y],[x+side/2,y+height],[x-side/2,y+height]]
                ]){
                    const cx=points.reduce((s,p)=>s+p[0],0)/3;
                    const cy=points.reduce((s,p)=>s+p[1],0)/3;
                    const path=new Path2D();path.moveTo(...points[0]);
                    path.lineTo(...points[1]);path.lineTo(...points[2]);path.closePath();
                    const proximity=Math.max(...foci.map(f=>Math.max(0,1-Math.hypot(cx-f.x,cy-f.y)/f.radius)));
                    const isolated=excitationCenters.every(c=>Math.hypot(cx-c.cx,cy-c.cy)>side*1.35);
                    const candidate=isolated&&proximity>0&&Math.random()<.18+proximity*.56;
                    if(candidate)excitationCenters.push({cx,cy});
                    cells.push({path,candidate,phase:random(0,Math.PI*2),
                        pulseSpeed:random(.34,.56),strength:random(.13,.21)});
                    // Shared sides are drawn once, without dark doubled seams.
                    for(let i=0;i<3;i++){
                        const a=points[i],b=points[(i+1)%3];
                        const key=[edgeKey(a),edgeKey(b)].sort().join('|');
                        if(!edges.has(key))edges.set(key,{a,b});
                    }
                }
            }
        }
        grid=[...edges.values()];
        paint();
    }
    function paint(){
        ctx.clearRect(0,0,width,tall);
        ctx.fillStyle='#565656';
        for(const cell of cells){
            if(!cell.candidate)continue;
            const pulse=Math.max(0,Math.sin(clock*cell.pulseSpeed+cell.phase))**6;
            ctx.globalAlpha=cell.strength*pulse;
            ctx.fill(cell.path);
        }
        ctx.strokeStyle='#565656';ctx.lineWidth=.65;
        ctx.globalAlpha=.065;
        for(const edge of grid){
            ctx.beginPath();ctx.moveTo(...edge.a);ctx.lineTo(...edge.b);ctx.stroke();
        }
        ctx.globalAlpha=1;
    }
    function tick(now){
        frame=0;
        if(!visible||document.hidden||reduced.matches)return;
        if(last)clock+=Math.min((now-last)/1000,.1);
        last=now;
        if(now-lastPaint>=1000/30){
            paint();lastPaint=now;
        }
        frame=requestAnimationFrame(tick);
    }
    function sync(){
        cancelAnimationFrame(frame);frame=0;last=0;
        if(reduced.matches){paint();return;}
        if(visible&&!document.hidden)frame=requestAnimationFrame(tick);
    }
    new ResizeObserver(measure).observe(root);
    new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(root);
    document.addEventListener('visibilitychange',sync);
    reduced.addEventListener('change',sync);
    document.fonts?.ready.then(measure);
    measure();
})();
