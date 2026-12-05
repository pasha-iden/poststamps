import test from 'node:test';
import assert from 'node:assert/strict';
import { createDialLayout, dialOutline } from '../js/dial-layout.js';
import * as THREE from '../js/three.module.js';

const cells=createDialLayout();
test('seven-cell hexagon minus two facets at each of six tips',()=>{
    assert.equal(cells.length,6*7*7-2*6);
    assert.equal(new Set(cells.map(c=>`${c.cx.toFixed(7)},${c.cy.toFixed(7)}`)).size,cells.length);
});
test('every edge belongs to a whole equilateral 2.5 mm triangle',()=>{
    for(const {points} of cells) {
        assert.equal(points.length,3);
        for(let i=0;i<3;i++) {
            const p=points[i],q=points[(i+1)%3];
            assert(Math.abs(Math.hypot(p[0]-q[0],p[1]-q[1])-2.5)<1e-8);
        }
    }
});
test('opening follows actual edges, including the omitted corner facets',()=>{
    const outline=dialOutline(cells);
    assert(outline.length>12);
    assert(outline.every(([x,y])=>16.8-Math.hypot(x,y)>0.4));
    const area=points=>Math.abs(points.reduce((sum,p,i)=>{const q=points[(i+1)%points.length];return sum+p[0]*q[1]-q[0]*p[1];},0))/2;
    assert(Math.abs(area(outline)-cells.reduce((sum,c)=>sum+area(c.points),0))<1e-7,
        'The opening must not include empty corner notches');
});
test('trimmed outline retains sixfold rotational symmetry and fits the dial',()=>{
    for(const {cx,cy,points} of cells) {
        const x=cx*0.5-cy*Math.sqrt(3)/2,y=cx*Math.sqrt(3)/2+cy*0.5;
        assert(cells.some(c=>Math.hypot(c.cx-x,c.cy-y)<1e-8));
        assert(points.every(([px,py])=>Math.hypot(px,py)<17.1));
    }
});
test('rendered titanium surface covers every area outside the remaining facets',()=>{
    const shape=new THREE.Shape();shape.absarc(0,0,17.2,0,Math.PI*2,false);
    const outline=dialOutline(cells).reverse(),hole=new THREE.Path();
    hole.moveTo(...outline[0]);outline.slice(1).forEach(p=>hole.lineTo(...p));hole.closePath();shape.holes.push(hole);
    const geometry=new THREE.ExtrudeGeometry(shape,{depth:0.12,bevelEnabled:false,curveSegments:24});
    const p=geometry.attributes.position;let topArea=0;
    for(let i=0;i<p.count;i+=3) {
        if([i,i+1,i+2].every(j=>Math.abs(p.getZ(j)-0.12)<1e-6)) {
            topArea+=Math.abs((p.getX(i+1)-p.getX(i))*(p.getY(i+2)-p.getY(i))-(p.getY(i+1)-p.getY(i))*(p.getX(i+2)-p.getX(i)))/2;
        }
    }
    const outer=shape.extractPoints(24).shape;
    const expected=Math.abs(THREE.ShapeUtils.area(outer))-cells.length*2.5**2*Math.sqrt(3)/4;
    assert(Math.abs(topArea-expected)<1e-4);
    assert(Math.abs(0.918+0.12-(0.91+0.12+0.008))<1e-9);
    geometry.dispose();
});
