import { readObjectBoard, safeBoardImage, safeBoardSource } from './object-board.js';
import { dossierMarkup } from './object-dossier.js';

const WIDTH = 280;
const MAX_NODES = 120;
const MAX_GROUPS = 24;
const MAX_CONNECTIONS = 240;
const MODES = { relationship: '关系 / Relationships', working: '工作顺序 / Working guide', visiting: '故事编排 / Story order' };
const PORT_Y = 52;
const MODULES = [
  { id: 'space', title: 'Space', question: 'Where can it happen?' },
  { id: 'theme', title: 'Theme', question: 'What do I want to express?' },
  { id: 'objects', title: 'Objects', question: 'What do I have or need?' },
  { id: 'flow', title: 'Audience flow', question: 'How will it be encountered?' }
];
const REFERENCE_IMAGES = new Set(['official-plan.png', 'lg1-plan.png', 'lg2-plan.png', 'official-lg1-plan.jpg', 'official-lg2-plan.jpg', 'official-overview.jpg', 'official-hall.jpg', 'official-upper.jpg', 'official-low-room.jpg', 'onebite-overlook.jpg', 'onebite-railing.jpg', 'onebite-stair.jpg'].map(file => '/curator/duplex/assets/' + file));
const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
const array = value => Array.isArray(value) ? value : [];
const newId = () => globalThis.crypto?.randomUUID?.() || `canvas-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
function hash(value) { let result = 2166136261; for (const char of String(value)) result = Math.imul(result ^ char.charCodeAt(0), 16777619); return (result >>> 0).toString(16); }
const sourceId = (type, id) => `canvas-${type}-${hash(id)}`;

export function clampCanvasPoint(x, y) {
  const clamp = value => Math.round(Math.max(0, Math.min(5000, Number.isFinite(value) ? value : 0)));
  return { x: clamp(x), y: clamp(y) };
}

export function canvasSourceKey(node) {
  if (node.type === 'module') return `module:${node.moduleId}`;
  if (node.type === 'object') return `object:${node.objectId}`;
  if (node.type === 'reference') return `reference:${node.referenceId}`;
  return `note:${node.id}`;
}

export function safeCanvasImage(value, type = 'object') {
  return type === 'reference' && REFERENCE_IMAGES.has(value) ? value : safeBoardImage(value);
}

export function deriveCanvasSources(scene) {
  const { objects, groups: objectGroups } = readObjectBoard(scene);
  const groups = objectGroups.filter(group => objects.some(object => object.groupId === group.id)).slice(0, MAX_GROUPS).map(group => ({ id: sourceId('cluster', group.id), title: group.title || 'Materials', collapsed: false }));
  const nodes = MODULES.map((module, index) => ({ id: `canvas-module-${module.id}`, type: 'module', moduleId: module.id, x: 60 + index * 330, y: 55, collapsed: false, groupId: '' }));
  const counters = new Map();
  let ungrouped = 0;
  for (const object of objects) {
    const index = objectGroups.findIndex(group => group.id === object.groupId);
    const row = counters.get(object.groupId) || 0;
    counters.set(object.groupId, row + 1);
    const point = index >= 0
      ? { x: 60 + index % 3 * 330, y: 350 + Math.floor(index / 3) * 1200 + row * 350 }
      : { x: 60 + ungrouped % 3 * 330, y: 350 + Math.floor(ungrouped++ / 3) * 350 };
    nodes.push({ id: sourceId('object', object.id), type: 'object', objectId: object.id, ...clampCanvasPoint(point.x, point.y), collapsed: true, groupId: index >= 0 && groups.some(group => group.id === sourceId('cluster', object.groupId)) ? sourceId('cluster', object.groupId) : '' });
  }
  array(scene?.space?.references).forEach((reference, index) => {
    nodes.push({ id: sourceId('reference', reference.id), type: 'reference', referenceId: reference.id, x: 1150 + index % 2 * 320, y: 350 + Math.floor(index / 2) * 350, collapsed: true, groupId: '' });
  });
  return { nodes, groups };
}

// Deriving source cards is read-only, including for scenes saved before this UI existed.
export function readProjectCanvas(scene) {
  const derived = deriveCanvasSources(scene);
  const saved = scene?.projectCanvas;
  const initialSequences = { working: array(scene?.workflow?.order).map(id => `canvas-module-${id}`), visiting: [] };
  if (!saved || !array(saved.nodes).length && !array(saved.groups).length && !array(saved.connections).length && !array(saved.excludedSources).length) return { nodes: derived.nodes.slice(0, MAX_NODES), groups: derived.groups, connections: [], excludedSources: [], sequences: initialSequences };
  const nodes = array(saved.nodes).map(node => ({ ...node, ...clampCanvasPoint(node.x, node.y), collapsed: Boolean(node.collapsed) }));
  const existing = new Set(nodes.map(canvasSourceKey));
  const excludedSources = [...new Set(array(saved.excludedSources))];
  for (const source of derived.nodes) {
    const key = canvasSourceKey(source);
    if (existing.has(key) || excludedSources.includes(key) || nodes.length >= MAX_NODES) continue;
    nodes.push({ ...source, groupId: '' });
    existing.add(key);
  }
  return { nodes, groups: array(saved.groups).map(group => ({ ...group })), connections: array(saved.connections).map(connection => ({ ...connection, label: connection.label || '关系', type: connection.type || 'association' })), excludedSources, sequences: saved.sequences ? { working: array(saved.sequences.working).length ? saved.sequences.working.slice() : initialSequences.working, visiting: array(saved.sequences.visiting).slice() } : initialSequences };
}

export function visibleCanvasNodes(canvas) {
  const excluded = new Set(array(canvas.excludedSources));
  return array(canvas.nodes).filter(node => !excluded.has(canvasSourceKey(node)));
}

export function shiftCanvasNodes(canvas, ids, dx, dy) {
  const selected = new Set(ids);
  const moving = canvas.nodes.filter(node => selected.has(node.id));
  if (!moving.length || !Number.isFinite(dx) || !Number.isFinite(dy)) return { ...canvas, nodes: canvas.nodes.slice() };
  const minX = Math.min(...moving.map(node => node.x));
  const maxX = Math.max(...moving.map(node => node.x));
  const minY = Math.min(...moving.map(node => node.y));
  const maxY = Math.max(...moving.map(node => node.y));
  const deltaX = Math.max(-minX, Math.min(5000 - maxX, dx));
  const deltaY = Math.max(-minY, Math.min(5000 - maxY, dy));
  return { ...canvas, nodes: canvas.nodes.map(node => selected.has(node.id) ? { ...node, ...clampCanvasPoint(node.x + deltaX, node.y + deltaY) } : node) };
}

export function excludeCanvasNode(canvas, id) {
  const node = canvas.nodes.find(item => item.id === id);
  if (!node) return canvas;
  return { ...canvas, excludedSources: [...new Set([...canvas.excludedSources, canvasSourceKey(node)])] };
}

export function restoreCanvasSource(canvas, key) {
  return { ...canvas, excludedSources: canvas.excludedSources.filter(source => source !== key) };
}

export function combineCanvasNodes(canvas, ids, title, id = newId()) {
  const selected = new Set(ids);
  const members = visibleCanvasNodes(canvas).filter(node => selected.has(node.id));
  if (members.length < 2) throw new Error('Select at least two visible cards to create a canvas group.');
  if (canvas.groups.length >= MAX_GROUPS) throw new RangeError('The canvas can hold up to 24 groups.');
  if (!String(title).trim()) throw new Error('Give this canvas group a working name.');
  return { ...canvas, nodes: canvas.nodes.map(node => selected.has(node.id) ? { ...node, groupId: id } : node), groups: [...canvas.groups, { id, title: String(title).trim().slice(0, 180), collapsed: false }] };
}

export function ungroupCanvasNodes(canvas, id) {
  return { ...canvas, groups: canvas.groups.filter(group => group.id !== id), nodes: canvas.nodes.map(node => node.groupId === id ? { ...node, groupId: '' } : node) };
}

export function connectCanvasNodes(canvas, from, to, id = newId(), label = '关系', type = 'association') {
  const visible = new Set(visibleCanvasNodes(canvas).map(node => node.id));
  if (!visible.has(from) || !visible.has(to) || from === to) throw new Error('Choose two different visible cards to connect.');
  if (canvas.connections.some(connection => connection.from === from && connection.to === to || type === 'association' && (connection.type || 'association') === 'association' && connection.from === to && connection.to === from)) return canvas;
  if (canvas.connections.length >= MAX_CONNECTIONS) throw new RangeError('The canvas can hold up to 240 connections.');
  return { ...canvas, connections: [...canvas.connections, { id, from, to, label, type }] };
}

export function canSequenceNode(node, kind) { return Boolean(node) && (kind === 'working' || kind === 'visiting' && ['object', 'note'].includes(node.type)); }

function sequenceSet(canvas, kind, sequence) {
  if (!['working', 'visiting'].includes(kind)) throw new Error('Choose Working guide or Story order.');
  return { ...canvas, sequences: { working: array(canvas.sequences?.working).slice(), visiting: array(canvas.sequences?.visiting).slice(), [kind]: sequence } };
}

function sequenceNode(canvas, kind, id) {
  const node = visibleCanvasNodes(canvas).find(item => item.id === id);
  if (!canSequenceNode(node, kind)) throw new Error(kind === 'visiting' ? 'Story order uses artworks and notes, including introductions or endings. Modules and space references provide context through Relationships.' : 'Choose a visible card for the working guide.');
  return node;
}

export function setSequenceNext(canvas, kind, from, to) {
  if (from === to) throw new Error('Choose a different card for the next encounter.');
  sequenceNode(canvas, kind, from); sequenceNode(canvas, kind, to);
  const sequence = array(canvas.sequences?.[kind]).filter(id => id !== to);
  if (!sequence.includes(from)) sequence.push(from);
  sequence.splice(sequence.indexOf(from) + 1, 0, to);
  return sequenceSet(canvas, kind, sequence);
}

export function changeCanvasSequence(canvas, kind, action, id) {
  const sequence = array(canvas.sequences?.[kind]).slice(), index = sequence.indexOf(id);
  if (action === 'remove') return sequenceSet(canvas, kind, sequence.filter(item => item !== id));
  if (action === 'earlier' || action === 'later') {
    const next = index + (action === 'earlier' ? -1 : 1);
    if (index >= 0 && next >= 0 && next < sequence.length) [sequence[index], sequence[next]] = [sequence[next], sequence[index]];
    return sequenceSet(canvas, kind, sequence);
  }
  sequenceNode(canvas, kind, id);
  const rest = sequence.filter(item => item !== id);
  if (action === 'start') rest.unshift(id); else if (action === 'append') rest.push(id); else return canvas;
  return sequenceSet(canvas, kind, rest);
}

export function reorderCanvasSequence(canvas, kind, id, beforeId = '') {
  const original = array(canvas.sequences?.[kind]);
  if (!original.includes(id) || id === beforeId || beforeId && !original.includes(beforeId)) return canvas;
  const sequence = original.filter(item => item !== id);
  sequence.splice(beforeId ? sequence.indexOf(beforeId) : sequence.length, 0, id);
  return sequenceSet(canvas, kind, sequence);
}

export function editCanvasRelationship(canvas, id, patch) {
  const connection = canvas.connections.find(item => item.id === id);
  if (!connection) return canvas;
  const label = patch.label === undefined ? connection.label || '关系' : String(patch.label).trim().slice(0, 180) || '关系';
  const type = patch.type || connection.type || 'association';
  if (!['association', 'context', 'revision'].includes(type)) throw new Error('Choose association, context or revision for this relationship.');
  const changed = { ...connection, ...patch, label, type };
  if (changed.from === changed.to || !canvas.nodes.some(node => node.id === changed.from) || !canvas.nodes.some(node => node.id === changed.to)) throw new Error('Relationship endpoints must be two existing cards.');
  return { ...canvas, connections: canvas.connections.map(item => item.id === id ? changed : item) };
}

function materialForNode(scene, node) {
  if (node.type === 'object') return array(scene?.objects).find(object => object.id === node.objectId) || { title: 'Artwork source unavailable', note: 'This card’s source is no longer in the draft.' };
  if (node.type === 'reference') return array(scene?.space?.references).find(reference => reference.id === node.referenceId) || { title: 'Reference source unavailable', notes: 'This reference is no longer in the draft.' };
  if (node.type === 'module') {
    const module = MODULES.find(item => item.id === node.moduleId) || { title: 'Module', question: '' };
    const body = node.moduleId === 'theme' ? scene?.theme?.statement || 'Add your working theme in Theme.' : node.moduleId === 'space' ? scene?.space?.notes || 'Plans, photographs and the venue study.' : node.moduleId === 'objects' ? `${array(scene?.objects).length} shared artwork / material cards. Explore relationships here or on the Material board.` : scene?.audienceFlow?.notes || 'Bring the works, story and space into an audience experience.';
    return { ...module, body };
  }
  return { title: node.title || 'Working note', body: node.body || '' };
}

function nodeHeight(node) { return node.collapsed ? node.type === 'module' || node.type === 'note' ? 160 : 330 : node.type === 'module' ? 265 : node.type === 'note' ? 300 : node.type === 'object' ? 540 : 500; }

export function canvasGroupBounds(canvas, groupId) {
  const nodes = visibleCanvasNodes(canvas).filter(node => node.groupId === groupId);
  if (!nodes.length) return { x: 40, y: 350 + Math.max(0, canvas.groups.findIndex(group => group.id === groupId)) * 155, width: 300, height: 120 };
  const x = Math.max(0, Math.min(...nodes.map(node => node.x)) - 14);
  const y = Math.max(0, Math.min(...nodes.map(node => node.y)) - 43);
  return { x, y, width: Math.max(...nodes.map(node => node.x + WIDTH)) - x + 14, height: Math.max(...nodes.map(node => node.y + nodeHeight(node))) - y + 14 };
}

function canvasSize(canvas) {
  const nodes = visibleCanvasNodes(canvas);
  return { width: Math.max(1900, ...nodes.map(node => node.x + WIDTH + 100)), height: Math.max(1400, ...nodes.map(node => node.y + nodeHeight(node) + 120)) };
}

function imageMarkup(material, type, collapsed) {
  const image = safeCanvasImage(type === 'reference' ? material.url : material.imageUrl, type);
  const caption = material.imageCaption || (type === 'reference' ? material.kind === 'plan' ? 'Plan reference · dimensions and assumptions need checking' : 'Space photograph · date / viewpoint may be unverified' : image.endsWith('.svg') ? 'Concept diagram · artwork image pending' : image ? 'Artwork reference · check source and rights' : 'Artwork image pending');
  return `<figure class="pc-image${collapsed ? ' is-small' : ''}">${image ? `<img src="${esc(image)}" alt="${esc(material.title)}" loading="lazy" draggable="false" data-canvas-image>` : '<div class="pc-no-image">No image</div>'}<figcaption>${esc(caption)}</figcaption></figure>`;
}

function nodeMarkup(scene, node, selected, busy, { mode = 'relationship', sequence = [], pendingFrom = '', centreId = '', canvas } = {}) {
  canvas ||= readProjectCanvas(scene);
  const material = materialForNode(scene, node);
  const id = esc(node.id);
  const source = safeBoardSource(material.source);
  const expanded = !node.collapsed;
  const typeLabel = node.type === 'module' ? 'MODULE ENTRY' : node.type === 'object' ? 'ARTWORK / MATERIAL' : node.type === 'reference' ? material.kind === 'plan' ? 'SPACE PLAN' : 'SPACE PHOTO' : 'WORKING NOTE';
  const eligible = mode !== 'visiting' || canSequenceNode(node, mode);
  const index = sequence.indexOf(node.id);
  const names = edges => edges.map(edge => { const other = canvas?.nodes.find(item => item.id === (edge.to === node.id ? edge.from : edge.to)); return other ? materialForNode(scene,other).title : 'Missing card'; }).join('、');
  const incoming = names(array(canvas?.connections).filter(edge => edge.type === 'context' && edge.to === node.id));
  const outgoing = names(array(canvas?.connections).filter(edge => edge.type === 'context' && edge.from === node.id));
  const revision = names(array(canvas?.connections).filter(edge => edge.type === 'revision' && (edge.to === node.id || edge.from === node.id)));
  const context = incoming || outgoing || revision ? `<div class="pc-context-summary">${incoming ? `<p><b>接收语境：</b>${esc(incoming)}</p>` : ''}${outgoing ? `<p><b>提供语境：</b>${esc(outgoing)}</p>` : ''}${revision ? `<p><b>可回看 / 调整：</b>${esc(revision)}</p>` : ''}</div>` : '';
  const port = direction => `<button type="button" class="pc-port pc-port-${direction}${eligible ? '' : ' is-ineligible'}" data-canvas-action="port" data-canvas-port="${direction}" data-canvas-port-node="${id}" aria-label="${direction === 'out' ? 'Connect from' : 'Connect to'} ${esc(material.title)} (${direction.toUpperCase()})" title="${esc(eligible ? (direction === 'out' ? 'Drag from OUT, or click then choose a target card / IN port' + (outgoing ? ' · Context to: ' + outgoing : '') : 'Drop a wire here, or click after choosing an OUT port' + (incoming ? ' · Context from: ' + incoming : '')) : 'Story order accepts artwork and note cards; use Relationships for module / space context')}" ${busy ? 'disabled' : ''}><span aria-hidden="true"></span><small>${direction.toUpperCase()}</small></button>`;
  return `<article class="pc-node pc-${node.type}${node.collapsed ? ' is-collapsed' : ''}${selected.has(node.id) ? ' is-selected' : ''}${pendingFrom === node.id ? ' is-link-source' : ''}${centreId === node.id ? ' is-hub' : ''}" style="left:${node.x}px;top:${node.y}px" data-canvas-node="${id}" data-canvas-source="${esc(canvasSourceKey(node))}" aria-label="${esc(material.title)}">
    ${port('in')}${port('out')}${index >= 0 ? `<span class="pc-order-badge pc-order-${mode}">${index + 1}${index === 0 ? '<small>START</small>' : ''}</span>` : ''}${centreId === node.id ? '<span class="pc-hub-badge">中心 / HUB</span>' : ''}
    <div class="pc-node-top"><label><input type="checkbox" data-canvas-select="${id}" aria-label="Select ${esc(material.title)}" ${selected.has(node.id) ? 'checked' : ''} ${busy ? 'disabled' : ''}><span>${typeLabel}</span></label><button type="button" class="pc-grip" data-canvas-drag-node="${id}" aria-label="Move ${esc(material.title)}; drag or use arrow keys" title="Drag freely · arrow keys also work" ${busy ? 'disabled' : ''}>⋮⋮</button></div>
    ${node.type === 'object' || node.type === 'reference' ? imageMarkup(material, node.type, node.collapsed) : ''}
    <div class="pc-node-copy"><h3>${esc(material.title)}</h3>${node.type === 'module' ? `<p class="pc-question">${esc(material.question)}</p>` : ''}${node.type === 'object' ? `<p class="pc-facts">${esc([material.artist || 'Artist pending', material.year].filter(Boolean).join(' · '))}</p>${expanded ? `<p class="pc-dimensions">${esc(material.dimensions || 'Dimensions pending')}</p>` : ''}` : ''}
      <div class="pc-node-details" ${expanded ? '' : 'hidden'}>${node.type === 'object' ? `${material.medium ? `<p class="pc-medium">${esc(material.medium)}</p>` : ''}${material.interpretation ? `<b class="pc-reading-label">Curatorial reading</b><p class="pc-body">${esc(material.interpretation)}</p>` : material.note ? `<b class="pc-reading-label">Curatorial note</b><p class="pc-body">${esc(material.note)}</p>` : ''}` : `<p class="pc-body">${esc(material.body || material.notes || '')}</p>`}${node.type === 'reference' ? `<small class="pc-reference-status">${esc(material.floorId === 'both' ? 'Level not resolved / both levels' : `${String(material.floorId || '').toUpperCase()}/F`)} · ${esc(material.certainty || 'unverified')}</small>` : ''}${node.type === 'object' || node.type === 'reference' ? `<div class="pc-citation">${source ? `<a href="${esc(source)}" target="_blank" rel="noopener noreferrer">Source ↗</a>` : '<span>Source pending</span>'}${node.type === 'object' ? '<span>Shared with Objects</span>' : '<span>Reference, not reconstruction</span>'}</div>` : ''}${node.type === 'object' ? dossierMarkup(material,safeBoardImage,safeBoardSource) : ''}</div>
    ${expanded ? context : ''}</div><div class="pc-node-actions"><button type="button" data-canvas-action="toggle-node" data-canvas-id="${id}" aria-expanded="${expanded}" ${busy ? 'disabled' : ''}>${expanded ? 'Collapse' : 'Expand'}</button>${node.type === 'module' || node.type === 'reference' ? `<button type="button" data-canvas-action="open-module" data-canvas-id="${id}" ${busy ? 'disabled' : ''}>${node.type === 'reference' ? 'Open Space' : `Open ${esc(material.title)}`} ↗</button>` : `<button type="button" data-canvas-action="edit-node" data-canvas-id="${id}" ${busy ? 'disabled' : ''}>Edit</button>`}${mode === 'relationship' ? `<button type="button" data-canvas-action="use-hub" data-canvas-id="${id}" ${busy ? 'disabled' : ''}>以此为中心</button>` : `<button type="button" data-canvas-action="sequence-start" data-canvas-id="${id}" title="${eligible ? 'Choose this card as the start; retain the other cards' : 'Story order uses artworks and notes'}" ${busy || !eligible || index === 0 ? 'disabled' : ''}>${index === 0 ? 'Starting here' : 'Start here'}</button>`}<button type="button" data-canvas-action="hide-node" data-canvas-id="${id}" title="Remove from this canvas; keep its source and restore it later" ${busy ? 'disabled' : ''}>Hide</button></div>
  </article>`;
}

function groupMarkup(scene, canvas, group, busy) {
  const bounds = canvasGroupBounds(canvas, group.id);
  const members = visibleCanvasNodes(canvas).filter(node => node.groupId === group.id);
  const width = group.collapsed ? Math.min(360, Math.max(300, bounds.width)) : bounds.width;
  return `<section class="pc-group${group.collapsed ? ' is-collapsed' : ''}" data-canvas-group="${esc(group.id)}" style="left:${bounds.x}px;top:${bounds.y}px;width:${width}px;${group.collapsed ? '' : `height:${bounds.height}px`}"><header><button type="button" class="pc-grip" data-canvas-drag-group="${esc(group.id)}" aria-label="Move ${esc(group.title)} group; drag or use arrow keys" ${busy || !members.length ? 'disabled' : ''}>⋮⋮</button><label><span class="pc-sr">Canvas group name</span><input value="${esc(group.title)}" maxlength="180" data-canvas-group-title="${esc(group.id)}" aria-label="Canvas group name" ${busy ? 'disabled' : ''}></label><span>${members.length}</span><button type="button" data-canvas-action="toggle-group" data-canvas-group-id="${esc(group.id)}" aria-expanded="${!group.collapsed}" ${busy ? 'disabled' : ''}>${group.collapsed ? 'Expand' : 'Collapse'}</button><button type="button" data-canvas-action="ungroup" data-canvas-group-id="${esc(group.id)}" ${busy ? 'disabled' : ''}>Ungroup</button></header>${group.collapsed ? `<div class="pc-group-summary">${members.slice(0, 3).map(node => { const material = materialForNode(scene, node); const image = safeCanvasImage(node.type === 'reference' ? material.url : material.imageUrl, node.type); return `<div>${image ? `<img src="${esc(image)}" alt="" loading="lazy" data-canvas-image>` : '<span aria-hidden="true">▧</span>'}<b>${esc(material.title)}</b></div>`; }).join('') || '<p>No visible cards. Hidden cards can be restored below.</p>'}<small>Visual group · independent of exhibition order</small></div>` : ''}</section>`;
}

export function canvasWireGeometry(canvas, fromId, toId) {
  const visible = new Map(visibleCanvasNodes(canvas).map(node => [node.id, node]));
  const collapsed = new Map(canvas.groups.filter(group => group.collapsed).map(group => [group.id, canvasGroupBounds(canvas, group.id)]));
  const endpoint = node => collapsed.has(node.groupId) ? { ...collapsed.get(node.groupId), width: Math.min(360, Math.max(300, collapsed.get(node.groupId).width)) } : { ...node, width: WIDTH };
  const fromNode = visible.get(fromId), toNode = visible.get(toId);
  if (!fromNode || !toNode || fromNode.groupId && fromNode.groupId === toNode.groupId && collapsed.has(fromNode.groupId)) return null;
  const from = endpoint(fromNode), to = endpoint(toNode);
  const x1 = from.x + from.width + 1, x2 = to.x - 1, y1 = from.y + PORT_Y, y2 = to.y + PORT_Y, curve = Math.max(70, Math.abs(x2 - x1) * .45);
  return { d: `M ${x1} ${y1} C ${x1 + curve} ${y1}, ${x2 - curve} ${y2}, ${x2} ${y2}`, x1, x2, y1, y2, labelX: (x1 + x2) / 2, labelY: (y1 + y2) / 2 };
}

function edgeLabel(geometry, label) {
  const short = label.length > 28 ? label.slice(0, 27) + '…' : label;
  const width = Math.max(48, Math.min(230, short.length * 8 + 18));
  return `<g class="pc-edge-label"><rect x="${geometry.labelX - width / 2}" y="${geometry.labelY - 11}" width="${width}" height="22" rx="6"/><text x="${geometry.labelX}" y="${geometry.labelY + 3}" text-anchor="middle">${esc(short)}</text></g>`;
}

export function canvasRelationshipLabelPosition(canvas, geometry, width = 120) {
  const collapsed = new Set(canvas.groups.filter(group=>group.collapsed).map(group=>group.id));
  const obstacles = visibleCanvasNodes(canvas).filter(node=>!collapsed.has(node.groupId)).map(node=>({x:node.x,y:node.y,width:WIDTH,height:Math.max(nodeHeight(node),node.collapsed?330:540)}));
  for (const group of canvas.groups) { const bounds = canvasGroupBounds(canvas,group.id); obstacles.push({...bounds,width:group.collapsed?Math.min(360,Math.max(300,bounds.width)):bounds.width,height:group.collapsed?230:36}); }
  const size = canvasSize(canvas), offsets = [];
  for (const dx of [0,-180,180,-360,360]) for (const dy of [0,-36,36,-72,72,-120,120,-180,180,-260,260]) offsets.push({dx,dy});
  offsets.sort((a,b)=>Math.abs(a.dx)+Math.abs(a.dy)-Math.abs(b.dx)-Math.abs(b.dy));
  for (const {dx,dy} of offsets) {
    const point = {x:Math.max(width/2+12,Math.min(size.width-width/2-12,geometry.labelX+dx)),y:Math.max(16,geometry.labelY+dy)};
    const left = point.x-width/2, right = point.x+width/2, top = point.y-12, bottom = point.y+12;
    if (!obstacles.some(rect=>right>rect.x-6 && left<rect.x+rect.width+6 && bottom>rect.y-6 && top<rect.y+rect.height+6)) return point;
  }
  return {x:Math.max(width/2+12,geometry.labelX),y:Math.max(16,geometry.labelY)};
}

function relationshipLabelsMarkup(canvas,{mode='relationship',activeEdge=''}={}) {
  return canvas.connections.map(edge=>{
    const geometry = canvasWireGeometry(canvas,edge.from,edge.to); if (!geometry) return '';
    const label = edge.label || '关系', short = label.length>25?label.slice(0,24)+'…':label, width = Math.max(68,Math.min(240,short.length*12+26));
    const point = canvasRelationshipLabelPosition(canvas,geometry,width), symbol = edge.type==='context'?'→':edge.type==='revision'?'↔':'—';
    return `<button type="button" class="pc-label-button${mode==='relationship'?'':' is-subdued'}${activeEdge===edge.id?' is-active':''}" style="left:${point.x}px;top:${point.y}px;width:${width}px" data-canvas-action="inspect-edge" data-canvas-id="${esc(edge.id)}" data-canvas-edge="${esc(edge.id)}" aria-label="Edit ${esc(label)} relationship" title="${esc(label)} · ${esc(edge.type||'association')}"><span>${esc(short)}</span><small>${symbol}</small></button>`;
  }).join('');
}

function connectionMarkup(canvas, markerId, { mode = 'relationship', activeEdge = '' } = {}) {
  const relationships = canvas.connections.map(connection => {
    const geometry = canvasWireGeometry(canvas, connection.from, connection.to); if (!geometry) return '';
    const type = connection.type || 'association', label = connection.label || '关系';
    const arrows = type === 'association' ? '' : `marker-end="url(#${esc(markerId)})"${type === 'revision' ? ` marker-start="url(#${esc(markerId)})"` : ''}`;
    const labelWidth = Math.max(68,Math.min(240,Math.min(25,label.length)*12+26)), labelPoint = canvasRelationshipLabelPosition(canvas,geometry,labelWidth);
    return `<g class="pc-relation-edge${mode === 'relationship' ? '' : ' is-subdued'}${activeEdge === connection.id ? ' is-active' : ''}" data-canvas-action="inspect-edge" data-canvas-id="${esc(connection.id)}"><title>${esc(label)} · ${esc(type)}</title><path class="pc-edge-hit" d="${geometry.d}"/><path class="pc-connection" d="${geometry.d}" ${arrows}/><path class="pc-label-leader" d="M ${geometry.labelX} ${geometry.labelY} L ${labelPoint.x} ${labelPoint.y}"/></g>`;
  }).join('');
  const sequence = array(canvas.sequences?.[mode]);
  const steps = mode === 'relationship' ? '' : sequence.slice(1).map((to, index) => {
    const geometry = canvasWireGeometry(canvas, sequence[index], to); if (!geometry) return '';
    return `<g class="pc-sequence-edge pc-sequence-${mode}" data-canvas-action="focus-sequence" tabindex="0" role="button" aria-label="Edit ${esc(MODES[mode])}, step ${index + 1} to ${index + 2}"><path class="pc-edge-hit" d="${geometry.d}"/><path class="pc-sequence-line" d="${geometry.d}" marker-end="url(#${esc(markerId)}-${mode})"/>${edgeLabel(geometry, `${index + 1} → ${index + 2}`)}</g>`;
  }).join('');
  return relationships + steps;
}

function edgeInspectorMarkup(scene, canvas, edge, busy, draftLabel) {
  if (!edge) return `<div class="pc-relation-guide"><b>OUT → IN</b><span>拖动端口到卡片，或点 OUT 再点目标卡片。点线条或标签可编辑。</span><small>上下文 → · 关联 — · 回看 / 迭代 ↔</small></div>`;
  const from = canvas.nodes.find(node => node.id === edge.from), to = canvas.nodes.find(node => node.id === edge.to);
  const type = edge.type || 'association';
  return `<aside class="pc-edge-inspector" aria-label="Relationship inspector"><div class="pc-inspector-heading"><b>${esc(from ? materialForNode(scene, from).title : 'Source')} ${type === 'association' ? '—' : type === 'revision' ? '↔' : '→'} ${esc(to ? materialForNode(scene, to).title : 'Target')}</b><button type="button" data-canvas-action="close-inspector" aria-label="Close relationship inspector">×</button></div><div class="pc-relation-types">${[['context','上下文 →','为另一张卡提供语境'],['association','关联 —','支持、对照、参考或组合'],['revision','回看 / 迭代 ↔','可逆、往返调整的关系']].map(([value,label,help]) => `<button type="button" data-canvas-action="edge-type" data-canvas-id="${esc(edge.id)}" data-canvas-type="${value}" aria-pressed="${type === value}" title="${help}" ${busy ? 'disabled' : ''}>${label}</button>`).join('')}<small>${type === 'context' ? '单向提供上下文，不代表先后步骤。' : type === 'revision' ? '双向可回看、可调整，不要求一次完成。' : '关联不设方向，也不设执行先后。'}</small></div><div class="pc-label-presets">${['支持','对照','参考','组合','提供上下文','回看 / 迭代'].map(label => `<button type="button" data-canvas-action="edge-label-preset" data-canvas-id="${esc(edge.id)}" data-canvas-label="${esc(label)}" ${busy ? 'disabled' : ''}>${esc(label)}</button>`).join('')}</div><form data-canvas-form="edge-label" data-canvas-edit-id="${esc(edge.id)}"><label><span class="pc-sr">Custom relationship label</span><input name="label" maxlength="180" value="${esc(draftLabel === undefined ? edge.label || '关系' : draftLabel)}" data-canvas-label-draft="${esc(edge.id)}" aria-label="Relationship label"></label><button type="submit" ${busy ? 'disabled' : ''}>Save label</button>${type === 'context' ? `<button type="button" data-canvas-action="reverse-edge" data-canvas-id="${esc(edge.id)}" ${busy ? 'disabled' : ''}>反向 / Reverse</button>` : ''}<button type="button" data-canvas-action="remove-connection" data-canvas-id="${esc(edge.id)}" ${busy ? 'disabled' : ''}>Remove link</button></form></aside>`;
}

function sequencePanelMarkup(scene, canvas, mode, busy, previewEnabled) {
  const sequence = array(canvas.sequences?.[mode]), excluded = new Set(canvas.excludedSources);
  const eligible = visibleCanvasNodes(canvas).filter(node => canSequenceNode(node, mode));
  const objectIds = sequence.map(id => canvas.nodes.find(node => node.id === id)).filter(node => node?.type === 'object');
  return `<section class="pc-sequence-panel pc-panel-${mode}" aria-label="${esc(MODES[mode])}"><div class="pc-sequence-heading"><b>${mode === 'working' ? '你的工作指引 / Your working guide' : '概念性遭遇顺序 / Conceptual story encounters'}</b><small>${mode === 'working' ? '从 Space、Theme 或 Objects 任意开始，可随时调整；不是图的执行程序。' : '作品与笔记可作为开场、转折或结尾；不是对观众体验的预测。'}</small></div><div class="pc-sequence-chips" data-canvas-sequence-list>${sequence.map((id,index) => { const node = canvas.nodes.find(item => item.id === id); const hidden = node && excluded.has(canvasSourceKey(node)); return `<div class="pc-sequence-chip${hidden ? ' is-hidden' : ''}" data-canvas-sequence-chip="${esc(id)}"><button type="button" class="pc-chip-grip" draggable="${!busy}" data-canvas-sequence-drag="${esc(id)}" aria-label="Drag to reorder step ${index + 1}" ${busy ? 'disabled' : ''}>⋮⋮</button><span class="pc-chip-number">${index + 1}</span><button type="button" class="pc-chip-title" data-canvas-action="sequence-focus" data-canvas-id="${esc(id)}" title="${esc(node ? materialForNode(scene,node).title : 'Missing card')}">${esc(node ? materialForNode(scene,node).title : 'Missing card')}${index === 0 ? '<small>START</small>' : ''}${hidden ? '<small>HIDDEN</small>' : ''}</button><button type="button" data-canvas-action="sequence-earlier" data-canvas-id="${esc(id)}" aria-label="Move step earlier" ${busy || index === 0 ? 'disabled' : ''}>↑</button><button type="button" data-canvas-action="sequence-later" data-canvas-id="${esc(id)}" aria-label="Move step later" ${busy || index === sequence.length - 1 ? 'disabled' : ''}>↓</button><button type="button" data-canvas-action="sequence-remove" data-canvas-id="${esc(id)}" aria-label="Remove from this order; keep card" ${busy ? 'disabled' : ''}>×</button>${hidden ? `<button type="button" data-canvas-action="restore-node" data-canvas-source-key="${esc(canvasSourceKey(node))}">Restore</button>` : ''}</div>`; }).join('') || `<p>${mode === 'working' ? '选一张卡 Start here，再从 OUT 连到下一张。' : '从作品或一张开场笔记开始，从 OUT 连到下一个故事节点。'}</p>`}</div><form data-canvas-form="sequence-add"><label><span>选择卡片 / Choose a card</span><select name="nodeId" required ${busy ? 'disabled' : ''}><option value="">Choose…</option>${eligible.map(node => `<option value="${esc(node.id)}">${esc(materialForNode(scene,node).title)}</option>`).join('')}</select></label><button type="submit" name="operation" value="start" ${busy ? 'disabled' : ''}>Choose start</button><button type="submit" name="operation" value="append" ${busy ? 'disabled' : ''}>Add next ＋</button>${mode === 'visiting' ? `<button type="button" class="pc-preview-space" data-canvas-action="preview-space" title="Use the ordered artworks, theme and venue to make a separate spatial proposal" ${busy || !previewEnabled || !objectIds.length ? 'disabled' : ''}>预演到空间 / Preview in Space</button>` : ''}</form></section>`;
}

function hiddenNodes(scene, canvas) {
  const registry = [...canvas.nodes, ...deriveCanvasSources(scene).nodes];
  return canvas.excludedSources.map(key => ({ key, node: registry.find(node => canvasSourceKey(node) === key) })).filter(item => item.node);
}

export function renderProjectCanvasMarkup(scene, { zoom = .75, selected = new Set(), busy = false, undo = '', markerId = 'project-canvas-arrow', mode = 'relationship', pendingFrom = '', activeEdge = '', centreId = '', edgeLabelDraft, previewEnabled = false } = {}) {
  const canvas = readProjectCanvas(scene), nodes = visibleCanvasNodes(canvas), collapsedGroups = new Set(canvas.groups.filter(group => group.collapsed).map(group => group.id));
  const size = canvasSize(canvas), hidden = hiddenNodes(scene, canvas);
  return `<div class="pc-heading"><div><span class="pc-eyebrow">PROJECT MAP · FREEFORM WORKBENCH</span><h2>Bring your materials into view.</h2><p>Keep material relationships, your working guide and story order distinct from physical placement.</p></div><span class="pc-count">${nodes.length} cards · ${canvas.groups.length} groups</span></div>
    <div class="pc-toolbar"><div class="pc-tools"><button type="button" data-canvas-action="add-artwork" ${busy || canvas.nodes.length >= MAX_NODES || array(scene?.objects).length >= 80 ? 'disabled' : ''}>＋ Artwork</button><button type="button" data-canvas-action="add-note" ${busy || canvas.nodes.length >= MAX_NODES ? 'disabled' : ''}>＋ Note</button><button type="button" data-canvas-action="create-group" ${busy || selected.size < 2 || canvas.groups.length >= MAX_GROUPS ? 'disabled' : ''}>Group selected</button><span data-canvas-selection-status>${selected.size ? `${selected.size} selected` : 'Select two cards to group'}</span><button type="button" class="pc-quiet" data-canvas-action="clear-selection" ${selected.size ? '' : 'hidden'}>Clear</button><button type="button" data-canvas-action="undo-hide" ${busy || !undo ? 'disabled' : ''}>Undo hide</button></div><div class="pc-zoom-tools"><button type="button" data-canvas-action="zoom-out" aria-label="Zoom out" ${zoom <= .25 ? 'disabled' : ''}>−</button><span>${Math.round(zoom * 100)}%</span><button type="button" data-canvas-action="zoom-in" aria-label="Zoom in" ${zoom >= 1.5 ? 'disabled' : ''}>＋</button><button type="button" data-canvas-action="fit">Fit</button><button type="button" data-canvas-action="reset-layout" ${busy ? 'disabled' : ''}>Reset positions</button></div></div>
    <div class="pc-hint"><span>Drag ⋮⋮ handles · Arrow keys also move cards · Scroll to explore</span><button type="button" data-canvas-action="compact-cards" ${busy || !nodes.some(node => ['object','reference'].includes(node.type) && !node.collapsed) ? 'disabled' : ''}>Compact cards</button>${mode === 'visiting' ? ['前言 / Intro','衔接 / Transition','结语 / Outro'].map(title => `<button type="button" class="pc-story-note" data-canvas-action="add-story-note" data-canvas-note-title="${esc(title)}" ${busy || canvas.nodes.length >= MAX_NODES ? 'disabled' : ''}>＋ ${esc(title)}</button>`).join('') : ''}<span>关系 — · 工作指引 → · 故事编排 →</span></div>
    <div class="pc-mode-panel"><nav class="pc-mode-tabs" aria-label="Canvas connection mode">${Object.entries(MODES).map(([value,label]) => `<button type="button" data-canvas-action="set-mode" data-canvas-mode="${value}" aria-pressed="${mode === value}" ${busy ? 'disabled' : ''}>${label}</button>`).join('')}<div class="pc-mode-legend"><span class="pc-legend-relation">关系</span><span class="pc-legend-working">工作</span><span class="pc-legend-visiting">故事</span></div></nav><div class="pc-wire-status"><span data-canvas-wire-status>${pendingFrom ? `OUT 已选择：${esc(materialForNode(scene,canvas.nodes.find(node => node.id === pendingFrom) || {}).title || 'Source')} · 点击目标 IN 或卡片，Esc 取消。` : mode === 'relationship' ? '拖动 OUT → IN 创建关系；点线条或标签编辑关系。' : 'Start here 选起点；连接 OUT → IN 指定下一张，或在顺序面板调整。'}</span><button type="button" data-canvas-action="cancel-link" ${pendingFrom ? '' : 'hidden'}>Cancel / Esc</button></div>${mode === 'relationship' ? edgeInspectorMarkup(scene,canvas,canvas.connections.find(edge => edge.id === activeEdge),busy,edgeLabelDraft) + (canvas.connections.length ? `<div class="pc-relationship-chips">${canvas.connections.map(edge => `<button type="button" data-canvas-action="inspect-edge" data-canvas-id="${esc(edge.id)}">${esc(edge.label || '关系')} ${edge.type === 'context' ? '→' : edge.type === 'revision' ? '↔' : '—'}</button>`).join('')}</div>` : '') : sequencePanelMarkup(scene,canvas,mode,busy,previewEnabled)}</div>
    <div class="pc-viewport" tabindex="0" aria-label="Project workbench. Scroll to explore; drag OUT ports to IN ports or click a source then target."><div class="pc-stage" style="width:${size.width * zoom}px;height:${size.height * zoom}px"><div class="pc-canvas" data-canvas-active-mode="${mode}" style="width:${size.width}px;height:${size.height}px;transform:scale(${zoom})"><svg class="pc-links" width="${size.width}" height="${size.height}" viewBox="0 0 ${size.width} ${size.height}" aria-label="Editable canvas relationships and active order"><defs>${['relationship','working','visiting'].map(kind => `<marker class="pc-marker-${kind}" id="${esc(markerId)}${kind === 'relationship' ? '' : '-' + kind}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z"/></marker>`).join('')}</defs><g data-canvas-paths>${connectionMarkup(canvas,markerId,{mode,activeEdge})}</g><g data-canvas-wire-preview></g></svg><div class="pc-html-labels" data-canvas-html-labels>${relationshipLabelsMarkup(canvas,{mode,activeEdge})}</div>${canvas.groups.map(group => groupMarkup(scene, canvas, group, busy)).join('')}${nodes.filter(node => !collapsedGroups.has(node.groupId)).map(node => nodeMarkup(scene,node,selected,busy,{mode,sequence:array(canvas.sequences?.[mode]),pendingFrom,centreId})).join('')}</div></div></div>
    ${hidden.length ? `<details class="pc-hidden-tray"><summary>Hidden canvas cards <span>${hidden.length}</span><small>Sources and positions kept</small></summary><div>${hidden.map(({ key, node }) => `<div><span>${esc(materialForNode(scene, node).title)}</span><button type="button" data-canvas-action="restore-node" data-canvas-source-key="${esc(key)}" ${busy ? 'disabled' : ''}>Restore</button></div>`).join('')}</div></details>` : ''}<p class="pc-sr" role="status" aria-live="polite" data-canvas-live></p><dialog class="pc-dialog" aria-label="Edit project canvas material"></dialog>`;
}

export function mountProjectCanvas(root, { getScene, onChange = () => {}, onError = () => {}, onOpenModule = () => {}, onPreviewSpace, onUpload, isBusy = () => false } = {}) {
  if (!root?.addEventListener || typeof getScene !== 'function') throw new TypeError('The project canvas needs a root and a getScene callback.');
  let disposed = false, uploading = false, zoom = .75, undo = '', drag, dialogGeneration = 0;
  let mode = 'relationship', activeEdge = '', pendingFrom = '', centreId = '', linkDrag, sequenceDragId = '', sequencePointerDrag, wireMessage = '', ignorePortClickFrom = '', ignorePortClickAt = 0;
  const markerId = `canvas-arrow-${newId()}`;
  const selected = new Set(), listeners = [], edgeDrafts = new Map();
  const busy = () => uploading || isBusy();
  const report = error => onError(error instanceof Error ? error.message : String(error));
  const listen = (name, callback, options) => { root.addEventListener(name, callback, options); listeners.push([name, callback, options]); };
  root.classList.add('project-canvas');

  function releaseDrag() {
    if (drag && root.hasPointerCapture?.(drag.pointerId)) root.releasePointerCapture(drag.pointerId);
    drag = undefined;
    root.classList.remove('is-dragging');
    root.querySelectorAll('.is-moving').forEach(element => element.classList.remove('is-moving'));
  }
  function releaseLinkCapture() { if (linkDrag && root.hasPointerCapture?.(linkDrag.pointerId)) root.releasePointerCapture(linkDrag.pointerId); linkDrag = undefined; }
  function releaseSequencePointer() { if (sequencePointerDrag && root.hasPointerCapture?.(sequencePointerDrag.pointerId)) root.releasePointerCapture(sequencePointerDrag.pointerId); sequencePointerDrag = undefined; root.querySelectorAll('.pc-chip-drop,.pc-sequence-moving').forEach(element => element.classList.remove('pc-chip-drop','pc-sequence-moving')); }
  function cancelLink() { releaseLinkCapture(); pendingFrom = ''; wireMessage = ''; root.classList.remove('pc-linking'); root.querySelectorAll('.is-link-source,.is-valid-target,.is-wire-target').forEach(element => element.classList.remove('is-link-source','is-valid-target','is-wire-target')); const preview = root.querySelector('[data-canvas-wire-preview]'); if (preview) preview.innerHTML = ''; }
  function announce(message) { wireMessage = message; const status = root.querySelector('[data-canvas-wire-status]'); if (status) status.textContent = message; const live = root.querySelector('[data-canvas-live]'); if (live) live.textContent = message; }
  function setMode(next) { const value = next === 'relationships' ? 'relationship' : next; if (disposed || !Object.hasOwn(MODES,value)) return false; cancelLink(); mode = value; activeEdge = ''; refresh(); return true; }
  function refresh() {
    if (disposed) return;
    releaseDrag();
    releaseLinkCapture();
    releaseSequencePointer();
    const viewport = root.querySelector('.pc-viewport'), scroll = { left: viewport?.scrollLeft || 0, top: viewport?.scrollTop || 0 };
    const panels = ['.pc-hidden-tray'].map(selector => ({ selector, open: Boolean(root.querySelector(selector)?.open) }));
    const sequenceChoice = root.querySelector('[data-canvas-form="sequence-add"] select')?.value || '';
    // A parent save may replace the draft while an upload is in flight. Keep the
    // open editor's actual form and inputs across that refresh, then use getScene.
    const editor = root.querySelector('.pc-dialog'), preserveEditor = Boolean(editor?.open);
    if (preserveEditor && editor.close) editor.close();
    const scene = getScene(), canvas = readProjectCanvas(scene), visible = new Set(visibleCanvasNodes(canvas).map(node => node.id));
    for (const id of selected) if (!visible.has(id)) selected.delete(id);
    if (pendingFrom && !visible.has(pendingFrom)) pendingFrom = '';
    if (activeEdge && !canvas.connections.some(edge => edge.id === activeEdge)) activeEdge = '';
    root.innerHTML = renderProjectCanvasMarkup(scene, { zoom, selected, busy: busy(), undo, markerId, mode, pendingFrom, activeEdge, centreId, edgeLabelDraft: edgeDrafts.get(activeEdge), previewEnabled: typeof onPreviewSpace === 'function' });
    const next = root.querySelector('.pc-viewport');
    if (next) { next.scrollLeft = scroll.left; next.scrollTop = scroll.top; }
    for (const panel of panels) { const element = root.querySelector(panel.selector); if (element) element.open = panel.open; }
    const choice = root.querySelector('[data-canvas-form="sequence-add"] select'); if (choice && Array.from(choice.options).some(option => option.value === sequenceChoice)) choice.value = sequenceChoice;
    if (preserveEditor) {
      root.querySelector('.pc-dialog')?.replaceWith(editor);
      if (editor.showModal) editor.showModal(); else editor.setAttribute('open', '');
    }
    applyLinkHighlights();
    if (wireMessage) announce(wireMessage);
  }
  function commit(canvas, objects) {
    if (disposed) return false;
    const scene = getScene();
    if (!scene) return false;
    const workingSequenceChanged = Boolean(canvas && JSON.stringify(readProjectCanvas(scene).sequences.working) !== JSON.stringify(array(canvas.sequences?.working)));
    // A legacy guide can be visible through fallback while the stored path is
    // already empty. An explicit clear must still reach the parent callback.
    const changedCanvas = Boolean(canvas && (JSON.stringify(scene.projectCanvas) !== JSON.stringify(canvas) || workingSequenceChanged));
    const changedObjects = Boolean(objects && JSON.stringify(array(scene.objects)) !== JSON.stringify(objects));
    if (!changedCanvas && !changedObjects) return false;
    if (changedCanvas) scene.projectCanvas = canvas;
    if (changedObjects) scene.objects = objects;
    onChange({workingSequenceChanged}); refresh(); return true;
  }
  function focusHandle(id, group = false) { Array.from(root.querySelectorAll(group ? '[data-canvas-drag-group]' : '[data-canvas-drag-node]')).find(element => (group ? element.dataset.canvasDragGroup : element.dataset.canvasDragNode) === id)?.focus(); }
  function updateSelection() {
    const status = root.querySelector('[data-canvas-selection-status]'); if (status) status.textContent = selected.size ? `${selected.size} selected` : 'Select two cards to group';
    const button = root.querySelector('[data-canvas-action="create-group"]'); if (button) button.disabled = busy() || selected.size < 2 || readProjectCanvas(getScene()).groups.length >= MAX_GROUPS;
    const clear = root.querySelector('[data-canvas-action="clear-selection"]'); if (clear) clear.hidden = !selected.size;
    root.querySelectorAll('[data-canvas-node]').forEach(element => element.classList.toggle('is-selected', selected.has(element.dataset.canvasNode)));
    root.querySelectorAll('[data-canvas-select]').forEach(element => { element.checked = selected.has(element.dataset.canvasSelect); });
  }
  function addPosition() {
    const viewport = root.querySelector('.pc-viewport');
    return clampCanvasPoint((viewport?.scrollLeft || 0) / zoom + Math.max(40, (viewport?.clientWidth || 900) / zoom / 2 - WIDTH / 2), (viewport?.scrollTop || 0) / zoom + 80);
  }
  function setZoom(next, fit = false) {
    const viewport = root.querySelector('.pc-viewport');
    const center = { x: ((viewport?.scrollLeft || 0) + (viewport?.clientWidth || 900) / 2) / zoom, y: ((viewport?.scrollTop || 0) + (viewport?.clientHeight || 650) / 2) / zoom };
    zoom = Math.max(.25, Math.min(1.5, Math.round(next * 100) / 100)); refresh();
    const updated = root.querySelector('.pc-viewport');
    if (updated) { updated.scrollLeft = fit ? 0 : center.x * zoom - updated.clientWidth / 2; updated.scrollTop = fit ? 0 : center.y * zoom - updated.clientHeight / 2; }
  }
  function showDialog(markup) {
    const dialog = root.querySelector('.pc-dialog'); if (!dialog) return;
    cancelLink();
    dialogGeneration++;
    dialog.innerHTML = markup; if (dialog.showModal) dialog.showModal(); else dialog.setAttribute('open', '');
    dialog.querySelector('input:not([type="file"]),textarea')?.focus();
  }
  function closeDialog() { dialogGeneration++; const dialog = root.querySelector('.pc-dialog'); if (dialog?.open && dialog.close) dialog.close(); else dialog?.removeAttribute('open'); }
  function dialogFrame(title, content, form, id = '') {
    return `<form data-canvas-form="${form}" data-canvas-edit-id="${esc(id)}"><div class="pc-dialog-head"><div><span class="pc-eyebrow">PROJECT WORKBENCH</span><h2>${title}</h2></div><button type="button" class="pc-close" data-canvas-action="close-dialog" aria-label="Close editor">×</button></div>${content}<p class="pc-dialog-error" role="alert" hidden></p><div class="pc-dialog-footer"><small>Canvas organization does not change floor placement.</small><button type="submit" class="pc-primary">${id ? 'Save changes' : 'Add to canvas'}</button></div></form>`;
  }
  function artworkDialog(node) {
    const object = node ? materialForNode(getScene(), node) : { title: '', kind: 'artwork' };
    const field = (key, label, max, placeholder = '') => `<label class="pc-field"><span>${label}</span><input name="${key}" value="${esc(object[key])}" maxlength="${max}" placeholder="${esc(placeholder)}"></label>`;
    showDialog(dialogFrame(node ? 'Edit shared artwork card' : 'Add an artwork card', `<label class="pc-field"><span>Title</span><input name="title" value="${esc(object.title)}" maxlength="180" required></label><div class="pc-field-grid">${field('artist', 'Artist / maker', 180)}${field('year', 'Year / date', 80)}${field('kind', 'Material type', 80, 'artwork, painting, installation, text…')}${field('dimensions', 'Dimensions', 400)}${field('medium', 'Medium / format', 400)}</div><label class="pc-field"><span>Interpretation · curatorial reading</span><textarea name="interpretation" rows="3" maxlength="3000">${esc(object.interpretation)}</textarea></label><label class="pc-field"><span>Curatorial note</span><textarea name="note" rows="3" maxlength="2000">${esc(object.note)}</textarea></label><div class="pc-reference-fields"><b>Image &amp; source</b>${safeBoardImage(object.imageUrl) ? '<label class="pc-check"><input type="checkbox" name="removeImage">Remove the image reference from this card</label>' : '<p>No image attached. Source information can still document the artwork.</p>'}${typeof onUpload === 'function' ? '<label class="pc-field"><span>Upload an image · PNG / JPEG / WebP, up to 8 MB</span><input name="image" type="file" accept="image/png,image/jpeg,image/webp"></label>' : ''}${field('imageCaption', 'Image caption / reference status', 1000)}${field('source', 'Source page · https URL', 1500, 'https://…')}<label class="pc-field"><span>Image rights / reuse notes</span><textarea name="rights" rows="2" maxlength="2000">${esc(object.rights)}</textarea></label></div><p class="pc-dialog-note">Artwork facts and notes are shared with the Objects Material board.</p>`, 'artwork', node?.objectId || ''));
  }
  function noteDialog(node, preset = '') { showDialog(dialogFrame(node ? 'Edit working note' : 'Add a working note', `<label class="pc-field"><span>Title</span><input name="title" maxlength="180" value="${esc(node?.title || preset)}" required placeholder="A question, connection or idea"></label><label class="pc-field"><span>Your curatorial text · no text is generated</span><textarea name="body" maxlength="3000" rows="7">${esc(node?.body || '')}</textarea></label>${preset ? '<input type="hidden" name="appendStory" value="yes"><p class="pc-dialog-note">This note will be added to Story order. Write your own introduction, transition or ending.</p>' : ''}`, 'note', node?.id || '')); }
  function groupDialog() { showDialog(dialogFrame('Create a canvas group', `<label class="pc-field"><span>Working name for ${selected.size} selected cards</span><input name="title" value="New connection" maxlength="180" required></label><p class="pc-dialog-note">This group belongs to the canvas. It does not change clusters in Objects or create a visitor route.</p>`, 'group')); }

  function finishLink(from, to, kind = mode) {
    const canvas = readProjectCanvas(getScene());
    try {
      if (kind === 'relationship') {
        const next = connectCanvasNodes(canvas,from,to);
        const edge = next.connections.find(item => item.from === from && item.to === to || (item.type || 'association') === 'association' && item.from === to && item.to === from);
        cancelLink(); mode = 'relationship'; activeEdge = edge?.id || '';
        if (!commit(next)) refresh();
        announce('关系已选中。选择上下文、关联或回看，并为连线命名。');
      } else {
        const next = setSequenceNext(canvas,kind,from,to);
        cancelLink(); mode = kind; commit(next);
        announce(`${MODES[kind]}：${next.sequences[kind].map(id => materialForNode(getScene(),next.nodes.find(node => node.id === id)).title).join(' → ')}`);
      }
    } catch (error) { report(error); announce(error.message); }
  }
  function beginClickLink(id) {
    const canvas = readProjectCanvas(getScene()), node = visibleCanvasNodes(canvas).find(item => item.id === id);
    if (!node || mode === 'visiting' && !canSequenceNode(node,mode)) { report('故事编排使用作品和笔记。Space、Theme 与场地参考请在关系模式提供上下文。'); return; }
    pendingFrom = id; wireMessage = '';
    applyLinkHighlights(); announce(`OUT：${materialForNode(getScene(),node).title} · 点目标 IN 或卡片；Esc 取消。`);
  }
  function focusSequenceCard(id) {
    const canvas = readProjectCanvas(getScene()), node = canvas.nodes.find(item => item.id === id);
    if (!node) return;
    if (canvas.excludedSources.includes(canvasSourceKey(node))) { announce('这张卡片已隐藏。点击顺序中的 Restore 可恢复，顺序保留。'); return; }
    const group = canvas.groups.find(item => item.id === node.groupId);
    if (group?.collapsed) commit({ ...canvas, groups: canvas.groups.map(item => item.id === group.id ? { ...item, collapsed: false } : item) });
    const viewport = root.querySelector('.pc-viewport'); if (viewport) { viewport.scrollLeft = Math.max(0,node.x * zoom - 40); viewport.scrollTop = Math.max(0,node.y * zoom - 40); }
    focusHandle(id);
  }

  listen('click', event => {
    const button = event.target.closest?.('[data-canvas-action]');
    if (!button) {
      const target = event.target.closest?.('[data-canvas-node]');
      if (pendingFrom && target && !busy() && !event.target.closest?.('button,input,select,textarea,a')) { event.stopPropagation(); finishLink(pendingFrom,target.dataset.canvasNode); }
      return;
    }
    if (!root.contains(button)) return;
    event.stopPropagation(); const action = button.dataset.canvasAction;
    if (action === 'close-dialog') { if (!uploading) closeDialog(); return; }
    if (action === 'cancel-link') { cancelLink(); refresh(); return; }
    if (button.disabled) return;
    if (action === 'zoom-out') { setZoom(zoom - .1); return; }
    if (action === 'zoom-in') { setZoom(zoom + .1); return; }
    if (action === 'fit') { const viewport = root.querySelector('.pc-viewport'), size = canvasSize(readProjectCanvas(getScene())); setZoom(Math.min((viewport?.clientWidth || 1000) / size.width, (viewport?.clientHeight || 650) / size.height, 1), true); return; }
    if (busy()) return;
    const canvas = readProjectCanvas(getScene()), id = button.dataset.canvasId, node = canvas.nodes.find(item => item.id === id), groupId = button.dataset.canvasGroupId;
    try {
      if (action === 'set-mode') setMode(button.dataset.canvasMode);
      else if (action === 'port') {
        const portId = button.dataset.canvasPortNode;
        if (portId === ignorePortClickFrom && Date.now() - ignorePortClickAt < 400) { ignorePortClickFrom = ''; return; }
        if (button.dataset.canvasPort === 'out') beginClickLink(portId);
        else if (pendingFrom) finishLink(pendingFrom,portId);
        else announce('先选择一张卡片的 OUT，再点目标 IN。');
      } else if (action === 'use-hub' && node) { cancelLink(); mode = 'relationship'; centreId = id; pendingFrom = id; activeEdge = ''; refresh(); announce(`以 ${materialForNode(getScene(),node).title} 为中心，连接相关材料；现有位置与关系保留。`); }
      else if (action === 'inspect-edge') { cancelLink(); mode = 'relationship'; activeEdge = id; refresh(); }
      else if (action === 'close-inspector') { activeEdge = ''; refresh(); }
      else if (action === 'edge-type') commit(editCanvasRelationship(canvas,id,{type:button.dataset.canvasType}));
      else if (action === 'edge-label-preset') { edgeDrafts.delete(id); commit(editCanvasRelationship(canvas,id,{label:button.dataset.canvasLabel})); }
      else if (action === 'reverse-edge') { const edge = canvas.connections.find(item => item.id === id); if (edge) commit(editCanvasRelationship(canvas,id,{from:edge.to,to:edge.from})); }
      else if (action === 'sequence-start' && mode !== 'relationship') { cancelLink(); commit(changeCanvasSequence(canvas,mode,'start',id)); announce(`起点：${materialForNode(getScene(),node).title}`); }
      else if (['sequence-earlier','sequence-later','sequence-remove'].includes(action) && mode !== 'relationship') commit(changeCanvasSequence(canvas,mode,action.replace('sequence-',''),id));
      else if (action === 'sequence-focus') focusSequenceCard(id);
      else if (action === 'focus-sequence') { root.querySelector('.pc-sequence-panel')?.scrollIntoView({block:'nearest'}); root.querySelector('[data-canvas-form="sequence-add"] select')?.focus(); }
      else if (action === 'preview-space' && mode === 'visiting' && typeof onPreviewSpace === 'function') {
        const nodeIds = array(canvas.sequences?.visiting).slice(), objectIds = nodeIds.map(value => canvas.nodes.find(item => item.id === value)).filter(item => item?.type === 'object').map(item => item.objectId);
        if (objectIds.length) Promise.resolve(onPreviewSpace({scene:structuredClone(getScene()),nodeIds,objectIds,sequence:'visiting'})).catch(report);
      } else if (action === 'add-story-note') { if (canvas.nodes.length >= MAX_NODES) throw new RangeError('The canvas can hold up to 120 cards.'); noteDialog(undefined,button.dataset.canvasNoteTitle || 'Working note'); }
      else if (action === 'add-artwork' || action === 'add-note') {
        if (canvas.nodes.length >= MAX_NODES) throw new RangeError('The canvas can hold up to 120 cards, including hidden cards.');
        if (action === 'add-artwork') { if (array(getScene()?.objects).length >= 80) throw new RangeError('Objects can hold up to 80 artwork cards.'); artworkDialog(); } else noteDialog();
      } else if (action === 'edit-node' && node) { if (node.type === 'object') artworkDialog(node); else if (node.type === 'note') noteDialog(node); }
      else if (action === 'open-module' && node) onOpenModule(node.type === 'reference' ? 'space' : node.moduleId);
      else if (action === 'toggle-node' && node) { commit({ ...canvas, nodes: canvas.nodes.map(item => item.id === id ? { ...item, collapsed: !item.collapsed } : item) }); focusHandle(id); }
      else if (action === 'hide-node' && node) { undo = canvasSourceKey(node); selected.delete(id); commit(excludeCanvasNode(canvas, id)); }
      else if (action === 'restore-node') { const key = button.dataset.canvasSourceKey; if (undo === key) undo = ''; commit(restoreCanvasSource(canvas, key)); }
      else if (action === 'undo-hide' && undo) { const key = undo; undo = ''; commit(restoreCanvasSource(canvas, key)); }
      else if (action === 'clear-selection') { selected.clear(); updateSelection(); }
      else if (action === 'create-group') { if (selected.size >= 2) groupDialog(); }
      else if (action === 'toggle-group') { const group = canvas.groups.find(item => item.id === groupId); if (!group) return; if (!group.collapsed) canvas.nodes.filter(item => item.groupId === groupId).forEach(item => selected.delete(item.id)); commit({ ...canvas, groups: canvas.groups.map(item => item.id === groupId ? { ...item, collapsed: !item.collapsed } : item) }); }
      else if (action === 'ungroup') commit(ungroupCanvasNodes(canvas, groupId));
      else if (action === 'remove-connection') { edgeDrafts.delete(id); if (activeEdge === id) activeEdge = ''; commit({ ...canvas, connections: canvas.connections.filter(connection => connection.id !== id) }); }
      else if (action === 'compact-cards') commit({ ...canvas, nodes: canvas.nodes.map(item => ['object','reference'].includes(item.type) ? { ...item, collapsed: true } : item) });
      else if (action === 'reset-layout') {
        const derived = new Map(deriveCanvasSources(getScene()).nodes.map(item => [canvasSourceKey(item), item])); let noteIndex = 0;
        commit({ ...canvas, nodes: canvas.nodes.map(item => { const original = derived.get(canvasSourceKey(item)); const point = original || clampCanvasPoint(1080 + noteIndex % 2 * 320, 600 + Math.floor(noteIndex++ / 2) * 260); return { ...item, x: point.x, y: point.y }; }) });
      }
    } catch (error) { report(error); }
  });
  listen('change', event => {
    const input = event.target; if (busy()) return;
    if (input.dataset.canvasSelect !== undefined) { event.stopPropagation(); if (input.checked) selected.add(input.dataset.canvasSelect); else selected.delete(input.dataset.canvasSelect); updateSelection(); }
    else if (input.dataset.canvasGroupTitle !== undefined) { event.stopPropagation(); const canvas = readProjectCanvas(getScene()), title = input.value.trim(); if (!title) { input.value = canvas.groups.find(group => group.id === input.dataset.canvasGroupTitle)?.title || 'Group'; report('Give this canvas group a name, or ungroup it.'); return; } commit({ ...canvas, groups: canvas.groups.map(group => group.id === input.dataset.canvasGroupTitle ? { ...group, title: title.slice(0, 180) } : group) }); }
  });
  listen('input', event => { if (event.target.dataset.canvasLabelDraft !== undefined) edgeDrafts.set(event.target.dataset.canvasLabelDraft,event.target.value); });
  function formError(form, error) { const message = error instanceof Error ? error.message : String(error), element = form.querySelector('.pc-dialog-error'); if (element) { element.textContent = message; element.hidden = false; } report(message); }
  listen('submit', async event => {
    const form = event.target; if (!form.dataset.canvasForm) return;
    event.preventDefault(); event.stopPropagation(); if (busy() || !form.reportValidity()) return;
    const data = new FormData(form), type = form.dataset.canvasForm, id = form.dataset.canvasEditId, generation = dialogGeneration;
    try {
      const canvas = readProjectCanvas(getScene());
      if (type === 'connection') { finishLink(String(data.get('from') || ''),String(data.get('to') || '')); return; }
      if (type === 'edge-label') { edgeDrafts.delete(id); commit(editCanvasRelationship(canvas,id,{label:String(data.get('label') || '')})); return; }
      if (type === 'sequence-add') { const nodeId = String(data.get('nodeId') || ''), operation = event.submitter?.value === 'start' ? 'start' : 'append'; commit(changeCanvasSequence(canvas,mode,operation,nodeId)); announce(`${operation === 'start' ? '起点' : '下一张'}：${materialForNode(getScene(),canvas.nodes.find(node => node.id === nodeId)).title}`); return; }
      const title = String(data.get('title') || '').trim(); if (!title) throw new Error('Give this material a working title.');
      if (type === 'group') { const next = combineCanvasNodes(canvas, Array.from(selected), title); selected.clear(); closeDialog(); commit(next); return; }
      if (type === 'note') { if (!id && canvas.nodes.length >= MAX_NODES) throw new RangeError('The canvas can hold up to 120 cards.'); const body = String(data.get('body') || '').trim(), noteId = id || newId(); const nodes = id ? canvas.nodes.map(node => node.id === id ? { ...node, title, body } : node) : [...canvas.nodes, { id: noteId, type: 'note', title, body, ...addPosition(), collapsed: false, groupId: '' }]; let next = { ...canvas, nodes }; if (!id && data.get('appendStory') === 'yes') next = changeCanvasSequence(next,'visiting','append',noteId); closeDialog(); commit(next); return; }
      const previous = array(getScene()?.objects).find(object => object.id === id);
      if (id && !previous) throw new Error('This artwork is no longer in the current draft.');
      if (!id && (canvas.nodes.length >= MAX_NODES || array(getScene()?.objects).length >= 80)) throw new RangeError('There is no room for another artwork card.');
      const source = String(data.get('source') || '').trim(); if (source && !safeBoardSource(source)) throw new Error('Use a valid https source URL without spaces or account credentials.');
      let imageUrl = data.get('removeImage') ? '' : previous?.imageUrl || '';
      const file = data.get('image');
      if (file?.name) {
        if (!file.size || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) throw new Error('Choose a PNG, JPEG or WebP image no larger than 8 MB.');
        if (typeof onUpload !== 'function') throw new Error('Image upload is unavailable for this canvas.');
        uploading = true; form.setAttribute('aria-busy', 'true'); form.querySelectorAll('button,input,textarea,select').forEach(element => { element.disabled = true; });
        imageUrl = await onUpload(file); if (!safeBoardImage(imageUrl)) throw new Error('Upload did not return a supported local image reference.');
      }
      if (disposed || generation !== dialogGeneration || !root.contains(form)) return;
      const scene = getScene(), current = readProjectCanvas(scene), objects = array(scene.objects);
      if (id && !objects.some(object => object.id === id)) throw new Error('This artwork is no longer in the current draft.');
      if (!id && (objects.length >= 80 || current.nodes.length >= MAX_NODES)) throw new RangeError('There is no room for another artwork card.');
      const patch = { title, source, imageUrl, kind: String(data.get('kind') || 'artwork').trim() || 'artwork' };
      for (const key of ['artist', 'year', 'medium', 'dimensions', 'interpretation', 'note', 'rights', 'imageCaption']) patch[key] = String(data.get(key) || '').trim();
      uploading = false; closeDialog();
      if (id) commit(null, objects.map(object => object.id === id ? { ...object, ...patch } : object));
      else { const objectId = newId(), node = { id: sourceId('object', objectId), type: 'object', objectId, ...addPosition(), collapsed: false, groupId: '' }; commit({ ...current, nodes: [...current.nodes, node] }, [...objects, { id: objectId, floorId: 'both', groupId: '', collapsed: false, hidden: false, ...patch }]); }
    } catch (error) { if (!disposed) { form.removeAttribute('aria-busy'); form.querySelectorAll('button,input,textarea,select').forEach(element => { element.disabled = false; }); formError(form, error); } }
    finally { uploading = false; }
  });

  function previewPositions(canvas) {
    const positions = new Map(canvas.nodes.map(node => [node.id, node]));
    root.querySelectorAll('[data-canvas-node]').forEach(element => { const point = positions.get(element.dataset.canvasNode); if (point) { element.style.left = `${point.x}px`; element.style.top = `${point.y}px`; } });
    root.querySelectorAll('[data-canvas-group]').forEach(element => { const group = canvas.groups.find(item => item.id === element.dataset.canvasGroup); if (!group) return; const bounds = canvasGroupBounds(canvas, group.id); element.style.left = `${bounds.x}px`; element.style.top = `${bounds.y}px`; element.style.width = `${group.collapsed ? Math.min(360, Math.max(300, bounds.width)) : bounds.width}px`; if (!group.collapsed) element.style.height = `${bounds.height}px`; });
    const paths = root.querySelector('[data-canvas-paths]'); if (paths) paths.innerHTML = connectionMarkup(canvas, markerId, {mode,activeEdge});
    const labels = root.querySelector('[data-canvas-html-labels]'); if (labels) labels.innerHTML = relationshipLabelsMarkup(canvas,{mode,activeEdge});
  }
  function applyLinkHighlights(targetId = '') {
    const canvas = readProjectCanvas(getScene());
    root.classList.toggle('pc-linking',Boolean(pendingFrom));
    root.querySelectorAll('[data-canvas-node]').forEach(element => {
      const id = element.dataset.canvasNode, node = canvas.nodes.find(item => item.id === id), eligible = mode !== 'visiting' || canSequenceNode(node,mode);
      element.classList.toggle('is-link-source',id === pendingFrom);
      element.classList.toggle('is-valid-target',Boolean(pendingFrom) && id !== pendingFrom && eligible);
      element.classList.toggle('is-wire-target',id === targetId);
    });
    const cancel = root.querySelector('[data-canvas-action="cancel-link"]'); if (cancel) cancel.hidden = !pendingFrom;
  }
  function hitLinkTarget(event) {
    const hit = root.ownerDocument?.elementFromPoint?.(event.clientX,event.clientY) || event.target;
    const element = hit?.closest?.('[data-canvas-node]');
    if (!element || !root.contains(element)) return null;
    const node = visibleCanvasNodes(readProjectCanvas(getScene())).find(item => item.id === element.dataset.canvasNode);
    return node ? {id:node.id,node,valid:node.id !== pendingFrom && (mode !== 'visiting' || canSequenceNode(node,mode))} : null;
  }
  function drawWire(event) {
    if (!pendingFrom) return;
    const canvas = readProjectCanvas(getScene()), source = canvas.nodes.find(node => node.id === pendingFrom), preview = root.querySelector('[data-canvas-wire-preview]');
    if (!source || !preview) return;
    const viewport = root.querySelector('.pc-viewport'), rect = viewport?.getBoundingClientRect?.() || {left:0,top:0}, target = hitLinkTarget(event);
    const x1 = source.x + WIDTH + 1, y1 = source.y + PORT_Y;
    const x2 = target?.valid ? target.node.x - 1 : ((event.clientX - rect.left) + (viewport?.scrollLeft || 0)) / zoom;
    const y2 = target?.valid ? target.node.y + PORT_Y : ((event.clientY - rect.top) + (viewport?.scrollTop || 0)) / zoom;
    const curve = Math.max(70,Math.abs(x2-x1)*.45);
    preview.innerHTML = `<path class="pc-wire-preview pc-preview-${mode}" d="M ${x1} ${y1} C ${x1+curve} ${y1}, ${x2-curve} ${y2}, ${x2} ${y2}"/>`;
    applyLinkHighlights(target?.valid ? target.id : '');
  }
  listen('pointerdown', event => {
    const sequenceGrip = event.target.closest?.('[data-canvas-sequence-drag]');
    if (sequenceGrip && root.contains(sequenceGrip)) {
      if (busy() || event.button !== 0 || mode === 'relationship') return;
      event.preventDefault(); event.stopPropagation(); cancelLink(); sequenceDragId = '';
      sequencePointerDrag = {pointerId:event.pointerId,id:sequenceGrip.dataset.canvasSequenceDrag,clientX:event.clientX,clientY:event.clientY,mode,moved:false};
      sequenceGrip.closest('[data-canvas-sequence-chip]')?.classList.add('pc-sequence-moving');
      try { root.setPointerCapture?.(event.pointerId); } catch { /* Arrow controls and native HTML drag remain available. */ }
      return;
    }
    const port = event.target.closest?.('[data-canvas-port]');
    if (port && root.contains(port)) {
      if (busy() || event.button !== 0 || port.dataset.canvasPort !== 'out') return;
      const node = visibleCanvasNodes(readProjectCanvas(getScene())).find(item => item.id === port.dataset.canvasPortNode);
      if (!node || mode === 'visiting' && !canSequenceNode(node,mode)) return;
      event.preventDefault(); event.stopPropagation(); cancelLink(); beginClickLink(node.id);
      linkDrag = {pointerId:event.pointerId,from:node.id,clientX:event.clientX,clientY:event.clientY,moved:false,mode};
      try { root.setPointerCapture?.(event.pointerId); } catch { /* Click-to-connect is available when capture is unavailable. */ }
      drawWire(event); return;
    }
    const handle = event.target.closest?.('[data-canvas-drag-node],[data-canvas-drag-group]');
    if (!handle || !root.contains(handle) || busy() || event.button !== 0) return;
    event.preventDefault(); event.stopPropagation();
    cancelLink();
    const canvas = readProjectCanvas(getScene()), groupId = handle.dataset.canvasDragGroup, ids = groupId ? canvas.nodes.filter(node => node.groupId === groupId).map(node => node.id) : [handle.dataset.canvasDragNode];
    drag = { pointerId: event.pointerId, clientX: event.clientX, clientY: event.clientY, canvas, preview: canvas, ids, id: groupId || ids[0], group: Boolean(groupId), moved: false };
    try { root.setPointerCapture?.(event.pointerId); } catch { /* Arrow controls remain available if pointer capture is unsupported. */ }
    root.classList.add('is-dragging');
    root.querySelectorAll('[data-canvas-node]').forEach(element => { if (ids.includes(element.dataset.canvasNode)) element.classList.add('is-moving'); });
    if (groupId) root.querySelectorAll('[data-canvas-group]').forEach(element => { if (element.dataset.canvasGroup === groupId) element.classList.add('is-moving'); });
  });
  listen('pointermove', event => {
    if (sequencePointerDrag && event.pointerId === sequencePointerDrag.pointerId) {
      event.preventDefault(); event.stopPropagation();
      sequencePointerDrag.moved = sequencePointerDrag.moved || Math.abs(event.clientX-sequencePointerDrag.clientX)+Math.abs(event.clientY-sequencePointerDrag.clientY)>3;
      root.querySelectorAll('.pc-chip-drop').forEach(element => element.classList.remove('pc-chip-drop'));
      const hit = root.ownerDocument?.elementFromPoint?.(event.clientX,event.clientY) || event.target;
      const chip = hit?.closest?.('[data-canvas-sequence-chip]');
      if (chip && root.contains(chip) && chip.dataset.canvasSequenceChip !== sequencePointerDrag.id) chip.classList.add('pc-chip-drop');
      return;
    }
    if (linkDrag && event.pointerId === linkDrag.pointerId) { event.preventDefault(); event.stopPropagation(); linkDrag.moved = linkDrag.moved || Math.abs(event.clientX-linkDrag.clientX)+Math.abs(event.clientY-linkDrag.clientY)>3; drawWire(event); return; }
    if (pendingFrom && !drag && event.target.closest?.('.pc-viewport')) drawWire(event);
    if (!drag || event.pointerId !== drag.pointerId) return;
    event.preventDefault(); event.stopPropagation();
    drag.preview = shiftCanvasNodes(drag.canvas, drag.ids, (event.clientX - drag.clientX) / zoom, (event.clientY - drag.clientY) / zoom);
    drag.moved = drag.moved || Math.abs(event.clientX - drag.clientX) + Math.abs(event.clientY - drag.clientY) > 2;
    previewPositions(drag.preview);
  });
  listen('pointerup', event => {
    if (sequencePointerDrag && event.pointerId === sequencePointerDrag.pointerId) {
      event.preventDefault(); event.stopPropagation(); const finished = sequencePointerDrag, before = sequenceDropIntent(event,finished.id,true);
      releaseSequencePointer();
      if (finished.moved && before !== null && before !== finished.id && !busy()) { commit(reorderCanvasSequence(readProjectCanvas(getScene()),finished.mode,finished.id,before)); announce(`${MODES[finished.mode]}顺序已调整。`); }
      return;
    }
    if (linkDrag && event.pointerId === linkDrag.pointerId) {
      event.preventDefault(); event.stopPropagation(); const finished = linkDrag, target = hitLinkTarget(event);
      releaseLinkCapture(); ignorePortClickFrom = finished.from; ignorePortClickAt = Date.now();
      if (finished.moved && target?.valid && !busy()) finishLink(finished.from,target.id,finished.mode);
      else if (finished.moved) announce(target && mode === 'visiting' && !canSequenceNode(target.node,mode) ? '故事编排仅连接作品和笔记；场地与主题请用关系模式提供语境。' : '没有连接到目标。继续点击目标 IN / 卡片，或 Esc 取消。');
      return;
    }
    if (!drag || event.pointerId !== drag.pointerId) return;
    event.preventDefault(); event.stopPropagation(); const finished = drag;
    releaseDrag(); root.classList.remove('is-dragging');
    if (finished.moved && !busy()) { commit(finished.preview); focusHandle(finished.id, finished.group); } else previewPositions(readProjectCanvas(getScene()));
  });
  listen('pointercancel', () => { if (sequencePointerDrag) { releaseSequencePointer(); announce('顺序拖动已取消。'); } if (linkDrag) { cancelLink(); announce('连线已取消。'); } if (drag) { releaseDrag(); root.classList.remove('is-dragging'); previewPositions(readProjectCanvas(getScene())); } });
  listen('keydown', event => {
    if (event.key === 'Escape' && sequencePointerDrag) { event.preventDefault(); event.stopPropagation(); releaseSequencePointer(); announce('顺序拖动已取消。'); return; }
    if (event.key === 'Escape' && (pendingFrom || linkDrag)) { event.preventDefault(); event.stopPropagation(); const source = pendingFrom; cancelLink(); refresh(); announce('连线已取消。'); Array.from(root.querySelectorAll('[data-canvas-port="out"]')).find(element => element.dataset.canvasPortNode === source)?.focus(); return; }
    const edge = event.target.closest?.('[data-canvas-edge]');
    if (edge && ['Enter',' '].includes(event.key)) { event.preventDefault(); event.stopPropagation(); cancelLink(); mode = 'relationship'; activeEdge = edge.dataset.canvasEdge; refresh(); return; }
    if (event.target.closest?.('.pc-sequence-edge') && ['Enter',' '].includes(event.key)) { event.preventDefault(); root.querySelector('[data-canvas-form="sequence-add"] select')?.focus(); return; }
    const handle = event.target.closest?.('[data-canvas-drag-node],[data-canvas-drag-group]'); if (!handle || busy() || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault(); event.stopPropagation(); const canvas = readProjectCanvas(getScene()), groupId = handle.dataset.canvasDragGroup, id = groupId || handle.dataset.canvasDragNode, ids = groupId ? canvas.nodes.filter(node => node.groupId === groupId).map(node => node.id) : [id], step = event.shiftKey ? 80 : 20;
    commit(shiftCanvasNodes(canvas, ids, event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0, event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0)); focusHandle(id, Boolean(groupId));
  });
  function sequenceDropIntent(event, draggedId = sequenceDragId, resolvePoint = false) {
    const hit = resolvePoint ? root.ownerDocument?.elementFromPoint?.(event.clientX,event.clientY) || event.target : event.target;
    if (!hit || !root.contains(hit)) return null;
    const chip = hit.closest?.('[data-canvas-sequence-chip]');
    if (!chip) return hit.closest?.('[data-canvas-sequence-list]') ? '' : null;
    const id = chip.dataset.canvasSequenceChip;
    if (id === draggedId) return id;
    const rect = chip.getBoundingClientRect(), sequence = array(readProjectCanvas(getScene()).sequences?.[mode]).filter(value => value !== draggedId);
    return event.clientX > rect.left + rect.width / 2 ? sequence[sequence.indexOf(id)+1] || '' : id;
  }
  listen('dragstart', event => { if (sequencePointerDrag) { event.preventDefault(); return; } const handle = event.target.closest?.('[data-canvas-sequence-drag]'); if (!handle || busy() || mode === 'relationship') return; event.stopPropagation(); sequenceDragId = handle.dataset.canvasSequenceDrag; event.dataTransfer?.setData('application/x-canvas-sequence',sequenceDragId); if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'; });
  listen('dragover', event => { if (!sequenceDragId || sequenceDropIntent(event) === null) return; event.preventDefault(); event.stopPropagation(); if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'; root.querySelectorAll('.pc-chip-drop').forEach(element => element.classList.remove('pc-chip-drop')); event.target.closest?.('[data-canvas-sequence-chip]')?.classList.add('pc-chip-drop'); });
  listen('drop', event => { if (!sequenceDragId || busy()) return; const before = sequenceDropIntent(event); if (before === null) return; event.preventDefault(); event.stopPropagation(); const id = sequenceDragId; sequenceDragId = ''; commit(reorderCanvasSequence(readProjectCanvas(getScene()),mode,id,before)); });
  listen('dragend', () => { sequenceDragId = ''; root.querySelectorAll('.pc-chip-drop').forEach(element => element.classList.remove('pc-chip-drop')); });
  listen('error', event => { if (!event.target.matches?.('[data-canvas-image]')) return; const fallback = root.ownerDocument.createElement('div'); fallback.className = 'pc-no-image'; fallback.textContent = 'No image available'; event.target.replaceWith(fallback); }, true);
  listen('cancel', event => { if (uploading && event.target.matches?.('.pc-dialog')) event.preventDefault(); }, true);
  refresh();
  return { refresh, setMode, dispose() { if (disposed) return; closeDialog(); releaseDrag(); releaseSequencePointer(); cancelLink(); disposed = true; for (const [name, listener, options] of listeners) root.removeEventListener(name, listener, options); root.classList.remove('project-canvas', 'is-dragging', 'pc-linking'); root.innerHTML = ''; selected.clear(); edgeDrafts.clear(); } };
}
