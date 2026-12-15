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
  skin:['#f2d3b5','#ecc6a3','#e3b791','#d9a984','#cf9b76','#c48c69'],
  hair:['#0e0c0b','#141010','#1a1411','#221913','#2e2119','#3a2a1e'],
  shirt:['#f4f2ee','#dfe8f2','#eef0e6','#f6e9e4','#e9e4f2','#cfe0d8'],
  jacket:['#1f2a3d','#2b2c31','#3d3428','#22352f','#3b2f45','#5a5f68','#6b4b3a'],
  top:['#2d4572','#7a2e3a','#2f5d50','#c9a46a','#5a6e8c','#d9d2c3','#46325c','#b85c45','#2e7d8c'],
  pants:['#1d222c','#2a2e37','#3b404c','#4a3e31','#191c22','#5b6470'],
  skirt:['#1d222c','#3a2c3e','#2a3b55','#5a2f35','#6b6f7a'],
  iris:['#2a1a10','#24160d','#33200f','#1c120b']
};
const pick=(rnd,a)=>a[Math.floor(rnd()*a.length)];

// Body and face shapes as lathe profiles so the silhouette tapers like a person instead of a pill.
const torsoGeo=(f)=>geo('torso'+f,()=>{const p=f
  ?[[.118,0],[.122,.06],[.135,.14],[.158,.24],[.162,.31],[.15,.38],[.13,.43],[.07,.49],[.045,.5]]
  :[[.13,0],[.135,.07],[.148,.15],[.168,.26],[.178,.34],[.172,.41],[.14,.46],[.07,.5],[.045,.51]];
  const g=new THREE.LatheGeometry(p.map(([r,y])=>new THREE.Vector2(r,y)),28);g.scale(1,1,.68);return g});
const pelvisGeo=f=>geo('pelvis'+f,()=>{const p=f?[[.045,-.13],[.12,-.11],[.152,-.05],[.148,.02],[.12,.06]]:[[.045,-.12],[.11,-.1],[.132,-.04],[.132,.02],[.13,.06]];
  const g=new THREE.LatheGeometry(p.map(([r,y])=>new THREE.Vector2(r,y)),24);g.scale(1,1,.72);return g});
// Head: one sphere sculpted into a skull, cheekbones, tapering jaw and a forward chin, with shallow eye sockets.
const headGeo=f=>geo('head'+f,()=>{const g=new THREE.SphereGeometry(.1,48,40),p=g.attributes.position,v=new THREE.Vector3();
  for(let k=0;k<p.count;k++){v.fromBufferAttribute(p,k).divideScalar(.1);let{x,y,z}=v;
    const low=Math.max(0,-y),front=Math.max(0,z);
    const jaw=1-(f?.42:.36)*Math.pow(low,1.6);x*=jaw;z*=1-.18*Math.pow(low,1.4)*(z<0?1.6:.4);
    if(y<-.45&&z>0)z+=.1*front*(Math.min(1,(-y-.45)*2.2))*(1-Math.min(1,Math.abs(x)*2.2)); // chin
    if(z>.5&&y>-.05&&y<.35)z-=.07*Math.exp(-(((Math.abs(x)-.38)/.16)**2+((y-.1)/.12)**2)); // eye sockets
    if(z>.3&&y>-.35&&y<0)x*=1+.06*Math.exp(-(((y+.15)/.15)**2)); // cheekbones
    if(y>.6)y-=.05*(y-.6); // flatter crown
    p.setXYZ(k,x*.1*.86,y*.1*1.08,z*.1*.97)}
  g.computeVertexNormals();return g});
const skirtGeo=()=>geo('skirt',()=>new THREE.CylinderGeometry(.15,.21,.42,28,1,true));
const limb=(k,r,l)=>geo(k,()=>new THREE.CapsuleGeometry(r,l,8,18));
const ball=(k,r,w=24,h=18)=>geo(k,()=>new THREE.SphereGeometry(r,w,h));
const block=(k,w,h,d)=>geo(k,()=>new THREE.BoxGeometry(w,h,d));
const hairCap=()=>geo('hcap',()=>new THREE.SphereGeometry(.112,30,18,0,Math.PI*2,0,Math.PI*.56));
const bobShell=()=>geo('bob',()=>new THREE.CylinderGeometry(.118,.112,.17,28,1,true,Math.PI*.18,Math.PI*1.64));

/**
 * o: {rnd, f (female), skin, hair, hairStyle, iris, glasses, jacket, top, tie, bottom, skirt, height,
 *     uniform:'tech' (teal work jacket + cargo pants with cyan piping), tablet, toolbox}
 * Any field left out is chosen with o.rnd (Math.random by default).
 */
export function buildHuman(o={}){
  const rnd=o.rnd||Math.random,f=o.f??rnd()<.48;
  const tech=o.uniform==='tech';
  if(tech)o={glasses:rnd()<.12,jacket:TECH.jacket,top:'#eef1f5',tie:false,skirt:false,bottom:TECH.jacket,
    hairStyle:f?pick(rnd,['bun','pony','bob']):pick(rnd,['side','short','side']),...o};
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
  const parts={root:new THREE.Group(),sh:[],el:[],hp:[],kn:[],eyes:[],hands:[],look,f};
  const trim=material(TECH.trim,{rough:.35,sheen:.3}),rib=material(TECH.rib,{rough:.8,sheen:.25});
  const mesh=(g,m,x,y,z,par,shadow=true)=>{const me=new THREE.Mesh(g,m);me.position.set(x,y,z);me.castShadow=shadow;me.receiveShadow=true;par.add(me);return me};
  parts.root.scale.setScalar(look.height);
  const hips=new THREE.Group();hips.position.y=.95;parts.root.add(hips);parts.hips=hips;
  mesh(pelvisGeo(f),bottom,0,.02,0,hips);
  if(!tech&&(!look.skirt||!f))mesh(geo('beltG'+f,()=>new THREE.CylinderGeometry(f?.147:.139,f?.147:.139,.035,28)),belt,0,.07,0,hips,false).scale.z=.74;
  if(f&&look.skirt){const sm=bottom.clone();sm.side=THREE.DoubleSide;const s=mesh(skirtGeo(),sm,0,-.14,0,hips);s.scale.z=.78}
  const chest=new THREE.Group();chest.position.y=.05;hips.add(chest);parts.chest=chest;
  mesh(torsoGeo(f),jacket,0,0,0,chest);
  // shirt front, collar, lapels, tie
  if(tech){
    // work jacket: zip, stand collar over a white shirt collar, cyan yoke piping, flap pockets, name badge, rib hem
    mesh(block('zip',.008,.46,.006),material('#141a20',{rough:.4,metal:.4}),0,.24,.121,chest,false);
    mesh(block('zpull',.014,.028,.006),material('#9aa3ad',{rough:.3,metal:.8}),0,.4,.126,chest,false);
    mesh(block('shirtV',.06,.08,.01),top,0,.45,.106,chest,false);
    for(const s of [-1,1]){
      const c=mesh(block('tcol',.07,.05,.012),jacket,s*.045,.485,.085,chest,false);c.rotation.set(-.35,s*-.5,s*.25);
      const y=mesh(block('yoke',.13,.009,.006),trim,s*.085,.415,.112,chest,false);y.rotation.z=s*-.22;
      mesh(block('pflap',.075,.03,.012),jacket,s*.068,.33,.123,chest,false);
      mesh(block('ptrim',.075,.006,.006),trim,s*.068,.316,.13,chest,false);
      mesh(block('pocket',.07,.075,.006),jacket,s*.068,.275,.121,chest,false);
      const side=mesh(block('sidep',.006,.17,.006),trim,s*.1,.12,.104,chest,false);side.rotation.z=s*.06;
    }
    mesh(block('badge',.045,.014,.004),material('#d7dde3',{rough:.2,metal:.85}),-.068,.36,.13,chest,false);
    mesh(geo('hem',()=>new THREE.CylinderGeometry(.138,.134,.05,28)),rib,0,.02,0,chest).scale.z=.74;
  }else if(look.jacket){
    mesh(block('shirtV',.085,.2,.01),top,0,.39,.112,chest,false);
    for(const s of [-1,1]){const lp=mesh(block('lapel',.05,.2,.012),jacket,s*.055,.39,.112,chest,false);lp.rotation.z=s*.32;lp.rotation.y=-s*.25}
    for(let k=0;k<2;k++)mesh(ball('btn',.009,8,6),material('#1a1a1a',{rough:.3}),0,.17+k*.08,.121,chest,false);
  }
  mesh(geo('collar',()=>new THREE.TorusGeometry(.05,.012,8,20,Math.PI*1.3)),top,0,.49,.012,chest,false).rotation.set(Math.PI/2,0,Math.PI*.85);
  if(look.tie){mesh(block('tie',.032,.22,.01),material(pick(rnd,['#7d1f2a','#1f3a6d','#2f2f35','#5a4630']),{rough:.4,sheen:.5}),0,.37,.124,chest,false);mesh(block('knot',.03,.03,.02),material('#7d1f2a'),0,.48,.12,chest,false)}
  mesh(geo('neck',()=>new THREE.CylinderGeometry(.037,.046,.11,18)),skin,0,.53,0,chest);
  // ---- head ----
  const head=new THREE.Group();head.position.y=.57;chest.add(head);parts.head=head;
  mesh(headGeo(f),skin,0,.112,-.005,head);
  for(const s of [-1,1]){
    const ear=mesh(ball('ear',.024,14,10),skin,s*.088,.1,-.005,head);ear.scale.set(.38,1,.72);
    const e=new THREE.Group();e.position.set(s*.034,.112,.074);head.add(e);
    mesh(ball('eyeW',.0155,16,12),white,0,0,0,e,false).scale.set(1.15,.78,.6);
    mesh(ball('iris',.0085,14,10),iris,0,0,.0068,e,false).scale.set(1,1,.5);
    mesh(ball('pupil',.0042,10,8),pupil,0,0,.0098,e,false);
    const l=mesh(ball('lid',.017,16,10),lid,0,.004,.001,e,false);l.scale.set(1.15,.42,.66);
    parts.eyes.push(e);
    const b=mesh(block('brow',.034,.0045,.008),brow,s*.036,.137,.084,head,false);b.rotation.z=-s*.14;
  }
  const nose=new THREE.Group();nose.position.set(0,.088,.083);head.add(nose);
  mesh(limb('bridge',.0075,.032),skin,0,.01,.006,nose,false).rotation.x=-.38;
  mesh(ball('tip',.0105,14,10),skin,0,-.012,.013,nose,false).scale.set(1,.9,.9);
  for(const s of [-1,1])mesh(ball('nostril',.0062,10,8),skin,s*.0095,-.016,.006,nose,false);
  {const u=mesh(limb('lipU',.0042,.03),lipU,0,.05,.078,head,false);u.rotation.z=Math.PI/2;u.scale.z=.7}
  {const l=mesh(limb('lipL',.0052,.024),lipL,0,.042,.076,head,false);l.rotation.z=Math.PI/2;l.scale.z=.75}
  if(o.smile??rnd()<.7){mesh(block('teeth',.024,.005,.004),white,0,.046,.081,head,false);
    for(const s of [-1,1]){const c=mesh(limb('corner',.004,.01),lipU,s*.019,.05,.075,head,false);c.rotation.z=Math.PI/2+s*.7}}
  // ---- hair ----
  const hc=mesh(hairCap(),hair,0,.122,-.012,head);hc.scale.set(.93,1.02,1.03);hc.rotation.x=-.5; // hairline above the brows, longer at the nape
  const hs=look.hairStyle;
  mesh(ball('hback',.095,28,20),hair,0,.1,-.03,head).scale.set(.9,.82,.86);
  if(hs==='short'||hs==='crew'){const fr=mesh(ball('fringe',.06,20,14),hair,0,.19,.045,head,false);fr.scale.set(1.45,.42,.85);fr.rotation.x=.35;if(hs==='crew')hc.scale.multiplyScalar(.97)}
  if(hs==='side'){const fr=mesh(ball('sidefr',.065,20,14),hair,.012,.196,.04,head,false);fr.scale.set(1.5,.5,.95);fr.rotation.set(.35,0,-.22)}
  if(hs==='long'){const back=mesh(limb('hairBack',.085,.2),hair,0,.02,-.06,head);back.scale.set(1.15,1,.55);for(const s of [-1,1]){const sd=mesh(limb('hairSide',.03,.18),hair,s*.082,.02,.015,head);sd.rotation.z=s*.08}}
  if(hs==='bob'){const b=mesh(bobShell(),hair,0,.09,-.008,head);b.scale.set(.93,1,1)}
  if(hs==='bun')mesh(ball('bun',.045,18,14),hair,0,.18,-.095,head);
  if(hs==='pony'){const p=mesh(limb('pony',.03,.15),hair,0,.06,-.13,head);p.rotation.x=.4;mesh(ball('tieb',.018,10,8),material('#1a1a1a'),0,.14,-.11,head,false)}
  if(f&&hs!=='bob'){const fr=mesh(ball('ffr',.062,20,14),hair,0,.19,.045,head,false);fr.scale.set(1.45,.42,.85);fr.rotation.x=.4}
  if(look.glasses){for(const s of [-1,1]){const r=mesh(geo('lens',()=>new THREE.TorusGeometry(.019,.0028,8,22)),frame,s*.034,.112,.093,head,false);r.scale.y=.82;mesh(block('arm',.003,.003,.09),frame,s*.07,.115,.05,head,false)}mesh(block('br',.02,.003,.004),frame,0,.115,.094,head,false)}
  // ---- arms ----
  const w=f?.9:1;
  for(const s of [-1,1]){
    const sh=new THREE.Group();sh.position.set(s*.168*w,.445,0);chest.add(sh);
    mesh(ball('shoulder',.056,20,14),jacket,-s*.012,-.006,0,sh).scale.set(1,.9,.95);
    mesh(limb('upper',.05,.19),jacket,0,-.14,0,sh);
    const el=new THREE.Group();el.position.y=-.29;sh.add(el);
    mesh(limb('fore',.042,.18),jacket,0,-.12,0,el);
    if(tech)mesh(geo('rcuff',()=>new THREE.CylinderGeometry(.045,.043,.045,16)),rib,0,-.225,0,el,false);
    else if(look.jacket)mesh(geo('cuff',()=>new THREE.CylinderGeometry(.04,.041,.025,16)),top,0,-.235,0,el,false);
    const hand=new THREE.Group();hand.position.set(0,-.29,.005);el.add(hand);
    mesh(ball('palm',.046,18,14),skin,0,0,0,hand).scale.set(.62,1.05,.36);
    for(let k=0;k<4;k++)mesh(limb('finger',.0085,.045),skin,(k-1.5)*.014,-.055,.004,hand,false);
    const th=mesh(limb('thumb',.0105,.035),skin,s*-.026,-.012,.014,hand,false);th.rotation.z=s*.6;
    parts.sh.push(sh);parts.el.push(el);parts.hands.push(hand);
  }
  // ---- legs ----
  const legM=f&&look.skirt?skin:bottom;
  for(const s of [-1,1]){
    const hp=new THREE.Group();hp.position.set(s*(f?.078:.082),-.03,0);hips.add(hp);
    mesh(limb('thigh'+f,f?.066:.07,.34),bottom,0,-.235,0,hp);
    if(tech){mesh(block('cargo',.02,.12,.1),bottom,s*.068,-.3,0,hp,false);mesh(block('ctrim',.022,.006,.1),trim,s*.07,-.24,0,hp,false)}
    const kn=new THREE.Group();kn.position.y=-.45;hp.add(kn);
    mesh(limb('shin'+f,f?.05:.056,.32),legM,0,-.22,0,kn);
    const sh=mesh(limb('shoe'+f,f?.036:.045,f?.13:.16),shoe,0,-.455,.045,kn);sh.rotation.x=Math.PI/2;sh.scale.set(f?.9:1,1,.75);
    if(f&&look.skirt)mesh(block('heel',.025,.05,.025),shoe,0,-.47,-.04,kn,false);
    parts.hp.push(hp);parts.kn.push(kn);
  }
  // props held by technicians: tablet in the hand that the stand pose raises (index 1), toolbox in the other
  if(o.tablet&&parts.hands[1]){const t=new THREE.Group();t.position.set(0,-.03,.1);t.rotation.set(-.35,0,0);parts.hands[1].add(t);
    mesh(block('tab',.17,.012,.24),material('#3a3f46',{rough:.35,metal:.6}),0,0,0,t);
    mesh(block('tabS',.155,.002,.222),material('#0d1824',{rough:.2}),0,.007,0,t,false).material=new THREE.MeshStandardMaterial({color:'#0d1824',emissive:'#2f8fb8',emissiveIntensity:.5,roughness:.2})}
  if(o.toolbox&&parts.hands[0]){const b=new THREE.Group();b.position.set(0,-.2,0);parts.hands[0].add(b);
    const shell=material('#2f3338',{rough:.45,coat:.4});
    mesh(block('tbox',.34,.22,.12),shell,0,-.06,0,b);
    for(const s of [-1,1]){mesh(block('tbT',.006,.12,.004),trim,s*.15,-.06,.062,b,false);mesh(block('latch',.04,.03,.01),material('#a7b0b9',{rough:.3,metal:.8}),s*.08,.04,.062,b,false)}
    mesh(block('thandle',.11,.025,.03),shell,0,.07,0,b);}
  return parts;
}
// Technician uniform colours, matched to the reference photo the user supplied (teal work suit, cyan piping).
const TECH={jacket:'#1e4555',trim:'#19c2c8',rib:'#1a3c4a'};

// Posing helpers on the shared rig.
export function poseSit(p){p.hips.position.y=.52;p.hips.rotation.set(0,0,0);p.hp.forEach((h,j)=>{h.rotation.set(-1.5,0,(j?-1:1)*.06)});p.kn.forEach(k=>k.rotation.set(1.45,0,0))}
export function poseStand(p){p.hips.position.y=.95;p.hp.forEach((h,j)=>h.rotation.set(0,0,(j?-1:1)*.03));p.kn.forEach(k=>k.rotation.set(.02,0,0));p.sh.forEach((s,j)=>s.rotation.set(.05,0,(j?1:-1)*-.08));p.el.forEach(e=>e.rotation.set(-.12,0,0))}
export function blinkEyes(p,closed){for(const e of p.eyes)e.scale.y=closed?.12:1}
