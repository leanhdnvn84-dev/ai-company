import {DEPT_UNIFORMS} from './uniforms.js';
import {uniformLook} from './uniforms.js';
import {STAFF_PHOTOS,DEPT_PHOTOS,bodyPhoto,facePhoto} from './staff-photos.js';

// Lookbook: one card per department with studio photos of its uniform; a click opens the photo large.
const STYLE={suit:'Vest công sở',blazer:'Vest',polo:'Áo polo',vest:'Gile',hoodie:'Hoodie',shirt:'Sơ mi',tech:'Đồng phục kỹ thuật'};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const alt=(n,u)=>esc(`${STAFF_PHOTOS[n]==='w'?'Nữ':'Nam'} nhân viên ${u.name}`);
let stop3d=null;
const grid=document.querySelector('#grid'),dlg=document.querySelector('#viewer'),host=document.querySelector('#photos'),side=document.querySelector('#side');

for(const [id,u] of Object.entries(DEPT_UNIFORMS)){
  const swatches=[u.jacket,u.top,u.bottom,u.collar||u.tie||u.trim].filter(Boolean).slice(0,4).map(c=>`<i style="background:${c}"></i>`).join('');
  grid.insertAdjacentHTML('beforeend',`<button class="card" data-id="${id}" style="--c:${u.color}"><span class="stage">${DEPT_PHOTOS[id].map(n=>`<img src="${bodyPhoto(n)}" alt="${alt(n,u)}" width="480" height="864" loading="lazy">`).join('')}<span class="code">${id.toUpperCase()} · ${STYLE[u.style]}</span><span class="sw">${swatches}</span></span><span class="info"><strong>${esc(u.name)}</strong><span>${esc(u.note)}</span></span></button>`);
}
for(const [id,list] of Object.entries(DEPT_PHOTOS))for(const n of list)
  document.querySelector(STAFF_PHOTOS[n]==='w'?'#faces-w':'#faces-m').insertAdjacentHTML('beforeend',`<figure><img src="${facePhoto(n)}" alt="${alt(n,DEPT_UNIFORMS[id])}" width="320" height="320" loading="lazy"><figcaption>${esc(DEPT_UNIFORMS[id].name)}</figcaption></figure>`);

grid.addEventListener('click',e=>{const card=e.target.closest('.card');if(!card)return;const id=card.dataset.id,u=DEPT_UNIFORMS[id];
  host.innerHTML=DEPT_PHOTOS[id].map(n=>`<img src="${bodyPhoto(n)}" alt="${alt(n,u)}">`).join('');
  side.innerHTML=`<div class="code" style="position:static;display:inline-block;border-color:${u.color}">${id.toUpperCase()}</div><h2>${esc(u.name)}</h2><p>${esc(u.note)}</p><ul><li>Kiểu trang phục: ${STYLE[u.style]}</li><li>Màu phòng: <b style="color:${u.color}">${u.color}</b></li>${u.headset?'<li>Tai nghe có micro</li>':''}</ul><button id="to3d">Xem 3D</button> <button id="close">Đóng</button>`;
  const photos=host.innerHTML;side.querySelector('#to3d').onclick=async e=>{const b=e.currentTarget;if(stop3d){stop3d();stop3d=null;host.innerHTML=photos;b.textContent='Xem 3D';return}
    b.disabled=true;try{const {show3d}=await import('./staff-viewer.js');stop3d=await show3d(host,DEPT_PHOTOS[id].map(n=>({n,f:STAFF_PHOTOS[n]==='w',look:{...uniformLook(id,{mode:'stand',rnd:()=>.9}),skirt:[3,9,13].includes(n)}})));b.textContent='Xem ảnh'}catch(err){console.error(err);host.innerHTML=photos}b.disabled=false};
  side.querySelector('#close').onclick=()=>dlg.close();dlg.showModal()});
dlg.addEventListener('close',()=>{stop3d?.();stop3d=null});
dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
