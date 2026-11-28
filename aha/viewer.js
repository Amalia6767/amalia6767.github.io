import * as THREE from 'three';
import { OrbitControls } from '/vendor/OrbitControls.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export class SpaceViewer {
  constructor(container, onSelect, onWarning) {
    this.container = container;this.onSelect = onSelect;this.onWarning = onWarning;this.mode='3d';this.meshes=[];
    try {
      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));this.renderer.setClearColor('#edf0e8');
      this.renderer.shadowMap.enabled = true;this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.25;
      container.append(this.renderer.domElement);
      this.world = new THREE.Scene();this.camera = new THREE.PerspectiveCamera(38, 1, .1, 250);
      this.controls = new OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping=true;this.controls.maxPolarAngle=Math.PI*.47;this.controls.minDistance=4;this.controls.maxDistance=140;
      this.world.add(new THREE.HemisphereLight('#fffdf5','#879683',2.1));
      const sun=new THREE.DirectionalLight('#fff9e9',3.5);sun.position.set(-12,30,15);sun.castShadow=true;
      sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-70;sun.shadow.camera.right=70;sun.shadow.camera.top=70;sun.shadow.camera.bottom=-70;sun.shadow.camera.far=160;sun.shadow.bias=-.0006;this.world.add(sun);
      this.raycaster=new THREE.Raycaster();this.pointer=new THREE.Vector2();
      this.renderer.domElement.addEventListener('pointerdown',e=>{this.down=[e.clientX,e.clientY];});
      this.renderer.domElement.addEventListener('pointerup',e=>{
        if(!this.down||Math.hypot(e.clientX-this.down[0],e.clientY-this.down[1])>5)return;
        const b=this.renderer.domElement.getBoundingClientRect();this.pointer.set((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1);
        this.raycaster.setFromCamera(this.pointer,this.camera);const hit=this.raycaster.intersectObjects(this.meshes)[0];if(hit)this.onSelect(hit.object.userData.objectId);
      });
      this.renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();onWarning('三维渲染连接已中断。请刷新页面；已确认保存的场景不会丢失。');});
      this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(container);
      this.renderer.setAnimationLoop(()=>{this.controls.update();this.renderer.render(this.world,this.camera);});
    } catch (e) {
      this.renderer?.dispose();this.renderer=null;container.replaceChildren();
      onWarning('当前浏览器无法启用 WebGL，已切换为可点击的二维平面图。编辑与保存仍可使用；三维效果未在此浏览器显示。');
    }
  }
  resize(){if(!this.renderer)return;const w=this.container.clientWidth,h=this.container.clientHeight;if(w<1||h<1)return;this.renderer.setSize(w,h);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
  label(text, width=3, color='#59674f', size=28) {
    const canvas=document.createElement('canvas');canvas.width=640;canvas.height=160;
    const ctx=canvas.getContext('2d');ctx.font=`500 ${size}px -apple-system, "PingFang SC", sans-serif`;ctx.textAlign='center';ctx.fillStyle=color;
    const content=String(text);const chars=[...content],lines=[];let line='';
    for(const c of chars){if(ctx.measureText(line+c).width>590){lines.push(line);line=c;}else line+=c;}if(line)lines.push(line);
    lines.slice(0,3).forEach((s,i)=>ctx.fillText(s,320,50+i*36));
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map,depthTest:false,transparent:true}));sprite.scale.set(width,width/4,1);return sprite;
  }
  box(w,h,d,x,y,z,color,{transparent=false,opacity=1}={}){
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.85,transparent,opacity}));mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;this.group.add(mesh);return mesh;
  }
  draw(scene, zoneId, objectId, reset=false) {
    this.data=scene;this.zoneId=zoneId;this.objectId=objectId;
    if(!this.renderer){this.drawPlan();return;}
    if(this.group){this.group.traverse(o=>{o.geometry?.dispose();const mats=Array.isArray(o.material)?o.material:[o.material];for(const m of mats){m?.map?.dispose();m?.dispose();}});this.world.remove(this.group);}
    this.group=new THREE.Group();this.world.add(this.group);this.meshes=[];
    const {width:w,depth:d,height:h}=scene.room;
    this.box(w+.45,.24,d+.45,w/2,-.18,d/2,'#d5dace');
    for(const [i,z] of scene.zones.entries()){
      const depth=z.bounds.z1-z.bounds.z0,center=(z.bounds.z0+z.bounds.z1)/2;
      this.box(w,.04,depth,w/2,-.04,center,z.id===zoneId?'#dce7ce':i%2?'#eaede4':'#e6ebe0');
      const marker=this.label(z.title,Math.min(w*.4,4.5),z.id===zoneId?'#426640':'#8b9680');marker.position.set(w+.95,.3,center);this.group.add(marker);
      if(i>0){const pts=[new THREE.Vector3(0,.01,z.bounds.z0),new THREE.Vector3(w,.01,z.bounds.z0)];this.group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineDashedMaterial({color:'#a3b494',dashSize:.2,gapSize:.15})));}
    }
    // Cutaway shell: rear and left boundaries only; the front/right edges stay open for editing.
    this.box(.16,Math.min(h,2.4),d,-.12,Math.min(h,2.4)/2,d/2,'#f8f9f3');
    this.box(w,.65,.16,w/2,.325,d+.12,'#f9faf4');
    for(const o of scene.objects){
      const selected=o.id===objectId,active=o.zoneId===zoneId;
      const mesh=this.box(o.width,o.height,o.depth,o.x,o.height/2,o.z,o.color,{transparent:!active,opacity:active?1:.5});mesh.rotation.y=o.yaw*Math.PI/180;mesh.userData.objectId=o.id;this.meshes.push(mesh);
      const edges=new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry),new THREE.LineBasicMaterial({color:selected?'#3d6031':active?'#aeb8a6':'#cbd1c4',transparent:true,opacity:selected?1:.55}));mesh.add(edges);
      if(selected){const outline=new THREE.BoxHelper(mesh,'#597d3f');this.group.add(outline);}
      if(active){const label=this.label(o.label,Math.min(4,Math.max(2.5,o.width*1.5)),'#68735d',26);label.position.set(o.x,o.height+.6,o.z);this.group.add(label);}
      if(o.kind==='plinth'){
        const art=new THREE.Mesh(new THREE.SphereGeometry(Math.min(o.width,o.depth)*.22,24,16),new THREE.MeshStandardMaterial({color:'#eee9db',roughness:.55}));art.position.set(o.x,o.height+.25,o.z);art.castShadow=true;this.group.add(art);
      }
      if(o.kind==='screen'){
        const face=new THREE.Mesh(new THREE.PlaneGeometry(o.width*.84,o.height*.62),new THREE.MeshBasicMaterial({color:active?'#dae5dc':'#e5eae4',side:THREE.DoubleSide}));face.position.set(0,.1,-o.depth/2-.008);mesh.add(face);
      }
    }
    const entry=this.label('入口  /  ENTRY',3.5,'#839074',24);entry.position.set(w/2,.1,-1.15);this.group.add(entry);
    const widthLabel=this.label(`${w} m`,2.5,'#99a18c',23);widthLabel.position.set(w/2,-.1,d+1.1);this.group.add(widthLabel);
    if(reset||!this.hasView){this.resetView();this.hasView=true;}this.resize();
  }
  resetView(){if(!this.renderer||!this.data)return;const{width:w,depth:d}=this.data.room;const span=Math.max(w,d);this.controls.target.set(w/2,0,d/2);
    if(this.mode==='top'){this.camera.position.set(w/2,span*1.65,d/2+.001);this.controls.enableRotate=false;}
    else{this.camera.position.set(w/2+span*.85,span*1.15,d/2-span*1.08);this.controls.enableRotate=true;}
    this.controls.update();
  }
  setMode(mode){this.mode=mode;if(this.renderer)this.resetView();}
  drawPlan(){const s=this.data;if(!s)return;const {width:w,depth:d}=s.room;const svg=`<svg class="fallback-plan" viewBox="-1 -1 ${w+2} ${d+2}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="二维场地平面图">${s.zones.map(z=>`<rect x="0" y="${z.bounds.z0}" width="${w}" height="${z.bounds.z1-z.bounds.z0}" fill="${z.id===this.zoneId?'#dbe8cb':'#ecf0e6'}" stroke="#b7c7a8" stroke-width=".05"/>`).join('')}${s.objects.map(o=>`<g transform="translate(${o.x} ${o.z}) rotate(${o.yaw})"><rect data-id="${esc(o.id)}" x="${-o.width/2}" y="${-o.depth/2}" width="${o.width}" height="${o.depth}" fill="${o.color}" stroke="${o.id===this.objectId?'#203e23':'#86947e'}" stroke-width="${o.id===this.objectId?.13:.045}"/></g><text x="${o.x}" y="${o.z+.6}" font-size=".23" text-anchor="middle" fill="#627257">${esc(o.id)}</text>`).join('')}<text x="${w/2}" y="-.3" font-size=".3" text-anchor="middle">入口</text></svg>`;this.container.innerHTML=svg;this.container.querySelectorAll('[data-id]').forEach(el=>el.addEventListener('click',()=>this.onSelect(el.dataset.id)));}
}
