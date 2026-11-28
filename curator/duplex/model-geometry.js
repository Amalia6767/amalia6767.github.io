import {applyVrArchitecture} from './vr-architecture.js';
// Tai Kwun Duplex Studio: a calibratable relationship model, not a survey.
// LG2 is the lower level. LG1 is the upper level. All metre values below are
// explicit demonstration assumptions; the brochure's 7 m / 3 m are headrooms
// and are deliberately not equations for the inter-floor elevation.
export const DEFAULT_PARAMETERS = Object.freeze({
  overallWidth: 24,
  overallDepth: 18,
  upperElevation: 3.6,
  wallThickness: 0.3,
  slabThickness: 0.22,
  voidWidth: 7,
  voidDepth: 7.9,
  stairX: 1,
  stairZ: 5.8,
  stairWidth: 1.2,
  stairRun: 4.8,
  columnSize: 0.48,
  columnOffset: 0,
  eyeHeight: 1.6,
  hallWidth: 10.8,
  hallDepth: 10.8,
  upperRoofSpan: 3,
  southWindowCount: 2,
  vrDetailLevel: 0,
});

const assumption = 'assumed';
export const PARAMETER_DEFINITIONS = Object.freeze([
  { key: 'overallWidth', label: 'Overall width', min: 18, max: 36, step: 0.1, unit: 'm', source: 'Official diagram proportions; unmeasured', status: assumption },
  { key: 'overallDepth', label: 'Overall depth', min: 14, max: 28, step: 0.1, unit: 'm', source: 'Assumed registration of the two diagrams', status: assumption },
  { key: 'upperElevation', label: 'LG1 elevation above LG2', min: 2.8, max: 4.8, step: 0.1, unit: 'm', source: 'Independent assumption; not 7 minus 3 m headroom', status: assumption },
  { key: 'wallThickness', label: 'Wall thickness', min: 0.15, max: 0.5, step: 0.01, unit: 'm', source: 'No measured wall section', status: assumption },
  { key: 'slabThickness', label: 'Slab thickness', min: 0.12, max: 0.4, step: 0.01, unit: 'm', source: 'No structural drawings', status: assumption },
  { key: 'voidWidth', label: 'Void width', min: 3.5, max: 12, step: 0.1, unit: 'm', source: 'O1 / W2 / W3 confirm existence; boundary unverified', status: assumption },
  { key: 'voidDepth', label: 'Void depth', min: 4, max: 13, step: 0.1, unit: 'm', source: 'O1 / W2 / W3 confirm existence; boundary unverified', status: assumption },
  { key: 'stairX', label: 'Stair centre X', min: 0.6, max: 3.5, step: 0.01, unit: 'm', source: 'O1 / W26 confirm existence only; assumed location', status: assumption },
  { key: 'stairZ', label: 'Stair centre Z', min: 2.5, max: 12, step: 0.01, unit: 'm', source: 'O1 / W26; endpoints unregistered', status: assumption },
  { key: 'stairWidth', label: 'Stair width', min: 0.8, max: 1.6, step: 0.01, unit: 'm', source: 'Schematic flight; unmeasured', status: assumption },
  { key: 'stairRun', label: 'Stair horizontal run', min: 3, max: 7, step: 0.1, unit: 'm', source: 'Straight flight assumed; treads are schematic', status: assumption },
  { key: 'columnSize', label: 'Column width', min: 0.3, max: 0.75, step: 0.01, unit: 'm', source: 'O1 / W3 visible columns; size unmeasured', status: assumption },
  { key: 'columnOffset', label: 'Visible column row X offset', min: -0.25, max: 0.5, step: 0.01, unit: 'm', source: 'Three schematic elements; not a complete grid', status: assumption },
  { key: 'eyeHeight', label: 'Visitor eye height', min: 1.3, max: 1.8, step: 0.05, unit: 'm', source: 'Demonstration camera setting', status: assumption },
  { key: 'hallWidth', label: '主厅三窗墙方向 / Hall width', min: 8, max: 22, step: .01, unit: 'm', source: 'Independent hall dimension; project calibration notes distinguish VR measurement from estimates', status: assumption },
  { key: 'hallDepth', label: '主厅另一方向 / Hall depth', min: 8, max: 20, step: .01, unit: 'm', source: 'Independent hall dimension; traced plan ratio until a second VR length is registered', status: assumption },
  { key: 'upperRoofSpan', label: 'LG1楼面至顶部基准 / Roof span', min: 2, max: 5, step: .01, unit: 'm', source: 'Roof reference minus upper floor reference; NOT the quoted clear headroom', status: assumption },
  { key: 'southWindowCount', label: '三窗墙开间 / Window bays', min: 1, max: 5, step: 1, unit: 'bays', source: 'Visible window bays; axes and exact openings need registration', status: assumption },
  { key: 'vrDetailLevel', label: 'VR建筑细节 / Observed architecture', min: 0, max: 1, step: 1, unit: '0 / 1', source: 'Opt-in VR appearance reconstruction; sizes / registration remain estimates', status: assumption },
]);

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const rounded = value => Math.round(value * 1e6) / 1e6;
const rect = (x0, z0, x1, z1) => ({ x0, z0, x1, z1 });
const definitions = new Map(PARAMETER_DEFINITIONS.map(definition => [definition.key, definition]));

// The sparse rental diagram is traced as independently shaped floor patches.
// It does not imply that the entire Block 01 outline is part of this venue.
export function planDimensions(parameters = DEFAULT_PARAMETERS) {
  const p = parameters;
  return {
    hallWidth: p.hallWidth ?? p.overallWidth * 0.45,
    hallDepth: p.hallDepth ?? p.overallDepth * 0.6,
    westWingWidth: p.overallWidth * 0.275,
    eastAnnexWidth: p.overallWidth * 0.275,
    northGalleryDepth: p.overallDepth * 0.35,
    southAnnexOverhang: p.overallDepth * 0.05,
  };
}

// UI normalization makes dependent constraints concrete. An API should first
// call validateGeometryParameters and reject errors rather than silently save
// a different value. Missing fields are filled from this explicit baseline.
export function normalizeParameters(value = {}) {
  const p = {};
  for (const [key, fallback] of Object.entries(DEFAULT_PARAMETERS)) {
    const definition = definitions.get(key);
    const candidate = typeof value?.[key] === 'number' && Number.isFinite(value[key]) ? value[key] : fallback;
    p[key] = clamp(candidate, definition.min, definition.max);
  }
  // Old projects retain their previous proportional shell until explicitly
  // saved with independently calibrated hall dimensions. No silent rescale.
  if (!Object.hasOwn(value,'hallWidth')) p.hallWidth=p.overallWidth*.45;
  if (!Object.hasOwn(value,'hallDepth')) p.hallDepth=p.overallDepth*.6;
  p.southWindowCount=Math.round(p.southWindowCount);
  p.vrDetailLevel=Math.round(p.vrDetailLevel);
  const { hallWidth: w, hallDepth: d } = planDimensions(p);
  // Keep a west balcony wide enough for the separately cut stair opening.
  p.voidWidth = Math.min(p.voidWidth, w - 2 * (p.stairWidth + 0.65));
  p.voidDepth = Math.min(p.voidDepth, d - 1.8);
  const westEdge = (w - p.voidWidth) / 2;
  p.stairX = clamp(p.stairX, p.stairWidth / 2 + 0.25, westEdge - p.stairWidth / 2 - 0.25);
  p.stairRun = Math.min(p.stairRun, d - 2.1);
  p.stairZ = clamp(p.stairZ, p.stairRun / 2 + 0.9, d - p.stairRun / 2 - 0.9);
  p.columnOffset = clamp(p.columnOffset, -Math.min(0.25, p.columnSize / 2), 0.5);
  for (const key of Object.keys(p)) p[key] = rounded(p[key]);
  return p;
}

export function validateGeometryParameters(value = {}) {
  const errors = [];
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { valid: false, errors: ['Parameters must be an object.'], parameters: normalizeParameters() };
  }
  for (const [key, candidate] of Object.entries(value)) {
    const definition = definitions.get(key);
    if (!definition) { errors.push(`Unknown parameter: ${key}`); continue; }
    if (typeof candidate !== 'number' || !Number.isFinite(candidate)) errors.push(`${key} must be a finite number.`);
    else if (candidate < definition.min || candidate > definition.max) errors.push(`${key} is outside ${definition.min}–${definition.max}.`);
  }
  const parameters = normalizeParameters(value);
  const expected={...DEFAULT_PARAMETERS,...value};
  if(!Object.hasOwn(value,'hallWidth'))expected.hallWidth=parameters.overallWidth*.45;
  if(!Object.hasOwn(value,'hallDepth'))expected.hallDepth=parameters.overallDepth*.6;
  for (const [key, candidate] of Object.entries(expected)) {
    if (definitions.has(key) && typeof candidate === 'number' && Number.isFinite(candidate)
      && Math.abs(parameters[key] - candidate) > 0.000002) {
      errors.push(`${key} conflicts with the current void, stair or envelope; compatible value: ${parameters[key]}.`);
    }
  }
  return { valid: errors.length === 0, errors, parameters };
}

export const MODEL_NOTICE = 'Approximate relationship model, not a survey or construction model. Dimensions, floor elevation, columns, windows and stair endpoints need calibration. The official 7 m / 3 m values are headrooms, not floor elevations.';

export function buildDuplexGeometry(value = {}) {
  const p = normalizeParameters(value);
  const dims = planDimensions(p);
  const w = dims.hallWidth, d = dims.hallDepth, n = dims.northGalleryDepth;
  const floorY = { lg2: 0, lg1: p.upperElevation };
  const roof = p.upperElevation + p.upperRoofSpan; // roof datum, NOT net service clearance
  const voidRect = rect((w - p.voidWidth) / 2, (d - p.voidDepth) / 2, (w + p.voidWidth) / 2, (d + p.voidDepth) / 2);
  const stairRect = rect(p.stairX - p.stairWidth / 2, p.stairZ - p.stairRun / 2, p.stairX + p.stairWidth / 2, p.stairZ + p.stairRun / 2);
  const annexStart = d * 0.64;
  const upperAnnexX = w + p.overallWidth * 0.1;
  const upperAnnexW = p.overallWidth * 0.175;
  const alcove = rect(w * 0.16, -d * 0.16, w * 0.84, 0);
  const slabs = [
    { id: 'lg2-hall', floor: 'lg2', rect: rect(0, 0, w, d), holes: [] },
    { id: 'lg2-north-alcove', floor: 'lg2', rect: alcove, holes: [] },
    { id: 'lg2-east-annex', floor: 'lg2', rect: rect(w, annexStart, w + dims.eastAnnexWidth, d + dims.southAnnexOverhang), holes: [] },
    { id: 'lg1-hall-balconies', floor: 'lg1', rect: rect(0, 0, w, d), holes: [voidRect, stairRect] },
    { id: 'lg1-north-gallery-and-west-room', floor: 'lg1', rect: rect(-dims.westWingWidth, -n, w, 0), holes: [] },
    { id: 'lg1-east-room', floor: 'lg1', rect: rect(upperAnnexX, -n, upperAnnexX + upperAnnexW, 0), holes: [] },
    { id: 'lg1-room-connection-assumption', floor: 'lg1', rect: rect(w, -1.5, upperAnnexX, 0), holes: [], status: 'assumed registration outside rental shading' },
  ].map(slab => ({ ...slab, elevation: floorY[slab.floor], thickness: p.slabThickness, source: 'TK2026-P6; O1; W2; W3', status: slab.status || 'schematic; unmeasured' }));

  const walls = [];
  const addWall = (id, floor, from, to, openings = [], uncertain = false) => {
    walls.push({ id, floor, from, to, bottom: floorY[floor], height: floor === 'lg2' ? p.upperElevation : p.upperRoofSpan,
      thickness: p.wallThickness, openings, uncertain, source: uncertain ? 'O5/O6; location unregistered' : 'TK2026-P6; photo cross-check', status: 'assumed geometry' });
  };
  const door = (from, to) => ({ from, to, bottom: 0, top: 2.25, kind: 'door' });
  const windowSpan = w * Math.min(.2,.65/p.southWindowCount);
  for (const floor of ['lg2', 'lg1']) {
    const fractions=p.southWindowCount===2?[.28,.73]:Array.from({length:p.southWindowCount},(_,i)=>(i+.5)/p.southWindowCount);
    const windows = fractions.map(fraction => ({ from: w * fraction - windowSpan / 2, to: w * fraction + windowSpan / 2,
      bottom: floor === 'lg2' ? 0.65 : 0.65, top: floor === 'lg2' ? p.upperElevation - 0.4 : 2.45,
      kind: floor === 'lg1' ? 'arched-window' : 'window' }));
    addWall(`${floor}-south-window-facade`, floor, [0, d], [w, d], windows);
    addWall(`${floor}-west-hall`, floor, [0, 0], [0, d]);
    addWall(`${floor}-east-hall`, floor, [w, 0], [w, d], floor === 'lg2' ? [door(annexStart + 0.4, annexStart + 1.8)] : []);
  }
  addWall('lg2-north-return-west', 'lg2', [0, 0], [alcove.x0, 0]);
  addWall('lg2-north-return-east', 'lg2', [alcove.x1, 0], [w, 0]);
  addWall('lg2-alcove-back', 'lg2', [alcove.x0, alcove.z0], [alcove.x1, alcove.z0]);
  addWall('lg2-alcove-west', 'lg2', [alcove.x0, alcove.z0], [alcove.x0, 0]);
  addWall('lg2-alcove-east', 'lg2', [alcove.x1, alcove.z0], [alcove.x1, 0]);
  addWall('lg2-annex-back', 'lg2', [w, annexStart], [w + dims.eastAnnexWidth, annexStart]);
  addWall('lg2-annex-east', 'lg2', [w + dims.eastAnnexWidth, annexStart], [w + dims.eastAnnexWidth, d + dims.southAnnexOverhang]);
  addWall('lg2-annex-south', 'lg2', [w, d + dims.southAnnexOverhang], [w + dims.eastAnnexWidth, d + dims.southAnnexOverhang]);
  addWall('lg2-annex-west-return', 'lg2', [w, d], [w, d + dims.southAnnexOverhang]);
  // Keep an uncertain white partition as a real occluder in the conservative baseline.
  const annexPartitionX = w + dims.eastAnnexWidth * 0.6;
  addWall('unregistered-white-partition', 'lg2', [annexPartitionX, annexStart], [annexPartitionX, d + dims.southAnnexOverhang], [door(1.1, 2.5)], true);

  addWall('lg1-gallery-back', 'lg1', [-dims.westWingWidth, -n], [w, -n]);
  addWall('lg1-gallery-west', 'lg1', [-dims.westWingWidth, -n], [-dims.westWingWidth, 0]);
  addWall('lg1-west-room-front', 'lg1', [-dims.westWingWidth, 0], [0, 0]);
  addWall('lg1-west-room-divider', 'lg1', [0, -n], [0, 0], [door(n - 2.9, n - 1.4)]);
  addWall('lg1-gallery-east', 'lg1', [w, -n], [w, 0], [door(n - 1.4, n - 0.1)]);
  addWall('lg1-east-room-back', 'lg1', [upperAnnexX, -n], [upperAnnexX + upperAnnexW, -n]);
  addWall('lg1-east-room-east', 'lg1', [upperAnnexX + upperAnnexW, -n], [upperAnnexX + upperAnnexW, 0]);
  addWall('lg1-east-room-front', 'lg1', [upperAnnexX, 0], [upperAnnexX + upperAnnexW, 0]);
  addWall('lg1-east-room-west', 'lg1', [upperAnnexX, -n], [upperAnnexX, 0], [door(n - 1.4, n - 0.1)]);
  addWall('lg1-connector-north', 'lg1', [w, -1.5], [upperAnnexX, -1.5], [], true);
  addWall('lg1-connector-south', 'lg1', [w, 0], [upperAnnexX, 0], [], true);

  const columns = [voidRect.z0, (voidRect.z0 + voidRect.z1) / 2, voidRect.z1].map((z, index) => ({
    id: `photo-visible-column-${index + 1}`, x: voidRect.x0 + p.columnOffset, z, size: p.columnSize,
    bottom: 0, height: roof, source: 'O1; W3', status: 'three schematic visible elements; not a complete grid',
  }));
  const beams = [voidRect.z0, voidRect.z1].map((z, index) => ({ id: `cross-beam-${index + 1}`, from: [columns[0].x, z], to: [w, z], bottom: roof - 0.42, height: 0.42, width: p.columnSize, status: 'photo-backed existence; assumed registration' }));
  beams.push({ id: 'gallery-edge-beam', from: [columns[0].x, voidRect.z0], to: [columns[0].x, voidRect.z1], bottom: p.upperElevation - 0.38, height: 0.38, width: p.columnSize, status: 'assumed registration' });
  const edges = r => [ [[r.x0, r.z0], [r.x1, r.z0]], [[r.x1, r.z0], [r.x1, r.z1]], [[r.x1, r.z1], [r.x0, r.z1]], [[r.x0, r.z1], [r.x0, r.z0]] ];
  const rails = [voidRect, stairRect].flatMap((r, index) => edges(r).map(([from, to], edge) => ({ id: `${index ? 'stair-opening' : 'void'}-rail-${edge}`, from, to, bottom: p.upperElevation, height: 1.05, status: 'assumed boundary; O1/W3 confirm railing existence' })));
  const bounds = rect(-dims.westWingWidth, -n, w + dims.eastAnnexWidth, d + dims.southAnnexOverhang);
  const geometry = { parameters: p, dimensions: dims, floorY, roof, slabs, walls, columns, beams, rails, void: voidRect,
    stairs: { rect: stairRect, lowerEnd: { x: p.stairX, z: stairRect.z1 }, upperEnd: { x: p.stairX, z: stairRect.z0 }, rise: p.upperElevation, status: 'position, straight flight and endpoints assumed; connection existence only confirmed', source: 'O1; W26' },
    bounds, notice: MODEL_NOTICE, units: 'assumed metres', certainty: 'assumed' };
  applyVrArchitecture(geometry);
  geometry.starts = { lg2: findVisitorStart(geometry, 'lg2', { x: w * 0.74, z: d * 0.8 }), lg1: findVisitorStart(geometry, 'lg1', { x: w * 0.58, z: -n * 0.4 }) };
  return geometry;
}

export function pointInRect(point, r, margin = 0) {
  return point.x >= r.x0 + margin && point.x <= r.x1 - margin && point.z >= r.z0 + margin && point.z <= r.z1 - margin;
}

function pointOnFloor(point, geometry, floor) {
  return geometry.slabs.some(slab => slab.floor === floor && pointInRect(point, slab.rect)
    && !slab.holes.some(hole => pointInRect(point, hole)));
}

function wallSolidRects(wall) {
  const xWall = Math.abs(wall.to[0] - wall.from[0]) > Math.abs(wall.to[1] - wall.from[1]);
  const length = Math.hypot(wall.to[0] - wall.from[0], wall.to[1] - wall.from[1]);
  const segments = [];
  const push = (start, end, bottom, top) => {
    if (end <= start || top <= bottom) return;
    segments.push({ rect: xWall
      ? rect(wall.from[0] + start, wall.from[1] - wall.thickness / 2, wall.from[0] + end, wall.from[1] + wall.thickness / 2)
      : rect(wall.from[0] - wall.thickness / 2, wall.from[1] + start, wall.from[0] + wall.thickness / 2, wall.from[1] + end),
    bottom: wall.bottom + bottom, top: wall.bottom + top });
  };
  let cursor = 0;
  for (const opening of [...wall.openings].sort((a, b) => a.from - b.from)) {
    push(cursor, opening.from, 0, wall.height);
    push(opening.from, opening.to, 0, opening.bottom);
    push(opening.from, opening.to, opening.top, wall.height);
    cursor = opening.to;
  }
  push(cursor, length, 0, wall.height);
  return segments;
}

function circleHitsRect(point, r, radius) {
  const x = clamp(point.x, r.x0, r.x1), z = clamp(point.z, r.z0, r.z1);
  return Math.hypot(point.x - x, point.z - z) < radius;
}

export function isVisitorPositionValid(geometry, floor, point, radius = 0.22) {
  if (!['lg1', 'lg2'].includes(floor) || !Number.isFinite(point?.x) || !Number.isFinite(point?.z)) return false;
  // Sample the complete footprint against the union of patches, so a real
  // shared threshold works but the void and separate stair opening stay holes.
  for (let index = 0; index < 12; index++) {
    const angle = index * Math.PI / 6;
    if (!pointOnFloor({ x: point.x + Math.cos(angle) * radius, z: point.z + Math.sin(angle) * radius }, geometry, floor)) return false;
  }
  const y = geometry.floorY[floor];
  for (const wall of geometry.walls.filter(item => item.floor === floor)) {
    if (wallSolidRects(wall).some(solid => solid.bottom < y + geometry.parameters.eyeHeight && solid.top > y + 0.1 && circleHitsRect(point, solid.rect, radius))) return false;
  }
  for (const column of geometry.columns) {
    const size=floor==='lg2'?(column.plinthSize||column.size):column.size;
    if (circleHitsRect(point, rect(column.x - size / 2, column.z - size / 2, column.x + size / 2, column.z + size / 2), radius)) return false;
  }
  // Walking a schematic stair would imply an unverified continuous route.
  // Keep it blocked; changing floors explicitly chooses another legal start.
  if (floor === 'lg2' && circleHitsRect(point, geometry.stairs.rect, radius)) return false;
  return true;
}

export function moveVisitor(geometry, floor, from, displacement, radius = 0.22) {
  const steps = Math.max(1, Math.ceil(Math.hypot(displacement.x, displacement.z) / 0.08));
  let point = { x: from.x, z: from.z }, blocked = false;
  for (let index = 1; index <= steps; index++) {
    const next = { x: from.x + displacement.x * index / steps, z: from.z + displacement.z * index / steps };
    if (!isVisitorPositionValid(geometry, floor, next, radius)) { blocked = true; break; }
    point = next;
  }
  return { ...point, blocked };
}

export function findVisitorStart(geometry, floor, preferred) {
  if (preferred && isVisitorPositionValid(geometry, floor, preferred)) return preferred;
  for (const slab of geometry.slabs.filter(item => item.floor === floor)) {
    for (let z = slab.rect.z0 + 0.6; z < slab.rect.z1 - 0.4; z += 0.35) {
      for (let x = slab.rect.x0 + 0.6; x < slab.rect.x1 - 0.4; x += 0.35) {
        if (isVisitorPositionValid(geometry, floor, { x, z })) return { x, z };
      }
    }
  }
  throw new Error(`No legal visitor starting point on ${floor} with the current calibration.`);
}
