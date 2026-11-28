import * as THREE from '/vendor/three.module.js';
import {GLTFLoader} from '/vendor/addons/loaders/GLTFLoader.js';
import {addExhibitionViewers} from './exhibition-viewers.js';
import {exhibitionFlowPaths,flowArrows,WALL_RELIEF_DEPTH} from './temporary-exhibition.js';
const ink='#34566D';
function paper(text,sub,color='#F6F3EB',graphic=''){
 const c=document.createElement('canvas');c.width=1536;c.height=1024;const x=c.getContext('2d');
 x.fillStyle=color;x.fillRect(0,0,c.width,c.height);x.fillStyle=ink;x.font='600 100px system-ui';x.fillText(text,90,220);x.font='36px system-ui';x.fillText(sub,94,300);
 x.lineWidth=6;x.strokeStyle='#AFC5D1';x.beginPath();x.moveTo(60,760);x.bezierCurveTo(340,580,420,870,760,700);x.bezierCurveTo(1020,500,1170,830,1480,600);x.stroke();
 if(graphic==='sun'){x.fillStyle='#D8BE7E';x.beginPath();x.arc(1230,190,90,0,Math.PI*2);x.fill();}
 if(graphic==='windows'){for(let i=0;i<32;i++){x.fillStyle=i%3?'#CFDCE2':'#D8BE7E';x.fillRect(100+i%8*170,430+Math.floor(i/8)*115,95,76);}}
 if(graphic==='boats'){for(let i=0;i<7;i++){const a=100+i*195,b=700+(i%2)*60;x.fillStyle=['#93AFBF','#D7AE8B','#B9B49D'][i%3];x.beginPath();x.moveTo(a,b);x.lineTo(a+120,b);x.lineTo(a+75,b+40);x.closePath();x.fill();x.beginPath();x.moveTo(a+65,b-100);x.lineTo(a+65,b-8);x.lineTo(a+120,b-8);x.closePath();x.fill();}}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
function headingTexture(title,subtitle,color,width,height){
 const c=document.createElement('canvas');c.width=2048;c.height=Math.round(c.width*height/width);const x=c.getContext('2d'),h=c.height;
 x.fillStyle=color;x.fillRect(0,0,c.width,h);x.fillStyle=ink;x.textBaseline='top';x.font=`600 ${Math.round(h*.29)}px system-ui`;x.fillText(title,45,h*.12);x.font=`${Math.round(h*.14)}px system-ui`;x.fillText(subtitle,48,h*.53);
 x.strokeStyle='#B9CDD7';x.lineWidth=2;x.beginPath();x.moveTo(45,h*.85);x.bezierCurveTo(520,h*.67,700,h*.99,1100,h*.8);x.bezierCurveTo(1500,h*.64,1700,h*.92,2000,h*.72);x.stroke();const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
function brandTexture(brand,width,height){
 const c=document.createElement('canvas');c.width=2400;c.height=Math.round(c.width*height/width);const x=c.getContext('2d'),W=c.width,H=c.height;
 x.fillStyle='#F6F3EB';x.fillRect(0,0,W,H);
 // Restrained layered landscape: the negative space is also the group-photo background.
 const wave=(y,color,amp)=>{x.fillStyle=color;x.beginPath();x.moveTo(0,H);x.lineTo(0,y);x.bezierCurveTo(W*.22,y-amp,W*.28,y+amp,W*.52,y);x.bezierCurveTo(W*.72,y-amp,W*.82,y+amp,W,y-amp*.4);x.lineTo(W,H);x.closePath();x.fill();};
 wave(H*.83,'#DDE7EC',H*.10);wave(H*.91,'#B6CAD4',H*.05);wave(H*.97,'#8FAEBF',H*.03);
 if(!brand.logoUrl){x.fillStyle='#D8BE7E';x.beginPath();x.arc(W*.88,H*.25,H*.09,0,Math.PI*2);x.fill();}
 x.fillStyle='#34566D';x.textBaseline='top';x.font=`600 ${H*.065}px system-ui`;x.fillText(brand.mother,W*.055,H*.045);
 x.font=`600 ${H*.13}px system-ui`;x.fillText(brand.title,W*.055,H*.14);
 x.font=`${H*.032}px system-ui`;x.fillText(brand.english,W*.06,H*.48);
 x.font=`500 ${H*.045}px system-ui`;x.fillText(brand.event,W*.06,H*.29);
 x.font=`${H*.035}px system-ui`;x.fillText(brand.occasion,W*.06,H*.365);x.fillText(brand.tagline,W*.06,H*.57);
 x.fillStyle='#506D7D';x.font=`${H*.026}px system-ui`;x.fillText(brand.creditLine,W*.06,H*.74);
 for(const [i,role]of ['主办单位','承办单位','支持单位'].entries()){const a=W*(.62+i*.115),b=H*.66;x.strokeStyle='#B9CDD7';x.lineWidth=2;x.strokeRect(a,b,W*.10,H*.09);x.fillStyle='#506D7D';x.font=`${H*.026}px system-ui`;x.fillText(role,a+16,b+H*.015);x.font=`${H*.018}px system-ui`;x.fillText('署名待确认',a+16,b+H*.055);}
 // Two shared harbours; original authored shapes, not copied reference illustrations.
 x.strokeStyle='#678A9F';x.lineWidth=4;for(let i=0;i<6;i++){const a=W*(.56+i*.055),b=H*(.82-.02*(i%3));x.strokeRect(a,b,W*.035,H*.11);}
 const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;if(brand.logoUrl){const image=new Image();image.onload=()=>{x.drawImage(image,W*.82,H*.04,H*.25,H*.25);map.needsUpdate=true;};image.src=brand.logoUrl;}return map;
}
function plane(parent,w,h,x,y,z,map,rotation=0){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide,toneMapped:false}));m.position.set(x,y,z);m.rotation.y=rotation;parent.add(m);return m;}
function block(parent,w,h,d,x,y,z,color){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.86}));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
const muralPalettes = {
 'mural-heritage': ['#537D99','#91B1C5','#CFDFE7','#294B61'],
 'mural-guardians': ['#BD8752','#DBB487','#EFDEC7','#62442D'],
 'mural-futures': ['#5C8A80','#9BBDB0','#D5E6DB','#2F574B'],
 'mural-scroll': ['#82758B','#B3A5BA','#E8DFE9','#51445D'],
 'mural-atmosphere': ['#79928E','#A8BBB6','#D1DCD5','#4D6863'],
};

const muralEnglish = {
 'mural-heritage': ['Heritage We Share', 'A Treasure from Home'],
 'mural-guardians': ['Guiding Lights', 'Thank You to Those Who Keep Us Safe'],
 'mural-futures': ['Sailing Together', 'Set Your Wish Afloat'],
 'mural-scroll': ['Under the Same Mountains and Seas', 'Add Your Mark'],
};

const muralPrints = {
 'mural-heritage':'heritage',
 'mural-guardians':'guardians',
 'mural-futures':'futures',
 'mural-scroll':'scroll',
 'mural-atmosphere':'futures',
};

function muralTexture(wall,relief=false) {
 const canvas=document.createElement('canvas');
 canvas.width=2048;canvas.height=Math.round(canvas.width*wall.height/wall.width);
 const ctx=canvas.getContext('2d'), W=canvas.width,H=canvas.height;
 const [deep,mid,pale,ink]=muralPalettes[wall.graphic];
 const scroll=wall.graphic==='mural-scroll';
 function paint(printImage){
 ctx.setTransform(W/100,0,0,H/100,0,0);
 ctx.fillStyle='#F6F3EB';ctx.fillRect(0,0,100,100);
 if(printImage){
  ctx.globalAlpha=wall.graphic==='mural-atmosphere'?.63:.86;
  ctx.drawImage(printImage,0,0,100,100);
  ctx.globalAlpha=1;
 }
 const ridge=(color,start,curves)=>{
   ctx.beginPath();ctx.moveTo(0,start);
   for(const curve of curves)ctx.bezierCurveTo(...curve);
   ctx.lineTo(100,100);ctx.lineTo(0,100);ctx.closePath();ctx.fillStyle=color;ctx.fill();
 };
 if(!relief){
  ridge(pale,40,[[8,31,13,56,23,71],[43,94,61,86,72,78],[84,72,92,47,100,38]]);
  ridge(mid,80,[[12,62,21,95,37,92],[58,88,66,76,79,84],[89,89,96,72,100,71]]);
  ridge(deep,94,[[12,95,18,84,29,91],[49,104,68,86,82,94],[89,101,96,89,100,87]]);
 }
 if(!printImage){
  ctx.globalAlpha=.42;ctx.fillStyle=pale;ctx.beginPath();ctx.moveTo(70,38);
  ctx.bezierCurveTo(80,37,82,24,87,28);ctx.bezierCurveTo(94,33,94,21,100,24);
  ctx.lineTo(100,41);ctx.bezierCurveTo(89,44,79,42,70,38);ctx.fill();ctx.globalAlpha=1;
 }
 ctx.setTransform(1,0,0,1,0,0);
 let seed=23871;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let n=0;n<39000;n++){ctx.fillStyle=n%2?'#473E2F0A':'#FFFFFF29';ctx.fillRect(rand()*W,rand()*H,1+rand()*4,1+rand()*2);}
 ctx.setTransform(W/100,0,0,W/100,0,0);
 const unitH=H*100/W;
 const x=wall.curve?(wall.graphic==='mural-heritage'?38:26):scroll?10:8;
 ctx.fillStyle=ink;ctx.textBaseline='top';
 if(muralEnglish[wall.graphic]){
  const [englishTitle,englishSubtitle]=muralEnglish[wall.graphic];
  const [chineseSubtitle]=wall.subtitle.split(' / ');
  const sizes=relief?[.102,.052,.040,.033].map(r=>r*unitH):[5.5,2.7,1.85,1.65];
  ctx.font=`700 ${sizes[0]}px "PingFang SC", "Noto Sans CJK SC", sans-serif`;
  ctx.fillText(wall.title,x,unitH*.045,74);
  ctx.font=`650 ${sizes[1]}px system-ui, sans-serif`;
  ctx.fillText(englishTitle,x,unitH*.158,74);
  ctx.font=`500 ${sizes[2]}px "PingFang SC", sans-serif`;
  ctx.fillText(chineseSubtitle,x,unitH*.223,74);
  ctx.font=`500 ${sizes[3]}px system-ui, sans-serif`;
  ctx.fillText(englishSubtitle,x,unitH*.273,74);
 }
 if(printImage)return;
 // Each chapter carries a distinct hand-drawn motif within the coloured margin.
 ctx.translate(88,unitH*.21);
 ctx.strokeStyle=deep;ctx.fillStyle=deep;ctx.lineWidth=.16;
 if(wall.graphic==='mural-guardians'){
  for(const [dx,dy] of [[-4,1],[0,-1],[4,2]]){
   ctx.strokeRect(dx,dy,2,2.6);ctx.fillRect(dx+.28,dy+.3,1.44,1.85);
   ctx.beginPath();ctx.moveTo(dx+1,dy);ctx.lineTo(dx+1,dy+2.6);ctx.stroke();
  }
 }else if(wall.graphic==='mural-heritage'){
  ctx.fillStyle='#D6AC65';ctx.beginPath();ctx.arc(1,-1,1.45,0,2*Math.PI);ctx.fill();
  ctx.beginPath();ctx.moveTo(-8,3);ctx.lineTo(-4,.4);ctx.lineTo(-1,2.3);ctx.lineTo(3,.6);ctx.lineTo(7,2.7);ctx.stroke();
 }else{
  for(const dx of wall.graphic==='mural-scroll'?[-5,0,5]:[-3,2]){
   ctx.beginPath();ctx.moveTo(dx,2.8);ctx.lineTo(dx+3,2.8);ctx.lineTo(dx+1,3.6);ctx.closePath();ctx.fill();
   ctx.beginPath();ctx.moveTo(dx+1.3,2.4);ctx.lineTo(dx+1.3,-.7);ctx.lineTo(dx+2.85,2.35);ctx.closePath();ctx.stroke();
  }
 }
 }
 paint();
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
 if(relief){
  map.userData.ready=new Promise(resolve=>{
   const print=new Image();
   print.onload=()=>{paint(print);map.needsUpdate=true;resolve(true);};
   print.onerror=()=>resolve(false);
   print.src=new URL(`./finishes/${muralPrints[wall.graphic]}.webp`,import.meta.url).href;
  });
 }
 return map;
}

function addMural(group,shape,wall){
 const geometry=new THREE.ShapeGeometry(shape,24), position=geometry.attributes.position, uv=geometry.attributes.uv;
 for(let i=0;i<position.count;i++)uv.setXY(i,position.getX(i)/wall.width+.5,position.getY(i)/wall.height);
 const material=new THREE.MeshBasicMaterial({map:muralTexture(wall),toneMapped:false});
 const face=new THREE.Mesh(geometry,material);
 face.position.z=wall.depth/2+.001;
 group.add(face);
}

function addLayeredWall(group,wall){
 const angle=wall.rotation*Math.PI/180;
 const points=wall.curve||[-.5,.5].map(end=>({
  x:wall.x+end*wall.width*Math.cos(angle),z:wall.z-end*wall.width*Math.sin(angle),
 }));
 // Arclength keeps the printed paper texture undistorted through curved sections.
 let length=0;
 const samples=points.map((p,i)=>{
  const prev=points[Math.max(0,i-1)],next=points[Math.min(i+1,points.length-1)];
  const dx=next.x-prev.x,dz=next.z-prev.z,span=Math.hypot(dx,dz);
  length+=Math.hypot(p.x-prev.x,p.z-prev.z);
  return {...p,nx:-dz/span,nz:dx/span,distance:length};
 });
 const material=color=>new THREE.MeshStandardMaterial({color,roughness:.91,side:THREE.DoubleSide});
 function surface(back,front,height,inside,face,base=0){
  const vertices=[],uvs=[],indices=[];
  const geo=new THREE.BufferGeometry();
  function band(a,b,from,to,slot){
   const start=indices.length;
   samples.forEach((p,i)=>{
    const k=vertices.length/3;
    const u=p.distance/length,y=height(u);
    for(const [offset,h] of [[a,from*y],[b,to*y]])vertices.push(p.x+offset*p.nx,base+h,p.z+offset*p.nz);
    uvs.push(u,0,u,1);
    if(i)indices.push(k-2,k,k-1,k-1,k,k+1);
   });
   geo.addGroup(start,indices.length-start,slot);
  }
  band(front,front,0,1,1);
  band(back,back,0,1,0);
  band(back,front,1,1,0);
  for(const p of [samples[0],samples.at(-1)]){
   const k=vertices.length/3,start=indices.length,y=height(p.distance/length);
   for(const [offset,h] of [[back,0],[front,0],[back,y],[front,y]])vertices.push(p.x+offset*p.nx,base+h,p.z+offset*p.nz);
   uvs.push(0,0,1,0,0,1,1,1);indices.push(k,k+1,k+2,k+2,k+1,k+3);geo.addGroup(start,6,0);
  }
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,[inside,face]);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
 }
 const half=wall.depth/2;
 const shell=material(wall.color);
 const print=new THREE.MeshStandardMaterial({map:muralTexture({...wall,width:length},true),roughness:.96,side:THREE.DoubleSide});
 surface(-half,half,()=>wall.height,shell,print);
 const trim=material('#C0A47F');
 surface(-half-.002,half+.002,()=>.012,trim,trim,wall.height-.006);
 const [deep,mid,pale]=muralPalettes[wall.graphic];
 const edge=material('#DAD0B9');
 const rise=wall.graphic==='mural-atmosphere'?1.85:1;
 for(const [i,color] of [pale,mid,deep].entries()){
  const front=half+(i+1)*WALL_RELIEF_DEPTH/3;
  const height=t=>rise*([.48,.31,.16][i]+(.095-.012*i)*Math.sin((t*(2.4+i*.24)+.27*i)*2*Math.PI)+.035*Math.sin(t*29+i*2));
  surface(half,front,height,edge,material(color));
 }
 return print.map.userData.ready;
}
export function buildTemporaryExhibition(parent,layer,parameters){
 const group=new THREE.Group();group.name='5330 / demountable exhibition';parent.add(group);if(!layer?.enabled)return group;
 const finishes=[];
 for(const w of layer.walls){
  if(muralPalettes[w.graphic]&&(w.curve||layer.walls.some(wall=>wall.curve))){
   const a=new THREE.Group();a.name=w.id;group.add(a);finishes.push(addLayeredWall(a,w));continue;
  }
  const a=new THREE.Group();a.name=w.id;a.position.set(w.x,0,w.z);a.rotation.y=w.rotation*Math.PI/180;group.add(a);
  // Rounded top-right corner; the display surface remains flat and legible.
  const s=new THREE.Shape(),l=-w.width/2,r=w.width/2,h=w.height,R=Math.min(.48,w.width*.15);
  s.moveTo(l,0);s.lineTo(r,0);s.lineTo(r,h-R);s.quadraticCurveTo(r,h,r-R,h);s.lineTo(l,h);s.closePath();
  const mesh=new THREE.Mesh(new THREE.ExtrudeGeometry(s,{depth:w.depth,bevelEnabled:false,steps:1,curveSegments:18}),new THREE.MeshStandardMaterial({color:w.color,roughness:.9}));mesh.position.z=-w.depth/2;mesh.castShadow=true;mesh.receiveShadow=true;a.add(mesh);
  // A narrow return provides a visibly freestanding folded-wall proposal.
  block(a,.12,w.height,.62,l+.06,w.height/2,-.23,w.color);
  const mural=Boolean(muralPalettes[w.graphic]);
  if(mural)addMural(a,s,w);
  else block(a,Math.min(.46,w.width*.12),w.height-.12,.012,l+.26,(w.height-.12)/2,w.depth/2+.008,w.accent);
  if(w.graphic==='brand'&&layer.brand){plane(a,w.width-.12,w.height-.10,0,w.height/2,w.depth/2+.025,brandTexture(layer.brand,w.width-.12,w.height-.10));}
  else if(!mural)plane(a,Math.max(.4,w.width-.8),.52,.25,w.height-.37,w.depth/2+.02,headingTexture(w.title,w.subtitle,w.color,Math.max(.4,w.width-.8),.52));
  if(w.graphic==='brand')for(const [index,color]of ['#C8D9E1','#A4BECF'].entries()){
    const shape=new THREE.Shape(),left=-w.width/2+.06,right=w.width/2-.06,y=index? .22:.43;
    shape.moveTo(left,0);shape.lineTo(left,y);shape.bezierCurveTo(left+w.width*.23,y+.15,left+w.width*.35,y-.12,left+w.width*.54,y);shape.bezierCurveTo(left+w.width*.72,y+.12,right-w.width*.12,y-.12,right,y+.04);shape.lineTo(right,0);shape.closePath();
    const wave=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:.018,bevelEnabled:false,curveSegments:24}),new THREE.MeshStandardMaterial({color,roughness:.9}));wave.position.z=w.depth/2+.04+index*.025;a.add(wave);
  }
  if(w.graphic==='windows')plane(a,.7,1.3,-w.width/2+.8,1.15,w.depth/2+.025,paper('','','#E8EEF0','windows'));
  if(w.graphic==='prologue'||w.graphic==='projection')plane(a,w.width-.75,w.height-1.0,.18,(w.height-1.0)/2+.22,w.depth/2+.025,paper(w.graphic==='projection'?'童一片山海':'一九九七 · 一页',w.graphic==='projection'?'接一笔 · 让你的船驶进长卷':'2027 · 我们留下自己的一页',w.graphic==='projection'?'#DDE8EC':'#F0E8D8',w.graphic==='projection'?'boats':'sun'));
 }
 group.userData.finishesReady=Promise.all(finishes);
 if(layer.modelAsset){
  const asset=layer.modelAsset,wall=layer.walls.find(w=>w.id===asset.wallId),fallback=group.getObjectByName(asset.wallId);
  if(wall){const imported=new THREE.Group();imported.name='Imported textured brandwall';imported.position.set(wall.x,0,wall.z);imported.rotation.y=wall.rotation*Math.PI/180;group.add(imported);
   group.userData.modelReady=new GLTFLoader().loadAsync(asset.url).then(result=>{if(group.parent!==parent)return;const scene=result.scene,b=new THREE.Box3().setFromObject(scene),size=b.getSize(new THREE.Vector3()),centre=b.getCenter(new THREE.Vector3());const fit=new THREE.Group();scene.position.set(-centre.x,-b.min.y,-centre.z);fit.add(scene);fit.scale.set(asset.width/size.x,asset.height/size.y,asset.depth/size.z);imported.add(fit);scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;for(const m of Array.isArray(o.material)?o.material:[o.material]){if(m.map)m.map.anisotropy=16;if(m.isMeshBasicMaterial)m.toneMapped=false;}}});if(fallback)fallback.visible=false;group.userData.importedModelLoaded=true;}).catch(e=>{group.userData.importedModelError=String(e);console.warn('Imported exhibition model could not load:',e);});
  }
 }
 for(const s of layer.stations){
  const a=new THREE.Group();a.position.set(s.x,0,s.z);a.rotation.y=s.rotation*Math.PI/180;group.add(a);
  block(a,s.width,.06,s.depth,0,s.height-.03,0,s.color);block(a,s.width-.18,s.height-.08,s.depth-.18,0,(s.height-.08)/2,0,'#E4DDD0');
  if(s.kind==='bench')continue;
  const top=new THREE.Mesh(new THREE.PlaneGeometry(s.width-.12,s.depth-.12),new THREE.MeshBasicMaterial({map:paper(s.title,s.subtitle,'#F6F3EB',s.kind==='stamp'?'sun':'boats'),toneMapped:false}));top.rotation.x=-Math.PI/2;top.position.y=s.height+.004;a.add(top);
  if(s.kind==='light'){plane(a,s.width-.10,1.05,0,s.height+.58,-s.depth/2+.04,paper('谢谢你','Light a window','#E8EEF0','windows'));}
  if(s.kind==='water')block(a,.48,.022,.28,.24,s.height+.015,0,'#C7D8DE');
  if(s.kind==='scan'){block(a,.43,.12,.35,s.width*.25,s.height+.06,0,'#7897A9');block(a,.38,.016,.3,s.width*.25,s.height+.13,0,'#DCE5E8');}
  if(s.kind==='stamp'){for(let j=0;j<4;j++){const cylinder=new THREE.Mesh(new THREE.CylinderGeometry(.035,.05,.10,16),new THREE.MeshStandardMaterial({color:'#7897A9'}));cylinder.position.set(-s.width*.30+j*.14,s.height+.06,0);a.add(cylinder);}}
 }
 if(layer.photoZone){const p=layer.photoZone;const corners=[[-p.width/2,-p.depth/2],[p.width/2,-p.depth/2],[p.width/2,p.depth/2],[-p.width/2,p.depth/2],[-p.width/2,-p.depth/2]].map(([x,z])=>new THREE.Vector3(p.x+x,.012,p.z+z));const outline=new THREE.Line(new THREE.BufferGeometry().setFromPoints(corners),new THREE.LineDashedMaterial({color:'#B1C3CC',dashSize:.15,gapSize:.15}));outline.computeLineDistances();outline.userData.temporaryRoute=true;group.add(outline);}
 for(const path of exhibitionFlowPaths(layer,parameters)){
  const points=path.points.map(p=>new THREE.Vector3(p.x,.025,p.z));
  const material=path.branch?new THREE.LineDashedMaterial({color:path.color,dashSize:.17,gapSize:.13}):new THREE.LineBasicMaterial({color:path.color});
  const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),material);if(path.branch)line.computeLineDistances();line.userData.temporaryRoute=true;group.add(line);
  for(const p of flowArrows(path.points,path.branch?1:1.6)){
   const shape=new THREE.Shape();shape.moveTo(0,.15);shape.lineTo(-.075,-.08);shape.lineTo(.075,-.08);shape.closePath();
   const m=new THREE.Mesh(new THREE.ShapeGeometry(shape),new THREE.MeshBasicMaterial({color:path.color,side:THREE.DoubleSide}));m.rotation.set(-Math.PI/2,0,Math.atan2(-p.dx,-p.dz));m.position.set(p.x,.04,p.z);m.userData.temporaryRoute=true;group.add(m);
  }
 }

 addExhibitionViewers(group,layer.viewers);
 return group;
}
