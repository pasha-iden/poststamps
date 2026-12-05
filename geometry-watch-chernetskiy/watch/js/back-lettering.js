// Compact angular, double-line engraving, independent of installed sans fonts.
const glyphs={
 A:['0,1 .5,0 1,1',' .2,.6 .8,.6'],B:['0,1 0,0 .75,0 1,.2 1,.35 .75,.5 0,.5','.75,.5 1,.65 1,.8 .75,1 0,1'],
 C:['1,.12 .85,0 .15,0 0,.15 0,.85 .15,1 .85,1 1,.88'],D:['0,1 0,0 .7,0 1,.25 1,.75 .7,1 0,1'],
 E:['1,0 0,0 0,1 1,1','0,.5 .8,.5'],G:['1,.15 .85,0 .15,0 0,.15 0,.85 .15,1 1,1 1,.55 .55,.55'],
 H:['0,0 0,1','1,0 1,1','0,.5 1,.5'],I:['.15,0 .85,0','.5,0 .5,1','.15,1 .85,1'],
 K:['0,0 0,1','1,0 0,.55 1,1'],L:['0,0 0,1 1,1'],M:['0,1 0,0 .5,.55 1,0 1,1'],
 N:['0,1 0,0 1,1 1,0'],R:['0,1 0,0 .8,0 1,.15 1,.4 .8,.52 0,.52','.5,.52 1,1'],
 S:['1,.1 .85,0 .15,0 0,.15 0,.4 .15,.5 .85,.5 1,.6 1,.85 .85,1 .15,1 0,.9'],
 T:['0,0 1,0','.5,0 .5,1'],U:['0,0 0,.85 .15,1 .85,1 1,.85 1,0'],Y:['0,0 .5,.5 1,0','.5,.5 .5,1'],
 '0':['.2,0 .8,0 1,.2 1,.8 .8,1 .2,1 0,.8 0,.2 .2,0'],
 '3':['0,0 .8,0 1,.2 1,.35 .75,.5 .25,.5','.75,.5 1,.65 1,.8 .8,1 0,1'],
 '9':['1,.5 .15,.5 0,.35 0,.15 .15,0 .85,0 1,.15 1,.85 .85,1 .15,1'],
 '/':['0,1 1,0']
};
export function technicalText(ctx,text,x,y,height,{arcRadius=0,startAngle=0,tracking=0.25}={}) {
 const width=height*.62,advance=width+height*tracking;
 const total=(text.length-1)*advance+width;
 ctx.save();ctx.translate(x,y);
 for(let i=0;i<text.length;i++) {
  const paths=glyphs[text[i]];if(!paths)continue;
  ctx.save();
  if(arcRadius){const a=startAngle+(i*advance+width/2-total/2)/arcRadius;ctx.translate(Math.sin(a)*arcRadius,-Math.cos(a)*arcRadius);ctx.rotate(a);ctx.translate(-width/2,-height/2);}
  else ctx.translate(i*advance-total/2,-height/2);
  ctx.scale(width,height);ctx.lineJoin='bevel';ctx.lineCap='square';
  const path=new Path2D();
  for(const stroke of paths){stroke.trim().split(/\s+/).forEach((p,j)=>{const [a,b]=p.split(',').map(Number);j?path.lineTo(a,b):path.moveTo(a,b);});}
  ctx.strokeStyle='#363432';ctx.lineWidth=.16;ctx.stroke(path);
  ctx.strokeStyle='#aaa6a0';ctx.lineWidth=.055;ctx.stroke(path);ctx.restore();
 }
 ctx.restore();
}
export function scriptText(ctx,x,y,size) {
 ctx.save();ctx.fillStyle='#393632';ctx.textAlign='center';
 ctx.font=`600 ${size}px "Segoe Script", "Brush Script MT", cursive`;
 ctx.fillText('Geometry',x,y);ctx.restore();
}
