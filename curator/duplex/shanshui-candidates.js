// Source-grounded research candidates, not confirmed loans or an exhibition order.
// Reference artwork photographs may be attached only with their actual credits.
import { enrichResearchObjects } from './object-dossier.js';
const imageRoot='/curator/duplex/assets/objects/';
const candidate=(id,title,groupId,fields)=>({
  id,title,groupId,kind:'artwork',floorId:'both',note:'Research candidate · loan and installation conditions not confirmed.',
  artist:'',year:'',medium:'',dimensions:'',interpretation:'',source:'',rights:'',
  imageUrl:imageRoot+id.replace('shanshui-','')+'.jpg',
  imageCaption:'原作数字图像 · 来源与资料完整度见作品资料包。',
  collapsed:true,hidden:false,...fields
});

export const SHANSHUI_CANDIDATES={
  groups:[
    {id:'shanshui-look',title:'看山 · Looking into a landscape',collapsed:false},
    {id:'shanshui-feel',title:'感山 · Following ink and gesture',collapsed:false},
    {id:'shanshui-enter',title:'入山 · Moving into the encounter',collapsed:false}
  ],
  objects:[
    candidate('shanshui-early-spring','早春图 · Early Spring','shanshui-look',{
      artist:'郭熙 · Guo Xi',year:'1072',medium:'绢本浅设色 · Hanging scroll, ink and light colours on silk',
      dimensions:'纵158.3 × 横108.1 cm；装裱外尺寸待核实。',
      interpretation:'目光从近景深入山谷，再向高峰移动。想让观众先在画面中寻找可以想象进入的位置。',
      source:'https://theme.npm.edu.tw/selection/Article.aspx?sNo=04000960',
      rights:'国立故宫博物院，台北。所读赏析页未明确本图像的开放许可；公开复制使用待核实。'
    }),
    candidate('shanshui-pure-distance','溪山清远 · Pure Distance of Mountains and Streams','shanshui-look',{
      artist:'夏珪 · Xia Gui',year:'南宋 · Southern Song; exact year unconfirmed',medium:'纸本水墨 · Handscroll, ink on paper',
      dimensions:'本幅46.5 × 889.1 cm；拖尾46.5 × 467 cm，非完整装裱外尺寸。',
      interpretation:'把逐段展开、视点转换和观看时间联系起来。展柜局部展开与数字逐段浏览可以作为两种策展方案比较。',
      source:'https://digitalarchive.npm.gov.tw/opendata/Pub/Detail/30?dep=P&mode=full',
      rights:'宋夏珪溪山清遠 卷。國立故宮博物院，台北。官方100万像素图像CC0；600万像素图像及文字CC BY 4.0。所使用版本与标示需对应。'
    }),
    candidate('shanshui-tongson-landscape','山水 · Landscape','shanshui-feel',{
      artist:'唐家伟 · Wesley Tongson',year:'1997',medium:'板上水墨 · Ink on board',
      imageUrl:imageRoot+'tongson-landscape.jpg',imageCaption:'作品参照图 · M+, Hong Kong · © Wesley Tongson Charitable Trust · 仅本地研究，公开复用许可待确认。',
      dimensions:'overall / 整体101.7 × 152.8 cm；原框外尺寸待核实。',
      interpretation:'从辨认山形，转向追随墨线、疏密和云气。与《灵山3》对照，但不自行推断本作使用指画。',
      source:'https://www.mplus.org.hk/en/collection/objects/landscape-2018390/',
      rights:'M+藏品2018.390。© Wesley Tongson Charitable Trust。公开图像复用授权尚未落实。'
    }),
    candidate('shanshui-spiritual-mountains-3','灵山3 · Spiritual Mountains 3','shanshui-feel',{
      artist:'唐家伟 · Wesley Tongson',year:'2010',medium:'墨水纸本 · Ink on paper',
      imageUrl:imageRoot+'spiritual-mountains-3.jpg',imageCaption:'作品参照图 · M+, Hong Kong · 唐有洪及唐梁霭生捐赠，2018 · © Wesley Tongson Charitable Trust · 公开复用许可待确认。',
      dimensions:'image / 图像178.3 × 96.1 cm；原框和装裱外尺寸待核实。',
      interpretation:'手指、指甲和手的不同部位留下的痕迹，让山水与身体动作联系起来。希望留出整体观看和近看的距离。',
      source:'https://www.mplus.org.hk/tc/collection/objects/spiritual-mountains-3-2018379/',
      rights:'M+藏品2018.379。唐有洪及唐梁霭生捐赠，2018。© Wesley Tongson Charitable Trust。公开图像复用授权尚未落实。'
    }),
    candidate('shanshui-background-story-7','背后的故事7 · Background Story 7','shanshui-enter',{
      artist:'徐冰 · Xu Bing',year:'2011',medium:'光箱、磨砂玻璃和天然废弃材料 · Mixed-media lightbox installation',
      imageUrl:imageRoot+'background-story-7.jpg',imageCaption:'2011年大英博物馆展场照片 · 中央美院同期报道，摄影者未标明 · 非我们demo的现场图，公开复用许可待确认。',
      dimensions:'尺寸存在版本差异，需核对；厚度、底座与绕行间距未核实。',
      interpretation:'正面像山水画，背面可见构成图像的材料。想比较先正面后背面、先背面后正面两种发现顺序。',
      source:'https://www.cafa.edu.cn/st/2011/9014465.htm',
      rights:'2011年大英博物馆展出。作品和展场图像未确认开放复用授权。示意模型不冒充原作精确复刻。'
    }),
    candidate('shanshui-eternal-landscape','不朽之境 · Eternal Landscape','shanshui-enter',{
      artist:'杨泳梁 · Yang Yongliang',year:'2017',medium:'VR / 沉浸式多频道影像 · Virtual reality / immersive multi-channel projection',
      imageUrl:imageRoot+'eternal-landscape.jpg',imageCaption:'作品视频预览静帧 · 杨泳梁官方网站 · 非我们demo的渲染图，公开复用许可待确认。',
      dimensions:'时长6′33″；投影频道数、场地尺寸和设备型号待核实。',
      interpretation:'把在山水中想象游历，转为时间性影像或虚拟环境的体验。先比较VR体验位与影像区，不重建原作品的VR系统。',
      source:'https://www.yangyongliang.com/eternal-landscape',
      rights:'杨泳梁作品。所读官网未见开放素材复用许可，改编授权未落实；本作不标为生成式AI作品。'
    })
  ]
};
SHANSHUI_CANDIDATES.objects=enrichResearchObjects(SHANSHUI_CANDIDATES.objects).map(object=>{
  if(object.id==='shanshui-early-spring')object.imageCaption='《早春图》原作正面 · UW教学资料；当前446×648，不是示意图或生成图。';
  if(object.id==='shanshui-pure-distance')object.imageCaption='《溪山清远》原作局部 · UW教学资料；另附全卷公开预览26段（含题跋），局部不冒充全卷。';
  return object;
});
