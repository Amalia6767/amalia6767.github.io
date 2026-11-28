// The work map records a person's chosen working order, not required stages.
// Coordinates only organise the map; they do not change the exhibition space.
export const CREATIVE_MODULES = Object.freeze(['space', 'theme', 'objects']);
export const DEFAULT_WORKFLOW = Object.freeze({
  order: Object.freeze([]),
  positions: Object.freeze({
    space: Object.freeze({ x: .16, y: .28 }),
    theme: Object.freeze({ x: .43, y: .67 }),
    objects: Object.freeze({ x: .66, y: .28 })
  })
});

export function readWorkflow(scene) {
  return scene.workflow || DEFAULT_WORKFLOW;
}

export function changeWorkingOrder(order, action, module) {
  if (!CREATIVE_MODULES.includes(module)) return [...order];
  const next = [...order], index = next.indexOf(module);
  if (action === 'start') return [module, ...next.filter(id => id !== module)];
  if (action === 'append' && index === -1) next.push(module);
  if (action === 'remove' && index !== -1) next.splice(index, 1);
  if (action === 'earlier' && index > 0) [next[index-1], next[index]] = [next[index], next[index-1]];
  if (action === 'later' && index !== -1 && index < next.length-1) [next[index], next[index+1]] = [next[index+1], next[index]];
  return next;
}

export function clampMapPosition(x, y) {
  return {
    x: Math.round(Math.min(.75, Math.max(.1, x)) * 1000) / 1000,
    y: Math.round(Math.min(.78, Math.max(.2, y)) * 1000) / 1000
  };
}

export function isMapPositionAvailable(module, position, positions) {
  const neighbours = [...CREATIVE_MODULES.filter(id => id !== module).map(id => positions[id]), {x:.89,y:.67}];
  // Use the smallest supported canvas, so readable cards never hide a handle.
  return neighbours.every(other => Math.abs(position.x-other.x)>=.19 || Math.abs(position.y-other.y)>=.41);
}

export function projectMapPosition(position, narrow=false) {
  return narrow ? {x:.28+(position.y-.2)*.44/.58,y:.1+(position.x-.1)*.64/.65} : position;
}

export function mapDragPosition(position, dx, dy, width, height, narrow=false) {
  return narrow ? clampMapPosition(position.x+(dy/height)*.65/.64,position.y+(dx/width)*.58/.44)
    : clampMapPosition(position.x+dx/width,position.y+dy/height);
}

export function mapConnector(from, to, {width=1000,height=360,nodeWidth=180,nodeHeight=138}={}) {
  const start = { x: from.x * width, y: from.y * height };
  const end = { x: to.x * width, y: to.y * height };
  const dx = end.x-start.x, dy = end.y-start.y;
  if (!dx && !dy) return '';
  // Intersect a 180 × 138 node card's boundary rather than drawing through it.
  const scale = Math.min(dx ? (nodeWidth/2+6)/Math.abs(dx) : Infinity, dy ? (nodeHeight/2+6)/Math.abs(dy) : Infinity, .45);
  const x1 = start.x+dx*scale, y1 = start.y+dy*scale;
  const x2 = end.x-dx*scale, y2 = end.y-dy*scale;
  const bend = Math.min(70, Math.abs(dx)*.25);
  return `M ${x1} ${y1} C ${x1+Math.sign(dx)*bend} ${y1}, ${x2-Math.sign(dx)*bend} ${y2}, ${x2} ${y2}`;
}
