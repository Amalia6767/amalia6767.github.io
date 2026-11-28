// A provisional blockout traced from the supplied 3/F exhibition-layout image.
// Coordinates are image pixels (1239 × 612), not surveyed architectural data.
// The one annotated 3 × 3 m enclosure (#6) provides an approximate visual scale.
export const PLAN_SIZE = { width: 1239, height: 612 };
export const METRES_PER_PIXEL = 3 / 127;
export const MODEL_ORIGIN = { x: 280, y: 50 };
export const HEIGHT_ESTIMATE = { slab: 2.7, services: 2.4, person: 1.7 };

export const floorOutline = [
  [208, 50], [825, 50], [825, 417], [555, 417],
  [555, 568], [16, 568], [16, 395], [208, 395]
];

// Perimeter/structural edges are schematic where the exhibition layout omits openings.
export const shellWalls = [
  [[280, 50], [825, 50]],
  [[825, 50], [825, 325]],
  [[552, 325], [825, 325]],
  [[280, 50], [280, 325]],
  [[208, 55], [208, 395]],
  [[16, 395], [208, 395]],
  [[16, 568], [405, 568]],
  [[555, 417], [825, 417]]
];

export const partitions = [
  { id: 'west-display', from: [307, 114], to: [307, 250], kind: 'display' },
  { id: 'centre-screen', from: [552, 66], to: [552, 200], kind: 'display' },
  { id: 'north-east-screen', from: [636, 72], to: [771, 72], kind: 'display' },
  { id: 'east-screen', from: [786, 81], to: [786, 218], kind: 'display' },
  { id: 'south-screen', from: [650, 304], to: [747, 304], kind: 'display' },
  { id: 'film-bay-west', from: [405, 417], to: [405, 568], kind: 'dark' },
  { id: 'film-bay-east', from: [555, 417], to: [555, 568], kind: 'dark' },
  // The drawing closes this 3 × 3 m enclosure; its actual visitor doorway is unknown.
  // A temporary gap is left on the south-west edge solely to make the study model navigable.
  { id: 'watch-north', from: [635, 88], to: [762, 88], kind: 'dark' },
  { id: 'watch-west', from: [635, 88], to: [635, 215], kind: 'dark' },
  { id: 'watch-east', from: [762, 88], to: [762, 215], kind: 'dark' },
  { id: 'watch-south', from: [690, 215], to: [762, 215], kind: 'dark' }
];

export const columns = [
  [287, 50], [553, 50], [827, 50],
  [287, 317], [553, 317], [827, 317]
];

export const workDimensions = {
  w4: { width: 1.5, depth: 0.5, height: 2.0, source: 'dimension printed on exhibition layout' },
  w6: { width: 3, depth: 3, height: null, source: '3 × 3 m printed on exhibition layout; height unverified' }
};

export function planToWorld(px, py) {
  return {
    x: (px - MODEL_ORIGIN.x) * METRES_PER_PIXEL,
    z: (py - MODEL_ORIGIN.y) * METRES_PER_PIXEL
  };
}

export function normalizedToWorld(x, y) {
  return planToWorld(x * PLAN_SIZE.width, y * PLAN_SIZE.height);
}
