import * as THREE from 'three';

// Articulated low-poly figure: pivots at hips and shoulders so it can walk, sit and type.
const palettes={
  skin:['#e2b896','#c58f6e','#a06a4f','#edc7a8'],
  suit:['#1f2f44','#3b2f2a','#2d3d36','#4a3b5c','#5a2f35','#24384f'],
  shirt:['#f3efe6','#dbe7f1','#efe3d3'],
  hair:['#1b1410','#3a2618','#6b4a2c','#0f0f12','#8a8580']
};
const shared=new Map();
function sharedMaterial(color,roughness=.6,metalness=0){
  const key=color+roughness+metalness;
  if(!shared.has(key))shared.set(key,new THREE.MeshStandardMaterial({color,roughness,metalness}));
  return shared.get(key);
}
const geometries={};
function geometry(name,make){return geometries[name]||(geometries[name]=make())}

export function createPerson(seed=0,scale=1){
  const pick=(list,k)=>list[(seed*7+k*3)%list.length];
  const skin=sharedMaterial(pick(palettes.skin,1),.55),suit=sharedMaterial(pick(palettes.suit,2),.7),shirt=sharedMaterial(pick(palettes.shirt,3),.6),hair=sharedMaterial(pick(palettes.hair,4),.8),shoe=sharedMaterial('#151515',.35,.2);
  const root=new THREE.Group(),body=new THREE.Group();root.add(body);root.scale.setScalar(scale);
  const mesh=(geo,mat,x,y,z,parent)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m};
  const limb=geometry('limb',()=>new THREE.CapsuleGeometry(.07,.36,4,8)),arm=geometry('arm',()=>new THREE.CapsuleGeometry(.055,.32,4,8));
  // torso + jacket
  mesh(geometry('torso',()=>new THREE.CapsuleGeometry(.17,.34,4,10)),suit,0,1.12,0,body);
  mesh(geometry('collar',()=>new THREE.BoxGeometry(.12,.16,.02)),shirt,0,1.3,.155,body);
  const head=new THREE.Group();head.position.y=1.5;body.add(head);
  mesh(geometry('head',()=>new THREE.SphereGeometry(.13,16,12)),skin,0,.06,0,head);
  const hairMesh=mesh(geometry('hair',()=>new THREE.SphereGeometry(.137,16,10,0,Math.PI*2,0,Math.PI*.55)),hair,0,.075,-.01,head);hairMesh.rotation.x=-.25;
  // face: eyes (blink), brows, nose, mouth, ears
  const white=sharedMaterial('#f6f4f0',.3),pupil=sharedMaterial('#16120f',.2),lip=sharedMaterial('#a5655c',.6);
  const eyes=[-1,1].map(side=>{const e=new THREE.Group();e.position.set(side*.045,.08,.112);head.add(e);
    const w=new THREE.Mesh(geometry('eyeW',()=>new THREE.SphereGeometry(.02,10,8)),white);w.scale.set(1.15,.85,.55);e.add(w);
    const p=new THREE.Mesh(geometry('eyeP',()=>new THREE.SphereGeometry(.011,8,6)),pupil);p.position.z=.009;e.add(p);
    const brow=new THREE.Mesh(geometry('brow',()=>new THREE.BoxGeometry(.045,.009,.01)),hair);brow.position.set(side*.045,.115,.115);brow.rotation.z=-side*.12;head.add(brow);
    const ear=new THREE.Mesh(geometry('ear',()=>new THREE.SphereGeometry(.03,8,6)),skin);ear.position.set(side*.127,.06,0);ear.scale.set(.45,1,.75);head.add(ear);
    return e});
  const nose=new THREE.Mesh(geometry('nose',()=>new THREE.SphereGeometry(.02,8,6)),skin);nose.position.set(0,.05,.125);nose.scale.set(.8,1.2,1);head.add(nose);
  const mouth=new THREE.Mesh(geometry('mouth',()=>new THREE.BoxGeometry(.045,.009,.01)),lip);mouth.position.set(0,.005,.12);head.add(mouth);
  // hair style by seed: short, long, bun, ponytail
  const style=['short','long','short','bun','short','pony'][seed%6];
  if(style==='long'){mesh(geometry('hairBack',()=>new THREE.BoxGeometry(.24,.3,.07)),hair,0,-.02,-.09,head);for(const side of [-1,1])mesh(geometry('hairSide',()=>new THREE.BoxGeometry(.05,.22,.08)),hair,side*.11,0,-.02,head)}
  if(style==='bun')mesh(geometry('bun',()=>new THREE.SphereGeometry(.06,10,8)),hair,0,.17,-.11,head);
  if(style==='pony')mesh(geometry('pony',()=>new THREE.CapsuleGeometry(.04,.16,4,8)),hair,0,.0,-.15,head).rotation.x=.35;
  let blinkAt=2+(seed%5)*.7;
  const blink=t=>{const closed=t>blinkAt&&t<blinkAt+.12;if(t>blinkAt+.12)blinkAt=t+2+((seed*13+Math.floor(t))%40)/10;for(const e of eyes)e.scale.y=closed?.12:1};
  mesh(geometry('neck',()=>new THREE.CylinderGeometry(.05,.05,.08,8)),skin,0,1.42,0,body);
  const hips=new THREE.Group();hips.position.y=.82;body.add(hips);
  const legs=[-1,1].map(side=>{const pivot=new THREE.Group();pivot.position.set(side*.09,0,0);hips.add(pivot);mesh(limb,suit,0,-.25,0,pivot);mesh(geometry('shoe',()=>new THREE.BoxGeometry(.1,.07,.22)),shoe,0,-.5,.05,pivot);return pivot});
  const arms=[-1,1].map(side=>{const pivot=new THREE.Group();pivot.position.set(side*.22,1.34,0);body.add(pivot);mesh(arm,suit,0,-.2,0,pivot);mesh(geometry('hand',()=>new THREE.SphereGeometry(.05,8,6)),skin,0,-.42,0,pivot);return pivot});
  let pose='stand';
  const api={
    root,
    get pose(){return pose},
    stand(){pose='stand';body.position.set(0,0,0);legs.forEach(l=>l.rotation.set(0,0,0));arms.forEach(a=>a.rotation.set(0,0,0));head.rotation.set(0,0,0)},
    sit(){pose='sit';body.position.set(0,-.36,0);legs.forEach(l=>l.rotation.set(-Math.PI/2,0,0));arms.forEach(a=>a.rotation.set(-1.05,0,0))},
    // phase in radians; amount 0..1
    walk(phase,amount=1,t=phase/5){blink(t);if(pose!=='walk'){api.stand();pose='walk'}const s=Math.sin(phase)*.55*amount;legs[0].rotation.x=s;legs[1].rotation.x=-s;arms[0].rotation.x=-s*.8;arms[1].rotation.x=s*.8;body.position.y=Math.abs(Math.cos(phase))*.03*amount},
    type(t,intensity=1){blink(t);if(pose!=='sit')api.sit();arms[0].rotation.x=-1.05+Math.sin(t*14)*.07*intensity;arms[1].rotation.x=-1.05+Math.sin(t*14+1.7)*.07*intensity;head.rotation.x=.08+Math.sin(t*.7)*.04},
    idle(t){blink(t);if(pose==='sit'){head.rotation.y=Math.sin(t*.4)*.25}else{body.rotation.z=Math.sin(t*.9)*.015;head.rotation.y=Math.sin(t*.5)*.3}},
    gesture(t){blink(t);if(pose!=='stand')api.stand();arms[1].rotation.x=-1.2+Math.sin(t*2)*.25;arms[1].rotation.z=.2;head.rotation.y=Math.sin(t*.6)*.2}
  };
  return api;
}

// Moves a person along a closed loop of [x,z] points, turning to face the direction of travel.
export function createWalker(person,points,{speed=1,offset=0}={}){
  const segments=points.map((p,i)=>{const q=points[(i+1)%points.length];return {from:p,to:q,length:Math.hypot(q[0]-p[0],q[1]-p[1])}});
  const total=segments.reduce((sum,s)=>sum+s.length,0);
  let heading=0;
  return {
    update(t){
      let d=((t*speed+offset*total)%total+total)%total;
      let seg=segments[0];for(const s of segments){if(d<=s.length){seg=s;break}d-=s.length}
      const k=seg.length?d/seg.length:0;
      const x=seg.from[0]+(seg.to[0]-seg.from[0])*k,z=seg.from[1]+(seg.to[1]-seg.from[1])*k;
      const target=Math.atan2(seg.to[0]-seg.from[0],seg.to[1]-seg.from[1]);
      let delta=target-heading;delta=Math.atan2(Math.sin(delta),Math.cos(delta));heading+=delta*.15;
      person.root.position.x=x;person.root.position.z=z;person.root.rotation.y=heading;
      person.walk(t*speed*5.2,1);
    }
  };
}

export function loopLength(points){return points.reduce((sum,p,i)=>{const q=points[(i+1)%points.length];return sum+Math.hypot(q[0]-p[0],q[1]-p[1])},0)}
