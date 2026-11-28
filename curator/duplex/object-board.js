import { EXTRA_OBJECT_ASSET_FILES, enrichResearchObjects, dossierMarkup } from './object-dossier.js';
const MAX_OBJECTS = 80;
const MAX_GROUPS = 24;
const CANDIDATE_IMAGES = new Set([
  'early-spring', 'pure-distance', 'tongson-landscape', 'spiritual-mountains-3',
  'background-story-7', 'eternal-landscape'
].flatMap(name => ['jpg', 'svg'].map(extension => `/curator/duplex/assets/objects/${name}.${extension}`)).concat(EXTRA_OBJECT_ASSET_FILES.map(file=>`/curator/duplex/assets/objects/${file}`)));
const UPLOAD_IMAGE = /^\/curator\/uploads\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(?:png|jpg|webp)$/;
const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
const array = value => Array.isArray(value) ? value : [];
const groupOf = object => typeof object.groupId === 'string' ? object.groupId : '';
const newId = () => globalThis.crypto?.randomUUID?.() || `board-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

export function safeBoardSource(value) {
  if (typeof value !== 'string' || !value.startsWith('https://') || value.length > 1500 || /[\s\u0000-\u001f]/.test(value)) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname && !url.username && !url.password ? value : '';
  } catch { return ''; }
}

export function safeBoardImage(value) {
  return typeof value === 'string' && (CANDIDATE_IMAGES.has(value) || UPLOAD_IMAGE.test(value)) ? value : '';
}

// Reading a legacy scene must never add defaults or mark a draft as changed.
export function readObjectBoard(scene) {
  return { objects: array(scene?.objects), groups: array(scene?.objectGroups) };
}

export function regroupObjects(objects, ids, groupId = '') {
  const selected = new Set(ids);
  return array(objects).map(object => selected.has(object.id) && groupOf(object) !== groupId ? { ...object, groupId } : object);
}

// Array order is a thinking-board order, independent of floor or route metadata.
export function moveBoardObject(objects, objectId, groupId = '', beforeId = '') {
  const current = array(objects);
  const object = current.find(item => item.id === objectId);
  if (!object || beforeId === objectId) return current.slice();
  const before = beforeId && current.find(item => item.id === beforeId);
  if (beforeId && (!before || groupOf(before) !== groupId)) return current.slice();
  const next = current.filter(item => item.id !== objectId);
  const moved = groupOf(object) === groupId ? object : { ...object, groupId };
  const lastIndex = next.findLastIndex(item => groupOf(item) === groupId);
  const index = before ? next.findIndex(item => item.id === beforeId) : lastIndex < 0 ? next.length : lastIndex + 1;
  next.splice(index, 0, moved);
  return next;
}

export function ungroupObjectCluster(scene, groupId) {
  const { objects, groups } = readObjectBoard(scene);
  return {
    objects: regroupObjects(objects, objects.filter(item => groupOf(item) === groupId).map(item => item.id), ''),
    objectGroups: groups.filter(group => group.id !== groupId)
  };
}

export function importObjectCandidates(scene, candidates = {}) {
  const { objects, groups } = readObjectBoard(scene);
  const ids = new Set(objects.map(object => object.id));
  const groupIds = new Set(groups.map(group => group.id));
  const additions = [];
  const groupAdditions = [];
  const pending = [];
  for (const candidate of array(candidates.objects)) {
    if (!candidate?.id || ids.has(candidate.id)) continue;
    ids.add(candidate.id);
    pending.push(candidate);
  }
  const neededGroupIds = new Set(pending.map(candidate => candidate.groupId));
  for (const group of array(candidates.groups)) {
    if (!group?.id || groupIds.has(group.id) || !neededGroupIds.has(group.id)) continue;
    groupIds.add(group.id);
    groupAdditions.push({ id: group.id, title: String(group.title || 'Untitled cluster'), collapsed: Boolean(group.collapsed) });
  }
  for (const candidate of pending) {
    const object = structuredClone(candidate);
    object.groupId = groupIds.has(object.groupId) ? object.groupId : '';
    object.collapsed = Boolean(object.collapsed);
    object.hidden = Boolean(object.hidden);
    additions.push(object);
  }
  if (objects.length + additions.length > MAX_OBJECTS) throw new RangeError('The board can hold up to 80 cards. The existing cards have been kept.');
  if (groups.length + groupAdditions.length > MAX_GROUPS) throw new RangeError('The board can hold up to 24 clusters. The existing clusters have been kept.');
  return { objects: [...objects, ...additions], objectGroups: [...groups, ...groupAdditions], added: additions.length };
}

function imageMarkup(object, small = false) {
  const imageUrl = safeBoardImage(object.imageUrl);
  const caption = object.imageCaption || (imageUrl.endsWith('.svg') ? 'Reference diagram · artwork image pending' : imageUrl ? 'Artwork reference · check source and rights below' : 'Artwork image pending');
  return `<figure class="ob-image${small ? ' ob-image-small' : ''}">${imageUrl
    ? `<img src="${esc(imageUrl)}" alt="${esc(object.title || 'Artwork reference')}" loading="lazy" draggable="false" data-board-image>`
    : '<div class="ob-no-image"><span aria-hidden="true">▧</span>No image</div>'}<figcaption>${esc(caption)}</figcaption></figure>`;
}

function sourceMarkup(object) {
  const source = safeBoardSource(object.source);
  return `<div class="ob-citation"><span>${source ? 'Source' : 'Source pending'}</span>${source
    ? `<a href="${esc(source)}" target="_blank" rel="noopener noreferrer">Open reference ↗</a>`
    : '<small>Add a source when you verify this material.</small>'}${object.rights ? `<small>${esc(object.rights)}</small>` : '<small>Image rights / reuse status not recorded.</small>'}</div>`;
}

function cardMarkup(object, groups, siblings, { selected, busy }) {
  const id = esc(object.id);
  const index = siblings.findIndex(item => item.id === object.id);
  const expanded = !object.collapsed;
  const facts = [object.artist || (object.kind === 'text' ? 'Text / curatorial material' : 'Artist pending'), object.year].filter(Boolean).join(' · ');
  return `<article class="ob-card${selected.has(object.id) ? ' is-selected' : ''}${expanded ? '' : ' is-collapsed'}" data-board-card="${id}" data-board-card-group="${esc(groupOf(object))}">
    <div class="ob-card-top"><label class="ob-select"><input type="checkbox" data-board-select="${id}" aria-label="Select ${esc(object.title || 'card')}" ${selected.has(object.id) ? 'checked' : ''} ${busy ? 'disabled' : ''}><span>${object.kind === 'text' ? 'NOTE' : 'ARTWORK'}</span></label><button type="button" class="ob-grip" draggable="${!busy}" data-board-drag="${id}" aria-label="Drag ${esc(object.title || 'card')} to reorder or change cluster" title="Drag to reorder or group" ${busy ? 'disabled' : ''}>⋮⋮</button></div>
    ${object.kind === 'text' && !safeBoardImage(object.imageUrl) ? '' : imageMarkup(object)}
    <div class="ob-card-copy"><h3>${esc(object.title || 'Untitled material')}</h3><p class="ob-artwork-facts">${esc(facts)}</p>${object.dimensions ? `<p class="ob-dimensions">${esc(object.dimensions)}</p>` : object.kind !== 'text' ? '<p class="ob-dimensions ob-pending">Dimensions pending</p>' : ''}
      <div class="ob-card-details" ${expanded ? '' : 'hidden'}>${object.medium ? `<p class="ob-medium">${esc(object.medium)}</p>` : ''}${object.interpretation ? `<div class="ob-reading"><b>Interpretation · curatorial reading</b><p>${esc(object.interpretation)}</p></div>` : ''}${object.note ? `<div class="ob-note"><b>Curatorial note</b><p>${esc(object.note)}</p></div>` : !object.interpretation ? '<p class="ob-pending">Add a curatorial note to explore a connection.</p>' : ''}${sourceMarkup(object)}${dossierMarkup(object,safeBoardImage,safeBoardSource)}</div>
    </div>
    <div class="ob-card-actions"><button type="button" data-board-action="toggle-card" data-board-id="${id}" aria-expanded="${expanded}" ${busy ? 'disabled' : ''}>${expanded ? 'Collapse' : 'Expand'}</button><button type="button" data-board-action="edit-card" data-board-id="${id}" ${busy ? 'disabled' : ''}>Edit</button><button type="button" data-board-action="hide-card" data-board-id="${id}" title="Hide from the board; restore from the hidden tray" ${busy ? 'disabled' : ''}>Hide</button><span class="ob-card-order"><button type="button" data-board-action="earlier" data-board-id="${id}" aria-label="Move ${esc(object.title || 'card')} earlier in this cluster" ${busy || index === 0 ? 'disabled' : ''}>↑</button><button type="button" data-board-action="later" data-board-id="${id}" aria-label="Move ${esc(object.title || 'card')} later in this cluster" ${busy || index === siblings.length - 1 ? 'disabled' : ''}>↓</button></span></div>
    <label class="ob-move-label"><span>Move to</span><select data-board-move="${id}" aria-label="Move ${esc(object.title || 'card')} to a cluster" ${busy ? 'disabled' : ''}><option value="" ${!groupOf(object) ? 'selected' : ''}>Ungrouped</option>${groups.map(group => `<option value="${esc(group.id)}" ${groupOf(object) === group.id ? 'selected' : ''}>${esc(group.title || 'Untitled cluster')}</option>`).join('')}</select></label>
  </article>`;
}

function clusterMarkup(group, objects, groups, options) {
  const isUngrouped = !group.id;
  const visible = objects.filter(object => !object.hidden && groupOf(object) === group.id);
  const hiddenCount = objects.filter(object => object.hidden && groupOf(object) === group.id).length;
  return `<section class="ob-cluster${isUngrouped ? ' ob-ungrouped' : ''}${group.collapsed ? ' is-collapsed' : ''}${visible.length ? '' : ' is-empty'}" data-board-drop-group="${esc(group.id)}" aria-label="${esc(group.title || 'Untitled cluster')}">
    <header class="ob-cluster-header"><div class="ob-cluster-name">${isUngrouped ? '<h3>Ungrouped</h3>' : `<label><span class="ob-sr">Cluster name</span><input value="${esc(group.title)}" maxlength="180" data-board-group-title="${esc(group.id)}" aria-label="Cluster name" ${options.busy ? 'disabled' : ''}></label>`}<span class="ob-cluster-count">${visible.length} ${visible.length === 1 ? 'card' : 'cards'}${hiddenCount ? ` · ${hiddenCount} hidden` : ''}</span></div>${!isUngrouped ? `<div class="ob-cluster-tools"><button type="button" data-board-action="toggle-group" data-board-group="${esc(group.id)}" aria-expanded="${!group.collapsed}" ${options.busy ? 'disabled' : ''}>${group.collapsed ? 'Expand' : 'Collapse'}</button><button type="button" data-board-action="ungroup" data-board-group="${esc(group.id)}" title="Remove this cluster and keep every card" ${options.busy ? 'disabled' : ''}>Ungroup</button></div>` : ''}</header>
    ${group.collapsed ? `<div class="ob-cluster-summary">${visible.slice(0, 3).map(object => `<div class="ob-summary-card">${safeBoardImage(object.imageUrl) ? `<img src="${esc(safeBoardImage(object.imageUrl))}" alt="" loading="lazy" data-board-image>` : '<span aria-hidden="true">▧</span>'}<b>${esc(object.title)}</b></div>`).join('') || '<p>No visible cards in this cluster.</p>'}<small>Drop a card here to add it to this cluster.</small></div>` : `<div class="ob-card-grid">${visible.map(object => cardMarkup(object, groups, visible, options)).join('') || `<p class="ob-drop-empty">${isUngrouped ? 'Drop cards here to keep them outside a cluster.' : 'Drop a card here, or choose this cluster from a card’s Move to menu.'}</p>`}</div>`}
  </section>`;
}

export function renderObjectBoardMarkup(scene, { seedCandidates, selected = new Set(), busy = false } = {}) {
  const { objects, groups } = readObjectBoard(scene);
  // Invalid old group references remain visible until explicitly moved or edited.
  const groupIds = new Set(groups.map(group => group.id));
  const displayObjects = objects.map(object => groupOf(object) && !groupIds.has(groupOf(object)) ? { ...object, groupId: '' } : object);
  const hidden = objects.filter(object => object.hidden);
  const missingCandidates = array(seedCandidates?.objects).filter(candidate => !objects.some(object => object.id === candidate.id)).length;
  const options = { selected, busy };
  return `<div class="ob-heading"><div><span class="ob-eyebrow">OBJECTS · YOUR MATERIALS</span><h2>Material board</h2><p>Arrange ideas and relationships. Board order does not set artwork placement or the audience route.</p></div><span class="ob-total">${objects.length - hidden.length} visible · ${hidden.length} hidden</span></div>
    <div class="ob-toolbar"><div class="ob-add-tools">${array(seedCandidates?.objects).length ? `<button type="button" class="ob-button ob-seed" data-board-action="import-seed" ${busy || !missingCandidates ? 'disabled' : ''}>${missingCandidates ? 'Load six shanshui candidates' : 'Six shanshui candidates loaded'}</button>` : ''}<button type="button" class="ob-button" data-board-action="refresh-dossier" ${busy ? "disabled" : ""}>更新作品资料包 / Update artwork dossiers</button><button type="button" class="ob-button" data-board-action="add-artwork" ${busy || objects.length >= MAX_OBJECTS ? 'disabled' : ''}>＋ Artwork card</button><button type="button" class="ob-button" data-board-action="add-note" ${busy || objects.length >= MAX_OBJECTS ? 'disabled' : ''}>＋ Text / note</button></div><div class="ob-selection-tools"><span data-board-selection-status>${selected.size ? `${selected.size} selected` : 'Select cards to combine'}</span><button type="button" class="ob-button" data-board-action="create-group" ${busy || selected.size < 2 || groups.length >= MAX_GROUPS ? 'disabled' : ''}>Create cluster</button><button type="button" class="ob-clear-selection" data-board-action="clear-selection" ${selected.size ? '' : 'hidden'} ${busy ? 'disabled' : ''}>Clear</button></div></div>
    <div class="ob-board-hint"><span aria-hidden="true">⋮⋮</span> Drag handles to reorder or group. Use Move to and ↑ ↓ for touch or keyboard. <span>Cluster names are editable.</span></div>
    <div class="ob-clusters">${groups.map(group => clusterMarkup(group, displayObjects, groups, options)).join('')}${clusterMarkup({ id: '', title: 'Ungrouped', collapsed: false }, displayObjects, groups, options)}</div>
    ${hidden.length ? `<details class="ob-hidden-tray"><summary>Hidden materials <span>${hidden.length}</span><small>Kept in your draft</small></summary><div class="ob-hidden-list">${hidden.map(object => `<div class="ob-hidden-item"><span><b>${esc(object.title || 'Untitled material')}</b><small>${esc(groups.find(group => group.id === groupOf(object))?.title || 'Ungrouped')}</small></span><button type="button" class="ob-button" data-board-action="restore-card" data-board-id="${esc(object.id)}" ${busy ? 'disabled' : ''}>Restore</button></div>`).join('')}</div></details>` : ''}
    <p class="ob-live ob-sr" role="status" aria-live="polite" data-board-live></p><dialog class="ob-dialog" aria-label="Edit material board"></dialog>`;
}

export function mountObjectBoard(root, { getScene, onChange = () => {}, onError = () => {}, seedCandidates, onUpload, isBusy = () => false } = {}) {
  if (!root?.addEventListener || typeof getScene !== 'function') throw new TypeError('The object board needs a root element and a getScene callback.');
  let disposed = false;
  let uploading = false;
  let draggingId = '';
  let dropTarget;
  const selected = new Set();
  const listeners = [];
  const busy = () => uploading || isBusy();
  const report = error => onError(error instanceof Error ? error.message : String(error));
  const listen = (event, listener, options) => {
    root.addEventListener(event, listener, options);
    listeners.push([event, listener, options]);
  };
  root.classList.add('object-board');

  function refresh() {
    if (disposed) return;
    const scene = getScene();
    const { objects } = readObjectBoard(scene);
    const visibleIds = new Set(objects.filter(object => !object.hidden).map(object => object.id));
    for (const id of selected) if (!visibleIds.has(id)) selected.delete(id);
    root.innerHTML = renderObjectBoardMarkup(scene, { seedCandidates, selected, busy: busy() });
  }

  function commit(next) {
    if (disposed) return false;
    const scene = getScene();
    if (!scene || !next) return false;
    const { objects, groups } = readObjectBoard(scene);
    const changedObjects = next.objects && JSON.stringify(objects) !== JSON.stringify(next.objects);
    const changedGroups = next.objectGroups && JSON.stringify(groups) !== JSON.stringify(next.objectGroups);
    if (!changedObjects && !changedGroups) return false;
    if (changedObjects) scene.objects = next.objects;
    if (changedGroups) scene.objectGroups = next.objectGroups;
    onChange();
    refresh();
    return true;
  }

  function changeCard(id, patch) {
    const { objects } = readObjectBoard(getScene());
    return commit({ objects: objects.map(object => object.id === id ? { ...object, ...patch } : object) });
  }

  function focusAction(action, id) {
    Array.from(root.querySelectorAll(`[data-board-action="${action}"]`)).find(element => element.dataset.boardId === id)?.focus();
  }

  function updateSelection() {
    const { groups } = readObjectBoard(getScene());
    const status = root.querySelector('[data-board-selection-status]');
    if (status) status.textContent = selected.size ? `${selected.size} selected` : 'Select cards to combine';
    const create = root.querySelector('[data-board-action="create-group"]');
    if (create) create.disabled = busy() || selected.size < 2 || groups.length >= MAX_GROUPS;
    const clear = root.querySelector('[data-board-action="clear-selection"]');
    if (clear) clear.hidden = !selected.size;
    root.querySelectorAll('[data-board-card]').forEach(element => element.classList.toggle('is-selected', selected.has(element.dataset.boardCard)));
    root.querySelectorAll('[data-board-select]').forEach(element => { element.checked = selected.has(element.dataset.boardSelect); });
  }

  function openDialog(markup) {
    const dialog = root.querySelector('.ob-dialog');
    if (!dialog) return;
    dialog.innerHTML = markup;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    dialog.querySelector('input:not([type="file"])')?.focus();
  }

  function closeDialog() {
    const dialog = root.querySelector('.ob-dialog');
    if (dialog?.open && typeof dialog.close === 'function') dialog.close();
    else dialog?.removeAttribute('open');
  }

  function editDialog(id = '', kind = 'painting') {
    const { objects } = readObjectBoard(getScene());
    const object = objects.find(item => item.id === id) || { title: '', kind, note: '', floorId: 'both' };
    const isNew = !id;
    const kinds = ['painting', 'installation', 'screen', 'text', 'other'];
    if (object.kind && !kinds.includes(object.kind)) kinds.unshift(object.kind);
    const field = (name, label, max, placeholder = '') => `<label class="ob-field"><span>${label}</span><input name="${name}" value="${esc(object[name])}" maxlength="${max}" placeholder="${esc(placeholder)}"></label>`;
    const model=object.modelSpec;
    const modelFields=`<details class="dossier-editor" ${model?'open':''}><summary>建模资料 / 3D representation</summary><p>作品尺寸与展示设备分开；手动改尺寸后自动标为假设。图片保留出处，未知角度不补造。</p><label class="ob-field">Representation<select name="modelKind">${[['','Not yet modeled'],['panel','Painting / panel'],['handscroll','Handscroll / partial display'],['lightbox','Lightbox installation'],['screen','Media preview screen (not VR reconstruction)']].map(([value,label])=>`<option value="${value}" ${model?.kind===value?'selected':''}>${label}</option>`).join('')}</select></label><div class="ob-field-grid">${['width','height','depth'].map(key=>`<label class="ob-field">Source ${key} · m<input name="model-${key}" type="number" min="0.005" max="30" step="any" value="${model?.[key]||''}"></label>`).join('')}</div><div class="ob-field-grid">${['displayWidth','displayHeight','displayDepth'].map(key=>`<label class="ob-field">${key} · optional display envelope, m<input name="model-${key}" type="number" min="0.005" max="30" step="any" value="${model?.[key]||''}"></label>`).join('')}</div><label class="ob-field">Front / artwork texture<select name="modelFront"><option value="">Not attached</option>${(object.assets||[]).map(a=>`<option value="${esc(a.id)}" ${model?.frontAssetId===a.id?'selected':''}>${esc(a.role+' · '+a.caption.slice(0,70))}</option>`).join('')}</select></label><label class="ob-field">Documented complete back texture<select name="modelBack"><option value="">Missing · do not invent</option>${(object.assets||[]).filter(a=>a.role==='back').map(a=>`<option value="${esc(a.id)}" ${model?.backAssetId===a.id?'selected':''}>${esc(a.caption)}</option>`).join('')}</select></label><label class="ob-field">Source for dimensions / form<input name="modelSource" maxlength="1500" value="${esc(model?.source||object.source)}"></label><label class="ob-field">Model assumptions / limitations<textarea name="modelNotes" rows="3" maxlength="3000">${esc(model?.notes)}</textarea></label><label class="ob-field">Missing materials<textarea name="missingMaterials" rows="2" maxlength="3000">${esc(object.missingMaterials)}</textarea></label>${typeof onUpload==='function'?'<label class="ob-field">Add another documented view<input type="file" name="additionalImage" accept="image/png,image/jpeg,image/webp"></label><label class="ob-field">View role<select name="additionalRole"><option value="detail">Detail</option><option value="front">Front</option><option value="back">Complete back</option><option value="installation">Installation photo</option><option value="still">Video still</option></select></label><label class="ob-field">View caption / credit<input name="additionalCaption" maxlength="1000"></label><label class="ob-field">View source page<input name="additionalSource" maxlength="1500" placeholder="https://…"></label>':''}</details>`;
    openDialog(`<form data-board-form="object" data-board-edit-id="${esc(id)}"><div class="ob-dialog-heading"><div><span class="ob-eyebrow">MATERIAL BOARD</span><h2>${isNew ? kind === 'text' ? 'Add text / note' : 'Add an artwork card' : 'Edit material'}</h2></div><button type="button" class="ob-close" data-board-action="close-dialog" aria-label="Close editor">×</button></div>
      <label class="ob-field"><span>Title</span><input name="title" value="${esc(object.title)}" maxlength="180" required placeholder="Artwork title or a working note"></label>
      <div class="ob-field-grid"><label class="ob-field"><span>Material type</span><select name="kind">${kinds.map(value => `<option value="${esc(value)}" ${value === object.kind ? 'selected' : ''}>${esc(value === 'text' ? 'Text / note' : value[0].toUpperCase() + value.slice(1))}</option>`).join('')}</select></label>${field('artist', 'Artist / maker', 180)}${field('year', 'Year / date', 80)}${field('dimensions', 'Dimensions', 400, 'e.g. 158.3 × 108.1 cm')}${field('medium', 'Medium / format', 400)}</div>
      <label class="ob-field"><span>Interpretation · curatorial reading <small>A reading or relationship you want to explore.</small></span><textarea name="interpretation" maxlength="3000" rows="3">${esc(object.interpretation)}</textarea></label>
      <label class="ob-field"><span>Curatorial note <small>Questions, comparisons or preparation notes.</small></span><textarea name="note" maxlength="2000" rows="3">${esc(object.note)}</textarea></label>
      <div class="ob-editor-reference"><b>Image &amp; citation</b>${safeBoardImage(object.imageUrl) ? `<p class="ob-editor-image-note">An image reference is attached. Changing this card keeps that image unless you replace or remove it.</p><label class="ob-checkbox"><input type="checkbox" name="removeImage">Remove image reference from this card</label>` : '<p class="ob-editor-image-note">No image attached. A source link can still document the artwork.</p>'}
      ${typeof onUpload === 'function' ? '<label class="ob-field"><span>Upload an image reference <small>PNG, JPEG or WebP · up to 8 MB</small></span><input type="file" name="image" accept="image/png,image/jpeg,image/webp"></label>' : ''}
      ${field('imageCaption', 'Image caption / reference status', 1000, 'Identify the image and whether it is an artwork photograph or a reference diagram.')}${field('source', 'Source page · https URL', 1500, 'https://…')}<label class="ob-field"><span>Image rights / reuse notes</span><textarea name="rights" maxlength="2000" rows="2">${esc(object.rights)}</textarea></label></div>
      ${modelFields}<p class="ob-dialog-error" role="alert" hidden></p><div class="ob-dialog-footer"><small>Card order and clusters are for thinking. Placement stays in Space.</small><button type="submit" class="ob-button ob-primary">${isNew ? 'Add to board' : 'Save card'}</button></div></form>`);
  }

  function groupDialog() {
    openDialog(`<form data-board-form="group"><div class="ob-dialog-heading"><div><span class="ob-eyebrow">${selected.size} SELECTED MATERIALS</span><h2>Create a cluster</h2></div><button type="button" class="ob-close" data-board-action="close-dialog" aria-label="Close cluster editor">×</button></div><label class="ob-field"><span>Cluster name</span><input name="title" maxlength="180" value="New cluster" required></label><p class="ob-editor-image-note">Give this connection a working name. You can rename, collapse or ungroup it later.</p><p class="ob-dialog-error" role="alert" hidden></p><div class="ob-dialog-footer"><small>All selected cards stay in the draft.</small><button type="submit" class="ob-button ob-primary">Create cluster</button></div></form>`);
  }

  listen('click', event => {
    const button = event.target.closest?.('[data-board-action]');
    if (!button || !root.contains(button)) return;
    event.stopPropagation();
    const action = button.dataset.boardAction;
    if (action === 'close-dialog') { if (!uploading) closeDialog(); return; }
    if (busy() || button.disabled) return;
    const id = button.dataset.boardId;
    const groupId = button.dataset.boardGroup;
    const { objects, groups } = readObjectBoard(getScene());
    try {
      if (action === 'import-seed') commit(importObjectCandidates(getScene(), seedCandidates));
      else if (action === 'refresh-dossier') commit({objects:enrichResearchObjects(objects)});
      else if (action === 'add-artwork' || action === 'add-note') {
        if (objects.length >= MAX_OBJECTS) throw new RangeError('The board can hold up to 80 cards.');
        editDialog('', action === 'add-note' ? 'text' : 'painting');
      } else if (action === 'edit-card') editDialog(id);
      else if (action === 'toggle-card') { changeCard(id, { collapsed: !objects.find(object => object.id === id)?.collapsed }); focusAction(action, id); }
      else if (action === 'hide-card') { selected.delete(id); changeCard(id, { hidden: true }); }
      else if (action === 'restore-card') changeCard(id, { hidden: false });
      else if (action === 'clear-selection') { selected.clear(); updateSelection(); }
      else if (action === 'create-group') {
        if (selected.size < 2) return;
        if (groups.length >= MAX_GROUPS) throw new RangeError('The board can hold up to 24 clusters.');
        groupDialog();
      } else if (action === 'toggle-group') commit({ objectGroups: groups.map(group => group.id === groupId ? { ...group, collapsed: !group.collapsed } : group) });
      else if (action === 'ungroup') commit(ungroupObjectCluster(getScene(), groupId));
      else if (action === 'earlier' || action === 'later') {
        const object = objects.find(item => item.id === id);
        if (!object) return;
        const siblings = objects.filter(item => !item.hidden && groupOf(item) === groupOf(object));
        const index = siblings.findIndex(item => item.id === id);
        const beforeId = action === 'earlier' ? siblings[index - 1]?.id : siblings[index + 2]?.id || '';
        if (action === 'earlier' && index === 0 || action === 'later' && index === siblings.length - 1) return;
        commit({ objects: moveBoardObject(objects, id, groupOf(object), beforeId) });
        focusAction(action, id);
      }
    } catch (error) { report(error); }
  });

  listen('change', event => {
    const input = event.target;
    if (input.dataset.boardSelect !== undefined) {
      if (busy()) return;
      event.stopPropagation();
      if (input.checked) selected.add(input.dataset.boardSelect); else selected.delete(input.dataset.boardSelect);
      updateSelection();
      return;
    }
    if (busy()) return;
    if (input.dataset.boardMove !== undefined) {
      event.stopPropagation();
      const { objects, groups } = readObjectBoard(getScene());
      if (input.value && !groups.some(group => group.id === input.value)) return;
      commit({ objects: moveBoardObject(objects, input.dataset.boardMove, input.value) });
      Array.from(root.querySelectorAll('[data-board-move]')).find(element => element.dataset.boardMove === input.dataset.boardMove)?.focus();
    } else if (input.dataset.boardGroupTitle !== undefined) {
      event.stopPropagation();
      const title = input.value.trim();
      const { groups } = readObjectBoard(getScene());
      if (!title) { input.value = groups.find(group => group.id === input.dataset.boardGroupTitle)?.title || 'Untitled cluster'; report('Give the cluster a name, or ungroup its cards.'); return; }
      commit({ objectGroups: groups.map(group => group.id === input.dataset.boardGroupTitle ? { ...group, title: title.slice(0, 180) } : group) });
    }
  });

  function dialogError(form, error) {
    const message = error instanceof Error ? error.message : String(error);
    const element = form.querySelector('.ob-dialog-error');
    if (element) { element.textContent = message; element.hidden = false; }
    report(message);
  }

  listen('submit', async event => {
    const form = event.target;
    if (!form.dataset.boardForm) return;
    event.preventDefault();
    event.stopPropagation();
    if (busy() || !form.reportValidity()) return;
    const data = new FormData(form);
    const { objects, groups } = readObjectBoard(getScene());
    if (form.dataset.boardForm === 'group') {
      try {
        const title = String(data.get('title') || '').trim();
        const ids = Array.from(selected).filter(id => objects.some(object => object.id === id && !object.hidden));
        if (!title) throw new Error('Give this cluster a working name.');
        if (ids.length < 2) throw new Error('Select at least two cards to create a cluster.');
        if (groups.length >= MAX_GROUPS) throw new RangeError('The board can hold up to 24 clusters.');
        const id = newId();
        selected.clear();
        closeDialog();
        commit({ objects: regroupObjects(objects, ids, id), objectGroups: [...groups, { id, title, collapsed: false }] });
      } catch (error) { dialogError(form, error); }
      return;
    }
    const editId = form.dataset.boardEditId;
    const previous = objects.find(object => object.id === editId);
    const submit = form.querySelector('[type="submit"]');
    try {
      if (!editId && objects.length >= MAX_OBJECTS) throw new RangeError('The board can hold up to 80 cards.');
      const title = String(data.get('title') || '').trim();
      if (!title) throw new Error('Give the card a title.');
      const source = String(data.get('source') || '').trim();
      if (source && !safeBoardSource(source)) throw new Error('Use a valid https source URL without spaces or account credentials.');
      let imageUrl = data.get('removeImage') ? '' : previous?.imageUrl || '';
      const additions=[];
      const file = data.get('image');
      if (file?.name) {
        if (!file.size || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) throw new Error('Choose a PNG, JPEG or WebP image no larger than 8 MB.');
        if (typeof onUpload !== 'function') throw new Error('Image upload is not available for this board.');
        uploading = true;
        form.setAttribute('aria-busy', 'true');
        form.querySelectorAll('button,input,textarea,select').forEach(element => { element.disabled = true; });
        imageUrl = await onUpload(file);
        if (!safeBoardImage(imageUrl)) throw new Error('The image upload did not return a supported local reference.');
        additions.push({id:newId(),role:'front',url:imageUrl,source,caption:String(data.get('imageCaption')||'User-supplied front image').trim()});
      }
      const additional=data.get('additionalImage');
      if(additional?.name){
        if(!additional.size||!['image/png','image/jpeg','image/webp'].includes(additional.type)||additional.size>8*1024*1024)throw new Error('Additional view must be PNG/JPEG/WebP under 8 MB.');
        const viewSource=String(data.get('additionalSource')||'').trim();if(viewSource&&!safeBoardSource(viewSource))throw new Error('Use a valid https view source.');
        uploading=true;form.querySelectorAll('button,input,textarea,select').forEach(el=>{el.disabled=true;});
        const url=await onUpload(additional);if(!safeBoardImage(url))throw new Error('Unsupported image upload.');
        additions.push({id:newId(),role:String(data.get('additionalRole')||'detail'),url,source:viewSource,caption:String(data.get('additionalCaption')||'User-supplied view · provenance pending').trim()});
      }
      if (disposed) return;
      const current = readObjectBoard(getScene());
      if (editId && !current.objects.some(object => object.id === editId)) throw new Error('This card is no longer in the current draft. Reopen the board and try again.');
      if (!editId && current.objects.length >= MAX_OBJECTS) throw new RangeError('The board can hold up to 80 cards.');
      const patch = { title, kind: String(data.get('kind') || 'other'), source, imageUrl };
      for (const name of ['artist', 'year', 'medium', 'dimensions', 'interpretation', 'note', 'rights', 'imageCaption']) patch[name] = String(data.get(name) || '').trim();
      const latest=current.objects.find(o=>o.id===editId), assets=[...(latest?.assets||[]),...additions];
      if(assets.length>32)throw new Error('A dossier can hold at most 32 visual assets.');
      if(assets.length||previous?.assets)patch.assets=assets;
      const modelKind=String(data.get('modelKind')||'');
      if(modelKind){
        const modelSource=String(data.get('modelSource')||'').trim();if(modelSource&&!safeBoardSource(modelSource))throw new Error('Use a valid https model source.');
        const spec={kind:modelKind,source:modelSource,notes:String(data.get('modelNotes')||'').trim(),frontAssetId:additions.find(a=>a.role==='front')?.id||String(data.get('modelFront')||''),backAssetId:String(data.get('modelBack')||''),certainty:{}};
        for(const key of ['width','height','depth','displayWidth','displayHeight','displayDepth']){
          const raw=String(data.get('model-'+key)||'');if(!raw&&key.startsWith('display'))continue;
          const value=Number(raw);if(!Number.isFinite(value)||value<.005||value>30)throw new Error('Model sizes must be positive metres, at most 30 m.');spec[key]=value;
          if(!key.startsWith('display'))spec.certainty[key]=previous?.modelSpec?.[key]===value?previous.modelSpec.certainty[key]:'assumed';
        }
        patch.modelSpec=spec;
      }else if(previous?.modelSpec)patch.modelSpec=null;
      if(data.get('missingMaterials')!==null&&data.get('missingMaterials')!==undefined)patch.missingMaterials=String(data.get('missingMaterials')||'').trim();
      uploading = false;
      closeDialog();
      if (editId) changeCard(editId, patch);
      else commit({ objects: [...current.objects, { id: newId(), floorId: 'both', groupId: '', collapsed: false, hidden: false, ...patch }] });
    } catch (error) {
      if (!disposed) {
        form.removeAttribute('aria-busy');
        form.querySelectorAll('button,input,textarea,select').forEach(element => { element.disabled = false; });
        if (submit) submit.disabled = false;
        dialogError(form, error);
      }
    } finally { uploading = false; }
  });

  function clearDrop() {
    dropTarget?.classList.remove('ob-drop-before', 'ob-drop-after', 'ob-drop-group');
    dropTarget = undefined;
  }

  function dropIntent(event) {
    const card = event.target.closest?.('[data-board-card]');
    const cluster = event.target.closest?.('[data-board-drop-group]');
    if (!cluster || !root.contains(cluster)) return null;
    if (card?.dataset.boardCard === draggingId) return null;
    const groupId = cluster.dataset.boardDropGroup;
    if (card && card.dataset.boardCard !== draggingId) {
      const after = event.clientY > card.getBoundingClientRect().top + card.getBoundingClientRect().height / 2;
      const { objects } = readObjectBoard(getScene());
      const siblings = objects.filter(object => !object.hidden && groupOf(object) === groupId && object.id !== draggingId);
      const index = siblings.findIndex(object => object.id === card.dataset.boardCard);
      return { groupId, beforeId: after ? siblings[index + 1]?.id || '' : card.dataset.boardCard, target: card, className: after ? 'ob-drop-after' : 'ob-drop-before' };
    }
    return { groupId, beforeId: '', target: cluster, className: 'ob-drop-group' };
  }

  listen('dragstart', event => {
    const handle = event.target.closest?.('[data-board-drag]');
    if (!handle || !root.contains(handle) || busy()) { event.preventDefault(); return; }
    draggingId = handle.dataset.boardDrag;
    event.stopPropagation();
    if (event.dataTransfer) { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('application/x-curator-object', draggingId); event.dataTransfer.setData('text/plain', draggingId); }
    handle.closest('[data-board-card]')?.classList.add('is-dragging');
  });
  listen('dragover', event => {
    if (!draggingId || busy()) return;
    const intent = dropIntent(event);
    if (!intent) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    clearDrop();
    dropTarget = intent.target;
    dropTarget.classList.add(intent.className);
  });
  listen('drop', event => {
    if (!draggingId || busy()) return;
    const intent = dropIntent(event);
    if (!intent) return;
    event.preventDefault();
    event.stopPropagation();
    const id = draggingId;
    draggingId = '';
    clearDrop();
    const { objects, groups } = readObjectBoard(getScene());
    if (intent.groupId && !groups.some(group => group.id === intent.groupId)) return;
    commit({ objects: moveBoardObject(objects, id, intent.groupId, intent.beforeId) });
  });
  listen('dragend', () => {
    draggingId = '';
    clearDrop();
    root.querySelectorAll('.is-dragging').forEach(element => element.classList.remove('is-dragging'));
  });
  listen('error', event => {
    if (!event.target.matches?.('[data-board-image]')) return;
    const image = event.target;
    const fallback = root.ownerDocument.createElement('div');
    fallback.className = 'ob-no-image';
    fallback.textContent = 'No image available';
    image.replaceWith(fallback);
  }, true);
  listen('cancel', event => {
    if (uploading && event.target.matches?.('.ob-dialog')) event.preventDefault();
  }, true);
  refresh();
  return {
    refresh,
    dispose() {
      if (disposed) return;
      closeDialog();
      disposed = true;
      draggingId = '';
      clearDrop();
      for (const [event, listener, options] of listeners) root.removeEventListener(event, listener, options);
      root.classList.remove('object-board');
      root.innerHTML = '';
      selected.clear();
    }
  };
}
