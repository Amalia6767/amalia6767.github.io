// Data-driven study representations, not scans or construction-certified replicas.
export function artworkGeometry(object,placement){
 const m=object?.modelSpec;if(!m)return null;
 const assets=object.assets||[], byId=new Map(assets.map(a=>[a.id,a]));
 const front=byId.get(m.frontAssetId), back=byId.get(m.backAssetId);
 if(!front)return null;
 const w=placement.width,h=placement.height,d=placement.depth, parts=[];
 const box=(name,width,height,depth,x,y,z,color=0x393a35)=>parts.push({name,kind:'box',width,height,depth,x,y,z,color});
 const face=(name,width,height,x,y,z,asset,rotationX=0,rotationY=0)=>parts.push({name,kind:'plane',width,height,x,y,z,asset,rotationX,rotationY});
 if(m.kind==='panel'){
  const framedSample=m.mountHeight!==undefined&&object.artist?.startsWith('AI-generated');
  const imageHeight=Math.min(h,m.height),imageY=m.mountHeight??(h-imageHeight/2);
  if(framedSample){
   const border=.022,outerHeight=imageHeight+.055,edge=0xB5916C;
   box('Warm white mat',w,outerHeight,.035,0,imageY,.008,0xf3ecdd);
   for(const x of [-w/2+border/2,w/2-border/2])box('Oak frame stile',border,outerHeight,.052,x,imageY,.018,edge);
   for(const y of [imageY-outerHeight/2+border/2,imageY+outerHeight/2-border/2])box('Oak frame rail',w-2*border,border,.052,0,y,.018,edge);
   face('Original artwork face',w-.094,imageHeight-.039,0,imageY,d/2+.004,front);
  }else{
   if(m.mountHeight!==undefined)box('Proposed wall frame',w,m.height+.08,.045,0,m.mountHeight,0,0xd7cdbd);
   else box('Assumed panel support',w,h,d,0,h/2,0,0x615f55);
   face('Original artwork face',w,imageHeight,0,imageY,d/2+.003,front);
  }
  if(m.mountHeight!==undefined&&object.artist?.startsWith('AI-generated')){const city=object.title.includes('连云港')?'连云港 / Lianyungang':'香港 / Hong Kong';parts.push({name:'Illustrative bilingual label',kind:'label',width:w,height:.17,x:0,y:m.mountHeight-m.height/2-.15,z:d/2+.006,text:city+'\nAI sample · 非真实投稿',fontSize:.033,padding:.018,color:0x34566d,backgroundColor:0xf6f3eb});}
  if(back)face('Documented back',w,imageHeight,0,imageY,-d/2-.003,back,0,Math.PI);
 }else if(m.kind==='handscroll'){
  const base=Math.min(h*.75,h-.1);box('Assumed display case',w,.1,d,0,base,0,0xe0dbcb);
  for(const x of [-w*.4,w*.4])box('Assumed case leg',.06,base,.06,x,base/2,0,0x6e6b62);
  const sections=assets.filter(a=>a.role==='scroll-section'),start=sections.findIndex(a=>a.id===front.id);
  const paperHeight=Math.min(m.height,d*.8),count=Math.min(7,sections.length-Math.max(0,start));
  if(start>=0&&count){
   const selected=sections.slice(start,start+count),width=w/count;
   selected.forEach((asset,i)=>face(`Original scroll segment ${asset.id}`,width,paperHeight,-w/2+width*(i+.5),base+.053,0,asset,-Math.PI/2));
  }else{
   const width=Math.min(w,paperHeight*((front.pixelWidth||1050)/(front.pixelHeight||709)));
   face('Documented scroll detail, not the full scroll',width,paperHeight,0,base+.053,0,front,-Math.PI/2);
  }
  parts.push({name:'Assumed protective cover',kind:'box',width:w,height:.07,depth:d,x:0,y:Math.min(h-.035,base+.11),z:0,color:0xe9f0ee,opacity:.12});
 }else if(m.kind==='lightbox'){
  const frame=Math.min(.12,w*.07),faceW=w-frame*2,faceH=h*.78;
  for(const x of [-w/2+frame/2,w/2-frame/2])box('Assumed open side frame',frame,h,d,x,h/2,0,0x252824);
  for(const y of [frame/2,h-frame/2])box('Assumed frame beam',w,frame,d,0,y,0,0x252824);
  box('Assumed lower frame',w,h*.09,.06,0,h*.045,d/2,0x252824);
  box('Assumed upper frame',w,h*.13,.06,0,h*.935,d/2,0x252824);
  face('Visible front extracted from installation photo',faceW,faceH,0,h*.48,d/2+.004,front);
  if(back)face('Documented complete rear view',faceW,faceH,0,h*.48,-d/2-.004,back,0,Math.PI);
  else parts.push({name:'Frosted reverse; material distribution unknown',kind:'box',width:faceW,height:faceH,depth:.02,x:0,y:h*.48,z:d/2-.015,color:0xeee5c7,opacity:.25});
  // The rear remains open. No arbitrary branches or other-series photos are fabricated.
 }else if(m.kind==='screen'){
  const screenW=Math.min(w,m.width),screenH=Math.min(h*.88,m.height),y=Math.max(screenH/2,h*.53);
  box('Proposed media display, not original VR geometry',screenW,screenH,.06,0,y,0,0x202624);
  face('Official video still; no full VR scene',screenW,screenH,0,y,.034,front);
  box('Assumed display stand',.08,Math.max(.05,y-screenH/2),.08,0,Math.max(.05,y-screenH/2)/2,0,0x52594f);
  box('Assumed stand base',Math.min(.7,w),.03,Math.min(.5,d),0,.015,0,0x52594f);
 }
 return {kind:m.kind,parts,notes:m.notes,hasCompleteRear:Boolean(back),source: m.source};
}
