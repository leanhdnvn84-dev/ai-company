import * as THREE from 'three';
import {STAFF_PHOTOS,DEPT_PHOTOS,DEPT_ONLY} from './staff-photos.js';

// Staff shown as their real full-body photo: an upright cut-out that always turns towards the viewer.
// Cut-outs come from scripts/build-staff-cutouts.py. SIZES = the pictures' [width, height] in pixels.
const SIZES={1:[295,1093],2:[334,1090],3:[301,1109],4:[318,1088],5:[297,1099],6:[314,1058],7:[292,1105],8:[336,1107],9:[291,1096],10:[361,1108],11:[299,1098],12:[347,1105],13:[293,1115],14:[333,1085]};
// which people stand in each room; the shared rooms borrow department staff
export const PHOTO_ROOMS={...DEPT_PHOTOS,'a1':[4],'a2':[3,8],'a3':[14]};
const isWoman=n=>STAFF_PHOTOS[n]==='w';
// The people to show in a room. genders = the room's employees in order (true = woman, false = man, undefined = not stated):
// when it differs from the room's own photo, another person of the right gender steps in, without repeating a face.
export function photosFor(room,genders=[]){
  const own=PHOTO_ROOMS[room]||[],used=new Set();
  return own.map((n,k)=>{
    const g=genders[k];
    if(g!=null&&isWoman(n)!==g||used.has(n))n=[...own,...Object.keys(STAFF_PHOTOS).map(Number).filter(m=>!DEPT_ONLY.includes(m))].find(m=>!used.has(m)&&isWoman(m)===(g??isWoman(n)));
    used.add(n);return n;
  });
}
const loader=new THREE.TextureLoader(),cache=new Map();
function picture(n){
  if(!cache.has(n)){const t=loader.load(`/staff/${n}-cut.webp`);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;cache.set(n,t)}
  return cache.get(n);
}
let blob=null;
function shadow(){
  if(!blob){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,4,64,64,62);g.addColorStop(0,'rgba(0,0,0,.55)');g.addColorStop(.5,'rgba(0,0,0,.25)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,128,128);blob=new THREE.CanvasTexture(c)}
  return blob;
}
const eye=new THREE.Vector3(),at=new THREE.Vector3();
export function photoPerson(n){
  const f=isWoman(n),[w,h]=SIZES[n],height=f?1.7:1.8,root=new THREE.Group(),card=new THREE.Group();root.add(card);
  const geo=new THREE.PlaneGeometry(height*w/h,height);geo.translate(0,height/2,0);
  const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:picture(n),transparent:true,alphaTest:.35,toneMapped:false,side:THREE.DoubleSide}));card.add(m);
  const s=new THREE.Mesh(new THREE.PlaneGeometry(.95,.6),new THREE.MeshBasicMaterial({map:shadow(),transparent:true,depthWrite:false}));s.rotation.x=-Math.PI/2;s.position.y=.05;root.add(s);
  return {root,f,height,
    // turn to the camera, leaning back a little when it looks down, so the picture is not squashed
    face(camera){root.getWorldPosition(at);eye.setFromMatrixPosition(camera.matrixWorld).sub(at);const yaw=Math.atan2(eye.x,eye.z),pitch=Math.atan2(eye.y-1,Math.hypot(eye.x,eye.z));card.rotation.set(-Math.max(0,pitch)*.55,yaw,0,'YXZ')}};
}
