import * as THREE from 'three';

// One articulated human figure shared by the office overview (office.js) and the room scenes (people.js).
// Closer to real proportions than the old capsule figures: tapered torso, separate pelvis, jaw and chin,
// eyes with iris and blinking lids, ears, nose, two-tone lips, varied hair, glasses, lapels, belts,
// skirts with bare shins, hands with a thumb, and fabric/skin materials with sheen.
// It is still procedural geometry, not a scanned or photographic model.
//
// Rig (same pivots office.js animates): root › hips(y .95) › chest(y .05) › head(y .57)
//   chest › sh[0..1] (shoulders) › el (elbow);  hips › hp[0..1] (hip joints) › kn (knee)
const GEO={};const geo=(k,f)=>GEO[k]||(GEO[k]=f());
const MATS=new Map();
export function material(color,{rough=.6,metal=0,sheen=0,coat=0,tint=null}={}){
  const key=[color,rough,metal,sheen,coat,tint].join('|');
  if(!MATS.has(key))MATS.set(key,sheen||coat
    ?new THREE.MeshPhysicalMaterial({color,roughness:rough,metalness:metal,sheen,sheenRoughness:.6,sheenColor:tint?new THREE.Color(tint):new THREE.Color(color).lerp(new THREE.Color('#ffffff'),.35),clearcoat:coat,clearcoatRoughness:.35})
    :new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal}));
  return MATS.get(key);
}
export const LOOKS={
  skin:['#f3d2b6','#e8bb98','#d9a27c','#c68a63','#a86f4c','#8a5639'],
  hair:['#141010','#231812','#3a2617','#5b3d26','#7a5a3a','#2a2a2e','#8c8780'],
  shirt:['#f4f2ee','#dfe8f2','#eef0e6','#f6e9e4','#e9e4f2','#cfe0d8'],
  jacket:['#1f2a3d','#2b2c31','#3d3428','#22352f','#3b2f45','#5a5f68','#6b4b3a'],
  top:['#2d4572','#7a2e3a','#2f5d50','#c9a46a','#5a6e8c','#d9d2c3','#46325c','#b85c45','#2e7d8c'],
  pants:['#1d222c','#2a2e37','#3b404c','#4a3e31','#191c22','#5b6470'],
  skirt:['#1d222c','#3a2c3e','#2a3b55','#5a2f35','#6b6f7a'],
  iris:['#3b2414','#24160d','#4a3524','#2c3a2a']
};
const pick=(rnd,a)=>a[Math.floor(rnd()*a.length)];

// Body and face shapes as lathe profiles so the silhouette tapers like a person instead of a pill.
const torsoGeo=(f)=>geo('torso'+f,()=>{const p=f
  ?[[.118,0],[.122,.06],[.135,.14],[.158,.24],[.162,.31],[.15,.38],[.13,.43],[.07,.49],[.045,.5]]
  :[[.13,0],[.135,.07],[.148,.15],[.168,.26],[.178,.34],[.172,.41],[.14,.46],[.07,.5],[.045,.51]];
  const g=new THREE.LatheGeometry(p.map(([r,y])=>new THREE.Vector2(r,y)),28);g.scale(1,1,.68);return g});
const pelvisGeo=f=>geo('pelvis'+f,()=>{const p=f?[[.045,-.13],[.12,-.11],[.152,-.05],[.148,.02],[.12,.06]]:[[.045,-.12],[.115,-.1],[.14,-.04],[.138,.02],[.13,.06]];
  const g=new THREE.LatheGeometry(p.map(([r,y])=>new THREE.Vector2(r,y)),24);g.scale(1,1,.72);return g});
const skirtGeo=()=>geo('skirt',()=>new THREE.CylinderGeometry(.15,.21,.42,28,1,true));
const limb=(k,r,l)=>geo(k,()=>new THREE.CapsuleGeometry(r,l,8,18));
const ball=(k,r,w=24,h=18)=>geo(k,()=>new THREE.SphereGeometry(r,w,h));
const block=(k,w,h,d)=>geo(k,()=>new THREE.BoxGeometry(w,h,d));
const hairCap=()=>geo('hcap',()=>new THREE.SphereGeometry(.112,30,18,0,Math.PI*2,0,Math.PI*.56));
const bobShell=()=>geo('bob',()=>new THREE.CylinderGeometry(.118,.112,.17,28,1,true,Math.PI*.18,Math.PI*1.64));

/**
 * o: {rnd, f (female), skin, hair, hairStyle, iris, glasses, jacket, top, tie, bottom, skirt, height}
 * Any field left out is chosen with o.rnd (Math.random by default).
 */
export function buildHuman(o={}){
  const rnd=o.rnd||Math.random,f=o.f??rnd()<.48;
  const look={
    skin:o.skin||pick(rnd,LOOKS.skin),hair:o.hair||pick(rnd,LOOKS.hair),iris:o.iris||pick(rnd,LOOKS.iris),
    hairStyle:o.hairStyle||(f?pick(rnd,['long','bob','bun','pony','long']):pick(rnd,['short','short','side','crew'])),
    glasses:o.glasses??rnd()<.22,
    jacket:o.jacket!==undefined?o.jacket:(rnd()<(f?.35:.5)?pick(rnd,LOOKS.jacket):null),
    top:o.top||(rnd()<.55?pick(rnd,LOOKS.shirt):pick(rnd,LOOKS.top)),
    tie:o.tie??(!f&&rnd()<.35),
    skirt:o.skirt??(f&&rnd()<.5),
    bottom:o.bottom||(f&&o.skirt!==false?pick(rnd,LOOKS.skirt):pick(rnd,LOOKS.pants)),
    height:o.height||(f?.95+rnd()*.06:1+rnd()*.06)
  };
  const skin=material(look.skin,{rough:.52,sheen:.55,tint:'#ff8f73'}),hair=material(look.hair,{rough:.7,sheen:.6}),
    top=material(look.top,{rough:.75,sheen:.4}),jacket=look.jacket?material(look.jacket,{rough:.62,sheen:.35}):top,
    bottom=material(look.bottom,{rough:.72,sheen:.3}),shoe=material(f?'#2a1a14':'#141110',{rough:.3,coat:.8}),
    white=material('#f7f5f1',{rough:.25}),iris=material(look.iris,{rough:.2}),pupil=material('#0b0b0c',{rough:.1}),
    lipU=material(f?'#a8524e':'#9a645b',{rough:.45}),lipL=material(f?'#b9635c':'#a7706a',{rough:.4}),
    lid=skin,brow=material(look.hair,{rough:.8}),frame=material('#1c1c1f',{rough:.3,metal:.6}),belt=material('#20170f',{rough:.4});
  const parts={root:new THREE.Group(),sh:[],el:[],hp:[],kn:[],eyes:[],look,f};
  const mesh=(g,m,x,y,z,par,shadow=true)=>{const me=new THREE.Mesh(g,m);me.position.set(x,y,z);me.castShadow=shadow;me.receiveShadow=true;par.add(me);return me};
  parts.root.scale.setScalar(look.height);
  const hips=new THREE.Group();hips.position.y=.95;parts.root.add(hips);parts.hips=hips;
  mesh(pelvisGeo(f),bottom,0,.02,0,hips);
  if(!look.skirt||!f)mesh(geo('beltG'+f,()=>new THREE.CylinderGeometry(f?.147:.139,f?.147:.139,.035,28)),belt,0,.07,0,hips,false).scale.z=.74;
  if(f&&look.skirt){const sm=bottom.clone();sm.side=THREE.DoubleSide;const s=mesh(skirtGeo(),sm,0,-.14,0,hips);s.scale.z=.78}
  const chest=new THREE.Group();chest.position.y=.05;hips.add(chest);parts.chest=chest;
  mesh(torsoGeo(f),jacket,0,0,0,chest);
  // shirt front, collar, lapels, tie
  if(look.jacket){
    mesh(block('shirtV',.085,.2,.01),top,0,.39,.112,chest,false);
    for(const s of [-1,1]){const lp=mesh(block('lapel',.05,.2,.012),jacket,s*.055,.39,.112,chest,false);lp.rotation.z=s*.32;lp.rotation.y=-s*.25}
    for(let k=0;k<2;k++)mesh(ball('btn',.009,8,6),material('#1a1a1a',{rough:.3}),0,.17+k*.08,.121,chest,false);
  }
  mesh(geo('collar',()=>new THREE.TorusGeometry(.05,.012,8,20,Math.PI*1.3)),top,0,.49,.012,chest,false).rotation.set(Math.PI/2,0,Math.PI*.85);
  if(look.tie){mesh(block('tie',.032,.22,.01),material(pick(rnd,['#7d1f2a','#1f3a6d','#2f2f35','#5a4630']),{rough:.4,sheen:.5}),0,.37,.124,chest,false);mesh(block('knot',.03,.03,.02),material('#7d1f2a'),0,.48,.12,chest,false)}
  mesh(geo('neck',()=>new THREE.CylinderGeometry(.042,.05,.11,18)),skin,0,.53,0,chest);
  // ---- head ----
  const head=new THREE.Group();head.position.y=.57;chest.add(head);parts.head=head;
  mesh(ball('skull',.1,32,24),skin,0,.115,-.005,head).scale.set(.86,1.06,.96);
  mesh(ball('jaw',.078,28,20),skin,0,.05,.02,head).scale.set(f?.78:.86,.72,.9);
  mesh(ball('chin',.03,16,12),skin,0,.012,.062,head).scale.set(1.1,.8,.8);
  for(const s of [-1,1]){
    mesh(ball('cheek',.03,14,10),skin,s*.045,.07,.065,head,false).scale.set(1,.8,.6);
    const ear=mesh(ball('ear',.024,14,10),skin,s*.088,.1,-.005,head);ear.scale.set(.38,1,.72);
    const e=new THREE.Group();e.position.set(s*.034,.112,.074);head.add(e);
    mesh(ball('eyeW',.0155,16,12),white,0,0,0,e,false).scale.set(1.15,.78,.6);
    mesh(ball('iris',.0085,14,10),iris,0,0,.0068,e,false).scale.set(1,1,.5);
    mesh(ball('pupil',.0042,10,8),pupil,0,0,.0098,e,false);
    const l=mesh(ball('lid',.017,16,10),lid,0,.004,.001,e,false);l.scale.set(1.15,.42,.66);
    parts.eyes.push(e);
    const b=mesh(block('brow',.036,.0065,.01),brow,s*.036,.137,.084,head,false);b.rotation.z=-s*.14;
  }
  const nose=new THREE.Group();nose.position.set(0,.088,.083);head.add(nose);
  mesh(block('bridge',.014,.045,.018),skin,0,.012,.004,nose,false).rotation.x=-.32;
  mesh(ball('tip',.0145,14,10),skin,0,-.012,.016,nose,false);
  for(const s of [-1,1])mesh(ball('nostril',.009,10,8),skin,s*.011,-.017,.01,nose,false);
  mesh(limb('lipU',.0062,.026),lipU,0,.051,.079,head,false).rotation.z=Math.PI/2;
  mesh(limb('lipL',.0072,.022),lipL,0,.041,.077,head,false).rotation.z=Math.PI/2;
  // ---- hair ----
  const hc=mesh(hairCap(),hair,0,.122,-.012,head);hc.scale.set(.93,1.02,1.03);hc.rotation.x=-.2;
  const hs=look.hairStyle;
  if(hs==='short'||hs==='crew'){mesh(block('fringe',.15,.03,.05),hair,0,.19,.055,head).rotation.x=.5;if(hs==='crew')hc.scale.multiplyScalar(.97)}
  if(hs==='side'){const fr=mesh(block('sidefr',.17,.04,.06),hair,.015,.195,.05,head);fr.rotation.set(.45,0,-.18)}
  if(hs==='long'){const back=mesh(limb('hairBack',.085,.2),hair,0,.02,-.06,head);back.scale.set(1.15,1,.55);for(const s of [-1,1]){const sd=mesh(limb('hairSide',.03,.18),hair,s*.082,.02,.015,head);sd.rotation.z=s*.08}}
  if(hs==='bob'){const b=mesh(bobShell(),hair,0,.09,-.008,head);b.scale.set(.93,1,1)}
  if(hs==='bun')mesh(ball('bun',.045,18,14),hair,0,.18,-.095,head);
  if(hs==='pony'){const p=mesh(limb('pony',.03,.15),hair,0,.06,-.13,head);p.rotation.x=.4;mesh(ball('tieb',.018,10,8),material('#1a1a1a'),0,.14,-.11,head,false)}
  if(f&&hs!=='bob')mesh(block('ffr',.16,.035,.05),hair,0,.19,.05,head).rotation.x=.55;
  if(look.glasses){for(const s of [-1,1]){const r=mesh(geo('lens',()=>new THREE.TorusGeometry(.019,.0028,8,22)),frame,s*.034,.112,.093,head,false);r.scale.y=.82;mesh(block('arm',.003,.003,.09),frame,s*.07,.115,.05,head,false)}mesh(block('br',.02,.003,.004),frame,0,.115,.094,head,false)}
  // ---- arms ----
  const w=f?.9:1;
  for(const s of [-1,1]){
    const sh=new THREE.Group();sh.position.set(s*.185*w,.45,0);chest.add(sh);
    mesh(ball('shoulder',.062,20,14),jacket,0,0,0,sh).scale.set(1.05,1,.95);
    mesh(limb('upper',.05,.19),jacket,0,-.14,0,sh);
    const el=new THREE.Group();el.position.y=-.29;sh.add(el);
    mesh(limb('fore',.042,.18),jacket,0,-.12,0,el);
    if(look.jacket)mesh(geo('cuff',()=>new THREE.CylinderGeometry(.04,.041,.025,16)),top,0,-.235,0,el,false);
    const hand=new THREE.Group();hand.position.set(0,-.29,.005);el.add(hand);
    mesh(ball('palm',.046,18,14),skin,0,0,0,hand).scale.set(.62,1.05,.36);
    for(let k=0;k<4;k++)mesh(limb('finger',.0085,.045),skin,(k-1.5)*.014,-.055,.004,hand,false);
    const th=mesh(limb('thumb',.0105,.035),skin,s*-.026,-.012,.014,hand,false);th.rotation.z=s*.6;
    parts.sh.push(sh);parts.el.push(el);
  }
  // ---- legs ----
  const legM=f&&look.skirt?skin:bottom;
  for(const s of [-1,1]){
    const hp=new THREE.Group();hp.position.set(s*(f?.078:.082),-.03,0);hips.add(hp);
    mesh(limb('thigh'+f,f?.066:.07,.3),f&&look.skirt?bottom:bottom,0,-.22,0,hp);
    const kn=new THREE.Group();kn.position.y=-.45;hp.add(kn);
    mesh(limb('shin'+f,f?.05:.056,.32),legM,0,-.22,0,kn);
    const sh=mesh(limb('shoe'+f,f?.036:.045,f?.13:.16),shoe,0,-.455,.045,kn);sh.rotation.x=Math.PI/2;sh.scale.set(f?.9:1,1,.75);
    if(f&&look.skirt)mesh(block('heel',.025,.05,.025),shoe,0,-.47,-.04,kn,false);
    parts.hp.push(hp);parts.kn.push(kn);
  }
  return parts;
}

// Posing helpers on the shared rig.
export function poseSit(p){p.hips.position.y=.52;p.hips.rotation.set(0,0,0);p.hp.forEach((h,j)=>{h.rotation.set(-1.5,0,(j?-1:1)*.06)});p.kn.forEach(k=>k.rotation.set(1.45,0,0))}
export function poseStand(p){p.hips.position.y=.95;p.hp.forEach((h,j)=>h.rotation.set(0,0,(j?-1:1)*.03));p.kn.forEach(k=>k.rotation.set(.02,0,0));p.sh.forEach((s,j)=>s.rotation.set(.05,0,(j?1:-1)*-.08));p.el.forEach(e=>e.rotation.set(-.12,0,0))}
export function blinkEyes(p,closed){for(const e of p.eyes)e.scale.y=closed?.12:1}
