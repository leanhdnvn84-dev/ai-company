import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createPerson,createWalker} from './people.js';

// Stylised exterior of the Phi Long tower (52 Nguyễn Văn Linh, Đà Nẵng), modelled from the owner's photos:
// glass showroom podium with lit display panels, white vertical fins, a diagonal band of planted terraces,
// a pool terrace, tall white corner blades and the rooftop "PhiLong TECHNOLOGY" sign, on a busy street.
// Third-party brand logos seen in the photos are not reproduced: display panels are plain colours.
// Same interface as createRoomScene so office.js can host it as a detail scene.
const FONT='"Be Vietnam Pro",Inter,system-ui,sans-serif';
const FH=1.1,W=14,D=12,PODIUM=4,FLOORS=17,TOP=FLOORS*FH;
export const BUILDING_VIEWS={
  front:{label:'Mặt tiền',target:[0,9.5,0],distance:50,yaw:.42,pitch:.2},
  street:{label:'Từ đường phố',target:[0,11,0],distance:31,yaw:-.3,pitch:.06},
  aerial:{label:'Trên cao',target:[0,8,0],distance:62,yaw:.85,pitch:.95},
  terrace:{label:'Sân vườn & hồ bơi',target:[1.2,13.5,5],distance:13,yaw:.25,pitch:.42}
};

export function createBuildingScene({renderer,floors=[],counts={}}={}){
  let seed=11;const rnd=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  const pick=a=>a[Math.floor(rnd()*a.length)];
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(40,1,.1,600);
  const pm=renderer?new THREE.PMREMGenerator(renderer):null;const envTex=pm?pm.fromScene(new RoomEnvironment(),.04).texture:null;scene.environment=envTex;
  const sky=(()=>{const c=document.createElement('canvas');c.width=16;c.height=512;const x=c.getContext('2d');const g=x.createLinearGradient(0,0,0,512);g.addColorStop(0,'#2f6fc4');g.addColorStop(.55,'#7fb2e3');g.addColorStop(1,'#dbe9f4');x.fillStyle=g;x.fillRect(0,0,16,512);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t})();
  scene.background=sky;scene.fog=new THREE.Fog('#cfe0ee',150,360);
  scene.add(new THREE.HemisphereLight(0xeaf3ff,0x6f726a,.42*Math.PI));
  const sun=new THREE.DirectionalLight(0xfff3df,1.75*Math.PI);sun.position.set(34,62,46);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-42,right:42,top:42,bottom:-30,near:10,far:180});sun.shadow.bias=-.0004;sun.shadow.normalBias=.04;scene.add(sun);

  const MC={};const M=(c,r=.6,m=0,extra)=>{const k=c+r+m+(extra?JSON.stringify(extra):'');return MC[k]||(MC[k]=new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:r,metalness:m},extra||{})))};
  const GC={};const box=(w,h,d)=>GC['b'+w+h+d]||(GC['b'+w+h+d]=new THREE.BoxGeometry(w,h,d));
  const sph=r=>GC['s'+r]||(GC['s'+r]=new THREE.SphereGeometry(r,14,10));
  const cyl=(a,b,h)=>GC['c'+a+b+h]||(GC['c'+a+b+h]=new THREE.CylinderGeometry(a,b,h,12));
  function mesh(geo,mat,x,y,z,par=scene,shadow=true){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=true;par.add(m);return m}
  const dummy=new THREE.Object3D();
  function inst(geo,mat,list,shadow=true){if(!list.length)return null;const im=new THREE.InstancedMesh(geo,mat,list.length);list.forEach(([x,y,z,sx=1,sy=1,sz=1,ry=0],i)=>{dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(0,ry,0);dummy.updateMatrix();im.setMatrixAt(i,dummy.matrix)});im.castShadow=shadow;im.receiveShadow=true;scene.add(im);return im}
  const canvasTex=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};

  const whiteM=M('#eef0ed',.55),finM=M('#e2e5e3',.5),slabM=M('#f6f6f3',.5),darkM=M('#1f2329',.5,.3),
    leafM=[M('#2f6b2c',.85),M('#447f31',.85),M('#245a2e',.85),M('#86b236',.8)],planterM=M('#3e463b',.85),
    poolM=M('#2aa3e6',.15,.1,{emissive:'#0b5d8f',emissiveIntensity:.35}),mullionM=M('#2a2f36',.4,.6);

  /* ---------- glass core: one material per floor so a floor can glow with its workload ---------- */
  const glass=[];
  for(let f=0;f<FLOORS;f++){
    const pod=f<PODIUM;
    const mat=new THREE.MeshStandardMaterial({color:pod?'#8fa9b8':'#2e4352',roughness:.08,metalness:pod?.2:.55,emissive:pod?'#fff0d4':'#9cc3dc',emissiveIntensity:pod?.22:.04});
    const g=mesh(box(pod?W-.2:W-1.2,FH*.94,pod?D-.2:D-1.2),mat,0,f*FH+FH/2,0);glass.push(g);
  }
  // slabs and roof
  inst(box(W,.12,D),slabM,Array.from({length:FLOORS-PODIUM+1},(_,k)=>[0,(PODIUM+k)*FH,0]));

  /* ---------- tower fins with a diagonal band of planted terraces ---------- */
  const fins=[],balc=[],planters=[],leaves=[[],[],[],[]],vines=[];
  const frontBand=f=>{const t=(f-PODIUM)/(FLOORS-1-PODIUM);return -1.6+t*6};
  const sideBand=f=>{const t=(f-PODIUM)/(FLOORS-1-PODIUM);return 4.4-t*6.2};
  const foliage=(x,y,z,spread,axis)=>{for(let k=0;k<9;k++){const o=(rnd()-.5)*spread;leaves[Math.floor(rnd()*4)].push(axis==='x'?[x+o,y+.18+rnd()*.22,z+(rnd()-.5)*.3,1+rnd()*.8,.8+rnd()*.6,1]:[x+(rnd()-.5)*.3,y+.18+rnd()*.22,z+o,1,.8+rnd()*.6,1+rnd()*.8])}
    for(let k=0;k<3;k++){const o=(rnd()-.5)*spread;vines.push(axis==='x'?[x+o,y-.28,z+.12,1,.6+rnd()*.9,1]:[x+.12,y-.28,z+o,1,.6+rnd()*.9,1])}};
  for(let f=PODIUM;f<FLOORS;f++){
    const y=f*FH+FH/2,cx=frontBand(f),cz=sideBand(f),pool=f===11;
    for(let x=-W/2+.3;x<=W/2-.3;x+=.34)if(Math.abs(x-cx)>2.3&&!(x>W/2-2.4&&f>FLOORS-3))fins.push([x,y,D/2-.08]);
    for(let z=-D/2+3.4;z<=D/2-.3;z+=.34)if(Math.abs(z-cz)>2.3)fins.push([W/2-.08,y,z,1,1,1,Math.PI/2]);
    for(let z=-D/2+.3;z<=D/2-.3;z+=.34)fins.push([-W/2+.08,y,z,1,1,1,Math.PI/2]);
    const depth=pool?2.6:1.1;
    balc.push([cx,f*FH,D/2+depth/2-.05,4.6/4.6,1,depth]);
    planters.push([cx,f*FH+.16,D/2+depth-.2,1,1,1]);foliage(cx,f*FH,D/2+depth-.2,4.2,'x');
    balc.push([W/2+.5,f*FH,cz,1,1,1.1,Math.PI/2]);
    planters.push([W/2+.95,f*FH+.16,cz,1,1,1,Math.PI/2]);foliage(W/2+.95,f*FH,cz,4.2,'z');
    if(pool){mesh(box(3.7,.1,1.7),poolM,cx,f*FH+.11,D/2+1.15,scene,false);mesh(box(3.9,.08,.12),slabM,cx,f*FH+.12,D/2+.25,scene,false)}
  }
  inst(box(.07,FH-.14,.34),finM,fins);
  inst(new THREE.BoxGeometry(4.6,.14,1),slabM,balc.map(([x,y,z,sx,sy,sz,ry=0])=>[x,y,z,1,1,sz,ry]));
  inst(box(4.3,.28,.32),planterM,planters);
  leaves.forEach((l,k)=>inst(sph(.2),leafM[k],l,false));
  inst(box(.12,.5,.05),leafM[0],vines,false);
  // the open top terrace under the roof sign: glass recessed, trees on the slab
  for(let k=0;k<7;k++){const x=-5+k*1.6,z=D/2-.6;mesh(cyl(.05,.07,.7),M('#6b4b33',.8),x,TOP+.35,z,scene,false);mesh(sph(.42),pick(leafM),x,TOP+.95,z).scale.set(1,.9,1)}

  /* ---------- corner blades ---------- */
  const lbH=TOP-2*FH+1.2;mesh(box(.55,lbH,5.2),whiteM,-W/2-.28,2*FH+lbH/2,D/2-2.6);
  const rbH=TOP+2.4;mesh(box(2.6,rbH,3.4),whiteM,W/2-1.1,rbH/2,-D/2+1.7);
  mesh(box(.5,TOP-PODIUM*FH,3.2),whiteM,-W/2-.25,PODIUM*FH+(TOP-PODIUM*FH)/2,-D/2+1.6);

  /* ---------- podium: glass showroom with lit display panels ---------- */
  const panels=[],mull=[];const panelCols=['#1d4ed8','#dc2626','#f4f6f8','#7c3aed','#0f172a','#e11d48','#0ea5e9','#f59e0b'];
  for(let x=-W/2+.45;x<W/2;x+=.9){mull.push([x,PODIUM*FH/2,D/2+.02,1,1,1]);for(let f=1;f<PODIUM;f++)if(rnd()<.55)panels.push([x+.45,f*FH+FH/2,D/2+.03,pick(panelCols)])}
  for(let f=1;f<=PODIUM;f++)mesh(box(W,.06,.08),mullionM,0,f*FH,D/2+.03,scene,false);
  inst(box(.05,PODIUM*FH,.06),mullionM,mull,false);
  const byCol={};panels.forEach(([x,y,z,c])=>(byCol[c]||(byCol[c]=[])).push([x,y,z]));
  Object.entries(byCol).forEach(([c,l])=>inst(box(.62,.82,.03),M(c,.35,0,{emissive:c,emissiveIntensity:.55}),l,false));
  mesh(box(W+.2,.28,1),darkM,0,FH*.96,D/2+.5);
  // angled white panel with the company sign, as on the front-left corner of the podium
  const signTex=canvasTex(1024,512,(x,w,h)=>{x.fillStyle='#f3f4f2';x.fillRect(0,0,w,h);x.fillStyle='#e3141b';x.font=`800 190px ${FONT}`;x.textBaseline='middle';x.fillText('PhiLong',70,210);x.fillStyle='#5b6068';x.font=`600 64px ${FONT}`;x.fillText('T E C H N O L O G Y',80,350)});
  const sp=new THREE.Mesh(box(5.6,2.8,.3),[whiteM,whiteM,whiteM,whiteM,new THREE.MeshStandardMaterial({map:signTex,roughness:.6}),whiteM]);sp.position.set(-4.4,PODIUM*FH-.75,D/2+.55);sp.rotation.y=-.22;sp.castShadow=true;scene.add(sp);

  /* ---------- roof: parapet, sign, antennas ---------- */
  for(const [w,d,x,z] of [[W,.2,0,D/2],[W,.2,0,-D/2],[.2,D,W/2,0],[.2,D,-W/2,0]])mesh(box(w,.9,d),whiteM,x,TOP+.45,z);
  const roofTex=canvasTex(1024,256,(x,w,h)=>{x.fillStyle='#e3141b';x.font=`800 210px ${FONT}`;x.textBaseline='middle';x.textAlign='center';x.fillText('PhiLong',w/2,140)});
  const techTex=canvasTex(1024,128,(x,w,h)=>{x.fillStyle='#c9ccd1';x.font=`700 84px ${FONT}`;x.textBaseline='middle';x.textAlign='center';x.fillText('T E C H N O L O G Y',w/2,68)});
  const roofSign=new THREE.Mesh(new THREE.PlaneGeometry(8.4,2.1),new THREE.MeshBasicMaterial({map:roofTex,transparent:true,toneMapped:false,side:THREE.DoubleSide}));roofSign.position.set(-.6,TOP+2.6,D/2-1.6);scene.add(roofSign);
  const tech=new THREE.Mesh(new THREE.PlaneGeometry(7.2,.9),new THREE.MeshBasicMaterial({map:techTex,transparent:true}));tech.position.set(-.4,TOP+1.05,D/2+.12);scene.add(tech);
  for(const x of [-3.6,-.6,2.4])mesh(box(.08,1.6,.08),mullionM,x,TOP+1.5,D/2-1.7,scene,false);
  mesh(cyl(.06,.09,3.2),M('#9aa1aa',.3,.8),W/2-1.2,rbH+1.6,-D/2+1.6);for(let k=0;k<3;k++)mesh(box(.25,.6,.12),M('#d9dde2',.4),W/2-1.2+(k-1)*.35,rbH+2.4,-D/2+1.45);

  /* ---------- neighbours ---------- */
  const nb=new THREE.Group();scene.add(nb);
  const nbH=8*FH;mesh(box(12,nbH,11),M('#f4f6f8',.6),13.6,nbH/2,.2,nb);
  for(let f=1;f<=8;f++)mesh(box(12.06,.09,11.06),M('#1f5fbf',.5),13.6,f*FH-.05,.2,nb,false);
  mesh(box(4.2,1.6,.12),M('#1f5fbf',.4,0,{emissive:'#1f5fbf',emissiveIntensity:.15}),12.4,nbH-.4,5.8,nb);
  for(let k=0;k<12;k++)mesh(cyl(.12,.16,1),M(k%2?'#f3f3f3':'#c8312b',.6),10.4,nbH+.5+k,-2.5,nb);
  const shop=['#e9b89f','#b9cfe6','#e3cf8e','#a9d3b8','#eca9a9','#c9c0e6','#eadcbc','#c4c4c4','#9fc7d9','#d9a07a'];
  for(let x=-W/2-2.3;x>-75;x-=2.2+rnd()*2.4){const h=(2+Math.floor(rnd()*4))*.95,w=2+rnd()*1.6;mesh(box(w,h,8),M(pick(shop),.8),x,h/2,1.5);if(rnd()<.8)mesh(box(w*.8,.7+rnd()*1.6,.12),M(pick(panelCols),.5,0,{emissive:pick(panelCols),emissiveIntensity:.25}),x,h*.55,5.6)}
  for(let x=21;x<75;x+=2.6+rnd()*3){const h=(2+Math.floor(rnd()*5))*.95,w=2.2+rnd()*2;mesh(box(w,h,8),M(pick(shop),.8),x,h/2,1.5)}
  // city blocks behind and across the street
  const city={};const add=(x,z,w,h,d)=>{const c=pick(shop);(city[c]||(city[c]=[])).push([x,h/2,z,w,h,d])};
  for(let k=0;k<260;k++){const x=(rnd()-.5)*190,z=-12-rnd()*120;if(Math.abs(x)<24&&z>-20)continue;add(x,z,2+rnd()*4,1.5+rnd()*(rnd()<.06?22:5),2+rnd()*4)}
  for(let k=0;k<160;k++){const x=(rnd()-.5)*190,z=26+rnd()*80;add(x,z,2+rnd()*4,1.5+rnd()*(rnd()<.05?18:4.5),2+rnd()*4)}
  Object.entries(city).forEach(([c,l])=>inst(box(1,1,1),M(c,.85),l));
  mesh(box(6,30,6),M('#f2f2ef',.6),-30,15,-30);mesh(box(5,19,5),M('#e9ece9',.6),32,9.5,-42);

  /* ---------- ground, street, traffic ---------- */
  mesh(new THREE.PlaneGeometry(420,420).rotateX(-Math.PI/2),M('#b9bbb4',.95),0,-.02,0,scene,false);
  mesh(box(200,.06,10.4),M('#3b4046',.9),0,.01,14.2,scene,false);
  mesh(box(200,.14,3),M('#cfccc4',.9),0,.07,7.5,scene,false);mesh(box(200,.14,3),M('#cfccc4',.9),0,.07,20.9,scene,false);
  mesh(box(200,.22,.9),M('#4d7d3b',.9),0,.11,14.2,scene,false);
  inst(box(1.2,.02,.1),M('#f1f1f1',.6),[...Array(66)].flatMap((_,k)=>[[-99+k*3,.05,11.7],[-99+k*3,.05,16.7]]),false);
  const trees=[];for(let x=-90;x<90;x+=6.5)trees.push([x,0,14.2],[x+3,0,8.6]);
  inst(cyl(.06,.09,1.4),M('#6b4b33',.8),trees.map(([x,,z])=>[x,.7,z]));
  inst(sph(.75),leafM[1],trees.map(([x,,z])=>[x,1.7,z,1,.85,1]));
  const parked=[];for(let x=-W/2+.4;x<W/2;x+=.32)parked.push([x,.25,7.5+(rnd()-.5)*.6,1,1,1,Math.PI/2+(rnd()-.5)*.3]);
  inst(box(.18,.32,.55),M('#5b6470',.5,.3),parked);
  const cars=[];const carCols=['#f4f4f4','#1d1f24','#9aa3ad','#b3121c','#2747a8','#c9c9c9'];
  const lanes=[[10.4,-1],[12.6,-1],[15.8,1],[18,1]];
  for(let k=0;k<22;k++){const [z,dir]=lanes[k%4],g=new THREE.Group(),moto=k%3===0;
    if(moto){mesh(box(.6,.32,.18),M(pick(carCols),.4,.3),0,.3,0,g);mesh(sph(.12),M(pick(['#c33','#ddd','#333','#e8b400']),.5),0,.62,0,g)}
    else{const c=M(pick(carCols),.3,.5);mesh(box(1.45,.42,.7),c,0,.32,0,g);mesh(box(.8,.32,.62),M('#26323d',.1,.6),-.05,.68,0,g)}
    g.position.set(-95+rnd()*190,0,z+(moto?(rnd()-.5)*.8:0));g.rotation.y=dir>0?0:Math.PI;scene.add(g);cars.push({g,dir,speed:moto?3.2+rnd()*1.8:4.5+rnd()*3})}
  const walkers=[];for(let k=0;k<8;k++){const p=createPerson(k*5+3,.32);scene.add(p.root);const z=7.1+(k%2)*.6;walkers.push(createWalker(p,[[-30+k*2,z],[30-k,z],[30-k,z+.25],[-30+k*2,z+.25]],{speed:.45+rnd()*.25,offset:rnd()}))}

  /* ---------- floor picking and highlights ---------- */
  const pickMat=new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,colorWrite:false});
  const pickers=floors.map((_,f)=>{const m=new THREE.Mesh(box(W+1.6,FH,D+1.6),pickMat);m.position.set(0,f*FH+FH/2,0);m.userData.floor=f;scene.add(m);return m});
  const hl=(op)=>{const g=new THREE.Group();g.add(new THREE.Mesh(box(W+1.2,FH,D+1.2),new THREE.MeshBasicMaterial({color:'#f0c96a',transparent:true,opacity:op,depthWrite:false})));
    const e=new THREE.LineSegments(new THREE.EdgesGeometry(box(W+1.2,FH,D+1.2)),new THREE.LineBasicMaterial({color:'#f0c96a'}));g.add(e);g.visible=false;scene.add(g);return g};
  const hoverHL=hl(.12),selHL=hl(.24);let selected=null;
  const showHL=(g,f)=>{g.visible=f!=null;if(f!=null)g.position.set(0,f*FH+FH/2,0)};
  function setActivity(next){counts=next||{};glass.forEach((g,f)=>{const s=floors[f]?.space,c=s&&counts[s];const pod=f<PODIUM;
    if(c&&c.active){g.material.emissive.set('#ffcf7a');g.material.emissiveIntensity=pod?.45:.4}
    else if(c&&c.review){g.material.emissive.set('#f0a33a');g.material.emissiveIntensity=.28}
    else{g.material.emissive.set(pod?'#fff0d4':'#9cc3dc');g.material.emissiveIntensity=pod?.22:.04}})}
  setActivity(counts);

  /* ---------- camera ---------- */
  const view={target:new THREE.Vector3(),distance:50,yaw:.4,pitch:.2},goal={target:new THREE.Vector3(),distance:50,yaw:.4,pitch:.2};
  let current='front';
  const setView=name=>{const v=BUILDING_VIEWS[name]||BUILDING_VIEWS.front;goal.target.set(...v.target);goal.distance=v.distance;goal.yaw=v.yaw;goal.pitch=v.pitch;current=name};
  setView('front');view.target.copy(goal.target).add(new THREE.Vector3(0,4,0));Object.assign(view,{distance:goal.distance*1.5,yaw:goal.yaw+.5,pitch:goal.pitch+.25});
  const place=()=>{const cp=Math.cos(view.pitch);camera.position.set(view.target.x+Math.sin(view.yaw)*cp*view.distance,view.target.y+Math.sin(view.pitch)*view.distance,view.target.z+Math.cos(view.yaw)*cp*view.distance);camera.lookAt(view.target)};place();
  const ray=new THREE.Raycaster();
  const floorAt=(nx,ny)=>{ray.setFromCamera(new THREE.Vector2(nx,ny),camera);const h=ray.intersectObjects(pickers,false)[0];return h?h.object.userData.floor:null};
  let lastT=0;
  const update=t=>{const dt=Math.min(.25,Math.max(0,t-lastT));lastT=t;const k=1-Math.exp(-dt*3.5);
    view.target.lerp(goal.target,k);view.distance+=(goal.distance-view.distance)*k;view.pitch+=(goal.pitch-view.pitch)*k;view.yaw+=(goal.yaw-view.yaw)*k;place();
    for(const c of cars){c.g.position.x+=c.dir*c.speed*dt;if(c.g.position.x>100)c.g.position.x=-100;if(c.g.position.x<-100)c.g.position.x=100}
    walkers.forEach(w=>w.update(t));
    const pulse=.18+Math.sin(t*3)*.06;selHL.children[0].material.opacity=pulse};
  return {
    scene,camera,exposure:.88,views:BUILDING_VIEWS,kind:'building',
    get view(){return current},
    get selectedFloor(){return selected==null?null:{index:selected,...floors[selected]}},
    setView:name=>{setView(name);selected=null;showHL(selHL,null)},update,
    resize:(w,h)=>{camera.aspect=w/h;camera.fov=w/h<1?58:40;camera.updateProjectionMatrix()},
    setActivity,
    orbit:(dx,dy)=>{goal.yaw-=dx*.005;goal.pitch=Math.max(.02,Math.min(1.35,goal.pitch+dy*.004));current='custom'},
    zoom:delta=>{goal.distance=Math.max(8,Math.min(120,goal.distance*(1+delta*.12)));current='custom'},
    hover:(nx,ny)=>{const f=floorAt(nx,ny);showHL(hoverHL,f===selected?null:f);return f==null?null:floors[f]},
    // tap a floor: glide to it and remember it, so the UI can offer to enter its department
    focusAt:(nx,ny)=>{const f=floorAt(nx,ny);if(f==null)return false;selected=f;showHL(selHL,f);showHL(hoverHL,null);
      goal.target.set(0,f*FH+FH/2,0);goal.distance=Math.min(goal.distance,30);goal.pitch=Math.min(Math.max(goal.pitch,.12),.45);current='custom';return true},
    dispose:()=>{const res=new Set([sky,envTex].filter(Boolean));scene.traverse(o=>{if(o.geometry)res.add(o.geometry);for(const m of [].concat(o.material||[])){res.add(m);if(m.map)res.add(m.map)}});res.forEach(r=>r.dispose?.());pm?.dispose()}
  };
}
