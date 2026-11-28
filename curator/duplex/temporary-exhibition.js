// Human-authored exhibition partitions. Kept independent of the historic shell.
import {smoothCheckedRoute} from './installation-paths.js';
import {buildDuplexGeometry,isVisitorPositionValid} from './model-geometry.js';
export function exhibitionFootprint(item){return {x:item.x,z:item.z,width:item.width,depth:item.depth,rotation:item.rotation||0};}
export const WALL_RELIEF_DEPTH=.072;

export function wallCurveAtX(points,x){
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z;
  if(dx<=0||x<a.x||x>b.x)continue;
  const step=(x-a.x)/dx;
  return {x,z:a.z+step*dz,rotation:Math.atan2(-dz,dx)*180/Math.PI};
 }
 throw new RangeError('Artwork is outside the forward-facing section of the wall.');
}

function curveDistance(curve,p){
 let best=Infinity;
 for(let i=1;i<curve.length;i++){
  const a=curve[i-1],b=curve[i],dx=b.x-a.x,dz=b.z-a.z;
  const u=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz)));
  best=Math.min(best,Math.hypot(p.x-a.x-u*dx,p.z-a.z-u*dz));
 }
 return best;
}
export function exhibitionBlocks(layer,p,radius=.24){
 if(!layer?.enabled)return false;
 const layered=layer.walls.some(wall=>wall.curve);
 return [...layer.walls,...layer.stations].some(item=>{
  if(item.curve)return curveDistance(item.curve,p)<item.depth/2+WALL_RELIEF_DEPTH+radius;
  const a=(item.rotation||0)*Math.PI/180,dx=p.x-item.x,dz=p.z-item.z;
  const x=Math.cos(a)*dx-Math.sin(a)*dz,z=Math.sin(a)*dx+Math.cos(a)*dz;
  if(layered&&item.graphic?.startsWith('mural-'))return Math.abs(x)<item.width/2+radius&&z>-item.depth/2-radius&&z<item.depth/2+WALL_RELIEF_DEPTH+radius;
  return (Math.abs(x)<item.width/2+radius&&Math.abs(z)<item.depth/2+radius) || (layer.walls.includes(item) && Math.abs(x-(-item.width/2+.06))<.06+radius && Math.abs(z+.23)<.31+radius);
 });
}
// The same collision-checked curves drive the plan and the 3D overlay.
export function exhibitionFlowPaths(layer,parameters,radius=.3){
 if(!layer?.enabled)return [];
 const g=buildDuplexGeometry(parameters);
 const clear=(a,b)=>{const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.035));for(let i=0;i<=n;i++){const t=i/n,p={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};if(!isVisitorPositionValid(g,'lg2',p,radius)||exhibitionBlocks(layer,p,radius))return false;}return true;};
 const main={id:'main',title:'主流线',...smoothCheckedRoute(layer.route,clear,{cut:.8}),branch:false,color:'#527D96'};
 const snap=p=>{let best={...p},distance=Infinity;for(let i=1;i<main.points.length;i++){const a=main.points[i-1],b=main.points[i],dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1))),q={x:a.x+t*dx,z:a.z+t*dz},d=Math.hypot(q.x-p.x,q.z-p.z);if(d<distance){best=q;distance=d;}}return best;};
 return [main,...(layer.branches||[]).map(r=>({...r,...smoothCheckedRoute([snap(r.points[0]),...r.points.slice(1)],clear,{cut:.8}),branch:true,color:'#A48957'}))];
}
export function flowArrows(points,spacing=1.6){
 const arrows=[];let next=spacing*.6,total=0;
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],d=Math.hypot(b.x-a.x,b.z-a.z);while(d>1e-8&&next<=total+d){const t=(next-total)/d;arrows.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,dx:(b.x-a.x)/d,dz:(b.z-a.z)/d});next+=spacing;}total+=d;}
 return arrows;
}
export function checkExhibitionRoute(layer,parameters,radius=.3){
 const g=buildDuplexGeometry(parameters),issues=[];let length=0;
 if(!layer?.enabled)return {valid:true,issues,length:0,notice:'No temporary exhibition.'};
 const paths=exhibitionFlowPaths(layer,parameters,radius);
 for(const path of paths)for(let i=1;i<path.points.length;i++){
  const a=path.points[i-1],b=path.points[i],d=Math.hypot(b.x-a.x,b.z-a.z);length+=d;
  for(let n=0;n<=Math.ceil(d/.04);n++){
   const t=n/Math.max(1,Math.ceil(d/.04)),p={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};
   if(!isVisitorPositionValid(g,'lg2',p,radius)||exhibitionBlocks(layer,p,radius)){issues.push({path:path.id,segment:i,point:p,reason:'Centreline meets current shell, column, partition or interaction table.'});break;}
  }
 }
 return {valid:!issues.length,issues,length:Math.round(length*10)/10,curvedCorners:paths.reduce((n,p)=>n+p.curvedCorners,0),notice:'Research centreline check at 0.30 m radius, not a compliant aisle-width, crowd, accessibility or egress assessment. Arrival / doorway registration and final exit remain unverified.'};
}
