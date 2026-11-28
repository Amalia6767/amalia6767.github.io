import * as THREE from '/vendor/three.module.js';

// Neutral human figures for view and scale studies. +Z is the figure's front.
const outfits = {
 child: [[0x739692,0x425365],[0xf0ca86,0x536a82],[0xb58679,0x514c56]],
 parent: [[0xbb9f92,0x4a535e],[0x969fa3,0x635440],[0xd2ba9d,0x444e46]],
 guest: [[0x2f3949,0x2f3949],[0x465056,0x465056]],
 seated: [[0x8a879d,0x475564]],
};
const skinColors=[0xd4a480,0xe3b691,0xb88a70,0xdeac91];
const sphere=new THREE.SphereGeometry(1,16,12);

export function addExhibitionViewers(parent,viewers=[]){
 for(const [i,viewer] of viewers.entries()){
  const figure=new THREE.Group();
  figure.name='Scale study / '+viewer.id;
  figure.userData.scaleFigure=true;
  figure.position.set(viewer.x,0,viewer.z);
  figure.rotation.y=THREE.MathUtils.degToRad(viewer.rotation);
  parent.add(figure);
  const h=viewer.height,child=viewer.kind==='child',seated=viewer.kind==='seated';
  const jacket=viewer.kind==='guest';
  const palette=outfits[viewer.kind];
  const [top,pants]=palette[i%palette.length];
  const material=color=>new THREE.MeshStandardMaterial({color,roughness:.87});
  const fabric=material(top),trousers=material(pants),skin=material(skinColors[i%skinColors.length]);
  const hair=material(i%3===0?0x40332d:0x2d2624),shoe=material(jacket?0x26232b:0x5a504a);
  const shoulder=(child?.125:.128)*h;
  const hipY=(seated?.43:.49)*h,shoulderY=(seated?.77:.79)*h;
  const limb=(a,b,r1,r2,finish)=>{
   const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),axis=end.clone().sub(start);
   const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r2,r1,axis.length(),12),finish);
   mesh.position.copy(start).lerp(end,.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize());
   mesh.castShadow=true;figure.add(mesh);
  };
  const oval=(x,y,z,a,b,c,finish)=>{
   const m=new THREE.Mesh(sphere,finish);m.position.set(x,y,z);m.scale.set(a,b,c);
   m.castShadow=true;figure.add(m);
  };
  const headHalf=(child?.083:.064)*h,headY=h-headHalf;
  limb([0,shoulderY-.014,0],[0,headY-headHalf*.65,0],.027,.029,skin);
  oval(0,headY,0,headHalf*.72,headHalf,headHalf*.76,skin);
  oval(0,headY+.027,-.013,headHalf*.77,headHalf-.027,headHalf*.75,hair);
  oval(0,headY-.008,headHalf*.71,headHalf*.17,headHalf*.15,headHalf*.19,skin);
  const torsoHeight=shoulderY-hipY+.08;
  oval(0,(hipY+shoulderY-.018)/2,0,shoulder,torsoHeight*.55,shoulder*.57,fabric);
  if(jacket){
   oval(0,shoulderY-.07,shoulder*.52,.038,.105,.010,material(0xe9e1d7));
   oval(0,shoulderY-.079,shoulder*.566,.013,.078,.012,material(0x936457));
  }
  for(const sign of [-1,1]){
   const slant=sign===1?.024:-.018;
   const ankleY=.055*h,ankleZ=seated?.24:slant;
   const knee=[sign*shoulder*.46,seated?.39:.26*h,seated?.24:.014+slant];
   limb([sign*shoulder*.47,hipY,0],knee,shoulder*.43,shoulder*.35,trousers);
   limb(knee,[sign*shoulder*.47,ankleY,ankleZ],shoulder*.35,shoulder*.24,trousers);
   oval(sign*shoulder*.47,.032*h,ankleZ+.037,shoulder*.28,.033*h,.066,shoe);
   const raised=!jacket&&sign===1&&(child||i%3===1);
   const elbow=[sign*shoulder*1.15,shoulderY-h*.146,.026];
   const hand=[sign*shoulder*(raised?1.18:1.05),elbow[1]+(raised?.035:-h*.112),raised?h*.145:.032];
   limb([sign*shoulder*.91,shoulderY,0],elbow,shoulder*.32,shoulder*.24,fabric);
   limb(elbow,hand,shoulder*.24,shoulder*.16,child?skin:fabric);
   oval(...hand,.024,.035,.020,skin);
  }
  if(seated){
   const wheel=material(0x313336),rim=material(0xa29d93);
   for(const sign of [-1,1]){
    const x=sign*.29;
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.285,.022,10,32),wheel);
    ring.rotation.y=Math.PI/2;ring.position.set(x,.306,-.035);ring.castShadow=true;figure.add(ring);
    for(const offset of [-.18,0,.18]){
     const end=Math.sqrt(.259**2-offset**2);
     limb([x,.306+offset,-.035-end],[x,.306+offset,-.035+end],.006,.006,rim);
    }
    oval(sign*.23,.07,.30,.024,.066,.066,wheel);
    limb([sign*.22,.04,.30],[sign*.23,.50,-.17],.016,.013,rim);
   }
   const seat=new THREE.Mesh(new THREE.BoxGeometry(.43,.06,.46),wheel);
   seat.position.set(0,.445,-.02);seat.castShadow=true;figure.add(seat);
  }
 }
}
