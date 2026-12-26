import * as THREE from 'three';

// Staff shown as their real full-body photo: an upright cut-out that always turns towards the viewer.
// Cut-outs come from scripts/build-staff-cutouts.py. `size` is the picture's [width, height] in pixels.
const PHOTOS={3:{f:true,size:[301,1109],height:1.70},4:{f:false,size:[318,1088],height:1.80}};
export const PHOTO_ROOMS={d1:[3,4]}; // rooms that use photos instead of 3D figures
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
// the picture of the same uniform with the given gender
export const photoFor=(room,female)=>PHOTO_ROOMS[room]?.find(n=>PHOTOS[n].f===female);
export function photoPerson(n){
  const {f,size:[w,h],height}=PHOTOS[n],root=new THREE.Group(),card=new THREE.Group();root.add(card);
  const geo=new THREE.PlaneGeometry(height*w/h,height);geo.translate(0,height/2,0);
  const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:picture(n),transparent:true,alphaTest:.35,toneMapped:false,side:THREE.DoubleSide}));card.add(m);
  const s=new THREE.Mesh(new THREE.PlaneGeometry(.95,.6),new THREE.MeshBasicMaterial({map:shadow(),transparent:true,depthWrite:false}));s.rotation.x=-Math.PI/2;s.position.y=.05;root.add(s);
  return {root,f,height,
    // turn to the camera, leaning back a little when it looks down, so the picture is not squashed
    face(camera){root.getWorldPosition(at);eye.setFromMatrixPosition(camera.matrixWorld).sub(at);const yaw=Math.atan2(eye.x,eye.z),pitch=Math.atan2(eye.y-1,Math.hypot(eye.x,eye.z));card.rotation.set(-Math.max(0,pitch)*.55,yaw,0,'YXZ')}};
}
