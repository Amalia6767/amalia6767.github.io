// Observed appearance, not a survey: each opening is registered approximately
// to the existing hall axes. Keep this opt-in so legacy drafts do not change.
export function applyVrArchitecture(g) {
  if (!g.parameters.vrDetailLevel) return g;
  const {hallWidth:w,hallDepth:d}=g.dimensions,p=g.parameters,u=p.upperElevation;
  const status='VR-observed form; opening size and plan registration estimated';
  const window=(centre,width,bottom,top,kind='window')=>({from:centre-width/2,to:centre+width/2,bottom,top,kind,detail:'historic-timber',status});
  for(const floor of ['lg2','lg1']){
    const upper=floor==='lg1',wall=id=>g.walls.find(x=>x.id===`${floor}-${id}`);
    wall('south-window-facade').openings=[.23,.50,.77].map(t=>window(w*t,Math.min(2.3,w*.17),upper?.85:.8,upper?Math.min(2.75,p.upperRoofSpan-.2):Math.min(2.95,u-.4),upper?'arched-window':'window'));
    wall('west-hall').openings=upper
      ?[.14,.38,.62,.86].map(t=>window(d*t,Math.min(1.65,d*.13),.65,Math.min(2.3,p.upperRoofSpan-.2),'round-window'))
      :[.17,.45,.73].map(t=>window(d*t,Math.min(2.1,d*.18),.8,Math.min(2.95,u-.4)));
    wall('east-hall').openings=[.17,.45,.73].map(t=>window(d*t,Math.min(2.1,d*.18),upper?.85:.8,upper?Math.min(2.75,p.upperRoofSpan-.2):Math.min(2.95,u-.4),upper?'arched-window':'window'));
    if(!upper)wall('east-hall').openings.push({from:d-1.45,to:d-.2,bottom:0,top:2.35,kind:'door',detail:'timber-portal',status});
    for(const id of ['south-window-facade','west-hall','east-hall']){wall(id).source='Matterport VfrnmqRjFGv · LG2 two main views / LG1 gallery view';wall(id).status=status;}
  }
  // The far upper hall is a white wall, not an open wooden slab edge across
  // the void. The observed left-side doorway remains an approximate portal.
  g.walls.push({id:'vr-lg1-north-hall-closure',floor:'lg1',from:[0,0],to:[w,0],bottom:u,height:p.upperRoofSpan,thickness:p.wallThickness,
    openings:[{from:.75,to:2.05,bottom:0,top:2.3,kind:'door',detail:'timber-portal',status}],source:'Matterport LG2 longitudinal view / LG1 gallery view',status});
  const lowerReturn=g.walls.find(w=>w.id==='lg2-north-return-west');
  if(lowerReturn.to[0]>2.1)lowerReturn.openings=[{from:.75,to:2.05,bottom:0,top:2.3,kind:'door',detail:'timber-portal',status}];
  // VR shows the open hall facing the window wall, not a four-sided mezzanine
  // ring. Preserve the existing west edge as an estimate; remove the invented
  // east and end strips. Stair location is deliberately still provisional.
  const edge=g.void.x0;
  g.void={x0:edge,z0:0,x1:w,z1:d};
  const slab=g.slabs.find(s=>s.id==='lg1-hall-balconies');
  slab.rect={x0:0,z0:0,x1:edge,z1:d};slab.holes=[g.stairs.rect];slab.status='VR-observed one-sided gallery; width / stair opening estimated';
  g.rails=g.rails.filter(r=>r.id.startsWith('stair-opening'));
  g.rails.unshift({id:'vr-west-gallery-rail',from:[edge,.05],to:[edge,d-.05],bottom:u,height:1.05,status:'black vertical railing observed; gallery edge estimated'});
  for(const c of g.columns){c.plinthSize=p.columnSize+.14;c.plinthHeight=.48;}
  const rightX=w-Math.min(1.6,w*.12);
  for(const [i,z]of [.22,.5,.78].map(t=>d*t).entries())g.columns.push({id:`vr-window-side-column-${i+1}`,x:rightX,z,size:p.columnSize,plinthSize:p.columnSize+.14,plinthHeight:.48,bottom:0,height:g.roof,source:'Matterport LG2 longitudinal view',status:'visible window-side column row; count and centres approximately registered'});
  g.beams=g.beams.filter(b=>b.id!=='gallery-edge-beam');
  g.beams.push({id:'gallery-edge-beam',from:[edge,0],to:[edge,d],bottom:u-.43,height:.43,width:p.columnSize,status:'VR gallery fascia, approximate section'});
  g.architectureDetails={profile:'vr-observed-1',status,westGalleryEdge:edge,
    notes:'Dark reddish timber windows, diamond glazing bars, circular upper-gallery windows, rectangular lower / arched upper hall windows, black balusters, plinths, exposed services. Appearance reconstruction, not survey.',
    ceiling:{bottom:g.roof,lights:[.33,.60,.86],services:[.49,.54,.58],bays:4},
  };
  return g;
}
