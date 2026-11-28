import * as THREE from 'three';
import { OrbitControls } from '/vendor/OrbitControls.js';
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export class CuratorViewer {
  constructor(container,onSelect,onWarning){
    this.container=container;this.onSelect=onSelect;this.mode='3d';this.meshes=[];
    try{
      this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});
      this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
      this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;container.append(this.renderer.domElement);
      this.world=new THREE.Scene();this.camera=new THREE.PerspectiveCamera(38,1,.1,400);
      this.controls=new OrbitControls(this.camera,this.renderer.domElement);this.controls.enableDamping=true;this.controls.maxPolarAngle=Math.PI*.48;this.controls.minDistance=2;this.controls.maxDistance=160;
      this.ambient=new THREE.HemisphereLight('#fff9e9','#777462',2);this.world.add(this.ambient);
      this.sun=new THREE.DirectionalLight('#fff2d7',3);this.sun.position.set(-10,25,-5);this.sun.castShadow=true;this.sun.shadow.mapSize.set(2048,2048);
      Object.assign(this.sun.shadow.camera,{left:-65,right:65,top:65,bottom:-65,far:180});this.sun.shadow.bias=-.0005;this.world.add(this.sun);
      this.raycaster=new THREE.Raycaster();this.pointer=new THREE.Vector2();
      this.renderer.domElement.addEventListener('pointerdown',e=>this.down=[e.clientX,e.clientY]);
      this.renderer.domElement.addEventListener('pointerup',e=>{if(!this.down||Math.hypot(e.clientX-this.down[0],e.clientY-this.down[1])>5)return;
        const b=this.renderer.domElement.getBoundingClientRect();this.pointer.set((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1);this.raycaster.setFromCamera(this.pointer,this.camera);const hit=this.raycaster.intersectObjects(this.meshes,false)[0];if(hit)onSelect(hit.object.userData.id);});
      this.renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();onWarning('The 3D view was interrupted. Reload to recover it; saved versions are retained.');});
      this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(container);
      this.renderer.setAnimationLoop(()=>{this.controls.update();this.renderer.render(this.world,this.camera);});
    }catch(e){this.renderer?.dispose();this.renderer=null;container.replaceChildren();onWarning('WebGL is unavailable. An editable 2D plan is shown instead.');}
  }
  resize(){if(!this.renderer)return;const w=this.container.clientWidth,h=this.container.clientHeight;if(!w||!h)return;this.renderer.setSize(w,h);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
  clear(){if(!this.group)return;this.group.traverse(o=>{o.geometry?.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material]){m?.map?.dispose();m?.dispose();}});this.world.remove(this.group);}
  box(w,h,d,x,z,color,y=h/2,opacity=1){const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.85,transparent:opacity<1,opacity}));mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;this.group.add(mesh);return mesh;}
  label(text,color='#363d2e',width=2.4){const canvas=document.createElement('canvas');canvas.width=640;canvas.height=128;const ctx=canvas.getContext('2d');ctx.fillStyle=color;ctx.font='500 36px Arial';ctx.textAlign='center';ctx.fillText(String(text).slice(0,45),320,70,600);const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map,transparent:true,depthTest:false}));sprite.scale.set(width,width/5,1);return sprite;}
  draw(data,selectedId,eventId,reset=false){this.data=data;this.selectedId=selectedId;this.eventId=eventId;if(!this.renderer){this.plan();return;}
    this.clear();this.group=new THREE.Group();this.world.add(this.group);this.meshes=[];
    const s=data.site,w=s.width,d=s.depth,h=s.height,light=data.presentation.lighting==='daylight';
    this.renderer.setClearColor(light?'#dcded4':'#272c25');this.renderer.toneMappingExposure=light?1.12:1;
    this.ambient.intensity=light?2.3:1.1;this.sun.intensity=light?3.2:2.8;this.sun.color.set(light?'#fff8eb':'#ffd696');
    this.box(w+.25,.2,d+.25,w/2,d/2,light?'#d0d1c6':'#383b31',-.14);
    this.box(w,.055,d,w/2,d/2,light?'#efeee3':'#756c53',-.025);
    const grid=new THREE.GridHelper(Math.max(w,d),Math.max(3,Math.ceil(Math.max(w,d))),light?'#c5c7b7':'#88836a',light?'#d2d4c5':'#81795e');grid.position.set(w/2,.01,d/2);grid.material.transparent=true;grid.material.opacity=.24;this.group.add(grid);
    const wall=(side,start,end)=>{if(end-start<.01)return;const length=end-start,mid=(start+end)/2;const color=light?'#f5f3ea':'#a99f83',opacity=['front','right'].includes(side)?.22:1;
      if(side==='front'||side==='back')this.box(length,h,.12,mid,side==='front'?-.065:d+.065,color,h/2,opacity);else this.box(.12,h,length,side==='left'?-.065:w+.065,mid,color,h/2,opacity);};
    for(const side of ['front','back','left','right']){if(s.openSides.includes(side))continue;const len=['front','back'].includes(side)?w:d;if(s.entry.side===side){wall(side,0,s.entry.position-s.entry.width/2);wall(side,s.entry.position+s.entry.width/2,len);}else wall(side,0,len);}
    for(const o of s.fixed){this.box(o.width,o.kind==='reserved'?.045:o.height,o.depth,o.x,o.z,light?'#999888':'#595c4b',o.kind==='reserved'?.03:o.height/2,o.kind==='reserved'?.45:.82);
      const label=this.label(o.label+(o.status==='unverified'?' · unverified':''),light?'#696d5f':'#c4c0ae',2.7);label.position.set(o.x,o.height+.25,o.z);this.group.add(label);}
    for(const o of data.objects){const selected=o.id===selectedId;const mesh=this.box(o.width,o.height,o.depth,o.x,o.z,o.color);mesh.rotation.y=o.yaw*Math.PI/180;mesh.userData.id=o.id;this.meshes.push(mesh);
      const edges=new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry),new THREE.LineBasicMaterial({color:selected?'#fff0b0':light?'#837c67':'#a99970',transparent:true,opacity:selected?1:.5}));mesh.add(edges);
      if(selected){const outline=new THREE.BoxHelper(mesh,light?'#8c7546':'#f2d092');this.group.add(outline);}
      if(o.kind!=='plinth'){
        const surface=new THREE.Mesh(new THREE.PlaneGeometry(o.width*.84,o.height*.72),new THREE.MeshStandardMaterial({color:o.kind==='screen'?'#293a33':light?'#f4f0df':'#e2d7b8',side:THREE.DoubleSide,roughness:.95,emissive:o.kind==='screen'?'#314b39':'#000000',emissiveIntensity:.18}));surface.position.set(0,0,-o.depth/2-.007);mesh.add(surface);
        const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;const ctx=canvas.getContext('2d');ctx.fillStyle=o.kind==='screen'?'#24322a':'#e7e2d1';ctx.fillRect(0,0,512,512);ctx.fillStyle=o.kind==='screen'?'#e9d4a8':'#4c4e3e';ctx.textAlign='center';ctx.font='500 34px Arial';ctx.fillText(o.label.slice(0,22),256,225,455);ctx.font='16px Arial';ctx.fillText(o.kind==='screen'?'MEDIA PLACEHOLDER':'EXHIBITION CONTENT',256,274);const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;surface.material.map=tex;surface.material.color.set('#ffffff');surface.material.needsUpdate=true;
      }
      const label=this.label(o.label,light?'#4c5241':'#e5ddc4',Math.max(2,o.width*1.1));label.position.set(o.x,o.height+.45,o.z);this.group.add(label);
    }
    const points=data.events.map(e=>{const o=data.objects.find(o=>o.id===e.targetId);return o?new THREE.Vector3(o.x,.075,Math.max(.2,o.z-o.depth/2-.45)):null;}).filter(Boolean);
    if(points.length>1){const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineDashedMaterial({color:light?'#967b49':'#eed396',dashSize:.18,gapSize:.12}));line.computeLineDistances();this.group.add(line);}
    data.events.forEach((e,i)=>{const o=data.objects.find(o=>o.id===e.targetId);if(!o)return;const active=e.id===eventId;const circle=new THREE.Mesh(new THREE.RingGeometry(active?.26:.16,active?.34:.23,32),new THREE.MeshBasicMaterial({color:active?'#f3d396':light?'#a48e5e':'#ccc19d',side:THREE.DoubleSide}));circle.rotation.x=-Math.PI/2;circle.position.set(o.x,.08,Math.max(.2,o.z-o.depth/2-.45));this.group.add(circle);const label=this.label(String(i+1).padStart(2,'0'),light?'#5a563d':'#eed7a0',.8);label.position.set(o.x,.25,Math.max(.2,o.z-o.depth/2-.45));this.group.add(label);});
    const entry=this.label('ENTRY',light?'#566248':'#d2d6bf',1.7);const e=s.entry;entry.position.set(e.side==='left'?-.7:e.side==='right'?w+.7:e.position,.04,e.side==='front'?-.7:e.side==='back'?d+.7:e.position);this.group.add(entry);
    if(reset||!this.hasView){this.reset();this.hasView=true;}this.resize();
  }
  reset(){if(!this.renderer||!this.data)return;const{width:w,depth:d}=this.data.site,m=Math.max(w,d);this.controls.target.set(w/2,.3,d/2);this.controls.enableRotate=this.mode!=='top';if(this.mode==='top')this.camera.position.set(w/2,m*1.7,d/2-.001);else this.camera.position.set(w/2+m*.72,m*1.04,d/2-m*1.08);this.controls.update();}
  setMode(mode){this.mode=mode;this.reset();}
  focus(id){if(!this.renderer)return;const o=this.data.objects.find(o=>o.id===id);if(!o)return;this.mode='3d';this.controls.enableRotate=true;this.controls.target.set(o.x,o.height*.4,o.z);this.camera.position.set(o.x+3.4,Math.max(3.5,o.height+1.5),o.z-5);this.controls.update();}
  plan(){const s=this.data.site;this.container.innerHTML=`<svg class="fallback-plan" viewBox="-1 -1 ${s.width+2} ${s.depth+2}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Editable 2D site plan"><rect width="${s.width}" height="${s.depth}" fill="#eeeede" stroke="#8b917c" stroke-width=".04"/>${s.fixed.map(o=>`<rect x="${o.x-o.width/2}" y="${o.z-o.depth/2}" width="${o.width}" height="${o.depth}" fill="#777763"/>`).join('')}${this.data.objects.map(o=>`<g data-id="${o.id}" transform="translate(${o.x} ${o.z}) rotate(${o.yaw})"><rect x="${-o.width/2}" y="${-o.depth/2}" width="${o.width}" height="${o.depth}" fill="${o.color}" stroke="${o.id===this.selectedId?'#80642e':'#778063'}" stroke-width="${o.id===this.selectedId?.1:.025}"/></g><text x="${o.x}" y="${o.z+.5}" text-anchor="middle" font-size=".25" fill="#424b37">${esc(o.label)}</text>`).join('')}<text x="${s.width/2}" y="-.35" text-anchor="middle" font-size=".25" fill="#424b37">PLAN VIEW · FRONT</text></svg>`;this.container.querySelectorAll('[data-id]').forEach(el=>el.addEventListener('click',()=>this.onSelect(el.dataset.id)));}
  dispose(){this.observer?.disconnect();this.renderer?.setAnimationLoop(null);this.controls?.dispose();if(this.renderer){this.clear();this.renderer.dispose();}this.container.replaceChildren();}
}
