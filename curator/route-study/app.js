import { mountThirdFloorModel } from './model-3d.js';

const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const state = { config: null, project: null, draft: null, floorId: 'f3', planView: 'layoutPlan', step: -1, gfView: 'front', visualMode: 'model', dirty: false, playing: false, timer: null, busy: false };
let toastTimer;
let modelView = null;

function toast(message, error = false) {
  const el = $('toast'); el.textContent = message; el.classList.toggle('error', error); el.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 6000);
}
async function api(path, body) {
  const response = await fetch('/curator/api' + path, { method: body === undefined ? 'GET' : 'POST', headers: body === undefined ? {} : { 'Content-Type': 'application/json', 'X-Local-Token': state.config.token }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Unable to complete this action.');
  return data;
}
function currentRoute() { return state.draft.routes.find(route => route.id === state.draft.activeRouteId); }
function work(id) { return state.draft.works.find(item => item.id === id); }
function floor(id) { return state.draft.floors.find(item => item.id === id); }
function activeStop() { return state.step < 0 ? null : currentRoute().stops[state.step]; }
function activeWork() { const stop = activeStop(); return stop ? work(stop.workId) : null; }
function setDirty() {
  state.dirty = JSON.stringify(state.draft) !== JSON.stringify(state.project.scene);
  const save = $('save'); if (save) save.disabled = !state.dirty;
  const status = $('save-status'); if (status) status.textContent = state.dirty ? `Unsaved draft · v${state.project.revision}` : `Saved locally · v${state.project.revision}`;
}
function stopPlay() { clearInterval(state.timer); state.timer = null; state.playing = false; }
function header(label = 'Visitor-route laboratory') {
  return `<header class="top"><a class="brand" href="/curator/#projects">4D CURATOR</a><span class="sep">/</span><span class="area">${esc(label)}</span><div class="spacer"></div><span id="save-status" class="meta">${state.project ? `Saved locally · v${state.project.revision}` : 'Local research prototype'}</span>${state.project ? '<button id="save" class="button primary" data-action="save" disabled>Save version</button>' : ''}<a class="button ghost small" href="/curator/#projects">All projects ↗</a></header>`;
}
function lobby(items) {
  $('app').innerHTML = `<div class="shell">${header()}<main class="intro"><div class="eyebrow">Exhibition as an experience sequence</div><h1>Change the order.<br>See the experience change.</h1><p>Rehearse how a visitor enters, encounters works, changes floors and carries one idea into the next. This HART HAUS case is an editable example, not a claim about the completed exhibition.</p><div class="intro-actions"><button class="button primary" data-action="create">Start HART HAUS example</button><a class="button ghost" href="/curator/#projects">Return to 4D Curator</a></div><div class="intro-grid"><article class="intro-card"><b>01 / References</b><h3>Place work on plans</h3><p>Upload separate exhibition layouts and venue drawings. Drag markers to explore approximate positions.</p></article><article class="intro-card"><b>02 / Sequence</b><h3>Reorder the visit</h3><p>Change the entry, work order and floor transitions. Compare a recalled guided route with a speculative walk-in.</p></article><article class="intro-card"><b>03 / Interpretation</b><h3>Test curatorial cues</h3><p>Write what a visitor might notice, question or remember. Treat these as hypotheses to discuss or test.</p></article></div><section class="saved-list"><div class="eyebrow">Saved route studies</div>${items.length ? items.map(item => `<div class="saved-item"><div><b>${esc(item.title)}</b><div class="meta">Version ${item.revision} · ${new Date(item.updatedAt).toLocaleString()}</div></div><button class="button small" data-open="${item.id}">Open study ↗</button></div>`).join('') : '<p class="muted">No route studies on this computer yet.</p>'}</section></main></div>`;
}

function point(x, y, top) { return { x: 160 + x * 290 - y * 80, y: top + x * 48 + y * 80 }; }
function axonometric() {
  const route = currentRoute(); const levels = { gf: 348, f3: 73 }; const geo = (floorId, x, y) => point(x, y, levels[floorId] ?? 348);
  const slab = (top, label, upper = false) => `<polygon class="slab ${upper ? 'top' : ''}" points="160,${top} 450,${top + 48} 370,${top + 128} 80,${top + 80}"/><polygon class="edge" points="80,${top + 80} 370,${top + 128} 370,${top + 139} 80,${top + 91}"/><text class="floor-label" x="390" y="${top + 83}">${label}</text>`;
  const positions = [{ floorId: route.entry.floorId, x: route.entry.x, y: route.entry.y }, ...route.stops.map(s => work(s.workId)).filter(Boolean)];
  const routeSegments = []; const core = { x: .12, y: .73 };
  for (let i = 1; i < positions.length; i++) {
    const from = positions[i - 1], to = positions[i]; const a = geo(from.floorId, from.x, from.y), b = geo(to.floorId, to.x, to.y);
    if (from.floorId === to.floorId) routeSegments.push(`<path class="route-line" d="M${a.x},${a.y} L${b.x},${b.y}"/>`);
    else { const c1 = geo(from.floorId, core.x, core.y), c2 = geo(to.floorId, core.x, core.y); routeSegments.push(`<path class="route-line" d="M${a.x},${a.y} L${c1.x},${c1.y}"/><path class="route-line" d="M${c1.x},${c1.y} L${c2.x},${c2.y}"/><path class="route-line" d="M${c2.x},${c2.y} L${b.x},${b.y}"/>`); }
  }
  const dots = state.draft.works.map(item => { const p = geo(item.floorId, item.x, item.y); const index = route.stops.findIndex(s => s.workId === item.id); return `<g><circle class="node ${index === state.step ? 'current' : ''}" cx="${p.x}" cy="${p.y}" r="${index === state.step ? 13 : 10}"/><text class="node-label" x="${p.x}" y="${p.y + 4}" text-anchor="middle">${item.number}</text></g>`; }).join('');
  const entry = geo(route.entry.floorId, route.entry.x, route.entry.y);
  return `<svg class="axo" viewBox="0 0 570 535" role="img" aria-label="Schematic axonometric of ground floor and third floor with route sequence and vertical transition"><defs><linearGradient id="wall" x2="0" y2="1"><stop stop-color="#253428"/><stop offset="1" stop-color="#121b14"/></linearGradient></defs><rect width="570" height="535" fill="#111812"/><text x="28" y="33" fill="#d4bd88" font-size="12" letter-spacing="2">AXONOMETRIC · SCHEMATIC</text><polygon points="80,153 370,201 370,348 80,300" fill="url(#wall)" stroke="#3c543e"/><polygon points="370,201 450,121 450,396 370,476" fill="#1b2a1d" stroke="#3c543e"/><path class="link" d="M${geo('f3',.12,.73).x},${geo('f3',.12,.73).y} L${geo('gf',.12,.73).x},${geo('gf',.12,.73).y}"/>${slab(348, 'G/F · glass gallery')}${slab(73, '3/F · main exhibition', true)}<text class="minor-label" x="390" y="287">Intervening floors</text><text class="minor-label" x="390" y="302">not modelled</text>${routeSegments.join('')}${dots}<rect class="entry" x="${entry.x - 5}" y="${entry.y - 5}" width="10" height="10" transform="rotate(45 ${entry.x} ${entry.y})"/><text class="entry-text" x="${entry.x - 36}" y="${entry.y + 25}">START</text><text class="minor-label" x="28" y="510">Sequence connections, not measured walking paths</text></svg>`;
}
function planPanel() {
  const chosen = floor(state.floorId), route = currentRoute(), image = chosen[state.planView]; const layout = state.planView === 'layoutPlan';
  const markers = layout ? state.draft.works.filter(item => item.floorId === chosen.id).map(item => `<button class="marker ${activeWork()?.id === item.id ? 'active' : ''}" data-marker="${item.id}" style="left:${item.x * 100}%;top:${item.y * 100}%" title="Drag ${esc(item.title)}">${item.number}</button>`).join('') : '';
  const entry = layout && route.entry.floorId === chosen.id ? `<button class="entry-marker" data-entry-marker style="left:${route.entry.x * 100}%;top:${route.entry.y * 100}%" title="Drag visitor start">◆</button>` : '';
  return `<section class="panel"><div class="panel-head"><h2>01 / Site &amp; placements</h2><span class="meta">Drag to test</span></div><div class="floor-tabs">${state.draft.floors.map(item => `<button class="floor-tab ${item.id === chosen.id ? 'active' : ''}" data-floor="${item.id}">${esc(item.label)}</button>`).join('')}</div><div class="panel-body"><div class="view-tabs"><button class="button small ${layout ? 'selected' : ''}" data-view="layoutPlan">Work layout</button><button class="button small ${!layout ? 'selected' : ''}" data-view="shellPlan">Venue plan</button></div><div class="upload-row"><span class="meta">${layout ? 'Exhibition layout reference' : 'Architectural / shell reference'}</span><label class="button small">Upload / replace<input type="file" id="plan-upload" accept="image/png,image/jpeg,image/webp" aria-label="Upload ${layout ? 'work layout' : 'venue plan'} for ${esc(chosen.label)}"></label></div></div><div class="plan-wrap"><div id="plan-stage" class="plan-stage ${image ? '' : 'empty'}">${image ? `<img src="${esc(image)}" alt="${esc(chosen.label)} ${layout ? 'work layout' : 'venue plan'} reference">` : '<span>No plan uploaded yet</span>'}${markers}${entry}</div><div class="plan-caption">${layout ? 'Markers are approximate and draggable. Image coordinates are not measured site coordinates.' : 'This venue drawing is a separate reference. It is not registered to the exhibition-layout image, so work markers are intentionally hidden.'}</div>${chosen.id === 'gf' ? '<div class="site-route-note"><b>Observed threshold:</b> translucent glass with exhibition title → door to its right (user report) → screen front inside → turn back toward the glass. The work is not clearly readable from outside.</div>' : ''}</div><div class="plan-legend"><span><i class="swatch"></i>Work</span><span><i class="swatch entry"></i>Selected route start</span></div><div class="work-list">${state.draft.works.filter(item => item.floorId === chosen.id).map(item => `<div class="work-row ${activeWork()?.id === item.id ? 'active' : ''}"><b>${item.number}</b><span>${esc(item.title)}</span><button data-select-work="${item.id}">Locate ↗</button></div>`).join('')}</div></section>`;
}
function routePanel() {
  const route = currentRoute(); let transitions = 0; let last = route.entry.floorId;
  for (const stop of route.stops) { const item = work(stop.workId); if (item.floorId !== last) transitions++; last = item.floorId; }
  const first = work(route.stops[0].workId);
  return `<section class="panel"><div class="panel-head"><h2>02 / Journey &amp; order</h2><span class="meta">Editable sequence</span></div>${axonometric()}<div class="axo-note">Conceptual building mass + route connectors only. Floor heights, internal walking paths, doors, sightlines and lift position are unverified assumptions.</div><div class="panel-body"><div class="route-tabs">${state.draft.routes.map(item => `<button class="route-tab ${item.id === route.id ? 'active' : ''}" data-route="${item.id}">${esc(item.label)}</button>`).join('')}</div><div class="sequence-head" style="margin-top:17px"><span class="meta">${esc(route.status)} · move works with arrows or drag rows</span><button class="button small" data-action="duplicate">Duplicate variant</button></div><div class="metrics"><div class="metric"><strong>${esc(first?.number ?? '?')}</strong><span>First encountered work</span></div><div class="metric"><strong>${transitions}</strong><span>Floor changes after entry</span></div><div class="metric"><strong>${route.stops.length}</strong><span>Works in this sequence</span></div></div><div class="sequence"><div class="seq-item ${state.step === -1 ? 'active' : ''}" data-step="-1"><span class="num">START</span><span class="desc"><b>${esc(route.entry.label)}</b><small>${esc(floor(route.entry.floorId).label)}</small></span><button data-step="-1" aria-label="Inspect starting point">↗</button></div>${route.stops.map((stop, index) => { const item = work(stop.workId); return `<div class="seq-item ${state.step === index ? 'active' : ''}" data-step="${index}" draggable="true" data-drag-index="${index}"><span class="num">${index + 1}</span><span class="desc"><b>${item.number}. ${esc(item.title)}</b><small>${esc(floor(item.floorId).label)}</small></span><button data-move="${index}:-1" aria-label="Move ${esc(item.title)} earlier" ${index === 0 ? 'disabled' : ''}>↑</button><button data-move="${index}:1" aria-label="Move ${esc(item.title)} later" ${index === route.stops.length - 1 ? 'disabled' : ''}>↓</button></div>`; }).join('')}</div></div></section>`;
}
function stagePanel() {
  const route = currentRoute(); const item = activeWork(); const stop = activeStop(); const previous = state.step > 0 ? work(route.stops[state.step - 1].workId) : null;
  const from = state.step === 0 ? route.entry.label : previous?.title;
  const visual = item ? `<div class="visual-pair">${floor(item.floorId).spacePhoto ? `<img src="${esc(floor(item.floorId).spacePhoto)}" alt="Uploaded space reference">` : '<div>SPACE PHOTO<br><small>Not uploaded</small></div>'}${item.image ? `<img src="${esc(item.image)}" alt="Uploaded artwork reference">` : '<div>ARTWORK IMAGE<br><small>Not uploaded</small></div>'}</div><p class="setting-note">Source images for a later installation render; this pair is not a photorealistic composite or proof of sightlines.</p>` : '';
  return `<section class="panel"><div class="panel-head"><h2>03 / Visitor rehearsal</h2><span class="meta">Hypotheses, not measured responses</span></div><div class="stage-card"><div class="stage-nav"><button class="button small" data-action="prev" ${state.step < 0 ? 'disabled' : ''}>← Previous</button><span class="eyebrow">${state.step < 0 ? 'Threshold' : `Encounter ${state.step + 1} / ${route.stops.length}`}</span><button class="button small" data-action="next" ${state.step >= route.stops.length - 1 ? 'disabled' : ''}>Next →</button></div>${item ? `<h2>${item.number}. ${esc(item.title)}</h2><p>${esc(floor(item.floorId).label)} · approximate placement</p>${visual}<div class="relation"><b>Arriving from:</b> ${esc(from)}${previous && previous.floorId !== item.floorId || state.step === 0 && route.entry.floorId !== item.floorId ? '<br><b>Transition:</b> Change floors via assumed vertical connection.' : ''}</div><label>Possible visitor thought / question<textarea data-field="stop-question" maxlength="700">${esc(stop.question)}</textarea></label><label>Relationship to previous encounter<textarea data-field="stop-relation" maxlength="700" placeholder="What idea, contrast or memory connects these works?">${esc(stop.relation)}</textarea></label><label>Curatorial cue to test<textarea data-field="stop-cue" maxlength="700" placeholder="A text, sound, sightline, pause, or spatial hint…">${esc(stop.cue)}</textarea></label><h3>Placement note</h3><p>${esc(item.note)}</p>` : `<h2>${esc(route.entry.label)}</h2><p>${esc(floor(route.entry.floorId).label)} · starting point can be dragged on the work-layout plan.</p><div class="relation">Before any artwork, the visitor may already see a façade, sign, threshold or glimpse through glass. What should remain open to interpretation?</div><label>Possible first perception / question<textarea data-field="entry-question" maxlength="700">${esc(route.entry.question)}</textarea></label><label>Information or spatial cue to test<textarea data-field="entry-cue" maxlength="700">${esc(route.entry.cue)}</textarea></label>`}<div class="mini-actions" style="margin-top:16px"><button class="button small" data-action="play">${state.playing ? 'Pause sequence' : 'Play sequence'}</button><span class="meta">This advances stops only; it does not simulate elapsed walking time.</span></div></div></section>`;
}
function planLinkedView(route) {
  const canvasWidth = 1239, canvasHeight = 612;
  const map = item => ({ x: item.x * canvasWidth, y: item.y * canvasHeight });
  const points = [{ id: 'entry', floorId: route.entry.floorId, x: route.entry.x, y: route.entry.y }, ...route.stops.map(stop => work(stop.workId))];
  const links = [];
  for (let index = 1; index < points.length; index++) {
    const from = points[index - 1], to = points[index];
    if (from.floorId === 'f3' && to.floorId === 'f3') {
      const a = map(from), b = map(to);
      links.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#b68b25" stroke-width="5" stroke-dasharray="9 8" opacity=".85"/>`);
    }
  }
  const markers = state.draft.works.filter(item => item.floorId === 'f3').map(item => {
    const p = map(item), selected = activeWork()?.id === item.id;
    return `<g><circle cx="${p.x}" cy="${p.y}" r="${selected ? 23 : 18}" fill="${selected ? '#ecb846' : '#183321'}" stroke="#fff5ce" stroke-width="${selected ? 5 : 3}"/><text x="${p.x}" y="${p.y + 7}" text-anchor="middle" fill="#fffaf0" font-size="21" font-weight="800">${item.number}</text></g>`;
  }).join('');
  const entry = route.entry.floorId === 'f3' ? (() => { const p = map(route.entry); return `<path d="M${p.x},${p.y - 15} L${p.x + 15},${p.y} L${p.x},${p.y + 15} L${p.x - 15},${p.y} Z" fill="#2e8b83" stroke="#e9fffa" stroke-width="4"/>`; })() : '';
  return `<div class="render-plan-geometry"><img src="${esc(floor('f3').layoutPlan)}" alt="3/F exhibition-layout reference with work numbers 2 to 7"><svg viewBox="0 0 ${canvasWidth} ${canvasHeight}" role="img" aria-label="Approximate work locations and straight sequence links on the third-floor layout">${links.join('')}${markers}${entry}</svg></div>`;
}
function renderCompareView() {
  return `<div class="render-compare"><figure><div class="compare-label">01 · 3D BLOCKOUT · VISITOR EYE</div><img src="/curator/route-study/assets/3f-visitor-eye-blockout.jpg" alt="Visitor-eye view of the approximate 3/F blockout with numbered work placeholders"><figcaption>Built from the supplied plan with estimated dimensions.</figcaption></figure><figure><div class="compare-label ai">02 · AI CONCEPT RENDER · NOT A PHOTOGRAPH</div><img src="/curator/route-study/assets/3f-visitor-eye-ai.jpg" alt="AI-generated concept render of the same visitor-eye view, not a photograph of the exhibition"><figcaption>AI-generated from the blockout view and our reference photos.</figcaption></figure></div>`;
}
function renderPanel() {
  const route = currentRoute(), item = activeWork(), stop = activeStop();
  const floorId = item?.floorId || route.entry.floorId;
  const observedThreshold = floorId === 'gf' && state.step < 0;
  const observedWork = floorId === 'gf' && item?.id === 'w1';
  const model3d = floorId === 'f3' && state.visualMode === 'model';
  const planLinked = floorId === 'f3' && state.visualMode === 'plan';
  const renderCompare = floorId === 'f3' && state.visualMode === 'render';
  const image = observedThreshold ? '/curator/route-study/assets/gf-exterior-observed.jpg'
    : observedWork ? state.gfView === 'lookback' ? '/curator/route-study/assets/gf-lookback-observed.jpg' : '/curator/route-study/assets/gf-interior-observed.jpg'
      : floorId === 'gf' ? '/curator/route-study/assets/gf-concept-render.jpg' : '/curator/route-study/assets/3f-concept-render.jpg';
  const provenance = renderCompare ? 'AI-GENERATED VISUALIZATION · NOT A PHOTOGRAPH' : model3d ? 'PLAN-BASED 3D BLOCKOUT · DIMENSIONS ESTIMATED' : planLinked ? 'SUPPLIED 3/F LAYOUT · APPROXIMATE MARKERS' : observedThreshold || observedWork ? 'USER-SUPPLIED SITE PHOTO · OBSERVED VIEW' : 'AI MOOD IMAGE · NOT PLAN-GROUNDED';
  const evidence = observedThreshold ? 'The photo shows a translucent glass wall carrying the exhibition title. The door to its right is reported by the user; it is outside this frame.'
    : observedWork ? state.gfView === 'lookback' ? 'This photograph looks from behind the artwork toward the glass; the exhibition lettering is reversed from inside.' : 'This photograph shows the screen front after entering the gallery. The precise arrival angle is not measured.'
      : renderCompare ? 'Left: the visitor-eye view of the 3D blockout. Right: an AI concept render made from that same view and our reference photos, to discuss how the arrangement might look with materials, light and artworks. It is not a photograph of the exhibition. Local dimensions, artwork scale and lighting may drift; positions 3 and 5 are neutral placeholders. Image generation is currently a separate step, not an automatic function of the tool.'
      : model3d ? 'This editable 3D blockout traces the supplied work-layout plan. The 3 × 3 m enclosure anchors approximate scale; ceiling height is estimated from a group photograph. The venue plan is not registered, and doors, sightlines and work appearances are unverified.'
        : planLinked ? 'This is the supplied 3/F work-layout drawing with editable approximate markers and straight sequence links. The links are not measured walking paths; the separate architectural plan is not registered to it.'
        : 'This AI image was generated from a written atmosphere brief, not from the floor plan. Its walls, artwork positions and sightlines must not be used as spatial evidence.';
  const title = item ? `${item.number}. ${item.title}` : route.entry.label;
  const question = item ? stop.question : route.entry.question;
  const cue = item ? stop.cue : route.entry.cue;
  const previous = state.step < 0 ? 'Before first work' : state.step === 0 ? route.entry.label : work(route.stops[state.step - 1].workId)?.title;
  const next = state.step < route.stops.length - 1 ? work(route.stops[state.step + 1].workId)?.title : 'Exit / reflection';
  const context = `<div class="render-story"><div class="render-kicker">${state.step < 0 ? floorId === 'gf' ? 'OUTSIDE · BEFORE ENTRY' : '3/F · BEFORE FIRST WORK' : observedWork && state.gfView === 'lookback' ? 'INSIDE · LOOKING BACK' : `ENCOUNTER ${state.step + 1} OF ${route.stops.length}`}</div><strong>${esc(question || 'What might the visitor notice here?')}</strong><small>${esc(cue || 'Add a curatorial cue to test at this encounter.')}</small></div>`;
  return `<section class="render-panel" aria-label="Visitor viewpoint for selected encounter"><div class="render-heading"><div><span class="eyebrow">Visitor viewpoint · visual rehearsal</span><h2>${esc(title)}</h2><p>${esc(floor(floorId).label)} · ${esc(route.status)}</p></div><div class="mini-actions"><button class="button small" data-action="prev" ${state.step < 0 ? 'disabled' : ''}>← Previous</button><button class="button small" data-action="next" ${state.step >= route.stops.length - 1 ? 'disabled' : ''}>Next →</button></div></div>${observedWork ? `<div class="viewpoint-tabs"><button class="button small ${state.gfView === 'front' ? 'selected' : ''}" data-viewpoint="front">After entering · screen front</button><button class="button small ${state.gfView === 'lookback' ? 'selected' : ''}" data-viewpoint="lookback">Turn back · glass wall</button></div>` : ''}${floorId === 'f3' ? `<div class="viewpoint-tabs"><button class="button small ${model3d ? 'selected' : ''}" data-visual-mode="model">3D study model</button><button class="button small ${renderCompare ? 'selected' : ''}" data-visual-mode="render">Blockout → AI render</button><button class="button small ${planLinked ? 'selected' : ''}" data-visual-mode="plan">Plan-linked arrangement</button><button class="button small ${!model3d && !planLinked && !renderCompare ? 'selected' : ''}" data-visual-mode="mood">Unregistered mood image</button></div>` : ''}<div class="render-frame ${model3d ? 'model-frame' : ''} ${planLinked || renderCompare ? 'plan-linked' : ''} ${state.gfView === 'lookback' && observedWork ? 'photo-portrait' : ''}">${model3d ? '<div id="third-floor-model" class="third-floor-model"></div>' : renderCompare ? renderCompareView() : planLinked ? planLinkedView(route) : `<img src="${image}" alt="${esc(evidence)}">`}${model3d || renderCompare ? '' : `<div class="render-tag">${provenance}</div>`}${model3d || planLinked || renderCompare ? '' : context}</div>${model3d || planLinked || renderCompare ? `<div class="render-plan-context">${context}</div>` : ''}<div class="render-evidence"><b>${esc(provenance)}.</b> ${esc(evidence)}</div><div class="render-foot"><div class="render-links"><span><b>FROM</b> ${esc(previous)}</span><span aria-hidden="true">→</span><span><b>NEXT</b> ${esc(next)}</span></div><p>Route changes update selected work and curatorial prompts. 3D geometry is a provisional blockout; visitor response is a hypothesis, not a simulation result.</p></div><div class="render-strip"><button class="render-chip ${state.step === -1 ? 'active' : ''}" data-step="-1">START</button>${route.stops.map((s, index) => `<button class="render-chip ${state.step === index ? 'active' : ''}" data-step="${index}" title="${esc(work(s.workId)?.title)}">${work(s.workId)?.number}</button>`).join('')}</div></section>`;
}
function settingsPanel() {
  const route = currentRoute(); const chosen = floor(state.floorId); const selected = activeWork();
  return `<section class="settings"><div class="panel"><div class="panel-head"><h2>Study &amp; evidence</h2></div><div class="panel-body"><label class="field">Study title<input data-field="study-title" maxlength="120" value="${esc(state.draft.brief.title)}"></label><label class="field">What this study is testing<textarea data-field="study-intention" maxlength="2000" rows="3">${esc(state.draft.brief.intention)}</textarea></label><p class="setting-note">Published: exhibition at HART HAUS G/F and 3/F. Supplied: work-layout and venue-plan images. Recalled: guided order. Hypothetical: independent visitor route, exact circulation, perception and cues.</p><div class="mini-actions"><a class="button small" href="https://luma.com/pc9gqdtx" target="_blank" rel="noopener">Exhibition source ↗</a><a class="button small" href="https://ais.hkust.edu.hk/whats-happening/news/hkust-opens-its-first-ever-ma-arts-machine-creativity-graduation-show" target="_blank" rel="noopener">HKUST source ↗</a></div></div></div><div class="panel"><div class="panel-head"><h2>Route &amp; entry</h2></div><div class="panel-body"><label class="field">Variant name<input data-field="route-label" maxlength="150" value="${esc(route.label)}"></label><label class="field">Entry label<input data-field="entry-label" maxlength="150" value="${esc(route.entry.label)}"></label><label class="field">Start floor<select data-field="entry-floor">${state.draft.floors.map(item => `<option value="${item.id}" ${route.entry.floorId === item.id ? 'selected' : ''}>${esc(item.label)}</option>`).join('')}</select></label><label class="field">Assumptions / route rationale<textarea data-field="route-note" maxlength="1500" rows="3">${esc(route.note)}</textarea></label><p class="setting-note">Move the turquoise start marker on the work-layout plan. Changing entry floor or order updates the axonometric immediately.</p></div></div><div class="panel"><div class="panel-head"><h2>Reality &amp; adjustments</h2></div><div class="panel-body"><label class="field">${esc(chosen.label)} · site notes<textarea data-field="floor-notes" maxlength="1500" rows="3">${esc(chosen.notes)}</textarea></label><label class="field">Space photo for later rendering<input type="file" data-upload="space" accept="image/png,image/jpeg,image/webp"></label>${chosen.spacePhoto ? `<div class="uploaded">Space reference linked ✓</div>` : ''}${selected ? `<label class="field">${esc(selected.title)} · location note<textarea data-field="work-note" maxlength="1000" rows="3">${esc(selected.note)}</textarea></label><label class="field">Artwork image for later rendering<input type="file" data-upload="work" accept="image/png,image/jpeg,image/webp"></label>${selected.image ? '<div class="uploaded">Artwork reference linked ✓</div>' : ''}<label class="field">Move selected work to<select data-field="work-floor">${state.draft.floors.map(item => `<option value="${item.id}" ${selected.floorId === item.id ? 'selected' : ''}>${esc(item.label)}</option>`).join('')}</select></label>` : '<p class="setting-note">Select a work in the sequence to edit its location and image.</p>'}<p class="setting-note">A constraint may be unavoidable (floor separation, glass frontage, fixed walls); the cue and sequence are editable creative responses. Feasibility still needs site verification.</p></div></div></section>`;
}
function editor() {
  modelView?.dispose(); modelView = null;
  const route = currentRoute();
  $('app').innerHTML = `<div class="shell">${header('HART HAUS / Multi-floor route study')}<main class="study"><div class="study-head"><div><div class="eyebrow">Editable example · AMC graduation exhibition</div><h1>${esc(state.draft.brief.title)}</h1><p>Manipulate route order, entry, work placement and interpretive cues to discuss how spatial constraints may become curatorial decisions.</p></div><div class="meta">${esc(route.status)}<br>Saved on this computer</div></div><div class="notice"><b>Evidence boundary:</b> this is a speculative rehearsal, not a reconstruction of the actual guided tour or a prediction of visitor emotion. The two supplied 3/F drawings are not aligned; the axonometric is schematic.</div>${renderPanel()}<div class="grid">${planPanel()}${routePanel()}${stagePanel()}</div>${settingsPanel()}<footer class="footer">4D Curator · route study · 3/F geometry is a plan-based provisional blockout; artwork appearance, exact openings, sightlines and installation feasibility still require site verification.</footer></main></div>`;
  setDirty(); bindDrag(); bindListDrag();
  if ($('third-floor-model')) {
    try { modelView = mountThirdFloorModel($('third-floor-model'), state.draft, activeWork()?.id); }
    catch (error) { $('third-floor-model').innerHTML = `<div class="model-error" role="alert">3D preview unavailable: ${esc(error.message)}. The plan-linked view remains available.</div>`; }
  }
}
async function openStudy(id) {
  stopPlay(); state.project = await api('/route-studies/' + id); state.draft = structuredClone(state.project.scene);
  state.floorId = state.draft.routes.find(r => r.id === state.draft.activeRouteId)?.entry.floorId || state.draft.floors[0].id;
  state.planView = 'layoutPlan'; state.step = -1; state.gfView = 'front'; state.visualMode = 'model'; history.replaceState(null, '', '#study/' + id); editor();
}
async function showLobby() { stopPlay(); modelView?.dispose(); modelView = null; state.project = null; state.draft = null; history.replaceState(null, '', '#projects'); lobby(await api('/route-studies')); }
function changeStep(index) { const length = currentRoute().stops.length; state.step = Math.max(-1, Math.min(length - 1, index)); state.gfView = 'front'; const item = activeWork(); state.floorId = item?.floorId || currentRoute().entry.floorId; state.planView = 'layoutPlan'; editor(); }
function updateField(field, value) {
  const route = currentRoute(), stop = activeStop(), chosen = floor(state.floorId), item = activeWork();
  if (field === 'study-title') state.draft.brief.title = value;
  else if (field === 'study-intention') state.draft.brief.intention = value;
  else if (field === 'route-label') route.label = value;
  else if (field === 'route-note') route.note = value;
  else if (field === 'entry-label') route.entry.label = value;
  else if (field === 'entry-question') route.entry.question = value;
  else if (field === 'entry-cue') route.entry.cue = value;
  else if (field === 'stop-question' && stop) stop.question = value;
  else if (field === 'stop-relation' && stop) stop.relation = value;
  else if (field === 'stop-cue' && stop) stop.cue = value;
  else if (field === 'floor-notes') chosen.notes = value;
  else if (field === 'work-note' && item) item.note = value;
  else if (field === 'entry-floor') { route.entry.floorId = value; state.floorId = value; state.planView = 'layoutPlan'; editor(); }
  else if (field === 'work-floor' && item) { item.floorId = value; item.x = .5; item.y = .5; state.floorId = value; state.planView = 'layoutPlan'; editor(); }
  setDirty();
}
function swapStops(index, delta) {
  const stops = currentRoute().stops, other = index + delta;
  if (other < 0 || other >= stops.length) return;
  [stops[index], stops[other]] = [stops[other], stops[index]];
  if (state.step === index) state.step = other; else if (state.step === other) state.step = index;
  editor();
}
function bindDrag() {
  const stage = $('plan-stage'); if (!stage || state.planView !== 'layoutPlan') return;
  for (const marker of stage.querySelectorAll('[data-marker], [data-entry-marker]')) {
    marker.addEventListener('pointerdown', event => {
      event.preventDefault(); marker.setPointerCapture(event.pointerId);
      const workId = marker.dataset.marker; const target = workId ? work(workId) : currentRoute().entry;
      let dragged = false;
      const move = ev => {
        const rect = stage.getBoundingClientRect(); target.x = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width)); target.y = Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height));
        marker.style.left = `${target.x * 100}%`; marker.style.top = `${target.y * 100}%`; dragged = true;
      };
      const up = () => {
        marker.removeEventListener('pointermove', move); marker.removeEventListener('pointerup', up); marker.removeEventListener('pointercancel', up);
        if (workId && !dragged) { const index = currentRoute().stops.findIndex(s => s.workId === workId); if (index >= 0) state.step = index; }
        else if (!workId) state.step = -1;
        editor();
      };
      marker.addEventListener('pointermove', move); marker.addEventListener('pointerup', up); marker.addEventListener('pointercancel', up);
    });
  }
}
function bindListDrag() {
  for (const row of document.querySelectorAll('[data-drag-index]')) {
    row.addEventListener('dragstart', event => { event.dataTransfer.setData('text/plain', row.dataset.dragIndex); event.dataTransfer.effectAllowed = 'move'; });
    row.addEventListener('dragover', event => { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; });
    row.addEventListener('drop', event => {
      event.preventDefault(); const from = Number(event.dataTransfer.getData('text/plain')), to = Number(row.dataset.dragIndex), stops = currentRoute().stops;
      if (!Number.isInteger(from) || from < 0 || from >= stops.length || to < 0 || to >= stops.length || from === to) return;
      const [moved] = stops.splice(from, 1); stops.splice(to, 0, moved); state.step = to; editor();
    });
  }
}
async function uploadImage(file) {
  if (!file || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error('Use a PNG, JPEG or WebP image.');
  if (file.size > 8 * 1024 * 1024) throw new Error('Please use an image smaller than 8 MB.');
  const response = await fetch('/curator/api/assets', { method: 'POST', headers: { 'X-Local-Token': state.config.token }, body: file });
  const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Upload failed.');
  return '/curator/uploads/' + data.asset;
}
async function uploadPlan(file) {
  floor(state.floorId)[state.planView] = await uploadImage(file); editor(); toast('Floor-plan reference uploaded. Save a version to keep the assignment.');
}
async function action(name) {
  if (name === 'create') { const study = await api('/route-studies', { template: 'hart-haus' }); await openStudy(study.id); return; }
  if (name === 'save') {
    if (!state.dirty) return;
    const button = $('save'); button.disabled = true;
    try { state.project = await api(`/route-studies/${state.project.id}/save`, { revision: state.project.revision, scene: state.draft, label: `Route and placement study · ${currentRoute().label}` }); state.draft = structuredClone(state.project.scene); editor(); toast('Saved as a new local version.'); }
    catch (error) { button.disabled = false; throw error; }
    return;
  }
  if (name === 'duplicate') {
    if (state.draft.routes.length >= 12) throw new Error('Maximum 12 route variants.');
    const original = currentRoute(), copy = structuredClone(original); copy.id = 'route_' + crypto.randomUUID().slice(0, 8); copy.label = original.label + ' · alternative'; copy.status = 'hypothesis'; copy.note = 'Editable alternative duplicated from ' + original.label + '. Verify all route and interpretation assumptions.';
    state.draft.routes.push(copy); state.draft.activeRouteId = copy.id; state.step = -1; editor(); return;
  }
  if (name === 'prev') { changeStep(state.step - 1); return; }
  if (name === 'next') { changeStep(state.step + 1); return; }
  if (name === 'play') {
    if (state.playing) { stopPlay(); editor(); return; }
    state.playing = true; if (state.step >= currentRoute().stops.length - 1) state.step = -1;
    editor(); state.timer = setInterval(() => { if (state.step >= currentRoute().stops.length - 1) { stopPlay(); editor(); } else changeStep(state.step + 1); }, 1800);
  }
}
document.addEventListener('click', async event => {
  const button = event.target.closest('[data-action], [data-open], [data-floor], [data-view], [data-viewpoint], [data-visual-mode], [data-route], [data-step], [data-move], [data-select-work]'); if (!button) return;
  if (button.matches('[data-marker], [data-entry-marker]')) return;
  try {
    if (button.dataset.action) await action(button.dataset.action);
    else if (button.dataset.open) await openStudy(button.dataset.open);
    else if (button.dataset.floor) { state.floorId = button.dataset.floor; editor(); }
    else if (button.dataset.view) { state.planView = button.dataset.view; editor(); }
    else if (button.dataset.viewpoint) { state.gfView = button.dataset.viewpoint; editor(); }
    else if (button.dataset.visualMode) { state.visualMode = button.dataset.visualMode; editor(); }
    else if (button.dataset.route) { stopPlay(); state.draft.activeRouteId = button.dataset.route; state.step = -1; state.floorId = currentRoute().entry.floorId; state.planView = 'layoutPlan'; state.visualMode = 'model'; editor(); }
    else if (button.dataset.move) { const [index, delta] = button.dataset.move.split(':').map(Number); swapStops(index, delta); }
    else if (button.dataset.selectWork) { const index = currentRoute().stops.findIndex(s => s.workId === button.dataset.selectWork); if (index >= 0) changeStep(index); }
    else if (button.dataset.step !== undefined) changeStep(Number(button.dataset.step));
  } catch (error) { toast(error.message, true); }
});
document.addEventListener('input', event => { const field = event.target.dataset.field; if (field && event.target.tagName !== 'SELECT') updateField(field, event.target.value); });
document.addEventListener('change', async event => { try { if (event.target.id === 'plan-upload') await uploadPlan(event.target.files[0]); else if (event.target.dataset.upload === 'space') { floor(state.floorId).spacePhoto = await uploadImage(event.target.files[0]); editor(); toast('Space photo linked. It is an input reference, not a generated render.'); } else if (event.target.dataset.upload === 'work') { const item = activeWork(); if (item) { item.image = await uploadImage(event.target.files[0]); editor(); toast('Artwork image linked. It is an input reference, not a generated render.'); } } else if (event.target.dataset.field && event.target.tagName === 'SELECT') updateField(event.target.dataset.field, event.target.value); } catch (error) { toast(error.message, true); } });
window.addEventListener('beforeunload', event => { if (state.dirty) { event.preventDefault(); event.returnValue = ''; } });
window.addEventListener('hashchange', async () => { try { const id = location.hash.match(/^#study\/([a-f0-9-]{36})$/)?.[1]; if (id && id !== state.project?.id) await openStudy(id); else if (!id && !state.dirty) await showLobby(); } catch (error) { toast(error.message, true); } });

try { state.config = await api('/config'); const id = location.hash.match(/^#study\/([a-f0-9-]{36})$/)?.[1]; if (id) await openStudy(id); else await showLobby(); }
catch (error) { $('app').innerHTML = `<div class="loading">Unable to open route study: ${esc(error.message)}</div>`; }
