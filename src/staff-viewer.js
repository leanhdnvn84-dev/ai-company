import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {buildHuman,poseStand,blinkEyes,peopleSettled} from './human.js';

// Turntable for the uniform page: the chosen staff as 3D figures. Returns a function that stops it.
export async function show3d(host,people,{still=false}={}){
  host.replaceChildren();const R=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:still}),cv=R.domElement;cv.style.cssText='width:100%;height:100%;display:block;touch-action:none';cv.setAttribute('aria-label','Mô hình 3D, kéo để xoay');host.append(cv);
  R.setPixelRatio(Math.min(devicePixelRatio,2));R.toneMapping=THREE.ACESFilmicToneMapping;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
  const S=new THREE.Scene();S.background=new THREE.Color('#c4c0ba');const pm=new THREE.PMREMGenerator(R),env=pm.fromScene(new RoomEnvironment(),.04).texture;S.environment=env;S.environmentIntensity=.5;
  const key=new THREE.DirectionalLight('#fff3e4',1.7);key.position.set(1.5,3.2,4);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.0003;key.shadow.normalBias=.012;Object.assign(key.shadow.camera,{left:-2,right:2,top:2.2,bottom:-1});S.add(key);
  const fill=new THREE.DirectionalLight('#dfe9ff',.55);fill.position.set(-3,2,3);S.add(fill);
  const floor=new THREE.Mesh(new THREE.CircleGeometry(6,48),new THREE.ShadowMaterial({opacity:.25}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;S.add(floor);
  const gap=.95,all=people.map((p,i)=>{const h=buildHuman({rnd:()=>.4,f:p.f,staff:p.n,...p.look});h.root.position.x=(i-(people.length-1)/2)*gap;poseStand(h);S.add(h.root);return h});
  const cam=new THREE.PerspectiveCamera(26,1,.1,50),ctl=new OrbitControls(cam,cv);ctl.enableDamping=true;ctl.enablePan=false;ctl.minDistance=.9;ctl.maxDistance=9;ctl.maxPolarAngle=1.6;ctl.target.set(0,.95,0);
  let first=true;const size=()=>{const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();if(first){first=false;const t=Math.tan(cam.fov*Math.PI/360);cam.position.set(0,1.15,Math.max(1.05/t,(people.length*gap/2+.05)/(t*cam.aspect)))}};
  const ro=new ResizeObserver(size);ro.observe(host);size();await peopleSettled();
  // closer to the figure, the view centres on the face
  const clock=new THREE.Clock();let raf;const frame=()=>{raf=requestAnimationFrame(frame);const t=clock.getElapsedTime(),d=cam.position.distanceTo(ctl.target);ctl.target.y=THREE.MathUtils.lerp(1.55,.95,THREE.MathUtils.smoothstep(d,1.2,3.6));all.forEach((h,i)=>{h.head.rotation.y=Math.sin(t*.5+i)*.1;blinkEyes(h,(t+i*1.7)%4.2<.12&&!still)});ctl.update();R.render(S,cam)};frame();
  host.view3d={cam,ctl};
  return()=>{cancelAnimationFrame(raf);ro.disconnect();ctl.dispose();env.dispose();pm.dispose();R.dispose();host.replaceChildren()};
}
