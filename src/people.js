import * as THREE from 'three';
import {buildHuman,poseSit,poseStand,blinkEyes} from './human.js';

// Animated person for the room scenes, built on the shared human figure (human.js).
// opts.f: true = woman, false = man, undefined = chosen from the seed; opts.look: extra buildHuman options (e.g. uniform)
export function createPerson(seed=0,scale=1,{f,look}={}){
  let st=seed*9301+49297;const rnd=()=>{st=(st*9301+49297)%233280;return st/233280};
  const h=buildHuman({rnd,f,...(look||{})});
  const root=new THREE.Group();root.add(h.root);root.scale.setScalar(scale);
  const {hips,chest,head,sh:arms,el:elbows,hp:legs,kn:knees}=h;
  let blinkAt=2+(seed%5)*.7;
  const blink=t=>{const closed=t>blinkAt&&t<blinkAt+.12;if(t>blinkAt+.12)blinkAt=t+2+((seed*13+Math.floor(t))%40)/10;blinkEyes(h,closed)};
  const reset=()=>{[...legs,...knees,...arms,...elbows].forEach(j=>j.rotation.set(0,0,0));head.rotation.set(0,0,0);chest.rotation.set(0,0,0);hips.rotation.set(0,0,0)};
  let pose='stand';
  const api={
    root,
    get pose(){return pose},
    stand(){pose='stand';reset();poseStand(h)},
    sit(){pose='sit';reset();poseSit(h);hips.position.y=.46;arms.forEach((a,i)=>{a.rotation.x=-.55;a.rotation.z=(i?1:-1)*-.1});elbows.forEach(e=>e.rotation.x=-1.0);chest.rotation.x=.08},
    // phase in radians; amount 0..1
    walk(phase,amount=1,t=phase/5){blink(t);if(pose!=='walk'){api.stand();pose='walk'}const s=Math.sin(phase);
      legs[0].rotation.x=s*.45*amount;legs[1].rotation.x=-s*.45*amount;
      knees.forEach((k,i)=>k.rotation.x=(Math.max(0,Math.sin(phase+(i?Math.PI:0)+1.2))*.75+.05)*amount);
      arms[0].rotation.x=-s*.38*amount;arms[1].rotation.x=s*.38*amount;elbows.forEach(e=>e.rotation.x=-.25);
      hips.position.y=.95+Math.abs(Math.cos(phase))*.025*amount;hips.rotation.y=s*.05;chest.rotation.y=-s*.08;head.rotation.y=Math.sin(t*.5)*.12},
    type(t,intensity=1){blink(t);if(pose!=='sit')api.sit();
      elbows[0].rotation.x=-1.0+Math.sin(t*14)*.06*intensity;elbows[1].rotation.x=-1.0+Math.sin(t*14+1.7)*.06*intensity;
      chest.scale.y=1+Math.sin(t*1.6)*.006;head.rotation.x=.08+Math.sin(t*.7)*.04;head.rotation.y=Math.sin(t*.33)*.16*(Math.sin(t*.13)>.6?2.2:1)},
    idle(t){blink(t);if(pose==='sit'){head.rotation.y=Math.sin(t*.4)*.25}else{hips.rotation.z=Math.sin(t*.9)*.015;head.rotation.y=Math.sin(t*.5)*.3;elbows[1].rotation.x=-1.35+Math.sin(t*.8)*.08;arms[1].rotation.x=-.25}},
    gesture(t){blink(t);if(pose!=='stand')api.stand();arms[1].rotation.x=-1.2+Math.sin(t*2)*.25;arms[1].rotation.z=.2;elbows[1].rotation.x=-.4+Math.sin(t*2.3)*.2;head.rotation.y=Math.sin(t*.6)*.2}
  };
  api.stand();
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
