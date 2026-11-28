import {exhibitionFlowPaths,flowArrows} from './temporary-exhibition.js';
import {buildDuplexGeometry} from './model-geometry.js';
import {mountainDesign,seatOutline} from './walkin-design.js';
import {getExhibitionRegistry} from './exhibition-registry.js';
import {buildInstallationPaths} from './installation-paths.js';

const list=v=>Array.isArray(v)?v:[];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=n=>Number(n.toFixed(4));
const colors={looking:'#35796f',feeling:'#bd7645',entering:'#626a9d',note:'#9a793e'};

function wallSegments(wall){
 const dx=wall.to[0]-wall.from[0],dz=wall.to[1]-wall.from[1],length=Math.hypot(dx,dz),cuts=[];let previous=0;
 for(const opening of list(wall.openings).filter(o=>o.kind==='door').sort((a,b)=>a.from-b.from)){
  if(opening.from>previous)cuts.push([previous,opening.from]);previous=Math.max(previous,opening.to);
 }
 if(previous<length)cuts.push([previous,length]);
 return cuts.map(([a,b])=>({from:{x:wall.from[0]+dx*a/length,z:wall.from[1]+dz*a/length},to:{x:wall.from[0]+dx*b/length,z:wall.from[1]+dz*b/length},thickness:wall.thickness,uncertain:Boolean(wall.uncertain),id:wall.id}));
}

// Shared, DOM-free geometry consumed by both the web SVG and native PowerPoint
// shapes. All coordinates remain in the actual scene's assumed metre system.
export function buildPlacementPlanData(scene){
 const geometry=buildDuplexGeometry(scene?.space?.parameters),registry=getExhibitionRegistry(scene),paths=buildInstallationPaths(scene);
 const hasCurvedWalls=scene.space.temporaryExhibition?.enabled&&scene.space.temporaryExhibition.walls.some(w=>w.curve);
 const byPlacement=new Map(registry.items.map(i=>[i.placementId,i]));
 const mountain=registry.items.some(i=>['looking','feeling','entering'].includes(i.theme));
 const floors=['lg1','lg2'].map(id=>({id,title:mountain?(id==='lg1'?'LG1/F · Looking / 前言':'LG2/F · Feeling → Entering → 结语'):(id==='lg1'?'LG1/F · 上层':'LG2/F · 下层'),
  slabs:geometry.slabs.filter(s=>s.floor===id).map(s=>({id:s.id,rect:s.rect,holes:s.holes,status:s.status})),
  walls:geometry.walls.filter(w=>w.floor===id).flatMap(wallSegments),
  columns:geometry.columns.map(c=>({x:c.x,z:c.z,size:id==='lg2'?(c.plinthSize||c.size):c.size})),
  void:id==='lg1'?geometry.void:null,
  markers:registry.items.filter(i=>i.placed&&i.floorId===id).map(i=>{
   const a=i.mount.rotation*Math.PI/180,offset=.8;
   return {label:i.label,number:i.number,objectId:i.objectId,placementId:i.placementId,theme:i.theme,color:i.color,title:i.title,zone:i.zone,moduleId:i.moduleId,bayLabel:i.bayLabel,
    x:i.mount.x,z:i.mount.z,rotation:i.mount.rotation,width:i.placement.width,depth:i.placement.depth,
    labelX:hasCurvedWalls&&id==='lg2'?i.mount.x:i.mount.x+Math.sin(a)*offset,labelZ:i.mount.z+Math.cos(a)*offset};
  }),
  notes:paths.annotations.filter(a=>a.floorId===id).map(a=>({...a,label:registry.notes.find(n=>n.nodeId===a.nodeId)?.label||(a.role==='intro'?'P0':'P1')})),
  routes:paths.segments.filter(s=>s.floorId===id).map(s=>({...s,toLabel:byPlacement.get(s.toPlacementId)?.label||'P1',theme:byPlacement.get(s.toPlacementId)?.theme||'note',color:byPlacement.get(s.toPlacementId)?.color||colors.note})),
  installations:[],
  temporaryWalls:id==='lg2'&&scene.space.temporaryExhibition?.enabled?scene.space.temporaryExhibition.walls:[],
  temporaryStations:id==='lg2'&&scene.space.temporaryExhibition?.enabled?scene.space.temporaryExhibition.stations:[],
 }));
 const lower=floors.find(f=>f.id==='lg2');
 if(scene.space.temporaryExhibition?.enabled)lower.routes=exhibitionFlowPaths(scene.space.temporaryExhibition,scene.space.parameters).map(r=>({...r,toLabel:r.id}));lower.title=scene.space.temporaryExhibition?.enabled?'LG2/F · 单层五空间展览':lower.title;
 if(scene?.space?.scenography?.enabled)for(const module of list(scene.space.scenography.modules)){
  const d=mountainDesign(module),a=(module.rotation||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),world=p=>({x:module.x+c*p.x+s*p.z,z:module.z-s*p.x+c*p.z,base:p.base||0});
  lower.installations.push({id:module.id,kind:module.kind,x:module.x,z:module.z,
   solid:d.solid.map(world),scrims:d.scrims.map(path=>path.map(world)),inserts:list(d.inserts).map(path=>path.map(world)),seat:d.seat?seatOutline(d.seat).map(world):null,
   access:d.access,artworkIds:module.artworkIds});
 }
 return {mountain,bounds:geometry.bounds,units:'assumed metres',floors,registry,transitions:paths.transitions,unrouted:paths.unrouted,routeStats:paths.stats,
  notice:mountain?'当前模型同源布展提案 · 尺寸 / 柱网 / 门位 / 电梯登记待核；弧线仅在现有避障检查通过处圆滑。跨层不是连续步行线，最终出口未确认。':scene.space.temporaryExhibition?.enabled?'临展墙与互动台为手动设计提案 · 中心线避障不等于容量、无障碍或疏散审核；到达点与最终出口未确认。':'作品占位提案 · 建筑部分校准，非完整测绘；五空间边界、观众路线、容量与入口出口待验证。最终出口未确认。',
  source:'Actual scene → selected sequence → W registry → mounted bay transforms → checked viewing route.'};
}

function routeD(commands,map){
 return list(commands).map(q=>{const p=map(q);return q.type==='Q'?`Q ${map({x:q.cx,z:q.cz}).x} ${map({x:q.cx,z:q.cz}).y} ${p.x} ${p.y}`:`${q.type} ${p.x} ${p.y}`;}).join(' ');
}
function pointsD(points,map,close=false){return list(points).map((p,i)=>{const q=map(p);return `${i?'L':'M'} ${q.x} ${q.y}`;}).join(' ')+(close?' Z':'');}

export function placementPlanSvg(scene,{width=1440,height=1010,includeLegend=true,floorOnly=null}={}){
 const data=buildPlacementPlanData(scene),panels=data.floors.filter(f=>!floorOnly||f.id===floorOnly),rects=panels.flatMap(f=>f.slabs.map(s=>s.rect)),b=floorOnly?{x0:Math.min(...rects.map(r=>r.x0)),z0:Math.min(...rects.map(r=>r.z0)),x1:Math.max(...rects.map(r=>r.x1)),z1:Math.max(...rects.map(r=>r.z1))}:data.bounds,gap=50,pad=38,panelW=(width-pad*2-gap*(panels.length-1))/panels.length;
 const scale=Math.min((panelW-44)/(b.x1-b.x0),(height-360)/(b.z1-b.z0)),floorH=(b.z1-b.z0)*scale;
 const body=panels.map((f,index)=>{
  const left=pad+index*(panelW+gap),top=98,map=p=>({x:num(left+22+(p.x-b.x0)*scale),y:num(top+(p.z-b.z0)*scale)});
  const rect=r=>{const p=map({x:r.x0,z:r.z0});return `x="${p.x}" y="${p.y}" width="${num((r.x1-r.x0)*scale)}" height="${num((r.z1-r.z0)*scale)}"`;};
  const slabs=f.slabs.map(s=>`<rect ${rect(s.rect)} fill="${s.id.includes('assumption')?'url(#planAssumption)':'#ecebe4'}" stroke="#cecec3" stroke-width="1"/>${s.holes.map(h=>`<rect ${rect(h)} fill="url(#planVoid)" stroke="#a7a89e" stroke-width="1.2"/>`).join('')}`).join('');
  const walls=f.walls.map(w=>{const a=map(w.from),b=map(w.to);return `<path d="M${a.x},${a.y} L${b.x},${b.y}" fill="none" stroke="${w.uncertain?'#aaa58e':'#73796f'}" stroke-width="${num(Math.max(2.5,w.thickness*scale))}"${w.uncertain?' stroke-dasharray="6 4"':''}/>`;}).join('');
  const columns=f.columns.map(c=>{const p=map(c);return `<rect x="${num(p.x-c.size*scale/2)}" y="${num(p.y-c.size*scale/2)}" width="${num(c.size*scale)}" height="${num(c.size*scale)}" fill="#a5a99e"/>`;}).join('');
  const modules=f.installations.map(m=>`<g data-plan-module="${esc(m.id)}"><path d="${pointsD(m.solid,map)}" fill="none" stroke="#a89d88" stroke-width="4"/>${m.scrims.map(p=>`<path d="${pointsD(p,map)}" fill="none" stroke="#b3b4a5" stroke-width="1.5"/>`).join('')}${m.inserts.map(p=>`<path d="${pointsD(p,map)}" fill="none" stroke="#a89d88" stroke-width="3"/>`).join('')}${m.seat?`<path d="${pointsD(m.seat,map,true)}" fill="#777a69"/>`:''}</g>`).join('');
  const rectangle=(c,fill)=>{const a=c.rotation*Math.PI/180,co=Math.cos(a),si=Math.sin(a),points=[[-c.width/2,-c.depth/2],[c.width/2,-c.depth/2],[c.width/2,c.depth/2],[-c.width/2,c.depth/2]].map(([x,z])=>({x:c.x+co*x+si*z,z:c.z-si*x+co*z}));return `<path d="${pointsD(points,map,true)}" fill="${fill}" stroke="#657F8D" stroke-width="1.2"/>`;};
  let temporary=f.temporaryWalls.map(w=>{
   const q=map(w);
   const wall=w.curve?`<path d="${pointsD(w.curve,map)}" fill="none" stroke="${w.accent}" stroke-width="${num(w.depth*scale)}" stroke-linecap="round" stroke-linejoin="round"/>`:rectangle(w,w.color);
   return `<g data-temporary-wall="${esc(w.id)}">${wall}<text x="${q.x}" y="${q.y-10}" text-anchor="middle" font-size="10" fill="#44677D">${esc(w.title)}</text></g>`;
  }).join('')+f.temporaryStations.map(t=>{const q=map(t);return `<g>${rectangle(t,t.color)}<text x="${q.x}" y="${q.y-9}" text-anchor="middle" font-size="8" fill="#697B86">${esc(t.title)}</text></g>`;}).join('');
  if(f.id==='lg2'&&scene.space.temporaryExhibition?.photoZone){const t=scene.space.temporaryExhibition,p=t.photoZone,q=map({x:p.x-p.width/2,z:p.z-p.depth/2}),centre=map(p),unused=map({x:18.3,z:11.7}),arrival=map({x:t.route[0].x,z:t.route[0].z});temporary+=`<rect x="${q.x}" y="${q.y}" width="${p.width*scale}" height="${p.depth*scale}" fill="#DDE7EC" fill-opacity=".32" stroke="#6C8EA5" stroke-dasharray="6 4"/><text x="${centre.x}" y="${centre.y}" font-size="13" text-anchor="middle" fill="#34566D">品牌合影停留区</text><text x="${centre.x}" y="${centre.y+18}" font-size="10" text-anchor="middle" fill="#647F8F">与主通道分开 · 站位示意</text><text x="${unused.x}" y="${unused.y}" font-size="13" text-anchor="middle" fill="#919797">H / 东附室 · 不使用</text><circle cx="${arrival.x}" cy="${arrival.y}" r="9" fill="#6C8EA5"/><text x="${arrival.x-12}" y="${arrival.y+20}" font-size="11" text-anchor="end" fill="#34566D">入口／电梯到达侧（示意）</text>${(()=>{const first=map({x:11.65,z:9.1}),end=map(t.route.at(-1));return `<text x="${first.x+12}" y="${first.y-8}" font-size="11" fill="#527D96">先进入第一章 ↑</text><circle cx="${end.x}" cy="${end.y}" r="4" fill="#527D96"/><text x="${end.x+10}" y="${end.y-9}" font-size="10" fill="#527D96">至长卷尾厅</text><text x="${end.x+10}" y="${end.y+7}" font-size="9" fill="#8D8776">离场门待核</text>`;})()}`;}
  const routes=f.routes.map(r=>`<path data-plan-route="${esc(r.toLabel)}" d="${r.commands?.length?routeD(r.commands,map):pointsD(r.points,map)}" fill="none" stroke="${r.color}" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round" opacity=".92" ${r.branch?'stroke-dasharray="7 5"':''} marker-end="url(#planArrow)"/>${r.id?flowArrows(r.points,r.branch?1.2:1.6).map(a=>{const p=map(a),angle=Math.atan2(a.dz,a.dx)*180/Math.PI;return `<path d="M -7 -4 L 3 0 L -7 4" transform="translate(${p.x} ${p.y}) rotate(${angle})" fill="none" stroke="${r.color}" stroke-width="2.5"/>`;}).join(''):''}`).join('');
  const markers=f.markers.map(m=>{const p=map(m),q=map({x:m.labelX,z:m.labelZ}),a=m.rotation*Math.PI/180,h=m.width/2*scale;
   return `<g data-plan-object="${esc(m.objectId)}" data-plan-number="${m.label}"><path d="M ${num(p.x-Math.cos(a)*h)},${num(p.y+Math.sin(a)*h)} L ${num(p.x+Math.cos(a)*h)},${num(p.y-Math.sin(a)*h)}" stroke="${m.color}" stroke-width="4"/><path d="M${p.x},${p.y} L${q.x},${q.y}" stroke="${m.color}" stroke-width="1.1"/><circle cx="${p.x}" cy="${p.y}" r="3" fill="${m.color}"/><rect x="${num(q.x-20)}" y="${num(q.y-11)}" width="40" height="22" rx="11" fill="${m.color}" stroke="#fff" stroke-width="1.5"/><text x="${q.x}" y="${num(q.y+4)}" fill="#fff" font-size="11" font-weight="700" text-anchor="middle">${m.label}</text></g>`;}).join('');
  const notes=f.notes.map(n=>{const p=map(n);return `<circle cx="${p.x}" cy="${p.y}" r="13" fill="#ddc58b" stroke="#fff"/><text x="${p.x}" y="${num(p.y+4)}" font-size="11" font-weight="700" text-anchor="middle" fill="#584825">${esc(n.label)}</text>`;}).join('');
  let voidLabel='';if(f.void){const p=map({x:(f.void.x0+f.void.x1)/2,z:(f.void.z0+f.void.z1)/2});voidLabel=`<text x="${p.x}" y="${p.y}" text-anchor="middle" fill="#a5a69e" font-size="15">挑空 · 非可行走楼板</text>`;}
  const footer=top+floorH+35;
  return `<g><text x="${left+22}" y="65" font-size="22" font-weight="700" fill="#324239">${esc(f.title)}</text>${slabs}${walls}${columns}${modules}${temporary}${voidLabel}${routes}${markers}${notes}<text x="${left+22}" y="${footer}" font-size="12" fill="#656d62">${data.mountain?(f.id==='lg1'?'G / C：前言 ＋ Looking（3单元） · A 长廊为旁路':'E / F：8件唐家偉 · H：1媒体提案 · P1结语方向'):`${f.markers.length} 个示例展示位置 · ${f.temporaryWalls.length} 组临展墙 / ${f.temporaryStations.length} 个互动或休息单元`}</text><text x="${left+22}" y="${footer+21}" font-size="11" fill="#878675">${data.mountain?(f.id==='lg1'?'跨层：乘电梯下行（连接登记与运行待场地核准）':'跨层到达为示意；P1不是已核准出口门位'):scene.space.temporaryExhibition?.enabled?'蓝色实线＋箭头：主流线 ｜ 金色虚线：合影／互动支线；实际门位及最终出口待核':'图中未定义观众路线、入口或出口；作品坐标为提案'}</text></g>`;
 }).join('');
 const legendY=Math.max(750,98+floorH+100),legend=includeLegend?data.registry.themes.map((theme,ti)=>{
  const x=pad+ti*(width-pad*2)/3,y=legendY;return `<g><text x="${x}" y="${y}" font-size="16" font-weight="700" fill="${theme.color}">${esc(theme.title)} · ${theme.count}</text>${theme.items.map((i,j)=>`<text x="${x}" y="${y+23+j*20}" font-size="11.5" fill="#4f584e"><tspan font-weight="700" fill="${theme.color}">${i.label}</tspan> ${esc((i.isInterpretation?'徐冰｜作品介绍与展场照片（非原作）':i.title.split(' · ')[0].split(' / ')[0]))}${i.moduleId?' · '+i.moduleId:''}</text>`).join('')}</g>`;}).join(''):'';
 return `<svg xmlns="http://www.w3.org/2000/svg" data-numbered-plan-svg="true" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Exhibition placement plan with directional checked rounded routes"><title>本轮${data.registry.selectedCount}个展示单元 · W编号与实际3D位置同源</title><defs><pattern id="planVoid" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#fafaf6"/><path d="M0,8 L8,0" stroke="#e9e9df" stroke-width="1"/></pattern><pattern id="planAssumption" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#f6f1e7"/><path d="M0,8 L8,0" stroke="#e1d9c5"/></pattern><marker id="planArrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0,0 L7,3.5 L0,7 Z" fill="#66796a"/></marker></defs><rect width="100%" height="100%" fill="#fffef9"/><g font-family="Arial, PingFang SC, Microsoft YaHei, sans-serif">${body}${legend}<text x="${pad}" y="${height-22}" font-size="11" fill="#827f70">${esc(data.notice)}</text></g></svg>`;
}

export function renderPlacementPlan(scene){
 const r=getExhibitionRegistry(scene);
 return `<section class="numbered-placement-plan" data-numbered-placement-plan><header style="display:flex;align-items:center;justify-content:space-between;gap:12px"><div><h3>Plan ↔ 3D placement · 同源作品编号</h3><p style="font-size:12px;color:#687164">${r.selectedCount} 个展示单元；P0 / P1 为前言和结语。${scene.space.scenography?.enabled?'弧线通过当前模型避障采样后局部圆滑，不跨墙切角。':scene.space.temporaryExhibition?.enabled?'已加入临展墙、互动台与章节观看建议；均为设计提案。':'当前仅显示作品占位，五空间展墙、互动和观众路线待设计。'}</p></div><button type="button" data-download-placement-plan>下载编号平面图 SVG</button></header><div style="overflow:auto;border:1px solid #dddcd1;border-radius:12px">${placementPlanSvg(scene,scene.space.temporaryExhibition?.brand?{floorOnly:'lg2'}:{}).replace('width="1440" height="1010" role=','style="width:100%;height:auto;min-width:780px" role=')}</div><p style="font-size:11px;color:#827a66">${scene.space.scenography?.enabled?'跨层电梯仅为示意连接，不画连续步行线；入口与最终出口门位未核准。':scene.space.temporaryExhibition?.enabled?'五空间全部位于LG2主厅；LG1、H及东附室不布展。到达点和最终离场门位待场地核准。':'当前未定义跨层连接；章节注释不是已落地的展区或通行路线。'}作品授权、装置结构与现场净距仍需复核。</p></section>`;
}

export function downloadPlacementPlan(scene){
 const blob=new Blob([placementPlanSvg(scene)],{type:'image/svg+xml;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='4D-Curator-numbered-plan.svg';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
