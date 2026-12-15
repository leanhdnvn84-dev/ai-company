import * as THREE from 'three';

// Computer-shop and repair-bench props shared by the office overview (office.js) and the room scenes (room.js):
// laptops, PC towers (closed with RGB, or open showing the motherboard), monitors, printers, retail boxes,
// soldering station, magnifier lamp, parts bins and a card terminal. Every builder returns a THREE.Group
// standing on y=0 and facing +z, so callers only position and rotate it. Sizes are in metres.
const MATS=new Map();
const mat=(color,{rough=.5,metal=0,glow=null,k=.8}={})=>{const key=[color,rough,metal,glow,k].join('|');
  if(!MATS.has(key))MATS.set(key,new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal,...(glow?{emissive:glow,emissiveIntensity:k}:{})}));return MATS.get(key)};
const GEO=new Map();const boxG=(w,h,d)=>{const key=w+'|'+h+'|'+d;if(!GEO.has(key))GEO.set(key,new THREE.BoxGeometry(w,h,d));return GEO.get(key)};
function part(g,w,h,d,m,x,y,z,shadow=true){const o=new THREE.Mesh(boxG(w,h,d),m);o.position.set(x,y,z);o.castShadow=shadow;o.receiveShadow=true;g.add(o);return o}
const group=()=>new THREE.Group();
export const SCREEN_COLORS=['#4fa8e0','#4fd1c5','#7f9cf5','#e8a04f','#7cc47f'];

export function laptop({open=true,screen='#4fa8e0',body='#2b2f36',back=false}={}){
  const g=group(),shell=mat(body,{rough:.35,metal:.6});
  part(g,.34,.018,.23,shell,0,.009,0);part(g,.29,.003,.1,mat('#15181d',{rough:.6}),0,.0195,.025,false);part(g,.09,.002,.06,mat('#3a3f46',{rough:.3}),0,.0195,.085,false);
  if(open){const lid=group();lid.position.set(0,.018,-.112);lid.rotation.x=-.28;g.add(lid);part(lid,.34,.22,.012,shell,0,.11,0);
    part(lid,.31,.19,.002,mat('#0d1824',{rough:.25,glow:screen,k:.9}),0,.112,.0072,false);}
  if(back){// bottom cover off: board and battery visible (repair bench)
    part(g,.3,.004,.19,mat('#2f6b3c',{rough:.6}),0,.0205,0,false);part(g,.12,.01,.08,mat('#22262c',{rough:.5}),-.07,.026,.04,false);part(g,.05,.008,.04,mat('#c9a15a',{metal:.7,rough:.3}),.08,.025,-.04,false)}
  return g;
}

export function tower({open=false,rgb='#4fd1c5'}={}){
  const g=group(),caseM=mat('#16191e',{rough:.35,metal:.5});
  part(g,.21,.46,.44,caseM,0,.24,0);part(g,.2,.02,.42,mat('#0f1114',{rough:.4}),0,.015,0);
  part(g,.005,.4,.01,mat('#000',{glow:rgb,k:1.4}),.095,.25,.222,false);part(g,.005,.4,.01,mat('#000',{glow:rgb,k:1.4}),-.095,.25,.222,false);
  for(const y of[.14,.3])part(g,.16,.13,.004,mat('#1c2026',{glow:rgb,k:.35}),0,y+.02,.222,false);
  if(open){// side panel removed: motherboard, RAM, GPU and CPU cooler on the +x side
    part(g,.004,.36,.32,mat('#1f5a37',{rough:.6}),.098,.27,-.02,false);
    for(const z of[-.02,0,.02])part(g,.012,.13,.006,mat('#2a2d33',{glow:'#c0392b',k:.3}),.104,.33,z+.08,false);
    part(g,.05,.05,.22,mat('#2a2d33',{rough:.4,metal:.4}),.124,.2,-.02);part(g,.004,.03,.2,mat('#000',{glow:rgb,k:1}),.15,.2,-.02,false);
    const fan=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.03,20),mat('#2a2d33',{rough:.4,metal:.5}));fan.rotation.z=Math.PI/2;fan.position.set(.12,.36,-.05);g.add(fan);
  }else part(g,.004,.42,.4,mat('#8fb4c4',{rough:.1,metal:.2}),.106,.24,0,false);
  return g;
}

export function monitor({w=.56,h=.33,screen='#4fa8e0'}={}){
  const g=group(),dark=mat('#16191e',{rough:.35,metal:.4});
  part(g,.2,.012,.15,dark,0,.006,0);part(g,.04,.2,.03,dark,0,.1,-.03);part(g,w,h,.025,dark,0,.2+h/2,0);
  part(g,w-.03,h-.03,.002,mat('#0d1824',{rough:.25,glow:screen,k:.85}),0,.2+h/2,.0135,false);return g;
}

export function printer(){
  const g=group();part(g,.44,.2,.36,mat('#e9ebee',{rough:.5}),0,.1,0);part(g,.4,.03,.12,mat('#c7ccd2',{rough:.5}),0,.215,-.08);
  part(g,.3,.01,.16,mat('#f7f7f5',{rough:.8}),0,.18,.2,false);part(g,.08,.03,.005,mat('#1c2026',{glow:'#4fd1c5',k:.6}),.13,.15,.181,false);return g;
}

// Retail box standing on a shelf: product colour on the face, white label and a coloured stripe.
export function productBox({w=.42,h=.3,d=.08,color='#1f2a3d',stripe='#4fa8e0'}={}){
  const g=group();part(g,w,h,d,mat(color,{rough:.6}),0,h/2,0);part(g,w*.92,h*.12,.002,mat(stripe,{rough:.4}),0,h*.2,d/2+.001,false);
  part(g,w*.5,h*.3,.002,mat('#f4f2ee',{rough:.7}),-w*.15,h*.6,d/2+.001,false);return g;
}

export function solderStation(){
  const g=group();part(g,.16,.09,.14,mat('#2a2d33',{rough:.4}),0,.045,0);part(g,.07,.03,.004,mat('#000',{glow:'#e8603c',k:1.2}),0,.06,.071,false);
  const iron=new THREE.Mesh(new THREE.CylinderGeometry(.008,.004,.18,10),mat('#c9a15a',{metal:.7,rough:.3}));iron.position.set(.12,.06,0);iron.rotation.z=1.1;g.add(iron);return g;
}

export function magnifier(){
  const g=group(),arm=mat('#e9ebee',{rough:.4});part(g,.12,.02,.12,arm,0,.01,0);part(g,.02,.32,.02,arm,0,.17,0);part(g,.02,.02,.2,arm,0,.33,.1);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.07,.012,10,28),arm);ring.position.set(0,.3,.21);ring.rotation.x=-1.2;g.add(ring);
  const lens=new THREE.Mesh(new THREE.CircleGeometry(.064,24),new THREE.MeshStandardMaterial({color:'#cfe8ff',emissive:'#fff6e0',emissiveIntensity:.5,transparent:true,opacity:.55}));lens.position.copy(ring.position);lens.rotation.x=-Math.PI/2+.37;g.add(lens);return g;
}

export function partsBin(color='#e88a5a'){
  const g=group();part(g,.2,.12,.28,mat(color,{rough:.6}),0,.06,0);part(g,.12,.03,.002,mat('#f4f2ee',{rough:.7}),0,.08,.141,false);return g;
}

export function cardTerminal(){
  const g=group();part(g,.08,.03,.15,mat('#1c2026',{rough:.4}),0,.015,0);part(g,.06,.002,.05,mat('#0d1824',{glow:'#4fd1c5',k:.7}),0,.031,-.03,false);return g;
}

// A full shelf of retail boxes (laptops, monitors, peripherals) along +x from the group's origin.
export function boxShelfRow(length,seed=1){
  const g=group();let x=0,k=seed;const cols=['#1f2a3d','#2b2c31','#f2f0ea','#22352f','#3d3428'],stripes=SCREEN_COLORS;
  while(x<length-.1){k=(k*9301+49297)%233280;const r=k/233280,kind=r<.55?0:r<.8?1:2;
    const dims=kind===0?{w:.42,h:.3,d:.08}:kind===1?{w:.6,h:.42,d:.14}:{w:.22,h:.18,d:.16};
    if(x+dims.w>length)break;
    const b=productBox({...dims,color:cols[Math.floor(r*97)%cols.length],stripe:stripes[Math.floor(r*53)%stripes.length]});
    b.position.x=x+dims.w/2;x+=dims.w+.03;g.add(b)}
  return g;
}
