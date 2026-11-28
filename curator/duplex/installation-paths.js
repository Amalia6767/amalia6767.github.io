import {buildDuplexGeometry,isVisitorPositionValid} from './model-geometry.js';
import {mountainDesign,seatOutline} from './walkin-design.js';
import {getExhibitionRegistry} from './exhibition-registry.js';

// Research-only viewing links. These are not egress, capacity or accessibility
// checks: a 0.24 m test radius is deliberately NOT a compliant aisle width.
const RADIUS=.24, GRID=.35, SAMPLE=.08;
const round=n=>Math.round(n*1e6)/1e6;
const point=(x,z)=>({x:round(x),z:round(z)});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const list=value=>Array.isArray(value)?value:[];
const INITIAL={lg1:{x:-4.7,z:-1.4},lg2:{x:14.3,z:12.5}};
const EXIT={x:3,z:1.1};
export const INSTALLATION_PATH_NOTICE='Proposed viewing links checked against the current approximate building, mountain walls, silk scrims, solid seats and non-scenography artwork footprints. Radius 0.24 m, grid 0.35 m and movement samples ≤0.08 m are research checks, not required aisle widths or an approved visitor/escape route. Lift transfers are schematic only; entrance, final exit and all site registration remain unverified.';

// Round individual corners only after dense clearance checks. A global spline
// is unsafe: it can cut through a silk return even when every input vertex is
// clear. Failed rounding is progressively tightened, then retains the corner.
export function smoothCheckedRoute(input,clear,{cut=.65,sample=.035}={}){
 const raw=list(input),points=[],commands=[];let curvedCorners=0,sharpCorners=0;
 if(!raw.length)return {points,commands,curvedCorners,sharpCorners};
 const append=p=>{if(!points.length||distance(points.at(-1),p)>1e-7)points.push(point(p.x,p.z));};
 append(raw[0]);commands.push({type:'M',...raw[0]});
 for(let i=1;i<raw.length-1;i++){
  const a=raw[i-1],b=raw[i],c=raw[i+1],ab=distance(a,b),bc=distance(b,c);
  let amount=Math.min(cut,ab*.28,bc*.28),accepted=null;
  for(let attempt=0;attempt<7&&amount>.008;attempt++,amount*=.5){
   const start={x:b.x+(a.x-b.x)*amount/ab,z:b.z+(a.z-b.z)*amount/ab},end={x:b.x+(c.x-b.x)*amount/bc,z:b.z+(c.z-b.z)*amount/bc};
   const count=Math.max(10,Math.ceil(amount*2/sample)),arc=[];
   for(let j=0;j<=count;j++){const t=j/count,u=1-t;arc.push(point(u*u*start.x+2*u*t*b.x+t*t*end.x,u*u*start.z+2*u*t*b.z+t*t*end.z));}
   if(clear(points.at(-1),start)&&arc.every((p,j)=>!j||clear(arc[j-1],p))){accepted={start,end,arc};break;}
  }
  if(accepted){append(accepted.start);commands.push({type:'L',...accepted.start},{type:'Q',cx:b.x,cz:b.z,...accepted.end});accepted.arc.forEach(append);curvedCorners++;}
  else {append(b);commands.push({type:'L',...b});sharpCorners++;}
 }
 if(raw.length>1){append(raw.at(-1));commands.push({type:'L',...raw.at(-1)});}
 return {points,commands,curvedCorners,sharpCorners};
}

function segmentDistance(p,a,b){
 const dx=b.x-a.x,dz=b.z-a.z,len=dx*dx+dz*dz;
 const t=len?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/len)):0;
 return Math.hypot(p.x-a.x-dx*t,p.z-a.z-dz*t);
}
function bounds(points,pad=0){return {x0:Math.min(...points.map(p=>p.x))-pad,x1:Math.max(...points.map(p=>p.x))+pad,z0:Math.min(...points.map(p=>p.z))-pad,z1:Math.max(...points.map(p=>p.z))+pad};}
function contains(p,b){return p.x>=b.x0&&p.x<=b.x1&&p.z>=b.z0&&p.z<=b.z1;}
function insidePolygon(p,poly){
 let inside=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[i],b=poly[j];
  if((a.z>p.z)!==(b.z>p.z)&&p.x<(b.x-a.x)*(p.z-a.z)/(b.z-a.z)+a.x)inside=!inside;
 }
 return inside;
}

// Cache mountainDesign once per module, and transform its paths once rather
// than re-authoring the curves for every grid point / every movement sample.
function obstacleChecker(scene,geometry){
 const layer=scene.space.scenography,scIds=new Set(),segments=[],seats=[];
 for(const m of list(layer.modules)){
  list(m.artworkIds).forEach(id=>scIds.add(id));
  const d=mountainDesign(m),a=(m.rotation||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  const world=q=>({x:m.x+c*q.x+s*q.z,z:m.z-s*q.x+c*q.z,base:q.base||0});
  const inserts=list(d.inserts).map(path=>[Array.isArray(path)?path:path.path,path.thickness?path.thickness/2:d.thickness/2]).filter(([path])=>Array.isArray(path));
  for(const [path,pad] of [[d.solid,d.thickness/2],...d.scrims.map(path=>[path,.018]),...inserts]){
   const p=path.map(world);
   // Author-defined doorway lintels remain visible above the visitor; only
   // segments with BOTH endpoints above 2.05 m cease to obstruct the floor.
   for(let i=1;i<p.length;i++)if(!(p[i-1].base>=2.05&&p[i].base>=2.05))segments.push({a:p[i-1],b:p[i],pad,bounds:bounds([p[i-1],p[i]],RADIUS+pad)});
  }
  if(d.seat){const poly=seatOutline(d.seat).map(world);seats.push({poly,bounds:bounds(poly,RADIUS)});}
 }
 const proxies=list(scene.space.layoutDraft?.placements).filter(p=>!scIds.has(p.objectId)).map(p=>{
  const a=p.rotation*Math.PI/180;
  return {...p,c:Math.cos(a),s:Math.sin(a)};
 });
 const valid=(floor,p,r=RADIUS)=>{
  if(!isVisitorPositionValid(geometry,floor,p,r))return false;
  if(floor==='lg2'){
   for(const line of segments)if((r===RADIUS?contains(p,line.bounds):true)&&segmentDistance(p,line.a,line.b)<r+line.pad)return false;
   for(const seat of seats)if((r===RADIUS?contains(p,seat.bounds):true)
    &&(insidePolygon(p,seat.poly)||seat.poly.some((a,i)=>segmentDistance(p,a,seat.poly[(i+1)%seat.poly.length])<r)))return false;
  }
  for(const q of proxies){
   if(q.floorId!==floor)continue;
   const dx=p.x-q.x,dz=p.z-q.z,x=q.c*dx-q.s*dz,z=q.s*dx+q.c*dz;
   const nx=Math.max(-q.width/2,Math.min(q.width/2,x)),nz=Math.max(-q.depth/2,Math.min(q.depth/2,z));
   if(Math.hypot(x-nx,z-nz)<r)return false;
  }
  return true;
 };
 const clear=(floor,a,b)=>{
  const steps=Math.max(1,Math.ceil(distance(a,b)/SAMPLE));
  for(let i=0;i<=steps;i++)if(!valid(floor,{x:a.x+(b.x-a.x)*i/steps,z:a.z+(b.z-a.z)*i/steps}))return false;
  return true;
 };
 return {valid,clear,scIds,cachedModules:list(layer.modules).length,cachedCurveSegments:segments.length};
}

function makeGrid(geometry,floor,check){
 const b=geometry.bounds,width=Math.ceil((b.x1-b.x0)/GRID)+1,depth=Math.ceil((b.z1-b.z0)/GRID)+1;
 const nodes=new Map(),edges=new Map();
 for(let iz=0;iz<depth;iz++)for(let ix=0;ix<width;ix++){
  const p=point(b.x0+ix*GRID,b.z0+iz*GRID);
  if(check.valid(floor,p))nodes.set(iz*width+ix,p);
 }
 const attach=(p,reachable)=>{
  const ix=Math.round((p.x-b.x0)/GRID),iz=Math.round((p.z-b.z0)/GRID),near=[];
  for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){
   const x=ix+dx,z=iz+dz;if(x<0||x>=width||z<0||z>=depth)continue;
   const id=z*width+x,q=nodes.get(id);
   if(q&&(!reachable||reachable.has(id))&&distance(p,q)<.8)near.push([id,q]);
  }
  near.sort((a,b)=>distance(a[1],p)-distance(b[1],p));
  return near.find(([,q])=>check.clear(floor,p,q))?.[0];
 };
 const search=from=>{
  const first=attach(from);if(first===undefined)return null;
  const parents=new Map([[first,null]]),queue=[first];
  for(let i=0;i<queue.length;i++){
   const id=queue[i],p=nodes.get(id),ix=id%width,iz=Math.floor(id/width);
   for(const [x,z]of [[ix-1,iz],[ix+1,iz],[ix,iz-1],[ix,iz+1]]){
    if(x<0||x>=width||z<0||z>=depth)continue;
    const next=z*width+x,q=nodes.get(next);if(!q||parents.has(next))continue;
    const key=`${Math.min(id,next)}:${Math.max(id,next)}`;
    if(!edges.has(key))edges.set(key,check.clear(floor,p,q));
    if(edges.get(key)){parents.set(next,id);queue.push(next);}
   }
  }
  return {parents,from};
 };
 const route=(search,to)=>{
  if(!search||!check.valid(floor,to))return null;
  const last=attach(to,search.parents);if(last===undefined)return null;
  const reversed=[to];for(let id=last;id!==null;id=search.parents.get(id))reversed.push(nodes.get(id));
  reversed.push(search.from);const raw=reversed.reverse();
  // Greedy string pulling is allowed only when every replacement segment is
  // sampled again. It cannot turn a U-shaped route into a line through silk.
  const result=[raw[0]];let anchor=0;
  while(anchor<raw.length-1){
   let next=raw.length-1;
   while(next>anchor+1&&!check.clear(floor,raw[anchor],raw[next]))next--;
   if(!check.clear(floor,raw[anchor],raw[next]))return null;
   if(distance(result.at(-1),raw[next])>.000001)result.push(point(raw[next].x,raw[next].z));
   anchor=next;
  }
  return result;
 };
 return {search,route,nodeCount:nodes.size};
}

function frontCandidates(p){
 const a=p.rotation*Math.PI/180,f={x:Math.sin(a),z:Math.cos(a)},s={x:Math.cos(a),z:-Math.sin(a)},out=[];
 const lateral=Math.min(.45,p.width*.3);
 for(const d of [1.1,.9,1.3,.7,1.5])for(const offset of [0,lateral/2,-lateral/2,lateral,-lateral]){
  out.push({...point(p.x+f.x*(p.depth/2+d)+s.x*offset,p.z+f.z*(p.depth/2+d)+s.z*offset),viewDistance:d,lateralOffset:offset});
 }
 return out;
}

export function buildInstallationPaths(scene){
 const result={segments:[],annotations:[],transitions:[],unrouted:[],targets:[],notice:INSTALLATION_PATH_NOTICE,
  stats:{enabled:Boolean(scene?.space?.scenography?.enabled),radius:RADIUS,gridStep:GRID,maxMovementSample:SAMPLE,adjustedStarts:[],gridNodes:{},cachedModules:0,cachedCurveSegments:0}};
 if(!result.stats.enabled)return result;
 const draft=scene.space.layoutDraft;
 if(!draft){result.unrouted.push({reason:'No layout draft supplies artwork placements or a visiting sequence.'});return result;}
 // Recompute authored bay world transforms instead of trusting stale proxies.
 // Legacy tests / scenes without a selected canvas retain their saved order.
 const registry=getExhibitionRegistry(scene),hasVisiting=Array.isArray(scene.projectCanvas?.sequences?.visiting)&&scene.projectCanvas.sequences.visiting.length;
 scene={...scene,space:{...scene.space,layoutDraft:{...draft,placements:registry.placements,encounters:hasVisiting?registry.encounters:draft.encounters}}};
 const effectiveDraft=scene.space.layoutDraft;
 const geometry=buildDuplexGeometry(scene.space.parameters),check=obstacleChecker(scene,geometry),grids={};
 result.stats.cachedModules=check.cachedModules;result.stats.cachedCurveSegments=check.cachedCurveSegments;
 const placements=new Map(list(effectiveDraft.placements).map(p=>[p.id,p]));
 const grid=f=>{if(!grids[f]){grids[f]=makeGrid(geometry,f,check);result.stats.gridNodes[f]=grids[f].nodeCount;}return grids[f];};
 const outside=f=>{
  const preferred=INITIAL[f];if(check.valid(f,preferred))return {...preferred};
  const candidates=[];
  for(let dz=-1.05;dz<=1.051;dz+=.15)for(let dx=-1.05;dx<=1.051;dx+=.15){
   const p=point(preferred.x+dx,preferred.z+dz);
   if(distance(p,preferred)<=1.05&&check.valid(f,p))candidates.push(p);
  }
  candidates.sort((a,b)=>distance(a,preferred)-distance(b,preferred));
  if(!candidates.length)return null;
  const start=candidates[0];result.stats.adjustedStarts.push({floorId:f,requested:preferred,actual:start,status:'Nearby assumed start; no route from the blocked requested point is implied.'});return start;
 };
 let floor='lg1',current=outside(floor),previousNodeId='',previousPlacementId='';
 const changeFloor=(next,nodeId)=>{
  if(floor===next)return;
  result.transitions.push({fromNodeId:previousNodeId,toNodeId:nodeId,fromFloorId:floor,toFloorId:next,status:'Schematic lift transfer only; positions and operation unverified; no continuous cross-floor line.'});
  floor=next;current=outside(floor);previousPlacementId='';
 };
 const fail=(encounter,reason)=>result.unrouted.push({fromNodeId:previousNodeId,toNodeId:encounter.nodeId,placementId:encounter.placementId||'',floorId:floor,reason});
 for(const [index,e]of list(effectiveDraft.encounters).entries()){
  const order=index+1;
  if(e.type==='note'){
   const intro=index===0,outro=index===effectiveDraft.encounters.length-1;
   if(outro){
    changeFloor('lg2',e.nodeId);
    const points=current?grid(floor).route(grid(floor).search(current),EXIT):null;
    if(points){result.segments.push({floorId:floor,fromNodeId:previousNodeId,toNodeId:e.nodeId,fromPlacementId:previousPlacementId,toPlacementId:'',points,role:'outro',status:'Research-only direction link; final exit unverified.'});current={...EXIT};}
    else {fail(e,'No checked path to the assumed conclusion / exit-direction point; no line or relocated conclusion annotation substituted.');continue;}
   }
   if(current)result.annotations.push({nodeId:e.nodeId,floorId:floor,...point(current.x,current.z),title:e.title||'',text:e.text||'',order,role:intro?'intro':outro?'outro':'note',status:outro?'Conclusion / exit direction only; final exit and doorway unverified.':'Assumed interpretation / viewing point.'});
   else fail(e,'No legal assumed start on this floor.');
   previousNodeId=e.nodeId;continue;
  }
  const p=placements.get(e.placementId);
  if(!p){fail(e,'Encounter has no placed physical object; no route or location invented.');continue;}
  changeFloor(p.floorId,e.nodeId);
  if(!current){fail(e,'No legal assumed outside start on this floor.');continue;}
  const g=grid(floor),search=g.search(current);let chosen=null,points=null;
  for(const candidate of frontCandidates(p)){
   if(!check.valid(floor,candidate))continue;
   // Reachability alone is not enough: do not select a point that sees the
   // picture only through another mountain wall or a full-height silk sheet.
   const a=p.rotation*Math.PI/180,end={x:p.x+Math.sin(a)*(p.depth/2+.19),z:p.z+Math.cos(a)*(p.depth/2+.19)};
   const samples=Math.max(1,Math.ceil(distance(candidate,end)/SAMPLE));let visible=true;
   for(let j=0;j<=samples;j++)if(!check.valid(floor,{x:candidate.x+(end.x-candidate.x)*j/samples,z:candidate.z+(end.z-candidate.z)*j/samples},.01)){visible=false;break;}
   if(!visible)continue;
   const route=g.route(search,candidate);if(route){chosen=candidate;points=route;break;}
  }
  if(!chosen){fail(e,'No front-facing 0.7–1.5 m viewing point reachable from the outside component without crossing the current wall, scrim, seat, proxy or floor boundary.');continue;}
  const target={...chosen,objectId:p.objectId,placementId:p.id,nodeId:e.nodeId,floorId:floor,rotation:p.rotation,order,status:'Front-facing, sampled route from the current outside-connected component.'};
  result.targets.push(target);
  result.segments.push({floorId:floor,fromNodeId:previousNodeId,toNodeId:e.nodeId,fromPlacementId:previousPlacementId,toPlacementId:p.id,points,order,status:'Research-only collision-checked viewing link.'});
  current=point(chosen.x,chosen.z);previousNodeId=e.nodeId;previousPlacementId=p.id;
 }
 result.stats.curvedCorners=0;result.stats.retainedSharpCorners=0;
 for(const segment of result.segments){
  const smooth=smoothCheckedRoute(segment.points,(a,b)=>check.clear(segment.floorId,a,b));
  segment.rawPoints=segment.points;segment.points=smooth.points;segment.commands=smooth.commands;
  segment.smoothing='Locally rounded only where dense current-obstacle clearance checks pass.';
  result.stats.curvedCorners+=smooth.curvedCorners;result.stats.retainedSharpCorners+=smooth.sharpCorners;
 }
 result.stats.routedTargets=result.targets.length;result.stats.unroutedCount=result.unrouted.length;
 return result;
}
