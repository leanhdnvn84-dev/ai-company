import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {departments,sharedSpaces,findSpace,tasksForSpace} from './model.js';
import {summarizeDepartments,countTasks} from './office-state.js';
import {createRoomScene,ROOM_VIEWS} from './room.js';
import {laptop,tower,monitor as pcMonitor,printer,boxShelfRow,solderStation,magnifier,partsBin,cardTerminal,SCREEN_COLORS,rackBay,palletStack,pallet,palletJack,scannerGun,labelSign} from './techprops.js';
import {buildHuman,material as humanMat} from './human.js';
import {makeFX,highQualityDefault,setQualityPref} from './render-fx.js';
import {marbleTexture,woodTexture} from './textures.js';

// Office overview built to match the "AI Company 3D – bản demo giao diện mới" artifact:
// a 4×3 grid of glass rooms with coloured carpets, door signs, floating count labels,
// articulated staff with name tags, corridor walkers, orbit camera and fly-in on click.
// Counts and names come from the app's real tasks and employees, not random numbers.
const FONT='"Be Vietnam Pro",Inter,system-ui,sans-serif';
export const ROOM_COLORS=['#d4a853','#6fa8dc','#4fc3c8','#c98bd6','#e88a5a','#7cc47f','#f2c14e','#e07a9a','#5fb39a','#9aa3b5','#7f9cf5','#e56b6b'];
const STAT={doing:['Đang làm','#4fd1c5'],review:['Chờ kiểm tra','#f0a33a'],todo:['Chờ xử lý','#7f9cf5'],idle:['Sẵn sàng','#8ea0b5'],walk:['Đang di chuyển','#8ea0b5']};
const SHARED_COLORS=['#e3c27a','#b9a6e0','#4fd1c5'];
// executive wing behind the 4×3 grid: Phòng Giám đốc, Phòng họp, Trung tâm điều hành
const SW=12,SZ=-20;
const RW=9,RD=7,GAP=3,COLS=4;
const roomPos=i=>({x:(i%COLS-1.5)*(RW+GAP),z:(Math.floor(i/COLS)-1)*(RD+GAP)});
const rr=(x,a,b,w,h,r)=>{x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function mountOffice(container,onSelect,tasks=[],employees=[]){
  let seed=7;const rnd=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  const pick=a=>a[Math.floor(rnd()*a.length)];
  const DEPTS=[...departments.map((d,i)=>({...d,i,kind:'dept',w:RW,...roomPos(i),col:ROOM_COLORS[i%ROOM_COLORS.length],doing:0,review:0,todo:0,people:[]})),
    ...sharedSpaces.map((s,k)=>({...s,i:departments.length+k,shared:true,w:SW,x:(k-1)*(SW+GAP),z:SZ,col:SHARED_COLORS[k%3],doing:0,review:0,todo:0,people:[]}))];

  /* ---------- renderer / scene ---------- */
  const R=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  R.setPixelRatio(Math.min(devicePixelRatio,2));R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
  R.outputColorSpace=THREE.SRGBColorSpace;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1;
  const cv=R.domElement;cv.style.touchAction='none';cv.setAttribute('aria-label','Văn phòng 3D');container.append(cv);
  const S=new THREE.Scene();
  const pm=new THREE.PMREMGenerator(R);const envTex=pm.fromScene(new RoomEnvironment(),0.04).texture;S.environment=envTex;S.environmentIntensity=.75;
  const cam=new THREE.PerspectiveCamera(38,1,0.1,400);
  const ctl=new OrbitControls(cam,cv);ctl.enableDamping=true;ctl.maxPolarAngle=1.32;ctl.minDistance=4;ctl.maxDistance=170;ctl.screenSpacePanning=false;
  // r155+ uses physical light units: demo intensities (legacy units) × π
  const hemi=new THREE.HemisphereLight(0xdfe8ff,0x3a2f25,0.55*Math.PI);S.add(hemi);
  const sun=new THREE.DirectionalLight(0xfff1dd,1.6*Math.PI);sun.position.set(-26,46,22);sun.castShadow=true;
  sun.shadow.mapSize.set(highQualityDefault()?4096:2048,highQualityDefault()?4096:2048);sun.shadow.radius=3;Object.assign(sun.shadow.camera,{left:-38,right:38,top:34,bottom:-34,near:5,far:130});sun.shadow.bias=-0.0004;sun.shadow.normalBias=0.03;S.add(sun);

  /* ---------- caches ---------- */
  const MC={};const M=(c,r=.6,m=0,extra)=>{const k=c+r+m+(extra?JSON.stringify(extra):'');return MC[k]||(MC[k]=new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:r,metalness:m},extra||{})))};
  const GC={};const G=(k,f)=>GC[k]||(GC[k]=f());
  const box=(w,h,d)=>G('b'+w+'_'+h+'_'+d,()=>new THREE.BoxGeometry(w,h,d));
  const cap=(r,l)=>G('c'+r+'_'+l,()=>new THREE.CapsuleGeometry(r,l,6,12));
  const sph=r=>G('s'+r,()=>new THREE.SphereGeometry(r,20,14));
  const cyl=(a,b,h,n=16)=>G('y'+a+'_'+b+'_'+h+'_'+n,()=>new THREE.CylinderGeometry(a,b,h,n));
  function mesh(geo,mat,x=0,y=0,z=0,par,sh=true){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=sh;m.receiveShadow=true;if(par)par.add(m);return m}
  const canvasTex=c=>{const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t};

  /* ---------- people ---------- */
  const SKIN=['#f2cfae','#e6b590','#d29a74','#b47a56','#8f5b3d'];
  const HAIR=['#16110d','#21170f','#3b2717','#5a3d26','#8a8580','#0e0e10'];
  const SHIRT=['#2d4572','#f3f1ec','#7a2e3a','#2f5d50','#34363f','#c9a46a','#5a6e8c','#d9d2c3','#46325c'];
  const PANTS=['#1d222c','#2a2e37','#3b404c','#4a3e31','#191c22'];
  const allPeople=[],hitMeshes=[];let pickables=[];
  function tagDraw(P){
    const x=P.tc.getContext('2d'),st=STAT[P.status];x.clearRect(0,0,360,84);
    x.fillStyle='rgba(12,19,29,.9)';rr(x,4,6,352,72,36);x.fill();x.strokeStyle=st[1];x.lineWidth=3;x.stroke();
    x.fillStyle=st[1];x.beginPath();x.arc(40,42,11,0,7);x.fill();
    x.fillStyle='#f2f0ea';x.textBaseline='middle';let fs=30;x.font=`700 ${fs}px ${FONT}`;while(x.measureText(P.name).width>280&&fs>18){fs-=2;x.font=`700 ${fs}px ${FONT}`}x.fillText(P.name,62,32);
    x.fillStyle='#9fb0c4';x.font=`500 20px ${FONT}`;x.fillText(st[0],62,60);P.tt.needsUpdate=true;
  }
  function setBody(P,h){P.body=h.root;P.f=h.f;Object.assign(P,{hips:h.hips,chest:h.chest,head:h.head,sh:h.sh,el:h.el,hp:h.hp,kn:h.kn,eyes:h.eyes});P.root.add(h.root)}
  // Swap a person's body for one of the given gender, keeping place, pose, name tag and click target.
  function rebody(P,f){if(P.f===f)return;const old=P.body;P.root.remove(old);
    const gone=new Set();old.traverse(m=>{if(m.isMesh)gone.add(m)});for(const arr of[hitMeshes,pickables])for(let k=arr.length-1;k>=0;k--)if(gone.has(arr[k]))arr.splice(k,1);
    setBody(P,buildHuman({rnd,f,...(P.look||{})}));if(P.hasHeadset)addHeadset(P);
    P.body.traverse(m=>{if(m.isMesh){m.userData.p=P;hitMeshes.push(m);pickables.push(m)}})}
  function person(o){
    // P.root is a wrapper so the body inside can be rebuilt (e.g. when an employee's gender is known)
    const P={...o,root:new THREE.Group(),ph:rnd()*10,blink:2+rnd()*4};setBody(P,buildHuman({rnd,f:o.f,...(o.look||{})}));
    if(o.headset){const hs=new THREE.Mesh(new THREE.TorusGeometry(.108,.008,8,24,Math.PI),humanMat('#1b1d22',{rough:.4}));hs.position.y=.12;hs.rotation.y=Math.PI/2;P.head.add(hs);
      const mic=new THREE.Mesh(new THREE.CapsuleGeometry(.006,.07,4,8),humanMat('#1b1d22',{rough:.4}));mic.position.set(.075,.05,.05);mic.rotation.set(0,-.6,1.2);P.head.add(mic)}
    P.body.traverse(m=>{if(m.isMesh){m.userData.p=P;hitMeshes.push(m)}});
    P.tc=document.createElement('canvas');P.tc.width=360;P.tc.height=84;P.tt=canvasTex(P.tc);
    P.tag=new THREE.Sprite(new THREE.SpriteMaterial({map:P.tt,depthTest:false,transparent:true}));P.tag.scale.set(1.15,.27,1);P.tag.renderOrder=10;P.tag.position.y=2.05;P.root.add(P.tag);
    tagDraw(P);allPeople.push(P);return P;
  }
  // technical departments wear the teal work uniform; standing staff carry a tablet, walkers a toolbox
  const TECH_DEPTS=new Set(['d4','d5','d12']);
  function newPerson(dept,status,extra){
    const f=rnd()<.48,mode=extra?.mode;
    const look=TECH_DEPTS.has(DEPTS[dept]?.id)?{uniform:'tech',tablet:mode==='stand',toolbox:mode==='walk'||(mode==='stand'&&rnd()<.5)}:undefined;
    return person(Object.assign({f,name:'',dept,status,look},extra));
  }

  /* ---------- layout ---------- */
  const tex=(t,rx,ry)=>{t.repeat.set(rx,ry);return t};
  const floorM=new THREE.MeshPhysicalMaterial({map:tex(marbleTexture(11),12,10),color:'#cfc8bc',roughness:.24,clearcoat:.35,clearcoatRoughness:.25}),
    woodM=new THREE.MeshStandardMaterial({map:tex(woodTexture(7,'#3e2518','#6a4430'),3,1),roughness:.48}),
    deskM=new THREE.MeshPhysicalMaterial({map:tex(woodTexture(13,'#6f4529','#9a6a44'),1,1),roughness:.38,clearcoat:.3,clearcoatRoughness:.3}),frameM=M('#1b222d',.4,.6),
    glassM=new THREE.MeshPhysicalMaterial({color:0xcbe8ee,roughness:.05,transparent:true,opacity:.22,envMapIntensity:1.2,depthWrite:false}),
    screenM=M('#0d1824',.3,0,{emissive:'#3fa7d6',emissiveIntensity:.55}),chairM=M('#1c1f26',.6),metalM=M('#9aa2ad',.3,.8),potM=M('#d8d2c6',.6),leafM=M('#3f7d4a',.7);
  mesh(box(54,.3,46),M('#141c27',.8),0,-.16,-5,S);
  mesh(box(52,.05,44),floorM,0,0,-5,S,false);
  const rooms=[];
  function signTex(d){
    const c=document.createElement('canvas');c.width=1024;c.height=200;const x=c.getContext('2d');
    const g=x.createLinearGradient(0,0,0,200);g.addColorStop(0,'#1a2433');g.addColorStop(1,'#0f1621');x.fillStyle=g;x.fillRect(0,0,1024,200);
    x.fillStyle=d.col;x.fillRect(0,0,22,200);x.strokeStyle='#d4a85399';x.lineWidth=6;x.strokeRect(3,3,1018,194);
    x.textBaseline='middle';let fs=86;x.font=`700 ${fs}px ${FONT}`;while(x.measureText(d.name).width>760&&fs>40){fs-=4;x.font=`700 ${fs}px ${FONT}`}
    x.fillStyle='#f4efe4';x.fillText(d.name,64,88);
    x.font=`500 34px ${FONT}`;x.fillStyle=d.col;x.fillText(d.role+'  ·  '+(d.shared?'Khu điều hành':'Phòng '+String(d.i+1).padStart(2,'0')),66,158);
    const t=canvasTex(c);t.anisotropy=8;return t;
  }
  function labelDraw(d){
    const c=d.lc,x=c.getContext('2d');x.clearRect(0,0,c.width,c.height);
    x.fillStyle='rgba(11,18,28,.92)';rr(x,6,6,628,196,26);x.fill();x.lineWidth=4;x.strokeStyle=d.col;x.stroke();
    x.beginPath();x.moveTo(300,202);x.lineTo(320,236);x.lineTo(340,202);x.closePath();x.fillStyle='rgba(11,18,28,.92)';x.fill();
    x.fillStyle=d.col;x.fillRect(34,34,10,72);
    x.textBaseline='middle';let fs=52;x.font=`700 ${fs}px ${FONT}`;while(x.measureText(d.name).width>540&&fs>30){fs-=3;x.font=`700 ${fs}px ${FONT}`}
    x.fillStyle='#f4f1ea';x.fillText(d.name,62,56);
    x.font=`500 26px ${FONT}`;x.fillStyle='#9fb0c4';x.fillText(d.role+' · '+d.people.length+' nhân viên',62,96);
    [['doing','Đang làm'],['review','Chờ KT'],['todo','Chờ xử lý']].forEach(([k,l],j)=>{
      const X=34+j*196;x.fillStyle='#172334';rr(x,X,126,182,56,14);x.fill();
      x.fillStyle=STAT[k][1];x.beginPath();x.arc(X+24,154,9,0,7);x.fill();
      x.fillStyle='#fff';x.font=`700 30px ${FONT}`;const v=String(d[k]);x.fillText(v,X+42,154);const vw=x.measureText(v).width;
      x.fillStyle='#9fb0c4';x.font=`500 21px ${FONT}`;x.fillText(l,X+50+vw,155);
    });
    d.lt.needsUpdate=true;
  }
  function plant(par,x,z,s=1){const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(s);par.add(g);
    mesh(cyl(.2,.16,.42),potM,0,.21,0,g);for(let k=0;k<7;k++){const l=mesh(sph(.2),leafM,(rnd()-.5)*.3,.6+rnd()*.45,(rnd()-.5)*.3,g);l.scale.set(1,1.3,1)}}
  function chair(par,x,z,ry){const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;par.add(g);
    mesh(box(.52,.08,.5),chairM,0,.47,0,g);mesh(box(.5,.58,.07),chairM,0,.8,-.25,g);mesh(cyl(.03,.03,.4,8),metalM,0,.25,0,g);
    for(let k=0;k<5;k++){const a=k*1.2566;const leg=mesh(box(.04,.03,.3),metalM,Math.sin(a)*.15,.05,Math.cos(a)*.15,g);leg.rotation.y=a}}
  function desk(par,x,z){
    mesh(box(1.7,.06,.8),deskM,x,.75,z,par);
    for(const s of[-1,1])mesh(box(.05,.72,.7),frameM,x+s*.8,.37,z,par);
    for(const s of[-.34,.34]){mesh(box(.6,.32,.03),frameM,x+s,1.0,z-.25,par);mesh(box(.56,.28,.01),screenM,x+s,1.0,z-.233,par,false);mesh(box(.04,.14,.04),metalM,x+s,.83,z-.28,par)}
    mesh(box(.5,.02,.16),M('#2a2d33',.4),x,.79,z+.08,par,false);
    mesh(cyl(.04,.035,.1,12),M('#f2efe8',.3),x+.6,.83,z+.1,par);
  }
  /* ---------- per-department interiors: each room gets its own modern scene ---------- */
  const FLOORS={d1:'#2a2622',d2:'#e9e4da',d3:'#3a3430',d4:'#2b3138',d5:'#59606a',d6:'#d9d3c8',d7:'#2d3a47',d8:'#8d8576',d9:'#3d3529',d10:'#4a5560',d11:'#5b3d5e',d12:'#20262e'};
  function addHeadset(p){p.hasHeadset=true;const m=humanMat('#1b1d22',{rough:.4});const hs=new THREE.Mesh(G('hs',()=>new THREE.TorusGeometry(.1,.008,8,24,Math.PI)),m);hs.position.set(0,.12,-.005);hs.rotation.y=Math.PI/2;p.head.add(hs);
    for(const s of[-1,1]){const cup=new THREE.Mesh(cyl(.028,.028,.02,14),m);cup.rotation.z=Math.PI/2;cup.position.set(s*.092,.11,-.005);p.head.add(cup)}
    const mic=new THREE.Mesh(G('mic',()=>new THREE.CapsuleGeometry(.005,.08,4,8)),m);mic.position.set(.07,.06,.055);mic.rotation.set(0,-.7,1.25);p.head.add(mic)}
  function furnish(id,g,{seat,station,stand,face}){
    const B=(w,h,dd,c,x,y,z,r=.6,m=0,ex)=>mesh(box(w,h,dd),M(c,r,m,ex),x,y,z,g);
    const glow=(c,k=.8)=>({emissive:c,emissiveIntensity:k});
    const scr=(w,h,x,y,z,ry=0,c='#3fa7d6')=>{const s=new THREE.Group();s.position.set(x,y,z);s.rotation.y=ry;g.add(s);mesh(box(w,h,.05),frameM,0,0,0,s);mesh(box(w-.08,h-.08,.01),M('#0d1824',.3,0,glow(c,.6)),0,0,.03,s,false);return s};
    const put=(o,x,y,z,ry=0)=>{o.position.set(x,y,z);o.rotation.y=ry;o.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true}});g.add(o);return o};
    const boxes=(x,y,z,n,cols)=>{for(let k=0;k<n;k++)B(.32,.26,.3,cols[k%cols.length],x+k*.36,y+.13,z,.8)};
    switch(id){
    case 'd1':{ // executive boardroom: walnut table, leather chairs, video wall
      B(4.2,.08,1.4,'#3a2416',0,.76,-.4,.35);for(const s of[-1,1])B(.12,.72,1,'#c9a15a',s*1.7,.37,-.4,.3,.8);
      for(const x of[-1.4,0,1.4]){face(x,-1.55,x,-.4,'read');face(x,.75,x,-.4,'read')}
      scr(3.6,1.2,0,1.4,-3.3);B(1.4,.9,.5,'#1d1d22',3.4,.45,2.6,.5);plant(g,-3.6,2.4,1.2);break}
    case 'd2':{ // computer showroom: laptop tables, PC build display, printers, retail shelving, checkout
      for(const y of[.55,1.1,1.65]){B(7.6,.04,.4,'#e8e2d6',0,y,-3.15,.5);put(boxShelfRow(7.4,Math.round(y*10)),-3.7,y+.02,-3.12)}
      for(const tx of[-2,1.2]){B(2.6,.05,.95,'#f4f1ea',tx,.82,-1.1,.35);for(const s of[-1,1])B(.06,.8,.8,'#c9a15a',tx+s*1.2,.4,-1.1,.3,.8);
        for(let k=0;k<4;k++){put(laptop({screen:SCREEN_COLORS[(k+(tx>0?2:0))%5]}),tx-.93+k*.62,.845,-1.15);B(.09,.05,.01,'#f4f2ee',tx-.93+k*.62,.87,-.66,.7)}}
      B(2.4,.05,.8,'#1b222d',-3,.74,1.6,.4,.4);for(const s of[-1,1])B(.06,.72,.7,'#9aa3b5',-3+s*1.1,.36,1.6,.3,.8);
      put(tower({rgb:'#4fd1c5'}),-3.75,.765,1.55);put(tower({rgb:'#c98bd6',open:true}),-2.25,.765,1.55,-Math.PI/2);put(pcMonitor({screen:'#7f9cf5'}),-3,.765,1.45);
      B(1,.55,.55,'#e8e2d6',3.7,.28,-1.2,.5);put(printer(),3.7,.555,-1.3);put(printer(),3.7,0,-.4);
      B(2.2,1,.6,'#2b2420',2.6,.5,2.1,.4);B(2.3,.05,.7,'#c9a15a',2.6,1.02,2.1,.3,.8);put(pcMonitor({w:.4,h:.26}),2.2,1.045,2,Math.PI);put(cardTerminal(),3.1,1.045,2.25);put(laptop({open:false}),2.8,1.045,1.95);
      stand(2.6,1.45,0);stand(-1.2,-.35,Math.PI*.85);stand(.4,-.3,Math.PI*1.1);stand(-3,2.35,Math.PI);break}
    case 'd3':{ // B2B consulting lounge: two sofas, coffee table, proposal screen
      for(const s of[-1,1]){B(2.2,.42,.85,'#5a4a3c',-1.2,.21,s*1.15-.2,.9);B(2.2,.5,.2,'#5a4a3c',-1.2,.6,s*1.55-.2,.9)}
      B(1.2,.05,.7,'#c9a15a',-1.2,.42,-.2,.3,.7);for(const s of[-1,1])face(-1.2+s*.5,s*1.05-.2,-1.2,-.2,'read',true); // on the sofa, no office chair
      scr(2.2,1.1,-1.2,1.45,-3.3);station(2.6,-1.3,true);station(2.6,1.6,true);break}
    case 'd4':{ // IT solutions: server racks with LEDs + multi-monitor engineering desks
      for(const x of[-3.6,-2.8,-2]){B(.7,2.1,.8,'#15191f',x,1.05,-2.9,.4,.5);for(let k=0;k<10;k++)B(.5,.02,.01,k%3?'#4fd1c5':'#7cc47f',x,.2+k*.18,-2.49,.3,0,glow(k%3?'#4fd1c5':'#7cc47f',1.2))}
      station(.8,-1.4,true);station(3,-1.4,true);B(2.4,.06,.9,'#9aa3b5',1.9,.85,1.7,.4,.6);put(tower({rgb:'#4fd1c5'}),1,.88,1.6);put(tower({open:true,rgb:'#7cc47f'}),1.6,.88,1.6,-Math.PI/2);put(laptop({screen:'#4fd1c5'}),2.4,.88,1.65);put(pcMonitor({w:.45,h:.27}),2.9,.88,1.45);stand(1.9,2.5,Math.PI,'stand');break} // staging bench: configuring PCs before delivery
    case 'd5':{ // repair workshop: ESD benches with opened laptops and PCs, parts wall, burn-in table, intake counter
      for(const z of[-1.7,.5]){B(3.8,.06,.9,'#3b6e58',-1.9,.88,z,.6);for(const s of[-1,1])B(.06,.85,.8,'#9aa3b5',-1.9+s*1.8,.43,z,.3,.8);
        put(laptop({back:true,open:false}),-3.3,.91,z);put(laptop({screen:'#e8a04f'}),-2.65,.91,z-.05);put(tower({open:true,rgb:'#7cc47f'}),-1.8,.91,z-.1,-Math.PI/2);
        put(solderStation(),-1.05,.91,z-.15);put(magnifier(),-.55,.91,z-.25);
        stand(-2.3,z+.75,Math.PI,'stand')}
      for(const y of[.25,.65,1.05,1.45]){B(3,.04,.36,'#9aa3b5',2.8,y,-3.15,.4,.7);for(let k=0;k<10;k++)put(partsBin(['#e88a5a','#f2c14e','#6fa8dc','#7cc47f'][(k+Math.round(y*10))%4]),1.45+k*.3,y+.02,-3.15)}
      B(1.8,.05,.8,'#1b222d',3.2,.74,-.9,.4,.4);for(const s of[-1,1])B(.06,.72,.7,'#9aa3b5',3.2+s*.85,.36,-.9,.3,.8);
      for(const k of[0,1,2])put(tower({rgb:['#4fd1c5','#7cc47f','#e8a04f'][k]}),2.6+k*.6,.765,-.75);put(pcMonitor({w:.45,h:.27,screen:'#7cc47f'}),2.9,.765,-1.05);put(pcMonitor({w:.45,h:.27,screen:'#e8a04f'}),3.5,.765,-1.05);
      B(2.4,1,.6,'#2b2f36',2.6,.5,2.2,.4,.3);B(2.5,.05,.7,'#4fd1c5',2.6,1.02,2.2,.4,.2);put(pcMonitor({w:.4,h:.26,screen:'#4fd1c5'}),2.1,1.045,2.1,Math.PI);
      for(let k=0;k<3;k++)put(laptop({open:false,body:['#2b2f36','#9aa3b5','#3d3428'][k]}),3,1.045+k*.02,2.2+(k%2)*.02,k*.15);
      stand(3.2,-.2,Math.PI,'stand');stand(2.6,1.55,0,'stand');break}
    case 'd6':{ // marketing studio: standing desks, ring light + camera, beanbags, big screen
      for(const x of[-3,-1.3]){B(1.3,.05,.7,'#f4f1ea',x,1.08,-1.6,.4);B(.08,1.05,.08,'#34363f',x,.53,-1.6,.4,.6);B(.7,.42,.03,'#0d1824',x,1.38,-1.85,.3,0,glow('#7cc47f',.6));stand(x,-1.05,Math.PI,'stand')}
      scr(3,1.2,1.6,1.4,-3.3,0,'#e07a9a');const rl=new THREE.Mesh(G('ring',()=>new THREE.TorusGeometry(.35,.03,10,32)),M('#ffffff',.2,0,glow('#fff6e0',1.6)));rl.position.set(2.8,1.5,1.2);g.add(rl);B(.03,1.4,.03,'#34363f',2.8,.7,1.2,.4,.6);
      B(.2,.14,.25,'#1b1d22',2,1.3,1.2,.3);B(.03,1.25,.03,'#34363f',2,.63,1.2,.4,.6);
      B(.9,.04,.6,'#f4f1ea',2.4,.7,2.3,.3);B(.06,.68,.06,'#34363f',2.4,.35,2.3,.4,.6);put(laptop({screen:'#e07a9a'}),2.4,.72,2.3,Math.PI*.9); // product shoot: laptop under the ring light
      for(const[x,c]of[[-3,'#e07a9a'],[-1.9,'#f2c14e']]){const b=mesh(sph(.45),M(c,.9),x,.32,1.8,g);b.scale.set(1.1,.7,1.1)}face(-3,1.75,1.6,-3.3,'read',true);break} // on the beanbag, facing the screen
    case 'd7':{ // customer care call centre: two rows of headset desks with dividers
      for(const z of[-1.6,1.1])for(const x of[-3,-1,1,3]){station(x,z,true,Math.PI,{headset:true});B(.05,.5,.8,'#7a8796',x+1,1.0,z-.3,.8)}
      scr(2.4,.8,0,1.6,-3.3,0,'#e07a9a');break}
    case 'd8':{ // IT equipment warehouse: labelled racking bays, pallets of monitors / PC cases / printers, pick-pack-scan station
      [['LAPTOP','#1e4555'],['MÀN HÌNH','#2b5fa8'],['LINH KIỆN','#6a3d76'],['MÁY IN','#3b6e58']].forEach(([t,c],k)=>put(rackBay({width:1.85,seed:k+2,label:t,labelColor:c}),-3.3+k*1.95,0,-2.95));
      put(palletStack({cols:3,rows:2,levels:3,w:.38,h:.28,d:.36,color:'#2b2c31',stripe:'#4fa8e0'}),-3.2,0,-.9);
      put(palletStack({cols:2,rows:2,levels:2,w:.55,h:.42,d:.36,color:'#f2f0ea',stripe:'#7f9cf5'}),-1.7,0,-.9);
      put(palletStack({cols:3,rows:2,levels:2,w:.36,h:.48,d:.38,color:'#22352f',stripe:'#7cc47f'}),-3.2,0,.6);
      put(pallet(),-1.7,0,.6);put(palletJack(),-1.7,0,1.55,Math.PI);
      B(2.2,.06,.8,'#c8b89c',2.6,.85,-.4,.6);for(const s of[-1,1])B(.06,.82,.7,'#9aa3b5',2.6+s*1,.41,-.4,.3,.8);
      put(laptop({screen:'#4fd1c5'}),2,.88,-.45);put(scannerGun(),2.5,.88,-.3);put(printer(),3.2,.88,-.5);put(boxShelfRow(.9,11),2.2,.88,-.1);
      put(labelSign('ĐÓNG GÓI · XUẤT KHO',{bg:'#c0392b',w:1.4,h:.22}),2.6,1.75,-.85);
      stand(-2.4,-1.95,Math.PI,'stand');stand(2.6,.25,Math.PI,'stand');stand(-.6,1.2,-Math.PI/2,'stand');station(3,1.9,true);break}
    case 'd9':{ // finance: paired desks, file cabinets, safe
      station(-2.2,-1.4,true);station(0,-1.4,true);station(-2.2,1.5,true);
      for(const x of[2.4,3,3.6])for(let y=0;y<4;y++)B(.55,.32,.6,'#8b929c',x,.18+y*.34,-3,.35,.6);
      B(.8,.9,.7,'#2b2f36',3.4,.45,1.8,.3,.7);mesh(cyl(.1,.1,.05,16),M('#c9a15a',.3,.8),3.4,.5,2.17,g).rotation.x=Math.PI/2;break}
    case 'd10':{ // HR & training room: trainer at a screen, rows of learners
      scr(3.4,1.3,0,1.38,-3.3,0,'#7f9cf5');stand(-2.1,-2.4,0,'stand');
      for(const z of[-.6,1.2])for(const x of[-2.4,-.8,.8,2.4]){B(1.1,.05,.45,'#f4f1ea',x,.74,z-.5,.4);face(x,z,x,-3.4,'read')}break}
    case 'd11':{ // Huế branch: royal purple accents, hanging lanterns, tea table
      for(const[x,c]of[[-3.6,'#c0392b'],[-2.3,'#f2c14e'],[2.3,'#c0392b'],[3.6,'#f2c14e']]){mesh(cyl(.005,.005,.6,4),frameM,x,2.65,-2.4,g,false);const l=mesh(sph(.22),M(c,.6,0,glow(c,.9)),x,2.2,-2.4,g,false);l.scale.set(1,1.3,1)}
      B(1.2,.06,.8,'#5d3a24',-2.2,.45,1.4,.4);mesh(cyl(.06,.05,.12,12),M('#f2efe8',.3),-2.2,.54,1.4,g);for(const s of[-1,1])face(-2.2+s*.9,1.4,-2.2,1.4,'read');
      station(.6,-1.4,true);station(2.8,-1.4,true);B(1.4,.9,.5,'#6a3d76',2.6,.45,2,.5);break}
    case 'd12':{ // building management: CCTV video wall + control console
      for(let r=0;r<3;r++)for(let c=0;c<5;c++)scr(1.15,.5,-2.4+c*1.2,.72+r*.54,-3.3,0,['#4fc3c8','#7cc47f','#9aa3b5'][(r+c)%3]);
      B(4.6,.08,1,'#1b222d',0,.78,-.9,.4,.4);B(4.6,.7,.08,'#1b222d',0,.4,-.45,.4,.4);
      for(const x of[-1.2,1.2]){face(x,-.05,x,-3.3,'type');B(.6,.36,.03,'#0d1824',x,1.05,-1.2,.3,0,glow('#4fc3c8',.6))}station(3,2,true);break}
    default:{const spots=[[-2.1,-1.5],[2.1,-1.5],[-2.1,1.4],[2.1,1.4]];spots.forEach(([dx,dz],k)=>station(dx,dz,k<3))}
    }
  }
  DEPTS.forEach((d,i)=>{
    const RW=d.w,g=new THREE.Group();g.position.set(d.x,0,d.z);S.add(g);
    const tint=new THREE.Color(d.col).lerp(new THREE.Color('#1b2433'),.72);
    const carpet=mesh(box(RW-.7,.03,RD-.7),new THREE.MeshStandardMaterial({color:FLOORS[d.id]?new THREE.Color(FLOORS[d.id]).lerp(tint,.25):tint,roughness:.9}),0,.03,0,g,false);carpet.userData.room=i;
    mesh(box(RW,2.7,.16),woodM,0,1.35,-RD/2,g);
    for(let k=-Math.floor(RW/2/.95);k<=Math.floor(RW/2/.95);k++)mesh(box(.04,2.6,.02),M('#7a5032',.45),k*.95,1.35,-RD/2+.09,g,false);
    const pl=new THREE.Mesh(new THREE.PlaneGeometry(3,.585),new THREE.MeshBasicMaterial({map:signTex(d),toneMapped:false}));pl.position.set(0,2.38,-RD/2+.1);g.add(pl); // above every wall screen (screens stay below y≈2.05)
    for(const s of[-1,1]){mesh(box(.05,2.7,RD),glassM,s*RW/2,1.35,0,g,false);
      mesh(box(.08,2.7,.08),frameM,s*RW/2,1.35,RD/2,g);mesh(box(.08,.08,RD),frameM,s*RW/2,2.7,0,g)}
    const pw=(RW-1.8)/2;
    for(const s of[-1,1]){mesh(box(pw,2.7,.05),glassM,s*(.9+pw/2),1.35,RD/2,g,false);mesh(box(.08,2.7,.08),frameM,s*.9,1.35,RD/2,g)}
    mesh(box(RW,.1,.1),frameM,0,2.7,RD/2,g);
    const smat=new THREE.MeshBasicMaterial({map:signTex(d),toneMapped:false});
    const sg=new THREE.Mesh(box(2.9,.57,.07),[frameM,frameM,frameM,frameM,smat,frameM]);sg.position.set(0,3.05,RD/2);g.add(sg);
    const sb=new THREE.Mesh(new THREE.PlaneGeometry(2.9,.57),smat);sb.rotation.y=Math.PI;sb.position.set(0,3.05,RD/2-.04);g.add(sb);
    mesh(box(.03,.35,.03),metalM,-1.2,2.88,RD/2,g,false);mesh(box(.03,.35,.03),metalM,1.2,2.88,RD/2,g,false);
    d.lc=document.createElement('canvas');d.lc.width=640;d.lc.height=240;d.lt=canvasTex(d.lc);
    const lab=new THREE.Sprite(new THREE.SpriteMaterial({map:d.lt,depthTest:false,transparent:true}));lab.scale.set(6.4,2.4,1);lab.position.set(0,5.2,0);lab.renderOrder=20;lab.userData.room=i;g.add(lab);
    const seat=(par,x,z,ry,mode,noChair)=>{if(!noChair)chair(par,x,z,ry+Math.PI);const p=newPerson(i,'idle',{mode});p.root.position.set(x+Math.sin(ry)*.14,0,z+Math.cos(ry)*.14);p.root.rotation.y=ry+Math.PI;par.add(p.root);d.people.push(p);return p};
    // station: desk + chair; rot PI = person faces the glass front (+z), 0 = faces the back wall
    const station=(dx,dz,withPerson,rot=Math.PI,extra)=>{const w=new THREE.Group();w.position.set(dx,0,dz-.3);w.rotation.y=rot;g.add(w);desk(w,0,0);
      if(withPerson){const p=seat(w,0,.72,0,rnd()<.75?'type':'read');if(extra?.headset)addHeadset(p);return p}chair(w,0,.72,Math.PI);return null};
    const stand=(x,z,ry,mode='stand')=>{const p=newPerson(i,'idle',{mode});p.root.position.set(x,0,z);p.root.rotation.y=ry;g.add(p.root);d.people.push(p);return p};
    // seat a person at (x,z) facing the point (tx,tz)
    const face=(x,z,tx,tz,mode='read',noChair=false)=>seat(g,x,z,Math.atan2(tx-x,tz-z)-Math.PI,mode,noChair);
    if(d.kind==='meeting'){
      mesh(box(6.2,.07,1.7),M('#2b2420',.3,.1),0,.76,-.3,g);for(const dx of[-2.4,0,2.4])mesh(box(.5,.72,.5),metalM,dx,.37,-.3,g);
      for(const dx of[-2.4,-1.2,0,1.2,2.4]){seat(g,dx,-1.45,Math.PI,'read');if(dx!==0)seat(g,dx,.85,0,'read')}
      mesh(box(4.2,1.3,.06),frameM,0,1.38,-RD/2+.12,g);mesh(box(4,1.15,.02),screenM,0,1.38,-RD/2+.16,g,false);
    }else if(d.kind==='ops'){
      for(const dx of[-3.6,0,3.6])station(dx,.6,true,0); // rot 0: face the wall screens
      for(const dx of[-3.9,0,3.9]){mesh(box(3.5,1.2,.06),frameM,dx,1.42,-RD/2+.12,g);mesh(box(3.35,1.05,.02),screenM,dx,1.42,-RD/2+.16,g,false)}
    }else if(d.kind==='director'){
      const w=new THREE.Group();w.position.set(0,0,-.6);w.rotation.y=Math.PI;g.add(w);mesh(box(3.2,.08,1.3),M('#3a2416',.35),0,.76,0,w);for(const s of[-1,1])mesh(box(.08,.72,1.1),M('#c9a15a',.3,.8),s*1.5,.37,0,w);
      mesh(box(1,.56,.04),frameM,0,1.15,-.4,w);mesh(box(.94,.5,.01),screenM,0,1.15,-.378,w,false);seat(w,0,.85,0,'type');
      for(const s of[-1,1])chair(g,s*.8,1.4,Math.PI);
      mesh(box(3,.4,.8),M('#7a4a2e',.6),RW/2-2,.22,RD/2-1.2,g);
    }else{
      furnish(d.id,g,{seat,station,stand,face});
    }
    plant(g,-RW/2+.6,-RD/2+.6,1.1);plant(g,RW/2-.6,RD/2-.7,.9);
    // pendants hang over the aisle, not over anyone's head
    g.updateMatrixWorld(true);const pv=new THREE.Vector3(),occ=d.people.map(p=>{p.root.getWorldPosition(pv);return[pv.x-d.x,pv.z-d.z]});
    const lampSpots=[[0,-1.9],[0,1.1],[-1.8,-.3],[1.8,-.3],[-2.6,1.1],[2.6,1.1],[-2.6,-1.9],[2.6,-1.9],[0,-.3]].filter(([x,z])=>occ.every(([px,pz])=>Math.hypot(px-x,pz-z)>1.1)).slice(0,2);
    for(const[lx,lz]of lampSpots){mesh(cyl(.005,.005,.8,4),frameM,lx,3.0,lz,g,false);mesh(cyl(.12,.42,.22,24),M('#c9a15a',.25,.9,{emissive:'#ffcf7a',emissiveIntensity:.35}),lx,2.55,lz,g,false)}
    if(d.kind==='ops'){const p=newPerson(i,'idle',{mode:'stand'});p.root.position.set(RW/2-.9,0,2.3);p.root.rotation.y=-Math.PI/2-.4;g.add(p.root);d.people.push(p)}
    rooms.push({g,carpet,lab,d});
  });
  const walkers=[];
  const lanes=[['x',-5,-24,24],['x',5,-24,24],['z',-12,-16,16],['z',0,-16,16],['z',12,-16,16],['x',15.3,-24,24],['x',-15,-24,24]];
  for(let k=0;k<10;k++){const L=lanes[k%lanes.length];const p=newPerson(Math.floor(rnd()*departments.length),'idle',{mode:'walk'});
    p.lane=L;p.t=L[2]+rnd()*(L[3]-L[2]);p.dir=rnd()<.5?1:-1;p.speed=.9+rnd()*.4;p.yaw=0;S.add(p.root);walkers.push(p)}
  [[-25,-26],[25,-26],[-25,16],[25,16]].forEach(([x,z])=>plant(S,x,z,1.6));

  /* ---------- real data → rooms and people ---------- */
  // Names come from employees of that department; seats without one show "Agent <role> n".
  // Statuses: as many people as there are active tasks are "Đang làm", then review, then pending.
  function applyData(rows,staff){
    const sum=summarizeDepartments(rows||[],departments);
    DEPTS.forEach(d=>{const c=d.shared?countTasks(tasksForSpace(d.id,rows||[])):sum[d.id]||{active:0,review:0,pending:0};d.doing=c.active;d.review=c.review;d.todo=c.pending;
      const crew=d.shared?[]:(staff||[]).filter(e=>e.department===d.id&&e.status!=='inactive'),names=crew.map(e=>e.name);
      let a=d.doing,r=d.review,t=d.todo;
      d.people.forEach((p,k)=>{const g=crew[k]?.gender;if(g==='female'||g==='male')rebody(p,g==='female');p.name=names[k]||`Agent ${d.role} ${k+1}`;p.status=a-->0?'doing':r-->0?'review':t-->0?'todo':'idle';tagDraw(p)});
      labelDraw(d)});
    walkers.forEach(p=>{p.name=`Agent ${DEPTS[p.dept].role}`;p.status='walk';tagDraw(p)});
    renderList();if(sel!=null&&!detail)onSelect(DEPTS[sel].id);
  }

  /* ---------- overlay UI ---------- */
  const list=document.createElement('aside');list.className='demo-list';container.append(list);
  const tools=document.createElement('div');tools.className='office-overlay';container.append(tools);
  const tip=document.createElement('div');tip.className='office-tip';tip.hidden=true;container.append(tip);
  const legend=document.createElement('div');legend.className='office-legend';legend.innerHTML='<span><i class="legend-active"></i> Đang làm</span><span><i class="legend-review"></i> Chờ kiểm tra</span><span><i class="legend-pending"></i> Chờ xử lý</span>';container.append(legend);
  const roomName=document.createElement('div');roomName.className='office-room-name';roomName.hidden=true;container.append(roomName);
  let sel=null,showSign=true,showName=true,night=true,detail=null,detailId=null;
  let listCollapsed=false;try{listCollapsed=localStorage.getItem('office-list-collapsed')==='1'}catch{}
  const item=d=>`<li><button type="button" data-i="${d.i}" class="${sel===d.i?'on':''}"><i style="background:${d.col}"></i>${esc(d.name)}<span>${d.doing}·${d.review}·${d.todo}</span></button></li>`;
  function renderList(){list.classList.toggle('collapsed',listCollapsed);
    list.innerHTML=`<h2><button type="button" class="list-toggle" aria-expanded="${!listCollapsed}">Phòng ban <span>${listCollapsed?'▸':'▾'}</span></button></h2>`+(listCollapsed?'':'<ul>'+DEPTS.filter(d=>!d.shared).map(item).join('')+'</ul><h3>Khu điều hành</h3><ul>'+DEPTS.filter(d=>d.shared).map(item).join('')+'</ul>');list.hidden=!!detail}
  list.addEventListener('click',e=>{if(e.target.closest('.list-toggle')){listCollapsed=!listCollapsed;try{localStorage.setItem('office-list-collapsed',listCollapsed?'1':'0')}catch{}renderList();return}const b=e.target.closest('button[data-i]');if(b)focusRoom(+b.dataset.i)});
  const zoomBtns='<span class="office-zoom"><button type="button" data-zoom="-1" aria-label="Phóng to">+</button><button type="button" data-zoom="1" aria-label="Thu nhỏ">−</button></span>';
  function renderTools(){
    const t=(k,label,on)=>`<button type="button" data-toggle="${k}" class="office-chip ${on?'on':''}" aria-pressed="${on}">${label}</button>`;
    tools.innerHTML=detail
      ?`<button type="button" data-act="back" class="office-chip back">← Văn phòng</button>${Object.entries(ROOM_VIEWS).map(([id,v])=>`<button type="button" data-view="${id}" class="office-chip ${detail.view===id?'on':''}">${v.label}</button>`).join('')}${zoomBtns}`
      :`<button type="button" data-act="all" class="office-chip">Toàn cảnh</button>${t('sign','Biển tên phòng',showSign)}${t('name','Tên nhân viên',showName)}${t('night','Ban đêm',night)}${t('hq','Chất lượng cao',hq)}${sel!=null?'<button type="button" data-act="luxury" class="office-chip back">Vào phòng sang trọng</button>':''}${zoomBtns}`;
    legend.hidden=roomName.hidden=!!detail;roomName.hidden=!detail;list.hidden=!!detail;
  }
  tools.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.act==='all')overview();else if(b.dataset.act==='back')closeDetail();else if(b.dataset.act==='luxury'&&sel!=null)openDetail(DEPTS[sel].id);
    else if(b.dataset.toggle==='sign'){showSign=!showSign;rooms.forEach(r=>r.lab.visible=showSign)}
    else if(b.dataset.toggle==='hq')setHQ(!hq);else if(b.dataset.toggle==='name')showName=!showName;else if(b.dataset.toggle==='night')setNight(!night);
    else if(b.dataset.view&&detail)detail.setView(b.dataset.view);else if(b.dataset.zoom)zoomBy(+b.dataset.zoom);
    renderTools()});
  let hq=highQualityDefault(),fx=null,detailFx=null;
  function setHQ(on){hq=on;setQualityPref(on);fx?.dispose();fx=null;detailFx?.dispose();detailFx=null;
    if(on){fx=makeFX(R,S,cam,{ao:false});if(detail)detailFx=makeFX(R,detail.scene,detail.camera,{aoRadius:.35,bloom:.16})}}
  function setNight(on){night=on;S.background=new THREE.Color(on?'#070c14':'#c9d4df');hemi.intensity=(on?.35:.7)*Math.PI;sun.intensity=(on?1.6:2.4)*Math.PI;sun.color.set(on?'#ffe7c4':'#fffaf0');R.toneMappingExposure=on?.95:1.05}
  setNight(true);

  /* ---------- camera ---------- */
  let fly=null,fit=1;
  const flyTo=(pos,tgt)=>{fly={p0:cam.position.clone(),t0:ctl.target.clone(),p1:pos,t1:tgt,start:performance.now()}};
  function overview(){sel=null;const ox=container.clientWidth>980?-4:0,f=fit*1.12;flyTo(new THREE.Vector3(ox,25*f,-3+29*f),new THREE.Vector3(ox,0,-3));renderList();renderTools()}
  function focusRoom(i){sel=i;const{x,z}=DEPTS[i];const f=Math.min(fit,1.45)*(DEPTS[i].shared?1.25:1);flyTo(new THREE.Vector3(x+1.8*f,.9+7.3*f,z-.6+9.2*f),new THREE.Vector3(x,.9,z-.6));renderList();renderTools();onSelect(DEPTS[i].id)}
  const zoomBy=d=>{if(detail){detail.zoom(d);return}const off=cam.position.clone().sub(ctl.target);const len=THREE.MathUtils.clamp(off.length()*(d>0?1.15:.87),ctl.minDistance,ctl.maxDistance);cam.position.copy(ctl.target).add(off.setLength(len))};
  cam.position.set(0,60,70);ctl.target.set(0,0,0);

  /* ---------- luxury room detail (separate scene) ---------- */
  function openDetail(id){const space=findSpace(id);if(!space)return;detail?.dispose();const i=Math.max(0,departments.findIndex(d=>d.id===id));detailId=id;
    const act=departments.some(d=>d.id===id)?summarizeDepartments(currentTasks,departments)[id]:countTasks(tasksForSpace(id,currentTasks));
    detail=createRoomScene(space,i,act,{kind:space.kind||'dept',tasks:tasksForSpace(id,currentTasks),renderer:R,staff:(currentStaff||[]).filter(e=>e.department===id&&e.status!=='inactive')});detail.resize(container.clientWidth,container.clientHeight);if(hq)detailFx=makeFX(R,detail.scene,detail.camera,{aoRadius:.35,bloom:.16});
    ctl.enabled=false;tip.hidden=true;roomName.innerHTML=`<span>${esc(space.role||'')}</span><b>${esc(space.name)}</b>`;renderTools();onSelect(id)}
  function closeDetail(){detailFx?.dispose();detailFx=null;detail?.dispose();detail=null;detailId=null;ctl.enabled=true;R.toneMappingExposure=night?.95:1.05;renderTools()}
  function open(id){const i=DEPTS.findIndex(d=>d.id===id);if(i>=0){if(detail)closeDetail();focusRoom(i)}else openDetail(id)}

  /* ---------- picking ---------- */
  const ray=new THREE.Raycaster(),mp=new THREE.Vector2();let hoverP=null,hoverR=null,down=null;
  pickables=[...hitMeshes,...rooms.map(r=>r.carpet),...rooms.map(r=>r.lab)];
  const ndc=e=>{const b=cv.getBoundingClientRect();mp.set((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1);return b};
  function hit(e){ndc(e);ray.setFromCamera(mp,cam);return ray.intersectObjects(pickables,false).find(h=>h.object.visible&&(!h.object.parent||h.object.parent.visible!==false))}
  cv.addEventListener('pointermove',e=>{
    if(detail){if(down&&e.buttons){detail.orbit(e.clientX-down.x,e.clientY-down.y);down.x=e.clientX;down.y=e.clientY;down.moved=true}return}
    if(e.pointerType!=='mouse')return;
    const h=hit(e),b=cv.getBoundingClientRect();hoverP=h&&h.object.userData.p||null;
    const r=h?(h.object.userData.room??(hoverP?hoverP.dept:null)):null;
    if(hoverR!=null&&hoverR!==r)rooms[hoverR].carpet.material.emissive.set(0);hoverR=r;if(r!=null)rooms[r].carpet.material.emissive.set(new THREE.Color(DEPTS[r].col).multiplyScalar(.12));
    if(hoverP){tip.hidden=false;tip.style.left=e.clientX-b.left+14+'px';tip.style.top=e.clientY-b.top+10+'px';tip.innerHTML=`<b>${esc(hoverP.name)}</b><small>${esc(DEPTS[hoverP.dept].name)} · ${STAT[hoverP.status][0]}</small>`}else tip.hidden=true;
    cv.style.cursor=r!=null?'pointer':'grab'});
  cv.addEventListener('pointerleave',()=>{tip.hidden=true;if(hoverR!=null)rooms[hoverR].carpet.material.emissive.set(0);hoverR=null;hoverP=null});
  cv.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,moved:false}});
  cv.addEventListener('pointerup',e=>{const d=down;down=null;if(!d||Math.hypot(e.clientX-d.x0,e.clientY-d.y0)>6)return;
    if(detail){ndc(e);detail.focusAt(mp.x,mp.y);renderTools();return}
    const h=hit(e);if(!h)return;const r=h.object.userData.room??(h.object.userData.p&&h.object.userData.p.dept);if(r!=null)focusRoom(r)});
  cv.addEventListener('dblclick',()=>{if(detail){detail.setView('desk');renderTools()}else if(sel!=null)openDetail(DEPTS[sel].id)});
  cv.addEventListener('wheel',e=>{if(detail){e.preventDefault();detail.zoom(Math.sign(e.deltaY)*.5);renderTools()}},{passive:false});

  /* ---------- animation ---------- */
  function anim(P,t,dt){
    const ph=t+P.ph;
    P.blink-=dt;const bl=P.blink<0&&P.blink>-.13;if(P.blink<-.13)P.blink=2+Math.random()*4;P.eyes.forEach(e=>e.scale.y=bl?.1:1);
    P.chest.scale.y=1+Math.sin(ph*1.6)*.008;
    if(P.mode==='type'||P.mode==='read'){
      P.hips.position.y=.52;P.hp.forEach((h,j)=>{h.rotation.x=-1.5;h.rotation.z=(j?-1:1)*.06});P.kn.forEach(k=>k.rotation.x=1.45);
      if(P.mode==='type'){P.chest.rotation.x=.1;P.sh.forEach((s,j)=>{s.rotation.x=-.55;s.rotation.z=(j?1:-1)*-.12});
        P.el.forEach((e,j)=>e.rotation.x=-1.05+Math.sin(ph*14+j*2)*.05*(Math.sin(ph*.7)>-.3?1:0));
        P.head.rotation.x=.08;P.head.rotation.y=Math.sin(ph*.35)*.18*(Math.sin(ph*.13)>.6?2.2:1)}
      else{P.chest.rotation.x=-.08;P.sh.forEach((s,j)=>{s.rotation.x=-.25;s.rotation.z=(j?1:-1)*-.18});P.el[0].rotation.x=-1.3;P.el[1].rotation.x=-.75+Math.sin(ph*.5)*.25;
        P.head.rotation.x=.15+Math.sin(ph*.4)*.05;P.head.rotation.y=Math.sin(ph*.25)*.3}
    }else if(P.mode==='stand'){
      P.hips.position.y=.95;P.hips.rotation.z=Math.sin(ph*.4)*.025;P.hp.forEach((h,j)=>{h.rotation.x=0;h.rotation.z=(j?-1:1)*.03});P.kn.forEach(k=>k.rotation.x=.02);
      P.sh.forEach((s,j)=>{s.rotation.x=.05;s.rotation.z=(j?1:-1)*-.08});P.el.forEach(e=>e.rotation.x=-.12);
      P.el[1].rotation.x=-1.4+Math.sin(ph*.8)*.1;P.sh[1].rotation.x=-.25;
      P.head.rotation.y=Math.sin(ph*.3)*.5;P.head.rotation.x=Math.sin(ph*.21)*.08;
    }else{
      const L=P.lane;P.t+=P.dir*P.speed*dt;if(P.t>L[3]){P.t=L[3];P.dir=-1}if(P.t<L[2]){P.t=L[2];P.dir=1}
      const yawT=L[0]==='x'?(P.dir>0?Math.PI/2:-Math.PI/2):(P.dir>0?0:Math.PI);
      let dy=yawT-P.yaw;while(dy>Math.PI)dy-=Math.PI*2;while(dy<-Math.PI)dy+=Math.PI*2;P.yaw+=dy*Math.min(1,dt*6);P.root.rotation.y=P.yaw;
      if(L[0]==='x')P.root.position.set(P.t,0,L[1]+(P.ph%1-.5)*.8);else P.root.position.set(L[1]+(P.ph%1-.5)*.8,0,P.t);
      const w=P.t*7.2;const s=Math.sin(w);
      P.hips.position.y=.95+Math.abs(Math.cos(w))*.025;P.hips.rotation.y=s*.06;P.chest.rotation.y=-s*.1;P.chest.rotation.x=.03;
      P.hp.forEach((h,j)=>{const a=j?-s:s;h.rotation.x=a*.45;h.rotation.z=0});
      P.kn.forEach((k,j)=>{const a=Math.sin(w+(j?Math.PI:0)+1.2);k.rotation.x=Math.max(0,a)*.75+.05});
      P.sh.forEach((sh,j)=>{sh.rotation.x=(j?s:-s)*.38;sh.rotation.z=(j?1:-1)*-.06});P.el.forEach(e=>e.rotation.x=-.25);
      P.head.rotation.y=Math.sin(ph*.5)*.12;
    }
  }
  const tmp=new THREE.Vector3(),clk=new THREE.Clock();let raf=0,disposed=false;
  function frame(){
    if(disposed)return;const dt=Math.min(clk.getDelta(),.05),t=clk.elapsedTime;
    if(detail){detail.update(t);R.toneMappingExposure=detail.exposure;if(detailFx)detailFx.render();else R.render(detail.scene,detail.camera)}
    else{
      if(fly){fly.k=Math.min(1,(performance.now()-fly.start)/1100);const e=fly.k<.5?2*fly.k*fly.k:1-(-2*fly.k+2)**2/2;cam.position.lerpVectors(fly.p0,fly.p1,e);ctl.target.lerpVectors(fly.t0,fly.t1,e);if(fly.k>=1)fly=null}
      ctl.update();
      for(const P of allPeople){anim(P,t,dt);P.tag.getWorldPosition(tmp);P.tag.visible=showName&&(cam.position.distanceTo(tmp)<22||P===hoverP)}
      rooms.forEach(r=>{r.lab.getWorldPosition(tmp);const dd=cam.position.distanceTo(tmp);r.lab.visible=showSign&&dd>9.5&&!(sel!=null&&dd<(sel===r.d.i?24:19))});
      if(fx)fx.render();else R.render(S,cam);
    }
    raf=requestAnimationFrame(frame);
  }
  let fitted=false;
  function size(){const w=container.clientWidth,h=container.clientHeight;if(!w||!h)return;R.setSize(w,h,false);cv.style.width=w+'px';cv.style.height=h+'px';fx?.setSize(w,h);detailFx?.setSize(w,h);cam.aspect=w/h;cam.fov=w/h<1?48:38;cam.updateProjectionMatrix();detail?.resize(w,h);
    if(!fitted){fitted=true;fit=THREE.MathUtils.clamp(2.4/(w/h),1.2,3.6);overview()}}
  const observer=new ResizeObserver(size);observer.observe(container);
  let currentTasks=tasks,currentStaff=employees;
  applyData(tasks,employees);size();if(hq)setHQ(true);document.fonts?.ready.then(()=>{if(!disposed)applyData(currentTasks,currentStaff)});renderList();renderTools();frame();

  const dispose=()=>{disposed=true;fx?.dispose();detailFx?.dispose();cancelAnimationFrame(raf);observer.disconnect();detail?.dispose();ctl.dispose();
    const res=new Set();S.traverse(o=>{if(o.geometry)res.add(o.geometry);for(const m of [].concat(o.material||[])){res.add(m);if(m.map)res.add(m.map)}});res.forEach(r=>r.dispose());envTex.dispose();pm.dispose();R.dispose();container.replaceChildren()};
  dispose.setActivity=(rows,staff)=>{currentTasks=rows||[];if(staff)currentStaff=staff;applyData(currentTasks,currentStaff);if(detail&&detailId){const act=departments.some(d=>d.id===detailId)?summarizeDepartments(currentTasks,departments)[detailId]:countTasks(tasksForSpace(detailId,currentTasks));detail.setActivity(act,tasksForSpace(detailId,currentTasks))}};
  // read-only summary for tests and debugging: who sits where, and as which gender
  container.officePeople=()=>allPeople.map(p=>({name:p.name,dept:DEPTS[p.dept]?.id,female:p.f}));
  dispose.open=open;dispose.close=()=>{if(detail)closeDetail();overview()};
  return dispose;
}
