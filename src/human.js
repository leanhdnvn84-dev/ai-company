import * as THREE from 'three';

// One articulated human figure shared by the office overview (office.js) and the room scenes (people.js).
// Closer to real proportions than the old capsule figures: tapered torso, separate pelvis, jaw and chin,
// sculpted face with painted blush and lips, large eyes with lashes, varied hair, glasses, lapels, belts,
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
// Women's hairstyles, after the 10-portrait reference sheet the user supplied:
// 1 long wavy, 2 high ponytail + bangs, 3 bob, 4 low bun, 5 long straight, 6 half-up + bangs,
// 7 side braid + flower, 8 shoulder waves, 9 bob + bangs, 10 sleek high ponytail
// Men's hairstyles (our own set; no male reference was supplied)
export const M_HAIR=['short','side','crew','quiff','undercut','curtain','curly','slick','textured','fringe'];
export const F_HAIR=['wavy','ponyBangs','bob','bun','straight','halfup','braid','waves','bobBangs','hipony'];

// Body and face shapes as lathe profiles so the silhouette tapers like a person instead of a pill.
const torsoGeo=(f)=>geo('torso'+f,()=>{const p=f
  ?[[.118,0],[.122,.06],[.135,.14],[.158,.24],[.162,.31],[.15,.38],[.13,.43],[.07,.49],[.045,.5]]
  :[[.13,0],[.135,.07],[.148,.15],[.168,.26],[.178,.34],[.172,.41],[.14,.46],[.07,.5],[.045,.51]];
  const g=new THREE.LatheGeometry(p.map(([r,y])=>new THREE.Vector2(r,y)),28);g.scale(1,1,.68);return g});
const pelvisGeo=f=>geo('pelvis'+f,()=>{const p=f?[[.045,-.13],[.12,-.11],[.152,-.05],[.148,.02],[.12,.06]]:[[.045,-.12],[.11,-.1],[.132,-.04],[.132,.02],[.13,.06]];
  const g=new THREE.LatheGeometry(p.map(([r,y])=>new THREE.Vector2(r,y)),24);g.scale(1,1,.72);return g});
// ---- face ----
// Head: one mesh sculpted into skull, cheeks, jaw, nose and lips. Vertices are packed towards the front so the
// nose and mouth are smooth while the back of the skull (under hair) stays cheap.
// Face shapes: jaw = how much the jaw narrows, cheek = extra cheek width, chin = forward chin, len = lower-face length.
export const FACES={
  f:{oval:{jaw:.36,cheek:.03,chin:.09,len:.95},round:{jaw:.27,cheek:.07,chin:.06,len:.89},heart:{jaw:.45,cheek:.06,chin:.1,len:.95}},
  m:{oval:{jaw:.32,cheek:.02,chin:.11,len:.99},square:{jaw:.2,cheek:.02,chin:.13,len:.99},long:{jaw:.34,cheek:0,chin:.12,len:1.04}}
};
const HW=.086,HH=.108,HD=.097,gs=(d,w)=>Math.exp(-((d/w)**2));
const headGeo=(f,shape)=>geo('head'+f+shape,()=>{const F=FACES[f?'f':'m'][shape],W=72,H=60,g=new THREE.PlaneGeometry(1,1,W,H),p=g.attributes.position,uv=g.attributes.uv;
  for(let k=0;k<p.count;k++){const i=k%(W+1),j=Math.floor(k/(W+1)),t=i/W*2-1,a=Math.sign(t)*Math.PI*Math.pow(Math.abs(t),1.5),th=j/H*Math.PI;
    let x=Math.sin(a)*Math.sin(th),y=Math.cos(th),z=Math.cos(a)*Math.sin(th);const X=x,Y=y,low=Math.max(0,-y),front=z>0;
    x*=1-F.jaw*Math.pow(low,1.7);x*=1+F.cheek*gs(Y+.28,.3);
    z*=1-.18*Math.pow(low,1.4)*(front?.4:1.6);
    if(front){
      z+=F.chin*gs(X,.34)*gs(Y+.86,.2);                                           // chin
      z-=.045*gs(Math.abs(X)-.42,.2)*gs(Y+.02,.17);                               // eye sockets
      z+=.035*gs(Math.abs(X)-.5,.2)*gs(Y+.3,.2);                                  // apples of the cheeks
      z+=(f?.075:.1)*gs(X,.085)*Math.max(0,Math.min(1,(.12-Y)/.4))*(Y>-.36?1:Math.max(0,1+(Y+.36)/.06)); // bridge
      z+=(f?.12:.13)*gs(X,f?.115:.13)*gs(Y+.31,.085);                              // tip
      z+=.05*gs(Math.abs(X)-(f?.13:.155),.055)*gs(Y+.345,.055);                    // wings
      z+=.045*gs(X,.24)*gs(Y+.545,.07);                                            // lips
      z-=.02*gs(X,.2)*gs(Y+.655,.05);                                              // dip under the lower lip
    }
    if(Y<0)y*=F.len;if(Y>.6)y-=.05*(Y-.6);
    p.setXYZ(k,x*HW,y*HH,z*HD);
    uv.setXY(k,front?.5+X*HW/.2:(X<0?.01:.99),front?.5+Y*HH/.24:.99)}
  g.computeVertexNormals();return g});
const faceZ=(x,y)=>HD*Math.sqrt(Math.max(0,1-(x/HW)**2-(y/HH)**2)); // skin depth near eyes and brows (y from head centre)
const canvasTexture=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t};
// Painted skin: blush, lid shadow, nostrils and mouth, on top of the plain skin tone.
function faceMaterial(skin,f,teeth){const key='face|'+skin+f+teeth;if(MATS.has(key))return MATS.get(key);
  const N=512,X=x=>(.5+x/.2)*N,Y=y=>(.5-y/.24)*N;
  const map=canvasTexture(N,N,c=>{c.fillStyle=skin;c.fillRect(0,0,N,N);
    const glow=(x,y,rx,ry,rgb,al)=>{c.save();c.translate(X(x),Y(y));c.scale(rx/.2*N,ry/.24*N);const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,`rgba(${rgb},${al})`);g.addColorStop(.5,`rgba(${rgb},${al*.55})`);g.addColorStop(1,`rgba(${rgb},0)`);c.fillStyle=g;c.beginPath();c.arc(0,0,1,0,7);c.fill();c.restore()};
    for(const s of [-1,1]){glow(s*.05,-.028,.03,.024,'235,92,92',f?.42:.2);glow(s*.036,.006,.03,.022,f?'150,70,60':'120,70,50',f?.3:.2);glow(s*.0095,-.0405,.0052,.0032,'90,35,25',.75)}
    glow(0,-.033,.014,.01,'235,110,95',.2);glow(0,-.072,.02,.006,'120,60,45',.2);
    const w=f?.0235:.0265,m=-.0575,up=.0065,lip=f?'#cf5a58':'#b9705f',low=f?'#dd716b':'#c98272';
    const curve=(x0,y0,x1,y1,x2,y2)=>c.quadraticCurveTo(X(x1),Y(y1),X(x2),Y(y2));
    const open=teeth?.0085:0;
    c.lineJoin='round';
    c.fillStyle=low;c.beginPath();c.moveTo(X(-w),Y(m+up));curve(0,0,0,m-.0165-open*1.5,w,m+up);curve(0,0,0,m-.0045,-w,m+up);c.fill();
    c.fillStyle=lip;c.beginPath();c.moveTo(X(-w),Y(m+up));c.bezierCurveTo(X(-w*.55),Y(m+.006),X(-w*.25),Y(m+(f?.0085:.0055)),X(0),Y(m+(f?.0045:.003)));c.bezierCurveTo(X(w*.25),Y(m+(f?.0085:.0055)),X(w*.55),Y(m+.006),X(w),Y(m+up));curve(0,0,0,m-.0065,-w,m+up);c.fill();
    if(teeth){const e=w*.86;c.fillStyle='#fffaf4';c.beginPath();c.moveTo(X(-e),Y(m+up-.0012));curve(0,0,0,m-.0052,e,m+up-.0012);curve(0,0,0,m-.005-open*1.7,-e,m+up-.0012);c.fill();c.strokeStyle='rgba(120,40,40,.55)';c.lineWidth=2;c.stroke()}
    else{c.strokeStyle='rgba(110,35,35,.8)';c.lineWidth=2.6;c.beginPath();c.moveTo(X(-w),Y(m+up));curve(0,0,0,m-.0062,w,m+up);c.stroke();
      c.strokeStyle='rgba(255,235,230,.35)';c.lineWidth=5;c.lineCap='round';c.beginPath();c.moveTo(X(-.007),Y(m-.0062));curve(0,0,0,m-.0078,.007,m-.0062);c.stroke()}
    for(const s of [-1,1])glow(s*(w+.002),m+up,.005,.006,'130,55,45',.45)});
  const mat=new THREE.MeshPhysicalMaterial({map,roughness:.5,sheen:.4,sheenRoughness:.6,sheenColor:new THREE.Color('#ff8f73')});MATS.set(key,mat);return mat}
// Eyeball seen from the front: sclera, iris with a lit lower rim, pupil and two catchlights.
function eyeMaterial(iris){const key='eye|'+iris;if(MATS.has(key))return MATS.get(key);
  const map=canvasTexture(256,256,c=>{c.fillStyle='#fdfbf8';c.fillRect(0,0,256,256);
    let g=c.createLinearGradient(0,0,0,120);g.addColorStop(0,'rgba(90,70,80,.6)');g.addColorStop(1,'rgba(90,70,80,0)');c.fillStyle=g;c.fillRect(0,0,256,120);
    c.save();c.translate(128,116);c.scale(.8,1);const R=104; // the eyeball mesh is wider than tall
    g=c.createRadialGradient(0,30,6,0,0,R);g.addColorStop(0,new THREE.Color(iris).lerp(new THREE.Color('#c07a3c'),.62).getStyle());g.addColorStop(.62,new THREE.Color(iris).lerp(new THREE.Color('#7a431f'),.45).getStyle());g.addColorStop(1,'#120a07');
    c.fillStyle=g;c.beginPath();c.arc(0,0,R,0,7);c.fill();c.fillStyle='#070505';c.beginPath();c.arc(0,4,46,0,7);c.fill();
    c.fillStyle='#fff';c.beginPath();c.arc(30,-30,20,0,7);c.fill();c.globalAlpha=.75;c.beginPath();c.arc(-28,34,9,0,7);c.fill();c.restore()});
  const mat=new THREE.MeshPhysicalMaterial({map,roughness:.18,clearcoat:.6,clearcoatRoughness:.1});MATS.set(key,mat);return mat}
const eyeGeo=()=>geo('eyeball',()=>{const g=new THREE.SphereGeometry(1,24,18),p=g.attributes.position,uv=g.attributes.uv;for(let k=0;k<p.count;k++)uv.setXY(k,.5+p.getX(k)*.5,.5+p.getY(k)*.5);return g});
// Tube along f(t)->[x,y,z] whose radius follows r(t); used for hair locks, brows and lashes.
const taper=(n,f,r,seg=28,rad=10)=>{const c=new THREE.CatmullRomCurve3(Array.from({length:n},(_,k)=>new THREE.Vector3(...f(k/(n-1))))),g=new THREE.TubeGeometry(c,seg,1,rad,false),p=g.attributes.position,q=new THREE.Vector3(),v=new THREE.Vector3();
  for(let i=0;i<p.count;i++){const t=Math.floor(i/(rad+1))/seg;c.getPointAt(t,q);v.fromBufferAttribute(p,i).sub(q).multiplyScalar(r(t)).add(q);p.setXYZ(i,v.x,v.y,v.z)}
  g.computeVertexNormals();return g};
const skirtGeo=()=>geo('skirt',()=>new THREE.CylinderGeometry(.15,.21,.42,28,1,true));
const limb=(k,r,l)=>geo(k,()=>new THREE.CapsuleGeometry(r,l,8,18));
const ball=(k,r,w=24,h=18)=>geo(k,()=>new THREE.SphereGeometry(r,w,h));
const block=(k,w,h,d)=>geo(k,()=>new THREE.BoxGeometry(w,h,d));
const hairCap=()=>geo('hcap',()=>new THREE.SphereGeometry(.112,30,18,0,Math.PI*2,0,Math.PI*.56));

/**
 * o: {rnd, f (female), skin, hair, hairStyle, iris, glasses, jacket, top, tie, bottom, skirt, height,
 *     uniform:'tech' (teal work jacket + cargo pants with cyan piping), tablet, toolbox,
 *     outfit:'suit'|'blazer'|'polo'|'vest'|'hoodie'|'shirt' (department look, see uniforms.js), collarColor, pocket, trim,
 *     badge (lanyard ID card colour), headset, shield, skirtOk, clipboard, folder, laptop, phone}
 * Any field left out is chosen with o.rnd (Math.random by default).
 */
export function buildHuman(o={}){
  const rnd=o.rnd||Math.random,f=o.f??rnd()<.48;
  const tech=o.uniform==='tech';
  if(tech)o={glasses:rnd()<.12,jacket:TECH.jacket,top:'#eef1f5',tie:false,skirt:false,bottom:TECH.jacket,
    hairStyle:f?pick(rnd,['bun','pony','bob']):pick(rnd,['side','short','side']),...o};
  const outfit=o.outfit||null;
  if(outfit&&o.skirt===undefined)o={...o,skirt:f&&o.skirtOk&&rnd()<.5};
  const look={
    skin:o.skin||pick(rnd,LOOKS.skin),hair:o.hair||pick(rnd,f&&rnd()<.3?['#4a2f1c','#5b3a22','#6b4a2e']:LOOKS.hair),iris:o.iris||pick(rnd,LOOKS.iris),
    face:o.face||pick(rnd,Object.keys(FACES[f?'f':'m'])),eye:o.eye||pick(rnd,[.95,1,1.06]),
    hairStyle:o.hairStyle||(f?pick(rnd,F_HAIR):pick(rnd,M_HAIR)),
    glasses:o.glasses??rnd()<.22,
    jacket:o.jacket!==undefined?o.jacket:(rnd()<(f?.35:.5)?pick(rnd,LOOKS.jacket):null),
    top:o.top||(rnd()<.55?pick(rnd,LOOKS.shirt):pick(rnd,LOOKS.top)),
    tie:typeof o.tie==='string'?(f&&outfit!=='shirt'?false:o.tie):(o.tie??(!f&&rnd()<.35)),
    skirt:o.skirt??(f&&rnd()<.5),
    bottom:o.bottom||(f&&o.skirt!==false?pick(rnd,LOOKS.skirt):pick(rnd,LOOKS.pants)),outfit,
    height:o.height||(f?.95+rnd()*.06:1+rnd()*.06)
  };
  const skin=material(look.skin,{rough:.52,sheen:.55,tint:'#ff8f73'}),hair=material(look.hair,{rough:.7,sheen:.6}),
    top=material(look.top,{rough:.8,sheen:outfit==='polo'?.08:.4}),jacket=look.jacket?material(look.jacket,{rough:.62,sheen:.35}):top,
    bottom=material(look.bottom,{rough:.72,sheen:.3}),shoe=material(f?'#2a1a14':'#141110',{rough:.3,coat:.8}),
    brow=material(look.hair,{rough:.8}),frame=material('#1c1c1f',{rough:.3,metal:.6}),belt=material('#20170f',{rough:.4});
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
  }else if(outfit==='vest'){
    // waistcoat over a shirt: deep V shows the shirt, four buttons, welt pockets
    mesh(block('shirtV',.09,.22,.01),top,0,.38,.112,chest,false);
    for(const s of [-1,1]){const e=mesh(block('vedge',.012,.24,.012),jacket,s*.045,.37,.118,chest,false);e.rotation.z=s*.2;mesh(block('welt',.06,.008,.006),jacket,s*.07,.2,.124,chest,false)}
    for(let k=0;k<4;k++)mesh(ball('btn',.008,8,6),material('#d8d2c4',{rough:.3,metal:.3}),0,.1+k*.055,.123,chest,false);
  }else if(outfit==='polo'){
    // polo: contrasting knit collar and a short placket with two buttons
    const cc=material(o.collarColor||look.top,{rough:.8,sheen:.3});
    for(const s of [-1,1]){const c=mesh(block('pcol',.07,.035,.014),cc,s*.042,.49,.07,chest,false);c.rotation.set(-.6,s*-.45,s*.28)}
    mesh(block('placket',.026,.1,.008),top,0,.43,.118,chest,false);
    for(let k=0;k<2;k++)mesh(ball('btn',.006,8,6),material('#f2efe8',{rough:.3}),0,.41+k*.035,.124,chest,false);
    mesh(geo('phem',()=>new THREE.CylinderGeometry(.139,.135,.02,28)),cc,0,.0,0,chest,false).scale.z=.74;
  }else if(outfit==='hoodie'){
    // hoodie: hood folded behind the neck, drawstrings, kangaroo pocket, ribbed cuffs and hem in the trim colour
    const tr=material(o.trim||'#4fd1c5',{rough:.5});
    const hood=mesh(geo('hood',()=>new THREE.TorusGeometry(.085,.035,12,24,Math.PI*1.25)),jacket,0,.5,-.035,chest);hood.rotation.set(Math.PI/2+.5,0,Math.PI*.875);
    for(const s of [-1,1]){mesh(limb('string',.004,.1),tr,s*.025,.4,.118,chest,false)}
    mesh(block('kpocket',.17,.09,.012),jacket,0,.12,.125,chest,false);mesh(block('kptrim',.17,.006,.006),tr,0,.165,.131,chest,false);
    mesh(geo('hhem',()=>new THREE.CylinderGeometry(.139,.135,.04,28)),tr,0,.0,0,chest,false).scale.z=.74;
  }else if(outfit==='shirt'){
    mesh(block('placket',.02,.4,.008),top,0,.28,.118,chest,false);
    for(let k=0;k<4;k++)mesh(ball('btn',.0055,8,6),material('#3a3d44',{rough:.3}),0,.14+k*.08,.124,chest,false);
  }else if(look.jacket){
    mesh(block('shirtV',.085,.2,.01),top,0,.39,.112,chest,false);
    for(const s of [-1,1]){const lp=mesh(block('lapel',.05,.2,.012),jacket,s*.055,.39,.112,chest,false);lp.rotation.z=s*.32;lp.rotation.y=-s*.25}
    for(let k=0;k<2;k++)mesh(ball('btn',.009,8,6),material('#1a1a1a',{rough:.3}),0,.17+k*.08,.121,chest,false);
  }
  mesh(geo('collar',()=>new THREE.TorusGeometry(.05,.012,8,20,Math.PI*1.3)),top,0,.49,.012,chest,false).rotation.set(Math.PI/2,0,Math.PI*.85);
  if(look.tie){const tc=typeof look.tie==='string'?look.tie:pick(rnd,['#7d1f2a','#1f3a6d','#2f2f35','#5a4630']);mesh(block('tie',.032,.22,.01),material(tc,{rough:.4,sheen:.5}),0,.37,.124,chest,false);mesh(block('knot',.03,.03,.02),material(tc,{rough:.4,sheen:.5}),0,.48,.12,chest,false)}
  mesh(geo('neck'+f,()=>new THREE.CylinderGeometry(f?.036:.043,f?.045:.052,.11,20)),skin,0,.525,-.004,chest);
  if(o.pocket&&look.jacket){const pq=mesh(block('psq',.04,.018,.008),material(o.pocket,{rough:.5,sheen:.6}),-.085,.355,.128,chest,false);pq.rotation.z=.08}
  if(o.badge&&!o.apron){
    // company ID on a lanyard in the department colour: strap from the collar, white card with a coloured band
    const strap=material(o.badge,{rough:.6});
    for(const s of [-1,1]){const l=mesh(block('lany',.012,.2,.004),strap,s*.03,.38,.122,chest,false);l.rotation.z=s*-.14}
    mesh(block('clip',.016,.02,.008),material('#b7bec6',{rough:.3,metal:.8}),0,.275,.127,chest,false);
    mesh(block('card',.052,.072,.004),material('#f6f7f8',{rough:.3}),0,.225,.129,chest,false);
    mesh(block('cband',.052,.018,.005),strap,0,.252,.13,chest,false);
    mesh(block('cphoto',.018,.02,.005),material('#8a96a3',{rough:.5}),-.012,.218,.131,chest,false);
  }
  if(o.shield){const sh=mesh(geo('shield',()=>new THREE.CylinderGeometry(.022,.022,.006,6)),material('#c9ced6',{rough:.25,metal:.9}),.07,.37,.124,chest,false);sh.rotation.x=Math.PI/2}
  // ---- head ----
  // slightly larger than life, like the reference portraits, so the face reads from a distance
  const head=new THREE.Group();head.position.y=.528;head.scale.setScalar(1.17);chest.add(head);parts.head=head;
  const teeth=o.smile??rnd()<.5;
  mesh(headGeo(f,look.face),faceMaterial(look.skin,f,teeth),0,.112,-.005,head);
  const lash=material(f?'#0d0807':'#1c120e',{rough:.55}),ew=(f?.0195:.0175)*look.eye,eh=(f?.0152:.0122)*look.eye;
  for(const s of [-1,1]){
    const ear=mesh(ball('ear',.024,16,12),skin,s*.087,.1,-.008,head);ear.scale.set(.4,1,.7);ear.rotation.y=s*.25;
    const ex=.0365,ey=-.004;
    const e=new THREE.Group();e.position.set(s*ex,.112+ey,faceZ(ex,ey)-.0125);e.rotation.set(0,s*.4,s*(f?.07:.03));head.add(e);
    mesh(eyeGeo(),eyeMaterial(look.iris),0,0,0,e,false).scale.set(ew,eh,.0095);
    const arc=(k,r,a0,a1,off,wing)=>mesh(geo(k+f+s+look.eye,()=>taper(9,t=>{const a=a0+(a1-a0)*t,x=Math.cos(a)*ew*1.03,y=Math.sin(a)*eh*1.03;return [s*x,y+off,.0095*Math.sqrt(Math.max(0,1-(Math.cos(a)*.93)**2-(Math.sin(a)*.62)**2))*.6+.0008+(wing&&t<.15?.001:0)]},r,26,8)),k==='lid'?skin:lash,0,0,0,e,false);
    // upper lash line, heavier towards the outer corner; a soft lid fold above it
    arc('lash',t=>(f?.0026:.0016)*(1.12-t*.6)*Math.min(1,t*14+.25),-.02,Math.PI*.99,0,true);
    arc('lid',t=>.0022*Math.sin(Math.PI*t)**.5+.0002,.12,Math.PI*.93,.0026,false);
    if(f)for(let k=0;k<3;k++){const a=.12+k*.24;const l=mesh(geo('lashS'+s+k+look.eye,()=>taper(4,t=>[s*(Math.cos(a)*ew+t*(.0062-k*.001)),Math.sin(a)*eh+t*(.0034+k*.0016)+t*t*.0015,.0045+k*.0012],t=>.0009*(1-t*.85),8,6)),lash,0,0,0,e,false);l.castShadow=false}
    parts.eyes.push(e);
    mesh(geo('brow'+f+s,()=>taper(7,t=>{const x=.0155+t*.041,y=.0275+Math.sin(Math.min(1,t*1.25)*Math.PI*.62)*(f?.0075:.0045)-Math.max(0,t-.65)*.012;return [s*x,.112+y,faceZ(x,y)-.0045]},t=>(f?.0027:.0037)*Math.sin(Math.PI*Math.min(.97,.16+t*.82))**.7,22,8)),brow,0,0,0,head,false);
  }
  // ---- hair ----
  const hc=mesh(hairCap(),hair,0,.122,-.012,head);hc.scale.set(.93,1.02,1.03);hc.rotation.x=-.5; // hairline above the brows, longer at the nape
  const hs=look.hairStyle;
  if(o.cap)hc.scale.multiplyScalar(.96);
  mesh(ball('hback',.095,28,20),hair,0,.1,-.03,head).scale.set(.9,.82,.86);
  const cap=!!o.cap; // under a cap only the hair below the band is built
  // volume that follows the skull (concentric cap), so it reads as hair rather than a beret
  const vol=(theta,lift,{rx=-.3,rz=0,x=0,z=-.008,grow=1}={})=>{if(cap)return;const v=mesh(geo('vol'+theta,()=>new THREE.SphereGeometry(.114,32,18,0,Math.PI*2,0,Math.PI*theta)),hair,x,.122,z,head);v.scale.set(.95*grow,1.02+lift,1.04*grow);v.rotation.set(rx,0,rz);return v};
  // fringe shell hugging the forehead; half: 0 full, -1/1 one side only
  const shell=(to,from=.2)=>{if(cap)return;const m=mesh(geo('shell'+to,()=>new THREE.SphereGeometry(.114,30,12,Math.PI*.14,Math.PI*.72,Math.PI*from,Math.PI*(to-from))),hair,0,.122,-.004,head,false);m.scale.set(.93,1.02,1.01)};
  const swoop=(s,k=1)=>{if(cap)return;const c=mesh(ball('swoop',.05,20,14),hair,s*.043,.178,.062,head,false);c.scale.set(1.2*k,.66,.5);c.position.z=.056;c.rotation.set(-.35,s*.35,s*-.58)};
  const hairD=()=>{const m=hair.clone();m.side=THREE.DoubleSide;return m};
  const bobHair=len=>{const g=geo('bobL'+len,()=>new THREE.LatheGeometry([[.05,.1],[.088,.075],[.108,.03],[.115,-.02],[.118,-len*.6],[.108,-len],[.09,-len-.012]].map(([r,y])=>new THREE.Vector2(r,y)),36,Math.PI*.24,Math.PI*1.52));
    const b=mesh(g,hairD(),0,.115,-.012,head);b.scale.set(.95,1,1.02);
    for(const s of [-1,1]){const e=mesh(limb('bobE'+len,.019,len+.02),hair,s*.088,.115-len*.5,.03,head,false);e.scale.set(.7,1,1.3)}};
  // smooth tapering lock of hair along a curve f(t) -> [x,y,z]
  const strand=(key,n,fn,r0,r1)=>mesh(geo('st'+key,()=>taper(n,fn,t=>(r0+(r1-r0)*t)*Math.sqrt(Math.max(0,1-Math.max(0,(t-.86)/.14)**2))*Math.sqrt(Math.max(0,1-Math.max(0,(.06-t)/.06)**2)))),hair,0,0,0,head);
  const longBack=(len,wave)=>{const back=mesh(limb('hb'+len,.08,len),hair,0,.08-len/2,-.055,head);back.scale.set(1.16,1,.55);
    for(const s of [-1,1]){strand('lock'+len+wave+s,9,t=>[s*(.066+.03*Math.min(1,t*3)-.004*t)+(wave?Math.sin(t*10)*.013*t:0),.185-t*(len+.09),-.006+t*.036+(wave?Math.cos(t*10)*.009*t:0)],.027,.021);
      strand('lockb'+len+wave+s,9,t=>[s*(.064+.026*Math.min(1,t*3))+(wave?Math.sin(t*10+1.5)*.013*t:0),.18-t*(len+.08),-.036+t*.018],.036,.026)}};
  const tail=(y,len,wave)=>{strand('tail'+y+len+wave,12,t=>[wave?Math.sin(t*8)*.014*t:0,y+.03*Math.sin(t*2.6)-t*len,-.1-.07*Math.sin(t*2.4)],.036,.012);
    mesh(ball('tieb',.022,12,8),material('#2a1a12'),0,y+.008,-.108,head,false)};
  // men
  if(hs==='short')vol(.42,.07,{rx:-.32});
  if(hs==='crew')vol(.45,.0,{rx:-.4});
  if(hs==='side'){vol(.42,.07,{rx:-.3,rz:-.1});swoop(1,1.15)}
  if(hs==='quiff'){vol(.4,.1,{rx:-.3});if(!cap)for(let k=0;k<4;k++){const q=mesh(ball('qf',.04,20,14),hair,(k-1.5)*.028+.004,.219-Math.abs(k-1.5)*.007,.046-Math.abs(k-1.5)*.006,head,false);q.scale.set(1,.72,1.1);q.rotation.set(-.55,0,(k-1.5)*-.18-.12)}}
  if(hs==='undercut'){vol(.33,.16,{rx:-.2,rz:-.12,x:.004})}
  if(hs==='curtain'){vol(.4,.06);swoop(-1);swoop(1)}
  if(hs==='curly'&&!cap)for(let k=0;k<34;k++){const a=k*2.4,t=k/34,th=.12+t*1.25,r=.108;const x=Math.cos(a)*Math.sin(th)*r*.95,z=Math.sin(a)*Math.sin(th)*r-.012,y=.128+Math.cos(th)*r*1.05;if(z>.05&&y<.18)continue;mesh(ball('curl',.024,10,8),hair,x,y,z,head,false)}
  if(hs==='slick')vol(.44,.05,{rx:-.5,z:-.014});
  if(hs==='textured'){vol(.4,.05);if(!cap)for(let k=0;k<12;k++){const c=(k%6)-2.5,row=k<6?0:1;const t=mesh(limb('tuft',.018,.034),hair,c*.024,.204-Math.abs(c)*.007+row*.011,.058-row*.035,head,false);t.rotation.set(1.15-row*.2,0,c*-.2+(k%2?.22:-.18))}}
  if(hs==='fringe'){vol(.4,.05);shell(.38)}
  // women
  if(hs==='wavy'||hs==='straight'||hs==='long'){vol(.42,.03);longBack(hs==='wavy'?.26:.3,hs==='wavy');swoop(-1);swoop(1)}
  if(hs==='bob'){vol(.42,.03);bobHair(.1);swoop(-1);swoop(1)}
  if(hs==='bobBangs'){vol(.4,.03);bobHair(.13);shell(.42)}
  if(hs==='waves'){vol(.42,.05,{rz:-.06});longBack(.15,true);swoop(-1);swoop(1,1.15)}
  if(hs==='bun'){vol(.42,.02);swoop(-1);swoop(1);mesh(ball('bun',.05,20,16),hair,0,.045,-.118,head).scale.set(1.1,1,.85)}
  if(hs==='ponyBangs'){vol(.4,.03);shell(.41);tail(.19,.24,true)}
  if(hs==='pony'){vol(.42,.02);swoop(1,1.1);tail(.13,.2,false)}
  if(hs==='hipony')tail(.2,.3,false);
  if(hs==='halfup'){vol(.4,.04);shell(.41);longBack(.26,true);if(!cap)mesh(ball('hupknot',.035,14,10),hair,0,.19,-.1,head,false)}
  if(hs==='braid'){vol(.42,.03);swoop(-1);swoop(1);
    for(let k=0;k<8;k++)mesh(ball('brd',.027,14,10),hair,.078+(k%2?.007:-.007),.045-k*.034,.02+k*.008,head,false).scale.set(1-k*.05,1.1-k*.04,1-k*.05);
    for(let k=0;k<5;k++)mesh(ball('petal',.013,10,8),material('#fbf8f2',{rough:.5}),-.097+Math.cos(k*1.257)*.007,.135+Math.sin(k*1.257)*.016,.04+Math.cos(k*1.257)*.014,head,false);
    mesh(ball('fctr',.008,8,6),material('#f2c94c',{rough:.5}),-.107,.135,.044,head,false)}
  if(f&&rnd()<.5)for(const s of [-1,1])mesh(ball('pearl',.006,8,6),material('#f4efe6',{rough:.2,coat:.8}),s*.09,.075,.002,head,false);
  if(look.glasses){for(const s of [-1,1]){const r=mesh(geo('lens',()=>new THREE.TorusGeometry(.0235,.0016,10,32)),frame,s*.0365,.107,.098,head,false);r.scale.y=.86;r.rotation.y=s*.22;const t=mesh(block('arm',.0025,.003,.1),frame,s*.077,.112,.045,head,false);t.rotation.y=s*-.32}mesh(block('br',.022,.0025,.003),frame,0,.112,.103,head,false)}
  // ---- arms ----
  const w=f?.9:1;
  for(const s of [-1,1]){
    const sh=new THREE.Group();sh.position.set(s*.168*w,.445,0);chest.add(sh);
    const sleeve=outfit==='vest'?top:jacket;
    mesh(ball('shoulder',.056,20,14),sleeve,-s*.012,-.006,0,sh).scale.set(1,.9,.95);
    mesh(limb('upper',.05,.19),sleeve,0,-.14,0,sh);
    const el=new THREE.Group();el.position.y=-.29;sh.add(el);
    mesh(limb('fore',.042,.18),sleeve,0,-.12,0,el);
    if(outfit==='polo')mesh(geo('pcuff',()=>new THREE.CylinderGeometry(.045,.043,.04,16)),sleeve,0,-.225,0,el,false);
    if(outfit==='hoodie')mesh(geo('hcuff',()=>new THREE.CylinderGeometry(.045,.043,.04,16)),material(o.trim||'#4fd1c5',{rough:.5}),0,-.225,0,el,false);
    if(tech)mesh(geo('rcuff',()=>new THREE.CylinderGeometry(.045,.043,.045,16)),rib,0,-.225,0,el,false);
    else if(look.jacket&&outfit!=='hoodie'&&outfit!=='vest')mesh(geo('cuff',()=>new THREE.CylinderGeometry(.04,.041,.025,16)),top,0,-.235,0,el,false);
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
  if(o.apron){
    const ap=material(o.apron,{rough:.85,sheen:.2}),st=material('#2a1810',{rough:.7});
    mesh(block('apBib',.2,.4,.012),ap,0,.21,.124,chest,false);
    for(const s of [-1,1]){const sp=mesh(block('apStrap',.028,.2,.008),ap,s*.085,.44,.09,chest,false);sp.rotation.set(-.35,0,s*-.25)}
    if(!o.seated){const am=ap.clone();am.side=THREE.DoubleSide;mesh(geo('apSk',()=>new THREE.CylinderGeometry(.158,.19,.4,28,1,true,-1.15,2.3)),am,0,-.1,0,hips).scale.z=.86}
    mesh(block('apPocket',.1,.09,.006),ap,.04,.24,.134,chest,false);
    mesh(block('apSeam',.1,.004,.007),st,.04,.285,.137,chest,false);
    mesh(limb('pen',.0055,.045),material('#7a2a22',{rough:.4}),.065,.29,.133,chest,false);
    mesh(geo('apLogo',()=>new THREE.CircleGeometry(.018,20)),material(o.logo||'#f2c230',{rough:.4}),.04,.235,.139,chest,false);
    const wr=new THREE.Group();wr.position.set(.075,.4,.13);wr.rotation.z=-.5;chest.add(wr);const steel=material('#c3cad2',{rough:.25,metal:.9});
    mesh(block('wrH',.012,.11,.006),steel,0,0,0,wr,false);mesh(geo('wrJ',()=>new THREE.TorusGeometry(.016,.006,6,12,Math.PI*1.3)),steel,0,.065,0,wr,false);
  }
  if(o.cap){
    const cm=material(o.cap,{rough:.75,sheen:.3}),bm=material(o.brim||'#4a2c1a',{rough:.6});
    const crown=mesh(geo('capC',()=>new THREE.SphereGeometry(.124,32,18,0,Math.PI*2,0,Math.PI*.5)),cm,0,.16,-.008,head);crown.scale.set(.95,.93,1.03);
    const band=mesh(geo('capR',()=>new THREE.CylinderGeometry(.124,.123,.016,32,1,true)),cm,0,.155,-.008,head,false);band.scale.set(.95,1,1.03);
    const brim=mesh(geo('capB',()=>new THREE.CylinderGeometry(.1,.1,.009,32,1,false,-Math.PI*.5,Math.PI)),bm,0,.157,.074,head);brim.scale.set(1,1,1.05);brim.rotation.x=.2;
    const patch=new THREE.Group();patch.position.set(0,.214,.106);patch.rotation.x=-.46;head.add(patch);
    mesh(geo('capP',()=>new THREE.CircleGeometry(.03,28)),material('#fbf8f2',{rough:.5}),0,0,.004,patch,false);
    // left blank: the S logo goes here once the logo file is supplied
  }
  if(o.headset){const m=material('#1b1d22',{rough:.4});const band=mesh(geo('hsband',()=>new THREE.TorusGeometry(.1,.007,8,24,Math.PI)),m,0,.11,-.005,head,false);band.scale.set(1.0,1.32,1);
    for(const s of [-1,1]){const cup=mesh(geo('hscup',()=>new THREE.CylinderGeometry(.026,.026,.02,16)),m,s*.1,.11,-.005,head,false);cup.rotation.z=Math.PI/2}
    const mic=mesh(limb('hsmic',.004,.075),m,.07,.06,.055,head,false);mic.rotation.set(0,-.7,1.25);mesh(ball('hstip',.008,8,6),material(o.badge||'#1b1d22',{rough:.4}),.035,.045,.085,head,false)}
  const hold=(k,make)=>{if(!parts.hands[k])return;const g=new THREE.Group();parts.hands[k].add(g);make(g)};
  if(o.clipboard)hold(1,g=>{g.position.set(0,-.03,.1);g.rotation.set(-.35,0,0);mesh(block('cboard',.2,.012,.27),material('#8a6a45',{rough:.6}),0,0,0,g);
    mesh(block('cpaper',.18,.003,.22),material('#fafaf7',{rough:.6}),0,.008,.02,g,false);mesh(block('cclip',.07,.012,.03),material('#b7bec6',{rough:.3,metal:.8}),0,.012,-.12,g,false)});
  if(o.folder)hold(0,g=>{g.position.set(0,-.12,.02);mesh(block('folder',.024,.3,.23),material(o.badge||'#1f3a63',{rough:.5}),0,0,0,g);mesh(block('fpaper',.02,.28,.215),material('#f4f2ec',{rough:.6}),.002,.004,0,g,false)});
  if(o.laptop)hold(0,g=>{g.position.set(0,-.13,.02);mesh(block('lap',.022,.24,.33),material('#9aa3ad',{rough:.3,metal:.7}),0,0,0,g);mesh(ball('llogo',.012,8,6),material(o.trim||'#4fd1c5',{rough:.3}),.012,.02,0,g,false)});
  if(o.phone)hold(1,g=>{g.position.set(0,-.02,.05);g.rotation.set(-.5,0,0);mesh(block('phone',.07,.01,.14),material('#16181c',{rough:.25,metal:.5}),0,0,0,g);
    const scr=mesh(block('pscr',.062,.002,.125),material('#0d1824'),0,.006,0,g,false);scr.material=new THREE.MeshStandardMaterial({color:'#0d1824',emissive:'#e56b6b',emissiveIntensity:.35,roughness:.2})});
  return parts;
}
// Technician uniform colours, matched to the reference photo the user supplied (teal work suit, cyan piping).
const TECH={jacket:'#1e4555',trim:'#19c2c8',rib:'#1a3c4a'};

// Posing helpers on the shared rig.
export function poseSit(p){p.hips.position.y=.52;p.hips.rotation.set(0,0,0);p.hp.forEach((h,j)=>{h.rotation.set(-1.5,0,(j?-1:1)*.06)});p.kn.forEach(k=>k.rotation.set(1.45,0,0))}
export function poseStand(p){p.hips.position.y=.95;p.hp.forEach((h,j)=>h.rotation.set(0,0,(j?-1:1)*.03));p.kn.forEach(k=>k.rotation.set(.02,0,0));p.sh.forEach((s,j)=>s.rotation.set(.05,0,(j?1:-1)*-.08));p.el.forEach(e=>e.rotation.set(-.12,0,0))}
export function blinkEyes(p,closed){for(const e of p.eyes)e.scale.y=closed?.12:1}
