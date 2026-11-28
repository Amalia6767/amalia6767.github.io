import {checkExhibitionRoute} from './temporary-exhibition.js';
import { DEFAULT_PARAMETERS, PARAMETER_DEFINITIONS, validateGeometryParameters } from './model-geometry.js';
import { mountDuplexModel } from './model-3d.js';
import { mountainDesign, WALKIN_DESIGN_VERSION } from './walkin-design.js';
import { CREATIVE_MODULES, DEFAULT_WORKFLOW, readWorkflow, changeWorkingOrder } from './project-map.js';
import { mountObjectBoard } from './object-board.js';
import { SHANSHUI_CANDIDATES } from './shanshui-candidates.js';
import { mountProjectCanvas } from './project-canvas.js';
import { buildSpatialDraft, updateDraftPlacement, isSpatialDraftStale, SPATIAL_DRAFT_NOTICE } from './spatial-draft.js';
import { mountDesignWorkflow,showEnglishReview } from './design-workflow.js';
import { renderRegistryCards,renderEnglishRegistryCards } from './exhibition-registry.js';
import { renderPlacementPlan,downloadPlacementPlan } from './placement-plan.js';

const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone = value => structuredClone(value);
const modules = [
  { id: 'space', label: 'Space', question: 'Where can it happen?' },
  { id: 'theme', label: 'Theme', question: 'What do I want to express?' },
  { id: 'objects', label: 'Objects', question: 'What do I have or need?' },
  { id: 'flow', label: 'Audience flow', question: 'How will it be encountered?' }
];
const state = { config: null, project: null, draft: null, module: 'map', floor: 'both', view: 'axon', assumptions: true, calibration: false, dirty: false, busy: false, loading: false, mapOpen: true, showLayoutDraft: true, placementId: '' };
let model, objectBoard, projectCanvas, designWorkflow, toastTimer;
let placementPlanSnapshot='';
function toast(text, error = false) {
  clearTimeout(toastTimer); $('toast').textContent = text; $('toast').hidden = false;
  $('toast').classList.toggle('error', error); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 6500);
}
async function api(path, data, retrySession = true) {
  const response = await fetch('/curator/api' + path, { method: data === undefined ? 'GET' : 'POST',
    headers: data === undefined ? {} : { 'Content-Type': 'application/json', 'X-Local-Token': state.config.token },
    body: data === undefined ? undefined : JSON.stringify(data) });
  let result; try { result = await response.json(); } catch { throw Error('The local server did not respond. Please check that it is running.'); }
  // The local server rotates this token on restart; keep the current draft intact.
  if(response.status===403 && data!==undefined && retrySession){
    const refreshed=await fetch('/curator/api/config');
    if(refreshed.ok){state.config=await refreshed.json();return api(path,data,false);}
  }
  if (!response.ok) throw Error(result.error || 'This action could not be completed.');
  return result;
}
function updateSaveStatus() {
  designWorkflow?.sync();
  refreshNumberedPlan();
  state.dirty = !!state.project && JSON.stringify(state.draft) !== JSON.stringify(state.project.scene);
  if ($('save-status')) {
    $('save-status').textContent = `${state.dirty ? 'Unsaved draft' : 'Saved locally'} · v${state.project.revision}`;
    $('save-status').classList.toggle('dirty', state.dirty);
  }
  if ($('save-draft')) $('save-draft').disabled = !state.dirty || state.busy;
  if($('layout-input-status') && state.draft?.space?.layoutDraft){
    const stale=isSpatialDraftStale(state.draft,state.draft.space.layoutDraft);
    $('layout-input-status').textContent=stale?'Inputs changed · review or regenerate this suggestion.':'Input snapshot matches the current story, theme and model.';
    $('layout-input-status').classList.toggle('stale',stale);
  }
}
async function run(fn) {
  if (state.busy) return;
  state.busy = true; document.querySelectorAll('[data-action="create"],[data-action="drafts"],#save-draft').forEach(el => { el.disabled = true; });
  if ($('module-content')) $('module-content').inert = true;
  if ($('project-map')) $('project-map').inert = true;
  try { await fn(); } catch (error) { toast(error.message, true); }
  finally { state.busy = false; if ($('module-content')) $('module-content').inert = false; if ($('project-map')) $('project-map').inert = false; updateSaveStatus(); document.querySelectorAll('[data-action="create"],[data-action="drafts"]').forEach(el => { el.disabled = false; }); }
}
function closeModel() { designWorkflow?.dispose();designWorkflow=null;model?.dispose(); model = null; objectBoard?.dispose(); objectBoard = null; }
function refreshNumberedPlan(){
  const root=$('numbered-placement-plan');if(!root||!state.draft)return;
  const scene=state.draft,snapshot=JSON.stringify([scene.space.parameters,scene.space.scenography,scene.space.temporaryExhibition,scene.space.layoutDraft,scene.objects,scene.projectCanvas]);
  if(snapshot===placementPlanSnapshot)return;placementPlanSnapshot=snapshot;
  root.innerHTML=renderPlacementPlan(scene);model?.setProjectCanvas?.(scene.projectCanvas);
}
function footer() { return '<footer class="footer"><span>4D Curator · Curate from Vague to Vivid</span><span>Local research prototype. Human-edited geometry; AI generation is not connected in this version.</span></footer>'; }
function renderLanding(items = []) {
  projectCanvas?.dispose(); projectCanvas=null;
  closeModel();
  $('workspace').innerHTML = `<div class="landing"><section class="landing-hero"><div class="hero-copy"><span class="eyebrow">A CURATORIAL WORKSPACE · FOUR CONNECTED MODULES</span><h1>Curate from<br><em>Vague to Vivid</em></h1><p>Bring your space, ideas and artworks into view. Begin with what you have. Keep the rest open.</p><div class="btn-row"><button class="btn primary" data-action="create">＋ Start Tai Kwun project</button><a class="btn" href="/curator/route-study/">Open HART HAUS case ↗</a></div><p style="font-size:11px;margin-top:16px">An unfinished idea can be a saved draft.</p></div><div class="hero-photo"><img src="/curator/duplex/assets/official-overview.jpg" alt="Duplex Studio with a double-height space, upper railings and stairs"><div class="hero-photo-label"><div><b>Tai Kwun · Duplex Studio</b><small>Official brochure photograph · not a generated render</small></div><span class="pill">LG1/F + LG2/F</span></div></div></section><section class="mini-modules" aria-label="Four connected project modules">${modules.map(item => `<div class="mini-module"><span>${item.id==='flow'?'THEN · EXPERIENCE DESIGN':'ANY STARTING POINT'}</span><h3>${item.label}</h3><p>${item.question}</p></div>`).join('')}</section><section><div class="section-heading"><h2>大馆场地中的展览项目 / Tai Kwun projects</h2><p><a href="/curator/#projects">← 所有项目 / All projects</a></p></div>${items.length ? `<div class="draft-list">${items.map(item => `<article class="draft-card"><span class="eyebrow">TAI KWUN / DUPLEX STUDIO</span><h3>${esc(item.displayTitle || item.title)}</h3><p>${item.empty ? '空白草稿 · ' : ''}ID ${esc(item.id.slice(0,8))} · v${item.revision} · ${new Date(item.updatedAt).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' })}</p><a class="btn small" href="#project/${item.id}/map">Continue draft ↗</a></article>`).join('')}</div>` : '<p class="empty-state">No drafts yet. Start with a venue, a story or some artworks. Choose your own order.</p>'}</section>${footer()}</div>`;
}
function renderProject() {
  projectCanvas?.dispose(); projectCanvas=null;
  closeModel();
  const brief = state.draft.brief;
  $('workspace').innerHTML = `<div class="project"><div class="project-head"><div><span class="eyebrow">TAI KWUN / FOUR-MODULE STUDY</span><h1 id="project-title">${esc(brief.title)}</h1><p>Curate from Vague to Vivid · Begin with what you have. Return whenever you need.</p></div><div class="save-tools"><span id="save-status" class="save-status"></span><button id="save-draft" class="btn primary" data-action="save">Save draft</button><button class="btn" data-action="drafts">Drafts</button></div></div><section id="project-map" class="project-map" aria-label="Editable project map"></section><nav class="module-nav" aria-label="Open a project module"><button class="module-tab map-tab" data-module="map"><b>Project map</b><small>Your starting point &amp; working order</small></button>${modules.map(item => `<button class="module-tab" data-module="${item.id}"><b>${item.label}</b><small>${item.question}</small></button>`).join('')}</nav><div id="module-content"></div>${footer()}</div>`;
  renderProjectMap();
  renderModule(); updateSaveStatus();
}
function editableWorkflow() {
  if (!state.draft.workflow) state.draft.workflow = clone(DEFAULT_WORKFLOW);
  return state.draft.workflow;
}
function renderProjectMap() {
  projectCanvas?.dispose(); projectCanvas=null;
  const root=$('project-map'); if(!root || !state.draft)return;
  root.innerHTML=`<div class="map-heading${state.mapOpen?' canvas-open':''}"><div><span class="eyebrow">PROJECT MAP · YOUR CURATORIAL WORKBENCH</span><h2>Bring what you have onto one canvas.</h2><p>Space, theme, artworks and notes can sit together here. Their positions are for thinking, not exhibition placement.</p></div><div class="map-heading-actions"><button class="btn small" data-action="toggle-map" aria-expanded="${state.mapOpen}" aria-controls="map-body">${state.mapOpen?'Collapse map':'Open canvas'}</button></div></div><div id="map-body" ${state.mapOpen?'':'hidden'}><div id="project-canvas-root"></div></div>`;
  if(state.draft.space.scenography)root.querySelector('.map-heading').insertAdjacentHTML('afterend','<div class="scenography-map-link"><b>Feeling · 步入式山水已接入 Space</b><span>3组主要挂画山体＋1组低山景座椅 / 8件唐家偉作品</span><button class="btn small" data-scene-camera="eye">厅内平视 ↗</button><button class="btn small" data-scene-camera="balcony">上层俯看 ↗</button></div>');
  if(state.mapOpen)projectCanvas=mountProjectCanvas($('project-canvas-root'),{
    getScene:()=>state.draft,onChange:canvasChanged,onError:message=>toast(message,true),
    onOpenModule:openModule,isBusy:()=>state.busy,seedCandidates:SHANSHUI_CANDIDATES,
    onUpload:uploadObjectImage,onPreviewSpace:previewInSpace
  });
}
function canvasChanged(change = {}) {
  const canvas=state.draft?.projectCanvas;
  if(change.workingSequenceChanged && canvas?.sequences?.working){
    const nodes=new Map(canvas.nodes.map(node=>[node.id,node]));
    editableWorkflow().order=[...new Set(canvas.sequences.working.map(id=>nodes.get(id)?.moduleId).filter(id=>CREATIVE_MODULES.includes(id)))];
  }
  updateSaveStatus();
}
function previewInSpace({replaceConfirmed=false}={}) {
  if(state.busy || state.loading)return;
  try{
    const existing=state.draft.space.layoutDraft;
    if(existing && !replaceConfirmed){
      $('dialog-title').textContent='生成新的空间布置 / Replace spatial suggestion';
      $('dialog-content').innerHTML='<p class="dialog-note">This replaces the current unsaved spatial suggestion using the latest artwork dossiers and story order. Saved versions remain in Drafts. Your artworks, story cards and source images are kept.</p><div class="btn-row"><button class="btn" data-action="cancel-layout">Cancel / 保留旧稿</button><button class="btn primary" data-action="confirm-layout">Generate new layout / 生成新稿</button></div>';
      $('reference-dialog').showModal();return;
    }
    const draft=buildSpatialDraft(state.draft);
    state.draft.space.layoutDraft=draft;state.showLayoutDraft=true;state.placementId=draft.placements[0]?.id || '';
    state.floor='both';state.view='axon';openModule('space');updateSaveStatus();
    toast('Spatial suggestion created using your story order and artwork dossiers. Display sizes and cross-floor transitions still need checking. Save draft to keep it.');
  }catch(error){toast(error.message,true);}
}
function openStoryMap(){openModule('map');projectCanvas?.setMode?.('visiting');}
function openModule(id) {
  if(state.busy || state.loading || !state.project)return;
  routeGeneration++;state.module=id;
  if(id==='map'){state.mapOpen=true;renderProjectMap();}
  else if(state.mapOpen){state.mapOpen=false;renderProjectMap();}
  lastHash=`project/${state.project.id}/${id}`;history.replaceState(null,'',`#${lastHash}`);
  renderModule();
  if(id==='map')$('project-map').scrollIntoView({block:'start'});
  else $('module-content').scrollIntoView({block:'start'});
}
async function uploadObjectImage(file) {
  if(!['image/png','image/jpeg','image/webp'].includes(file.type) || !file.size || file.size>8*1024*1024)throw Error('Use a PNG, JPEG or WebP smaller than 8 MB.');
  const response=await fetch('/curator/api/assets',{method:'POST',headers:{'X-Local-Token':state.config.token},body:file});
  const result=await response.json();if(!response.ok)throw Error(result.error||'The reference upload failed.');
  return '/curator/uploads/'+result.asset;
}
function renderModule() {
  closeModel();
  document.querySelectorAll('[data-module]').forEach(el => {
    const selected = el.dataset.module === state.module;
    el.classList.toggle('active', selected); if (selected) el.setAttribute('aria-current','page'); else el.removeAttribute('aria-current');
  });
  document.querySelectorAll('[data-map-node]').forEach(el=>el.classList.toggle('active',el.dataset.mapNode===state.module));
  if (state.module === 'map') { $('module-content').innerHTML = '<section class="map-welcome"><h2>A working canvas, not a fixed sequence.</h2><p>Move, connect or group the materials as your ideas change. Objects remains your material library; this map uses the same artwork records. Removing a source card from the canvas does not delete its source.</p><p>Audience flow is where these ideas later meet the exhibition space. Canvas links are your notes about relationships, not an automatic visitor route.</p></section>'; return; }
  if (state.module === 'space') renderSpace();
  else if (state.module === 'theme') renderTheme();
  else if (state.module === 'objects') renderObjects();
  else renderFlow();
}
function definitions() {
  if (Array.isArray(PARAMETER_DEFINITIONS)) return PARAMETER_DEFINITIONS;
  return Object.entries(PARAMETER_DEFINITIONS).map(([key, value]) => ({ key, ...value }));
}
function storyOutline(scene=state.draft) {
  const canvas=scene.projectCanvas || {}, byId=new Map((canvas.nodes || []).map(node=>[node.id,node]));
  return (canvas.sequences?.visiting || []).map(id=>byId.get(id)).filter(Boolean).map((node,index)=>({
    node,index,title:node.type==='object'?scene.objects.find(object=>object.id===node.objectId)?.title || 'Artwork unavailable':node.title || 'Story note'
  }));
}
function renderSpatialDraftControls() {
  const draft=state.draft.space.layoutDraft;
  if(!draft)return `<section class="spatial-draft-panel"><span class="eyebrow">STORY → SPACE / HUMAN-EDITABLE SUGGESTION</span><h3>Try your story in this building.</h3><p>Choose an order of artworks and story notes on Project Map, then preview a placement suggestion here. The building stays separate from the arrangement.</p><button class="btn small" data-action="edit-story">编排故事 / Edit story order ↗</button></section>`;
  const specialIds=new Set(state.draft.space.scenography?.modules.flatMap(m=>m.artworkIds)||[]);
  const editablePlacements=draft.placements.filter(p=>!specialIds.has(p.objectId));
  if(!editablePlacements.some(placement=>placement.id===state.placementId))state.placementId=editablePlacements[0]?.id || '';
  const selected=editablePlacements.find(placement=>placement.id===state.placementId), objects=new Map(state.draft.objects.map(object=>[object.id,object]));
  const numeric=(key,label,min,max)=>`<label class="layout-param">${label}<input type="number" name="${key}" value="${Number(selected[key].toFixed(3))}" min="${min}" max="${max}" step="any" required></label>`;
  const stale=isSpatialDraftStale(state.draft,draft), ordered=draft.encounters.map((encounter,index)=>({encounter,index,placement:draft.placements.find(item=>item.id===encounter.placementId)}));
  return `<section class="spatial-draft-panel"><div class="section-heading"><div><span class="eyebrow">STORY → SPACE / SUGGESTED MANUAL DRAFT</span><h3>布置建议稿 / Spatial suggestion <span class="pill">${draft.placements.length} placed · ${draft.unplaced.length} not placed</span></h3></div><label class="check-label"><input type="checkbox" id="show-layout-draft" ${state.showLayoutDraft?'checked':''}>Show artwork models &amp; path</label></div><p class="layout-disclaimer">${esc(state.draft.space.temporaryExhibition?'本轮为作者手动布置的临展墙与模拟书画提案；尚未核准实际作品、尺寸、安装与场地通行条件。':SPATIAL_DRAFT_NOTICE)}</p><p id="layout-input-status" class="layout-input-status${stale?' stale':''}">${stale?'Inputs changed · review or regenerate this suggestion.':'Input snapshot matches the current story, theme and model.'}</p><div class="btn-row"><button class="btn small" data-action="edit-story">← 编排故事 / Edit story</button><button class="btn small" data-action="generate-layout">重新生成 / Regenerate suggestion</button></div><ol class="layout-encounters">${ordered.map(({encounter,index,placement})=>`<li><span class="layout-sequence-number">${index+1}</span><b>${esc(encounter.title || objects.get(placement?.objectId)?.title || 'Story note')}</b><small>${placement?placement.floorId.toUpperCase()+'/F':encounter.type==='note'?(state.draft.space.temporaryExhibition?'章节注释 · 对应本轮临展墙提案':'Story annotation · spatial position pending'):'Not placed'}</small></li>`).join('')}</ol>${selected?`<form id="layout-placement-form" data-placement-id="${esc(selected.id)}"><h4>Edit an assumed placement</h4><label class="field">Artwork<select id="layout-placement-select">${editablePlacements.map(placement=>`<option value="${esc(placement.id)}" ${placement.id===selected.id?'selected':''}>${esc(objects.get(placement.objectId)?.title || placement.objectId)}</option>`).join('')}</select></label><div class="layout-param-grid"><label class="layout-param">Level<select name="floorId"><option value="lg2" ${selected.floorId==='lg2'?'selected':''}>LG2/F</option><option value="lg1" ${selected.floorId==='lg1'?'selected':''}>LG1/F</option></select></label>${numeric('x','X · m',-100,100)}${numeric('z','Z · m',-100,100)}${numeric('rotation','Rotation · degrees',-360,360)}${numeric('width','Display width · m',.05,30)}${numeric('depth','Display depth · m',.05,30)}${numeric('height','Display height · m',.05,30)}</div><p class="layout-assumption">${esc(selected.dimensionNote)}</p><button type="submit" class="btn small">应用位置 / Apply placement</button><p class="layout-form-error" role="alert" hidden></p></form>`:''}<div class="form-grid layout-intro-outro"><label class="field">前言 / Intro annotation<textarea data-field="layout-intro" maxlength="6000" rows="3" placeholder="A human-written starting cue; not automatically generated.">${esc(draft.intro)}</textarea></label><label class="field">结语 / Outro annotation<textarea data-field="layout-outro" maxlength="6000" rows="3" placeholder="A human-written closing cue.">${esc(draft.outro)}</textarea></label></div><details class="layout-evidence"><summary>使用的输入与待确认条件 / Inputs &amp; unresolved conditions</summary><p><b>Theme:</b> ${esc(draft.sourceSnapshot.theme.statement || 'Not yet written')}</p><p><b>Context sources:</b> ${esc(draft.sourceSnapshot.contextNodeIds.map(id=>{const node=draft.sourceSnapshot.nodes.find(item=>item.id===id);return node?.title || modules.find(item=>item.id===node?.moduleId)?.label || id;}).join(' · ') || 'None linked; current Theme and Space are explicit fallback inputs.')}</p>${draft.notes.map(note=>`<p>${esc(note)}</p>`).join('')}${draft.requirements.map(requirement=>`<p><b>${esc(objects.get(requirement.objectId)?.title || requirement.objectId)}</b> · ${esc(requirement.text)}</p>`).join('')}${draft.unplaced.map(item=>`<p class="layout-assumption">Not placed: ${esc(item.reason)}</p>`).join('')}<p>Shown starts and cross-floor links are demonstration cues, not verified entrances, exits or approved circulation. The generator uses the chosen order and geometry; it does not understand or predict audience emotions.</p></details></section>`;
}
function refreshSpatialDraftControls(){
  if($('spatial-draft-controls'))$('spatial-draft-controls').innerHTML=renderSpatialDraftControls();
}
function referenceCaption(ref) {
  if (ref.url.includes('onebite')) return 'Original design team · 2019 exhibition';
  if (ref.url.includes('official')) return ref.kind === 'plan' ? 'Official brochure · schematic, not measured' : 'Official brochure · photograph date unspecified';
  return 'Your uploaded reference · not yet verified';
}
function renderScenographyControls(){
  const layer=state.draft.space.scenography;if(!layer)return '';
  const refinement=WALKIN_DESIGN_VERSION==='reference-refined-5'?'<div class="assumption-notice"><b>装置造型 C4 · 实际模型已更新</b><br>右侧开放式错层弧面、连续山形黑边与平滑峰线；增强透纱织纹及墨色层次。建筑与原作尺寸不变；侧面入口保留。不是AI渲染替换。</div>':'';
  return `<section class="scenography-panel"><div class="section-heading"><div><span class="eyebrow">FEELING / WALK-IN LANDSCAPE</span><h3>步入式山水 · 展陈层</h3></div><label class="check-label"><input id="show-scenography" type="checkbox" ${layer.enabled?'checked':''}>显示装置</label></div>${refinement}<p>按参考图细化：三组连续曲面山体、一组低山景弧形座椅；错位透纱与变粗细墨线。8件原作图像按3／3／2分布于三组山体正面、内侧及外向后展位。建筑固定；原作借展及场景转译授权待核。</p><div class="btn-row"><button class="btn small" data-scene-camera="eye">厅内平视</button><button class="btn small" data-scene-camera="balcony">上层俯看</button><button class="btn small" data-action="export-feeling-view">导出当前视角 PNG</button></div><details><summary>移动四组装置 / Edit module positions</summary><p>调整为设计假设，不改变建筑。需自行复核柱子、通道和展墙的关系。</p>${layer.modules.map(m=>`<form class="scenography-module-form" data-sceno-form="${esc(m.id)}"><b>${esc(m.id)} · ${m.kind==='low-island'?'低山景＋座椅':'挂画山体'}</b>${['x','z','rotation'].map(k=>`<label>${k==='rotation'?'旋转 °':k.toUpperCase()+' m'}<input type="number" name="${k}" value="${m[k]}" min="${k==='rotation'?-360:.3}" max="${k==='rotation'?360:30}" step=".05" required></label>`).join('')}<button class="btn small" type="submit">应用</button></form>`).join('')}</details><small>该装置层与下方旧布展建议分开保存；不会因重新生成建议而被删除。近似场馆模型，不是施工图。</small></section>`;
}
function syncScenographyPlacements(){
  const draft=state.draft.space.layoutDraft;if(!draft)return;
  for(const m of state.draft.space.scenography.modules){
    const design=mountainDesign(m),a=m.rotation*Math.PI/180;
    for(const [index,id]of m.artworkIds.entries()){
      const p=draft.placements.find(p=>p.objectId===id),bay=design.bays[index];if(!p||!bay)continue;
      p.x=m.x+bay.x*Math.cos(a)+bay.z*Math.sin(a);p.z=m.z-bay.x*Math.sin(a)+bay.z*Math.cos(a);
      p.rotation=((m.rotation+bay.rotation*180/Math.PI+540)%360)-180;p.floorId='lg2';
    }
  }
}
function renderTemporaryControls(){
  const t=state.draft.space.temporaryExhibition,check=checkExhibitionRoute(t,state.draft.space.parameters);
  const panel=document.createElement('section');panel.className='module-note';panel.id='temporary-exhibition-controls';
  panel.innerHTML=`<h3>五空间临展设计 / Demountable exhibition</h3><p>暖白为底，柔和蓝贯穿；灰黄、陶橙只作章节点缀。${t.walls.length}组临展墙，${t.stations.length}个互动／休息单元。${t.brand?'五空间全部在LG2主厅；LG1、H与东附室不布展。入口含独立品牌合影区。':''}</p><div style="display:flex;flex-wrap:wrap;gap:12px;margin:14px 0">${Object.entries(t.palette).map(([name,color])=>`<span style="display:inline-flex;align-items:center;gap:6px"><i style="width:22px;height:22px;border:1px solid #bbb;border-radius:50%;background:${color}"></i>${name} ${color}</span>`).join('')}</div><div class="btn-row">${t.cameras.map(c=>`<button class="btn small" data-temporary-camera="${esc(c.id)}">${esc(c.title)}</button>`).join('')}<button class="btn small" data-action="export-feeling-view">当前模型 PNG</button></div><ol>${t.zones.map(z=>`<li><b style="color:${z.color}">${esc(z.title)}</b> · ${esc(z.notes)}</li>`).join('')}</ol><p><b>路线检查：</b><span id="temporary-route-check">${check.valid?'当前模型中心线未碰到建筑、柱、临展墙或互动台':'有冲突，须调整'} · 约${check.length}m</span>。0.30m半径研究采样不等于无障碍、疏散或容量审核。</p><details><summary>编辑临展墙／互动台 · 修改后 Save draft 保存</summary><form id="temporary-component-form" class="form-grid" style="margin-top:14px"><label>单元<select name="component">${[...t.walls,...t.stations].map(c=>`<option value="${esc(c.id)}">${esc(c.title)}</option>`).join('')}</select></label>${[['x','X / m'],['z','Z / m'],['rotation','旋转 / °'],['width','宽 / m'],['height','高 / m'],['depth','厚或深 / m']].map(([k,n])=>`<label>${n}<input name="${k}" type="number" step="0.01" required></label>`).join('')}<button class="btn small" type="submit">应用到实际模型 / Apply</button></form></details><p style="font-size:11px">${esc(t.notes)}</p>`;
  document.querySelector('.model-card').insertAdjacentElement('afterend',panel);
  panel.querySelectorAll('[data-temporary-camera]').forEach(b=>b.addEventListener('click',()=>{model?.setTemporaryCamera(b.dataset.temporaryCamera);document.querySelector('.model-card')?.scrollIntoView({block:'center'});}));
  const form=panel.querySelector('form'),get=()=>[...t.walls,...t.stations].find(c=>c.id===form.elements.component.value);
  const fill=()=>{const item=get();for(const k of ['x','z','rotation','width','height','depth'])form.elements[k].value=item[k];};fill();form.elements.component.addEventListener('change',fill);
  form.addEventListener('submit',e=>{e.preventDefault();const item=get(),next={...item};for(const k of ['x','z','rotation','width','height','depth'])next[k]=Number(form.elements[k].value);
    if(!Object.values(next).every(v=>typeof v!=='number'||Number.isFinite(v))||Math.abs(next.x)>50||Math.abs(next.z)>50||next.width<.1||next.width>12||next.height<.1||next.height>3.2||next.depth<.01||next.depth>3||Math.abs(next.rotation)>360){toast('尺寸或坐标超出研究模型范围。',true);return;}
    const chapter={'wall-heritage':'chapter-1','wall-guardians':'chapter-2','wall-futures':'chapter-3'}[item.id];
    if(chapter){const old=item.rotation*Math.PI/180,a=next.rotation*Math.PI/180;for(const o of state.draft.objects.filter(o=>o.groupId===chapter)){
      const p=state.draft.space.layoutDraft?.placements.find(p=>p.objectId===o.id);if(!p)continue;
      const dx=p.x-item.x,dz=p.z-item.z,lx=Math.cos(old)*dx-Math.sin(old)*dz,lz=Math.sin(old)*dx+Math.cos(old)*dz;
      p.x=next.x+Math.cos(a)*lx+Math.sin(a)*lz;p.z=next.z-Math.sin(a)*lx+Math.cos(a)*lz;p.rotation+=next.rotation-item.rotation;
    }}
    Object.assign(item,next);model?.setTemporaryExhibition(t);model?.setLayoutDraft(state.draft.space.layoutDraft);
    const c=checkExhibitionRoute(t,state.draft.space.parameters);panel.querySelector('#temporary-route-check').textContent=(c.valid?'当前中心线未碰撞':'路线存在冲突，须调整')+' · 约'+c.length+'m';updateSaveStatus();toast('已修改研究模型；通道、装裱与结构需再核对，Save draft 保存。');
  });
}
function renderSpace() {
  if(state.draft.space.temporaryExhibition?.brand)state.floor='lg2';
  closeModel();
  const space = state.draft.space;
  $('module-content').innerHTML = `<div class="space-head"><div><h2>Make the space visible.</h2><p>${space.temporaryExhibition?.brand?'单层布展 · 仅使用 LG2 主厅；上层、H与东附室不布展。建筑参考保持独立。':'A provisional double-level shell, with real references beside it. Keep the architecture separate from the exhibition you will arrange.'}</p></div><span class="pill">SPACE / v0.1</span></div><div class="space-grid"><div><section class="model-card" aria-label="Duplex Studio spatial model"><div class="model-toolbar"><div class="segmented" aria-label="Floor selection">${[['both','Both levels'],['lg2','LG2/F'],['lg1','LG1/F']].map(([key,label]) => `<button data-floor="${key}" class="${state.floor===key?'selected':''}" aria-pressed="${state.floor===key}">${label}</button>`).join('')}</div><div class="segmented" aria-label="Camera view">${[['axon','Axonometric'],['top','Top'],['eye','Visitor eye']].map(([key,label]) => `<button data-view="${key}" class="${state.view===key?'selected':''}" aria-pressed="${state.view===key}">${label}</button>`).join('')}</div></div><div id="model-root" class="model-root"></div><div class="model-bottom"><div class="model-caption"><span><i class="legend-dot"></i>Building layer · locked</span><span><i class="legend-dot assumed"></i>Approximate, not surveyed</span></div><label class="check-label"><input type="checkbox" id="show-assumptions" ${state.assumptions?'checked':''}>Show assumption markers</label></div></section><div id="spatial-draft-controls">${renderSpatialDraftControls()}</div><section class="references-section"><div class="section-heading"><h3>Plans &amp; photographs <span class="pill">${space.references.length} references</span></h3><button class="btn small" data-action="upload">＋ Add reference</button></div><div class="reference-grid">${space.references.map(ref => `<button class="reference-card ${ref.kind==='plan'?'plan':''}" data-reference="${esc(ref.id)}"><img src="${esc(ref.url)}" alt="${esc(ref.title)}" loading="lazy"><div class="reference-copy"><b>${esc(ref.title)}</b><small>${referenceCaption(ref)}</small></div></button>`).join('')}</div></section></div><aside class="space-sidebar"><section class="side-card"><h3>A real venue, a provisional model.</h3><div class="fact-row"><span>Location</span><b>Tai Kwun · Block 01</b></div><div class="fact-row"><span>Levels</span><b>LG1/F + LG2/F</b></div><div class="fact-row"><span>Quoted overall area</span><b>~6,300 sq.ft.</b></div><div class="fact-row"><span>LG2/F headroom</span><b>~7 m</b></div><div class="fact-row"><span>LG1/F headroom</span><b>~3 m</b></div><p style="margin-top:12px">Brochure figures are approximate. Headroom does not establish the floor-to-floor height.</p></section><section class="side-card calibration-card"><h3>Architecture &amp; assumptions</h3><div class="assumption-notice">The void, floor edges, stair position and scale still need checking. The grey area on the source plan is not automatically a solid floor.</div><div class="calibration-toggle"><label class="check-label"><input id="calibration-toggle" type="checkbox" ${state.calibration?'checked':''}><b>Enable model calibration</b></label><small>Unlock assumed geometry parameters. This is not exhibition editing.</small></div><div id="calibration-fields" class="calibration-fields">${definitions().map(def => `<div class="param-field"><label for="param-${def.key}">${esc(def.label || def.key)}<span>${esc(def.unit || 'm')}</span></label><input id="param-${def.key}" data-param="${def.key}" type="number" min="${def.min}" max="${def.max}" step="${def.step || .1}" value="${space.parameters[def.key]}" ${!state.calibration?'disabled':''}><small>${esc(def.source || def.status || 'Illustrative assumption · not measured')}</small></div>`).join('')}</div><button class="btn small" data-action="reset-parameters" style="margin-top:12px" ${!state.calibration?'disabled':''}>Reset assumed geometry</button><label class="field">Calibration notes<textarea data-field="parameter-notes" rows="3" maxlength="2000">${esc(space.parameterNotes)}</textarea></label></section><section class="side-card"><h3>Your space notes</h3><p>What must stay? What should be checked next?</p><label class="field"><span class="visually-hidden">Space notes</span><textarea data-field="space-notes" maxlength="3000" rows="4" placeholder="e.g. Keep the double-height sightline open. Check where the stair meets the upper floor.">${esc(space.notes)}</textarea></label><a class="quiet-link" href="https://my.matterport.com/show/?m=VfrnmqRjFGv&amp;hl=1&amp;lang=en" target="_blank" rel="noopener" style="display:block;margin-top:13px">Officially linked virtual tour ↗</a></section></aside></div>`;
  $('spatial-draft-controls').insertAdjacentHTML('beforebegin',renderScenographyControls());
  if(space.scenography?.modules.some(m=>m.accessSide)){
    const layer=space.scenography,objects=new Map(state.draft.objects.map(o=>[o.id,o]));
    const panel=document.querySelector('.scenography-panel');
    panel.querySelector('p').textContent='建筑适配布展 C3：三组挂画山体按3／3／2分配8件唐家偉作品。侧面通行开口上方保留连续山形黑边；高竖幅转到外向后展位。原作尺寸和建筑参数不变。';
    panel.querySelector('p').insertAdjacentHTML('afterend',`<div class="module-note installation-fit-summary"><b>本轮定位与观看关系</b><ul>${layer.modules.map(m=>`<li><b>${esc(m.id)} · ${m.kind==='low-island'?'低山＋座椅':m.id==='R1'?'左前山':m.id==='R3'?'后山':'右前山'}</b> ${m.artworkIds.map(id=>esc(objects.get(id)?.title||id)).join(' ／ ')||'与右山形成一组；夹缝不供穿行'}${m.accessSide?` · ${m.accessSide==='right'?'右':'左'}侧真实开口`:''}</li>`).join('')}</ul><p>G/C：前言、两件Looking作品与徐冰图文解读板（非原作）；E/F：步入式山水；H：媒体演示屏北移，门口留出到达与观看空间。</p><small>轴测／俯视显示采样避障观看连线，平视隐藏连线；跨层不画成连续步行。建筑方位、最终出口、装置结构及现场通行条件仍待核。</small></div>`);
    panel.querySelector('.installation-fit-summary').insertAdjacentHTML('beforeend','<div class="btn-row"><button class="btn small" data-artwork-camera="interpretation-background-story-7">查看 Looking 解读板</button><button class="btn small" data-artwork-camera="shanshui-eternal-landscape">查看 H 媒体区</button></div>');
  }
  document.querySelector('.model-toolbar').insertAdjacentHTML('beforeend',`${space.scenography?'<button class="btn small" data-scene-camera="eye">平视</button><button class="btn small" data-scene-camera="balcony">俯看</button><button class="btn small" data-action="export-feeling-view" title="原生模型直接导出，1920×1080；不是AI效果图">模型对照 PNG</button>':''}<button class="btn small" data-action="focus-model">⛶ 放大模型</button>`);
  if(space.calibration){const c=space.calibration;document.querySelector('.space-head').insertAdjacentHTML('afterend',`<section class="module-note calibration-summary" aria-label="建筑部分校准记录"><b>建筑部分校准 · VR手动量测＋官方简图比例估算，不是完整测绘</b><p>${esc(c.notes)}</p><ul>${c.anchors.map(a=>`<li><b>${esc(a.label)}：约${a.value} ${esc(a.unit)}</b> · ${a.method==='vr-manual'?'VR手动端点量测':a.method==='plan-ratio-estimate'?'平面比例估算，未独立量测':'官方公布的约数'}</li>`).join('')}</ul><small>柱网、挑空边界、门窗位置及附属房间尚待核准；585㎡未被强制用作主厅面积或缩放因子。装置原作尺寸不随建筑放大。</small></section>`);
    const anchorKeys={upperElevation:'upper-floor',columnSize:'column-shaft',hallWidth:'three-window-wall',hallDepth:'other-axis'};
    for(const [key,id] of Object.entries(anchorKeys)){const anchor=c.anchors.find(a=>a.id===id),caption=document.querySelector(`#param-${key}`)?.parentElement.querySelector('small');if(anchor&&caption)caption.textContent=anchor.evidence;}
  }
  document.querySelector('.model-card').insertAdjacentHTML('afterend','<div id="numbered-placement-plan"></div>');placementPlanSnapshot='';
  try { model = mountDuplexModel($('model-root'), { objects: state.draft.objects, projectCanvas:state.draft.projectCanvas, scenography:space.scenography, temporaryExhibition:space.temporaryExhibition, parameters: space.parameters, view: state.view, floor: state.floor, showAssumptions: state.assumptions, layoutDraft:state.showLayoutDraft?space.layoutDraft:null,
    onPlacementSelect:id=>{state.placementId=id;refreshSpatialDraftControls();$('spatial-draft-controls')?.scrollIntoView({block:'nearest'});},
    onCameraChange: camera => {
      state.view=camera.view;
      document.querySelectorAll('[data-view]').forEach(el=>{const active=el.dataset.view===camera.view;el.classList.toggle('selected',active);el.setAttribute('aria-pressed',active);});
      if (camera.view === 'eye') state.floor = camera.eyeFloor;
      document.querySelectorAll('[data-floor]').forEach(el => {
        const selected = el.dataset.floor === state.floor;
        el.classList.toggle('selected', selected); el.setAttribute('aria-pressed', selected);
        el.disabled = camera.view === 'eye' && el.dataset.floor === 'both';
        if (el.disabled) el.title = 'Visitor eye retains both levels. Select the level you stand on.';
        else el.removeAttribute('title');
      });
    }
  }); }
  catch (error) { $('model-root').innerHTML = '<div class="duplex-fallback">The 3D view could not start. Your references and saved draft are still available. Please reload to try again.</div>'; toast(error.message, true); }
  refreshNumberedPlan();
  if(space.temporaryExhibition){renderTemporaryControls();if(space.temporaryExhibition.brand)document.querySelectorAll('[data-floor="both"],[data-floor="lg1"]').forEach(b=>{b.hidden=true;});const old=document.querySelector('.calibration-summary');if(old){const d=document.createElement('details');d.className='module-note';d.innerHTML='<summary>建筑底稿与部分校准记录 / Architecture evidence · 展开查看</summary>'+old.innerHTML;old.replaceWith(d);}}
  $('spatial-draft-controls').insertAdjacentHTML('afterend','<div id="design-workflow-root"></div>');
  designWorkflow=mountDesignWorkflow($('design-workflow-root'),{
    getScene:()=>state.draft,onChange:updateSaveStatus,uploadFile:uploadObjectImage,onError:message=>toast(message,true),isBusy:()=>state.busy,
    onFocusModel:()=>document.querySelector('.model-card')?.scrollIntoView({block:'center',behavior:'smooth'}),
    captureView:async view=>{
      if(!model)throw Error('The actual 3D model is not ready.');
      if(view==='eye'||view==='balcony')model.setScenographyCamera(view);
      else {model.setFloor('both');model.setView(view);}
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      return model.captureView();
    }
  });
}
function renderTheme() {
  const theme = state.draft.theme;
  $('module-content').innerHTML = `<section class="module-content"><span class="eyebrow">THEME / ANY STARTING POINT</span><h2>What do you want to express?</h2><p class="intro">Start with a story, a question or a relationship between artworks. You can also leave this open and return after looking at the space or choosing objects.</p><div class="module-note">Space, Theme and Objects are connected modules, not required stages. These are your notes; the platform does not invent a curatorial theme for you.</div><label class="field">Project title<input data-field="title" value="${esc(state.draft.brief.title)}" maxlength="120"></label><label class="field">Working theme / central question <span>Optional · a few sentences are enough</span><textarea data-field="theme-statement" maxlength="3000" placeholder="What do I want to express?">${esc(theme.statement)}</textarea></label><div class="form-grid"><label class="field">Story or relationships<textarea data-field="theme-story" maxlength="5000" placeholder="Which connections do I want visitors to encounter?">${esc(theme.story)}</textarea></label><label class="field">Audience / intended experience<textarea data-field="theme-audience" maxlength="2000" placeholder="Who is this for? What do I hope they might notice or question?">${esc(theme.audience)}</textarea></label></div><p class="intro">Nothing here needs to be finished before you save this draft.</p></section>`;
  $('module-content').insertAdjacentHTML('beforeend',renderRegistryCards(state.draft,{groupByTheme:true}));
}
function renderObjects() {
  $('module-content').innerHTML = `<section id="object-selection-panel"><div class="btn-row"><button class="btn small" data-action="focus-selection">展开本轮展陈清单 ⛶</button><button class="btn small" data-action="english-selection">English review / Export view ↗</button></div>${renderRegistryCards(state.draft,{groupByTheme:false,compact:true})}</section><div id="object-board-root"></div><details class="objects-working-notes"><summary>Objects working notes · 素材板之外的想法</summary><label class="field"><span class="visually-hidden">Objects preparation notes</span><textarea data-field="objects-notes" maxlength="5000" rows="4" placeholder="What connections am I noticing? What is still missing?">${esc(state.draft.objectsNotes)}</textarea></label></details>`;
  objectBoard=mountObjectBoard($('object-board-root'),{
    getScene:()=>state.draft,onChange:()=>{const registry=$('module-content').querySelector('[data-exhibition-registry]');if(registry)registry.outerHTML=renderRegistryCards(state.draft,{groupByTheme:false,compact:true});updateSaveStatus();},onError:message=>toast(message,true),
    seedCandidates:SHANSHUI_CANDIDATES,isBusy:()=>state.busy,
    onUpload:uploadObjectImage
  });
}
function renderFlow() {
  const story=storyOutline(), hasArt=story.some(item=>item.node.type==='object');
  $('module-content').innerHTML=`<section class="module-content"><span class="eyebrow">AUDIENCE FLOW / STORY → SPACE</span><h2>From story order to spatial experience.</h2><p class="intro">First choose which artworks and story notes visitors might encounter. Then try that outline against the real venue's provisional model. Return to the theme, objects or space whenever you need.</p><div class="module-note">Context links declare which materials inform a later step. Reversible links mark iteration. Neither automatically decides an audience route. The story order below is your chosen draft, not a prediction of feelings.</div><div class="btn-row"><button class="btn primary" data-action="edit-story">编排故事 / Edit story on canvas ↗</button><button class="btn" data-action="generate-layout" ${hasArt?'':'disabled'}>预演到空间 / Preview in Space</button></div><ol class="layout-encounters">${story.length?story.map(({title,index,node})=>`<li><span class="layout-sequence-number">${index+1}</span><b>${esc(title)}</b><small>${node.type==='note'?'Story annotation':'Artwork candidate'}</small></li>`).join(''):'<p>No story order chosen yet. Open the canvas and set a start, then add artworks or story notes.</p>'}</ol><label class="field">Audience-flow preparation notes <span>Optional · guided, free exploration or branching</span><textarea data-field="flow-notes" maxlength="5000" rows="5" placeholder="What should visitors meet first? Where might they pause or choose a different direction?">${esc(state.draft.audienceFlow.notes)}</textarea></label><div class="planned-output"><span class="eyebrow">SPATIAL SUGGESTION · NOT A FINISHED EXHIBITION</span><h3>Visible, editable intermediate work.</h3><p>Preview in Space uses the artwork dossiers to create study models with original images and a schematic route from your chosen sequence. Missing views, display equipment and unverified dimensions remain labelled assumptions. It retains the theme and context snapshot, flags unresolved installation conditions, and lets you edit placements and intro/outro notes. This is deterministic prototyping, not AI understanding of the story.</p><p>A read-only first-person sharing artifact and AI-authored spatial alternatives still need to be connected.</p></div></section>`;
}
async function saveDraft() {
  if (!state.dirty || state.loading) return;
  for (const input of document.querySelectorAll('[data-param]:not(:disabled)')) if (!input.reportValidity()) return;
  if (!state.draft.brief.title.trim()) state.draft.brief.title = 'Untitled Tai Kwun draft';
  if (!state.draft.space.parameterNotes.trim()) state.draft.space.parameterNotes = 'Provisional geometry. Dimensions and positions remain assumptions pending calibration.';
  const projectId=state.project.id;
  await run(async () => {
    const saved = await api(`/duplex-projects/${projectId}/save`, { revision: state.project.revision, scene: state.draft, label: `${modules.find(m=>m.id===state.module)?.label || 'Project map'} draft updated` });
    if(state.project?.id!==projectId) return;
    state.project = saved; state.draft = clone(saved.scene);
    $('project-title').textContent = saved.scene.brief.title;
    const titleInput = document.querySelector('[data-field="title"]'); if (titleInput) titleInput.value = saved.scene.brief.title;
    const notesInput = document.querySelector('[data-field="parameter-notes"]'); if (notesInput) notesInput.value = saved.scene.space.parameterNotes;
    updateSaveStatus(); toast(`Draft saved locally · v${saved.revision}. Unfinished modules are kept.`);
  });
  // Refresh only after run has released the busy guard, so saved cards stay editable.
  objectBoard?.refresh();
  projectCanvas?.refresh();
  designWorkflow?.refresh();
}
function openReference(id) {
  const ref = state.draft.space.references.find(item => item.id === id); if (!ref) return;
  $('dialog-title').textContent = ref.title;
  $('dialog-content').innerHTML = `<img class="dialog-image" src="${esc(ref.url)}" alt="${esc(ref.title)}"><p class="dialog-note">${referenceCaption(ref)} · ${esc(ref.floorId==='both'?'Floor position may not be resolved':ref.floorId.toUpperCase()+'/F')}<br>${esc(ref.notes || 'A source reference, not a measured reconstruction. Existing exhibition furniture is not automatically part of the building.')}</p>${ref.source ? `<a class="dialog-source" href="${esc(ref.source)}" target="_blank" rel="noopener">Open source page ↗</a>` : ''}`;
  $('reference-dialog').showModal();
}
function uploadDialog() {
  if (state.draft.space.references.length >= 24) { toast('This draft already has 24 references. Keep the reference set focused.', true); return; }
  $('dialog-title').textContent = 'Add a space reference';
  $('dialog-content').innerHTML = `<form id="upload-form" class="upload-form"><p class="dialog-note">A plan or photograph stays beside the model. Uploading an image does not automatically reconstruct or alter the architecture.</p><label class="field">Reference title<input name="title" maxlength="180" required placeholder="e.g. LG1 venue drawing"></label><div class="btn-row"><label class="field">Type<select name="kind"><option value="plan">Plan</option><option value="photo">Photograph</option></select></label><label class="field">Level<select name="floorId"><option value="both">Both / not yet located</option><option value="lg1">LG1/F</option><option value="lg2">LG2/F</option></select></label></div><label class="field">Image <span>PNG, JPEG or WebP · up to 8 MB</span><input type="file" name="image" accept="image/png,image/jpeg,image/webp" required></label><label class="field">Source page <span>Optional · https URL</span><input type="url" name="source" placeholder="https://…"></label><label class="field">What should this inform?<textarea name="notes" maxlength="1500" rows="3" placeholder="What can we confirm? What should not be copied?"></textarea></label><button type="submit" class="btn primary">Add to draft</button></form>`;
  $('reference-dialog').showModal();
  $('upload-form').addEventListener('submit', async event => {
    event.preventDefault(); const form = new FormData(event.target), file = form.get('image');
    if (!file?.size || file.size > 8*1024*1024) { toast('Choose an image smaller than 8 MB.', true); return; }
    const source = String(form.get('source') || '').trim();
    if (source && !source.startsWith('https://')) { toast('Use an https source URL, or leave it blank.', true); return; }
    await run(async () => {
      const button = event.target.querySelector('[type="submit"]'); button.disabled = true;
      try {
        const response = await fetch('/curator/api/assets', { method:'POST', headers:{'X-Local-Token':state.config.token}, body:file });
        const result = await response.json(); if (!response.ok) throw Error(result.error || 'The upload failed.');
        state.draft.space.references.push({ id:crypto.randomUUID(), title:String(form.get('title')).trim(), kind:String(form.get('kind')), floorId:String(form.get('floorId')), url:'/curator/uploads/'+result.asset, source, certainty:'assumed', notes:String(form.get('notes') || '').trim() });
        $('reference-dialog').close(); renderSpace(); updateSaveStatus(); toast('Reference added to the draft. Save to keep it linked to your project.');
      } finally { button.disabled = false; }
    });
  });
}
function applyParameter(input) {
  if (!state.calibration || !input.reportValidity()) return;
  const candidate = { ...state.draft.space.parameters, [input.dataset.param]: Number(input.value) };
  const result = validateGeometryParameters(candidate);
  if (!result.valid) { toast(result.errors.join(' '), true); input.value = state.draft.space.parameters[input.dataset.param]; return; }
  state.draft.space.parameters = result.parameters || candidate;
  model?.setParameters(state.draft.space.parameters); updateSaveStatus();
}
document.addEventListener('click', async event => {
  try {
    if(state.busy || state.loading) return;
    if(event.target.closest('[data-download-placement-plan]')){downloadPlacementPlan(state.draft);return;}
    const sceneCamera=event.target.closest('[data-scene-camera]');
    if(sceneCamera){if(state.module!=='space')openModule('space');model?.setScenographyCamera?.(sceneCamera.dataset.sceneCamera);return;}
    const artworkCamera=event.target.closest('[data-artwork-camera]');
    if(artworkCamera){model?.setArtworkCamera?.(artworkCamera.dataset.artworkCamera);document.querySelector('.model-card')?.scrollIntoView({block:'center'});return;}
    const orderButton = event.target.closest('[data-order-action]');
    if (orderButton && !state.busy && !orderButton.disabled) {
      const workflow = editableWorkflow();
      workflow.order = changeWorkingOrder(workflow.order, orderButton.dataset.orderAction, orderButton.dataset.orderModule);
      renderProjectMap(); updateSaveStatus();
      // Keep keyboard focus in the work map after replacing its controls.
      const scope=orderButton.closest('.order-list')?'.order-list':'.map-canvas';
      const focusTarget = document.querySelector(`${scope} [data-order-action="${orderButton.dataset.orderAction}"][data-order-module="${orderButton.dataset.orderModule}"]:not(:disabled)`)
        || document.querySelector(`[data-map-node="${orderButton.dataset.orderModule}"] .node-open`);
      focusTarget?.focus({preventScroll:true});
      return;
    }
    const reference = event.target.closest('[data-reference]'); if (reference) { openReference(reference.dataset.reference); return; }
    const module = event.target.closest('[data-module]');
    if (module && !state.busy) {
      openModule(module.dataset.module);
      return;
    }
    const floor = event.target.closest('[data-floor]');
    if (floor) { state.floor = floor.dataset.floor; model?.setFloor(state.floor); document.querySelectorAll('[data-floor]').forEach(el=>{const selected=el.dataset.floor===state.floor;el.classList.toggle('selected',selected);el.setAttribute('aria-pressed',selected);}); return; }
    const view = event.target.closest('[data-view]');
    if (view) { state.view = view.dataset.view; model?.setView(state.view); document.querySelectorAll('[data-view]').forEach(el=>{const selected=el.dataset.view===state.view;el.classList.toggle('selected',selected);el.setAttribute('aria-pressed',selected);}); return; }
    const action = event.target.closest('[data-action]')?.dataset.action;
    if(action==='english-selection'){showEnglishReview(renderEnglishRegistryCards(state.draft),'objects');return;}
    if(action==='focus-selection'){const panel=$('object-selection-panel');if(panel){const full=panel.classList.toggle('selection-focus');event.target.textContent=full?'× 收起展陈清单':'展开本轮展陈清单 ⛶';}return;}
    if(action==='focus-model'){const card=document.querySelector('.model-card');const full=card.classList.toggle('model-focus');event.target.textContent=full?'× 退出放大':'⛶ 放大模型';return;}
    if(action==='export-feeling-view'){model?.exportView?.();return;}
    if (action === 'create') await run(async()=>{ const p = await api('/duplex-projects', {}); state.project=p; state.draft=clone(p.scene); state.module='map'; state.mapOpen=true; state.dirty=false; location.hash=`project/${p.id}/map`; });
    else if (action === 'save') await saveDraft();
    else if (action === 'drafts') { if (state.dirty && !confirm('Return to drafts without saving these changes?')) return; state.dirty=false; state.project=null; state.draft=null; location.hash=''; }
    else if (action === 'upload') uploadDialog();
    else if (action === 'edit-story') openStoryMap();
    else if (action === 'generate-layout') previewInSpace();
    else if (action === 'confirm-layout') {$('reference-dialog').close();previewInSpace({replaceConfirmed:true});}
    else if (action === 'cancel-layout') $('reference-dialog').close();
    else if (action === 'toggle-map' && !state.busy) { state.mapOpen=!state.mapOpen;renderProjectMap(); }
    else if (action === 'reset-map-layout') {
      if(JSON.stringify(readWorkflow(state.draft).positions)!==JSON.stringify(DEFAULT_WORKFLOW.positions)) {
        editableWorkflow().positions=clone(DEFAULT_WORKFLOW.positions);renderProjectMap();updateSaveStatus();
      }
      toast('Card layout reset. Your chosen order and every module’s content are kept.');
    }
    else if (action === 'reset-parameters' && state.calibration) { if (!confirm('Reset the model to its initial assumed geometry? Your notes and references will remain.')) return; state.draft.space.parameters=clone(DEFAULT_PARAMETERS); renderSpace(); updateSaveStatus(); }
  } catch (error) { toast(error.message, true); }
});
document.addEventListener('input', event => {
  if (!state.draft || state.busy || state.loading) return;
  if (event.target.dataset.param && state.calibration) {
    // Apply complete, compatible numeric inputs immediately; allow intermediate
    // typing without clamping the field or showing an error on every keystroke.
    const raw = event.target.value;
    if (raw.trim()) {
      const result = validateGeometryParameters({ ...state.draft.space.parameters, [event.target.dataset.param]: Number(raw) });
      if (result.valid && event.target.validity.valid) { state.draft.space.parameters=result.parameters; model?.setParameters(result.parameters); updateSaveStatus(); }
    }
    return;
  }
  if (!event.target.dataset.field) return;
  const text = event.target.value, field = event.target.dataset.field;
  if (field === 'title') { state.draft.brief.title=text; if ($('project-title')) $('project-title').textContent=text || 'Untitled Tai Kwun draft'; }
  else if (field === 'theme-statement') state.draft.theme.statement=text;
  else if (field === 'theme-story') state.draft.theme.story=text;
  else if (field === 'theme-audience') state.draft.theme.audience=text;
  else if (field === 'objects-notes') state.draft.objectsNotes=text;
  else if (field === 'flow-notes') state.draft.audienceFlow.notes=text;
  else if (field === 'space-notes') state.draft.space.notes=text;
  else if (field === 'parameter-notes') state.draft.space.parameterNotes=text;
  else if (field === 'layout-intro' && state.draft.space.layoutDraft) state.draft.space.layoutDraft.intro=text;
  else if (field === 'layout-outro' && state.draft.space.layoutDraft) state.draft.space.layoutDraft.outro=text;
  updateSaveStatus();
});
document.addEventListener('change', event => {
  if(event.target.id==='show-scenography'){state.draft.space.scenography.enabled=event.target.checked;model?.setScenography?.(state.draft.space.scenography);updateSaveStatus();}
  else if (event.target.id === 'layout-placement-select') {state.placementId=event.target.value;refreshSpatialDraftControls();}
  else if (event.target.id === 'show-layout-draft') {state.showLayoutDraft=event.target.checked;model?.setLayoutDraft?.(state.showLayoutDraft?state.draft.space.layoutDraft:null);}
  else if (event.target.id === 'show-assumptions') { state.assumptions=event.target.checked; model?.setShowAssumptions(state.assumptions); }
  else if (event.target.id === 'calibration-toggle') { state.calibration=event.target.checked; $('calibration-fields').querySelectorAll('input').forEach(el=>{el.disabled=!state.calibration;}); document.querySelector('[data-action="reset-parameters"]').disabled=!state.calibration; }
  else if (event.target.dataset.param) applyParameter(event.target);
});
document.addEventListener('submit', event=>{
  if(event.target.dataset.scenoForm){
    event.preventDefault();if(state.busy||state.loading||!event.target.reportValidity())return;
    const m=state.draft.space.scenography.modules.find(m=>m.id===event.target.dataset.scenoForm),f=new FormData(event.target);if(!m)return;
    for(const k of ['x','z','rotation'])m[k]=Number(f.get(k));
    syncScenographyPlacements();model?.setScenography?.(state.draft.space.scenography);model?.setLayoutDraft?.(state.showLayoutDraft?state.draft.space.layoutDraft:null);updateSaveStatus();toast('装置位置已更新；点击 Save draft 保存。建筑未改变。');return;
  }
  if(event.target.id!=='layout-placement-form')return;
  event.preventDefault();if(state.busy || state.loading || !event.target.reportValidity())return;
  const form=new FormData(event.target), patch={floorId:String(form.get('floorId'))};
  for(const key of ['x','z','rotation','width','depth','height'])patch[key]=Number(form.get(key));
  try{
    state.draft.space.layoutDraft=updateDraftPlacement(state.draft,state.draft.space.layoutDraft,event.target.dataset.placementId,patch);
    model?.setLayoutDraft?.(state.showLayoutDraft?state.draft.space.layoutDraft:null);refreshSpatialDraftControls();updateSaveStatus();
    toast('Placement updated in this draft. Building geometry is unchanged; save to keep it.');
  }catch(error){const message=event.target.querySelector('.layout-form-error');message.textContent=error.message;message.hidden=false;toast(error.message,true);}
});
$('close-dialog').addEventListener('click',()=>{ $('reference-dialog').close(); });
document.querySelector('.topbar').addEventListener('click', event => { if(event.target.closest('a') && (state.busy || (state.dirty && !confirm('Leave the workspace without saving this draft?')))) event.preventDefault(); });
window.addEventListener('beforeunload', event => { if (state.dirty) { event.preventDefault(); event.returnValue=''; } });
let lastHash = '', routeGeneration=0;
async function route() {
  const hash = location.hash.slice(1), generation=++routeGeneration;
  const isCurrent=()=>generation===routeGeneration && location.hash.slice(1)===hash;
  try {
    if(state.busy && state.project && hash!==lastHash) {history.replaceState(null,'','#'+lastHash);return;}
    if (state.dirty && hash !== lastHash && !confirm('Leave this draft without saving?')) { history.replaceState(null,'','#'+lastHash); return; }
    if (hash.startsWith('project/')) {
      const [,id,module] = hash.split('/');
      if (!state.project || state.project.id !== id) {
        state.loading=true;$('workspace').inert=true;
        const p=await api('/duplex-projects/'+id);if(!isCurrent())return;
        state.project=p;state.draft=clone(p.scene);state.dirty=false;
      }
      state.module=module==='map'||modules.some(item=>item.id===module)?module:'map';
      state.mapOpen=state.module==='map';
      if(state.module==='objects') state.mapOpen=false;
      renderProject();
    } else {
      state.loading=true;$('workspace').inert=true;
      const items=await api('/duplex-projects');if(!isCurrent())return;
      state.project=null;state.draft=null;state.dirty=false;renderLanding(items);
    }
    lastHash=hash;
  } catch (error) { if(!isCurrent())return;closeModel();projectCanvas?.dispose();projectCanvas=null; $('workspace').innerHTML=`<div class="loading"><h1>The workspace could not open.</h1><p>${esc(error.message)}</p><a class="btn" href="/curator/duplex/">Back to Tai Kwun drafts</a></div>`; }
  finally { if(generation===routeGeneration){state.loading=false;$('workspace').inert=false;} }
}
window.addEventListener('hashchange',route);
try { state.config=await api('/config');await route(); } catch (error) { $('workspace').innerHTML=`<div class="loading"><h1>Local server unavailable.</h1><p>${esc(error.message)}</p></div>`; }
