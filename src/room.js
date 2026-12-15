import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createPerson,createWalker} from './people.js';
import {laptop,tower,monitor as pcMonitor,solderStation,magnifier,partsBin,boxShelfRow,printer,SCREEN_COLORS,rackBay,palletStack,palletJack} from './techprops.js';
import {marbleTexture,woodTexture,rugTexture,skyTexture,artTexture,keyboardTexture,cityTexture} from './textures.js';

const STATUS={pending:['Chờ xử lý','#8fb4e0'],active:['Đang làm','#56eee5'],review:['Chờ kiểm tra','#e8b875'],completed:['Hoàn thành','#8fd19e']};
const statusOf=task=>STATUS[task.status]||STATUS.pending;

// Camera presets: target point, distance, yaw (around Y, 0 = looking from +z), pitch (above horizon).
export const ROOM_VIEWS={
  room:{label:'Toàn phòng',target:[0,.9,.4],distance:15.5,yaw:.55,pitch:.52},
  desk:{label:'Cận cảnh bàn làm việc',target:[.25,1.2,-3.5],distance:1.95,yaw:.55,pitch:.22},
  team:{label:'Nhóm làm việc',target:[-4.6,1.1,-3.2],distance:4.2,yaw:-.35,pitch:.33},
  lounge:{label:'Khu tiếp khách',target:[4.4,.8,3.2],distance:6.4,yaw:-2.35,pitch:.4}
};

/**
 * Luxury interior for one department or shared space.
 * kind: 'dept' | 'director' | 'meeting' | 'ops'
 */
export function createRoomScene(space,index,initialActivity={total:0,review:0},{kind='dept',tasks=[],renderer=null,staff=[]}={}){
  // seated people take the gender of the department's employees, in order; extra seats stay random
  const genders=staff.map(e=>e.gender==='female'?true:e.gender==='male'?false:undefined);let gi=0;
  const tech=['d4','d5','d12'].includes(space.id);
  const staffPerson=seed=>createPerson(seed,1,{f:genders[gi++],look:tech?{uniform:'tech'}:undefined});
  const scene=new THREE.Scene();
  const sky=skyTexture();scene.background=sky;
  let pmrem=null,envTexture=null;
  if(renderer){pmrem=new THREE.PMREMGenerator(renderer);envTexture=pmrem.fromScene(new RoomEnvironment(),.04).texture;scene.environment=envTexture;scene.environmentIntensity=.55}
  const camera=new THREE.PerspectiveCamera(42,1,.05,120);

  // ---------- materials ----------
  const accentHex=['#c9a25e','#b98b5a','#c7a46b','#d1b07a'][index%4];
  const marble=marbleTexture(7+index),marbleDark=marbleTexture(19+index,'#2b2a2c','rgba(220,210,190,'),walnutTex=woodTexture(5+index),rugTex=rugTexture(accentHex,['#1d2b3a','#2a2233','#1f2e2a','#2b2620'][index%4]);
  const std=o=>new THREE.MeshStandardMaterial(o),phys=o=>new THREE.MeshPhysicalMaterial(o);
  const M={
    floor:phys({map:marble,roughness:.16,clearcoat:.8,clearcoatRoughness:.12}),
    marbleDark:phys({map:marbleDark,roughness:.2,clearcoat:.7}),
    walnut:std({map:walnutTex,roughness:.45}),
    walnutDark:std({color:'#3a261c',roughness:.5}),
    brass:std({color:accentHex,metalness:1,roughness:.28}),
    chrome:std({color:'#c9d2d8',metalness:1,roughness:.18}),
    leather:std({color:'#6e3f24',roughness:.5}),
    leatherDark:std({color:'#24201f',roughness:.48}),
    fabric:std({color:['#24364a','#3a3046','#2d4438','#463a2c'][index%4],roughness:.92}),
    cream:std({color:'#efe7da',roughness:.7}),
    wall:std({color:'#e9e2d6',roughness:.85}),
    black:std({color:'#121417',roughness:.35,metalness:.3}),
    glass:phys({color:'#cfe6f0',transparent:true,opacity:.14,roughness:.05,depthWrite:false,side:THREE.DoubleSide}),
    rug:std({map:rugTex,roughness:.95}),
    leaf:std({color:'#3e7a52',roughness:.75}),
    leafDark:std({color:'#2c5c3d',roughness:.8}),
    emissive:new THREE.MeshBasicMaterial({color:'#ffe2b0'}),
    cove:new THREE.MeshBasicMaterial({color:'#ffd9a0'}),
    keyboard:std({map:keyboardTexture(),roughness:.6}),
    paper:std({color:'#f7f4ee',roughness:.9}),
    book:['#7a2e2a','#1f3a4d','#2f5d50','#c9a25e','#3b2f2a','#d9cbb3'].map(c=>std({color:c,roughness:.8}))
  };

  // ---------- helpers ----------
  const add=(geo,mat,x,y,z,parent=scene,{cast=true,receive=true}={})=>{const o=new THREE.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=cast;o.receiveShadow=receive;parent.add(o);return o};
  const box=(w,h,d,mat,x,y,z,parent)=>add(new THREE.BoxGeometry(w,h,d),mat,x,y,z,parent);
  // rounded slab: w (x) by d (z), h tall, corner radius r
  const rbox=(w,h,d,r,mat,x,y,z,parent)=>{const s=new THREE.Shape(),hw=w/2-r,hd=d/2-r;s.moveTo(-hw,-d/2);s.lineTo(hw,-d/2);s.quadraticCurveTo(w/2,-d/2,w/2,-hd);s.lineTo(w/2,hd);s.quadraticCurveTo(w/2,d/2,hw,d/2);s.lineTo(-hw,d/2);s.quadraticCurveTo(-w/2,d/2,-w/2,hd);s.lineTo(-w/2,-hd);s.quadraticCurveTo(-w/2,-d/2,-hw,-d/2);const g=new THREE.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:6});g.rotateX(-Math.PI/2);g.translate(0,-h/2,0);return add(g,mat,x,y,z,parent)};
  const cyl=(rt,rb,h,mat,x,y,z,parent,seg=20)=>add(new THREE.CylinderGeometry(rt,rb,h,seg),mat,x,y,z,parent);
  const sph=(r,mat,x,y,z,parent)=>add(new THREE.SphereGeometry(r,16,12),mat,x,y,z,parent);
  const mat2=c=>new THREE.MeshStandardMaterial({color:c,roughness:.6});
  const group=(x=0,y=0,z=0,ry=0,parent=scene)=>{const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;parent.add(g);return g};

  // ---------- live screens (real tasks of this room) ----------
  let activity=initialActivity,roomTasks=tasks,screenTick=-1;
  const screenCanvas=document.createElement('canvas');screenCanvas.width=1024;screenCanvas.height=640;const sc=screenCanvas.getContext('2d');
  const screenTexture=new THREE.CanvasTexture(screenCanvas);screenTexture.colorSpace=THREE.SRGBColorSpace;screenTexture.anisotropy=8;
  const chartCanvas=document.createElement('canvas');chartCanvas.width=1024;chartCanvas.height=576;const cc=chartCanvas.getContext('2d');
  const chartTexture=new THREE.CanvasTexture(chartCanvas);chartTexture.colorSpace=THREE.SRGBColorSpace;
  const screenMat=new THREE.MeshBasicMaterial({map:screenTexture,toneMapped:false}),chartMat=new THREE.MeshBasicMaterial({map:chartTexture,toneMapped:false});
  const drawScreens=t=>{
    let c=sc,w=1024,h=640;
    const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#0b1724');g.addColorStop(1,'#102536');c.fillStyle=g;c.fillRect(0,0,w,h);
    c.fillStyle='#c9a25e';c.font='600 30px system-ui';c.fillText(String(space.name).toUpperCase(),40,58);
    c.fillStyle='#8fb4c8';c.font='24px system-ui';c.fillText(`${activity.total||0} công việc · ${activity.active||0} đang làm · ${activity.review||0} chờ kiểm tra`,40,96);
    c.fillStyle='rgba(201,162,94,.4)';c.fillRect(40,116,w-80,2);
    const list=roomTasks.slice(0,7);
    if(!list.length){c.fillStyle='#6f8796';c.font='italic 28px system-ui';c.fillText('Chưa có công việc được giao cho phòng này.',40,180)}
    list.forEach((task,i)=>{const y=168+i*62;const [label,color]=statusOf(task);c.fillStyle='rgba(255,255,255,.04)';c.fillRect(40,y-38,w-80,54);c.fillStyle=color;c.beginPath();c.arc(66,y-11,9,0,Math.PI*2);c.fill();c.fillStyle='#e8f1f5';c.font='26px system-ui';let title=String(task.title||'');if(c.measureText(title).width>640){while(title&&c.measureText(title+'…').width>640)title=title.slice(0,-1);title+='…'}c.fillText(title,92,y);c.fillStyle=color;c.font='22px system-ui';c.textAlign='right';c.fillText(label,w-56,y);c.textAlign='left'});
    if(Math.floor(t*2)%2){c.fillStyle='#56eee5';c.fillRect(40,h-44,16,4)}
    screenTexture.needsUpdate=true;
    c=cc;w=1024;h=576;c.fillStyle='#0a1520';c.fillRect(0,0,w,h);c.strokeStyle='rgba(143,180,200,.12)';c.lineWidth=1;for(let x=0;x<w;x+=64){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke()}for(let y=0;y<h;y+=64){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}
    c.fillStyle='#c9a25e';c.font='600 34px system-ui';c.fillText(String(space.role||'').toUpperCase()+' · BẢNG ĐIỀU KHIỂN',40,60);
    const total=Math.max(1,activity.total||0),parts=[['Chờ xử lý',activity.pending||0,'#8fb4e0'],['Đang làm',activity.active||0,'#56eee5'],['Chờ kiểm tra',activity.review||0,'#e8b875'],['Hoàn thành',activity.completed||0,'#8fd19e']];
    parts.forEach(([label,value,color],i)=>{const x=60+i*240,bh=Math.round(260*value/total)+6;c.fillStyle=color;c.fillRect(x,470-bh,90,bh);c.fillStyle='#e8f1f5';c.font='600 40px system-ui';c.fillText(String(value),x,450-bh);c.fillStyle='#8fb4c8';c.font='22px system-ui';c.fillText(label,x,510)});
    c.strokeStyle='#56eee5';c.lineWidth=4;c.beginPath();for(let x=40;x<w-40;x+=10){const y=150+Math.sin(x*.02+t*.8+index)*22;x===40?c.moveTo(x,y):c.lineTo(x,y)}c.stroke();
    chartTexture.needsUpdate=true;
  };
  drawScreens(0);

  // ---------- shell: floor, walls, window ----------
  const W=16,D=12;
  box(W,.3,D,M.floor,0,-.15,0);
  const walls=[];
  const wallX=(x,sign)=>{const g=group(x,0,0);box(.25,4.4,D,M.wall,0,2.2,0,g);for(let z=-D/2+.6;z<D/2;z+=1.2)box(.06,3.4,1.1,M.walnut,-sign*.15,2.1,z,g);box(.05,.05,D,M.brass,-sign*.18,3.85,0,g);box(.06,.18,D,M.walnutDark,-sign*.16,.09,0,g);box(.04,.04,D-.4,M.cove,-sign*.2,4.3,0,g);walls.push({g,axis:'x',edge:x,sign});return g};
  wallX(-W/2,-1);wallX(W/2,1);
  const front=group(0,0,D/2);box(W,1,.22,M.walnut,0,.5,0,front);box(W,.05,.26,M.brass,0,1.02,0,front);walls.push({g:front,axis:'z',edge:D/2,sign:1});
  const back=group(0,0,-D/2);for(let x=-W/2;x<=W/2+.01;x+=W/6)box(.08,4.4,.12,M.black,x,2.2,0,back);box(W,.12,.14,M.black,0,4.4,0,back);box(W,.12,.14,M.black,0,.06,0,back);box(W,4.3,.03,M.glass,0,2.2,0,back);
  const city=new THREE.Mesh(new THREE.PlaneGeometry(60,15),new THREE.MeshBasicMaterial({map:cityTexture(index+3),transparent:true,toneMapped:false}));city.position.set(0,1.5,-26);scene.add(city);

  // ---------- lighting ----------
  scene.add(new THREE.HemisphereLight('#fff3e0','#3a2c22',.9));
  const sun=new THREE.DirectionalLight('#ffc993',2.4);sun.position.set(-6,9,-14);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:1,far:40});sun.shadow.normalBias=.03;scene.add(sun);
  const fill=new THREE.DirectionalLight('#dbe8ff',.7);fill.position.set(8,10,10);scene.add(fill);
  let pointLights=0;
  const pendant=(x,z,y=3.1,light=true)=>{cyl(.008,.008,4.45-y,M.brass,x,(4.45+y)/2,z,scene,6);cyl(.34,.42,.28,M.brass,x,y,z).castShadow=false;cyl(.3,.3,.02,M.emissive,x,y-.14,z,scene,24);if(light&&pointLights<3){pointLights++;const l=new THREE.PointLight('#ffd8a8',9,7,1.6);l.position.set(x,y-.35,z);scene.add(l)}};

  // ---------- furniture ----------
  const plant=(x,z,s=1)=>{cyl(.28*s,.22*s,.6*s,M.brass,x,.3*s,z);for(let k=0;k<9;k++){const a=k*2.4,r=.18*s+(k%3)*.06*s;sph(.22*s,k%2?M.leaf:M.leafDark,x+Math.cos(a)*r,(.85+(k%4)*.22)*s,z+Math.sin(a)*r).scale.set(1,1.4,.7)}};
  // a chair with rotation ry faces the same way as a person with rotation ry (backrest behind the sitter)
  const chair=(x,z,ry,mat=M.leatherDark,parent=scene)=>{const g=group(x,0,z,ry,parent);rbox(.62,.12,.6,.08,mat,0,.5,0,g);rbox(.6,.7,.1,.05,mat,0,.92,-.27,g);cyl(.04,.04,.42,M.chrome,0,.24,0,g,8);for(let k=0;k<5;k++){const a=k*Math.PI*2/5;box(.34,.03,.05,M.chrome,Math.cos(a)*.17,.04,Math.sin(a)*.17,g).rotation.y=-a}return g};
  const monitor=(x,y,z,ry,w=.95,h=.56,parent=scene,mat=screenMat)=>{const g=group(x,y,z,ry,parent);box(w+.04,h+.04,.035,M.black,0,h/2+.16,0,g);add(new THREE.PlaneGeometry(w,h),mat,0,h/2+.16,.02,g,{cast:false});box(.05,.17,.05,M.chrome,0,.08,-.03,g);box(.28,.015,.18,M.chrome,0,0,-.02,g);return g};
  const workstation=(x,z,ry=0,{dual=true,seated=true}={})=>{
    const g=group(x,0,z,ry);
    rbox(2.3,.06,1.05,.04,M.walnut,0,.76,0,g);box(1.1,.005,.5,M.leatherDark,0,.795,.15,g);
    for(const dx of [-1.02,1.02])box(.05,.74,.9,M.brass,dx,.37,0,g);
    box(1.98,.42,.04,M.walnutDark,0,.52,-.45,g);
    if(dual){monitor(-.5,.79,-.28,.18,.95,.56,g);monitor(.5,.79,-.28,-.18,.95,.56,g)}else monitor(0,.79,-.3,0,1.2,.66,g);
    box(.46,.02,.15,M.keyboard,0,.8,.16,g);box(.07,.025,.11,M.black,.38,.8,.18,g);
    const lamp=group(-.95,.79,-.25,0,g);cyl(.08,.1,.03,M.brass,0,.015,0,lamp,16);cyl(.012,.012,.42,M.brass,0,.22,0,lamp,6);cyl(.07,.12,.12,M.brass,0,.44,0,lamp,16);cyl(.1,.1,.01,M.emissive,0,.38,0,lamp,16);
    cyl(.04,.035,.09,M.cream,.82,.84,.2,g,12);box(.3,.02,.22,M.paper,-.62,.8,.18,g).rotation.y=.2;
    chair(0,.62,Math.PI,M.leatherDark,g);
    let person=null;if(seated){person=staffPerson(index*5+Math.round(x*3+z+9));person.sit();person.root.position.set(0,.06,.64);person.root.rotation.y=Math.PI;g.add(person.root)}
    return {g,person};
  };
  const sofa=(x,z,ry,len=2.2)=>{const g=group(x,0,z,ry),n=Math.max(1,Math.round(len/.75));rbox(len,.4,.9,.12,M.leather,0,.32,0,g);rbox(len,.55,.22,.1,M.leather,0,.7,-.36,g);for(const s of [-1,1])rbox(.22,.55,.9,.08,M.leather,s*(len/2-.11),.5,0,g);for(let k=0;k<n;k++)rbox(len/n-.06,.12,.66,.1,M.leather,-len/2+(k+.5)*len/n,.58,.07,g);for(const s of [-1,1])for(const t of [-1,1])cyl(.03,.02,.12,M.brass,s*(len/2-.15),.06,t*.35,g,8);return g};
  const coffeeTable=(x,z,r=.6)=>{cyl(r,r,.05,M.marbleDark,x,.42,z,scene,40);cyl(.06,.06,.38,M.brass,x,.2,z,scene,12);cyl(r*.6,r*.6,.03,M.brass,x,.02,z,scene,30);box(.22,.04,.16,M.book[1],x-.15,.46,z+.05);cyl(.05,.04,.1,M.cream,x+.2,.49,z-.1,scene,12)};
  const floorLamp=(x,z)=>{cyl(.16,.18,.03,M.brass,x,.015,z);cyl(.015,.015,1.6,M.brass,x,.8,z,scene,6);cyl(.16,.24,.3,M.cream,x,1.65,z);sph(.07,M.emissive,x,1.55,z).castShadow=false};
  const bookshelf=(x,z,ry)=>{const g=group(x,0,z,ry);box(2.2,2.6,.42,M.walnutDark,0,1.3,0,g);for(let s=0;s<5;s++){box(2.1,.03,.38,M.brass,0,.18+s*.55,.02,g);let bx=-.95,k=0;while(bx<.88){const bw=.05+((s*13+k*7)%5)*.015,bh=.3+((s*7+k*3)%4)*.05;box(bw,bh,.26,M.book[(s+k)%M.book.length],bx+bw/2,.2+s*.55+bh/2,.03,g);bx+=bw+.012;k++;if((s+k)%9===0)bx+=.18}}return g};
  const art=(x,y,z,ry,seed,w=1.6,h=1.1)=>{const g=group(x,y,z,ry);box(w+.12,h+.12,.05,M.brass,0,0,0,g);add(new THREE.PlaneGeometry(w,h),std({map:artTexture(seed),roughness:.8}),0,0,.03,g,{cast:false})};
  const display=(x,y,z,ry,w=2.6,h=1.46)=>{const g=group(x,y,z,ry);box(w+.08,h+.08,.06,M.black,0,0,0,g);add(new THREE.PlaneGeometry(w,h),chartMat,0,0,.035,g,{cast:false});box(w+.2,.03,.08,M.brass,0,-h/2-.08,.02,g);return g};

  // ---------- layouts ----------
  let focusPerson=null;const seated=[],walkers=[],standers=[];
  box(10,.01,6,M.rug,0,.005,1.6);
  plant(-7.2,-5.2,1.15);plant(7.2,-5.2,1.05);plant(7.2,5.2,.85);
  art(-7.78,2.3,2.4,Math.PI/2,index+1);
  // computer showroom and repair workshop: product / parts shelving instead of books, plus a centre island
  const shop=space.id==='d2'||space.id==='d8',repair=space.id==='d5',ware=space.id==='d8';
  const putT=(o,x,y,z,ry=0,parent=scene)=>{o.position.set(x,y,z);o.rotation.y=ry;o.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true}});parent.add(o);return o};
  if(shop||repair){const g=group(7.62,0,0,-Math.PI/2);box(3.2,2.6,.42,M.walnutDark,0,1.3,0,g);
    for(let k=0;k<5;k++){const y=.18+k*.52;box(3.1,.03,.38,M.brass,0,y,.02,g);
      if(shop)putT(boxShelfRow(3,k+3),-1.5,y+.015,.06,0,g);else for(let b=0;b<9;b++)putT(partsBin(['#e88a5a','#f2c14e','#6fa8dc','#7cc47f'][(b+k)%4]),-1.35+b*.34,y+.015,.04,0,g)}
    if(ware){putT(palletStack({cols:3,rows:2,levels:3,w:.38,h:.28,d:.36}),-.8,0,0);putT(palletStack({cols:2,rows:2,levels:2,w:.55,h:.42,d:.36,color:'#f2f0ea',stripe:'#7f9cf5'}),.8,0,0);putT(palletJack(),-2.15,0,0,-Math.PI/2)}
    else{const c=group(0,0,0);rbox(2.4,.9,1,.06,M.marbleDark,0,.45,0,c);box(2.5,.04,1.1,shop?M.glass:mat2('#3b6e58'),0,.92,0,c);
    if(shop){for(let k=0;k<3;k++)putT(laptop({screen:SCREEN_COLORS[k]}),-.75+k*.75,.94,.12,0,c);putT(pcMonitor({screen:'#7f9cf5'}),-.4,.94,-.3,0,c);putT(printer(),.6,.94,-.28,0,c)}
    else{putT(tower({open:true,rgb:'#4fd1c5'}),-.6,.94,0,-Math.PI/2,c);putT(tower({open:true,rgb:'#c98bd6'}),.1,.94,0,-Math.PI/2,c);putT(laptop({back:true,open:false}),.75,.94,.15,0,c);putT(magnifier(),.75,.94,-.3,0,c)}}
  }else bookshelf(7.62,0,-Math.PI/2);
  let loop=[[-2.4,-1.2],[2.4,-1.2],[2.4,1.1],[-2.4,1.1]];
  if(kind==='meeting'){
    rbox(7,.08,2.2,.9,M.marbleDark,0,.78,-.2);for(const dx of [-2.4,0,2.4])box(.5,.74,.5,M.brass,dx,.37,-.2);
    const spots=[];for(const dx of [-2.7,-1.35,0,1.35,2.7])spots.push([dx,-1.75,0],[dx,1.35,Math.PI]);
    spots.forEach(([dx,dz,ry],i)=>{chair(dx,dz,ry,M.leather);if(i%3!==2){const p=staffPerson(i+index);p.sit();p.root.position.set(dx,.06,dz);p.root.rotation.y=ry;scene.add(p.root);seated.push(p)}});
    display(-3.2,2.3,-5.85,0,4.2,2.36);pendant(-2,-.2);pendant(2,-.2);
    sofa(5.2,3.9,-Math.PI/2);coffeeTable(3.9,3.9,.45);
    loop=[[-4.2,-2.7],[3.6,-2.7],[3.6,2.4],[-4.2,2.4]];
  }else{
    // dept, director and ops share the "focus desk" at (0,-3.3) used by the close-up preset
    const main=workstation(0,-3.3,0,{dual:kind!=='director'});if(main.person){seated.push(main.person);focusPerson=main.person}
    if(kind==='director')display(-3.6,2.2,-5.85,0,3,1.68);
    else for(const dx of [-4.6,4.6]){const ws=workstation(dx,-3.2,0);if(ws.person)seated.push(ws.person)}
    if(kind==='ops'){for(let r=0;r<2;r++)for(let c=0;c<3;c++)display(-7.7,1.5+r*1.5,-3.4+c*2.75,Math.PI/2,2.6,1.4)}
    else if(kind!=='director')display(-7.7,2.2,-1.4,Math.PI/2,3,1.68);
    pendant(0,-3.1);pendant(-4.6,-3);pendant(4.6,-3);
    sofa(4.4,4.4,Math.PI);sofa(2.6,2.9,Math.PI/2,1.05);sofa(6.2,2.9,-Math.PI/2,1.05);coffeeTable(4.4,2.9);floorLamp(6.9,4.8);
    if(kind!=='dept'||!signature(space.id)){
      cyl(.75,.75,.05,M.marbleDark,-4.4,.76,2.9,scene,40);cyl(.08,.1,.74,M.brass,-4.4,.37,2.9,scene,12);cyl(.4,.4,.03,M.brass,-4.4,.02,2.9,scene,24);
      for(let k=0;k<4;k++){const a=k*Math.PI/2;chair(-4.4+Math.sin(a)*1.15,2.9+Math.cos(a)*1.15,a+Math.PI,M.fabric)}
    }
    pendant(-4.4,2.9,2.9,false);
  }
  // Each department's signature zone (left-front corner, around x=-4.4,z=2.9) so rooms read differently.
  function signature(id){
    const mat=(c,r=.5,m=0,e)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,...(e?{emissive:e,emissiveIntensity:1}:{})});
    const X=-4.4,Z=2.9;
    const place=(o,x,y,z,ry=0)=>{o.position.set(x,y,z);o.rotation.y=ry;o.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true}});scene.add(o);return o};
    const crates=(x,y,z,n,cols)=>{for(let k=0;k<n;k++)box(.42,.32,.38,mat(cols[k%cols.length],.8),x+k*.46,y+.16,z)};
    switch(id){
    case 'd1':box(2.6,.06,1.1,M.walnutDark,X,.75,Z);for(const s of[-1,1])box(.08,.72,.9,M.brass,X+s*1.2,.36,Z);for(const s of[-1,1])chair(X+s*.7,Z+1,Math.PI,M.leather);return true;
    case 'd2':{ // laptop display table with PC towers at each end
      box(2.6,.95,.9,M.cream,X,.47,Z);box(2.6,.05,.9,M.glass,X,.97,Z);
      for(let k=0;k<3;k++)place(laptop({screen:SCREEN_COLORS[k+1]}),X-.6+k*.6,.995,Z-.05);
      place(tower({rgb:'#4fd1c5'}),X-1.55,0,Z);place(tower({rgb:'#c98bd6',open:true}),X+1.55,0,Z,-Math.PI/2);return true}
    case 'd3':for(const s of[-1,1])sofa(X+s*1.1,Z,s<0?Math.PI/2:-Math.PI/2,.9);coffeeTable(X,Z,.5);return true;
    case 'd4':for(const dx of[-.9,0,.9]){box(.75,2.1,.85,mat('#15191f',.4,.5),X+dx,1.05,Z);for(let k=0;k<10;k++)box(.5,.02,.01,mat('#4fd1c5',.3,0,k%3?'#4fd1c5':'#7cc47f'),X+dx,.25+k*.18,Z+.43)}return true;
    case 'd5':{ // repair bench: opened laptop and PC, soldering station, magnifier, parts bins below
      box(2.6,.06,.9,mat('#3b6e58',.6),X,.88,Z);for(const s of[-1,1])box(.06,.85,.8,M.chrome,X+s*1.2,.43,Z);
      place(laptop({back:true,open:false}),X-.9,.91,Z);place(laptop({screen:'#e8a04f'}),X-.3,.91,Z-.05);place(tower({open:true,rgb:'#7cc47f'}),X+.4,.91,Z-.1,-Math.PI/2);
      place(solderStation(),X+.95,.91,Z+.1);place(magnifier(),X+.95,.91,Z-.25);place(pcMonitor({w:.45,h:.27,screen:'#4fd1c5'}),X-.3,.91,Z-.35);
      box(2.4,.03,.7,M.chrome,X,.3,Z);for(let k=0;k<7;k++)place(partsBin(['#e88a5a','#f2c14e','#6fa8dc','#7cc47f'][k%4]),X-1+k*.33,.315,Z);return true}
    case 'd6':{const ring=new THREE.Mesh(new THREE.TorusGeometry(.4,.035,10,40),mat('#ffffff',.2,0,'#fff6e0'));ring.position.set(X,1.55,Z);scene.add(ring);cyl(.02,.02,1.5,M.black,X,.75,Z);
      for(const[dx,c]of[[-1.2,'#e07a9a'],[1.1,'#f2c14e']]){const b=sph(.45,mat(c,.9),X+dx,.32,Z+.4);b.scale.set(1.1,.7,1.1)}return true}
    case 'd7':for(const dx of[-.9,.9]){box(1.2,.05,.6,M.cream,X+dx,.74,Z);box(.05,.55,.6,mat('#7a8796',.8),X+dx+.6,1.0,Z);chair(X+dx,Z+.7,Math.PI,M.fabric)}return true;
    case 'd8':place(rackBay({width:2.6,seed:4,label:'KHO MÁY TÍNH · THIẾT BỊ TIN HỌC',labelColor:'#2b5fa8'}),X,0,Z);place(palletStack({cols:2,rows:2,levels:2,w:.5,h:.4,d:.36,color:'#f2f0ea',stripe:'#7f9cf5'}),X-2.1,0,Z,Math.PI/2);return true;
    case 'd9':for(const dx of[-.7,0,.7])for(let y=0;y<4;y++)box(.6,.34,.6,mat('#8b929c',.35,.6),X+dx,.18+y*.36,Z);return true;
    case 'd10':display(X-.2,1.6,Z+1.1,Math.PI,2.4,1.3);for(const dx of[-.8,.8])chair(X+dx,Z-.4,0,M.fabric);return true;
    case 'd11':for(const[dx,c]of[[-.9,'#c0392b'],[0,'#f2c14e'],[.9,'#c0392b']]){cyl(.005,.005,.8,M.black,X+dx,2.6,Z);const l=sph(.24,mat(c,.6,0,c),X+dx,2.05,Z);l.scale.set(1,1.3,1)}
      box(1.2,.06,.8,M.walnut,X,.45,Z);for(const s of[-1,1])chair(X+s*.9,Z,s<0?Math.PI/2:-Math.PI/2,mat('#6a3d76',.8));return true;
    case 'd12':for(let r=0;r<2;r++)for(let c=0;c<3;c++)display(X-1+c*1,1.4+r*.62,Z+1.2,Math.PI,.95,.55);box(2.8,.08,.8,M.black,X,.78,Z);return true;
    }
    return false;
  }
  // people walking: one around the centre aisle, one along the window
  [loop,[[-6.2,-5.1],[6.2,-5.1],[6.2,-4.6],[-6.2,-4.6]]].forEach((points,k)=>{const p=createPerson(index*3+k+11,1);scene.add(p.root);walkers.push(createWalker(p,points,{speed:.55+k*.1,offset:k*.37}))});
  const presenter=createPerson(index+23,1,{look:tech?{uniform:'tech',tablet:true,toolbox:true}:undefined});presenter.root.position.set(-6.5,0,kind==='meeting'?-4.2:-1.4);presenter.root.rotation.y=kind==='meeting'?-.3:-Math.PI/2+.5;scene.add(presenter.root);standers.push(presenter);

  // ---------- camera ----------
  const view={target:new THREE.Vector3(),distance:15,yaw:.5,pitch:.5},goal={target:new THREE.Vector3(),distance:15,yaw:.5,pitch:.5};
  let current='room';
  const setView=name=>{const v=ROOM_VIEWS[name]||ROOM_VIEWS.room;goal.target.set(...v.target);goal.distance=v.distance;goal.yaw=v.yaw;goal.pitch=v.pitch;current=name};
  setView('room');view.target.copy(goal.target);Object.assign(view,{distance:goal.distance,yaw:goal.yaw,pitch:goal.pitch});
  const place=()=>{const cp=Math.cos(view.pitch);camera.position.set(view.target.x+Math.sin(view.yaw)*cp*view.distance,view.target.y+Math.sin(view.pitch)*view.distance,view.target.z+Math.cos(view.yaw)*cp*view.distance);camera.lookAt(view.target)};place();
  const ray=new THREE.Raycaster(),headPos=new THREE.Vector3();
  if(focusPerson)focusPerson.hideInDesk=true;
  let lastT=0;
  const update=t=>{
    const dt=Math.min(.25,Math.max(0,t-lastT));lastT=t;const k=1-Math.exp(-dt*4.5);view.target.lerp(goal.target,k);view.distance+=(goal.distance-view.distance)*k;view.pitch+=(goal.pitch-view.pitch)*k;view.yaw+=(goal.yaw-view.yaw)*k;place();
    for(const w of walls){const c=w.axis==='x'?camera.position.x:camera.position.z;w.g.visible=w.sign>0?c<w.edge-.15:c>w.edge+.15}
    seated.forEach((p,i)=>{p.type(t+i*.7,(activity.active||activity.total)?1:.35);
      // hide a figure the close-up camera would pass through (over-the-shoulder desk view)
      p.root.getWorldPosition(headPos);headPos.y+=1.15;p.root.visible=!(p.hideInDesk&&current==='desk')&&camera.position.distanceTo(headPos)>1.3});
    walkers.forEach(w=>w.update(t));
    standers.forEach(p=>(activity.review?p.gesture(t):p.idle(t)));
    const tick=Math.floor(t*2);if(tick!==screenTick){screenTick=tick;drawScreens(t)}
  };
  return {
    scene,camera,exposure:1.05,views:ROOM_VIEWS,
    get view(){return current},
    setView,update,
    resize:(w,h)=>{camera.aspect=w/h;camera.fov=w<600?55:42;camera.updateProjectionMatrix()},
    setActivity:(next,nextTasks)=>{activity=next||{total:0,review:0};if(nextTasks)roomTasks=nextTasks;drawScreens(0)},
    orbit:(dx,dy)=>{goal.yaw-=dx*.006;goal.pitch=Math.max(.05,Math.min(1.25,goal.pitch+dy*.004));current='custom'},
    zoom:delta=>{goal.distance=Math.max(1.4,Math.min(22,goal.distance*(1+delta*.12)));current='custom'},
    // tap inside the room: glide the camera close to what was hit
    focusAt:(nx,ny)=>{ray.setFromCamera(new THREE.Vector2(nx,ny),camera);const hit=ray.intersectObjects(scene.children,true).find(h=>h.object!==city&&visibleChain(h.object));if(!hit)return false;goal.target.copy(hit.point);goal.target.y=Math.max(.6,Math.min(2.2,goal.target.y));goal.distance=Math.min(goal.distance,3.2);current='custom';return true},
    dispose:()=>{const resources=new Set([screenTexture,chartTexture,sky,envTexture].filter(Boolean));scene.traverse(o=>{if(!o.isMesh)return;resources.add(o.geometry);for(const m of [].concat(o.material)){resources.add(m);if(m.map)resources.add(m.map)}});resources.forEach(r=>r.dispose?.());pmrem?.dispose()}
  };
}
function visibleChain(o){for(let n=o;n;n=n.parent)if(!n.visible)return false;return true}
