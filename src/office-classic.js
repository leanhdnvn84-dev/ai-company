import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {departments,sharedSpaces,findSpace,tasksForSpace} from './model.js';
import {summarizeDepartments,countTasks,corridorGraph,nextNode} from './office-state.js';
import {createRoomScene,ROOM_VIEWS} from './room.js';
import {createPerson} from './people.js';
import {marbleTexture,woodTexture} from './textures.js';

const COLS=[-9.6,-3.2,3.2,9.6],ROWS=[-5.4,.6,6.6],ANNEX_Z=-11.6;
const ROOM_COLORS=['#d4a853','#6fa8dc','#4fc3c8','#c98bd6','#e88a5a','#7cc47f','#f2c14e','#e07a9a','#5fb39a','#9aa3b5','#7f9cf5','#e56b6b'],SPACE_COLORS=['#d4a853','#b9c3d1','#4fd1c5'];
const STATUS_COLORS={active:'#4fd1c5',review:'#f0a33a',pending:'#7f9cf5'};
const rr=(x,a,b,w,h,r)=>{x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()};
// Floating sign above a room: name, role and live task counts. Redrawn when tasks change.
function createRoomSign(space,color){
  const c=document.createElement('canvas');c.width=768;c.height=230;const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthTest:false,transparent:true,fog:false}));sprite.renderOrder=20;sprite.scale.set(5.6,1.68,1);
  const font=(w,px)=>`${w} ${px}px Inter,system-ui,sans-serif`;
  const draw=(n={active:0,review:0,pending:0})=>{const x=c.getContext('2d');x.clearRect(0,0,768,230);x.fillStyle='rgba(9,18,28,.93)';rr(x,6,6,756,190,28);x.fill();x.lineWidth=5;x.strokeStyle=color;x.stroke();
    x.beginPath();x.moveTo(364,196);x.lineTo(384,226);x.lineTo(404,196);x.closePath();x.fill();x.fillStyle=color;x.fillRect(30,30,12,74);x.textBaseline='middle';
    let fs=68;x.font=font(800,fs);while(x.measureText(space.name).width>690&&fs>36){fs-=3;x.font=font(800,fs)}x.fillStyle='#f6f2ea';x.fillText(space.name,60,68);
    let X=60;for(const k of ['active','review','pending']){x.fillStyle=STATUS_COLORS[k];x.beginPath();x.arc(X+16,148,16,0,7);x.fill();x.fillStyle='#fff';x.font=font(800,54);const v=String(n[k]||0);x.fillText(v,X+42,150);X+=42+x.measureText(v).width+48}
    tex.needsUpdate=true};
  draw();return {sprite,draw};
}
const CORRIDOR_X=[-12.85,-6.4,0,6.4,12.85],CORRIDOR_Z=[-8.75,-2.4,3.6,9.95];

export function mountOffice(container,onSelect,tasks=[]){
  const scene=new THREE.Scene();scene.background=new THREE.Color('#07131d');scene.fog=new THREE.Fog('#07131d',40,90);
  const camera=new THREE.PerspectiveCamera(38,1,.1,140);
  const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;container.append(renderer.domElement);
  let composer=null,renderPass=null;const canBloom=matchMedia('(min-width: 900px) and (prefers-reduced-motion: no-preference)').matches;
  if(canBloom){composer=new EffectComposer(renderer);renderPass=new RenderPass(scene,camera);composer.addPass(renderPass);composer.addPass(new UnrealBloomPass(new THREE.Vector2(1,1),.25,.5,1.9));composer.addPass(new OutputPass())}
  scene.add(new THREE.HemisphereLight(0xfff1df,0x1e3343,2.1));const sun=new THREE.DirectionalLight(0xffe7cc,3);sun.position.set(-10,24,14);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-26,right:26,top:24,bottom:-24});sun.shadow.normalBias=.02;scene.add(sun);const glow=new THREE.PointLight(0xffc98a,40,40);glow.position.set(0,9,-2);scene.add(glow);

  const std=o=>new THREE.MeshStandardMaterial(o);
  const M={floor:new THREE.MeshPhysicalMaterial({map:marbleTexture(4),roughness:.2,clearcoat:.6}),base:std({color:'#0d1b27',roughness:.6}),walnut:std({map:woodTexture(8),roughness:.5}),walnutDark:std({color:'#3a261c',roughness:.55}),brass:std({color:'#c9a25e',metalness:1,roughness:.3}),glass:new THREE.MeshPhysicalMaterial({color:'#bfe6ee',transparent:true,opacity:.22,roughness:.08,side:THREE.DoubleSide,depthWrite:false}),leather:std({color:'#2a2421',roughness:.5}),cream:std({color:'#efe7da',roughness:.7}),screen:new THREE.MeshBasicMaterial({color:'#7fe3e6'}),leaf:std({color:'#3e7a52',roughness:.8}),rug:std({color:'#24364a',roughness:.95}),corridor:std({color:'#cfc6b8',roughness:.4}),lamp:new THREE.MeshBasicMaterial({color:'#ffe2b0'}),neon:new THREE.MeshBasicMaterial({color:'#e2c18a'})};
  const box=(w,h,d,m,x,y,z,parent=scene)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o};
  const cyl=(rt,rb,h,m,x,y,z,parent=scene,seg=14)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg),m);o.position.set(x,y,z);o.castShadow=true;parent.add(o);return o};
  const plant=(parent,x,z,s=1)=>{cyl(.2*s,.16*s,.4*s,M.brass,x,.2*s,z,parent,10);for(let j=0;j<6;j++){const a=j*1.05,o=new THREE.Mesh(new THREE.SphereGeometry(.2*s,10,8),M.leaf);o.position.set(x+Math.cos(a)*.15*s,.6*s+(j%3)*.13*s,z+Math.sin(a)*.15*s);o.scale.y=1.4;parent.add(o)}};
  const label=(text,w,h,x,y,z,parent=scene)=>{const c=document.createElement('canvas');c.width=512;c.height=96;const t=c.getContext('2d');t.fillStyle='#14212c';t.fillRect(0,0,512,96);t.fillStyle='#c9a25e';t.fillRect(0,88,512,8);t.fillStyle='#f3ead9';t.font='600 34px system-ui';t.textAlign='center';t.fillText(text.toUpperCase(),256,58,480);const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex}));m.position.set(x,y,z);parent.add(m);return m};

  // ---------- building ----------
  const PZ=-1.7,PD=25.2,PW=27;
  box(PW+.6,.6,PD+.6,M.base,0,-.45,PZ);box(PW,.08,PD,M.corridor,0,-.1,PZ);
  for(const z of [PZ-PD/2-.3,PZ+PD/2+.3])box(PW+.6,.04,.04,M.neon,0,-.13,z);for(const x of [-PW/2-.3,PW/2+.3])box(.04,.04,PD+.6,M.neon,x,-.13,PZ);
  const clickable=[],seated=[],beacons=[],signs=[],floors=new Map();
  const room=(space,x,z,w,d,i,parent=scene)=>{
    const g=new THREE.Group();g.position.set(x,0,z);parent.add(g);
    const fl=box(w,.06,d,M.floor.clone(),0,.0,0,g);floors.set(space.id,fl);box(w*.62,.01,d*.42,M.rug,0,.04,.35,g);
    box(w,1.5,.12,M.walnut,0,.75,-d/2+.06,g);box(w,.05,.14,M.brass,0,1.52,-d/2+.06,g);
    for(const s of [-1,1]){box(.06,1.85,d-.2,M.glass,s*(w/2-.03),.95,0,g);box(.08,.05,d,M.brass,s*(w/2-.03),1.9,0,g);box(.08,1.9,.08,M.brass,s*(w/2-.03),.95,d/2-.04,g)}
    return g;
  };
  const desk=(g,x,z,person,seed)=>{box(2,.07,.9,M.walnut,x,.74,z,g);for(const dx of [-.92,.92])box(.05,.72,.8,M.brass,x+dx,.36,z,g);for(const dx of [-.42,.42]){box(.74,.44,.04,M.leather,x+dx,1.06,z-.3,g);box(.68,.38,.02,M.screen,x+dx,1.06,z-.275,g)}box(.55,.12,.55,M.leather,x,.46,z+.62,g);box(.55,.5,.08,M.leather,x,.75,z+.9,g);if(person){const p=createPerson(seed,.95);p.sit();p.root.position.set(x,.06,z+.62);p.root.rotation.y=Math.PI;g.add(p.root);seated.push({p,seed})}};
  departments.forEach((dep,i)=>{
    const x=COLS[i%4],z=ROWS[Math.floor(i/4)],g=room(dep,x,z,5.3,4.8,i);g.userData.space=dep.id;
    const sign=createRoomSign(dep,ROOM_COLORS[i%ROOM_COLORS.length]);sign.sprite.position.set(0,3.1,0);sign.sprite.userData.space=dep.id;g.add(sign.sprite);signs.push({id:dep.id,...sign});clickable.push(sign.sprite);
    desk(g,-1.15,-1,true,i*3+1);desk(g,1.15,-1,i%2===0,i*3+2);
    box(1.6,.5,.6,M.cream,1.3,.25,1.6,g);box(1.6,.2,.15,M.cream,1.3,.6,1.85,g);box(.7,.3,.7,M.walnutDark,-.2,.18,1.5,g);plant(g,-2.1,1.85,.75);
    label(dep.name,3.2,.56,0,1.05,-2.32,g);
    const bm=new THREE.MeshBasicMaterial({color:'#607788'}),b=new THREE.Mesh(new THREE.SphereGeometry(.12,14,10),bm);b.position.set(2.3,2.15,-2.25);g.add(b);beacons.push({id:dep.id,material:bm,mesh:b});
    g.traverse(o=>{if(o.isMesh){o.userData.space=dep.id;clickable.push(o)}});
  });
  sharedSpaces.forEach((space,i)=>{
    const x=[-8.6,0,8.6][i],g=room(space,x,ANNEX_Z,7.6,3.8,i);
    const sign=createRoomSign(space,SPACE_COLORS[i]);sign.sprite.position.set(0,3.2,0);sign.sprite.userData.space=space.id;g.add(sign.sprite);signs.push({id:space.id,...sign});clickable.push(sign.sprite);
    if(space.kind==='meeting'){box(5,.08,1.5,M.walnutDark,0,.74,0,g);for(const dx of [-1.9,-.95,0,.95,1.9])for(const dz of [-1.05,1.05]){box(.45,.1,.45,M.leather,dx,.46,dz,g);box(.45,.45,.07,M.leather,dx,.72,dz+Math.sign(dz)*.22,g)}box(3,1,.05,M.screen,0,1.25,-1.8,g);for(const [k,dx] of [-1.9,0,1.9].entries()){const p=createPerson(40+k,.95);p.sit();p.root.position.set(dx,.06,-1.05);g.add(p.root);seated.push({p,seed:40+k})}}
    else if(space.kind==='ops'){for(const dx of [-2.3,0,2.3])box(2.1,1.15,.05,M.screen,dx,1.15,-1.8,g);desk(g,-1.4,.2,true,50);desk(g,1.4,.2,true,51)}
    else{box(3,.1,1.2,M.walnutDark,0,.76,-.4,g);box(3.1,.02,1.25,M.brass,0,.82,-.4,g);box(.9,.9,.8,M.leather,0,.5,.55,g);const p=createPerson(60,1);p.sit();p.root.position.set(0,.1,.45);p.root.rotation.y=Math.PI;g.add(p.root);seated.push({p,seed:60});box(2.2,.45,.85,M.leather,-2.4,.25,1,g);plant(g,3.2,1.2,.9)}
    label(space.name,4.4,.6,0,1.05,-1.84,g);
    g.traverse(o=>{if(o.isMesh){o.userData.space=space.id;clickable.push(o)}});
  });
  for(const [x,z] of [[-12.9,8.8],[12.9,8.8],[-12.9,-13],[12.9,-13]])plant(scene,x,z,1.2);
  // pendant glow strips above corridors
  for(const z of CORRIDOR_Z)box(PW-1,.02,.06,M.lamp,0,-.05,z);

  // ---------- people walking the corridors ----------
  const graph=corridorGraph(CORRIDOR_X,CORRIDOR_Z);let seedState=12345;const random=()=>((seedState=(seedState*1103515245+12345)&0x7fffffff)/0x7fffffff);
  const walkers=[];
  const addWalker=k=>{const p=createPerson(k*7+3,.95);scene.add(p.root);const from=Math.floor(random()*graph.nodes.length);walkers.push({p,from,prev:-1,to:nextNode(graph,from,-1,random),progress:random(),speed:.9+random()*.5,phase:random()*6,heading:0,pause:0})};
  for(let k=0;k<10;k++)addWalker(k);
  let visibleWalkers=6;

  // ---------- day / night ----------
  let showSigns=true,night=true;const hemi=scene.children.find(o=>o.isHemisphereLight);
  const setNight=on=>{night=on;scene.background.set(on?'#07131d':'#c9d6e2');scene.fog.color.set(on?'#07131d':'#c9d6e2');hemi.intensity=on?2.1:2.8;sun.intensity=on?3:4.2;sun.color.set(on?'#ffe7cc':'#fffaf0');glow.intensity=on?40:8};
  // ---------- hover tooltip ----------
  const tip=document.createElement('div');tip.className='office-tip';tip.hidden=true;container.append(tip);
  // ---------- overlay controls ----------
  const overlay=document.createElement('div');overlay.className='office-overlay';container.append(overlay);
  const legend=document.createElement('div');legend.className='office-legend';legend.innerHTML='<span><i class="legend-active"></i> Đang làm</span><span><i class="legend-review"></i> Chờ kiểm tra</span><span><i class="legend-pending"></i> Chờ xử lý</span>';container.append(legend);
  const roomName=document.createElement('div');roomName.className='office-room-name';roomName.hidden=true;container.append(roomName);
  const renderControls=()=>{
    overlay.innerHTML=detail?`<button type="button" data-view="overview" class="office-chip back">← Toàn cảnh</button>${Object.entries(ROOM_VIEWS).map(([id,v])=>`<button type="button" data-view="${id}" class="office-chip ${detail.view===id?'on':''}">${v.label}</button>`).join('')}<span class="office-zoom"><button type="button" data-zoom="-1" aria-label="Phóng to">+</button><button type="button" data-zoom="1" aria-label="Thu nhỏ">−</button></span>`:`<span class="office-chip ghost">Chạm một phòng để vào bên trong</span><button type="button" data-toggle="signs" class="office-chip ${showSigns?'on':''}" aria-pressed="${showSigns}">Bảng tên phòng</button><button type="button" data-toggle="night" class="office-chip ${night?'on':''}" aria-pressed="${night}">Ban đêm</button><span class="office-zoom"><button type="button" data-zoom="-1" aria-label="Phóng to">+</button><button type="button" data-zoom="1" aria-label="Thu nhỏ">−</button></span>`;
    legend.hidden=!!detail;roomName.hidden=!detail;
  };
  overlay.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.toggle==='signs'){showSigns=!showSigns;signs.forEach(x=>x.sprite.visible=showSigns);renderControls();return}if(b.dataset.toggle==='night'){setNight(!night);renderControls();return}if(b.dataset.view==='overview')close();else if(b.dataset.view&&detail){detail.setView(b.dataset.view);renderControls()}else if(b.dataset.zoom)zoomBy(Number(b.dataset.zoom)*2)});

  // ---------- state ----------
  let detail=null,detailId=null,currentTasks=tasks;
  const spaceActivity=id=>departments.some(d=>d.id===id)?summarizeDepartments(currentTasks,departments)[id]:countTasks(tasksForSpace(id,currentTasks));
  const open=id=>{const space=findSpace(id);if(!space)return;tip.hidden=true;detail?.dispose();const i=Math.max(0,departments.findIndex(d=>d.id===id));detailId=id;detail=createRoomScene(space,i,spaceActivity(id),{kind:space.kind||'dept',tasks:tasksForSpace(id,currentTasks),renderer});const r=container.getBoundingClientRect();detail.resize(r.width,r.height);roomName.innerHTML=`<span>${space.role||''}</span><b>${space.name}</b>`;renderControls();onSelect(id)};
  const close=()=>{detail?.dispose();detail=null;detailId=null;renderControls()};
  const setActivity=rows=>{currentTasks=rows||[];const summary=summarizeDepartments(currentTasks,departments);if(detail&&detailId)detail.setActivity(spaceActivity(detailId),tasksForSpace(detailId,currentTasks));let busy=0;for(const beacon of beacons){const c=summary[beacon.id];beacon.material.color.set(c.review?'#e8b875':c.active?'#56eee5':c.pending?'#7eacdc':'#607788');beacon.mesh.scale.setScalar(c.total?1.3:1);busy+=c.active+c.review}for(const sg of signs)sg.draw(spaceActivity(sg.id));visibleWalkers=Math.min(walkers.length,5+busy);walkers.forEach((w,k)=>{w.p.root.visible=k<visibleWalkers});for(const s of seated)s.busy=busy>0};
  setActivity(tasks);renderControls();

  // ---------- camera & input ----------
  const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();
  let angle=.45,distance=48,goalAngle=.45,goalDistance=48,raf=0,disposed=false;const center=new THREE.Vector3(0,0,PZ+1.2);
  const zoomBy=d=>{if(detail){detail.zoom(d*.5);renderControls()}else goalDistance=Math.max(14,Math.min(62,goalDistance+d*2.4))};
  let fitted=false;const pointers=new Map();let drag=null,pinch=0;
  const el=renderer.domElement;el.style.touchAction='none';
  el.addEventListener('pointerdown',e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});el.setPointerCapture(e.pointerId);if(pointers.size===1)drag={x:e.clientX,y:e.clientY,moved:false};else{drag=null;const [a,b]=[...pointers.values()];pinch=Math.hypot(a.x-b.x,a.y-b.y)}});
  let hovered=null;const setHover=id=>{if(hovered===id)return;if(hovered)floors.get(hovered)?.material.emissive.set(0);hovered=id;if(id)floors.get(id)?.material.emissive.set('#3a2c12')};
  el.addEventListener('pointermove',e=>{if(!detail&&e.pointerType==='mouse'&&!drag){const r=el.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);const id=ray.intersectObjects(clickable).find(h=>h.object.visible)?.object.userData.space||null;setHover(id);el.style.cursor=id?'pointer':'grab';
    if(id){const sp=findSpace(id),n=spaceActivity(id);tip.hidden=false;tip.style.left=e.clientX-r.left+14+'px';tip.style.top=e.clientY-r.top+12+'px';tip.innerHTML=`<b>${sp.name}</b><small>${n.active} đang làm · ${n.review} chờ kiểm tra · ${n.pending} chờ xử lý</small>`}else tip.hidden=true}
    if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2){const [a,b]=[...pointers.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch){zoomBy((pinch-d)/40)}pinch=d;return}if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>3)drag.moved=true;if(drag.moved){if(detail){detail.orbit(dx,dy);renderControls()}else goalAngle=Math.max(-1.2,Math.min(1.2,goalAngle-dx*.005))}drag.x=e.clientX;drag.y=e.clientY});
  const end=e=>{const wasDrag=drag;pointers.delete(e.pointerId);if(pointers.size<2)pinch=0;if(e.type==='pointerup'&&wasDrag&&!wasDrag.moved){const r=el.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);if(detail){if(detail.focusAt(pointer.x,pointer.y))renderControls()}else{ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(clickable).find(h=>h.object.visible);if(hit)open(hit.object.userData.space)}}drag=null};
  el.addEventListener('pointerup',end);el.addEventListener('pointerleave',()=>{setHover(null);tip.hidden=true});el.addEventListener('pointercancel',end);
  el.addEventListener('wheel',e=>{e.preventDefault();zoomBy(Math.sign(e.deltaY))},{passive:false});
  el.addEventListener('dblclick',()=>{if(detail){detail.setView('desk');renderControls()}});
  const resize=()=>{const w=container.clientWidth,h=container.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.fov=w<600?50:38;camera.updateProjectionMatrix();if(!fitted){fitted=true;goalDistance=distance=w/h<1?47:w/h<1.4?50:43}detail?.resize(w,h);renderer.setSize(w,h);composer?.setSize(w,h)};const observer=new ResizeObserver(resize);observer.observe(container);resize();
  const clock=new THREE.Clock();let last=0;
  function frame(){
    if(disposed)return;const t=clock.getElapsedTime(),dt=Math.min(.05,t-last);last=t;
    if(detail){detail.update(t);renderer.toneMappingExposure=detail.exposure}
    else{
      renderer.toneMappingExposure=1.25;
      const k=1-Math.exp(-dt*5);angle+=(goalAngle-angle)*k;distance+=(goalDistance-distance)*k;
      camera.position.set(Math.sin(angle)*distance*.72,distance*.68,PZ+Math.cos(angle)*distance*.72);camera.lookAt(center);
      seated.forEach(({p,busy},k)=>busy||seated.busy?p.type(t+k):p.idle(t+k));
      for(let k=0;k<visibleWalkers;k++){const w=walkers[k];if(w.pause>0){w.pause-=dt;w.p.idle(t+k);continue}const a=graph.nodes[w.from],b=graph.nodes[w.to],len=Math.hypot(b[0]-a[0],b[1]-a[1])||1;w.progress+=dt*w.speed/len;if(w.progress>=1){w.prev=w.from;w.from=w.to;w.to=nextNode(graph,w.from,w.prev,random);w.progress=0;if(random()<.15)w.pause=1+random()*2;continue}const x=a[0]+(b[0]-a[0])*w.progress,z=a[1]+(b[1]-a[1])*w.progress;const target=Math.atan2(b[0]-a[0],b[1]-a[1]);let d=target-w.heading;d=Math.atan2(Math.sin(d),Math.cos(d));w.heading+=d*.2;w.p.root.position.set(x,0,z);w.p.root.rotation.y=w.heading;w.phase+=dt*w.speed*5.5;w.p.walk(w.phase,1)}
    }
    const activeScene=detail?.scene||scene,activeCamera=detail?.camera||camera;
    if(composer){renderPass.scene=activeScene;renderPass.camera=activeCamera;composer.render()}else renderer.render(activeScene,activeCamera);
    raf=requestAnimationFrame(frame);
  }
  frame();
  const dispose=()=>{disposed=true;cancelAnimationFrame(raf);observer.disconnect();detail?.dispose();const resources=new Set();scene.traverse(o=>{if(!o.isMesh)return;resources.add(o.geometry);for(const m of [].concat(o.material)){resources.add(m);if(m.map)resources.add(m.map)}});resources.forEach(r=>r.dispose());composer?.dispose();renderer.dispose();container.replaceChildren()};
  dispose.setActivity=setActivity;dispose.open=open;dispose.close=close;
  return dispose;
}
