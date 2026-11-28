/** Editable design decisions, not an automatic image-analysis or rendering service. */
import {WALKIN_DESIGN_VERSION} from './walkin-design.js';
const copy = value => structuredClone(value);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const DESIGN_VIEWS = Object.freeze({ eye:'厅内平视', balcony:'楼上俯看', axon:'轴测定位', top:'平面定位' });
export const DESIGN_CHECKS = Object.freeze({ lighting:'灯光与材料', dimensions:'尺寸与安装', flow:'观看与通行', crowd:'人数与拥挤假设' });
export function createDesignWorkflow() {
  return {version:'spatial-design-1',references:[],textBrief:'',summary:'',confirmedFingerprint:'',confirmedAt:'',
    transformation:{kind:'installation',materials:'',geometry:'',placementNotes:'',maxHeight:3},
    placementReview:{fingerprint:'',confirmedAt:''},checks:Object.fromEntries(Object.keys(DESIGN_CHECKS).map(key=>[key,{status:'pending',notes:''}])),
    render:{views:['eye','balcony'],lightingNotes:'',crowdCount:8,requestNote:'',status:'draft',preparedAt:'',captures:[],results:[],importPrompt:''}};
}
function fingerprint(value) { let hash=2166136261;for(const char of JSON.stringify(value)){hash^=char.charCodeAt(0);hash=Math.imul(hash,16777619);}return 'dw-'+(hash>>>0).toString(16).padStart(8,'0'); }
export function designInputFingerprint(workflow) {
  return fingerprint({references:workflow.references,textBrief:workflow.textBrief,summary:workflow.summary});
}
export function modelDesignFingerprint(scene) {
  const w=scene.space.designWorkflow || createDesignWorkflow();
  return fingerprint({designVersion:WALKIN_DESIGN_VERSION,parameters:scene.space.parameters,temporaryExhibition:scene.space.temporaryExhibition,scenography:scene.space.scenography,
    placements:scene.space.layoutDraft?.placements || [],objects:scene.objects.map(o=>({id:o.id,modelSpec:o.modelSpec,imageUrl:o.imageUrl,assets:o.assets})),
    transformation:w.transformation,brief:designInputFingerprint(w)});
}
export function designReadiness(scene) {
  const w=scene.space.designWorkflow || createDesignWorkflow();
  const hasInput=w.references.length>0 || !!w.textBrief.trim();
  const confirmed=hasInput && !!w.summary.trim() && w.confirmedFingerprint===designInputFingerprint(w);
  const placed=confirmed && !!scene.space.layoutDraft?.placements.length && w.placementReview.fingerprint===modelDesignFingerprint(scene);
  const reviewed=Object.values(w.checks).every(check=>check.status!=='pending' && !!check.notes.trim());
  return {hasInput,confirmed,placed,reviewed,canPrepare:placed&&reviewed};
}
export function draftDesignSummary(workflow) {
  const notes=workflow.references.filter(r=>r.notes.trim()).map((r,index)=>`${index+1}. ${r.title}：${r.notes.trim()}`);
  return ['设计意向草稿（仅整理用户文字标注，未自动识别图片）：',...notes,
    ...(workflow.textBrief.trim()?[`补充描述：${workflow.textBrief.trim()}`]:[]),
    '请补充：要保留的形态、材料、层叠关系；不要复制的元素；远观与近观体验。'].join('\n');
}
export function buildDesignRenderBrief(scene) {
  const workflow=scene.space.designWorkflow || createDesignWorkflow(),ready=designReadiness(scene);
  if(!ready.canPrepare)throw Error('先确认意向、复核当前实际布置，并为四项检查填写结论；未解决事项可明确标为待核。');
  return {type:'4d-curator-render-request-1',createdAt:new Date().toISOString(),project:scene.brief.title,
    execution:'not-connected',notice:'可交付的渲染请求，不是已执行的AI渲染、物理光照或人流仿真。',
    referenceAnalysis:'User-authored annotations; automatic image analysis is not connected.',
    references:copy(workflow.references),confirmedBrief:workflow.summary,transformation:copy(workflow.transformation),
    modelFingerprint:modelDesignFingerprint(scene),parameters:copy(scene.space.parameters),
    modules:copy(scene.space.scenography?.modules || []),temporaryExhibition:copy(scene.space.temporaryExhibition||null),placements:copy(scene.space.layoutDraft.placements),
    checks:copy(workflow.checks),views:workflow.render.views.map(id=>({id,label:DESIGN_VIEWS[id]})),
    lightingNotes:workflow.render.lightingNotes,plannedPeople:workflow.render.crowdCount,requestNote:workflow.render.requestNote,
    captures:copy(workflow.render.captures),importedResults:copy(workflow.render.results||[]),importPrompt:workflow.render.importPrompt||'',constraints:['Keep the supplied architectural shell, windows, columns and floor levels unchanged.',
      'Keep every artwork, position, scale, mounting and side opening tied to the current model. Do not invent or replace artworks.',
      'Preserve the confirmed project-specific forms, materials, artwork pairings and spatial relationships.',
      'Report any visual deviation from native model and reference. Label AI images as previews, not measured documentation.']};
}
const ENGLISH_REFERENCE_NOTES={
 '曲面展陈的远近关系':{title:'Curved displays: near and far',source:'借鉴曲面分层与可步入的观看关系；不复制围合墙体，也不把弧形展墙当作大馆原建筑。',keep:'Layered curves and walk-in viewing relationships.',avoid:'Closed enclosures; treating exhibit walls as original architecture.'},
 '透叠材质与光影':{title:'Translucent layers and shadows',source:'借鉴透叠和材质投下的轻盈影子；不复制悬挂纸雕及其作品图像。',keep:'Overlapping translucency and delicate cast shadows.',avoid:'Copying the suspended paper sculpture or its artwork.'},
 '丝网山体的透光触感':{title:'Light passing through mountain scrims',source:'保留轻透织物、山形轮廓与前后叠层；避免商业中庭的巨大体量、云纹和真雾。',keep:'Sheer fabric, mountain contours and front-to-back layers.',avoid:'Oversized mall installations, cloud motifs or real fog.'},
 '山形场景的层次':{title:'Depth between mountain silhouettes',source:'借鉴错位山体的深度；避免节庆装饰、灯笼、月亮与浓艳舞台感。',keep:'Depth created by offset mountain profiles.',avoid:'Festival decoration, lanterns, moons and theatrical colours.'},
 '已讨论的装置造型 · 俯看':{title:'Discussed installation: balcony view',source:'重点参考不规则细黑山形边、蓝灰淡桃透纱、米白实板和前后错位。参考图是AI概念，不是建筑测绘依据；实际位置受当前柱网与净高约束。',keep:'Fine irregular black crests, blue-grey/peach scrims and ivory boards.',avoid:'Using an AI concept as a building survey; ignoring columns or height.'},
 '已讨论的装置造型 · 平视':{title:'Discussed installation: eye-level view',source:'保留开敞中央路径、低山结合座椅、两侧高低叠层及原作观看面；不把参考里的作品替换或虚构作品数量。',keep:'Open central path, low ridge/seat and staggered viewing layers.',avoid:'Inventing artworks or changing the original works in the reference.'}
};
const KNOWN_ENGLISH_SUMMARY_SOURCE='本次对话归纳的可编辑意向草稿，等待用户确认：\n1. 细黑色不规则山形边包裹透纱，避免规则圆笼、粗壮护栏和同心套圈。\n2. 蓝灰、淡桃的水墨叠色与丝网织纹；层与层之间可透见后方，保持轻盈。\n3. 米白实板承载原作；纱层前后错位，中央路径保持开敞，低山与座椅组合。\n4. 远观为三维山水，步入后近观完整作品。R1／R3／R4 分配3／3／2件，R2仅低山与座椅。\n5. 历史建筑不改墙；独立可逆支撑。实测不足、荷载、照度、授权与最终离场门继续待核。';
const KNOWN_ENGLISH_SUMMARY=[
 'Fine irregular black mountain crests frame sheer fabric; no circular cages, heavy rails or concentric rings.',
 'Blue-grey and pale peach ink washes overlap on visible silk weave; later layers remain visible.',
 'Ivory boards carry original works. Offset scrims, an open central path and a low ridge/seat create depth.',
 'A three-dimensional landscape from above; complete artworks at close range. R1 / R3 / R4 hold 3 / 3 / 2 works; R2 is the low ridge and seat.',
 'Keep the historic building unchanged with independent reversible supports. Survey, loads, lighting, permissions and final exit remain unresolved.'
];
const englishText=(value,fallback='English translation pending; return to the source editor to review.')=>/^[\x00-\x7f]*$/.test(value||'')?value||'Not yet written.':fallback;
export function renderEnglishDesignReview(scene){
 const w=scene.space.designWorkflow||createDesignWorkflow(),ready=designReadiness(scene),summary=w.summary===KNOWN_ENGLISH_SUMMARY_SOURCE?KNOWN_ENGLISH_SUMMARY:[englishText(w.summary)],views={eye:'Eye level',balcony:'Balcony',axon:'Axonometric',top:'Plan'};
 return `<section class="english-design-review" data-english-design-review><span class="eyebrow">4D CURATOR / EDITABLE DESIGN WORKFLOW</span><h2>From references to an inhabitable exhibition.</h2><p class="en-review-subtitle">Read-only English review of the current project. Original-language inputs stay unchanged. This view neither confirms decisions nor executes AI.</p><ol class="en-workflow-strip">${['Reference input','Human confirmation','Spatial translation','Actual 3D placement','Technical review','Multi-view output'].map((title,index)=>`<li><b>0${index+1}</b><span>${title}</span></li>`).join('')}</ol><div class="en-workflow-layout"><section><h3>01 / Reference board <span>${w.references.length} supplied images</span></h3><p class="en-small-note">English Keep / Avoid notes translate the saved user annotations — not automatic image analysis.</p><div class="en-reference-grid">${w.references.map((r,index)=>{const known=ENGLISH_REFERENCE_NOTES[r.title],exact=known?.source===r.notes,title=known?.title||englishText(r.title,'Reference '+(index+1));return `<article><img src="${esc(r.url)}" alt="${esc(title)}"><h4>${esc(title)}</h4><p><b>Keep:</b> ${esc(exact?known.keep:englishText(r.notes,'Translation pending for this updated annotation.'))}</p><p><b>Avoid:</b> ${esc(exact?known.avoid:'Not separately translated; review the source editor.')}</p><small>${r.source?`<a href="${esc(r.source)}" target="_blank" rel="noopener">Source link</a>`:'User-supplied reference · reproduction permission unconfirmed'}</small></article>`;}).join('')}</div></section><aside><section class="en-brief-panel"><h3>02 / Intended feel</h3><p class="en-confirmation ${ready.confirmed?'confirmed':''}">${ready.confirmed?'Human-confirmed current brief':'Awaiting human confirmation'}</p><ol>${summary.map(line=>`<li>${esc(line)}</li>`).join('')}</ol><p class="en-small-note">Editable in the source workflow. Automatic image understanding is not connected.</p></section><section class="en-brief-panel"><h3>03–04 / Translation into the actual model</h3><p><b>${{'installation':'Walk-in installation','display-group':'Display-table group','atmosphere':'Immersive atmosphere'}[w.transformation.kind]}</b> · target height ${w.transformation.maxHeight.toFixed(2)} m</p><p>${scene.space.scenography?.modules.length||0} installation modules · ${scene.space.layoutDraft?.placements.length||0} display units. Artwork scale and building geometry remain model constraints.</p><p class="en-confirmation">${ready.placed?'Current model reviewed':'Current model review pending'}</p></section><section class="en-brief-panel"><h3>05–06 / Review before rendering</h3><div class="en-check-list">${[['lighting','Lighting / materials'],['dimensions','Dimensions / installation'],['flow','Viewing / circulation'],['crowd','Crowd assumptions']].map(([key,label])=>`<p><span>${label}</span><b>${{pending:'Pending',reviewed:'Study reviewed','needs-review':'Unresolved conditions recorded'}[w.checks[key].status]}</b></p>`).join('')}</div><p><b>Selected views:</b> ${w.render.views.map(id=>views[id]).join(' + ')||'None selected'}</p><p class="en-small-note">Native model captures → exported render brief → externally produced previews. AI execution, photometric lighting and crowd simulation are not connected.</p></section></aside></div></section>`;
}
export function showEnglishReview(markup,kind='workflow'){
 document.querySelector('[data-english-review-dialog]')?.close();const dialog=document.createElement('dialog');dialog.className='english-review-dialog';dialog.dataset.englishReviewDialog=kind;
 dialog.innerHTML=`<div class="en-review-toolbar"><span><b>4D CURATOR</b> / Read-only English review</span><div class="btn-row"><button class="btn small" data-export-english-review>Export review PNG · 3×</button><button class="btn small" data-close-english-review>Close review ×</button></div></div><p class="en-export-status" role="status" hidden></p>${markup}`;
 document.body.append(dialog);dialog.querySelector('[data-close-english-review]').addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.querySelector('[data-export-english-review]').addEventListener('click',async event=>{
   const button=event.currentTarget,status=dialog.querySelector('.en-export-status');button.disabled=true;status.hidden=false;status.textContent='Exporting the actual review DOM at 3×. Images stay on this computer.';
   try{const result=await exportActualReviewPng(dialog.querySelector('.english-registry-review,.english-design-review'),3);status.textContent=`Actual DOM exported: ${result.width} × ${result.height} px. No AI rendering or project changes.`;
     const preview=document.createElement('dialog');preview.className='english-export-preview';preview.dataset.englishExportPreview=kind;preview.innerHTML=`<header><div><b>Actual review DOM · PNG export</b><p>${result.width} × ${result.height} px · 3× · local-only</p></div><div class="btn-row"><a class="btn primary" data-english-export-download download="4D-Curator-${kind}-English-review-3x.png">Download PNG</a><button class="btn small" data-close-export-preview>Back to review ×</button></div></header><img data-english-export-image alt="High-resolution PNG of the actual English ${kind} review">`;
     preview.querySelector('[data-english-export-image]').src=result.dataUrl;preview.querySelector('[data-english-export-download]').href=result.dataUrl;preview.querySelector('[data-close-export-preview]').addEventListener('click',()=>preview.close());preview.addEventListener('close',()=>preview.remove(),{once:true});document.body.append(preview);preview.showModal();
   }catch(error){status.textContent=`PNG export was blocked by this browser: ${error.message}. The live review remains available; use a browser screenshot as fallback.`;status.classList.add('error');}
   finally{button.disabled=false;}
 });dialog.showModal();
}
function blobDataUrl(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('A local image could not be embedded.'));reader.readAsDataURL(blob);});}
export async function exportActualReviewPng(element,scale=3){
 if(!element?.isConnected)throw Error('Open the actual review before exporting.');
 await document.fonts?.ready;
 await Promise.all([...element.querySelectorAll('img')].map(img=>img.decode?.().catch(()=>{})));
 const rect=element.getBoundingClientRect(),width=Math.ceil(rect.width),height=Math.ceil(Math.max(rect.height,element.scrollHeight));
 if(!width||!height||width*height*scale*scale>80000000)throw Error('This view is too large; use a smaller window or fewer results.');
 const cloned=element.cloneNode(true),originals=[element,...element.querySelectorAll('*')],copies=[cloned,...cloned.querySelectorAll('*')];
 for(let index=0;index<originals.length;index++){
   const source=originals[index],target=copies[index],style=getComputedStyle(source);let css='';
   for(const property of style)css+=`${property}:${style.getPropertyValue(property)};`;target.setAttribute('style',css);
   if(source instanceof HTMLImageElement){
     const src=source.currentSrc||source.src,url=new URL(src,location.href);if(url.protocol!=='data:'&&url.origin!==location.origin)throw Error('Only same-origin local images can be exported.');
     const response=await fetch(src);if(!response.ok)throw Error('A local reference image is unavailable.');target.src=await blobDataUrl(await response.blob());target.removeAttribute('srcset');target.loading='eager';
   }
 }
 cloned.style.width=width+'px';cloned.style.height=height+'px';cloned.style.margin='0';cloned.style.boxSizing='border-box';cloned.style.background='#f8f7f1';
 const xml=new XMLSerializer().serializeToString(cloned),svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${width}px;height:${height}px;background:#f8f7f1">${xml}</div></foreignObject></svg>`;
 const image=new Image();image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);await image.decode();
 const canvas=document.createElement('canvas');canvas.width=width*scale;canvas.height=height*scale;const context=canvas.getContext('2d');if(!context)throw Error('Canvas export is unavailable.');context.fillStyle='#f8f7f1';context.fillRect(0,0,canvas.width,canvas.height);context.scale(scale,scale);context.drawImage(image,0,0,width,height);
 const dataUrl=canvas.toDataURL('image/png');if(!dataUrl.startsWith('data:image/png;base64,'))throw Error('This browser did not produce a PNG.');return{dataUrl,width:canvas.width,height:canvas.height,sourceWidth:width,sourceHeight:height};
}
function download(value,name,type='application/json') {
  const url=URL.createObjectURL(value instanceof Blob?value:new Blob([typeof value==='string'?value:JSON.stringify(value,null,2)],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function mountDesignWorkflow(root,{getScene,onChange=()=>{},uploadFile,onError=()=>{},onFocusModel=()=>{},captureView,isBusy=()=>false}={}) {
  let disposed=false,busy=false,focused=false;
  const w=()=>getScene().space.designWorkflow || (getScene().space.designWorkflow=createDesignWorkflow());
  const changed=()=>{onChange();syncGates();};
  const read=()=>getScene().space.designWorkflow || createDesignWorkflow();
  function syncGates(){if(disposed)return;const ready=designReadiness(getScene());
    root.querySelectorAll('[data-requires-brief]').forEach(el=>el.disabled=!ready.confirmed);
    root.querySelectorAll('[data-requires-placement]').forEach(el=>el.disabled=!ready.placed);
    root.querySelectorAll('[data-requires-render]').forEach(el=>el.disabled=!ready.canPrepare);
    const badges={brief:ready.confirmed?'已确认当前意向':'待确认／输入变化后须重确认',placement:ready.placed?'已人工复核当前模型':'待复核当前实际模型',render:ready.canPrepare?'可以准备渲染请求':'完成前置复核后再准备'};
    for(const [key,value]of Object.entries(badges)){const badge=root.querySelector(`[data-dw-status="${key}"]`);if(badge)badge.textContent=value;}
    const result=root.querySelector('.dw-result'),v=read();if(result)result.textContent=v.render.status==='prepared'?`${ready.canPrepare?'已准备请求':'旧请求已失效，需重新复核并准备'} · ${v.render.preparedAt} · AI未执行`:'';
  }
  function render(){if(disposed)return;const scene=getScene(),v=read(),placed=scene.space.layoutDraft?.placements.length||0;
    root.innerHTML=`<section class="design-workflow" aria-label="Editable spatial design workflow"><header><div class="dw-focus-heading"><span class="eyebrow">REFERENCE → CONFIRM → MODEL → REVIEW → RENDER</span><div class="btn-row"><button class="btn small" data-dw-action="english-review">English review ↗</button><button class="btn small" data-dw-action="focus-workflow">${focused?'× 收起设计工作流':'展开设计工作流 ⛶'}</button></div></div><h3>把设计沟通变成可编辑的工作流</h3><p>先明确想要的感觉，再组织展品与装置。每一步可返回修改；改变参考或实际模型会使后续确认失效。修改随项目的 <b>Save draft</b> 保存。</p></header><ol class="dw-step-strip">${['参考输入','确认意向','转化设计','实际布置','复核条件','多视角输出'].map((title,index)=>`<li><button data-dw-action="jump-step" data-dw-jump="${index}">${title}</button></li>`).join('')}</ol>
      <details open><summary><b>01</b> 参考输入 · 优先提供图片</summary><p>每张图写明“喜欢什么／不要什么”。上传的设计参考不改变建筑测绘依据；没有图可直接用文字。</p><div class="dw-reference-grid">${v.references.map(r=>`<article class="dw-reference"><img src="${esc(r.url)}" alt="${esc(r.title)}"><label class="field">标题<input data-dw-ref="${esc(r.id)}" data-dw-key="title" maxlength="180" value="${esc(r.title)}"></label><label class="field">保留／避免的特征<textarea data-dw-ref="${esc(r.id)}" data-dw-key="notes" maxlength="2000" rows="3">${esc(r.notes)}</textarea></label><button class="btn small" data-dw-action="remove-reference" data-id="${esc(r.id)}">移除此参考</button></article>`).join('')}</div><div class="dw-input-row"><label class="field">添加设计参考图<input type="file" data-dw-upload accept="image/png,image/jpeg,image/webp" multiple></label><label class="field">或使用项目已有参考<select data-dw-existing><option value="">选择一张图…</option>${scene.space.references.filter(r=>!v.references.some(vr=>vr.referenceId===r.id)).map(r=>`<option value="${esc(r.id)}">${esc(r.title)}</option>`).join('')}</select></label></div><label class="field">没有图片／补充文字<textarea data-dw-field="textBrief" maxlength="4000" rows="3" placeholder="例如：长卷式展墙、儿童视线、双城作品配对、章节色彩和互动；说明保留与避免的设计元素。">${esc(v.textBrief)}</textarea></label></details>
      <details open><summary><b>02</b> 汇总想要的感觉 · 人工确认门槛</summary><p class="dw-notice">自动图像分析尚未接入。下方草稿只整理你的图片标注和文字，不会声称平台已识别图片。</p><button class="btn small" data-dw-action="draft-summary">从我的标注整理草稿</button><label class="field">可编辑的设计意向<textarea data-dw-field="summary" maxlength="6000" rows="5">${esc(v.summary)}</textarea></label><div class="btn-row"><button class="btn primary small" data-dw-action="confirm-brief">我确认当前意向</button><span class="pill" data-dw-status="brief"></span></div></details>
      <details open><summary><b>03</b> 装置／组合展台／沉浸氛围转化</summary><fieldset data-dw-transform><legend>设计参数是设计任务书，不会自动改动模型</legend><label class="field">转化类型<select data-dw-transform-key="kind" data-requires-brief>${[['installation','步入式装置'],['display-group','组合展台'],['atmosphere','沉浸式氛围']].map(([id,label])=>`<option value="${id}" ${v.transformation.kind===id?'selected':''}>${label}</option>`).join('')}</select></label><div class="dw-input-row"><label class="field">材料与触感<textarea data-dw-transform-key="materials" data-requires-brief maxlength="3000" rows="3">${esc(v.transformation.materials)}</textarea></label><label class="field">造型、弧度、层叠关系<textarea data-dw-transform-key="geometry" data-requires-brief maxlength="3000" rows="3">${esc(v.transformation.geometry)}</textarea></label></div><label class="field">布置与实施要求<textarea data-dw-transform-key="placementNotes" data-requires-brief maxlength="3000" rows="3">${esc(v.transformation.placementNotes)}</textarea></label><label class="field">目标最高点 · m<input type="number" min=".5" max="7" step=".05" data-dw-transform-key="maxHeight" data-requires-brief value="${v.transformation.maxHeight}"></label></fieldset></details>
      <details open><summary><b>04</b> 回到实际空间 · 再确认当前布置</summary><p>当前模型包含 ${placed} 个展示单元、${scene.space.scenography?.modules.length||0} 组装置${scene.space.temporaryExhibition?`、${scene.space.temporaryExhibition.walls.length}组临展墙和${scene.space.temporaryExhibition.stations.length}个互动／休息单元`: ''}。使用上方真实3D和下方定位表编辑展品、装置坐标；此处不以AI图片替代模型。</p><div class="btn-row"><button class="btn small" data-dw-action="focus-model">查看／编辑实际模型 ↑</button><button class="btn small" data-dw-action="confirm-placement" data-requires-brief>我已复核当前布置</button><span class="pill" data-dw-status="placement"></span></div><p>建筑、展品尺寸、装置位置或设计参数改变后，必须重新复核。</p></details>
      <details><summary><b>05</b> 灯光、尺寸、人流 · 逐项记录检查结论</summary><p class="dw-notice">原生模型有展示光照和几何避障，不等于真实光照、人流仿真或消防审批。下列是用户复核记录；“待现场核实”不会伪装为通过。</p><div class="dw-check-grid">${Object.entries(DESIGN_CHECKS).map(([key,label])=>`<label class="field"><b>${label}</b><select data-dw-check="${key}" data-dw-check-field="status" data-requires-placement>${[['pending','尚未记录'],['reviewed','已复核研究模型'],['needs-review','已记录待核条件']].map(([id,title])=>`<option value="${id}" ${v.checks[key].status===id?'selected':''}>${title}</option>`).join('')}</select><textarea data-dw-check="${key}" data-dw-check-field="notes" data-requires-placement maxlength="2000" rows="3" placeholder="记录依据、结论与仍未解决的条件">${esc(v.checks[key].notes)}</textarea></label>`).join('')}</div></details>
      <details open><summary><b>06</b> 选择视角 · 原生模型快照与AI渲染请求</summary><p>先保存当前实际布置，再指定想要的视角和效果。AI执行引擎未接入；此处能导出真实模型快照及完整渲染任务书，不能冒充已经完成的AI或物理渲染。</p><div class="dw-view-options">${Object.entries(DESIGN_VIEWS).map(([id,label])=>`<label class="check-label"><input type="checkbox" data-dw-view="${id}" ${v.render.views.includes(id)?'checked':''}>${label}</label>`).join('')}</div><div class="dw-input-row"><label class="field">灯光目标与材质备注<textarea data-dw-render="lightingNotes" maxlength="2000" rows="3">${esc(v.render.lightingNotes)}</textarea></label><label class="field">画面内人数 · 构图假设，非容量结论<input type="number" min="0" max="140" step="1" data-dw-render="crowdCount" value="${v.render.crowdCount}"></label></div><label class="field">其他渲染限制<textarea data-dw-render="requestNote" maxlength="3000" rows="3">${esc(v.render.requestNote)}</textarea></label><div class="btn-row"><button class="btn small" data-dw-action="capture" data-requires-placement>保存所选原生视角 PNG</button><button class="btn primary small" data-dw-action="prepare" data-requires-render>准备并导出渲染任务书</button><span class="pill" data-dw-status="render"></span></div><p class="dw-result">${v.render.status==='prepared'?`已准备请求 · ${esc(v.render.preparedAt)} · AI未执行`:''}</p>${v.render.captures.length?`<div class="dw-captures">${v.render.captures.map(c=>`<a href="${esc(c.url)}" target="_blank" rel="noopener"><img src="${esc(c.url)}" alt="${esc(DESIGN_VIEWS[c.view])} 原生模型快照"><span>${esc(DESIGN_VIEWS[c.view])} · ${c.modelFingerprint===modelDesignFingerprint(scene)?'当前模型':'旧版模型，需重拍'}</span></a>`).join('')}</div>`:''}<section class="dw-render-results"><h4>渲染结果与模型对照 · 导入外部结果</h4><p>外部生成后将图片导入，并记录方法与限制。原生模型图和AI辅助预览必须区分；模型变化后旧结果会被标记。</p><div class="dw-input-row"><label class="field">导入结果的方法<select data-dw-result-method><option value="ai-assisted">AI辅助预览 · 非物理模拟</option><option value="native">原生模型图 · 用户导入</option></select></label><label class="field">结果视角<select data-dw-result-view>${Object.entries(DESIGN_VIEWS).map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select></label></div><label class="field">外部提示词／方法记录<textarea data-dw-render="importPrompt" maxlength="5000" rows="3">${esc(v.render.importPrompt||'')}</textarea></label><label class="field">导入结果图片<input type="file" data-dw-result-upload accept="image/png,image/jpeg,image/webp" multiple></label><div class="dw-captures">${(v.render.results||[]).map(r=>`<article><a href="${esc(r.url)}" target="_blank" rel="noopener"><img src="${esc(r.url)}" alt="${esc(r.title)}"><b>${esc(r.title)}</b></a><p><b>${r.method==='ai-assisted'?'AI辅助预览 · 非物理模拟':'原生模型图 · 用户导入'}</b><br>${esc(DESIGN_VIEWS[r.view])} · ${r.sourceModelFingerprint===modelDesignFingerprint(scene)?'对应当前模型记录':'旧版／来源模型待核'}<br>${esc(r.notice)}</p><button class="btn small" data-dw-action="remove-result" data-id="${esc(r.id)}">移除此结果</button></article>`).join('')}</div></section></details></section>`;syncGates();
  }
  function assertSameDraft(scene){if(disposed||getScene()!==scene)throw Error('项目或草稿已切换；已上传文件没有加入新的项目。请回到原草稿重试。');}
  function setFocus(value){focused=value;root.classList?.toggle?.('design-workflow-focus',focused);const button=root.querySelector('[data-dw-action="focus-workflow"]');if(button)button.textContent=focused?'× 收起设计工作流':'展开设计工作流 ⛶';}
  async function perform(fn){if(busy||isBusy()||disposed)return;busy=true;root.inert=true;try{await fn();}catch(e){onError(e.message);}finally{busy=false;root.inert=false;}}
  const input=event=>{const el=event.target;if(busy||isBusy())return;const value=el.value,v=w();let edited=false;
    if(el.dataset.dwField){v[el.dataset.dwField]=value;edited=true;}
    if(el.dataset.dwRef){const ref=v.references.find(r=>r.id===el.dataset.dwRef);if(ref){ref[el.dataset.dwKey]=value;edited=true;}}
    if(el.dataset.dwTransformKey){v.transformation[el.dataset.dwTransformKey]=el.type==='number'?Number(value):value;edited=true;}
    if(el.dataset.dwCheck){v.checks[el.dataset.dwCheck][el.dataset.dwCheckField]=value;edited=true;}
    if(el.dataset.dwRender){v.render[el.dataset.dwRender]=el.type==='number'?Number(value):value;edited=true;}
    if(edited){v.render.status='draft';changed();}
  };
  const change=event=>{const el=event.target;
    if(el.dataset.dwView){const v=w();v.render.views=el.checked?[...new Set([...v.render.views,el.dataset.dwView])]:v.render.views.filter(id=>id!==el.dataset.dwView);v.render.status='draft';changed();}
    if(el.hasAttribute('data-dw-existing')&&el.value){const ref=getScene().space.references.find(r=>r.id===el.value);if(ref){w().references.push({id:crypto.randomUUID(),title:ref.title,url:ref.url,notes:'',source:ref.source,referenceId:ref.id});changed();render();}}
    if(el.hasAttribute('data-dw-upload'))perform(async()=>{const scene=getScene();for(const file of [...el.files]){if(w().references.length>=16)throw Error('最多16张设计参考。');const url=await uploadFile(file);assertSameDraft(scene);w().references.push({id:crypto.randomUUID(),title:file.name.slice(0,180),url,notes:'',source:''});changed();}render();});
    if(el.hasAttribute('data-dw-result-upload'))perform(async()=>{const scene=getScene(),method=root.querySelector('[data-dw-result-method]').value,view=root.querySelector('[data-dw-result-view]').value;for(const file of [...el.files]){const results=w().render.results||=([]);if(results.length>=16)throw Error('最多16张结果图。');const url=await uploadFile(file);assertSameDraft(scene);results.push({id:crypto.randomUUID(),title:file.name.slice(0,180),url,view,method,notice:'用户导入；未验证与模型完全一致。AI预览不替代实体尺寸、真实灯光或人流仿真。',sourceModelFingerprint:modelDesignFingerprint(getScene())});changed();}render();});
  };
  const click=event=>{const button=event.target.closest('[data-dw-action]');if(!button||button.disabled)return;
    if(button.dataset.dwAction==='focus-workflow'){setFocus(!focused);return;}
    if(button.dataset.dwAction==='english-review'){showEnglishReview(renderEnglishDesignReview(getScene()),'workflow');return;}
    if(button.dataset.dwAction==='jump-step'){const step=root.querySelectorAll('.design-workflow > details')[Number(button.dataset.dwJump)];if(step){step.open=true;step.scrollIntoView({block:'start',behavior:'smooth'});}return;}
    perform(async()=>{const v=w(),action=button.dataset.dwAction;
    if(action==='remove-reference'){v.references=v.references.filter(r=>r.id!==button.dataset.id);changed();render();}
    if(action==='remove-result'){v.render.results=(v.render.results||[]).filter(r=>r.id!==button.dataset.id);changed();render();}
    if(action==='draft-summary'){if(!v.references.length&&!v.textBrief.trim())throw Error('请先提供参考图或文字描述。');if(v.summary.trim()&&!confirm('用当前标注重新整理草稿？现有意向文字将被替换。'))return;v.summary=draftDesignSummary(v);changed();render();}
    if(action==='confirm-brief'){if(!designReadiness(getScene()).hasInput||!v.summary.trim())throw Error('请先填写参考／文字输入与设计意向。');v.confirmedFingerprint=designInputFingerprint(v);v.confirmedAt=new Date().toISOString();changed();}
    if(action==='focus-model'){setFocus(false);onFocusModel();}
    if(action==='confirm-placement'){if(!designReadiness(getScene()).confirmed||!getScene().space.layoutDraft?.placements.length)throw Error('请先确认意向，并在实际模型中放入作品。');const next=modelDesignFingerprint(getScene());if(v.placementReview.fingerprint!==next)for(const check of Object.values(v.checks))check.status='pending';v.placementReview={fingerprint:next,confirmedAt:new Date().toISOString()};changed();render();}
    if(action==='capture'){const scene=getScene();if(!designReadiness(scene).placed)throw Error('请先复核当前实际模型。');if(!v.render.views.length)throw Error('请选择至少一个视角。');if(!captureView)throw Error('当前模型尚未就绪。');for(const view of v.render.views){const result=await captureView(view);assertSameDraft(scene);const file=new File([await (await fetch(result.dataUrl)).blob()],`native-${view}.png`,{type:'image/png'});const url=await uploadFile(file);assertSameDraft(scene);v.render.captures=v.render.captures.filter(c=>c.view!==view);v.render.captures.push({id:crypto.randomUUID(),view,url,capturedAt:new Date().toISOString(),modelFingerprint:modelDesignFingerprint(getScene())});changed();download(file,`4D-native-${view}.png`,'image/png');}render();}
    if(action==='prepare'){if(!v.render.views.length)throw Error('请选择至少一个渲染视角。');const brief=buildDesignRenderBrief(getScene());v.render.status='prepared';v.render.preparedAt=brief.createdAt;changed();download(brief,'4D-Curator-render-request.json');render();}
  });};
  const keydown=event=>{if(event.key==='Escape'&&focused){event.preventDefault();setFocus(false);}};
  root.addEventListener('input',input);root.addEventListener('change',change);root.addEventListener('click',click);root.addEventListener('keydown',keydown);render();
  return {refresh:render,sync:syncGates,dispose(){disposed=true;root.classList?.remove?.('design-workflow-focus');root.removeEventListener('input',input);root.removeEventListener('change',change);root.removeEventListener('click',click);root.removeEventListener('keydown',keydown);}};
}
