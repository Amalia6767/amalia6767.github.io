import * as THREE from '/vendor/three.module.js';
import { OrbitControls } from '/vendor/OrbitControls.js';
import {
  buildDuplexGeometry, normalizeParameters, moveVisitor,
} from './model-geometry.js';
import { buildDraftPaths, getLayoutVisitorStart, getArtworkVisitorStart, moveLayoutVisitor, validatePlacementUpdate } from './spatial-draft.js';
import { artworkGeometry } from './artwork-geometry.js';
import {interpretationGeometry} from './interpretation-geometry.js';
import {buildInstallationPaths} from './installation-paths.js';
import {getExhibitionRegistry} from './exhibition-registry.js';
import {buildTemporaryExhibition} from './temporary-exhibition-meshes.js';
import {exhibitionBlocks} from './temporary-exhibition.js';
import { safeBoardImage } from './object-board.js';
import { buildWalkinLandscape, scenographyObjectIds, scenographyBlocks, SCENOGRAPHY_CAMERAS } from './walkin-landscape.js';
import {addHistoricOpening,addWallSkirting,buildVrServices,observedSurface} from './vr-architecture-meshes.js';

export { DEFAULT_PARAMETERS } from './model-geometry.js';

const palette = { wall: 0xe9e5dc, lower: 0xd9d4ca, upper: 0xece7db, structure: 0xe5e1d7,
  rail: 0x777770, frame: 0xa9a397, uncertain: 0xe1d8c5, assumption: 0xb78b47 };

function box(parent, width, height, depth, x, y, z, material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.userData.fixed = true;
  parent.add(mesh); return mesh;
}

function beam(parent, from, to, width, height, bottom, material) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const mesh = box(parent, length, height, width, (from[0] + to[0]) / 2,
    bottom + height / 2, (from[1] + to[1]) / 2, material);
  mesh.rotation.y = -Math.atan2(to[1] - from[1], to[0] - from[0]);
  return mesh;
}

function rectPath(r, hole = false) {
  const path = hole ? new THREE.Path() : new THREE.Shape();
  path.moveTo(r.x0, -r.z0); path.lineTo(r.x1, -r.z0);
  path.lineTo(r.x1, -r.z1); path.lineTo(r.x0, -r.z1); path.closePath();
  return path;
}

function slabMesh(parent, slab, material) {
  const shape = rectPath(slab.rect);
  shape.holes = slab.holes.map(hole => rectPath(hole, true));
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, {
    depth: slab.thickness, bevelEnabled: false, curveSegments: 12,
  }), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = slab.elevation - slab.thickness;
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.userData = { fixed: true, componentId: slab.id, source: slab.source, status: slab.status };
  parent.add(mesh); return mesh;
}

function openingPath(opening) {
  const path = new THREE.Path();
  const width = opening.to - opening.from;
  if(opening.kind==='round-window'){
    path.absellipse((opening.from+opening.to)/2,(opening.bottom+opening.top)/2,width/2,(opening.top-opening.bottom)/2,0,Math.PI*2,false,0);
    path.closePath();return path;
  }
  path.moveTo(opening.from, opening.bottom);
  path.lineTo(opening.from, opening.kind === 'arched-window' ? opening.top - width / 2 : opening.top);
  if (opening.kind === 'arched-window') {
    path.absarc((opening.from + opening.to) / 2, opening.top - width / 2, width / 2, Math.PI, 0, true);
  } else path.lineTo(opening.to, opening.top);
  path.lineTo(opening.to, opening.bottom); path.closePath();
  return path;
}

function wallMesh(parent, wall, material, frameMaterial, detailedMaterials) {
  const length = Math.hypot(wall.to[0] - wall.from[0], wall.to[1] - wall.from[1]);
  const shape = new THREE.Shape();
  shape.moveTo(0, 0); shape.lineTo(length, 0);
  shape.lineTo(length, wall.height); shape.lineTo(0, wall.height); shape.closePath();
  for (const opening of wall.openings) shape.holes.push(openingPath(opening));
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, {
    depth: wall.thickness, bevelEnabled: false, curveSegments: 24,
  }), material);
  const assembly = new THREE.Group();
  assembly.position.set(wall.from[0], wall.bottom, wall.from[1]);
  assembly.rotation.y = -Math.atan2(wall.to[1] - wall.from[1], wall.to[0] - wall.from[0]);
  mesh.position.z = -wall.thickness / 2;
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.userData = { fixed: true, componentId: wall.id, source: wall.source, status: wall.status };
  assembly.add(mesh);
  if(detailedMaterials){
    for(const opening of wall.openings)addHistoricOpening(assembly,opening,wall,detailedMaterials);
    addWallSkirting(assembly,wall,detailedMaterials);parent.add(assembly);return;
  }
  // Frames sit inside genuine openings. No transparent full-height wall mesh.
  for (const opening of wall.openings.filter(item => item.kind !== 'door')) {
    const width = opening.to - opening.from;
    const spring = opening.kind === 'arched-window' ? opening.top - width / 2 : opening.top;
    for (const x of [opening.from, opening.to]) {
      box(assembly, 0.07, spring - opening.bottom, wall.thickness + 0.06,
        x, (spring + opening.bottom) / 2, 0, frameMaterial);
    }
    box(assembly, width + 0.07, 0.07, wall.thickness + 0.06,
      (opening.from + opening.to) / 2, opening.bottom, 0, frameMaterial);
    box(assembly, 0.045, Math.max(0.2, spring - opening.bottom), 0.07,
      (opening.from + opening.to) / 2, (spring + opening.bottom) / 2, 0, frameMaterial);
    if (opening.kind === 'arched-window') {
      const points = [];
      for (let i = 0; i <= 32; i++) {
        const angle = Math.PI - i * Math.PI / 32;
        points.push(new THREE.Vector3((opening.from + opening.to) / 2 + Math.cos(angle) * width / 2,
          spring + Math.sin(angle) * width / 2, 0));
      }
      const arch = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 32, 0.035, 6, false), frameMaterial);
      arch.userData.fixed = true; assembly.add(arch);
    } else box(assembly, width + 0.07, 0.07, wall.thickness + 0.06,
      (opening.from + opening.to) / 2, opening.top, 0, frameMaterial);
  }
  parent.add(assembly);
}

function railMesh(parent, rail, material) {
  const dx = rail.to[0] - rail.from[0], dz = rail.to[1] - rail.from[1];
  const length = Math.hypot(dx, dz);
  beam(parent, rail.from, rail.to, 0.065, 0.08, rail.bottom + rail.height - 0.08, material);
  const count = Math.ceil(length / 0.22);
  for (let i = 0; i <= count; i++) {
    box(parent, 0.025, rail.height - 0.1, 0.025, rail.from[0] + dx * i / count,
      rail.bottom + (rail.height - 0.1) / 2, rail.from[1] + dz * i / count, material);
  }
}

function outline(parent, r, elevation, material) {
  const points = [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1], [r.x0, r.z0]]
    .map(([x, z]) => new THREE.Vector3(x, elevation, z));
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), material);
  line.userData.fixed = true; parent.add(line);
}

function label(parent, text, x, y, z, width = 4) {
  const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 152;
  const context = canvas.getContext('2d');
  if (!context) return;
  context.fillStyle = '#f6f1e7'; context.fillRect(6, 6, 756, 140);
  context.strokeStyle = '#b99b70'; context.lineWidth = 3; context.strokeRect(6, 6, 756, 140);
  context.fillStyle = '#65563f'; context.font = '500 38px system-ui, sans-serif';
  context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillText(text, 384, 78);
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false }));
  sprite.scale.set(width, width * 152 / 768, 1); sprite.position.set(x, y, z); sprite.renderOrder = 5;
  parent.add(sprite);
}

function clearGroup(group) {
  const materials = new Set(), geometries = new Set();
  group.traverse(object => {
    object.userData?.dispose?.();
    if (object.geometry) geometries.add(object.geometry);
    if (object.material) for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) { material.map?.dispose(); material.dispose(); }
  group.clear();
}

function buildMeshes(model, geometry) {
  const detailed=Boolean(geometry.architectureDetails),colors=detailed?{...palette,wall:0xf3f1eb,structure:0xf2f0e9,rail:0x222522,frame:0x482019,uncertain:0xedeae2,upper:0xb1a38b}:palette;
  const materials = Object.fromEntries(Object.entries(colors).filter(([key]) => key !== 'assumption')
    .map(([key, color]) => [key, new THREE.MeshStandardMaterial({ color, roughness: 0.88, metalness: key === 'rail' ? 0.18 : 0,
      transparent: false, opacity: 1, side: THREE.DoubleSide })]));
  if(detailed)materials.glass=new THREE.MeshStandardMaterial({color:0xc4dae0,roughness:.25,metalness:.05,transparent:true,opacity:.32,side:THREE.DoubleSide,depthWrite:false});
  if(detailed){materials.lower.map=observedSurface('concrete');materials.lower.color.setHex(0xffffff);materials.upper.map=observedSurface('wood');materials.upper.color.setHex(0xffffff);}
  const lineMaterial = new THREE.LineBasicMaterial({ color: palette.assumption });
  const floors = { lg1: new THREE.Group(), lg2: new THREE.Group() };
  const assumptions = { lg1: new THREE.Group(), lg2: new THREE.Group() };
  const common = new THREE.Group();
  for (const floor of ['lg1', 'lg2']) { floors[floor].name = floor; model.add(floors[floor]); floors[floor].add(assumptions[floor]); }
  model.add(common);
  for (const slab of geometry.slabs) slabMesh(floors[slab.floor], slab, materials[slab.floor === 'lg1' ? 'upper' : 'lower']);
  for (const wall of geometry.walls) wallMesh(floors[wall.floor], wall, materials[wall.uncertain ? 'uncertain' : 'wall'], materials.frame,detailed?materials:null);
  for (const column of geometry.columns) {
    // Separate at the slice plane so a single-floor view is a true cutaway.
    for (const floor of ['lg2', 'lg1']) {
      const bottom = geometry.floorY[floor], height = floor === 'lg2' ? geometry.parameters.upperElevation : geometry.parameters.upperRoofSpan;
      const mesh = box(floors[floor], column.size, height, column.size, column.x, bottom + height / 2, column.z, materials.structure);
      mesh.userData = { fixed: true, componentId: column.id, source: column.source, status: column.status };
      if(floor==='lg2'&&column.plinthSize)box(floors.lg2,column.plinthSize,column.plinthHeight,column.plinthSize,column.x,column.plinthHeight/2,column.z,materials.structure).name='Square expanded column plinth';
    }
  }
  for (const item of geometry.beams) beam(floors[item.bottom < geometry.parameters.upperElevation ? 'lg2' : 'lg1'], item.from, item.to, item.width, item.height, item.bottom, materials.structure);
  for (const rail of geometry.rails) railMesh(floors.lg1, rail, materials.rail);
  if(detailed){
    // Layered white fascia / cornice beneath the black balcony railing.
    const edge=geometry.architectureDetails.westGalleryEdge,u=geometry.parameters.upperElevation,d=geometry.dimensions.hallDepth;
    for(const [y,h,depth]of [[u-.12,.12,.13],[u-.29,.045,.16],[u-.4,.055,.12]])box(floors.lg2,depth,h,d,edge+.055,y,d/2,materials.wall);
  }
  const services=detailed?buildVrServices(model,geometry,materials):null;

  // A visibly schematic straight flight. This is not a measured step count.
  const stair = geometry.stairs, r = stair.rect, rise = stair.rise;
  const treads = 12;
  for (let index = 0; index < treads; index++) {
    const depth = (r.z1 - r.z0) / treads;
    const y = rise * (index + 1) / treads;
    const step = box(common, r.x1 - r.x0, Math.min(0.17, rise / treads), depth,
      (r.x0 + r.x1) / 2, y - Math.min(0.17, rise / treads) / 2, r.z1 - (index + 0.5) * depth, materials.structure);
    step.userData = { fixed: true, componentId: 'schematic-stair-flight', source: 'O1; W26', status: stair.status };
  }
  const slopeLength = Math.hypot(r.z1 - r.z0, rise);
  const slope = box(common, r.x1 - r.x0, 0.14, slopeLength,
    (r.x0 + r.x1) / 2, rise / 2 - 0.12, (r.z0 + r.z1) / 2, materials.structure);
  slope.rotation.x = Math.atan2(rise, r.z1 - r.z0);
  for (const x of [r.x0, r.x1]) {
    const upper = new THREE.Vector3(x, rise + 0.95, r.z0), lower = new THREE.Vector3(x, 0.95, r.z1);
    const handrail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, upper.distanceTo(lower), 8), materials.rail);
    handrail.position.copy(upper).add(lower).multiplyScalar(0.5);
    handrail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), upper.clone().sub(lower).normalize());
    handrail.userData.fixed = true; common.add(handrail);
  }

  outline(assumptions.lg1, geometry.void, rise + 0.04, lineMaterial);
  outline(assumptions.lg1, r, rise + 0.06, lineMaterial);
  for (const column of geometry.columns) outline(assumptions.lg1,
    { x0: column.x - column.size / 2, x1: column.x + column.size / 2, z0: column.z - column.size / 2, z1: column.z + column.size / 2 }, geometry.roof + 0.02, lineMaterial);
  label(assumptions.lg1, 'VOID · BOUNDARY ASSUMED', (geometry.void.x0 + geometry.void.x1) / 2, rise + 0.35, (geometry.void.z0 + geometry.void.z1) / 2, 3.7);
  label(assumptions.lg1, 'STAIR · LOCATION / SHAPE ASSUMED', (r.x0 + r.x1) / 2, rise + 0.5, r.z1, 4.4);
  label(assumptions.lg1, 'LG1/F · UPPER ROOMS', -geometry.dimensions.westWingWidth * 0.35,
    rise + 0.25, -geometry.dimensions.northGalleryDepth * 0.5, 4.7);
  label(assumptions.lg2, 'LG2/F · LOWER HALL', geometry.dimensions.hallWidth * 0.68, 0.4, geometry.dimensions.hallDepth * 0.83, 2.6);
  const partition = geometry.walls.find(item => item.id === 'unregistered-white-partition');
  label(assumptions.lg2, 'PARTITION · LOCATION UNREGISTERED', partition.from[0], 1,
    (partition.from[1] + partition.to[1]) / 2, 4.6);
  const connector = geometry.slabs.find(item => item.id === 'lg1-room-connection-assumption');
  label(assumptions.lg1, 'ROOM LINK · ASSUMED', (connector.rect.x0 + connector.rect.x1) / 2,
    rise + 0.3, -0.75, 3.3);
  return { floors, assumptions, common, services };
}

function encounterMarker(parent, text, x, y, z, note = false) {
  const canvas = document.createElement('canvas'); canvas.width = 192; canvas.height = 192;
  const context = canvas.getContext('2d'); if (!context) return;
  context.fillStyle = note ? '#e5c992' : '#587969'; context.beginPath(); context.arc(96, 96, 84, 0, Math.PI * 2); context.fill();
  context.fillStyle = note ? '#514630' : '#ffffff'; context.font = 'bold 58px system-ui,sans-serif';
  context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillText(text, 96, 102);
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: true }));
  sprite.userData.storyMarker=true;
  sprite.position.set(x, y, z); sprite.scale.set(0.65, 0.65, 1); parent.add(sprite);
  return sprite;
}

function buildExhibitionMeshes(group, geometry, draft, objects = [], loadTexture = () => null, excluded = new Set(), scenography = null, projectCanvas = null, temporaryExhibition = null) {
  const floors = { lg1: new THREE.Group(), lg2: new THREE.Group() }; group.add(floors.lg1, floors.lg2);
  if (!draft) return floors;
  const sceneParameters = { space: { parameters: geometry.parameters } };
  const proxyMaterial = new THREE.MeshStandardMaterial({ color: 0x759486, transparent: true, opacity: 0.48, depthWrite: false, roughness: 0.8 });
  const invalidMaterial = new THREE.MeshStandardMaterial({ color: 0xba785f, transparent: true, opacity: 0.4, depthWrite: false, roughness: 0.8 });
  const objectMap=new Map(objects.map(object=>[object.id,object]));
  const registry=getExhibitionRegistry({objects,projectCanvas,space:{parameters:geometry.parameters,layoutDraft:draft,scenography}});
  for (const placement of draft.placements) {
    if(excluded.has(placement.objectId))continue;
    const valid = validatePlacementUpdate(sceneParameters, draft, placement, geometry).valid;
    const representation=interpretationGeometry(objectMap.get(placement.objectId),placement)||artworkGeometry(objectMap.get(placement.objectId),placement);
    if(representation){
      const assembly=new THREE.Group();assembly.position.set(placement.x,geometry.floorY[placement.floorId],placement.z);assembly.rotation.y=placement.rotation*Math.PI/180;
      for(const part of representation.parts){
        let mesh;
        if(part.kind==='label'){
          const c=document.createElement('canvas');c.width=1024;c.height=Math.ceil(c.width*part.height/part.width);const ctx=c.getContext('2d'),scale=c.width/part.width;
          ctx.fillStyle='#'+(part.backgroundColor??0xf4f0e5).toString(16).padStart(6,'0');ctx.fillRect(0,0,c.width,c.height);
          ctx.fillStyle='#'+(part.color??0x24392f).toString(16).padStart(6,'0');const px=(part.fontSize||.045)*scale;
          ctx.font=`${part.fontWeight||400} ${px}px system-ui, sans-serif`;ctx.textBaseline='top';ctx.textAlign='left';
          (part.text||'').split('\n').forEach((line,i)=>ctx.fillText(line,(part.padding||.008)*scale,(part.padding||.008)*scale+i*px*1.25));
          const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
          mesh=new THREE.Mesh(new THREE.PlaneGeometry(part.width,part.height),new THREE.MeshBasicMaterial({map,toneMapped:false}));
        }else if(part.kind==='plane'){
          const shape=new THREE.PlaneGeometry(part.width,part.height),q=part.asset.uvQuad;
          if(q){const uv=shape.attributes.uv;for(const [i,j] of [[0,0],[1,2],[2,6],[3,4]])uv.setXY(i,q[j],1-q[j+1]);uv.needsUpdate=true;}
          const material=new THREE.MeshBasicMaterial({map:loadTexture(part.asset.url),color:0xffffff,side:THREE.FrontSide,toneMapped:false});
          mesh=new THREE.Mesh(shape,material);mesh.rotation.set(part.rotationX||0,part.rotationY||0,0);
        }else mesh=new THREE.Mesh(new THREE.BoxGeometry(part.width,part.height,part.depth),new THREE.MeshStandardMaterial({color:part.color,roughness:.75,transparent:part.opacity!==undefined,opacity:part.opacity??1,depthWrite:part.opacity===undefined}));
        if(part.kind==='box'&&part.name.startsWith('Oak frame')){mesh.castShadow=true;mesh.receiveShadow=true;}
        mesh.position.set(part.x,part.y,part.z);mesh.name=part.name;mesh.userData={fixed:false,placementId:placement.id,objectId:placement.objectId,proxy:true,assumed:true,dossierModel:true};assembly.add(mesh);
      }
      floors[placement.floorId].add(assembly);
      continue;
    }
    const mesh = box(floors[placement.floorId], placement.width, placement.height, placement.depth,
      placement.x, geometry.floorY[placement.floorId] + placement.height / 2, placement.z, valid ? proxyMaterial : invalidMaterial);
    mesh.rotation.y = placement.rotation * Math.PI / 180;
    mesh.userData = { fixed: false, placementId: placement.id, objectId: placement.objectId, proxy: true, assumed: true }; mesh.castShadow = false;
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), new THREE.LineBasicMaterial({ color: valid ? 0x4d7261 : 0x9c5136 })));
  }
  // One selected-exhibition registry supplies both plan and model IDs. Mountain
  // pictures were previously excluded with the proxies and lost all numbers.
  for(const item of registry.items.filter(i=>i.placed)){
    const p=item.placement,a=p.rotation*Math.PI/180;
    const marker=encounterMarker(floors[p.floorId],item.label,p.x+Math.sin(a)*.16,
      geometry.floorY[p.floorId]+p.height+.27,p.z+Math.cos(a)*.16);
    if(marker)marker.userData={storyMarker:true,exhibitionMarker:true,placementId:p.id,objectId:p.objectId,label:item.label};
  }
  const paths = temporaryExhibition?.enabled ? {segments:[],annotations:[],targets:[],unrouted:[],notice:'Authored route is rendered by the temporary exhibition layer.'} : excluded.size ? buildInstallationPaths({objects,projectCanvas,space:{parameters:geometry.parameters,layoutDraft:draft,scenography}}) : buildDraftPaths(draft, geometry.parameters), routeMaterial = new THREE.LineBasicMaterial({ color: 0x3e7969 });
  group.userData.pathSummary={targets:paths.targets?.length,unrouted:paths.unrouted?.length,notice:paths.notice};
  group.userData.viewTargets=paths.targets||[];
  for (const segment of paths.segments) {
    const points = segment.points.map(point => new THREE.Vector3(point.x, geometry.floorY[segment.floorId] + 0.045, point.z));
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), routeMaterial);
    line.userData = { suggestedRoute: true, floorId: segment.floorId }; floors[segment.floorId].add(line);
  }
  for (const annotation of paths.annotations) encounterMarker(floors[annotation.floorId],
    registry.notes.find(n=>n.nodeId===annotation.nodeId)?.label||(annotation.role==='intro'?'P0':'P1'),
    annotation.x, geometry.floorY[annotation.floorId] + 0.48, annotation.z, true);
  return floors;
}

export function mountDuplexModel(root, { parameters, view = 'axon', floor = 'both', showAssumptions = true, onCameraChange, layoutDraft = null, onPlacementSelect, objects = [], scenography = null, projectCanvas = null, temporaryExhibition = null } = {}) {
  if (!root || typeof root.replaceChildren !== 'function') throw new TypeError('A model container is required.');
  let state = { parameters: normalizeParameters(parameters), view: ['axon', 'top', 'eye'].includes(view) ? view : 'axon',
    floor: ['both', 'lg1', 'lg2'].includes(floor) ? floor : 'both', showAssumptions: Boolean(showAssumptions), showNumbers:!temporaryExhibition?.enabled, layoutDraft, scenography, projectCanvas, temporaryExhibition };
  const stage = document.createElement('div');
  stage.className = 'duplex-model-viewport';
  stage.style.cssText = 'position:relative;width:100%;height:100%;min-height:280px;overflow:hidden;background:#f3f2ed;';
  stage.innerHTML = '<canvas class="duplex-model-canvas" tabindex="0" aria-label="Calibratable approximate white model of Tai Kwun Duplex Studio" style="display:block;width:100%;height:100%;min-height:280px;touch-action:none;outline-offset:-4px"></canvas><div class="duplex-model-caption model-hint" style="position:absolute;top:14px;left:14px;right:14px;pointer-events:none;font:12px/1.55 system-ui,sans-serif;color:#65675e"><span data-model-state></span><br><span>Approximate model · dimensions / stair location assumed · single floor is a cutaway</span></div><div class="duplex-eye-controls eye-controls" hidden style="display:none;position:absolute;left:14px;right:14px;bottom:14px;padding:12px;border:1px solid #d8d7cc;border-radius:12px;background:#faf9f2ed;font:12px/1.6 system-ui,sans-serif;color:#53564d"><details><summary style="cursor:pointer;font-weight:600">Navigation · WASD / click to expand</summary><div data-eye-status role="status" aria-live="polite"></div><div class="duplex-controls" style="display:flex;position:static;left:auto;bottom:auto;background:none;border:0;padding:0;flex-wrap:wrap;gap:6px;margin-top:7px"><button type="button" data-move="forward">Forward ↑</button><button type="button" data-move="back">Back ↓</button><button type="button" data-move="left">Left A</button><button type="button" data-move="right">Right D</button><button type="button" data-move="turn-left">Turn left ←</button><button type="button" data-move="turn-right">Turn right →</button><button type="button" data-eye-floor="lg1">LG1 starting point</button><button type="button" data-eye-floor="lg2">LG2 starting point</button></div><div>Click the view, then WASD to move; arrows move / turn. Drag to look. Stair endpoints are unregistered: choose a floor starting point explicitly.</div></details></div>';
  const numberingControl=document.createElement('label');numberingControl.style.cssText='position:absolute;right:14px;top:14px;padding:5px 8px;background:#fffdf3e8;border:1px solid #d9dbce;border-radius:7px;font:11px system-ui;cursor:pointer';
  numberingControl.innerHTML=`<input type="checkbox" data-model-numbering ${state.showNumbers?'checked':''}> 作品编号 W / P`;stage.append(numberingControl);
  root.replaceChildren(stage);
  const canvas = stage.querySelector('canvas'), status = stage.querySelector('[data-model-state]');
  const modeNotice = stage.querySelector('.duplex-model-caption').lastElementChild;
  const eyeControls = stage.querySelector('.duplex-eye-controls'), eyeStatus = stage.querySelector('[data-eye-status]');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  } catch (error) {
    const message = document.createElement('div'); message.className = 'duplex-webgl-fallback'; message.setAttribute('role', 'status');
    message.style.cssText = 'padding:36px;color:#575b50;font:14px/1.8 system-ui,sans-serif';
    message.textContent = 'The 3D view could not start WebGL on this device. The official plan, evidence and calibration parameters remain available. Open this page in a WebGL-capable browser to view the model.';
    stage.replaceChildren(message);
    console.warn('Duplex model WebGL unavailable:', error.message);
    return { setParameters(value) { state.parameters = normalizeParameters({ ...state.parameters, ...value }); },
      setView(value) { state.view = value; }, setFloor(value) { state.floor = value; },
      setLayoutDraft(value) { state.layoutDraft = value; },
      setShowAssumptions(value) { state.showAssumptions = Boolean(value); }, dispose() { root.replaceChildren(); } };
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.96;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xf3f2ed);
  scene.add(new THREE.HemisphereLight(0xfffdf5, 0xc3c3b9, 1.45));
  const sun = new THREE.DirectionalLight(0xfff8e9, 2); sun.position.set(-9, 19, 13); sun.castShadow = true;
  sun.shadow.radius=3;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.camera.left = -22; sun.shadow.camera.right = 22;
  sun.shadow.camera.top = 22; sun.shadow.camera.bottom = -22; sun.shadow.bias = -0.00035; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xe4eaf0, 0.65); fill.position.set(12, 9, -8); scene.add(fill);
  const exhibitionFill=new THREE.DirectionalLight(0xffffff,temporaryExhibition?.enabled?1.7:0);exhibitionFill.position.set(8,6,-8);scene.add(exhibitionFill);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 200);
  const controls = new OrbitControls(camera, canvas); controls.enableDamping = true; controls.dampingFactor = 0.09;
  controls.minDistance = 7; controls.maxDistance = 85; controls.maxPolarAngle = Math.PI / 2.02;
  const model = new THREE.Group(); scene.add(model);
  const exhibition = new THREE.Group(); scene.add(exhibition);
  const scenographyRoot = new THREE.Group();scene.add(scenographyRoot);
  const temporaryRoot = new THREE.Group();scene.add(temporaryRoot);
  const feelingFill=new THREE.HemisphereLight(0xfff8e8,0xb5beb4,0);scene.add(feelingFill);
  const concreteCanvas=document.createElement('canvas');concreteCanvas.width=512;concreteCanvas.height=512;
  const concreteContext=concreteCanvas.getContext('2d'),pixels=concreteContext.createImageData(512,512);let floorSeed=613;
  for(let i=0;i<pixels.data.length;i+=4){floorSeed=(Math.imul(floorSeed,1664525)+1013904223)>>>0;const base=203+5*(floorSeed/4294967296);pixels.data[i]=base+9;pixels.data[i+1]=base+6;pixels.data[i+2]=base;pixels.data[i+3]=255;}concreteContext.putImageData(pixels,0,0);
  const concreteTexture=new THREE.CanvasTexture(concreteCanvas);concreteTexture.colorSpace=THREE.SRGBColorSpace;concreteTexture.wrapS=concreteTexture.wrapT=THREE.RepeatWrapping;
  concreteTexture.repeat.set(.24,.24);
  function feelingMaterials(){
    feelingFill.intensity=state.scenography?.enabled ? .7 : 0;renderer.toneMappingExposure=state.scenography?.enabled?1.08:.96;
    meshes.floors.lg2.traverse(o=>{if(o.userData.componentId!=='lg2-hall'||geometry.architectureDetails)return;o.material.map=state.scenography?.enabled?concreteTexture:null;o.material.color.setHex(state.scenography?.enabled?0xffffff:palette.lower);o.material.roughness=.75;o.material.needsUpdate=true;});
  }
  let exhibitionFloors;
  let geometry, meshes, disposed = false, frameId, previousTime = 0, pointer = null, lastBlocked = false;
  function loadTexture(url){
    if(!safeBoardImage(url))return null;
    const texture=new THREE.TextureLoader().load(url,loaded=>{if(disposed)loaded.dispose();},undefined,()=>{if(!disposed)console.warn('A local artwork texture could not load.');});
    texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return texture;
  }
  let eyeFloor = state.floor === 'lg1' ? 'lg1' : 'lg2', eyeYaw = Math.PI, eyePitch = -0.02;
  const pressed = new Set();

  function notify(reason) {
    const direction = camera.getWorldDirection(new THREE.Vector3());
    if (typeof onCameraChange === 'function') onCameraChange({ view: state.view, floor: state.floor, eyeFloor,
      position: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
      direction: { x: direction.x, y: direction.y, z: direction.z }, reason });
  }
  function visibility() {
    modeNotice.hidden=false;
    for (const f of ['lg1', 'lg2']) {
      // In visitor mode "floor" chooses a camera origin. Never cut away the
      // other level: the lower hall and upper balcony must remain real occluders.
      meshes.floors[f].visible = state.view === 'eye' || state.floor === 'both' || state.floor === f;
      meshes.assumptions[f].visible = state.showAssumptions && state.view !== 'eye';
      if (exhibitionFloors) exhibitionFloors[f].visible = state.view === 'eye' || state.floor === 'both' || state.floor === f;
      if(exhibitionFloors)exhibitionFloors[f].traverse(object=>{if(object.userData.storyMarker){object.scale.set(state.view==='eye'?.32:.65,state.view==='eye'?.32:.65,1);object.visible=state.showNumbers;}if(object.userData.suggestedRoute)object.visible=state.view!=='eye';});
    }
    meshes.common.visible = state.view === 'eye' || state.floor === 'both';
    if(meshes.services){meshes.services.ceiling.visible=state.view==='eye';meshes.services.underside.visible=state.view==='eye'||state.floor==='both'||state.floor==='lg2';}
    temporaryRoot.visible=state.view==='eye'||state.floor==='both'||state.floor==='lg2';
    temporaryRoot.traverse(o=>{if(o.userData.temporaryRoute)o.visible=state.view!=='eye';});
    scenographyRoot.visible=state.view==='eye'||state.floor==='both'||state.floor==='lg2';
    eyeControls.hidden = state.view !== 'eye';
    eyeControls.style.display = state.view === 'eye' ? 'block' : 'none';
    status.textContent = state.view === 'eye' ? `Visitor eye · standing on ${eyeFloor.toUpperCase()}/F · both levels retained` : state.view === 'top'
      ? 'Top view · upper slab excludes void and assumed stair opening' : 'Axonometric · drag to orbit / scroll to zoom · building fixed';
    modeNotice.textContent = state.view === 'eye'
      ? 'Approximate model · assumed dimensions / stair location · floor selects a standing level, not a cutaway'
      : 'Approximate model · dimensions / stair location assumed · single floor is a cutaway';
    if (state.layoutDraft) {
      modeNotice.textContent += ' · W01… = 本轮展示单元（含非原作解读板）；P0前言 / P1结语（位置示意）';
    }
  }
  function lookEye() {
    camera.up.set(0, 1, 0);
    const look = new THREE.Vector3(Math.sin(eyeYaw) * Math.cos(eyePitch), Math.sin(eyePitch), -Math.cos(eyeYaw) * Math.cos(eyePitch));
    camera.lookAt(camera.position.clone().add(look));
  }
  function placeEye(f, reason = 'explicit-floor-start') {
    pressed.clear(); lastBlocked = false;
    eyeFloor = f; state.floor = f;
    const viewStart=state.layoutDraft?getArtworkVisitorStart(state.layoutDraft,geometry,f):null;
    const start = viewStart?.point || geometry.starts[f];
    camera.position.set(start.x, geometry.floorY[f] + geometry.parameters.eyeHeight, start.z);
    eyeYaw = f === 'lg1' ? Math.PI : -0.12; eyePitch = -0.02;
    if(viewStart?.placement){
      const target=viewStart.placement,dx=target.x-start.x,dz=target.z-start.z;
      const spec=objects.find(object=>object.id===target.objectId)?.modelSpec;
      const targetHeight=spec?.kind==='panel'?target.height-Math.min(target.height,spec.height)/2:spec?.kind==='handscroll'?target.height*.75+.05:target.height/2;
      eyeYaw=Math.atan2(dx,-dz);eyePitch=Math.atan2(targetHeight-geometry.parameters.eyeHeight,Math.hypot(dx,dz));
    }
    lookEye(); visibility();
    eyeStatus.textContent = `${f.toUpperCase()}/F: legal assumed starting point selected, with both levels visible. This changes the viewpoint; it does not trace a real stair walk.`;
    notify(reason);
  }
  function placeView(reset = true) {
    // Flush the preceding orbit's damping before placing an exact top view.
    controls.enableDamping = false; controls.update();
    controls.enabled = state.view !== 'eye';
    controls.enableRotate = state.view === 'axon'; controls.enablePan = state.view !== 'eye';
    controls.enableDamping = state.view === 'axon';
    if (state.view === 'eye') { placeEye(state.floor === 'lg1' ? 'lg1' : state.floor === 'lg2' ? 'lg2' : eyeFloor, 'visitor-view-start'); return; }
    const b = geometry.bounds, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    const extent = Math.max(b.x1 - b.x0, b.z1 - b.z0);
    controls.target.set(cx, state.floor === 'lg1' ? geometry.parameters.upperElevation : 1.7, cz);
    if (reset || !Number.isFinite(camera.position.x)) {
      if (state.view === 'top') camera.position.set(cx, extent * 1.8, cz + 0.001);
      else camera.position.set(cx + extent * 0.72, controls.target.y + (extent * 1.05 - controls.target.y) * 0.8, cz + extent * 0.84);
    }
    controls.update(); fitView(); visibility(); notify('view-change');
  }
  function fitView() {
    if (!geometry || state.view === 'eye') return;
    // Fit actual floor and wall corners, not the empty bounding-box corners of
    // this irregular venue. Keep the complete baseline visible on narrow views.
    const points = [];
    for (const slab of geometry.slabs) {
      if (state.floor !== 'both' && slab.floor !== state.floor) continue;
      const r = slab.rect;
      for (const [x,z] of [[r.x0,r.z0],[r.x1,r.z0],[r.x1,r.z1],[r.x0,r.z1]]) points.push(new THREE.Vector3(x,slab.elevation,z));
    }
    for (const wall of geometry.walls) {
      if (state.floor !== 'both' && wall.floor !== state.floor) continue;
      for (const [x,z] of [wall.from,wall.to]) points.push(new THREE.Vector3(x,wall.bottom+wall.height,z));
    }
    if(points.length){const centre=new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3()),offset=camera.position.clone().sub(controls.target);controls.target.copy(centre);camera.position.copy(centre).add(offset);controls.update();}
    for (let attempt=0;attempt<8;attempt++) {
      camera.updateMatrixWorld();
      let extent=0;
      for (const point of points) { const projected=point.clone().project(camera); extent=Math.max(extent,Math.abs(projected.x),Math.abs(projected.y)); }
      if(extent>=.72&&extent<=.92)break;
      const factor=extent<.72?Math.max(.75,extent/.86):Math.max(1.02,extent/.92);
      camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target);
      controls.update();
    }
  }
  function rebuild() {
    geometry = buildDuplexGeometry(state.parameters); state.parameters = geometry.parameters;
    clearGroup(model); meshes = buildMeshes(model, geometry);
    clearGroup(exhibition); exhibitionFloors = buildExhibitionMeshes(exhibition, geometry, state.layoutDraft, objects, loadTexture,scenographyObjectIds(state.scenography),state.scenography,state.projectCanvas,state.temporaryExhibition);
    clearGroup(scenographyRoot);buildWalkinLandscape(scenographyRoot,state.scenography,objects,loadTexture);
    clearGroup(temporaryRoot);buildTemporaryExhibition(temporaryRoot,state.temporaryExhibition,state.parameters);feelingMaterials();placeView(true);
  }
  function move(forward, lateral, step = 0.45) {
    if (state.view !== 'eye') return;
    const displacement = { x: (Math.sin(eyeYaw) * forward + Math.cos(eyeYaw) * lateral) * step,
      z: (-Math.cos(eyeYaw) * forward + Math.sin(eyeYaw) * lateral) * step };
    const from = { x: camera.position.x, z: camera.position.z };
    const next = state.layoutDraft ? moveLayoutVisitor(state.layoutDraft, geometry, eyeFloor, from, displacement)
      : moveVisitor(geometry, eyeFloor, from, displacement);
    if(eyeFloor==='lg2'&&state.temporaryExhibition?.enabled){
      const steps=Math.max(1,Math.ceil(Math.hypot(next.x-from.x,next.z-from.z)/.06));let last=from;
      for(let i=1;i<=steps;i++){const sample={x:from.x+(next.x-from.x)*i/steps,z:from.z+(next.z-from.z)*i/steps};if(exhibitionBlocks(state.temporaryExhibition,sample)){next.x=last.x;next.z=last.z;next.blocked=true;break;}last=sample;}
    }
    if(eyeFloor==='lg2'&&state.scenography?.enabled){
      const distance=Math.hypot(next.x-from.x,next.z-from.z),steps=Math.max(1,Math.ceil(distance/.06));let last=from;
      for(let i=1;i<=steps;i++){const sample={x:from.x+(next.x-from.x)*i/steps,z:from.z+(next.z-from.z)*i/steps};if(scenographyBlocks(state.scenography,sample)){next.x=last.x;next.z=last.z;next.blocked=true;break;}last=sample;}
    }
    camera.position.x = next.x; camera.position.z = next.z; lookEye();
    eyeStatus.textContent = next.blocked ? 'Stopped at a wall, column, floor edge, assumed stair or artwork proxy.' : `${eyeFloor.toUpperCase()}/F · moving within the walkable floor. Position ${next.x.toFixed(1)}, ${next.z.toFixed(1)} m (assumed).`;
    lastBlocked = next.blocked;
    notify(next.blocked ? 'movement-blocked' : 'visitor-move');
  }
  function draw(time) {
    if (disposed) return;
    const dt = Math.min(0.05, (time - previousTime) / 1000 || 0); previousTime = time;
    if (state.view === 'eye') {
      let forward = 0, lateral = 0;
      if (pressed.has('w') || pressed.has('arrowup')) forward++;
      if (pressed.has('s') || pressed.has('arrowdown')) forward--;
      if (pressed.has('a')) lateral--; if (pressed.has('d')) lateral++;
      if (pressed.has('arrowleft')) { eyeYaw -= dt * 1.4; lookEye(); notify('visitor-turn'); }
      if (pressed.has('arrowright')) { eyeYaw += dt * 1.4; lookEye(); notify('visitor-turn'); }
      if (forward || lateral) move(forward, lateral, dt * 1.7 / Math.max(1, Math.hypot(forward, lateral)));
    } else controls.update();
    renderer.render(scene, camera); frameId = window.requestAnimationFrame(draw);
  }
  function resize() {
    const { width, height } = stage.getBoundingClientRect();
    const w = Math.max(1, width), h = Math.max(280, height);
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    fitView();
  }
  function keydown(event) {
    const key = event.key.toLowerCase();
    if (state.view !== 'eye' || !['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) return;
    event.preventDefault(); pressed.add(key);
  }
  function keyup(event) { pressed.delete(event.key.toLowerCase()); }
  function blur() { pressed.clear(); pointer = null; }
  function pointerDown(event) {
    canvas.focus({ preventScroll: true });
    if (state.view !== 'eye') return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY }; canvas.setPointerCapture(event.pointerId);
  }
  function pointerMove(event) {
    if (!pointer || state.view !== 'eye') return;
    eyeYaw -= (event.clientX - pointer.x) * 0.005;
    eyePitch = THREE.MathUtils.clamp(eyePitch - (event.clientY - pointer.y) * 0.004, -0.75, 0.65);
    pointer.x = event.clientX; pointer.y = event.clientY; lookEye(); notify('visitor-look');
  }
  function pointerUp() { pointer = null; }
  function click(event) {
    const numbering=event.target.closest('[data-model-numbering]');
    if(numbering){state.showNumbers=numbering.checked;visibility();return;}
    const moveButton = event.target.closest('[data-move]'), floorButton = event.target.closest('[data-eye-floor]');
    if (floorButton) {
      placeEye(floorButton.dataset.eyeFloor); return;
    }
    if (!moveButton) {
      if (event.target === canvas && state.layoutDraft && typeof onPlacementSelect === 'function') {
        const bounds = canvas.getBoundingClientRect(), ray = new THREE.Raycaster();
        ray.setFromCamera(new THREE.Vector2((event.clientX - bounds.left) / bounds.width * 2 - 1, -(event.clientY - bounds.top) / bounds.height * 2 + 1), camera);
        const visible = object => { for (let parent = object; parent; parent = parent.parent) if (!parent.visible) return false; return true; };
        const selected = ray.intersectObjects([...model.children, ...exhibition.children], true).find(hit => (hit.object.isMesh||hit.object.isSprite) && visible(hit.object));
        if (selected?.object.userData.placementId) onPlacementSelect(selected.object.userData.placementId);
      }
      return;
    }
    const action = moveButton.dataset.move;
    if (action === 'turn-left' || action === 'turn-right') { eyeYaw += action === 'turn-left' ? -0.2 : 0.2; lookEye(); notify('visitor-turn'); }
    else move(action === 'forward' ? 1 : action === 'back' ? -1 : 0, action === 'right' ? 1 : action === 'left' ? -1 : 0);
  }
  function contextLost(event) {
    event.preventDefault(); pressed.clear();
    status.textContent = 'WebGL view interrupted. Refresh to rebuild the view; saved parameters remain available.';
  }
  const orbitChange = () => { if (state.view !== 'eye') notify('orbit-change'); };
  controls.addEventListener('change', orbitChange);
  stage.addEventListener('click', click);
  canvas.addEventListener('keydown', keydown); canvas.addEventListener('keyup', keyup); canvas.addEventListener('blur', blur);
  canvas.addEventListener('pointerdown', pointerDown); canvas.addEventListener('pointermove', pointerMove);
  canvas.addEventListener('pointerup', pointerUp); canvas.addEventListener('pointercancel', pointerUp); canvas.addEventListener('webglcontextlost', contextLost);
  window.addEventListener('blur', blur);
  const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  resizeObserver?.observe(stage); window.addEventListener('resize', resize);
  resize(); rebuild(); frameId = window.requestAnimationFrame(draw);
  return {
    setLayoutDraft(value) {
      state.layoutDraft = value;
      clearGroup(exhibition); exhibitionFloors = buildExhibitionMeshes(exhibition, geometry, state.layoutDraft, objects, loadTexture,scenographyObjectIds(state.scenography),state.scenography,state.projectCanvas,state.temporaryExhibition); visibility();
      if (state.view === 'eye') placeEye(eyeFloor, 'layout-update-start');
    },
    setParameters(value) {
      state.parameters = normalizeParameters({ ...state.parameters, ...value }); rebuild();
    },
    setView(value) {
      if (!['axon', 'top', 'eye'].includes(value)) throw new TypeError('Unknown model view.');
      pressed.clear(); state.view = value; placeView(true);
    },
    setFloor(value) {
      if (!['both', 'lg1', 'lg2'].includes(value)) throw new TypeError('Unknown model floor.');
      pressed.clear(); state.floor = value;
      if (state.view === 'eye' && value !== 'both') placeEye(value);
      else { visibility(); if (state.view !== 'eye') placeView(true); }
    },
    setShowAssumptions(value) { state.showAssumptions = Boolean(value); visibility(); },
    setShowNumbers(value){state.showNumbers=Boolean(value);stage.querySelector('[data-model-numbering]').checked=state.showNumbers;visibility();},
    setProjectCanvas(value){state.projectCanvas=value;clearGroup(exhibition);exhibitionFloors=buildExhibitionMeshes(exhibition,geometry,state.layoutDraft,objects,loadTexture,scenographyObjectIds(state.scenography),state.scenography,state.projectCanvas,state.temporaryExhibition);visibility();},
    setTemporaryExhibition(value){state.temporaryExhibition=value;exhibitionFill.intensity=value?.enabled?1.7:0;clearGroup(temporaryRoot);buildTemporaryExhibition(temporaryRoot,value,state.parameters);visibility();},
    setTemporaryCamera(id){
      const preset=state.temporaryExhibition?.cameras.find(c=>c.id===id);if(!preset)return;
      pressed.clear();controls.enabled=false;state.view='eye';state.floor='lg2';eyeFloor='lg2';
      camera.position.set(...preset.position);camera.fov=66;
      const [x,y,z]=preset.target,dx=x-camera.position.x,dz=z-camera.position.z;
      eyeYaw=Math.atan2(dx,-dz);eyePitch=Math.atan2(y-camera.position.y,Math.hypot(dx,dz));
      camera.updateProjectionMatrix();lookEye();visibility();notify('temporary-'+id);
    },
    setScenography(value){
      state.scenography=value;clearGroup(scenographyRoot);buildWalkinLandscape(scenographyRoot,value,objects,loadTexture);
      clearGroup(exhibition);exhibitionFloors=buildExhibitionMeshes(exhibition,geometry,state.layoutDraft,objects,loadTexture,scenographyObjectIds(value),value,state.projectCanvas,state.temporaryExhibition);feelingMaterials();visibility();
    },
    setScenographyCamera(id){
      const preset=SCENOGRAPHY_CAMERAS[id];if(!preset)return;
      pressed.clear();controls.enableDamping=false;controls.update();controls.enabled=false;
      state.view='eye';state.floor=preset.floor;eyeFloor=preset.floor;
      const sx=geometry.dimensions.hallWidth/10.8,sz=geometry.dimensions.hallDepth/10.8;
      camera.fov=preset.fov;camera.position.set(preset.position[0]*sx,geometry.floorY[preset.floor]+geometry.parameters.eyeHeight,preset.position[2]*sz);
      const adaptedLayout=state.scenography?.modules.some(m=>m.accessSide),adaptedBalcony=id==='balcony'&&adaptedLayout,adaptedEye=id==='eye'&&adaptedLayout;
      // After a real gallery-edge reflow, stand between the columns and near
      // the rail rather than reusing the old square-shell column-side point.
      // C4 views are real standing positions; no columns, rail or walls are
      // hidden to imitate the concept. The more oblique views expose layering.
      if(adaptedBalcony){camera.position.set(geometry.void.x0-.38,geometry.floorY.lg1+geometry.parameters.eyeHeight,geometry.dimensions.hallDepth*.625);camera.fov=68;}
      if(adaptedEye){camera.position.set(geometry.dimensions.hallWidth*.497,geometry.floorY.lg2+geometry.parameters.eyeHeight,geometry.dimensions.hallDepth*.940);camera.fov=72;}
      const targetX=adaptedBalcony?geometry.dimensions.hallWidth*.596:adaptedEye?geometry.dimensions.hallWidth*.583:preset.target[0]*sx,targetZ=adaptedBalcony?geometry.dimensions.hallDepth*.522:adaptedEye?geometry.dimensions.hallDepth*.448:preset.target[2]*sz;
      const dx=targetX-camera.position.x,dz=targetZ-camera.position.z;
      eyeYaw=Math.atan2(dx,-dz);eyePitch=Math.atan2((adaptedBalcony?2:preset.target[1])-camera.position.y,Math.hypot(dx,dz));
      camera.updateProjectionMatrix();lookEye();visibility();notify('scenography-'+id);
    },
    setArtworkCamera(id){
      const p=state.layoutDraft?.placements.find(p=>p.objectId===id),t=exhibition.userData.viewTargets?.find(t=>t.objectId===id),o=objects.find(o=>o.id===id);if(!p||!t)return;
      pressed.clear();controls.enableDamping=false;controls.update();controls.enabled=false;
      state.view='eye';state.floor=p.floorId;eyeFloor=p.floorId;
      const a=p.rotation*Math.PI/180,extra={x:Math.sin(a)*.9,z:Math.cos(a)*.9};
      const q=moveLayoutVisitor(state.layoutDraft,geometry,p.floorId,t,extra),safe=p.floorId!=='lg2'||!scenographyBlocks(state.scenography,q);
      const start=safe?q:t;camera.position.set(start.x,geometry.floorY[p.floorId]+geometry.parameters.eyeHeight,start.z);
      const centre=o?.kind==='interpretation'?1.23:o?.modelSpec?.kind==='screen'?p.height*.53:p.height/2;
      eyeYaw=Math.atan2(p.x-start.x,-(p.z-start.z));eyePitch=Math.atan2(geometry.floorY[p.floorId]+centre-camera.position.y,Math.hypot(p.x-start.x,p.z-start.z));
      camera.fov=60;camera.updateProjectionMatrix();lookEye();visibility();notify('mounted-object-view');
      status.textContent=o?.kind==='interpretation'?'Looking · 徐冰作品解读（非原作） · 假设展陈位置':'H · 媒体演示提案（非360原作复刻） · 假设展陈位置';modeNotice.hidden=true;
    },
    exportView(){
      // Fixed-aspect native model proof: independent of the narrow app panel.
      // No AI, material replacement or hidden building geometry is involved.
      const size=renderer.getSize(new THREE.Vector2()),ratio=renderer.getPixelRatio(),aspect=camera.aspect,savedPosition=camera.position.clone(),savedTarget=controls.target.clone();
      let dataUrl;try{renderer.setPixelRatio(1);renderer.setSize(1920,1080,false);camera.aspect=1920/1080;camera.updateProjectionMatrix();if(state.view!=='eye')fitView();renderer.render(scene,camera);dataUrl=canvas.toDataURL('image/png');}
      finally{renderer.setPixelRatio(ratio);renderer.setSize(size.x,size.y,false);camera.position.copy(savedPosition);controls.target.copy(savedTarget);controls.update();camera.aspect=aspect;camera.updateProjectionMatrix();renderer.render(scene,camera);}
      // Expose the native output as an ordinary visible image as well as a
      // download. It is not an AI rendering and does not change the camera.
      stage.querySelector('[data-native-export-preview]')?.remove();
      const dialog=document.createElement('dialog');dialog.dataset.nativeExportPreview='true';
      dialog.style.cssText='padding:16px;border:1px solid #cfd3c4;border-radius:12px;max-width:96vw;width:1280px;max-height:94vh;background:#fffef8';
      const header=document.createElement('div');header.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:14px;margin-bottom:10px';
      const title=document.createElement('strong');title.textContent='原生模型导出 · 1920 × 1080 · 非 AI 效果图';
      const link=document.createElement('a');link.download='4D-Curator-Feeling-'+eyeFloor+'-'+state.view+'-1920.png';link.href=dataUrl;link.dataset.nativeExportDownload='true';link.textContent='下载 PNG';
      const close=document.createElement('button');close.type='button';close.textContent='关闭预览';close.addEventListener('click',()=>dialog.close());
      const img=document.createElement('img');img.src=dataUrl;img.alt='Current native 3D model export, 1920 by 1080 pixels';img.dataset.nativeExportImage='true';img.style.cssText='display:block;width:100%;max-height:78vh;object-fit:contain;background:#eee';
      header.append(title,link,close);dialog.append(header,img);stage.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
      return {dataUrl,width:1920,height:1080,view:state.view,floor:eyeFloor};
    },
    captureView(){renderer.render(scene,camera);return {dataUrl:canvas.toDataURL('image/png'),floor:eyeFloor,position:camera.position.toArray(),direction:camera.getWorldDirection(new THREE.Vector3()).toArray(),fov:camera.fov};},
    dispose() {
      if (disposed) return; disposed = true; window.cancelAnimationFrame(frameId);
      controls.removeEventListener('change', orbitChange); controls.dispose(); resizeObserver?.disconnect(); window.removeEventListener('resize', resize); window.removeEventListener('blur', blur);
      stage.removeEventListener('click', click); canvas.removeEventListener('keydown', keydown); canvas.removeEventListener('keyup', keyup); canvas.removeEventListener('blur', blur);
      canvas.removeEventListener('pointerdown', pointerDown); canvas.removeEventListener('pointermove', pointerMove);
      canvas.removeEventListener('pointerup', pointerUp); canvas.removeEventListener('pointercancel', pointerUp); canvas.removeEventListener('webglcontextlost', contextLost);
      clearGroup(model); clearGroup(exhibition); clearGroup(scenographyRoot);clearGroup(temporaryRoot);concreteTexture.dispose();sun.shadow.map?.dispose(); sun.shadow.mapPass?.dispose(); renderer.dispose(); root.replaceChildren();
    },
  };
}
