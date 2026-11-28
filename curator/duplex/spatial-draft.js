import { buildDuplexGeometry, normalizeParameters, isVisitorPositionValid } from './model-geometry.js';

export const SPATIAL_DRAFT_NOTICE = 'Suggested study layout · rule-based, not AI-generated. Study models use documented artwork images when collected. Supports, incomplete views, equipment and uncertain dimensions remain explicit assumptions; installation, loans and safety are unverified.';
const list = value => Array.isArray(value) ? value : [];
const string = value => typeof value === 'string' ? value : '';
const round = value => Math.round(value * 1000) / 1000;
const hash = value => {
  let result = 2166136261;
  for (const character of JSON.stringify(value)) result = Math.imul(result ^ character.charCodeAt(0), 16777619);
  return (result >>> 0).toString(16).padStart(8, '0');
};

export function resolveSpatialInputs(scene) {
  const canvas = scene?.projectCanvas || {}, nodes = list(canvas.nodes), byId = new Map(nodes.map(node => [node.id, node]));
  const visiting = list(canvas.sequences?.visiting);
  if (!visiting.length) throw new Error('Choose a visiting order of artwork and note nodes on the project canvas first.');
  if (new Set(visiting).size !== visiting.length || visiting.some(id => !['object', 'note'].includes(byId.get(id)?.type))) {
    throw new Error('The visiting order contains missing, repeated or unsuitable nodes. Choose current artwork and note nodes.');
  }
  const roots = [...visiting, ...nodes.filter(node => node.type === 'module' && node.moduleId === 'flow').map(node => node.id)];
  const incoming = new Map();
  for (const edge of list(canvas.connections).filter(edge => edge.type === 'context')) {
    if (!incoming.has(edge.to)) incoming.set(edge.to, []);
    incoming.get(edge.to).push(edge.from);
  }
  const visited = new Set(roots), contextNodeIds = [], queue = [...roots];
  for (let index = 0; index < queue.length; index++) {
    for (const id of incoming.get(queue[index]) || []) {
      if (visited.has(id) || !byId.has(id)) continue;
      visited.add(id); contextNodeIds.push(id); queue.push(id);
    }
  }
  const selectedIds = [...new Set([...roots, ...contextNodeIds])];
  const selectedNodes = selectedIds.map(id => byId.get(id));
  const objectIds = [...new Set(selectedNodes.filter(node => node.type === 'object').map(node => node.objectId))];
  const objectMap = new Map(list(scene?.objects).map(object => [object.id, object]));
  const theme = Object.fromEntries(['statement', 'story', 'audience'].map(key => [key, string(scene?.theme?.[key])]));
  const sourceSnapshot = {
    visiting: [...visiting], contextNodeIds, theme, parameters: normalizeParameters(scene?.space?.parameters),
    objects: objectIds.map(id => {
      const object = objectMap.get(id);
      return { id, title: string(object?.title), medium: string(object?.medium), dimensions: string(object?.dimensions), floorId: object?.floorId || 'both',
        ...(object?.assets?{assets:structuredClone(object.assets)}:{}),...(object?.modelSpec?{modelSpec:structuredClone(object.modelSpec)}:{}),...(object?.missingMaterials?{missingMaterials:object.missingMaterials}:{}) };
    }),
    nodes: selectedNodes.map(node => {
      const object = objectMap.get(node.objectId), reference = list(scene?.space?.references).find(item => item.id === node.referenceId);
      const sourceBody = node.type === 'module' ? ({ theme: theme.statement, space: scene?.space?.notes, objects: scene?.objectsNotes, flow: scene?.audienceFlow?.notes }[node.moduleId])
        : node.type === 'object' ? [string(object?.interpretation),string(object?.note)].filter(Boolean).join('\n') : node.type === 'reference' ? reference?.notes : '';
      return { id: node.id, type: node.type, title: string(node.title) || string(object?.title) || string(reference?.title),
        body: (string(node.body) || string(sourceBody)).slice(0, 5000),
        objectId: string(node.objectId), moduleId: string(node.moduleId), referenceId: string(node.referenceId) };
    }),
  };
  const modules = new Set(contextNodeIds.map(id => byId.get(id)?.moduleId));
  const fallback = ['theme', 'space'].filter(module => !modules.has(module));
  return { sourceSnapshot, byId, objectMap, fallback };
}

export function isSpatialDraftStale(scene, draft) {
  if (!draft) return false;
  try { return JSON.stringify(resolveSpatialInputs(scene).sourceSnapshot) !== JSON.stringify(draft.sourceSnapshot); }
  catch { return true; }
}

// Recorded image dimensions inform only the panel face. Support depths, display
// cases and immersive zones remain explicit editing assumptions, not artworks.
export function proxyDimensions(object) {
  if (object.modelSpec) {
    const m=object.modelSpec;
    return {width:m.displayWidth||m.width,depth:m.displayDepth||m.depth,height:m.displayHeight||m.height,
      dimensionNote:`Dossier ${m.kind}${m.kind==='handscroll'?' · partial-unroll case':''} · source size ${m.width} W × ${m.height} H × ${m.depth} D m; certainty: W ${m.certainty.width}, H ${m.certainty.height}, D ${m.certainty.depth}. ${m.notes}`};
  }
  const profiles = {
    'shanshui-early-spring': [1.081, 0.25, 1.583, 'Panel face uses the recorded 108.1 × 158.3 cm image. The 0.25 m support depth and mount are assumed.'],
    'shanshui-pure-distance': [3, 0.9, 0.9, 'Assumed 3 m partial-unroll display case, not the complete 8.891 m handscroll. Case, mount and which section to show need a decision.'],
    'shanshui-tongson-landscape': [1.528, 0.25, 1.017, 'Panel face uses the recorded 152.8 × 101.7 cm overall size. Frame and 0.25 m support depth remain unverified.'],
    'shanshui-spiritual-mountains-3': [0.961, 0.25, 1.783, 'Panel face uses the recorded 96.1 × 178.3 cm image. Frame and 0.25 m support depth remain unverified.'],
    'shanshui-background-story-7': [3, 1.2, 1.8, 'Assumed 3 × 1.2 × 1.8 m lightbox proxy. Version dimensions, base, power and front/back viewing access are unresolved.'],
    'shanshui-eternal-landscape': [2.4, 2.4, 1.8, 'Assumed 2.4 × 2.4 m experience-zone proxy. It is not a rebuilt VR system or a verified projection enclosure.'],
  };
  const profile = profiles[object.id];
  if (profile) {
    const expectedPairs = {
      'shanshui-early-spring': [158.3, 108.1],
      'shanshui-pure-distance': [46.5, 889.1],
      'shanshui-tongson-landscape': [101.7, 152.8],
      'shanshui-spiritual-mountains-3': [178.3, 96.1],
    };
    const expected = expectedPairs[object.id];
    // This recognizes the original research-card numbers only. It is not a
    // parser for edited artwork sizes, unit changes or installation envelopes.
    if (expected) {
      const pair = string(object.dimensions).match(/([\d.]+)\s*×\s*(?:横)?([\d.]+)\s*cm/i);
      const matchesOriginal = pair && expected.every((number, index) => Math.abs(number - Number(pair[index + 1])) < 0.00001);
      if (!matchesOriginal) return { width: profile[0], depth: profile[1], height: profile[2],
        dimensionNote: 'Default proxy profile; current edited dimensions are not parsed/confirmed. Adjust manually. This volume does not claim to match the current artwork or installation dimensions.' };
    }
    return { width: profile[0], depth: profile[1], height: profile[2], dimensionNote: profile[3] };
  }
  return { width: 1.2, depth: 0.5, height: 1.3,
    dimensionNote: 'Generic 1.2 × 0.5 × 1.3 m proxy. Actual dimensions, medium-specific support and installation requirements are unresolved.' };
}

export function placementPolygon(placement, padding = 0) {
  const angle = placement.rotation * Math.PI / 180, c = Math.cos(angle), s = Math.sin(angle);
  const w = placement.width / 2 + padding, d = placement.depth / 2 + padding;
  return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => ({ x: placement.x + c * x + s * z, z: placement.z - s * x + c * z }));
}

function overlaps(a, b, gap = 0.2) {
  const polygons = [placementPolygon(a, gap / 2), placementPolygon(b, gap / 2)];
  for (const polygon of polygons) {
    for (let index = 0; index < 2; index++) {
      const start = polygon[index], end = polygon[index + 1], axis = { x: -(end.z - start.z), z: end.x - start.x };
      const intervals = polygons.map(points => points.map(point => point.x * axis.x + point.z * axis.z));
      if (Math.max(...intervals[0]) <= Math.min(...intervals[1]) || Math.max(...intervals[1]) <= Math.min(...intervals[0])) return false;
    }
  }
  return true;
}

export function validatePlacementUpdate(scene, draft, candidate, geometry = buildDuplexGeometry(scene?.space?.parameters)) {
  const errors = [];
  if (!candidate || !['lg1', 'lg2'].includes(candidate.floorId)) return { valid: false, errors: ['Choose LG1 or LG2 for the placement.'] };
  for (const key of ['x', 'z', 'rotation', 'width', 'depth', 'height']) {
    if (!Number.isFinite(candidate[key])) errors.push(`${key} must be a finite number.`);
  }
  if (errors.length) return { valid: false, errors };
  if (Math.abs(candidate.x) > 100 || Math.abs(candidate.z) > 100 || Math.abs(candidate.rotation) > 360) errors.push('Position or rotation is outside the editing range.');
  if (['width', 'depth', 'height'].some(key => candidate[key] < 0.05 || candidate[key] > 30)) errors.push('Proxy dimensions must be between 0.05 and 30 m.');
  if (errors.length) return { valid: false, errors };
  const angle = candidate.rotation * Math.PI / 180, c = Math.cos(angle), s = Math.sin(angle);
  const nx = Math.max(1, Math.ceil(candidate.width / 0.2)), nz = Math.max(1, Math.ceil(candidate.depth / 0.2));
  outer: for (let ix = 0; ix <= nx; ix++) {
    for (let iz = 0; iz <= nz; iz++) {
      const x = candidate.width * (ix / nx - 0.5), z = candidate.depth * (iz / nz - 0.5);
      const point = { x: candidate.x + c * x + s * z, z: candidate.z - s * x + c * z };
      if (!isVisitorPositionValid(geometry, candidate.floorId, point, 0.045)) {
        errors.push('The proxy footprint meets a wall, column, void, floor edge or assumed stair.'); break outer;
      }
      if (candidate.floorId === 'lg1' && candidate.height > 2.9) { errors.push('The proxy exceeds the assumed upper clearance.'); break outer; }
      if (candidate.floorId === 'lg2' && candidate.height > geometry.roof - 0.15) { errors.push('The proxy exceeds the assumed roof level.'); break outer; }
      if (candidate.floorId === 'lg2' && candidate.height > geometry.parameters.upperElevation - geometry.parameters.slabThickness - 0.1
        && geometry.slabs.some(slab => slab.floor === 'lg1' && inside(point, slab.rect) && !slab.holes.some(hole => inside(point, hole)))) {
        errors.push('The proxy meets the assumed upper slab.'); break outer;
      }
    }
  }
  if (list(draft?.placements).some(other => other.id !== candidate.id && other.floorId === candidate.floorId && overlaps(candidate, other))) {
    errors.push('The proxy overlaps another placement or its assumed 0.2 m separation.');
  }
  return { valid: errors.length === 0, errors };
}

function inside(point, r) { return point.x >= r.x0 && point.x <= r.x1 && point.z >= r.z0 && point.z <= r.z1; }

export function updateDraftPlacement(scene, draft, placementId, patch) {
  if (!draft || !list(draft.placements).some(item => item.id === placementId)) throw new Error('This placement no longer exists.');
  if (!patch || Object.keys(patch).some(key => !['floorId', 'x', 'z', 'rotation', 'width', 'depth', 'height'].includes(key))) throw new Error('Unsupported placement edit.');
  const previous = draft.placements.find(item => item.id === placementId), candidate = { ...previous, ...patch, assumed: true };
  if (['width', 'depth', 'height'].some(key => Object.hasOwn(patch, key))) {
    const recorded = list(draft.sourceSnapshot?.objects).find(object => object.id === candidate.objectId)?.dimensions || 'unresolved';
    candidate.dimensionNote = `Manual proxy size ${[candidate.width,candidate.depth,candidate.height].map(value=>Number(value.toFixed(3))).join(' × ')} m. Actual installation dimensions remain unverified. Source card dimensions: ${recorded}`;
  }
  const validation = validatePlacementUpdate(scene, draft, candidate);
  if (!validation.valid) throw new Error(validation.errors.join(' '));
  return { ...structuredClone(draft), placements: draft.placements.map(item => item.id === placementId ? candidate : structuredClone(item)) };
}

function candidates(geometry, floor) {
  const { hallWidth: w, hallDepth: d, northGalleryDepth: n, westWingWidth: west } = geometry.dimensions;
  const preferred = floor === 'lg2' ? [[w * 0.7, d * 0.8], [w * 0.36, d * 0.25], [w * 0.7, d * 0.43], [w * 0.45, d * 0.67], [w + 1.65, d * 0.83]]
    : [[w * 0.65, -n * 0.55], [-west * 0.52, -n * 0.55], [w * 0.25, -n * 0.65], [w + geometry.parameters.overallWidth * 0.1875, -n * 0.5]];
  const result = preferred.map(([x, z]) => ({ x, z }));
  for (const slab of geometry.slabs.filter(item => item.floor === floor && !item.id.includes('connection'))) {
    for (let z = slab.rect.z0 + 0.65; z <= slab.rect.z1 - 0.5; z += 0.55) {
      for (let x = slab.rect.x0 + 0.65; x <= slab.rect.x1 - 0.5; x += 0.55) result.push({ x: round(x), z: round(z) });
    }
  }
  return result;
}

export function buildSpatialDraft(scene) {
  const inputs = resolveSpatialInputs(scene), { sourceSnapshot, byId, objectMap, fallback } = inputs;
  const geometry = buildDuplexGeometry(sourceSnapshot.parameters), placements = [], encounters = [], unplaced = [], requirements = [];
  const pools = { lg1: candidates(geometry, 'lg1'), lg2: candidates(geometry, 'lg2') }, placementByObject = new Map();
  const storyObjects = sourceSnapshot.visiting.map(id => byId.get(id)).filter(node => node.type === 'object');
  let artworkIndex = 0;
  for (const nodeId of sourceSnapshot.visiting) {
    const node = byId.get(nodeId);
    if (node.type === 'note') { encounters.push({ nodeId, type: 'note', placementId: '', title: string(node.title), text: string(node.body) }); continue; }
    const object = objectMap.get(node.objectId);
    if (!object) {
      unplaced.push({ nodeId, objectId: node.objectId, reason: 'The source object is unavailable.' });
      encounters.push({ nodeId, type: 'object', placementId: '', title: string(node.title), text: '' }); continue;
    }
    if (!placementByObject.has(object.id)) {
      const size = proxyDimensions(object), preferred = object.floorId === 'lg1' || object.floorId === 'lg2' ? object.floorId
        : artworkIndex < Math.ceil(storyObjects.length * 0.6) ? 'lg2' : 'lg1';
      const floors = object.floorId === 'both' ? [preferred, preferred === 'lg1' ? 'lg2' : 'lg1'] : [preferred];
      let placement = null;
      for (const floorId of floors) {
        for (const point of pools[floorId]) {
          const candidate = { id: `p-${object.id.slice(0, 42)}-${hash(nodeId)}`, objectId: object.id, floorId, ...point, rotation: 0,
            width: size.width, depth: size.depth, height: size.height, assumed: true, dimensionNote: size.dimensionNote };
          if (validatePlacementUpdate(scene, { placements }, candidate, geometry).valid) { placement = candidate; break; }
        }
        if (placement) break;
      }
      requirements.push({ objectId: object.id, text: `${size.dimensionNote} Confirm loan / reproduction rights, installation support and medium-specific conditions before design approval.` });
      if (placement) { placements.push(placement); placementByObject.set(object.id, placement); }
      else unplaced.push({ nodeId, objectId: object.id, reason: 'No non-overlapping proxy footprint fitted the selected floor and current assumed shell. Edit dimensions or placement manually; no installation fit is certified.' });
      artworkIndex++;
    }
    encounters.push({ nodeId, type: 'object', placementId: placementByObject.get(object.id)?.id || '', title: string(object.title), text: '' });
  }
  const first = encounters[0], last = encounters.at(-1);
  const noteText = encounter => [encounter.title, encounter.text].filter(Boolean).join('\n');
  return {
    id: `layout-${hash(sourceSnapshot)}`, schemaVersion: 'duplex-layout-1.0', method: 'deterministic-manual-draft', sourceSnapshot,
    placements, encounters, intro: first?.type === 'note' ? noteText(first) : '',
    outro: encounters.length > 1 && last?.type === 'note' ? noteText(last) : '',
    notes: [SPATIAL_DRAFT_NOTICE,
      `Effective inputs: ${sourceSnapshot.visiting.length} chosen visiting nodes; ${sourceSnapshot.contextNodeIds.length} context ancestors resolved using incoming context edges only. Context links supply source notes; no AI nodes are executed.`,
      `Theme and Space use their current project fields.${fallback.length ? ` Fallback inputs, not explicitly linked as context ancestors: ${fallback.join(', ')}.` : ' Both are explicitly linked as context ancestors.'}`,
      'Default floor suggestions put earlier unassigned works on LG2 and later works on LG1. Your object records and visiting order remain unchanged.',
      'Intro / outro annotations use only chosen first / last note nodes. Cross-floor connections stay schematic; routes are proposals, not measured or approved circulation.'],
    unplaced, requirements,
  };
}

export function isLayoutVisitorPositionValid(draft, geometry, floor, point, radius = 0.22) {
  if (!isVisitorPositionValid(geometry, floor, point, radius)) return false;
  for (const placement of list(draft?.placements).filter(item => item.floorId === floor)) {
    const angle = placement.rotation * Math.PI / 180, c = Math.cos(angle), s = Math.sin(angle);
    const dx = point.x - placement.x, dz = point.z - placement.z, x = c * dx - s * dz, z = s * dx + c * dz;
    const nearX = Math.max(-placement.width / 2, Math.min(placement.width / 2, x));
    const nearZ = Math.max(-placement.depth / 2, Math.min(placement.depth / 2, z));
    if (Math.hypot(x - nearX, z - nearZ) < radius) return false;
  }
  return true;
}

export function moveLayoutVisitor(draft, geometry, floor, from, displacement, radius = 0.22) {
  let point = { x: from.x, z: from.z }, blocked = false;
  const count = Math.max(1, Math.ceil(Math.hypot(displacement.x, displacement.z) / 0.08));
  for (let index = 1; index <= count; index++) {
    const next = { x: from.x + displacement.x * index / count, z: from.z + displacement.z * index / count };
    if (!isLayoutVisitorPositionValid(draft, geometry, floor, next, radius)) { blocked = true; break; }
    point = next;
  }
  return { ...point, blocked };
}

export function getArtworkVisitorStart(draft,geometry,floor){
  const placement=list(draft?.placements).find(p=>p.floorId===floor);
  if(placement){
    const angle=placement.rotation*Math.PI/180,forward={x:Math.sin(angle),z:Math.cos(angle)},side={x:Math.cos(angle),z:-Math.sin(angle)};
    for(const distance of [Math.max(3,placement.height*.9),2.5,2,1.8,4,5,1.4])for(const offset of [0,-.65,.65,-1,1]){
      const point={x:placement.x+forward.x*(distance+placement.depth/2)+side.x*offset,z:placement.z+forward.z*(distance+placement.depth/2)+side.z*offset};
      if(isLayoutVisitorPositionValid(draft,geometry,floor,point))return {point,placement};
    }
  }
  return {point:getLayoutVisitorStart(draft,geometry,floor),placement};
}

export function getLayoutVisitorStart(draft, geometry, floor, preferred = geometry.starts[floor]) {
  if (isLayoutVisitorPositionValid(draft, geometry, floor, preferred)) return preferred;
  const points = candidates(geometry, floor).sort((a, b) => Math.hypot(a.x - preferred.x, a.z - preferred.z) - Math.hypot(b.x - preferred.x, b.z - preferred.z));
  for (const point of points) if (isLayoutVisitorPositionValid(draft, geometry, floor, point)) return point;
  throw new Error(`No legal visitor starting point on ${floor} outside the current proxies.`);
}

function viewpoint(draft, geometry, placement) {
  for (const local of [[0, placement.depth / 2 + 0.75], [0, -placement.depth / 2 - 0.75], [placement.width / 2 + 0.75, 0], [-placement.width / 2 - 0.75, 0]]) {
    const a = placement.rotation * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const point = { x: placement.x + c * local[0] + s * local[1], z: placement.z - s * local[0] + c * local[1] };
    if (isLayoutVisitorPositionValid(draft, geometry, placement.floorId, point)) return point;
  }
  return null;
}

function routeGrid(draft, geometry, floor) {
  const step = 0.4, b = geometry.bounds, width = Math.ceil((b.x1 - b.x0) / step) + 1, depth = Math.ceil((b.z1 - b.z0) / step) + 1;
  const points = new Map(), edges = new Map();
  for (let z = 0; z < depth; z++) for (let x = 0; x < width; x++) {
    const point = { x: round(b.x0 + x * step), z: round(b.z0 + z * step) };
    if (isLayoutVisitorPositionValid(draft, geometry, floor, point)) points.set(z * width + x, point);
  }
  const nearest = point => [...points].filter(([, p]) => Math.hypot(p.x - point.x, p.z - point.z) < 0.65)
    .sort((a, b) => Math.hypot(a[1].x - point.x, a[1].z - point.z) - Math.hypot(b[1].x - point.x, b[1].z - point.z))
    .find(([, p]) => !moveLayoutVisitor(draft, geometry, floor, point, { x: p.x - point.x, z: p.z - point.z }).blocked)?.[0];
  return (from, to) => {
    const first = nearest(from), last = nearest(to);
    if (first === undefined || last === undefined) return null;
    const queue = [first], parent = new Map([[first, null]]);
    for (let index = 0; index < queue.length && !parent.has(last); index++) {
      const id = queue[index], p = points.get(id);
      for (const next of [id + 1, id - 1, id + width, id - width]) {
        if (parent.has(next) || !points.has(next)) continue;
        const n = points.get(next);
        if (Math.hypot(n.x - p.x, n.z - p.z) > step + 0.01) continue;
        const edgeKey = `${Math.min(id, next)}:${Math.max(id, next)}`;
        if (!edges.has(edgeKey)) edges.set(edgeKey, !moveLayoutVisitor(draft, geometry, floor, p, { x: n.x - p.x, z: n.z - p.z }).blocked);
        if (!edges.get(edgeKey)) continue;
        parent.set(next, id); queue.push(next);
      }
    }
    if (!parent.has(last)) return null;
    const path = [to];
    for (let id = last; id !== null; id = parent.get(id)) path.push(points.get(id));
    path.push(from); path.reverse();
    return path.filter((point, index) => index === 0 || index === path.length - 1 ||
      Math.abs((point.x - path[index - 1].x) * (path[index + 1].z - point.z) - (point.z - path[index - 1].z) * (path[index + 1].x - point.x)) > 0.00001);
  };
}

export function buildDraftPaths(draft, parameters) {
  const geometry = buildDuplexGeometry(parameters || draft?.sourceSnapshot?.parameters), placements = new Map(list(draft?.placements).map(item => [item.id, item]));
  const segments = [], transitions = [], unrouted = [], annotations = [], grids = {};
  let previous = null, previousNodeId = '', floor = list(draft?.placements)[0]?.floorId || 'lg2';
  let point = getLayoutVisitorStart(draft, geometry, floor);
  for (const [index, encounter] of list(draft?.encounters).entries()) {
    if (encounter.type === 'note') {
      annotations.push({ nodeId: encounter.nodeId, floorId: floor, ...point, text: encounter.text, title: encounter.title, order: index + 1,
        role: index === 0 ? 'intro' : index === draft.encounters.length - 1 ? 'outro' : 'note' }); continue;
    }
    const placement = placements.get(encounter.placementId);
    if (!placement) continue;
    const target = viewpoint(draft, geometry, placement);
    if (!target) { unrouted.push({ fromNodeId: previousNodeId, toNodeId: encounter.nodeId, reason: 'No clear assumed viewing point beside this proxy.' }); continue; }
    if (placement.floorId !== floor) {
      transitions.push({ fromNodeId: previousNodeId, toNodeId: encounter.nodeId, fromFloorId: floor, toFloorId: placement.floorId, status: 'schematic; stair endpoints unregistered; no continuous walk' });
      floor = placement.floorId; point = getLayoutVisitorStart(draft, geometry, floor); previous = null;
    }
    grids[floor] ||= routeGrid(draft, geometry, floor);
    const points = grids[floor](point, target);
    if (points) segments.push({ floorId: floor, fromNodeId: previousNodeId, toNodeId: encounter.nodeId, fromPlacementId: previous?.id || '', toPlacementId: placement.id, points });
    else unrouted.push({ fromNodeId: previousNodeId, toNodeId: encounter.nodeId, reason: 'No connected floor path found at the schematic route resolution; no straight line was substituted.' });
    previous = placement; previousNodeId = encounter.nodeId; point = target;
  }
  return { segments, transitions, unrouted, annotations, notice: 'Floor paths avoid the current shell and proxy footprints. They are suggested viewing links, not approved visitor circulation or measured distances.' };
}
