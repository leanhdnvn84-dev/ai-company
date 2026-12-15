import * as THREE from 'three';

export function createRoomScene(department,index,initialActivity={total:0,review:0}){
  const scene=new THREE.Scene();
  scene.background=new THREE.Color('#a9c8d8');
  const camera=new THREE.PerspectiveCamera(43,1,.1,80);
  let yaw=.6,pitch=.29,distance=16;
  const positionCamera=()=>{camera.position.set(Math.sin(yaw)*distance,1.5+Math.sin(pitch)*distance,Math.cos(yaw)*distance);camera.lookAt(0,1.5,0)};
  positionCamera();
  const owned=[];
  const material=(color,roughness=.48,metalness=.08,extra={})=>{const m=new THREE.MeshStandardMaterial({color,roughness,metalness,...extra});owned.push(m);return m};
  const ivory=material('#f5f1ea',.28),floor=material('#d5d7d4',.2),chrome=material('#9eb3bc',.23,.72),ink=material('#102c3e',.38,.24),chair=material('#38556a',.64),glass=material('#adf1f5',.12,.06,{transparent:true,opacity:.3,depthWrite:false,side:THREE.DoubleSide}),brass=material('#c5a269',.26,.62),walnut=material('#725949',.5),rug=material('#9faeb4',.92);
  const accent=material(['#3fd4d0','#5ac3ec','#7ac5bd','#a7c6f4'][index%4],.26,.25),leaf=material('#4d936c',.8),pot=material('#dfe8e5'),skin=material(['#d7aa8e','#a97560','#e6bc9e'][index%3]);
  const screenCanvas=document.createElement('canvas');screenCanvas.width=512;screenCanvas.height=256;const screenContext=screenCanvas.getContext('2d');const screenTexture=new THREE.CanvasTexture(screenCanvas);screenTexture.colorSpace=THREE.SRGBColorSpace;
  const lamp=new THREE.MeshBasicMaterial({color:'#e9ffff'}),display=new THREE.MeshBasicMaterial({map:screenTexture}),city=material('#6a9cb5',.7),cityDark=material('#456f89',.8);
  owned.push(lamp,display,screenTexture);
  let activity=initialActivity,screenTick=-1;
  const drawScreen=t=>{const c=screenContext,w=screenCanvas.width,h=screenCanvas.height;c.fillStyle='#082337';c.fillRect(0,0,w,h);c.strokeStyle='#1d5164';c.lineWidth=1;for(let x=0;x<w;x+=48){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke()}for(let y=0;y<h;y+=42){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}c.fillStyle='#d8f6f5';c.font='bold 31px system-ui';c.fillText(department.role.toUpperCase(),26,44);c.fillStyle='#78d6d7';c.font='22px system-ui';c.fillText(`${activity.total||0} CÔNG VIỆC · ${activity.review||0} CHỜ DUYỆT`,26,78);c.strokeStyle='#66e9e3';c.lineWidth=6;c.beginPath();for(let x=25;x<490;x+=12){const y=170+Math.sin(x*.026+t*.9+index)*28+Math.sin(x*.075+index)*10;if(x===25)c.moveTo(x,y);else c.lineTo(x,y)}c.stroke();c.fillStyle='#ddb980';for(let i=0;i<8;i++)c.fillRect(30+i*57,223-(i*13+index*7)%44,25,25+(i*13+index*7)%44);screenTexture.needsUpdate=true};drawScreen(0);
  const box=(w,h,d,m,x,y,z,parent=scene)=>{const g=new THREE.BoxGeometry(w,h,d);owned.push(g);const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o};
  const cylinder=(r1,r2,h,m,x,y,z,parent=scene)=>{const g=new THREE.CylinderGeometry(r1,r2,h,12);owned.push(g);const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;parent.add(o);return o};
  const sphere=(r,m,x,y,z,parent=scene)=>{const g=new THREE.SphereGeometry(r,14,10);owned.push(g);const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;parent.add(o);return o};
  scene.add(new THREE.HemisphereLight('#f5ffff','#526c7f',2.5));
  const sun=new THREE.DirectionalLight('#fffaf0',3.6);sun.position.set(-5,12,8);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-12;sun.shadow.camera.right=12;sun.shadow.camera.top=12;sun.shadow.camera.bottom=-12;scene.add(sun);
  const blue=new THREE.PointLight('#6ad9e7',28,17);blue.position.set(1,4,-3);scene.add(blue);
  box(15,.28,11,floor,0,-.16,0);box(11,.012,6.5,rug,0,.01,.05);
  for(let x=-7;x<=7;x+=1.4)box(.012,.006,11,ivory,x,.001,0);
  box(15,.15,.24,ink,0,4.75,-5.35);
  box(.18,4.7,11,ivory,-7.45,2.35,0);box(.18,4.7,11,ivory,7.45,2.35,0);
  box(15,.12,.16,ivory,0,4.7,5.43);
  for(let x=-7.4;x<=7.4;x+=2.45){box(.09,4.7,.11,chrome,x,2.35,-5.28);box(.14,.055,10.7,lamp,x,4.62,0);box(.035,.04,10.7,brass,x+.15,4.58,0)}
  for(let z=-4.4;z<=4.4;z+=.65)box(.035,3.9,.22,walnut,-7.33,2.4,z);
  box(15,.08,.12,chrome,0,2.35,-5.27);
  for(let i=0;i<13;i++){const x=-7+i*1.2,height=1.2+(i*7%5)*.55;box(.95,height,.34,i%3?city:cityDark,x,height/2,-7.8-i%3*.3);for(let y=.5;y<height;y+=.38)box(.05,.07,.016,lamp,x-.2,y,-7.61-i%3*.3)}
  box(15,4.7,.09,glass,0,2.35,-5.16);
  const signCanvas=document.createElement('canvas');signCanvas.width=1024;signCanvas.height=192;const ctx=signCanvas.getContext('2d');ctx.fillStyle='#173748';ctx.fillRect(0,0,1024,192);ctx.fillStyle='#ecffff';ctx.font='bold 72px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(department.name.toUpperCase(),512,96,940);const texture=new THREE.CanvasTexture(signCanvas);texture.colorSpace=THREE.SRGBColorSpace;owned.push(texture);const signMat=new THREE.MeshBasicMaterial({map:texture});owned.push(signMat);const signGeo=new THREE.PlaneGeometry(5.8,1.05);owned.push(signGeo);const sign=new THREE.Mesh(signGeo,signMat);sign.position.set(-3.7,3.5,-5.02);scene.add(sign);
  const plant=(x,z,size=1)=>{cylinder(.26*size,.2*size,.5*size,pot,x,.25*size,z);cylinder(.04*size,.04*size,.9*size,ink,x,.85*size,z);for(let k=0;k<6;k++){const a=k*Math.PI/3;sphere(.27*size,leaf,x+Math.cos(a)*.22*size,1.25*size+(k%2)*.14*size,z+Math.sin(a)*.22*size)}};
  const station=(x,z)=>{box(3.1,.13,1.45,ivory,x,.86,z);box(3.02,.025,.035,brass,x,.78,z+.7);for(const dx of [-1.36,1.36])for(const dz of [-.55,.55])box(.07,.82,.07,chrome,x+dx,.42,z+dz);for(const dx of [-.62,.62]){box(.95,.68,.09,ink,x+dx,1.42,z-.35);box(.84,.56,.012,display,x+dx,1.43,z-.297);box(.06,.2,.06,chrome,x+dx,1.02,z-.35)}box(.84,.025,.25,chrome,x,.94,z+.35);box(.9,.14,.72,chair,x,.45,z+1.22);box(.78,.65,.12,chair,x,.9,z+1.57);cylinder(.08,.08,.55,chrome,x,.23,z+1.22);for(const dx of [-.38,.38])box(.42,.04,.06,chrome,x+dx,.08,z+1.22)};
  if(index%3===0){
    station(-4,-1.7);station(0,-1.7);station(4,-1.7);
    box(4.7,.14,1.4,ivory,0,.78,2.15);for(const dx of [-2.1,2.1])box(.09,.72,.09,chrome,dx,.39,2.15);
    for(const dx of [-1.5,0,1.5]){box(.85,.13,.62,chair,dx,.43,3.3);box(.72,.62,.12,chair,dx,.77,3.62)}
    box(3.1,.92,.07,ink,5.8,2.65,2.1);box(2.9,.72,.015,display,5.8,2.65,2.16);
  }else if(index%3===1){
    station(-3.8,-1.55);station(0,-1.55);station(3.8,-1.55);station(-1.9,2);station(1.9,2);
  }else{
    station(-4,-1.8);station(0,-1.8);station(4,-1.8);station(-3,2);station(3,2);
    for(const dx of [-1.6,0,1.6]){box(1.35,.86,.08,ink,dx,2.63,5.07);box(1.22,.73,.014,display,dx,2.64,5.115)}
    box(2.2,.65,.45,ink,0,.39,2.7);box(2,.045,.33,accent,0,.74,2.7);
  }
  box(3,.72,.55,walnut,5.7,.42,3.8);box(2.6,.05,.3,brass,5.7,.82,3.8);plant(-6.5,-3.7,1.18);plant(6.45,-3.7,1.05);plant(-6.4,3.8,.8);plant(6.3,3.2,.75);
  const person=new THREE.Group();person.position.set(2.5,0,1.15);scene.add(person);box(.5,.74,.3,accent,0,1.18,0,person);sphere(.24,skin,0,1.78,0,person);for(const dx of [-.17,.17])box(.14,.7,.15,ink,dx,.49,0,person);for(const dx of [-.35,.35])box(.12,.65,.12,skin,dx,1.17,0,person);
  const ringGeo=new THREE.TorusGeometry(3.5,.045,8,48);owned.push(ringGeo);const ring=new THREE.Mesh(ringGeo,lamp);ring.rotation.x=Math.PI/2;ring.position.set(0,4.55,-.3);scene.add(ring);
  const update=t=>{person.rotation.y=Math.sin(t*.65)*.16;ring.rotation.z=Math.sin(t*.15)*.015;const tick=Math.floor(t*3);if(tick!==screenTick){screenTick=tick;drawScreen(t)}};
  const setActivity=next=>{activity=next||{total:0,review:0};drawScreen(0)};
  const orbit=(dx,dy)=>{yaw=Math.max(-.8,Math.min(.8,yaw+dx*.005));pitch=Math.max(.12,Math.min(.62,pitch+dy*.004));positionCamera()};
  const zoom=delta=>{distance=Math.max(10,Math.min(21,distance+delta));positionCamera()};
  const resize=(w,h)=>{camera.aspect=w/h;camera.fov=w<600?55:43;camera.updateProjectionMatrix()};
  const dispose=()=>{for(const item of owned)item.dispose()};
  return {scene,camera,resize,update,setActivity,orbit,zoom,dispose};
}
