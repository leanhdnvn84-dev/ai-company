import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {departments,sharedSpaces,findSpace,tasksForSpace,buildingFloors} from './model.js';
import {createBuildingScene} from './building.js';
import {summarizeDepartments,countTasks} from './office-state.js';
import {createRoomScene,ROOM_VIEWS} from './room.js';

// Office overview built to match the "AI Company 3D – bản demo giao diện mới" artifact:
// a 4×3 grid of glass rooms with coloured carpets, door signs, floating count labels,
// articulated staff with name tags, corridor walkers, orbit camera and fly-in on click.
// Counts and names come from the app's real tasks and employees, not random numbers.
const FONT='"Be Vietnam Pro",Inter,system-ui,sans-serif';
export const ROOM_COLORS=['#d4a853','#6fa8dc','#4fc3c8','#c98bd6','#e88a5a','#7cc47f','#f2c14e','#e07a9a','#5fb39a','#9aa3b5','#7f9cf5','#e56b6b'];
const STAT={doing:['Đang làm','#4fd1c5'],review:['Chờ kiểm tra','#f0a33a'],todo:['Chờ xử lý','#7f9cf5'],idle:['Sẵn sàng','#8ea0b5'],walk:['Đang di chuyển','#8ea0b5']};
const SHARED_COLORS=['#e3c27a','#b9a6e0','#4fd1c5'];
// executive wing behind the 4×3 grid: Phòng Chủ tịch, Phòng họp, Trung tâm điều hành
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
  const pm=new THREE.PMREMGenerator(R);const envTex=pm.fromScene(new RoomEnvironment(),0.04).texture;S.environment=envTex;
  const cam=new THREE.PerspectiveCamera(38,1,0.1,400);
  const ctl=new OrbitControls(cam,cv);ctl.enableDamping=true;ctl.maxPolarAngle=1.32;ctl.minDistance=4;ctl.maxDistance=170;ctl.screenSpacePanning=false;
  // r155+ uses physical light units: demo intensities (legacy units) × π
  const hemi=new THREE.HemisphereLight(0xdfe8ff,0x3a2f25,0.55*Math.PI);S.add(hemi);
  const sun=new THREE.DirectionalLight(0xfff1dd,1.6*Math.PI);sun.position.set(-26,46,22);sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-38,right:38,top:34,bottom:-34,near:5,far:130});sun.shadow.bias=-0.0004;sun.shadow.normalBias=0.03;S.add(sun);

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
  const allPeople=[],hitMeshes=[];
  function tagDraw(P){
    const x=P.tc.getContext('2d'),st=STAT[P.status];x.clearRect(0,0,360,84);
    x.fillStyle='rgba(12,19,29,.9)';rr(x,4,6,352,72,36);x.fill();x.strokeStyle=st[1];x.lineWidth=3;x.stroke();
    x.fillStyle=st[1];x.beginPath();x.arc(40,42,11,0,7);x.fill();
    x.fillStyle='#f2f0ea';x.textBaseline='middle';let fs=30;x.font=`700 ${fs}px ${FONT}`;while(x.measureText(P.name).width>280&&fs>18){fs-=2;x.font=`700 ${fs}px ${FONT}`}x.fillText(P.name,62,32);
    x.fillStyle='#9fb0c4';x.font=`500 20px ${FONT}`;x.fillText(st[0],62,60);P.tt.needsUpdate=true;
  }
  function person(o){
    const P={...o,root:new THREE.Group(),sh:[],el:[],hp:[],kn:[],eyes:[],ph:rnd()*10,blink:2+rnd()*4};
    const skin=M(o.skin,.55),shirt=M(o.shirt,.8),pants=M(o.pants,.85),shoe=M('#141110',.4),hair=M(o.hair,.85),white=M('#f6f4f0',.3),dark=M('#141414',.2),lip=M('#b06a62',.6);
    const jacket=o.jacket?M(o.jacket,.7):shirt;
    const hips=new THREE.Group();hips.position.y=.95;P.root.add(hips);P.hips=hips;
    mesh(cap(.13,.14),pants,0,.02,0,hips).rotation.z=Math.PI/2;
    const chest=new THREE.Group();chest.position.y=.05;hips.add(chest);P.chest=chest;
    const w=o.f?.92:1;
    const tor=mesh(cap(.15,.27),jacket,0,.25,0,chest);tor.scale.set(1.18*w,1,.72);
    if(o.jacket){mesh(box(.12,.3,.02),shirt,0,.3,.105,chest,false);if(o.tie)mesh(box(.035,.24,.012),M('#7d1f2a',.5),0,.28,.118,chest,false)}
    mesh(cyl(.048,.055,.1,12),skin,0,.53,0,chest);
    const head=new THREE.Group();head.position.y=.57;chest.add(head);P.head=head;
    mesh(sph(.105),skin,0,.1,0,head).scale.set(.9,1.1,.97);
    mesh(sph(.08),skin,0,.03,.02,head).scale.set(.85,.7,.95);
    for(const s of[-1,1]){
      mesh(sph(.025),skin,s*.094,.1,0,head).scale.set(.5,1,.8);
      const e=new THREE.Group();e.position.set(s*.036,.115,.088);head.add(e);
      mesh(sph(.017),white,0,0,0,e,false).scale.set(1.15,.85,.6);mesh(sph(.0095),dark,0,0,.008,e,false);P.eyes.push(e);
      mesh(box(.04,.008,.01),hair,s*.037,.143,.093,head,false).rotation.z=-s*.12;
    }
    mesh(sph(.017),skin,0,.085,.1,head,false).scale.set(.8,1.2,1);
    mesh(box(.038,.008,.008),lip,0,.045,.093,head,false);
    const capG=G('hcap',()=>new THREE.SphereGeometry(.113,22,14,0,Math.PI*2,0,Math.PI*.55));
    const hc=mesh(capG,hair,0,.115,-.008,head);hc.scale.set(.94,1.08,1.02);hc.rotation.x=-.18;
    if(o.hairStyle==='long'){mesh(box(.2,.28,.06),hair,0,-.02,-.075,head);mesh(box(.05,.2,.06),hair,-.088,0,-.02,head);mesh(box(.05,.2,.06),hair,.088,0,-.02,head)}
    if(o.hairStyle==='bun')mesh(sph(.05),hair,0,.17,-.1,head);
    if(o.hairStyle==='pony')mesh(cap(.035,.14),hair,0,.02,-.13,head).rotation.x=.35;
    for(const s of[-1,1]){
      const sh=new THREE.Group();sh.position.set(s*.2*w,.45,0);chest.add(sh);
      mesh(sph(.065),jacket,0,0,0,sh);mesh(cap(.052,.2),jacket,0,-.14,0,sh);
      const el=new THREE.Group();el.position.y=-.29;sh.add(el);
      mesh(cap(.046,.19),jacket,0,-.13,0,el);mesh(cyl(.04,.042,.03,10),shirt,0,-.25,0,el,false);
      mesh(sph(.048),skin,0,-.3,.005,el).scale.set(.75,1.15,.55);
      P.sh.push(sh);P.el.push(el);
    }
    for(const s of[-1,1]){
      const hp=new THREE.Group();hp.position.set(s*.085,-.02,0);hips.add(hp);
      mesh(cap(.072,.3),pants,0,-.22,0,hp);
      const kn=new THREE.Group();kn.position.y=-.45;hp.add(kn);
      mesh(cap(.058,.32),pants,0,-.22,0,kn);mesh(box(.095,.065,.25),shoe,0,-.465,.05,kn);
      P.hp.push(hp);P.kn.push(kn);
    }
    P.root.traverse(m=>{if(m.isMesh){m.userData.p=P;hitMeshes.push(m)}});
    P.tc=document.createElement('canvas');P.tc.width=360;P.tc.height=84;P.tt=canvasTex(P.tc);
    P.tag=new THREE.Sprite(new THREE.SpriteMaterial({map:P.tt,depthTest:false,transparent:true}));P.tag.scale.set(1.15,.27,1);P.tag.renderOrder=10;P.tag.position.y=2.05;P.root.add(P.tag);
    tagDraw(P);allPeople.push(P);return P;
  }
  function newPerson(dept,status,extra){
    const f=rnd()<.48;
    return person(Object.assign({f,name:'',dept,status,skin:pick(SKIN),hair:pick(HAIR),shirt:pick(SHIRT),pants:pick(PANTS),
      jacket:rnd()<.45?pick(['#1f2a3d','#2b2b30','#3d3428','#21352f']):null,tie:!f&&rnd()<.5,
      hairStyle:f?pick(['long','bun','pony','long']):'short'},extra));
  }

  /* ---------- layout ---------- */
  const floorM=M('#cfc6b6',.5),woodM=M('#5d3a24',.5),deskM=M('#8a5a36',.42),frameM=M('#1b222d',.4,.6),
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
  DEPTS.forEach((d,i)=>{
    const RW=d.w,g=new THREE.Group();g.position.set(d.x,0,d.z);S.add(g);
    const tint=new THREE.Color(d.col).lerp(new THREE.Color('#1b2433'),.72);
    const carpet=mesh(box(RW-.7,.03,RD-.7),new THREE.MeshStandardMaterial({color:tint,roughness:.95}),0,.03,0,g,false);carpet.userData.room=i;
    mesh(box(RW,2.7,.16),woodM,0,1.35,-RD/2,g);
    for(let k=-Math.floor(RW/2/.95);k<=Math.floor(RW/2/.95);k++)mesh(box(.04,2.6,.02),M('#7a5032',.45),k*.95,1.35,-RD/2+.09,g,false);
    const pl=new THREE.Mesh(new THREE.PlaneGeometry(3,.585),new THREE.MeshBasicMaterial({map:signTex(d),toneMapped:false}));pl.position.set(0,2.1,-RD/2+.1);g.add(pl);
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
    const seat=(par,x,z,ry,mode)=>{chair(par,x,z,ry+Math.PI);const p=newPerson(i,'idle',{mode});p.root.position.set(x+Math.sin(ry)*.14,0,z+Math.cos(ry)*.14);p.root.rotation.y=ry+Math.PI;par.add(p.root);d.people.push(p);return p};
    const station=(dx,dz,withPerson)=>{const w=new THREE.Group();w.position.set(dx,0,dz-.3);w.rotation.y=Math.PI;g.add(w);desk(w,0,0);
      if(withPerson)seat(w,0,.72,0,rnd()<.75?'type':'read');else chair(w,0,.72,Math.PI)};
    if(d.kind==='meeting'){
      mesh(box(6.2,.07,1.7),M('#2b2420',.3,.1),0,.76,-.3,g);for(const dx of[-2.4,0,2.4])mesh(box(.5,.72,.5),metalM,dx,.37,-.3,g);
      for(const dx of[-2.4,-1.2,0,1.2,2.4]){seat(g,dx,-1.45,Math.PI,'read');if(dx!==0)seat(g,dx,.85,0,'read')}
      mesh(box(4.2,1.9,.06),frameM,0,1.75,-RD/2+.12,g);mesh(box(4,1.75,.02),screenM,0,1.75,-RD/2+.16,g,false);
    }else if(d.kind==='ops'){
      for(const dx of[-3.6,0,3.6])station(dx,1.2,true);
      for(const dx of[-3.9,0,3.9]){mesh(box(3.5,1.6,.06),frameM,dx,1.7,-RD/2+.12,g);mesh(box(3.35,1.45,.02),screenM,dx,1.7,-RD/2+.16,g,false)}
    }else if(d.kind==='chairman'){
      const w=new THREE.Group();w.position.set(0,0,-.6);w.rotation.y=Math.PI;g.add(w);mesh(box(3.2,.08,1.3),M('#3a2416',.35),0,.76,0,w);for(const s of[-1,1])mesh(box(.08,.72,1.1),M('#c9a15a',.3,.8),s*1.5,.37,0,w);
      mesh(box(1,.56,.04),frameM,0,1.15,-.4,w);mesh(box(.94,.5,.01),screenM,0,1.15,-.378,w,false);seat(w,0,.85,0,'type');
      for(const s of[-1,1])chair(g,s*.8,1.4,Math.PI);
      mesh(box(3,.4,.8),M('#7a4a2e',.6),RW/2-2,.22,RD/2-1.2,g);
    }else{
      const spots=[[-2.1,-1.5],[2.1,-1.5],[-2.1,1.4],[2.1,1.4]];
      const n=i===0?2:2+(i%3);
      spots.forEach(([dx,dz],k)=>station(dx,dz,k<n));
    }
    plant(g,-RW/2+.6,-RD/2+.6,1.1);plant(g,RW/2-.6,RD/2-.7,.9);
    // pendants hang over the aisle, not over anyone's head
    for(const[lx,lz]of d.kind==='chairman'?[[-2.6,-.6],[2.6,-.6]]:[[0,-1.9],[0,1.1]]){mesh(cyl(.005,.005,.8,4),frameM,lx,3.0,lz,g,false);mesh(cyl(.12,.42,.22,24),M('#c9a15a',.25,.9,{emissive:'#ffcf7a',emissiveIntensity:.35}),lx,2.55,lz,g,false)}
    if(!d.shared&&i%2===0||d.kind==='ops'){const p=newPerson(i,'idle',{mode:'stand'});p.root.position.set(RW/2-1.6,0,-.1);p.root.rotation.y=-Math.PI/2-.4;g.add(p.root);d.people.push(p)}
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
      const names=d.shared?[]:(staff||[]).filter(e=>e.department===d.id&&e.status!=='inactive').map(e=>e.name);
      let a=d.doing,r=d.review,t=d.todo;
      d.people.forEach((p,k)=>{p.name=names[k]||`Agent ${d.role} ${k+1}`;p.status=a-->0?'doing':r-->0?'review':t-->0?'todo':'idle';tagDraw(p)});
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
    const fl=detail?.kind==='building'?detail.selectedFloor:null;
    tools.innerHTML=detail
      ?`<button type="button" data-act="back" class="office-chip back">← Văn phòng</button>${Object.entries(detail.views||ROOM_VIEWS).map(([id,v])=>`<button type="button" data-view="${id}" class="office-chip ${detail.view===id?'on':''}">${v.label}</button>`).join('')}${fl&&fl.space?`<button type="button" data-act="enter-floor" class="office-chip back">Vào ${esc(findSpace(fl.space)?.name||'')}</button>`:''}${zoomBtns}`
      :`<button type="button" data-act="all" class="office-chip">Toàn cảnh</button><button type="button" data-act="building" class="office-chip">Tòa nhà</button>${t('sign','Biển tên phòng',showSign)}${t('name','Tên nhân viên',showName)}${t('night','Ban đêm',night)}${sel!=null?'<button type="button" data-act="luxury" class="office-chip back">Vào phòng sang trọng</button>':''}${zoomBtns}`;
    legend.hidden=roomName.hidden=!!detail;roomName.hidden=!detail;list.hidden=!!detail;
    if(detail?.kind==='building')roomName.innerHTML=fl?`<span>Tòa nhà Phi Long · phân tầng minh họa</span><b>${esc(fl.label)}</b>`:'<span>52 Nguyễn Văn Linh, Đà Nẵng</span><b>Tòa nhà Phi Long</b>';
  }
  tools.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.act==='all')overview();else if(b.dataset.act==='building')openBuilding();else if(b.dataset.act==='enter-floor'){const id=detail?.selectedFloor?.space;if(id)open(id)}else if(b.dataset.act==='back')closeDetail();else if(b.dataset.act==='luxury'&&sel!=null)openDetail(DEPTS[sel].id);
    else if(b.dataset.toggle==='sign'){showSign=!showSign;rooms.forEach(r=>r.lab.visible=showSign)}
    else if(b.dataset.toggle==='name')showName=!showName;else if(b.dataset.toggle==='night')setNight(!night);
    else if(b.dataset.view&&detail)detail.setView(b.dataset.view);else if(b.dataset.zoom)zoomBy(+b.dataset.zoom);
    renderTools()});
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
    detail=createRoomScene(space,i,act,{kind:space.kind||'dept',tasks:tasksForSpace(id,currentTasks),renderer:R});detail.resize(container.clientWidth,container.clientHeight);
    ctl.enabled=false;tip.hidden=true;roomName.innerHTML=`<span>${esc(space.role||'')}</span><b>${esc(space.name)}</b>`;renderTools();onSelect(id)}
  function spaceCounts(){const sum=summarizeDepartments(currentTasks,departments),out={...sum};sharedSpaces.forEach(s=>{out[s.id]=countTasks(tasksForSpace(s.id,currentTasks))});return out}
  function openBuilding(){detail?.dispose();detailId=null;sel=null;detail=createBuildingScene({renderer:R,floors:buildingFloors,counts:spaceCounts()});detail.resize(container.clientWidth,container.clientHeight);ctl.enabled=false;tip.hidden=true;renderList();renderTools()}
  function closeDetail(){detail?.dispose();detail=null;detailId=null;tip.hidden=true;ctl.enabled=true;R.toneMappingExposure=night?.95:1.05;renderTools()}
  function open(id){const i=DEPTS.findIndex(d=>d.id===id);if(i>=0){if(detail)closeDetail();focusRoom(i)}else openDetail(id)}

  /* ---------- picking ---------- */
  const ray=new THREE.Raycaster(),mp=new THREE.Vector2();let hoverP=null,hoverR=null,down=null;
  const pickables=[...hitMeshes,...rooms.map(r=>r.carpet),...rooms.map(r=>r.lab)];
  const ndc=e=>{const b=cv.getBoundingClientRect();mp.set((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1);return b};
  function hit(e){ndc(e);ray.setFromCamera(mp,cam);return ray.intersectObjects(pickables,false).find(h=>h.object.visible&&(!h.object.parent||h.object.parent.visible!==false))}
  cv.addEventListener('pointermove',e=>{
    if(detail){if(down&&e.buttons){detail.orbit(e.clientX-down.x,e.clientY-down.y);down.x=e.clientX;down.y=e.clientY;down.moved=true}
      else if(detail.hover&&e.pointerType==='mouse'){const b=ndc(e),f=detail.hover(mp.x,mp.y);tip.hidden=!f;cv.style.cursor=f?'pointer':'grab';if(f){tip.style.left=e.clientX-b.left+14+'px';tip.style.top=e.clientY-b.top+10+'px';tip.innerHTML=`<b>${esc(f.label)}</b><small>${f.space?esc(findSpace(f.space)?.name||'')+' · bấm để chọn tầng':'Khu tiện ích'}</small>`}}
      return}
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
  cv.addEventListener('dblclick',()=>{if(detail?.kind==='building'){const id=detail.selectedFloor?.space;if(id)open(id)}else if(detail){detail.setView('desk');renderTools()}else if(sel!=null)openDetail(DEPTS[sel].id)});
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
    if(detail){detail.update(t);R.toneMappingExposure=detail.exposure;R.render(detail.scene,detail.camera)}
    else{
      if(fly){fly.k=Math.min(1,(performance.now()-fly.start)/1100);const e=fly.k<.5?2*fly.k*fly.k:1-(-2*fly.k+2)**2/2;cam.position.lerpVectors(fly.p0,fly.p1,e);ctl.target.lerpVectors(fly.t0,fly.t1,e);if(fly.k>=1)fly=null}
      ctl.update();
      for(const P of allPeople){anim(P,t,dt);P.tag.getWorldPosition(tmp);P.tag.visible=showName&&(cam.position.distanceTo(tmp)<22||P===hoverP)}
      rooms.forEach(r=>{r.lab.getWorldPosition(tmp);const dd=cam.position.distanceTo(tmp);r.lab.visible=showSign&&dd>9.5&&!(sel!=null&&dd<(sel===r.d.i?24:19))});
      R.render(S,cam);
    }
    raf=requestAnimationFrame(frame);
  }
  let fitted=false;
  function size(){const w=container.clientWidth,h=container.clientHeight;if(!w||!h)return;R.setSize(w,h,false);cv.style.width=w+'px';cv.style.height=h+'px';cam.aspect=w/h;cam.fov=w/h<1?48:38;cam.updateProjectionMatrix();detail?.resize(w,h);
    if(!fitted){fitted=true;fit=THREE.MathUtils.clamp(2.4/(w/h),1.2,3.6);overview()}}
  const observer=new ResizeObserver(size);observer.observe(container);
  let currentTasks=tasks,currentStaff=employees;
  applyData(tasks,employees);size();document.fonts?.ready.then(()=>{if(!disposed)applyData(currentTasks,currentStaff)});renderList();renderTools();frame();

  const dispose=()=>{disposed=true;cancelAnimationFrame(raf);observer.disconnect();detail?.dispose();ctl.dispose();
    const res=new Set();S.traverse(o=>{if(o.geometry)res.add(o.geometry);for(const m of [].concat(o.material||[])){res.add(m);if(m.map)res.add(m.map)}});res.forEach(r=>r.dispose());envTex.dispose();pm.dispose();R.dispose();container.replaceChildren()};
  dispose.setActivity=(rows,staff)=>{currentTasks=rows||[];if(staff)currentStaff=staff;applyData(currentTasks,currentStaff);if(detail?.kind==='building')detail.setActivity(spaceCounts());else if(detail&&detailId){const act=departments.some(d=>d.id===detailId)?summarizeDepartments(currentTasks,departments)[detailId]:countTasks(tasksForSpace(detailId,currentTasks));detail.setActivity(act,tasksForSpace(detailId,currentTasks))}};
  dispose.open=open;dispose.close=()=>{if(detail)closeDetail();overview()};
  return dispose;
}
