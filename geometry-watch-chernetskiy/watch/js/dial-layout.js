// Seven equilateral cells along each side: 294 facets before trimming the six tips.
// Keeping whole cells (not clipping to a circle) preserves the stepped hexagonal outline.
export function createDialLayout(side = 2.5, order = 7) {
    const height=side*Math.sqrt(3)/2, radius=side*order;
    const corners=Array.from({length:6},(_,i)=>[radius*Math.cos(i*Math.PI/3),radius*Math.sin(i*Math.PI/3)]);
    const inside=([x,y])=>corners.every((p,i)=>{
        const q=corners[(i+1)%6];
        return (q[0]-p[0])*(y-p[1])-(q[1]-p[1])*(x-p[0])>=-1e-8;
    });
    const cells=[];
    for(let row=-order;row<=order;row++) for(let col=-order-1;col<=order;col++) {
        const x=col*side+(Math.abs(row%2)?side/2:0),y=row*height;
        for(const direction of [1,-1]) {
            const points=[[x,y],[x+side,y],[x+side/2,y+direction*height]];
            if(!points.every(inside))continue;
            cells.push({points,row,col,direction,cx:x+side/2,cy:y+direction*height/3});
        }
    }
    const removed=new Set();
    for(const [x,y] of corners) {
        const nearest=cells.map((cell,index)=>({index,distance:(cell.cx-x)**2+(cell.cy-y)**2})).sort((a,b)=>a.distance-b.distance);
        nearest.slice(0,2).forEach(({index})=>removed.add(index));
    }
    return cells.filter((_,index)=>!removed.has(index));
}

export function dialOutline(cells) {
    // Trace actual exposed edges. A convex hull bridges the notches left by
    // omitted corner facets, incorrectly cutting those empty areas out of the metal.
    const key=p=>p.map(v=>Math.round(v*1e8)).join(',');
    const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const edges=new Map();
    for(const {points} of cells) {
        const triangle=cross(...points)>0?points:[...points].reverse();
        for(let i=0;i<3;i++) {
            const a=triangle[i],b=triangle[(i+1)%3];
            const edgeKey=[key(a),key(b)].sort().join('|');
            if(edges.has(edgeKey))edges.delete(edgeKey);else edges.set(edgeKey,{a,b});
        }
    }
    const next=new Map([...edges.values()].map(({a,b})=>[key(a),{a,b}]));
    const start=next.keys().next().value,outline=[];
    let current=start;
    do {
        const edge=next.get(current);
        if(!edge||outline.length>edges.size)throw new Error('Invalid dial boundary');
        outline.push(edge.a);current=key(edge.b);
    } while(current!==start);
    return outline.filter((p,i)=>Math.abs(cross(outline[(i+outline.length-1)%outline.length],p,outline[(i+1)%outline.length]))>1e-8);
}
