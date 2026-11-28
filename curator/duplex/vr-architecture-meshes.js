import * as THREE from '/vendor/three.module.js';

const fixed=mesh=>{mesh.userData.fixed=true;return mesh;};
function block(parent,w,h,d,x,y,z,material,name){
  const m=fixed(new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material));m.position.set(x,y,z);m.name=name||'';m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
}
function rod(parent,from,to,r,material,name){
  const a=new THREE.Vector3(...from),b=new THREE.Vector3(...to),delta=b.clone().sub(a);
  const m=fixed(new THREE.Mesh(new THREE.CylinderGeometry(r,r,delta.length(),6),material));
  m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());m.name=name||'';parent.add(m);return m;
}
function outline(o){
  const s=new THREE.Shape(),w=o.to-o.from,c=(o.from+o.to)/2;
  if(o.kind==='round-window'){s.absellipse(c,(o.bottom+o.top)/2,w/2,(o.top-o.bottom)/2,0,Math.PI*2,false,0);return s;}
  s.moveTo(o.from,o.bottom);s.lineTo(o.from,o.kind==='arched-window'?o.top-w/2:o.top);
  if(o.kind==='arched-window')s.absarc(c,o.top-w/2,w/2,Math.PI,0,true);else s.lineTo(o.to,o.top);
  s.lineTo(o.to,o.bottom);s.closePath();return s;
}
function frameCurve(parent,points,r,material,name){
  const m=fixed(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),points.length*2,r,6,false),material));m.name=name;parent.add(m);
}

export function observedSurface(kind){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
  const c=canvas.getContext('2d');let seed=94381;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  c.fillStyle=kind==='wood'?'#b1a38d':'#cecbbf';c.fillRect(0,0,1024,1024);
  if(kind==='wood'){
    for(let x=0;x<1024;x+=85){c.fillStyle=`rgba(75,57,35,${.025+rand()*.08})`;c.fillRect(x,0,83,1024);c.strokeStyle='rgba(65,52,37,.22)';c.lineWidth=1;c.strokeRect(x,0,85,1024);
      for(let i=0;i<80;i++){c.strokeStyle=`rgba(72,55,34,${rand()*.1})`;c.beginPath();const xx=x+rand()*83;c.moveTo(xx,0);c.bezierCurveTo(xx+4,320,xx-5,690,xx,1024);c.stroke();}}
  }else{
    for(let i=0;i<1400;i++){const x=rand()*1024,y=rand()*1024,r=rand()*65+4;c.fillStyle=`rgba(78,78,68,${rand()*.035})`;c.beginPath();c.ellipse(x,y,r,r*(.25+rand()),rand()*Math.PI,0,Math.PI*2);c.fill();}
    for(let i=0;i<22000;i++){c.fillStyle=rand()>.5?'rgba(245,243,230,.08)':'rgba(70,71,65,.06)';c.fillRect(rand()*1024,rand()*1024,rand()*3+1,rand()*2+1);}
    c.strokeStyle='rgba(74,75,68,.2)';c.lineWidth=1.5;c.strokeRect(0,0,1024,1024);
  }
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.repeat.set(kind==='wood'?.22:.24,kind==='wood'?.22:.24);return map;
}

export function addHistoricOpening(parent,o,wall,materials){
  const width=o.to-o.from,c=(o.from+o.to)/2,wood=materials.frame,z=.015;
  if(o.kind==='door'){
    for(const x of [o.from,o.to])block(parent,.12,o.top,.18,x,o.top/2,0,wood,'Timber door jamb');
    block(parent,width+.2,.14,.18,c,o.top,0,wood,'Timber portal lintel');return;
  }
  const shape=outline(o),points=shape.getPoints(64).map(p=>new THREE.Vector3(p.x,p.y,z));
  // Frame rings reach BOTH wall faces. A hairline at wall mid-depth would
  // disappear behind the thick white jamb when seen from an oblique angle.
  for(const face of [-1,1])frameCurve(parent,points.map(p=>new THREE.Vector3(p.x,p.y,face*(wall.thickness/2+.01))),.055,wood,'Deep red timber window surround');
  const glass=fixed(new THREE.Mesh(new THREE.ShapeGeometry(shape,48),materials.glass));glass.position.z=-.018;glass.name='Pale daylight glazing';parent.add(glass);
  // Thin painted white reveal outside the timber frame, not an arched wall.
  const reveal=points.map(p=>new THREE.Vector3(c+(p.x-c)*1.045,(o.bottom+o.top)/2+(p.y-(o.bottom+o.top)/2)*1.045,-.025));
  for(const face of [-1,1])frameCurve(parent,reveal.map(p=>new THREE.Vector3(p.x,p.y,face*(wall.thickness/2-.005))),.045,materials.wall,'White masonry window reveal');
  if(o.kind==='round-window'){
    const rx=width/2*.86,ry=(o.top-o.bottom)/2*.86,cy=(o.top+o.bottom)/2;
    for(const s of [-1,1])rod(parent,[c-rx*.707,cy-s*ry*.707,.025],[c+rx*.707,cy+s*ry*.707,.025],.021,wood,'Round window diagonal glazing bars');
    return;
  }
  const cap=x=>o.kind==='arched-window'?o.top-width/2+Math.sqrt(Math.max(0,width*width/4-(x-c)**2)):o.top;
  for(let i=1;i<4;i++){const x=o.from+width*i/4;block(parent,.048,cap(x)-o.bottom,wall.thickness+.035,x,(cap(x)+o.bottom)/2,z,wood,'Four-leaf timber mullion');}
  for(let i=1;i<7;i++){
    const y=o.bottom+(o.top-o.bottom)*i/7;
    let half=width/2-.05;if(o.kind==='arched-window'&&y>o.top-width/2)half=Math.sqrt(Math.max(0,width*width/4-(y-(o.top-width/2))**2))-.04;
    if(half>0)block(parent,half*2,.018,.045,c,y,.03,wood,'Fine horizontal glazing bar');
  }
  // Distinctive interlaced diamonds in the two middle casements.
  for(const x of [c-width/8,c+width/8])for(const t of [.39,.58]){
    const y=o.bottom+(o.top-o.bottom)*t,rx=width*.105,ry=(o.top-o.bottom)*.16;
    const q=[[x-rx,y,.052],[x,y+ry,.052],[x+rx,y,.052],[x,y-ry,.052],[x-rx,y,.052]];
    for(let j=1;j<q.length;j++)rod(parent,q[j-1],q[j],.016,wood,'Diamond glazing bar');
  }
  block(parent,width+.22,.055,wall.thickness+.23,c,o.bottom-.025,0,wood,'Projecting timber sill');
}

export function addWallSkirting(parent,wall,materials){
  const length=Math.hypot(wall.to[0]-wall.from[0],wall.to[1]-wall.from[1]);let cursor=0;
  for(const o of [...wall.openings.filter(o=>o.kind==='door'),{from:length,to:length}].sort((a,b)=>a.from-b.from)){
    if(o.from>cursor){const mid=(cursor+o.from)/2;
      block(parent,o.from-cursor,.15,wall.thickness+.045,mid,.075,0,materials.wall,'White skirting');
      block(parent,o.from-cursor,.028,wall.thickness+.07,mid,.16,0,materials.wall,'Skirting moulding');}
    cursor=o.to;
  }
}

export function buildVrServices(parent,geometry,materials){
  const {hallWidth:w,hallDepth:d}=geometry.dimensions,p=geometry.parameters,roof=geometry.roof;
  const ceiling=new THREE.Group();ceiling.name='VR overhead roof and exposed services';parent.add(ceiling);
  block(ceiling,w,.12,d,w/2,roof+.06,d/2,materials.wall,'White ceiling plane');
  const metal=new THREE.MeshStandardMaterial({color:0xb8b9b4,metalness:.55,roughness:.6});
  const black=new THREE.MeshStandardMaterial({color:0x292b29,roughness:.8});
  const lamp=new THREE.MeshStandardMaterial({color:0xfffdf2,emissive:0xfff7dc,emissiveIntensity:.65,roughness:.65});
  const edge=geometry.architectureDetails.westGalleryEdge;
  for(let i=0;i<5;i++){
    const disc=fixed(new THREE.Mesh(new THREE.CylinderGeometry(.19,.19,.05,24),lamp));disc.position.set(edge/2,roof-.19,d*(.1+i*.2));disc.name='Round upper-gallery ceiling light';ceiling.add(disc);
  }
  for(let i=0;i<5;i++){
    const z=d*(.08+i*.21);block(ceiling,w,.38,.45,w/2,roof-.19,z,materials.structure,'Transverse ceiling beam');
  }
  for(const f of [.49,.54,.58]){
    const x=w*f;rod(ceiling,[x,roof-.61,.2],[x,roof-.61,d-.2],.045,metal,'Exposed longitudinal pipe');
    for(let i=0;i<6;i++)block(ceiling,.15,.035,.16,x,roof-.66,.5+i*(d-1)/5,metal,'Pipe support');
  }
  for(const f of [.32,.60,.86])for(let i=0;i<4;i++){
    const x=w*f,z=d*(.13+i*.24),y=roof-.82;
    block(ceiling,.22,.075,1.28,x,y,z,materials.wall,'Suspended linear lamp housing');
    block(ceiling,.17,.018,1.18,x,y-.045,z,lamp,'Linear lamp diffuser');
    for(const s of [-.43,.43])rod(ceiling,[x,roof-.2,z+s],[x,y,z+s],.006,metal,'Lamp suspension');
    if(f===.60){
      block(ceiling,.65,.19,1.35,x+.55,y+.06,z,materials.wall,'Ceiling fan-coil unit');
      block(ceiling,.28,.025,1.25,x+.7,y-.048,z,black,'Fan-coil return slot');
      for(let k=0;k<7;k++)block(ceiling,.24,.018,.025,x+.45,y-.055,z-.55+k*.18,metal,'Fan-coil louvre');
    }
  }
  // Lower soffit services under the observed west gallery, retained in eye mode.
  const underside=new THREE.Group();underside.name='Gallery underside services';parent.add(underside);
  for(const x of [edge-.3,edge-.48])rod(underside,[x,p.upperElevation-.55,.2],[x,p.upperElevation-.55,d-.2],.035,metal,'Gallery underside conduit');
  for(let i=0;i<4;i++)block(underside,.16,.05,1.1,edge-.85,p.upperElevation-.62,d*(.14+i*.24),lamp,'Gallery underside strip light');
  return {ceiling,underside};
}
