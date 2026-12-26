import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {buildHuman,poseStand,peopleSettled,F_HAIR,M_HAIR} from './human.js';
import {DEPT_UNIFORMS,uniformLook} from './uniforms.js';

// Lookbook: renders each department's man and woman once into a still image, and opens an orbit viewer on click.
const STYLE={suit:'Vest công sở',blazer:'Blazer',polo:'Áo polo',vest:'Gile',hoodie:'Hoodie',shirt:'Sơ mi',tech:'Đồng phục kỹ thuật'};
const PROP={tablet:'máy tính bảng',toolbox:'hộp dụng cụ',clipboard:'bảng kẹp hồ sơ',folder:'bìa hồ sơ',laptop:'laptop',phone:'điện thoại'};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

function seeded(n){let s=n*9301+49297;return()=>{s=(s*9301+49297)%233280;return s/233280}}
const HAIR=[...F_HAIR.map(h=>[true,h]),...M_HAIR.map(h=>[false,h])];
const HAIR_NAMES={wavy:'Dài nâu',ponyBangs:'Đuôi ngựa',bob:'Bob đen, rẽ lệch phải',bun:'Đuôi ngựa đen',straight:'Dài đen',halfup:'Bob nâu, rẽ lệch trái',braid:'Tết lệch, mái chéo',waves:'Bob nâu sáng',bobBangs:'Dài nâu sáng',hipony:'Tết lệch đen',
  short:'Ngắn gọn',side:'Vuốt sát',crew:'Mái ngang',quiff:'Ngắn, rối nhẹ',undercut:'Vuốt sát, mặt tròn',curtain:'Mái chéo dài',curly:'Mái ngang nâu',slick:'Vuốt sát nâu',textured:'Ngắn nâu',fringe:'Mái ngang đen'};
function pair(id){
  const g=new THREE.Group();
  [false,true].forEach((f,k)=>{const rnd=seeded(id.length*31+Number(id.slice(1))*7+k);
    const h=buildHuman({rnd,f,...uniformLook(id,{mode:'stand',rnd}),smile:true});poseStand(h);
    h.root.position.x=k?.36:-.36;h.root.rotation.y=k?-.28:.28;
    h.sh[1].rotation.x=-.25;h.el[1].rotation.x=-1.1; // raise the hand that holds a tablet/clipboard/phone
    g.add(h.root)});
  return g;
}
function stageScene(renderer){
  const scene=new THREE.Scene();
  const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.45;
  scene.add(new THREE.HemisphereLight('#dfe8ff','#6a5646',.75));
  const key=new THREE.DirectionalLight('#fff3e2',1.7);key.position.set(2,3.5,3);key.castShadow=true;key.shadow.mapSize.set(1024,1024);scene.add(key);
  const rim=new THREE.DirectionalLight('#9cc8ff',1.4);rim.position.set(-3,2.5,-2.5);scene.add(rim);
  const floor=new THREE.Mesh(new THREE.CircleGeometry(1.4,48),new THREE.MeshStandardMaterial({color:'#18384c',roughness:.85}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
  return scene;
}
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(420,476,false);
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NeutralToneMapping;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const cam=new THREE.PerspectiveCamera(30,420/476,.1,50);cam.position.set(0,1.2,4.3);cam.lookAt(0,.92,0);

const grid=document.querySelector('#grid');
const ids=Object.keys(DEPT_UNIFORMS);
for(const id of ids){const u=DEPT_UNIFORMS[id];
  const swatches=[u.jacket,u.top,u.bottom,u.collar||u.tie||u.trim].filter(Boolean).slice(0,4).map(c=>`<i style="background:${c}"></i>`).join('');
  grid.insertAdjacentHTML('beforeend',`<article class="card" data-id="${id}" style="--c:${u.color}"><div class="stage"><div class="loading">Đang dựng mẫu…</div><span class="code">${id.toUpperCase()} · ${STYLE[u.style]}</span><span class="sw">${swatches}</span></div><div class="info"><h3>${esc(u.name)}</h3><p>${esc(u.note)}</p></div></article>`)}

// render stills one per frame so the page stays responsive
let i=0;const scene=stageScene(renderer);
async function next(){if(i>=ids.length){hairStrip();return}
  const id=ids[i++],g=pair(id);await peopleSettled();scene.add(g);renderer.render(scene,cam);
  const img=new Image();img.alt='Nhân viên '+DEPT_UNIFORMS[id].name;img.src=renderer.domElement.toDataURL('image/png');
  const stage=grid.querySelector(`[data-id="${id}"] .stage`);stage.querySelector('.loading').replaceWith(img);
  scene.remove(g);requestAnimationFrame(next)}
document.fonts?.ready.then(()=>requestAnimationFrame(next))??requestAnimationFrame(next);

// close-up portraits: 10 women's and 10 men's hairstyles in the brand polo
function hairStrip(){
  const hc=new THREE.PerspectiveCamera(24,1,.1,20);
  renderer.setSize(360,360,false);let k=0;
  const step=async()=>{if(k>=HAIR.length){window.__lookbookReady=true;return}
    const [f,style]=HAIR[k++],h=buildHuman({rnd:seeded(k*13+5),f,person:style,height:1,outfit:'polo',jacket:null,top:'#f2c230',collarColor:'#4a2c1a',bottom:'#3b2417',tie:false,glasses:false,smile:k%2===0});
    poseStand(h);await peopleSettled();h.root.rotation.y=-.24;const y=f?1.625:1.58;hc.position.set(.08,y+.02,1.02);hc.lookAt(0,y,.03);scene.add(h.root);renderer.render(scene,hc);
    document.querySelector(f?'#hair-f':'#hair-m').insertAdjacentHTML('beforeend',`<figure><img alt="${HAIR_NAMES[style]}" src="${renderer.domElement.toDataURL('image/png')}"><figcaption>${HAIR_NAMES[style]}</figcaption></figure>`);
    scene.remove(h.root);requestAnimationFrame(step)};
  step()}

// orbit viewer
const dlg=document.querySelector('#viewer'),host=document.querySelector('#view3d'),side=document.querySelector('#side');
let live=null;
grid.addEventListener('click',e=>{const card=e.target.closest('.card');if(!card)return;open(card.dataset.id)});
function open(id){const u=DEPT_UNIFORMS[id];
  side.innerHTML=`<div class="code" style="position:static;display:inline-block;border-color:${u.color}">${id.toUpperCase()}</div><h2>${esc(u.name)}</h2><p>${esc(u.note)}</p><ul>
    <li>Kiểu trang phục: ${STYLE[u.style]}</li><li>Màu phòng: <b style="color:${u.color}">${u.color}</b></li>
    ${u.headset?'<li>Tai nghe có micro</li>':''}${u.prop?`<li>Đạo cụ khi đứng/đi lại: ${PROP[u.prop]}</li>`:''}${u.shield?'<li>Phù hiệu khiên bạc</li>':''}${u.glasses?'<li>Kính gọng mảnh</li>':''}${u.skirtF?'<li>Nữ: có thể mặc chân váy</li>':''}
  </ul><p style="font-size:12.5px">Khi ngồi làm việc, nhân viên không cầm đạo cụ. Kéo để xoay, cuộn để phóng to.</p><button id="close">Đóng</button>`;
  side.querySelector('#close').onclick=()=>dlg.close();
  dlg.showModal();
  const r=new THREE.WebGLRenderer({antialias:true});r.setPixelRatio(Math.min(devicePixelRatio,2));r.outputColorSpace=THREE.SRGBColorSpace;r.toneMapping=THREE.NeutralToneMapping;r.shadowMap.enabled=true;
  const sc=stageScene(r);sc.background=new THREE.Color('#0b1d2a');const g=pair(id);sc.add(g);
  const c=new THREE.PerspectiveCamera(30,1,.1,50);c.position.set(0,1.3,4.2);
  host.replaceChildren(r.domElement);const ctl=new OrbitControls(c,r.domElement);ctl.target.set(0,.92,0);ctl.enableDamping=true;ctl.minDistance=1.4;ctl.maxDistance=7;ctl.autoRotate=true;ctl.autoRotateSpeed=1.2;
  const size=()=>{const w=host.clientWidth,h=host.clientHeight;r.setSize(w,h,false);r.domElement.style.width=w+'px';r.domElement.style.height=h+'px';c.aspect=w/h;c.updateProjectionMatrix()};size();
  let raf=0;const loop=()=>{ctl.update();r.render(sc,c);raf=requestAnimationFrame(loop)};loop();
  live=()=>{cancelAnimationFrame(raf);ctl.dispose();r.dispose();host.replaceChildren()};
}
dlg.addEventListener('close',()=>{live?.();live=null});
