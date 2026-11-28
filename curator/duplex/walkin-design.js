// Authored exhibition geometry; never a replacement for the existing venue shell.
export const WALKIN_DESIGN_VERSION='reference-refined-5';
const mix=(a,b,t)=>a+(b-a)*t;
const peaks=[[2.16,2.22,2.20,2.34,2.29,2.44,2.39,2.30,2.35,2.23,2.15],[2.15,2.24,2.31,2.27,2.41,2.36,2.29,2.32,2.23,2.18,2.14],[2.17,2.24,2.20,2.29,2.40,2.33,2.45,2.35,2.27,2.24,2.16]];
function ridge(t,v){const p=peaks[v%3],q=t*10,i=Math.min(9,Math.floor(q));return mix(p[i],p[i+1],q-i)+.012*Math.sin(t*79+v);}
function curve(a,b,c,h0,h1,n=24){return Array.from({length:n+1},(_,i)=>{const t=i/n;return {x:(1-t)**2*a.x+2*t*(1-t)*b.x+t*t*c.x,z:(1-t)**2*a.z+2*t*(1-t)*b.z+t*t*c.z,h:mix(h0,h1,t)};});}
// Centripetal-like Hermite interpolation through authored control points. Each
// module has its own plan and crest, rather than scaled copies of a C-screen.
function authoredPath(controls,steps=24){
 const out=[];for(let i=0;i<controls.length-1;i++)for(let j=0;j<steps;j++){
  const t=j/steps,a=controls[Math.max(0,i-1)],b=controls[i],c=controls[i+1],d=controls[Math.min(controls.length-1,i+2)];
  const sample=k=>.5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t*t*t);
  out.push({x:sample(0),z:sample(1),h:sample(2)});
 }const p=controls.at(-1);out.push({x:p[0],z:p[1],h:p[2]});return out;
}
function authoredCrest(t,right=false){
 // Broad, continuous mountain shoulders with smaller secondary summits. The
 // old linear samples plus high-frequency sine made a visibly serrated crown.
 const ys=right?[2.26,2.37,2.55,2.64,2.61,2.68,2.57,2.45,2.49,2.32,2.25]:[2.25,2.39,2.62,2.57,2.78,2.70,2.76,2.60,2.62,2.39,2.25];
 const q=t*(ys.length-1),i=Math.min(ys.length-2,Math.floor(q)),f=q-i;
 const a=ys[Math.max(0,i-1)],b=ys[i],c=ys[i+1],d=ys[Math.min(ys.length-1,i+2)];
 return .5*((2*b)+(-a+c)*f+(2*a-5*b+4*c-d)*f*f+(-a+3*b-3*c+d)*f*f*f)+.006*Math.sin(t*31)*Math.sin(Math.PI*t);
}
function referenceMountain(m){
 const w=m.width,right=m.id==='R4',rear=m.id==='R3';
 if(m.kind==='low-island'){
  // The low ridge curls into the RIGHT ensemble; its veil climbs backwards,
  // not a full-height rectangular panel planted behind a separate oval seat.
  const solid=authoredPath([[-.90,.19,.94],[-.56,.10,1.11],[-.08,-.02,1.04],[.36,-.23,1.20],[.64,-.71,1.34],[.48,-1.18,1.28]]);
  // Two unequal, open silk sweeps rise out of the low ridge. Their folds run
  // backwards into the right-hand landscape, never as repeated oval hoops.
  const veil=authoredPath([[-.55,.02,1.29],[-.25,-.23,1.67],[.05,-.59,2.26],[.17,-1.02,2.94],[.35,-1.43,3.02],[.61,-1.51,2.68]]);
  const inner=authoredPath([[-.77,.11,1.12],[-.38,-.08,1.42],[.05,-.31,1.91],[.34,-.63,2.57],[.40,-.98,2.87],[.33,-1.18,2.72]]);
  return {profile:m.profile,kind:'low-island',solid,thickness:.11,scrims:[veil,inner],bays:[],seat:{x:-.28,z:.49,rotation:-.16,profile:'solid-kidney',height:.43,scaleX:.94,scaleZ:.93}};
 }
 // Keep the artwork plane at z=+/-0.097. This shallow concave bow is behind
 // the original-size picture, not a distorted or curved artwork surface.
 const face=Array.from({length:161},(_,i)=>{
  const t=i/160,crest=authoredCrest(t,right)-(rear ? .10 : 0)-.18;
  // The central mounting zone must still cover the tallest front original.
  // Lower only the scenic crown around it, exposing more printed silk above.
  const shoulder=Math.min(1,Math.min(t,1-t)/.18),ease=shoulder*shoulder*(3-2*shoulder);
  const mountFloor=2.02+.38*ease;
  return {x:-w/2+w*t,z:-.035*Math.sin(Math.PI*t)**2,h:Math.max(mountFloor,crest)};
 });
 const left=authoredPath([[-w/2-.12,-1.06,1.84],[-w/2-.34,-.52,2.03],[-w/2-.22,-.13,2.20],[-w/2,0,face[0].h]]);
 const end=face.at(-1),returns=authoredPath([[end.x,0,end.h],[w/2+.22,-.15,2.18],[w/2+.31,-.60,1.90],[w/2+.10,-1.14,1.69]]);
 let controls;
 if(right){
  controls=[
   [[-w/2-.39,-.40,2.30],[-w/2-.48,-.94,2.83],[-.64,-1.48,3.12],[-.09,-1.57,2.96],[.51,-1.32,3.08],[w/2+.26,-.58,2.87],[w/2+.25,.10,2.61]],
   [[-w/2-.17,-.77,2.52],[-.96,-1.25,2.94],[-.42,-1.76,3.20],[.10,-1.88,3.07],[.69,-1.62,3.17],[w/2+.46,-.84,2.94],[w/2+.44,-.13,2.54]],
   [[-.69,-1.05,2.57],[-.49,-1.58,3.03],[-.04,-1.91,3.19],[.51,-1.80,3.05],[w/2+.31,-1.16,2.89]],
  ];
 }else{
  controls=[
   [[w/2+.28,.05,2.33],[w/2+.55,-.74,2.69],[.42,-1.40,2.94],[-.09,-1.48,2.87],[-.49,-1.55,3.20],[-w/2-.47,-.89,3.07],[-w/2-.55,.08,2.88]],
   [[w/2+.40,-.22,2.51],[w/2+.53,-1.17,2.84],[.34,-1.87,3.17],[-.18,-1.96,3.05],[-.67,-1.95,3.28],[-w/2-.73,-1.12,3.10],[-w/2-.71,-.14,2.93]],
   [[w/2+.22,-.57,2.48],[w/2+.28,-1.40,2.95],[-.04,-2.16,3.24],[-.52,-2.11,3.06],[-.96,-1.97,3.15],[-w/2-.51,-1.19,2.94]],
  ];
 }
 const scrims=controls.map(c=>authoredPath(c).map(p=>{
  const raised=2.4+(p.h-2.4)*1.4;
  // The leftmost veil brushes the assumed gallery fascia (underside 3.27m).
  // Ease only this shoulder below it; keep the main peaks in the tall void.
  const t=Math.max(0,Math.min(1,(p.x+w/2+.30)/.30)),ease=t*t*(3-2*t);
  return {...p,h:m.id==='R1'?Math.min(raised,3.22+.42*ease):raised};
 }));
 const bays=[{x:0,z:.097,rotation:0},{x:0,z:-.097,rotation:Math.PI}];
 // Additional originals occupy independent rear-facing bays INSIDE the rear
 // return, not tall rectangular side fins that change the reference outline.
 if(m.artworkIds.length===3)bays.push({x:0,z:m.accessSide?-2.30:-1.30,rotation:Math.PI});
 else if(m.artworkIds.length>2)bays.push({x:-.53,z:-1.30,rotation:Math.PI},{x:.55,z:-1.30,rotation:Math.PI});
 const solid=[...left.slice(0,-1),...face,...returns.slice(1)];
 // Physical side portal through every nested layer. The mountain crest and
 // its black edge remain above the opening; the mesh and collision agree.
 const side=m.accessSide==='left'?-1:1;
 const gate=m.accessSide?{side:m.accessSide,z0:-2.1,z1:.20,height:2.2}:null;
 if(gate){
  for(const p of solid)if(side*p.x>w/2-.02&&p.z<-.01)p.base=gate.height;
  for(const path of scrims)for(const p of path)if(side*p.x>.30&&p.z>gate.z0&&p.z<gate.z1)p.base=gate.height;
 }
 const inserts=bays.slice(2).map(b=>Array.from({length:41},(_,i)=>({x:b.x-.66+i/40*1.32,z:b.z+.065,h:2.34+.07*Math.sin(i*.18)})));
 return {profile:m.profile,kind:'gallery-mountain',solid,thickness:.16,scrims,bays,seat:null,inserts,access:gate};
}
export function mountainDesign(m){
 if(m.profile==='reference-layered-4')return referenceMountain(m);
 const w=m.width,v=m.id==='R1'?0:m.id==='R3'?1:2;
 if(m.kind==='low-island'){
  const solid=[...curve({x:-1.15,z:-.28},{x:-.74,z:-.64},{x:-.10,z:-.36},.85,1.10,24),...curve({x:-.10,z:-.36},{x:.51,z:.17},{x:1.05,z:-.08},1.10,.96,24).slice(1),...curve({x:1.05,z:-.08},{x:1.40,z:-.22},{x:1.26,z:-.74},.96,1.15,18).slice(1)].map((p,i)=>({...p,h:p.h+.055*Math.sin(i*.23)+.025*Math.sin(i*.71)}));
  const veil=curve({x:.10,z:-.80},{x:1.30,z:-1.02},{x:1.40,z:.05},2.30,2.53,48).map((p,i)=>({...p,h:p.h+.14*Math.sin(i*.15)}));
  return {kind:'low-island',solid,thickness:.12,scrims:[veil],bays:[],seat:{x:-.15,z:.25,rotation:-.08,profile:'solid-kidney',height:.43}};
 }
 const tall=m.artworkIds?.length>2;
 const left=curve({x:-w/2-.28,z:-1},{x:-w/2-.57,z:-.23},{x:-w/2,z:0},tall?2.28:1.12,2.16);
 const face=Array.from({length:65},(_,i)=>({x:-w/2+w*i/64,z:0,h:ridge(i/64,v)}));
 const right=curve({x:w/2,z:0},{x:w/2+.53,z:-.22},{x:w/2+.20,z:-1.08},2.15,tall?2.28:1.04);
 const scrims=[];for(let j=0;j<2;j++){const rx=w/2+.45+j*.16,rz=1.18+j*.19;const p=[];for(let i=0;i<=96;i++){const t=i/96,a=(-.055+t*1.11)*Math.PI;p.push({x:Math.cos(a)*rx,z:-.12-Math.sin(a)*rz,h:2.60+.14*Math.sin(t*5.6+v*.7)+.08*Math.sin(t*18+j)+.035*Math.sin(t*39)});}scrims.push(p);}
 const bays=[{x:0,z:.095,rotation:0},{x:0,z:-.095,rotation:Math.PI}];
 if(tall)bays.push({x:-w/2-.20,z:-.66,rotation:Math.PI*.39},{x:w/2+.17,z:-.67,rotation:-Math.PI*.39});
 return {kind:'gallery-mountain',solid:[...left.slice(0,-1),...face,...right.slice(1)],thickness:.17,scrims,bays,seat:null};
}
function segmentDistance(p,a,b){const dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/l)):0;return Math.hypot(p.x-a.x-dx*t,p.z-a.z-dz*t);}
export function seatOutline(seat){
 const points=[[-.86,.14],[-.76,-.04],[-.42,-.19],[.03,-.20],[.50,-.13],[.78,.03],[.85,.25],[.68,.43],[.29,.51],[-.20,.48],[-.64,.36]];
 const a=seat.rotation||0;return points.map(([x,z])=>{x*=seat.scaleX||1;z*=seat.scaleZ||1;return {x:seat.x+x*Math.cos(a)+z*Math.sin(a),z:seat.z-x*Math.sin(a)+z*Math.cos(a)};});
}
export function localMountainCollision(m,p,r=.22){
 const d=mountainDesign(m),hits=(path,pad)=>path.some((q,i)=>i&&!((q.base||0)>=2.05&&(path[i-1].base||0)>=2.05)&&segmentDistance(p,path[i-1],q)<r+pad);
 if(hits(d.solid,d.thickness/2)||d.scrims.some(path=>hits(path,.018))||(d.inserts||[]).some(path=>hits(path,.05)))return true;
 if(d.seat){const poly=seatOutline(d.seat);let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if(segmentDistance(p,a,b)<r)return true;if((a.z>p.z)!==(b.z>p.z)&&p.x<(b.x-a.x)*(p.z-a.z)/(b.z-a.z)+a.x)inside=!inside;}if(inside)return true;}
 return false;
}
export function worldMountainCollision(layer,p,r=.22){if(!layer?.enabled)return false;return layer.modules.some(m=>{const a=m.rotation*Math.PI/180,dx=p.x-m.x,dz=p.z-m.z;return localMountainCollision(m,{x:dx*Math.cos(a)-dz*Math.sin(a),z:dx*Math.sin(a)+dz*Math.cos(a)},r);});}
