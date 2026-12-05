import * as THREE from './three.module.js';

// Trace the filled lettering mask into actual closed machining contours.
export function engravingContours(canvas,size,height=size) {
    const w=canvas.width,h=canvas.height,data=canvas.getContext('2d').getImageData(0,0,w,h).data;
    const filled=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&data[(y*w+x)*4+3]>128;
    const edges=new Map(),key=(x,y)=>y*(w+1)+x;
    function edge(x,y,a,b){const k=key(x,y);if(!edges.has(k))edges.set(k,[]);edges.get(k).push(key(a,b));}
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(filled(x,y)){
        if(!filled(x,y-1))edge(x,y,x+1,y);
        if(!filled(x+1,y))edge(x+1,y,x+1,y+1);
        if(!filled(x,y+1))edge(x+1,y+1,x,y+1);
        if(!filled(x-1,y))edge(x,y+1,x,y);
    }
    function simplify(points){
        if(points.length<=2)return points;
        const a=points[0],b=points.at(-1),dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy;
        let max=0,index=0;
        for(let i=1;i<points.length-1;i++){
            const p=points[i],t=den?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/den)):0;
            const d=(p[0]-a[0]-t*dx)**2+(p[1]-a[1]-t*dy)**2;
            if(d>max){max=d;index=i;}
        }
        return max>.36?[...simplify(points.slice(0,index+1)).slice(0,-1),...simplify(points.slice(index))]:[a,b];
    }
    const path=new THREE.ShapePath();
    while(edges.size){
        const first=edges.keys().next().value,loop=[];let current=first;
        do{
            loop.push([current%(w+1),Math.floor(current/(w+1))]);
            const next=edges.get(current);if(!next)break;
            const end=next.pop();if(!next.length)edges.delete(current);current=end;
        }while(current!==first);
        if(loop.length<4)continue;
        const mid=Math.floor(loop.length/2);
        const points=[...simplify(loop.slice(0,mid+1)).slice(0,-1),...simplify([...loop.slice(mid),loop[0]]).slice(0,-1)];
        points.forEach(([x,y],i)=>{const a=(x/w-.5)*size,b=(.5-y/h)*height;i?path.lineTo(a,b):path.moveTo(a,b);});
        path.currentPath.closePath();
    }
    return path.toShapes(false);
}
