// Documentary assets feed the spatial preview. No image generation or hidden remote loads.
export const EXTRA_OBJECT_ASSET_FILES = Object.freeze([
  'tongson-mountains-of-heaven-64-1997.jpg','tongson-mountains-of-heaven-140-2000.jpg',
  'tongson-mountains-of-heaven-161-2000.jpg','tongson-mountains-of-heaven-162-2001.jpg',
  'tongson-spiritual-mountains-909-2010.jpg','tongson-spiritual-mountains-1039-2011.jpg',
  'background-story-7-construction.jpg','background-story-7-making.jpg',
  ...Array.from({length:26},(_,i)=>`pure-distance-section-${String(i+1).padStart(2,'0')}.webp`)
]);
const root='/curator/duplex/assets/objects/';
const npm='https://digitalarchive.npm.gov.tw/opendata/Pub/Detail/30?dep=P&mode=full';
const cafa='https://www.cafa.edu.cn/st/2011/9014465.htm';
const jigu='https://www.jiguzuo.com/guohua/xia-gui-xi-shan-qing-yuan-tu-juan.html';
const asset=(id,role,file,source,caption,extra={})=>({id,role,url:root+file,source,caption,...extra});
const spec=(kind,width,height,depth,frontAssetId,source,notes,certainty={width:'published',height:'published',depth:'assumed'},extra={})=>({kind,width,height,depth,frontAssetId,backAssetId:'',source,notes,certainty,...extra});
export const RESEARCH_DOSSIERS={
 'shanshui-early-spring':{
  imageUrl:root+'early-spring.jpg',imageCaption:'《早春图》原作数字图像 · 华盛顿大学教学资料；不是示意图或生成图。当前下载446×648，高清正射与装裱背面待补。',
  assets:[asset('early-front','front','early-spring.jpg','https://depts.washington.edu/chinaciv/painting/4pmtguox.jpg','原作正面 · University of Washington, Visual Sourcebook of Chinese Civilization；作品身份及尺寸对照故宫。',{pixelWidth:446,pixelHeight:648})],
  modelSpec:spec('panel',1.081,1.583,.05,'early-front','https://theme.npm.edu.tw/selection/Article.aspx?sNo=04000960','画面108.1×158.3cm来自故宫。5cm支撑厚度、0.65m画面底高和展板为demo假设，不是原装裱尺寸；低分辨率真实图像不能当作印刷母版。',undefined,{displayHeight:2.233}),
  missing:'高清正射、完整装裱外尺寸、背面、安装方式、照度和借展条件。'
 },
 'shanshui-pure-distance':{
  imageUrl:root+'pure-distance.jpg',imageCaption:'《溪山清远》原作局部 · 华盛顿大学；另附全卷公开预览26段（含题跋）。局部不冒充全卷。',
  assets:[asset('scroll-detail','detail','pure-distance.jpg','https://depts.washington.edu/chinaciv/painting/4ptgssla.htm','原作局部 · UW教学页；不是完整889.1cm本幅。',{pixelWidth:1050,pixelHeight:709}),
   ...Array.from({length:26},(_,i)=>asset(`scroll-${i+1}`,'scroll-section',`pure-distance-section-${String(i+1).padStart(2,'0')}.webp`,jigu,`全卷公开预览第${i+1}/26段 · 集古作网；包含题跋，分段与本幅物理长度尚未校准。`))],
  modelSpec:spec('handscroll',8.891,.465,.01,'scroll-14',npm,'本幅889.1×46.5cm；拖尾另为467×46.5cm。当前只做3m局部展开的假设展柜，使用来源预览14–20段；这些截段与卷上物理位置未校准，不将整卷缩成3m。展柜、支撑及光照不是原作属性。',undefined,{displayWidth:3,displayHeight:.9,displayDepth:.9}),
  missing:'可下载的故宫高清完整本幅、分段位置校准、外装裱、允许展开长度、展柜尺寸与照度。'
 },
 'shanshui-tongson-landscape':{
  assets:[asset('landscape-front','front','tongson-landscape.jpg','https://www.mplus.org.hk/en/collection/objects/landscape-2018390/','原作正面 · M+, Hong Kong · © Wesley Tongson Charitable Trust。',{pixelWidth:1000,pixelHeight:665})],
  modelSpec:spec('panel',1.528,1.017,.05,'landscape-front','https://www.mplus.org.hk/en/collection/objects/landscape-2018390/','M+记录overall101.7×152.8cm。原作正面纹理、1m画面底高和展板是演示布置；原框、板厚、背面和挂点未公开。',undefined,{displayHeight:2.017}),
  missing:'原框外尺寸、板厚、背面、挂点、现场安装图、借展及图像授权。'
 },
 'shanshui-spiritual-mountains-3':{
  assets:[asset('spiritual-front','front','spiritual-mountains-3.jpg','https://www.mplus.org.hk/tc/collection/objects/spiritual-mountains-3-2018379/','原作正面 · M+，香港 · © 唐家偉慈善信託。',{pixelWidth:539,pixelHeight:1000})],
  modelSpec:spec('panel',.961,1.783,.05,'spiritual-front','https://www.mplus.org.hk/tc/collection/objects/spiritual-mountains-3-2018379/','M+记录image178.3×96.1cm，不是完整装裱外尺寸。正面使用原作图像；0.6m画面底高和展板是假设，背面、框、挂点仍待补。',undefined,{displayHeight:2.383}),
  missing:'完整装裱、背面与悬挂结构、高清正射、借展及图像授权。'
 },
 'shanshui-background-story-7':{
  assets:[asset('background-front','installation','background-story-7.jpg',cafa,'2011大英博物馆完成状态 · 央美报道；带透视、观众遮挡，非正射扫描。',{pixelWidth:622,pixelHeight:908,uvQuad:[.307,.25,.585,.223,.588,.871,.268,.866]}),
   asset('background-detail','detail','background-story-7-construction.jpg',cafa,'同一件作品布展过程 · 可见背后材料局部；不是完整背面纹理。',{pixelWidth:300,pixelHeight:451}),
   asset('background-making','installation','background-story-7-making.jpg',cafa,'徐冰与Jan Stuart在布展现场 · 侧部和背后材料局部；不是另一件系列作品。',{pixelWidth:622,pixelHeight:395})],
  modelSpec:spec('lightbox',2,6,.8,'background-front',cafa,'央美2011报道“约6米高”，不是精确测量。宽2m、深0.8m及框架结构为明确假设；正面仅从真实现场照可见区域提取UV，不补绘被遮挡部分。后方为待补资料的开放框架，不伪造完整材料分布。不能当作可施工的原作复刻。',{width:'assumed',height:'reported',depth:'assumed'}),
  missing:'艺术家确认的长宽高／版本、完整正射、完整背面与侧面、材料位置、照明电路、底座与观看间距。'
 },
 'shanshui-eternal-landscape':{
  assets:[asset('eternal-still','still','eternal-landscape.jpg','https://www.yangyongliang.com/eternal-landscape','官方作品视频预览静帧 · Yang Yongliang；640×360，不是完整影片或360全景。',{pixelWidth:640,pixelHeight:360})],
  modelSpec:spec('screen',2.4,1.35,.06,'eternal-still','https://www.yangyongliang.com/eternal-landscape','2017年作品，VR／沉浸式多频道影像，6′33″。当前是使用真实静帧的16:9演示屏，2.4m屏宽、0.6m支撑占地为我们的布展提案，不是艺术家原VR场景；观众观看区不是实体障碍，不把普通静帧变成所谓360空间。',{width:'assumed',height:'assumed',depth:'assumed'},{displayWidth:2.4,displayHeight:1.8,displayDepth:.6}),
  missing:'授权视频／VR原文件、完整时长与声轨、多频道版本、设备与投影条件、真实安装图和技术rider。'
 }
};

export function enrichResearchObjects(objects){
 return objects.map(object=>{
  const seed=RESEARCH_DOSSIERS[object.id];if(!seed)return object;
  const assets=[...(object.assets||[])];for(const item of seed.assets)if(!assets.some(a=>a.id===item.id))assets.push(structuredClone(item));
  const cover=(!object.imageUrl||object.imageUrl.endsWith('.svg'))&&seed.imageUrl?{imageUrl:seed.imageUrl,imageCaption:seed.imageCaption}:{};
  return {...object,...cover,assets,modelSpec:object.modelSpec||structuredClone(seed.modelSpec),missingMaterials:object.missingMaterials||seed.missing};
 });
}

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function dossierMarkup(object,safeImage,safeSource){
 const assets=(object.assets||[]).filter(a=>safeImage(a.url));const spec=object.modelSpec;
 if(!assets.length&&!spec)return '<p class="ob-pending">建模资料未收集 / Reconstruction dossier not yet collected.</p>';
 const sections=assets.filter(a=>a.role==='scroll-section');
 const photos=assets.filter(a=>a.role!=='scroll-section');
 const gallery=items=>items.map(a=>`<figure><a href="${esc(a.url)}" target="_blank" rel="noopener"><img src="${esc(a.url)}" alt="${esc(a.caption)}" loading="lazy"></a><figcaption><b>${esc(a.role)}</b> · ${esc(a.caption)}${safeSource(a.source)?` <a href="${esc(a.source)}" target="_blank" rel="noopener">出处 ↗</a>`:''}</figcaption></figure>`).join('');
 return `<details class="object-dossier"><summary>作品资料包 / Modeling dossier · ${assets.length} images</summary><div class="dossier-gallery">${gallery(photos)}</div>${sections.length?`<details><summary>展开全卷预览 / Full-scroll public preview (${sections.length} sections)</summary><p>按来源排列，含题跋；不是将所有截段作为独立作品，展开长度与画面位置仍需校准。</p><div class="dossier-scroll">${gallery(sections)}</div></details>`:''}${spec?`<div class="dossier-model"><b>3D表示 / ${esc(spec.kind)}</b><p>${esc(spec.width)} W × ${esc(spec.height)} H × ${esc(spec.depth)} D m</p><small>宽 ${esc(spec.certainty.width)} · 高 ${esc(spec.certainty.height)} · 厚 ${esc(spec.certainty.depth)}</small><p>${esc(spec.notes)}</p>${safeSource(spec.source)?`<a href="${esc(spec.source)}" target="_blank" rel="noopener">尺寸与形式来源 ↗</a>`:''}</div>`:''}<p class="dossier-missing"><b>仍需补充 / Missing:</b> ${esc(object.missingMaterials)}</p></details>`;
}
