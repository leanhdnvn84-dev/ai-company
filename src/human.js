import * as THREE from 'three';
import DATA from './people-data.json';

// Realistic staff figure shared by the office overview (office.js), the room scenes (people.js) and the lookbook.
// Body, face, hair, eyes and clothes come from MakeHuman (output is CC0), baked by scripts/build-people.py into
// /people/people.bin + textures. Joints exist at once; the skin and clothes appear when the files have loaded.
//
// Rig (pivots the animations turn): root › hips(y .95) › chest › head;  chest › sh[0..1] › el › hand;  hips › hp[0..1] › kn
const GEO={};const geo=(k,f)=>GEO[k]||(GEO[k]=f());
const MATS=new Map();
export function material(color,{rough=.6,metal=0,sheen=0,coat=0,tint=null}={}){
  const key=[color,rough,metal,sheen,coat,tint].join('|');
  if(!MATS.has(key))MATS.set(key,sheen||coat
    ?new THREE.MeshPhysicalMaterial({color,roughness:rough,metalness:metal,sheen,sheenRoughness:.6,sheenColor:tint?new THREE.Color(tint):new THREE.Color(color).lerp(new THREE.Color('#ffffff'),.35),clearcoat:coat,clearcoatRoughness:.35})
    :new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal}));
  return MATS.get(key);
}
const LOOKS={
  skin:['#ffffff','#fff3ea','#f7e3d6','#ecd0bd'],
  hair:['#2b1d15','#1d1512','#40291b','#17120f'],hairF:['#2b1d15','#1d1512','#4a2d1c','#6a4128','#17120f'],
  shirt:['#f4f2ee','#dfe8f2','#eef0e6','#cfe0d8','#d9d2c3'],top:['#2d4572','#7a2e3a','#2f5d50','#5a6e8c','#b85c45','#2e7d8c'],
  jacket:['#2a3954','#34363d','#4a4035','#2f463d'],pants:['#2a303c','#343946','#4a4f5c','#554636']
};
const pick=(rnd,a)=>a[Math.floor(rnd()*a.length)];
// name -> [hair mesh, face variant 0-4, hair colour or null, skin set]. Ten recognisable people per gender for the lookbook and avatars.
const PEOPLE={
  wavy:['long01',0,'#4a2d1c',1],ponyBangs:['ponytail01',1,'#2b1d15',1],bob:['bob02',2,'#1d1512',1],bun:['ponytail01',4,'#17120f',2,true],straight:['long01',3,'#17120f',2,true],
  halfup:['bob02',1,'#5a3823',2,true],braid:['braid01',0,'#2b1d15',2],waves:['bob02',4,'#6a4128',1],bobBangs:['long01',2,'#6a4128',1,true],hipony:['braid01',2,'#1d1512',1,true],
  short:['short01',0,'#17120f',1],side:['short04',1,'#1d1512',1],crew:['short02',2,'#17120f',2],quiff:['short01',2,'#2b1d15',1,true],undercut:['short04',3,'#17120f',2],
  curtain:['short03',4,'#40291b',2],curly:['short02',1,'#2b1d15',1,true],slick:['short04',4,'#2b1d15',1],textured:['short01',4,'#2b1d15',2],fringe:['short02',3,'#1d1512',1]
};
export const F_HAIR=Object.keys(PEOPLE).slice(0,10),M_HAIR=Object.keys(PEOPLE).slice(10);

/* ---------- loading ---------- */
let buffer=null;
export let peopleReady=null;
export function loadPeople(){
  return peopleReady||(peopleReady=fetch('/people/people.bin?v='+DATA.v).then(r=>{if(!r.ok)throw Error('people.bin '+r.status);return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}).then(b=>{buffer=b}));
}
const ARRAYS={int16:Int16Array,uint16:Uint16Array,int8:Int8Array,uint8:Uint8Array};
function unpack([off,n,c,type]){ // byte planes -> zigzag -> running sum per column (see put() in build-people.py)
  const src=new Uint8Array(buffer),out=new ARRAYS[type](n),wide=type.endsWith('16'),rows=n/c;
  for(let k=0;k<c;k++){let acc=0;for(let r=0;r<rows;r++){const at=off+k*rows+r;let z=src[at];if(wide)z|=src[at+n]<<8;acc+=z&1?-((z+1)>>1):z>>1;out[r*c+k]=acc}}
  return out;
}
const SCALE=1e-4;
// The light version shares every vertex with the full one and only has fewer triangles.
function farGeo(g,name,variant=0){
  if(!DATA[g].parts[name].l)return null;
  return geo(['far',g,name,variant].join('|'),()=>{const full=partGeo(g,name,variant),low=new THREE.BufferGeometry();for(const k in full.attributes)low.setAttribute(k,full.attributes[k]);low.morphAttributes=full.morphAttributes;low.morphTargetsRelative=full.morphTargetsRelative;low.boundingSphere=full.boundingSphere;low.setIndex(new THREE.BufferAttribute(unpack(DATA[g].parts[name].l),1));return low});
}
function partGeo(g,name,variant=0,filter=null,key=''){
  return geo(['part',g,name,variant,key].join('|'),()=>{
    const m=DATA[g].parts[name],geom=new THREE.BufferGeometry(),pos=Float32Array.from(unpack(m.p),v=>v*SCALE);
    const delta=d=>{const at=unpack(d[0]),v=unpack(d[1]),o=new Float32Array(m.n*3);at.forEach((i,k)=>{for(let a=0;a<3;a++)o[i*3+a]=v[k*3+a]*SCALE});return o};
    if(variant&&m.d)delta(m.d[variant-1]).forEach((v,i)=>{pos[i]+=v});
    geom.setAttribute('position',new THREE.BufferAttribute(pos,3));
    geom.setAttribute('normal',new THREE.BufferAttribute(unpack(m.nr),3,true));geom.setAttribute('uv',new THREE.BufferAttribute(unpack(m.uv),2,true));
    if(m.j){geom.setAttribute('skinIndex',new THREE.BufferAttribute(unpack(m.j),4));geom.setAttribute('skinWeight',new THREE.BufferAttribute(unpack(m.w),4,true))}
    let index=unpack(m.i);if(filter){const keep=[];for(let i=0;i<index.length;i+=3)if(filter(pos,index[i])&&filter(pos,index[i+1])&&filter(pos,index[i+2]))keep.push(index[i],index[i+1],index[i+2]);index=Uint16Array.from(keep)}
    geom.setIndex(new THREE.BufferAttribute(index,1));
    if(m.d&&(name==='head'||name==='lash')){geom.morphTargetsRelative=true;geom.morphAttributes.position=[new THREE.BufferAttribute(delta(m.d[4]),3)]}
    geom.computeBoundingSphere();return geom;
  });
}
const TEX=new Map(),loader=new THREE.TextureLoader();
const pending=[];
function tex(name,srgb=true){
  if(!TEX.has(name)){let done;pending.push(new Promise(r=>{done=r}));const t=loader.load('/people/'+name+'.webp?v='+DATA.v,done,undefined,done);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;TEX.set(name,t)}
  return TEX.get(name);
}
// Resolves when every figure built so far has its geometry and pictures (used for still images).
export async function peopleSettled(){await loadPeople();await Promise.resolve();await Promise.all(pending)}
const once=(key,make)=>{if(!MATS.has(key))MATS.set(key,make());return MATS.get(key)};
const cloth=(kind,color,rough=.82)=>once(['cloth',kind,color].join('|'),()=>new THREE.MeshStandardMaterial({color,map:tex('cloth_'+kind),normalMap:kind==='suit'?null:tex('cloth_'+kind+'_n',false),roughness:rough,side:THREE.DoubleSide}));
const skinMat=(g,set,tone)=>once(['skin',g,set,tone].join('|'),()=>new THREE.MeshPhysicalMaterial({color:tone,map:tex(`skin_${g}${set}`),roughness:.56,sheen:.25,sheenRoughness:.5,sheenColor:new THREE.Color('#ff9a7a')}));
const cutout=(name,color,cut=.4,extra={})=>once(['cut',name,color].join('|'),()=>new THREE.MeshStandardMaterial({color,map:tex(name),alphaTest:cut,side:THREE.DoubleSide,roughness:.52,...extra}));
const soft=(name,color,rough=.5)=>once(['soft',name,color].join('|'),()=>new THREE.MeshStandardMaterial({color,map:tex(name),transparent:true,depthWrite:false,alphaTest:.04,side:THREE.DoubleSide,roughness:rough}));
const eyeMat=()=>once('eye',()=>new THREE.MeshPhysicalMaterial({map:tex('eye'),roughness:.25,clearcoat:1,clearcoatRoughness:.04}));
const pickMat=()=>once('pick',()=>new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}));

const limb=(k,r,l)=>geo(k,()=>new THREE.CapsuleGeometry(r,l,8,18));
const ball=(k,r,w=24,h=18)=>geo(k,()=>new THREE.SphereGeometry(r,w,h));
const block=(k,w,h,d)=>geo(k,()=>new THREE.BoxGeometry(w,h,d));
const PARENT={hips:null,chest:'hips',head:'chest',sh0:'chest',sh1:'chest',el0:'sh0',el1:'sh1',hand0:'el0',hand1:'el1',hp0:'hips',hp1:'hips',kn0:'hp0',kn1:'hp1'};

/**
 * o: {rnd, f (female), person (a name from F_HAIR/M_HAIR), top, collarColor, bottom, jacket, height, glasses, skirtOk, skirt,
 *     apron, seated, cap, brim, badge (lanyard colour), headset, shield, tablet, toolbox, clipboard, folder, laptop, phone, trim}
 * Any field left out is chosen with o.rnd (Math.random by default).
 */
export function buildHuman(o={}){
  const rnd=o.rnd||Math.random,f=o.f??rnd()<.48,g=f?'f':'m',D=DATA[g],J=D.joints;
  const who=PEOPLE[o.person]||PEOPLE[pick(rnd,f?F_HAIR:M_HAIR)];
  const look={hair:o.cap?(f?pick(rnd,['ponytail01','bob02']):'short04'):who[0],mirror:o.person?!!who[4]:rnd()<.5,face:o.person?who[1]:Math.floor(rnd()*5),hairColor:o.hairColor||(o.person?who[2]:pick(rnd,f?LOOKS.hairF:LOOKS.hair)),set:o.person?who[3]:1+Math.floor(rnd()*2),tone:o.person?'#ffffff':pick(rnd,LOOKS.skin)};
  const uniform=!!o.outfit;
  const jacket=f?null:o.jacket!==undefined?o.jacket:(!uniform&&rnd()<.55?pick(rnd,LOOKS.jacket):null);
  const skirt=f&&(o.skirt??((uniform?o.skirtOk:true)&&!o.apron&&rnd()<.6));
  const kit=jacket?'suit':skirt?'skirt':'work';
  const top=o.top||pick(rnd,jacket?LOOKS.shirt:[...LOOKS.shirt,...LOOKS.top]),bottom=o.bottom||pick(rnd,LOOKS.pants),collar=o.collarColor||top;
  const height=o.height||(f?.93+rnd()*.05:.985+rnd()*.06),glasses=o.glasses??rnd()<.2;

  const root=new THREE.Group();root.scale.setScalar(height);
  const abs={...J,hips:[0,.95,0]},bones={};
  for(const n of DATA.bones){const b=bones[n]=new THREE.Bone();b.name=n;const p=PARENT[n],q=p?abs[p]:[0,0,0];b.position.set(abs[n][0]-q[0],abs[n][1]-q[1],abs[n][2]-q[2]);(p?bones[p]:root).add(b)}
  const skeleton=new THREE.Skeleton(DATA.bones.map(n=>bones[n]),DATA.bones.map(n=>new THREE.Matrix4().makeTranslation(-abs[n][0],-abs[n][1],-abs[n][2])));
  const {head,chest,hips}=bones;
  // forearms turn the palms down when the elbows bend to reach a desk
  [bones.hand0,bones.hand1].forEach((h,j)=>{const el=bones['el'+j];h.updateMatrix=function(){if(!h.userData.holds)h.rotation.y=(j?-1:1)*THREE.MathUtils.clamp((-el.rotation.x-.6)*2,0,.95);THREE.Object3D.prototype.updateMatrix.call(h)}});
  const mesh=(geom,mat,x,y,z,parent,shadow=true)=>{const m=new THREE.Mesh(geom,mat);m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=true;parent.add(m);return m};
  // an unseen body that receives clicks (the skinned meshes are skipped by the raycaster)
  const target=mesh(limb('pick',.19,.62),pickMat(),0,.2,0,chest,false);target.receiveShadow=false;

  const morphs=[],eye={_y:1,scale:{get y(){return eye._y},set y(v){eye._y=v;for(const m of morphs)m.morphTargetInfluences[0]=v<.5?1:0}}};
  const parts={root,hips,chest,head,f,sh:[bones.sh0,bones.sh1],el:[bones.el0,bones.el1],hands:[],hp:[bones.hp0,bones.hp1],kn:[bones.kn0,bones.kn1],eyes:[eye]};
  parts.hands=[0,1].map(j=>{const h=new THREE.Group(),a=abs['palm'+j],b=abs['hand'+j];h.position.set(a[0]-b[0],a[1]-b[1]+.02,a[2]-b[2]);bones['hand'+j].add(h);return h});

  const swaps=[],fine=[]; // parts with a light version; details hidden from afar
  const skinned=(name,mat,variant=0,shadow=true)=>{const m=new THREE.SkinnedMesh(partGeo(g,name,variant),mat);m.bind(skeleton,new THREE.Matrix4());m.castShadow=shadow;m.receiveShadow=true;m.frustumCulled=false;m.raycast=()=>{};root.add(m);const far=farGeo(g,name,variant);if(far)swaps.push([m,m.geometry,far]);return m};
  const rigid=(name,mat,variant=0,shadow=true,filter=null,key='')=>{const m=mesh(partGeo(g,name,variant,filter,key),mat,-abs.head[0],-abs.head[1],-abs.head[2],head,shadow);m.raycast=()=>{};const far=filter?null:farGeo(g,name,variant);if(far)swaps.push([m,m.geometry,far]);return m};
  loadPeople().then(()=>{
    const skin=skinMat(g,look.set,look.tone),v=look.face;
    const face=skinned('head',skin,v);morphs.push(face);skinned('hands',skin);if(D.parts['skin_'+kit])skinned('skin_'+kit,skin);if(kit==='skirt')skinned('tights',material('#2a2322',{rough:.7}));
    rigid('eyes',eyeMat(),v,false);const lash=rigid('lash',soft('lash_'+g,'#1a1210'),v,false);morphs.push(lash);fine.push(lash);rigid('brow',soft('brow_'+g,look.hairColor,.9),v,false);
    if(kit==='suit'){skinned('suit_jacket',cloth('suit',jacket));skinned('suit_pants',cloth('suit',bottom));skinned('suit_trim',cloth('suit',top),0,false)}
    else{skinned(kit+'_shirt',cloth(kit,top));skinned(kit+'_collar',cloth(kit,collar),0,false);skinned(kit+'_pants',cloth(kit,bottom))}
    skinned('shoes',once('shoes',()=>new THREE.MeshStandardMaterial({map:tex('shoes'),color:'#ffffff',roughness:.4})));
    // hair: a solid pass for the mass, then a blended pass for the fine strands at the edges
    const hairOn=(filter=null,key='')=>{const n='hair_'+look.hair,a=rigid(n,cutout(n,look.hairColor,.62),0,true,filter,key),b=rigid(n,soft(n,look.hairColor),0,false,filter,key);b.renderOrder=2;fine.push(b);if(look.mirror)for(const m of[a,b])m.scale.x=-1};
    if(o.cap){const [y,k,z0]=D.cap;hairOn((p,i)=>p[i*3+1]<y+k*(p[i*3+2]-z0)+.012,'cap');rigid('cap',once('capm|'+o.cap,()=>new THREE.MeshStandardMaterial({color:o.cap,roughness:.8,side:THREE.DoubleSide})));rigid('brim',once('capm|'+(o.brim||o.cap),()=>new THREE.MeshStandardMaterial({color:o.brim||o.cap,roughness:.75,side:THREE.DoubleSide})))}
    else hairOn();
    if(o.apron){const ap=once('apron|'+o.apron,()=>new THREE.MeshStandardMaterial({color:o.apron,roughness:.88,side:THREE.DoubleSide}));skinned('apron_top',ap);skinned('strap',ap,0,false);if(!o.seated)skinned('apron_low',ap)}
    else if(o.badge&&kit!=='suit')skinned('lanyard',once('lan|'+o.badge,()=>new THREE.MeshStandardMaterial({color:o.badge,roughness:.6,side:THREE.DoubleSide})),0,false);
    eye.scale.y=eye._y;
    // the face is drawn every frame, so it decides how much detail the whole figure shows next frame
    let isFar=false;const at=new THREE.Vector3(),cam=new THREE.Vector3();
    face.onBeforeRender=(r,s,camera)=>{const d=at.setFromMatrixPosition(head.matrixWorld).distanceTo(cam.setFromMatrixPosition(camera.matrixWorld)),f=isFar?d>9:d>10.5;
      if(f!==isFar){isFar=f;for(const [m,near,far] of swaps)m.geometry=f?far:near;for(const m of fine)m.visible=!f}};
  }).catch(e=>console.error('Không tải được mô hình người:',e));

  /* ---------- accessories ---------- */
  const inHead=(x,y,z)=>[x-abs.head[0],y-abs.head[1],z-abs.head[2]],[ex,ey,ez]=D.eye,[rx,ry,rz]=D.ear;
  if(o.badge&&!o.apron&&kit!=='suit'){const [y,z]=D.badge,c=new THREE.Group();c.position.set(0,y-1-.03,z+.012);chest.add(c);
    mesh(block('card',.058,.08,.004),material('#fbfaf6',{rough:.35}),0,0,0,c,false);mesh(block('cardT',.058,.018,.005),material(o.badge,{rough:.4}),0,.031,0,c,false);mesh(block('cardP',.022,.026,.005),material('#8d99a6',{rough:.5}),0,.002,0,c,false)}
  if(o.shield){const [x,y,z]=D.chestL;const s=mesh(geo('shieldG',()=>{const sh=new THREE.Shape();sh.moveTo(0,-.024);sh.quadraticCurveTo(.021,-.012,.02,.016);sh.lineTo(0,.023);sh.lineTo(-.02,.016);sh.quadraticCurveTo(-.021,-.012,0,-.024);return new THREE.ExtrudeGeometry(sh,{depth:.003,bevelSize:.0015,bevelThickness:.0015,bevelSegments:2})}),material('#cfd6de',{rough:.25,metal:.9}),x,y-1,z+.003,chest,false);s.rotation.y=.3}
  if(glasses){const fr=material('#22252b',{rough:.3,metal:.6}),z=ez+.022;for(const s of [-1,1]){const r=mesh(geo('lens',()=>new THREE.TorusGeometry(.0235,.0013,10,36)),fr,...inHead(s*(ex+.001),ey-.003,z-.002),head,false);r.scale.y=.82;r.rotation.y=s*.16;
      const len=z-rz-.005,t=mesh(block('temple',.002,.003,1),fr,...inHead(s*(ex+.0245+rx)/2*1.0,ey+.003,(z+rz)/2-.002),head,false);t.scale.z=len*1.04;t.rotation.y=-s*Math.atan2(rx-ex-.0245,len)}
    mesh(block('bridge',.017,.0025,.0025),fr,...inHead(0,ey+.002,z+.001),head,false)}
  if(o.headset){const m=material('#1b1d22',{rough:.4}),r=rx+.004,h=D.top+.008-ry;const band=mesh(geo('hsband',()=>new THREE.TorusGeometry(1,.06,8,32,Math.PI)),m,...inHead(0,ry,rz),head,false);band.scale.set(r,h,.11);
    for(const s of [-1,1]){const cup=mesh(geo('hscup',()=>new THREE.CylinderGeometry(.027,.029,.022,20)),m,...inHead(s*(rx+.006),ry,rz),head,false);cup.rotation.z=Math.PI/2}
    const a=new THREE.Vector3(...inHead(rx+.008,ry-.012,rz)),b=new THREE.Vector3(...inHead(.03,ey-.078,ez+.022)),mid=a.clone().lerp(b,.55);mid.x+=.03;mid.y-=.012;
    mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a,mid,b),16,.0026,6),m,0,0,0,head,false);mesh(ball('hstip',.0075,10,8),m,b.x,b.y,b.z,head,false)}
  if(o.tablet)holdable(1);if(o.clipboard||o.phone)holdable(1);
  function holdable(j){bones['hand'+j].userData.holds=true}
  const hold=(k,make)=>{if(!parts.hands[k])return;const g=new THREE.Group();parts.hands[k].add(g);make(g)};
  if(o.clipboard)hold(1,g=>{g.position.set(0,-.03,.1);g.rotation.set(-.35,0,0);mesh(block('cboard',.2,.012,.27),material('#8a6a45',{rough:.6}),0,0,0,g);
    mesh(block('cpaper',.18,.003,.22),material('#fafaf7',{rough:.6}),0,.008,.02,g,false);mesh(block('cclip',.07,.012,.03),material('#b7bec6',{rough:.3,metal:.8}),0,.012,-.12,g,false)});
  if(o.folder)hold(0,g=>{g.position.set(0,-.12,.02);mesh(block('folder',.024,.3,.23),material(o.badge||'#1f3a63',{rough:.5}),0,0,0,g);mesh(block('fpaper',.02,.28,.215),material('#f4f2ec',{rough:.6}),.002,.004,0,g,false)});
  if(o.laptop)hold(0,g=>{g.position.set(0,-.13,.02);mesh(block('lap',.022,.24,.33),material('#9aa3ad',{rough:.3,metal:.7}),0,0,0,g);mesh(ball('llogo',.012,8,6),material(o.trim||'#4fd1c5',{rough:.3}),.012,.02,0,g,false)});
  if(o.phone)hold(1,g=>{g.position.set(0,-.02,.05);g.rotation.set(-.5,0,0);mesh(block('phone',.07,.01,.14),material('#16181c',{rough:.25,metal:.5}),0,0,0,g);
    const scr=mesh(block('pscr',.062,.002,.125),material('#0d1824'),0,.006,0,g,false);scr.material=new THREE.MeshStandardMaterial({color:'#0d1824',emissive:'#e56b6b',emissiveIntensity:.35,roughness:.2})});
  if(o.tablet)hold(1,t=>{t.position.set(0,-.03,.1);t.rotation.set(-.35,0,0);mesh(block('tab',.17,.012,.24),material('#3a3f46',{rough:.35,metal:.6}),0,0,0,t);
    mesh(block('tabS',.155,.002,.222),once('tabscreen',()=>new THREE.MeshStandardMaterial({color:'#0d1824',emissive:'#2f8fb8',emissiveIntensity:.5,roughness:.2})),0,.007,0,t,false)});
  if(o.toolbox)hold(0,b=>{b.position.set(0,-.17,0);const shell=material('#c9302c',{rough:.45}),steel=material('#a7b0b9',{rough:.3,metal:.8});
    mesh(block('tbox',.13,.19,.34),shell,0,-.06,0,b);for(const s of [-1,1])mesh(block('latch',.01,.03,.04),steel,-.068,.0,s*.08,b,false);mesh(block('thandle',.03,.02,.12),material('#1c1f26',{rough:.6}),0,.12,0,b);for(const s of [-1,1])mesh(block('thleg',.02,.09,.012),material('#1c1f26',{rough:.6}),0,.08,s*.055,b)});
  return parts;
}

// Posing helpers on the shared rig.
export function poseSit(p){p.hips.position.y=.52;p.hips.rotation.set(0,0,0);p.hp.forEach((h,j)=>{h.rotation.set(-1.5,0,(j?-1:1)*.06)});p.kn.forEach(k=>k.rotation.set(1.45,0,0))}
export function poseStand(p){p.hips.position.y=.95;p.hp.forEach((h,j)=>h.rotation.set(0,0,(j?-1:1)*.03));p.kn.forEach(k=>k.rotation.set(.02,0,0));p.sh.forEach((s,j)=>s.rotation.set(.05,0,(j?1:-1)*-.08));p.el.forEach(e=>e.rotation.set(-.12,0,0))}
export function blinkEyes(p,closed){for(const e of p.eyes)e.scale.y=closed?.12:1}
