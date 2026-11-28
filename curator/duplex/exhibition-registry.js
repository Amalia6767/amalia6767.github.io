import {mountainDesign} from './walkin-design.js';

const list=value=>Array.isArray(value)?value:[];
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const THEMES=[{id:'looking',title:'Looking · 看山',groupId:'shanshui-look',zone:'G / C',color:'#35796f'},
 {id:'feeling',title:'Feeling · 感山',groupId:'shanshui-feel',zone:'E / F',color:'#bd7645'},
 {id:'entering',title:'Entering · 入山',groupId:'shanshui-enter',zone:'H',color:'#626a9d'}];
const normalAngle=a=>((a+180)%360+360)%360-180;

// The mounted bay is authoritative. A saved proxy can become stale after a
// module is translated or turned; identifiers and original sizes do not.
export function resolveExhibitionPlacements(scene){
 const objects=new Map(list(scene?.objects).map(o=>[o.id,o])),mounts=new Map();
 if(scene?.space?.scenography?.enabled)for(const module of list(scene.space.scenography.modules)){
  const design=mountainDesign(module),a=(module.rotation||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  for(const [index,id]of list(module.artworkIds).entries()){
   const bay=design.bays[index],o=objects.get(id);if(!bay||!o)continue;
   const cy=o.modelSpec?.height>1.7?1.27:1.36;
   mounts.set(id,{x:module.x+c*bay.x+s*bay.z,z:module.z-s*bay.x+c*bay.z,
    floorId:'lg2',rotation:normalAngle((module.rotation||0)+bay.rotation*180/Math.PI),
    moduleId:module.id,bayIndex:index,
    bayLabel:index===0?'正面':index===1?'内侧背面':'外向后展位',mountY:cy,
    source:'actual-scenography-bay'});
  }
 }
 return list(scene?.space?.layoutDraft?.placements).map(p=>mounts.has(p.objectId)?{...p,...mounts.get(p.objectId)}:{...p,mountY:objects.get(p.objectId)?.modelSpec?.mountHeight??(p.height||1.5)/2,source:'layout-placement'});
}

export function getExhibitionRegistry(scene){
 const knownGroups=list(scene?.objectGroups),isMountain=list(scene?.objects).some(o=>THEMES.some(t=>t.groupId===o.groupId));
 const palette=scene?.space?.temporaryExhibition?[scene.space.temporaryExhibition.palette.blue,scene.space.temporaryExhibition.palette.yellow,scene.space.temporaryExhibition.palette.orange]:['#35796f','#bd7645','#626a9d','#44779b','#9a793e'];
 const activeThemes=isMountain?THEMES:knownGroups.map((g,i)=>({id:g.id,title:g.title,groupId:g.id,zone:'叙事章节 · 空间范围待定',color:palette[i%palette.length]}));
 const objects=list(scene?.objects),objectMap=new Map(objects.map(o=>[o.id,o]));
 const placements=resolveExhibitionPlacements(scene),placementMap=new Map(placements.map(p=>[p.objectId,p]));
 const canvas=scene?.projectCanvas,nodes=new Map(list(canvas?.nodes).map(n=>[n.id,n]));
 const visiting=list(canvas?.sequences?.visiting),draft=list(scene?.space?.layoutDraft?.encounters);
 const chosen=visiting.length?visiting.map(id=>nodes.get(id)).filter(Boolean):draft.map(e=>e.type==='object'?{...e,objectId:placements.find(p=>p.id===e.placementId)?.objectId,id:e.nodeId}:{...e,id:e.nodeId,body:e.text});
 const items=[],notes=[],encounters=[],seen=new Set(),missing=[];
 for(const [index,node]of chosen.entries()){
  if(node.type==='note'){
   const role=index===0?'intro':index===chosen.length-1?'outro':'note',label=role==='intro'?'P0':role==='outro'?'P1':`P${notes.length+1}`;
   const note={nodeId:node.id,label,title:node.title||'',text:node.body||node.text||'',role};notes.push(note);encounters.push({...note,type:'note'});continue;
  }
  if(node.type!=='object'||seen.has(node.objectId))continue;seen.add(node.objectId);
  const object=objectMap.get(node.objectId),placement=placementMap.get(node.objectId);
  if(!object){missing.push({nodeId:node.id,objectId:node.objectId,reason:'Selected object record is missing.'});continue;}
  const theme=activeThemes.find(t=>t.groupId===object.groupId)||{id:'other',title:'Other · 其他',zone:'待分区',color:'#777777'};
  const number=items.length+1,label=`W${String(number).padStart(2,'0')}`,mounted=Boolean(placement)&&!object.hidden;
  const item={number,label,objectId:object.id,nodeId:node.id,placementId:placement?.id||'',title:object.title||'Untitled',artist:object.artist||'',
   theme:theme.id,themeTitle:theme.title,color:theme.color,zone:theme.zone,floorId:placement?.floorId||null,
   kind:object.kind||'artwork',isInterpretation:object.kind==='interpretation',placed:mounted,
   status:!placement?'Selected · not placed':object.hidden?'Hidden · not displayed':object.kind==='interpretation'?'Interpretation material · NOT original':'Artwork display proposal · loan unconfirmed',
   moduleId:placement?.moduleId||'',bayLabel:placement?.bayLabel||'',object,placement:placement||null,mount:placement?{x:placement.x,z:placement.z,y:placement.mountY,rotation:placement.rotation}:null};
  items.push(item);encounters.push({nodeId:node.id,type:'object',title:item.title,placementId:item.placementId,label,objectId:object.id});
 }
 const unselected=objects.filter(o=>!seen.has(o.id)).map(object=>({objectId:object.id,title:object.title,object,reason:'Library candidate · not in selected visiting sequence'}));
 const themes=activeThemes.map(t=>({...t,items:items.filter(i=>i.theme===t.id),count:items.filter(i=>i.theme===t.id).length}));
 if(items.some(i=>i.theme==='other'))themes.push({id:'other',title:'Other · 未分组',zone:'待分区',color:'#777777',items:items.filter(i=>i.theme==='other'),count:items.filter(i=>i.theme==='other').length});
 return {items,notes,encounters,themes,selectedCount:items.length,placedCount:items.filter(i=>i.placed).length,
  artworkCount:items.filter(i=>!i.isInterpretation).length,interpretationCount:items.filter(i=>i.isInterpretation).length,
  libraryCount:objects.length,unselected,unplaced:items.filter(i=>!i.placed),missing,placements,
  notice:'W numbers follow the selected visiting sequence, not the full material library. P0/P1 are curatorial notes. Locations are current model proposals, not approved installations.'};
}

export function renderRegistryCards(scene,{groupByTheme=true,compact=false}={}){
 const r=getExhibitionRegistry(scene),safeImage=url=>typeof url==='string'&&!url.includes('..')&&/^\/curator\/(duplex\/assets\/objects\/|uploads\/)[a-zA-Z0-9_.-]+$/.test(url)?url:'';
 const card=i=>{const image=safeImage(i.object.imageUrl||i.object.assets?.[0]?.url);return `<article class="exhibition-registry-card" data-exhibition-object="${esc(i.objectId)}" data-exhibition-number="${i.label}" style="border:1px solid #deded2;border-radius:10px;padding:10px;background:#fff;min-width:0"><div style="display:flex;justify-content:space-between;gap:8px"><b style="color:${i.color}">${i.label}</b><small>${esc(i.isInterpretation?'解读板 · 非原作':i.placed?'已落位 · 提案':'未落位')}</small></div>${image?`<img src="${esc(image)}" alt="${esc(i.title)}" loading="lazy" style="width:100%;height:${compact?105:150}px;object-fit:contain;background:#f5f3ed;margin:8px 0">`:''}<h4 style="font-size:13px;margin:5px 0;line-height:1.4">${esc(i.title)}</h4><p style="font-size:12px;margin:4px 0;color:#62675e">${esc(i.artist)}</p><p style="font-size:11px;margin:4px 0">${esc(i.floorId?.toUpperCase()||'—')} · ${esc(i.zone)}${i.moduleId?' · '+esc(i.moduleId)+' '+esc(i.bayLabel):''}</p>${compact?'':`<p style="font-size:11px;color:#777;line-height:1.45;margin:4px 0">${esc(i.object.dimensions||'尺寸待核')}</p>`}</article>`;};
 const groups=groupByTheme?r.themes:[{title:'Selected exhibition · 本轮选择',count:r.selectedCount,items:r.items}];
 return `<section class="exhibition-registry" data-exhibition-registry><header><h3 style="margin-bottom:5px">本轮展陈 · ${r.selectedCount} 个展示单元</h3><p style="color:#666;font-size:12px">${r.artworkCount} 件作品提案 ＋ ${r.interpretationCount} 块解读材料；素材库共 ${r.libraryCount} 条。编号与平面图、3D placement 同源。</p></header>${groups.map(g=>`<section><h4>${esc(g.title)} <span style="font-weight:400">(${g.count})</span></h4><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px">${g.items.map(card).join('')}</div></section>`).join('')}<p style="font-size:11px;color:#777">P0 前言 / P1 结语不计入作品数量。${r.unselected.map(i=>esc(i.title)+'：素材库候选，未选入本轮落位。').join(' ')}</p></section>`;
}

const ENGLISH_WORKS=Object.freeze({
 'shanshui-early-spring':['Early Spring','Guo Xi'],
 'interpretation-background-story-7':['Background Story 7 · interpretation','Xu Bing'],
 'shanshui-pure-distance':['Pure Distance of Mountains and Streams','Xia Gui'],
 'shanshui-tongson-landscape':['Landscape','Wesley Tongson'],
 'tongson-heaven-64':['Mountains of Heaven No. 64','Wesley Tongson'],
 'tongson-spiritual-1039':['Spiritual Mountains No. 1039','Wesley Tongson'],
 'tongson-spiritual-909':['Spiritual Mountains No. 909','Wesley Tongson'],
 'tongson-heaven-162':['Mountains of Heaven No. 162','Wesley Tongson'],
 'shanshui-spiritual-mountains-3':['Spiritual Mountains 3','Wesley Tongson'],
 'tongson-heaven-140':['Mountains of Heaven No. 140','Wesley Tongson'],
 'tongson-heaven-161':['Mountains of Heaven No. 161','Wesley Tongson'],
 'shanshui-eternal-landscape':['Eternal Landscape','Yang Yongliang']
});
export function renderEnglishRegistryCards(scene){
 const r=getExhibitionRegistry(scene),themes={looking:'Looking',feeling:'Feeling',entering:'Entering',other:'Other'},bays={'正面':'front','内侧背面':'inner rear','外向后展位':'outward rear'};
 const reviewMarkup=renderEnglishRegistryMarkup(r,themes,bays);
 return reviewMarkup.replace(/\b1 units\b/g,'1 unit');
}
function renderEnglishRegistryMarkup(r,themes,bays){
 return `<section class="english-registry-review" data-english-registry-review><span class="eyebrow">4D CURATOR / SELECTED OBJECTS → SPACE</span><h2>One selection. Every object accounted for.</h2><p class="en-review-subtitle">${r.selectedCount} display units: ${r.artworkCount} artwork proposals + ${r.interpretationCount} interpretation panel · ${r.libraryCount} library records · Display proposals, including illustrative samples; rights and final selections require review.</p><div class="en-theme-counts">${r.themes.map(t=>`<span style="--theme-color:${t.color}"><b>${esc(themes[t.id]||t.title)}</b> ${t.count} units · ${esc(t.zone.replaceAll(' ',''))}</span>`).join('')}</div><div class="en-artwork-grid">${r.items.map(i=>{const [title,artist]=ENGLISH_WORKS[i.objectId]||[/^[\x00-\x7f]*$/.test(i.title)?i.title:'English title pending',/^[\x00-\x7f]*$/.test(i.artist)?i.artist:'Artist translation pending'],image=i.object.imageUrl||i.object.assets?.[0]?.url||'',safeImage=/^\/curator\/(uploads\/[a-f0-9-]+\.(png|jpg|webp)|duplex\/assets\/objects\/[a-zA-Z0-9_.-]+)$/.test(image)?image:'';return `<article class="en-artwork-card" data-english-object="${esc(i.objectId)}"><div class="en-card-top"><b style="color:${i.color}">${i.label}</b><span>${themes[i.theme]||'Other'}</span></div>${safeImage?`<img src="${esc(safeImage)}" alt="${esc(title)}">`:''}<h3 title="${esc(title)}">${esc(title)}</h3><p>${esc(artist)}</p><p class="en-location">${esc(i.floorId?.toUpperCase()||'Unplaced')} ${esc(i.zone.replaceAll(' ',''))}${i.moduleId?' · '+esc(i.moduleId)+' '+esc(bays[i.bayLabel]||'mount'):''}${!i.placed?' · placement pending':''}</p></article>`;}).join('')}</div><p class="en-review-footnote">W numbers match the plan and 3D placement. P0 / P1 = introduction / conclusion, not artworks. ${r.items.some(i=>i.objectId==='interpretation-background-story-7')?'Background Story 7 is interpretation only; its original remains unselected.':'Titles, chapters and materials refer to this project only.'}</p></section>`;
}
