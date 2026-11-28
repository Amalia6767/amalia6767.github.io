import * as THREE from '/vendor/three.module.js';
import { mountainDesign, seatOutline, worldMountainCollision, WALKIN_DESIGN_VERSION } from './walkin-design.js';

export const SCENOGRAPHY_CAMERAS=Object.freeze({
 eye:{floor:'lg2',position:[5.7,1.6,10.4],target:[5.6,1.7,3.8],fov:74},
 balcony:{floor:'lg1',position:[1.65,5.2,8.7],target:[6.4,1.30,4.1],fov:60},
});
export const scenographyObjectIds=layer=>new Set(layer?.enabled?(layer.modules||[]).flatMap(m=>m.artworkIds):[]);
export const scenographyBlocks=worldMountainCollision;

export function buildWalkinLandscape(parent,layer,objects,loadTexture){
 const group=new THREE.Group();group.name='Feeling / Walk-in landscape';group.userData.designVersion=WALKIN_DESIGN_VERSION;parent.add(group);
 const stats={group,visibleObjects:0,moduleCount:0};if(!layer?.enabled)return stats;
 const byId=new Map(objects.map(o=>[o.id,o]));
 const paper=new THREE.MeshStandardMaterial({color:0xebe5d9,roughness:.88,side:THREE.DoubleSide});
 const ink=new THREE.MeshStandardMaterial({color:0x29302c,roughness:.88,metalness:0,side:THREE.DoubleSide});
 const frameMaterial=new THREE.MeshStandardMaterial({color:0xe0d7c5,roughness:.75});
 const matBoard=new THREE.MeshStandardMaterial({color:0xfffcf2,roughness:1});
 const cached=new Map();function texture(url){if(!url)return null;if(!cached.has(url))cached.set(url,loadTexture(url));return cached.get(url);}
 const colorImage=texture((byId.get('tongson-heaven-140')||byId.get('shanshui-tongson-landscape'))?.imageUrl);
 const inkImage=texture(byId.get('shanshui-tongson-landscape')?.imageUrl);
 const clothMaps=[],pendingInk=[];let ready=false;
 function clothMap(variant,opaque=false,reference=false){const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=1024;const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;clothMaps.push({canvas,map,variant,opaque,reference});return map;}
 function paintReferenceCloth({canvas,map,variant,opaque}){
  const c=canvas.getContext('2d'),W=canvas.width,H=canvas.height;
  c.clearRect(0,0,W,H);c.fillStyle=opaque?'#e7e3da':'rgba(238,230,212,.64)';c.fillRect(0,0,W,H);
  // These are authored atmospheric washes, not a stretched copy of an original work.
  // The previous very low alpha made the real cloth disappear into a metal cage.
  const crests=[[.63,.54,.48,.34,.42,.56,.37,.24,.43,.65,.55,.46,.62],[.89,.68,.72,.53,.65,.75,.58,.42,.57,.76,.63,.72,.82],[.98,.86,.74,.83,.72,.88,.68,.62,.78,.91,.83,.94,.98]];
  for(let layer=0;layer<3;layer++){
   const ys=crests[layer],pts=ys.map((_,j)=>[j/(ys.length-1)*W,H*(ys[(j+variant%3)%ys.length]+.035*Math.sin(j*2.3+variant))]);c.beginPath();c.moveTo(-20,H+20);c.lineTo(...pts[0]);for(let j=1;j<pts.length;j++){const a=pts[j-1],b=pts[j];c.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2);}c.lineTo(...pts[pts.length-1]);c.lineTo(W+20,H+20);c.closePath();
   const wash=c.createLinearGradient(0,H*.15,0,H);wash.addColorStop(0,['rgba(105,133,151,.65)','rgba(211,151,117,.55)','rgba(95,124,140,.59)'][layer]);wash.addColorStop(1,['rgba(156,174,178,.20)','rgba(225,193,164,.20)','rgba(121,147,156,.32)'][layer]);c.fillStyle=wash;c.fill();
   c.save();c.clip();let seed=(variant+5)*137+layer*47;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
   for(let n=0;n<3600;n++){const x=rnd()*W,y=rnd()*H,r=.6+rnd()*4.5;c.fillStyle=layer===1?'rgba(158,126,110,.065)':'rgba(65,96,115,.085)';c.beginPath();c.ellipse(x,y,r,r*.45,0,0,Math.PI*2);c.fill();}c.restore();
  }
  c.lineWidth=.7;for(let x=1;x<W;x+=4){c.strokeStyle='rgba(255,249,232,.105)';c.beginPath();c.moveTo(x,0);c.lineTo(x,H);c.stroke();}for(let y=0;y<H;y+=5){c.strokeStyle='rgba(75,80,72,.035)';c.beginPath();c.moveTo(0,y);c.lineTo(W,y);c.stroke();}
  map.needsUpdate=true;
 }
 function paintCloth(item){
  if(item.reference){paintReferenceCloth(item);return;}
  const {canvas,map,variant,opaque}=item;
  const c=canvas.getContext('2d'),W=canvas.width,H=canvas.height;c.clearRect(0,0,W,H);c.fillStyle=opaque?'#e8e4d8':'rgba(239,234,220,.34)';c.fillRect(0,0,W,H);
  if(colorImage?.image){c.save();c.globalAlpha=opaque ? .16 : .13;c.filter='grayscale(0.72) blur(3px)';c.drawImage(colorImage.image,-W*.12+variant*31,H*.02,W*1.28,H*.98);c.restore();}
  for(const [color,x,y]of [['rgba(101,128,144,.24)',.28,.38],['rgba(211,158,124,.22)',.65,.36],['rgba(133,151,145,.15)',.45,.78]]){const g=c.createRadialGradient(W*x,H*y,0,W*x,H*y,W*.34);g.addColorStop(0,color);g.addColorStop(1,'rgba(230,226,214,0)');c.fillStyle=g;c.fillRect(0,0,W,H);}
  if(inkImage?.image){
   const temp=document.createElement('canvas');temp.width=768;temp.height=1024;const p=temp.getContext('2d');p.drawImage(inkImage.image,0,0,768,1024);const im=p.getImageData(0,0,768,1024);
   for(let i=0;i<im.data.length;i+=4){const l=(im.data[i]+im.data[i+1]+im.data[i+2])/3;im.data[i]=55;im.data[i+1]=62;im.data[i+2]=59;im.data[i+3]=Math.max(0,(220-l)*.30);}p.putImageData(im,0,0);
   c.save();c.globalAlpha=.20;c.translate(variant%2?W:0,0);c.scale(variant%2?-1:1,1);c.drawImage(temp,-W*.06,0,W*1.08,H);c.restore();
  }
  // Soft overlapping mountain washes, rather than stretching a complete painting into wallpaper.
  for(let layer=0;layer<3;layer++){
   const ys=[.68,.45,.58,.23,.48,.61,.36,.19,.49,.32,.64,.5,.66],off=(variant%3)*.035;
   c.beginPath();c.moveTo(0,H);c.lineTo(0,H*(ys[0]+layer*.09));
   for(let j=1;j<ys.length;j++){const x=j/(ys.length-1)*W,y=H*(ys[(j+variant)%ys.length]+layer*.10+off);c.lineTo(x,y);}c.lineTo(W,H);c.closePath();
   const wash=c.createLinearGradient(0,H*.2,0,H);wash.addColorStop(0,['rgba(113,137,150,.36)','rgba(204,162,138,.28)','rgba(99,124,136,.33)'][layer]);wash.addColorStop(1,'rgba(174,191,186,.12)');c.fillStyle=wash;c.fill();
  }
  c.lineWidth=.5;for(let x=0;x<W;x+=9){c.strokeStyle='rgba(248,244,229,.025)';c.beginPath();c.moveTo(x,0);c.lineTo(x,H);c.stroke();}
  map.needsUpdate=true;
 }
 function box(g,w,h,d,x,y,z,mat){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;g.add(o);return o;}
 function line(g,points,r=.012){const mesh=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),Math.max(24,points.length*2),r,6,false),ink);mesh.castShadow=true;g.add(mesh);}
 function wallVolume(g,path,thickness,material,name){
  const ps=[],uv=[],indices=[];let distance=0;
  // Vertices are shared along each smooth side, but not across the crest / cap.
  // Independent triangles previously lit every short segment as a hard step.
  const weld=new Map();
  const vertex=(p,u,v,surface)=>{const key=`${surface}:${p.map(n=>n.toFixed(6)).join(',')}`;if(weld.has(key))return weld.get(key);const id=ps.length/3;ps.push(...p);uv.push(u,v);weld.set(key,id);return id;};
  const quad=(a,b,c,d,u0,u1,surface)=>{const ids=[[a,u0,0],[b,u1,0],[c,u0,1],[d,u1,1]].map(([p,u,v])=>vertex(p,u,v,surface));indices.push(ids[0],ids[1],ids[2],ids[1],ids[3],ids[2]);};
  const edges=path.map((p,i)=>{const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)],dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz)||1,nx=-dz/L*thickness/2,nz=dx/L*thickness/2;return {p,f:[p.x+nx,p.z+nz],b:[p.x-nx,p.z-nz]};});
  for(let i=0;i<edges.length-1;i++){
   const a=edges[i],b=edges[i+1],u0=distance/3;distance+=Math.hypot(a.p.x-b.p.x,a.p.z-b.p.z);const u1=distance/3;
   const ay=Math.min(a.p.h,a.p.base||0),by=Math.min(b.p.h,b.p.base||0);
   if(ay>=a.p.h&&by>=b.p.h)continue;
   const af=[a.f[0],ay,a.f[1]],bf=[b.f[0],by,b.f[1]],aft=[a.f[0],a.p.h,a.f[1]],bft=[b.f[0],b.p.h,b.f[1]];
   const ab=[a.b[0],ay,a.b[1]],bb=[b.b[0],by,b.b[1]],abt=[a.b[0],a.p.h,a.b[1]],bbt=[b.b[0],b.p.h,b.b[1]];
   quad(af,bf,aft,bft,u0,u1,'front');quad(bb,ab,bbt,abt,u1,u0,'back');quad(aft,bft,abt,bbt,u0,u1,'crest');quad(ab,bb,af,bf,u0,u1,'bottom');
   if(!i)quad(ab,af,abt,aft,0,1,'start');if(i===edges.length-2)quad(bf,bb,bft,bbt,0,1,'end');
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,material);mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;g.add(mesh);
 }
 function surfacePoint(path,u,v,offset=0,soft=false){
  const f=Math.max(0,Math.min(1,u))*(path.length-1),i=Math.min(path.length-2,Math.floor(f)),t=f-i,a=path[i],b=path[i+1],dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz)||1;
  const ripple=soft?.009*Math.sin(u*61)*Math.sin(v*Math.PI):0,o=offset+ripple;
  const base=(a.base||.025)+((b.base||.025)-(a.base||.025))*t;
  return [a.x+dx*t-dz/L*o,base+v*(a.h+(b.h-a.h)*t-base),a.z+dz*t+dx/L*o];
 }
 const weaveCanvas=document.createElement('canvas');weaveCanvas.width=weaveCanvas.height=128;const wc=weaveCanvas.getContext('2d');wc.fillStyle='#808080';wc.fillRect(0,0,128,128);for(let j=0;j<128;j+=4){wc.fillStyle=j%8?'#919191':'#b3b3b3';wc.fillRect(j,0,1,128);wc.fillStyle='#666666';wc.fillRect(0,j+1,128,1);}const weave=new THREE.CanvasTexture(weaveCanvas);weave.wrapS=weave.wrapT=THREE.RepeatWrapping;weave.repeat.set(17,15);
 function veil(g,path,map,opacity,reference=false){
  const ps=[],uv=[],rows=reference?24:1;for(let i=0;i<path.length-1;i++)for(let j=0;j<rows;j++){const u=i/(path.length-1),uu=(i+1)/(path.length-1),v=j/rows,vv=(j+1)/rows;for(const[x,y]of [[u,v],[uu,v],[u,vv],[uu,v],[uu,vv],[u,vv]]){ps.push(...surfacePoint(path,x,y,0,reference));uv.push(x,y);}}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
  const mat=reference?new THREE.MeshPhysicalMaterial({map,color:0xfffbed,transparent:true,opacity,side:THREE.DoubleSide,depthWrite:false,roughness:.93,metalness:0,sheen:.33,sheenColor:new THREE.Color(0xddd8cb),sheenRoughness:.72,bumpMap:weave,bumpScale:.0022,forceSinglePass:true,alphaTest:.015}):new THREE.MeshStandardMaterial({map,color:0xfffbed,transparent:true,opacity,side:THREE.DoubleSide,depthWrite:false,roughness:1,alphaTest:.015});
  const mesh=new THREE.Mesh(geo,mat);mesh.name='Curved ink-bearing woven scrim';g.add(mesh);
  line(g,path.map(p=>new THREE.Vector3(p.x,p.h,p.z)),reference?.018:.011);
  if(reference){let run=[];for(const p of path){if((p.base||0)>2){if(run.length>1)line(g,run,.010);run=[];}else run.push(new THREE.Vector3(p.x,.025,p.z));}if(run.length>1)line(g,run,.010);}
  const posts=new Set([0,Math.floor(path.length*.24),Math.floor(path.length*.64),path.length-1]);
  for(let i=1;i<path.length;i++)if(Boolean(path[i].base)!==Boolean(path[i-1].base))posts.add(path[i].base?i-1:i);
  for(const i of posts){const p=path[i];line(g,[new THREE.Vector3(p.x,p.base||.03,p.z),new THREE.Vector3(p.x,p.h,p.z)],reference?.012:.011);}
 }
 function inkGestures(g,path,variant,low){
  // Designed scenographic branches, NOT a second copy of a complete painting.
  // Variable-width ribbon meshes follow the same compound silk surface.
  const gestures=[[[.06,.01,.007],[.17,.24,.018],[.23,.48,.032],[.39,.66,.020],[.46,.84,.025],[.56,.98,.002]],[[.22,.45,.024],[.38,.44,.015],[.49,.60,.019],[.57,.75,.006],[.66,.81,.001]],[[.83,.02,.013],[.75,.22,.023],[.71,.43,.017],[.64,.60,.009],[.72,.89,.001]],[[.71,.41,.010],[.87,.53,.010],[.89,.67,.001]]];
  for(const [k,ctrl]of gestures.entries()){
   if(low&&k>1)continue;const curve=new THREE.CatmullRomCurve3(ctrl.map(([u,v,w])=>new THREE.Vector3(u,v,w))),positions=[];
   const sample=t=>{const p=curve.getPoint(t),q=curve.getTangent(t),len=Math.hypot(q.x,q.y)||1,width=p.z*(low?.65:1)*(1+.16*Math.sin(t*69+variant)+.08*Math.sin(t*173+k)),drift=.003*Math.sin(t*51+k);let u=p.x+drift;if(variant%2)u=1-u;return [surfacePoint(path,u-q.y/len*width,p.y+q.x/len*width,.019,true),surfacePoint(path,u+q.y/len*width*.82,p.y-q.x/len*width*.82,.019,true)];};
   for(let i=0;i<128;i++){const[a,b]=sample(i/128),[c,d]=sample((i+1)/128);for(const p of[a,b,c,b,d,c])positions.push(...p);}
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.computeVertexNormals();const mesh=new THREE.Mesh(geo,ink);mesh.name='Reference-inspired variable-width ink gesture';mesh.userData.interpretation='Authored scenographic motif, not an additional original Tongson artwork.';mesh.castShadow=true;g.add(mesh);
  }
 }
 function addDocumentedInk(){
  if(!inkImage?.image)return;
  for(const {g,path,low,variant}of pendingInk){
   // A high-resolution antialiased cutout follows the real curved surface.
   // Pixel-sized solid quads made the source ink look broken and stair-stepped.
   const W=1536,H=1024,mask=document.createElement('canvas');mask.width=W;mask.height=H;
   const c=mask.getContext('2d'),sourceStart=low ? .52 : 0,sourceEnd=low ? .81 : 1;
   c.save();if(variant%2){c.translate(W,0);c.scale(-1,1);}
   c.drawImage(inkImage.image,inkImage.image.width*sourceStart,0,inkImage.image.width*(sourceEnd-sourceStart),inkImage.image.height,0,0,W,H);c.restore();
   const cutout=c.getImageData(0,0,W,H);
   for(let i=0;i<cutout.data.length;i+=4){const l=(cutout.data[i]+cutout.data[i+1]+cutout.data[i+2])/3,t=Math.max(0,Math.min(1,(162-l)/66));cutout.data[i]=52;cutout.data[i+1]=59;cutout.data[i+2]=55;cutout.data[i+3]=Math.round(255*t*t*(3-2*t));}
   c.putImageData(cutout,0,0);
   const map=new THREE.CanvasTexture(mask);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
   const positions=[],uv=[];
   function project(u,v){
    const f=Math.max(0,Math.min(1,u))*(path.length-1),i=Math.min(path.length-2,Math.floor(f)),t=f-i,a=path[i],b=path[i+1],dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz)||1;
    const base=(a.base||.035)+((b.base||.035)-(a.base||.035))*t;
    return [a.x+dx*t-dz/L*.017,base+v*(a.h+(b.h-a.h)*t-base),a.z+dz*t+dx/L*.017];
   }
   for(let i=0;i<path.length-1;i++){
    const u=i/(path.length-1),v=(i+1)/(path.length-1);
    for(const [x,y]of [[u,0],[v,0],[u,1],[v,0],[v,1],[u,1]]){positions.push(...project(x,y));uv.push(x,y);}
   }
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
   const material=new THREE.MeshStandardMaterial({map,transparent:true,alphaTest:.2,depthWrite:false,side:THREE.DoubleSide,roughness:.88});
   const mesh=new THREE.Mesh(geo,material);mesh.name='Source-derived ink cutout on offset curved surface';mesh.castShadow=true;
   mesh.customDepthMaterial=new THREE.MeshDepthMaterial({map,alphaTest:.2,depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});
   mesh.userData.interpretation='Source-derived scenographic ink on a thin offset curved surface; not a structural frame or an additional original artwork.';g.add(mesh);
  }
  pendingInk.length=0;
 }
 function artwork(g,o,bay){
  if(!o?.modelSpec||o.hidden)return;const s=o.modelSpec,assembly=new THREE.Group(),cy=s.height>1.7?1.27:1.36;
  assembly.position.set(bay.x,0,bay.z);assembly.rotation.y=bay.rotation;assembly.name=o.id;assembly.userData={objectId:o.id,scenographyArtwork:true};g.add(assembly);
  // Original picture dimensions are retained, never stretched to match an AI-invented frame.
  const border=s.width>1.3?.16:.22;box(assembly,s.width+border,s.height+border,.048,0,cy,.023,frameMaterial);box(assembly,s.width+border-.028,s.height+border-.028,.015,0,cy,.054,matBoard);
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(s.width,s.height),new THREE.MeshBasicMaterial({map:texture(o.assets?.find(a=>a.id===s.frontAssetId)?.url||o.imageUrl),toneMapped:false}));mesh.position.set(0,cy,.065);mesh.name='Original documented artwork face';assembly.add(mesh);
  const light=new THREE.SpotLight(0xffdfb3,3.5,3.3,Math.PI*.35,1,2);light.position.set(0,2.43,.62);light.target.position.set(0,1.25,0);assembly.add(light,light.target);stats.visibleObjects++;
 }
 for(const [index,m]of layer.modules.entries()){
  const g=new THREE.Group();g.name=m.id;g.position.set(m.x,0,m.z);g.rotation.y=m.rotation*Math.PI/180;g.userData={scenographyModule:m.id,assumed:true,kind:m.kind||'gallery-mountain'};group.add(g);
  const d=mountainDesign(m),reference=d.profile==='reference-layered-4',maps=d.scrims.map((_,j)=>clothMap(index*2+j,false,reference));
  const body=d.kind==='low-island'?new THREE.MeshStandardMaterial({map:clothMap(index*2+20,true,reference),color:0xe2ddce,roughness:.9,side:THREE.DoubleSide}):paper;
  wallVolume(g,d.solid,d.thickness,body,d.kind==='low-island'?'Continuous low landscape ridge':'Continuous thick curved mountain wall');
  wallVolume(g,d.solid.map(p=>({...p,h:reference?.035:.065})),d.thickness+(reference?.025:.12),paper,'Recessed sculptural wall foot');
  if(reference){let run=[];for(const p of d.solid){if(p.base){if(run.length>1)line(g,run,.012);run=[];}else run.push(new THREE.Vector3(p.x,.020,p.z));}if(run.length>1)line(g,run,.012);}
  d.scrims.forEach((path,j)=>{veil(g,path,maps[j],reference?(j?.72:.88):(j?.66:.82),reference);if(j===0){if(reference)inkGestures(g,path,index,d.kind==='low-island');else pendingInk.push({g,path,low:d.kind==='low-island',variant:index});}});
  if(d.seat){
   const s=d.seat,outline=seatOutline(s),curve=new THREE.CatmullRomCurve3(outline.map(p=>new THREE.Vector3(p.x,0,p.z)),true,'centripetal'),shape=new THREE.Shape();
   const rounded=curve.getPoints(96);shape.moveTo(rounded[0].x,-rounded[0].z);for(const p of rounded.slice(1))shape.lineTo(p.x,-p.z);shape.closePath();
   const seat=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:s.height-.035,bevelEnabled:true,bevelSize:.025,bevelThickness:.017,bevelSegments:4}),new THREE.MeshStandardMaterial({color:0x48483f,roughness:.96}));seat.rotation.x=-Math.PI/2;seat.position.y=.018;seat.name='Solid kidney-shaped integrated charcoal bench';seat.castShadow=true;seat.receiveShadow=true;g.add(seat);
  }
  for(const [i,id]of m.artworkIds.entries()){
   const bay=d.bays[i];if(!bay)continue;
   if(i>1){if(reference&&d.inserts?.[i-2])wallVolume(g,d.inserts[i-2],.10,paper,'Outward-facing rear original-work bay');else{const inset=new THREE.Group();inset.position.set(bay.x,0,bay.z);inset.rotation.y=bay.rotation;g.add(inset);box(inset,1.16,2.31,.10,0,1.155,-.06,paper);}}
   artwork(g,byId.get(id),bay);
  }stats.moduleCount++;
 }
 const update=()=>clothMaps.forEach(paintCloth);update();let checks=0;
 const refresh=setInterval(()=>{if(!group.parent||checks++>70){clearInterval(refresh);return;}if(colorImage?.image&&inkImage?.image){update();addDocumentedInk();ready=true;clearInterval(refresh);}},100);
 group.userData.dispose=()=>clearInterval(refresh);group.userData.getStatus=()=>({version:WALKIN_DESIGN_VERSION,ready,artworks:stats.visibleObjects,modules:stats.moduleCount});
 return stats;
}
