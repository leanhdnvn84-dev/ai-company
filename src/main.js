import {DEPT_PHOTOS,facePhoto,employeeFace} from './staff-photos.js';
import './app.css';
import {mountOffice} from './office.js';
import {departments,sharedSpaces,findSpace,tasksForSpace,loadState,saveState,createTask,assignDepartment} from './model.js';
import {officeTotals,summarizeDepartments,countTasks} from './office-state.js';

const app=document.querySelector('#app');
let state=loadState(),user=null,setupRequired=false,selected='d1',mode='3d',tab='tasks',online=false,office=null,taskSearch='',taskStatus='all',panelOpen=false,cardCollapsed=matchMedia('(max-width:980px)').matches;
let aiAuto={active:false,provider:''};
const tabs=[['tasks','Công việc','✓'],['projects','Dự án','◆'],['employees','Nhân viên','☺'],['documents','Tài liệu','▤'],['events','Lịch','◷'],['budget','Ngân sách','₫'],['users','Người dùng','⚿'],['aiusage','Hạn mức AI','◎'],['audit','Nhật ký','≡']];
const STATUS={pending:'Chờ xử lý',active:'Đang làm',review:'Chờ kiểm tra',completed:'Hoàn thành'};
const REVIEW={required:'Cần duyệt',approved:'Đã duyệt'};
const ROLE={owner:'Chủ sở hữu',admin:'Quản trị',manager:'Quản lý',member:'Thành viên',viewer:'Người xem'};
const PRIORITY={normal:'Bình thường',high:'Cao',urgent:'Khẩn'};
const ACTION={create:'Tạo',update:'Cập nhật',delete:'Xóa',login:'Đăng nhập',plan:'Lập kế hoạch',ai_run:'Chạy AI',bootstrap:'Khởi tạo',password_change:'Đổi mật khẩu',password_reset:'Đặt lại mật khẩu',owner_recover:'Khôi phục owner',owner_recover_denied:'Khôi phục bị từ chối'};
const rank={viewer:0,member:1,manager:2,admin:3,owner:4};
const can=role=>!online||(user&&rank[user.role]>=rank[role]);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const when=v=>{if(!v)return '';const d=new Date(v);return isNaN(d)?esc(v):d.toLocaleString('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})};
const money=(n,c='VND')=>Number(n||0).toLocaleString('vi-VN')+' '+(c||'VND');
const statusKey=s=>STATUS[s]?s:'pending';
const dept=id=>findSpace(id)?.name||id||'—';
async function api(path,options={}){const r=await fetch('/api/'+path,{credentials:'same-origin',headers:{'content-type':'application/json'},...options});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Yêu cầu thất bại');return d}
async function detect(){try{const h=await api('health',{signal:AbortSignal.timeout?.(8000)});online=h.ok;setupRequired=!!h.setup_required;user=await api('me').catch(()=>null)}catch{online=false;user=null}render();if(user)await refresh().catch(e=>toast(e.message))}

function frame(){return `<header class="top"><div class="brand"><img class="logo" src="/logo-mark.png" alt="SERVICE 24/7" width="36" height="36"><div><h1>SERVICE <span>24/7</span></h1><small>TRUNG TÂM ĐIỀU HÀNH</small></div></div>
<div class="kpis"><div class="kpi"><b id="stat-tasks">0</b><small>Công việc</small></div><div class="kpi active"><b id="stat-active">0</b><small>Đang làm</small></div><div class="kpi review"><b id="stat-review">0</b><small>Chờ kiểm tra</small></div><div class="kpi"><b id="stat-projects">0</b><small>Dự án</small></div></div>
<div class="top-right"><span class="status ${online?'connected':''}">${online?(user?'D1 đã kết nối':'Cần đăng nhập'):'Ngoại tuyến · chưa đồng bộ'}</span><button id="mode" class="ghost">${mode==='3d'?'2D':'3D'}</button>${user?`<a class="ghost" href="/lookbook" style="text-decoration:none;color:inherit">Đồng phục</a><button id="change-password" class="ghost">Đổi mật khẩu</button><button id="logout" class="ghost" title="Đăng xuất">${esc(user.name)}${user.name===ROLE[user.role]?'':' · '+esc(ROLE[user.role]||user.role)} ⎋</button>`:''}</div></header>
<div class="shell"><nav class="rail" aria-label="Chức năng">${tabs.map(([id,label,icon])=>`<button data-tab="${id}" class="${panelOpen&&tab===id?'active':''}" aria-pressed="${panelOpen&&tab===id}"><i>${icon}</i>${label}</button>`).join('')}</nav>
<section class="stage" aria-label="Văn phòng"><div id="office"></div><div id="floorplan"></div>
<aside class="space-card ${cardCollapsed?'collapsed':''}"><div class="eyebrow"><span id="space-kind">Phòng ban</span><button class="collapse" id="collapse-card" aria-label="Thu gọn">${cardCollapsed?'▴':'▾'}</button></div><h3 id="dep-name"></h3><div class="body"><p id="dep-desc"></p><div id="dep-metrics" class="dep-metrics"></div><div class="agent-row"><span class="avatar" id="dep-avatar">AI</span><div><b id="dep-role"></b><small id="dep-agent">Agent phụ trách</small></div><span class="dot"></span></div><div class="quick"><textarea id="task-input" rows="1" placeholder="Giao việc cho phòng này..."></textarea><button id="create-task" class="primary">Giao</button></div><p class="tip" id="quick-tip">${online?'Agent chỉ chạy AI khi quản lý đã phê duyệt.':'Ngoại tuyến: chỉ lưu trên thiết bị, chưa đồng bộ D1.'}</p></div></aside></section>
<section class="panel" ${panelOpen?'':'hidden'}><div class="panel-head"><div><span class="eyebrow">Hệ thống điều hành</span><h3><span id="tab-title"></span><span class="count" id="tab-count"></span></h3></div><div class="panel-actions"><button id="add-item" class="small-primary">+ Thêm</button><button id="close-panel" class="ghost" aria-label="Đóng bảng">✕</button></div></div><div id="data-tools" class="data-tools"></div><div id="data-content"></div></section></div>
<dialog id="editor"><form id="editor-form"><div class="dialog-head"><h3 id="editor-title"></h3><button type="button" id="close-editor" class="ghost">✕</button></div><div id="editor-fields"></div><div class="dialog-actions"><button type="button" id="cancel-editor" class="ghost">Hủy</button><button class="primary">Lưu</button></div></form></dialog><div id="toast" role="status"></div>`}

// Data panel floats over the full-screen office and opens only for the function picked on the rail.
function setPanel(open){panelOpen=open;document.querySelector('.panel').hidden=!open;document.body.classList.toggle('panel-open',open);document.querySelectorAll('[data-tab]').forEach(b=>{const on=open&&b.dataset.tab===tab;b.classList.toggle('active',on);b.setAttribute('aria-pressed',on)})}
// Overlays sit below the floating header; its height changes when it wraps on small screens.
function fitHeader(){const h=document.querySelector('.top');if(h)document.documentElement.style.setProperty('--header',h.offsetHeight+'px')}
addEventListener('resize',fitHeader);
addEventListener('keydown',e=>{if(e.key==='Escape'&&panelOpen&&!document.querySelector('dialog[open]'))setPanel(false)});
function render(){
  office?.();office=null;app.innerHTML=frame();
  document.querySelector('#mode').onclick=()=>{mode=mode==='3d'?'2d':'3d';render()};
  document.querySelector('#change-password')?.addEventListener('click',passwordDialog);
  document.querySelector('#logout')?.addEventListener('click',async()=>{await api('logout',{method:'POST'}).catch(()=>{});user=null;render()});
  document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{if(panelOpen&&tab===b.dataset.tab)setPanel(false);else{tab=b.dataset.tab;setPanel(true);renderData()}});
  document.querySelector('#close-panel').onclick=()=>setPanel(false);
  document.body.classList.toggle('panel-open',panelOpen);fitHeader();
  document.querySelector('#create-task').onclick=createFromSide;
  document.querySelector('#task-input').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();createFromSide()}};
  document.querySelector('#collapse-card').onclick=()=>{cardCollapsed=!cardCollapsed;document.querySelector('.space-card').classList.toggle('collapsed',cardCollapsed);document.querySelector('#collapse-card').textContent=cardCollapsed?'▴':'▾'};
  document.querySelector('#add-item').onclick=()=>openEditor();
  document.querySelector('#close-editor').onclick=closeEditor;document.querySelector('#cancel-editor').onclick=closeEditor;
  if(mode==='3d'){try{office=mountOffice(document.querySelector('#office'),id=>selectSpace(id,false),state.tasks,state.employees)}catch(e){console.error('Không dựng được văn phòng 3D:',e);mode='2d';render();return}}
  else{document.querySelector('#office').hidden=true;renderFloorplan()}
  selectSpace(selected,false);renderData();if(online&&!user)(setupRequired?setupDialog:loginDialog)();
}
function renderFloorplan(){const plan=document.querySelector('#floorplan');plan.classList.add('visible');const summary=summarizeDepartments(state.tasks,departments);plan.innerHTML=[...sharedSpaces,...departments].map(s=>{const c=summary[s.id]||countTasks(tasksForSpace(s.id,state.tasks));return `<button data-space="${s.id}" class="${s.kind?'shared':''} ${s.id===selected?'active':''}"><span class="eyebrow">${esc(s.role)}</span><b>${esc(s.name)}</b><small>${c.total} việc · ${c.active} đang làm · ${c.review} chờ kiểm tra</small></button>`}).join('');plan.querySelectorAll('[data-space]').forEach(b=>b.onclick=()=>selectSpace(b.dataset.space))}
// Which department a quick task from this space goes to (shared meeting/ops rooms have none).
const taskTarget=id=>departments.some(d=>d.id===id)?id:(sharedSpaces.find(s=>s.id===id)?.tasksFrom?.match(/^d\d+$/)?.[0]||null);
function selectSpace(id,openRoom=true){
  const space=findSpace(id)||departments[0];selected=space.id;
  document.querySelector('#space-kind').textContent=space.kind?'Không gian chung':'Phòng ban';
  const lead=DEPT_PHOTOS[space.id]?.[0];document.querySelector('#dep-avatar').innerHTML=lead?`<img src="${facePhoto(lead)}" alt="">`:'AI';
  document.querySelector('#dep-name').textContent=space.name;document.querySelector('#dep-desc').textContent=space.description;document.querySelector('#dep-role').textContent=aiAuto.active&&!space.kind?`Trưởng phòng AI · ${space.role}`:space.role;document.querySelector('#dep-agent').textContent=aiAuto.active?'Tự nhận việc · không cần duyệt':'Agent phụ trách';const tip=document.querySelector('#quick-tip');if(tip&&online)tip.textContent=aiAuto.active?'Chế độ tự động: giao việc xong, Trưởng phòng AI làm ngay.':'Agent chỉ chạy AI khi quản lý đã phê duyệt.';
  const c=summarizeDepartments(state.tasks,departments)[space.id]||countTasks(tasksForSpace(space.id,state.tasks));
  document.querySelector('#dep-metrics').innerHTML=`<span><b>${c.pending}</b>Chờ xử lý</span><span><b>${c.active}</b>Đang làm</span><span><b>${c.review}</b>Chờ kiểm tra</span><span><b>${c.completed}</b>Xong</span>`;
  const target=taskTarget(space.id),input=document.querySelector('#task-input'),button=document.querySelector('#create-task');input.disabled=button.disabled=!target;input.placeholder=target?`Giao việc cho ${dept(target)}...`:'Chọn một phòng ban để giao việc';
  document.querySelectorAll('[data-space]').forEach(b=>b.classList.toggle('active',b.dataset.space===space.id));
  if(openRoom&&office?.open)office.open(space.id);
}
function toast(message){const t=document.querySelector('#toast');if(!t)return;t.textContent=message;t.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove('show'),3800)}
async function list(kind){if(online){if(!user)throw Error('Đăng nhập để xem dữ liệu D1');return api(kind)}return state[kind]||[]}
async function refresh(){if(online&&user){api('ai/settings').then(r=>{const was=aiAuto.active;aiAuto={active:!!r.autoActive,provider:r.defaultProvider};if(was!==aiAuto.active){selectSpace(selected,false);renderData()}}).catch(()=>{});const kinds=['tasks','projects','employees','documents','events','budget'];const results=await Promise.allSettled(kinds.map(kind=>api(kind)));results.forEach((result,i)=>{state[kinds[i]]=result.status==='fulfilled'?result.value:[]})}office?.setActivity?.(state.tasks,state.employees);if(mode==='2d')renderFloorplan();selectSpace(selected,false);renderData()}
async function createFromSide(){const input=document.querySelector('#task-input'),title=input.value.trim(),department=taskTarget(selected);if(!department)return toast('Chọn một phòng ban để giao việc');if(!title)return toast('Nhập nội dung công việc');if(online&&!user)return toast('Đăng nhập trước khi tạo công việc');try{if(online){const created=await api('tasks',{method:'POST',body:JSON.stringify({title,department,review_status:'required'})});autoStart(created)}else{createTask(state,{title,department});saveState(state)}input.value='';await refresh();toast(online?'Đã giao việc cho '+dept(department):'Đã lưu trên thiết bị; chưa đồng bộ D1')}catch(e){toast(e.message)}}

// ---------- data panel ----------
const card=(title,sub,chips,actions,id)=>`<article class="card" data-id="${esc(id)}"><div class="card-title"><b>${title}</b></div>${sub?`<div class="card-sub">${sub}</div>`:''}${chips?`<div class="chips">${chips}</div>`:''}${actions?`<div class="actions">${actions}</div>`:''}</article>`;
const act=(name,label,cls='')=>`<button class="act ${cls}" data-act="${name}">${label}</button>`;
const crud=(editRole,deleteRole)=>(can(editRole)?act('edit','Sửa'):'')+(can(deleteRole)?act('delete','Xóa','danger'):'');
const renderers={
  tasks:r=>{const s=statusKey(r.status),actions=[];
    if(s==='review'||s==='completed')actions.push(act('result','Xem kết quả',s==='review'?'main':''));
    if(s!=='review'&&s!=='completed'){if(r.review_status!=='approved'&&can('manager'))actions.push(act('approve','Phê duyệt','main'));if(r.review_status==='approved'&&online&&(can('manager')||aiAuto.active&&can('member')))actions.push(act('ai',aiAuto.active?'Trưởng phòng AI làm':'Chạy AI','main'));if(s==='pending'&&can('member'))actions.push(act('start','Bắt đầu'));if(s==='active'&&can('member'))actions.push(act('submit','Gửi kiểm tra'))}
    return card(esc(r.title),r.description?esc(String(r.description).slice(0,140)):'',`<button class="chip" data-act="room">⌂ ${esc(dept(r.department))}</button><span class="chip s-${s}">${STATUS[s]}</span>${r.result?'<span class="chip ok">✦ Có kết quả AI</span>':''}<span class="chip ${r.review_status==='approved'?'ok':'warn'}">${REVIEW[r.review_status]||'Cần duyệt'}</span>${r.priority&&r.priority!=='normal'?`<span class="chip danger">${PRIORITY[r.priority]||esc(r.priority)}</span>`:''}<span class="chip">${when(r.created_at||r.createdAt)}</span>`,actions.join('')+crud('member','manager'),r.id)},
  projects:r=>card(esc(r.name),esc(r.description),`<span class="chip">${esc(r.status||'active')}</span><span class="chip">${state.tasks.filter(t=>t.project_id===r.id).length} công việc</span><span class="chip">${when(r.created_at)}</span>`,(can('manager')?act('plan','Tạo kế hoạch','main'):'')+act('report','Báo cáo')+crud('manager','manager'),r.id),
  employees:r=>card(`${r.gender==='female'||r.gender==='male'?`<img class="face" src="${employeeFace(r.id,r.gender,r.department)}" alt="">`:`<span class="face letter">${esc((String(r.name||'').trim().split(/\s+/).pop()[0]||'?').toUpperCase())}</span>`}${esc(r.name)}`,esc(r.email),`<span class="chip">${esc(r.role)}</span>${r.gender==='female'?'<span class="chip">Nữ</span>':r.gender==='male'?'<span class="chip">Nam</span>':''}<button class="chip" data-act="room">⌂ ${esc(dept(r.department))}</button><span class="chip ${r.status==='active'?'ok':''}">${r.status==='active'?'Đang làm việc':esc(r.status)}</span>`,crud('admin','admin'),r.id),
  documents:r=>card(esc(r.title),esc(String(r.content||'').slice(0,160)),`<span class="chip">Cập nhật ${when(r.updated_at||r.created_at)}</span>`,act('view','Xem')+crud('member','manager'),r.id),
  events:r=>card(esc(r.title),'',`<span class="chip">${when(r.starts_at)}</span><span class="chip">→ ${when(r.ends_at)}</span>`,crud('manager','manager'),r.id),
  budget:r=>card(esc(r.title),'',`<span class="amount ${r.type}">${r.type==='expense'?'−':'+'} ${money(r.amount_cents,r.currency)}</span><span class="chip">${r.type==='expense'?'Chi':'Thu'}</span><span class="chip">${when(r.created_at)}</span>`,crud('admin','admin'),r.id),
  users:r=>card(esc(r.name),esc(r.email),`<span class="chip">${ROLE[r.role]||esc(r.role)}</span><span class="chip">${when(r.created_at)}</span>`,r.role!=='owner'&&r.id!==user?.id?act('reset','Đặt lại mật khẩu'):'',r.id),
  aiusage:r=>card(`${esc(r.provider)} · ${esc(r.model||'')}`,r.error?esc(r.error):'',`<span class="chip ${r.status==='ok'?'ok':r.status==='error'?'danger':'warn'}">${r.status==='ok'?'Thành công':r.status==='error'?'Lỗi':'Đang chạy'}</span><span class="chip">${Number(r.input_tokens||0).toLocaleString('vi-VN')} vào · ${Number(r.output_tokens||0).toLocaleString('vi-VN')} ra</span><span class="chip">${when(r.created_at)}</span>`,'',r.id),
  audit:r=>card(esc(ACTION[r.action]||r.action||r.text),esc(r.entity||''),`<span class="chip">${when(r.created_at||r.at)}</span>`,'',r.id)
};
async function renderData(){
  document.querySelectorAll('[data-tab]').forEach(b=>{const on=panelOpen&&b.dataset.tab===tab;b.classList.toggle('active',on);b.setAttribute('aria-pressed',on)});
  document.querySelector('#tab-title').textContent=tabs.find(t=>t[0]===tab)?.[1];
  document.querySelector('#add-item').hidden=['audit','aiusage'].includes(tab)||(tab==='users'&&!can('admin'));
  const tools=document.querySelector('#data-tools'),target=document.querySelector('#data-content'),count=document.querySelector('#tab-count');
  const totals=officeTotals(state.tasks);document.querySelector('#stat-tasks').textContent=totals.total;document.querySelector('#stat-active').textContent=totals.active;document.querySelector('#stat-projects').textContent=state.projects.length;document.querySelector('#stat-review').textContent=totals.review;
  try{
    let quota=null,aiErr='';const rows=tab==='audit'?(online&&user?await api('audit'):state.activity):tab==='aiusage'?(online&&user?await api('ai/usage').then(q=>(quota=q).recent,e=>{aiErr=e.message;return[]}):[]):tab==='tasks'?state.tasks:await list(tab);
    if(tab==='tasks'){
      tools.innerHTML=`<input id="task-search" type="search" aria-label="Tìm công việc" placeholder="Tìm công việc, phòng ban..."><div class="filters">${[['all','Tất cả'],...Object.entries(STATUS)].map(([k,v])=>`<button data-filter="${k}" class="${taskStatus===k?'on':''}">${v} ${k==='all'?rows.length:rows.filter(r=>statusKey(r.status)===k).length}</button>`).join('')}</div>`;
      const search=tools.querySelector('#task-search');search.value=taskSearch;search.oninput=()=>{taskSearch=search.value.toLocaleLowerCase('vi-VN').trim();draw()};
      tools.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{taskStatus=b.dataset.filter;tools.querySelectorAll('[data-filter]').forEach(x=>x.classList.toggle('on',x===b));draw()});
    }else if(quota){const l=quota.limits,u=quota.usage,n=x=>Number(x).toLocaleString('vi-VN'),cfg=quota.configured||{};
      tools.innerHTML=`<div class="summary-row"><span><b>${n(u.runsToday)}/${n(l.dailyRuns)}</b>lượt hôm nay (UTC)</span><span><b>${n(u.tokensMonth)}/${n(l.monthlyTokens)}</b>token tháng này</span></div>
      <div class="ai-settings"><label>Nhà cung cấp mặc định<select id="ai-default" ${can('admin')?'':'disabled title="Chỉ quản trị viên được đổi"'}><option value="">Hỏi mỗi lần chạy</option>${Object.entries(AI_NAMES).map(([k,v])=>`<option value="${k}" ${quota.defaultProvider===k?'selected':''} ${cfg[k]?'':'disabled'}>${v}${cfg[k]?'':' (chưa có khóa)'}</option>`).join('')}</select></label><label class="ai-auto"><input type="checkbox" id="ai-auto" ${quota.autoMode?'checked':''} ${can('admin')?'':'disabled'}> Tự động: mỗi phòng có Trưởng phòng AI tự nhận việc và làm xong, không cần quản lý duyệt</label><button type="button" id="ai-check" class="ghost">Kiểm tra kết nối</button></div><div id="ai-check-result" class="ai-check"></div>`;
      const autoBox=tools.querySelector('#ai-auto');autoBox.onchange=async()=>{try{await api('ai/settings',{method:'PUT',body:JSON.stringify({autoMode:autoBox.checked})});toast(autoBox.checked?'Đã bật tự động: việc mới sẽ do Trưởng phòng AI xử lý ngay':'Đã tắt tự động: việc cần quản lý duyệt như cũ');await refresh()}catch(e){autoBox.checked=!autoBox.checked;toast(e.message)}};const sel=tools.querySelector('#ai-default');sel.onchange=async()=>{try{await api('ai/settings',{method:'PUT',body:JSON.stringify({defaultProvider:sel.value})});toast(sel.value?`Mặc định: ${AI_NAMES[sel.value]}`:'Sẽ hỏi nhà cung cấp mỗi lần chạy')}catch(e){toast(e.message);sel.value=quota.defaultProvider||''}};
      const out=tools.querySelector('#ai-check-result');tools.querySelector('#ai-check').onclick=async()=>{out.innerHTML='<span class="chip warn">Đang kiểm tra…</span>';try{const r=await api('ai/check');out.innerHTML=Object.entries(r.providers).map(([k,v])=>`<div class="ai-check-row"><b>${AI_NAMES[k]}</b>${!v.configured?'<span class="chip">Chưa có khóa</span>':v.ok?`<span class="chip ok">Kết nối được</span><small>${esc(v.model||'')}${v.detail?' · '+esc(v.detail):''}</small>`:`<span class="chip danger">Lỗi</span><small>${esc(v.error||'')}</small>`}</div>`).join('')}catch(e){out.innerHTML=`<span class="chip danger">${esc(e.message)}</span>`}}}
    else if(tab==='aiusage')tools.innerHTML=`<div class="ai-settings"><span class="chip warn">${!online?'Đang ngoại tuyến: cần mạng để kiểm tra kết nối AI.':!user?'Đăng nhập bằng tài khoản quản lý trở lên để thấy nút “Kiểm tra kết nối” và chọn nhà AI mặc định.':`Không tải được cài đặt AI: ${esc(aiErr)}`}</span></div>`;
    else if(tab==='budget'){const sum=t=>rows.filter(r=>r.type===t).reduce((a,r)=>a+Number(r.amount_cents||0),0),inc=sum('income'),exp=sum('expense');tools.innerHTML=`<div class="summary-row"><span><b class="amount income">${money(inc)}</b>Tổng thu</span><span><b class="amount expense">${money(exp)}</b>Tổng chi</span><span><b>${money(inc-exp)}</b>Còn lại</span></div>`}
    else tools.replaceChildren();
    function draw(){
      const shown=tab==='tasks'?rows.filter(r=>`${r.title||''} ${r.description||''} ${dept(r.department)}`.toLocaleLowerCase('vi-VN').includes(taskSearch)&&(taskStatus==='all'||statusKey(r.status)===taskStatus)):rows;
      count.textContent=shown.length?`${shown.length}`:'';
      if(!shown.length){target.innerHTML=`<div class="empty"><span>◇</span><b>${rows.length?'Không có kết quả phù hợp':'Chưa có dữ liệu'}</b><p>${rows.length?'Thử từ khóa hoặc trạng thái khác.':tab==='aiusage'?'Chưa có lượt gọi AI nào.':tab==='audit'?'Chưa có hoạt động.':'Bấm “+ Thêm” để tạo mục đầu tiên.'}</p></div>`;return}
      target.innerHTML=`<div class="cards">${shown.map(renderers[tab]).join('')}</div>`;
      target.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>{const id=b.closest('.card').dataset.id;rowAction(b.dataset.act,shown.find(r=>String(r.id)===id))});
    }
    draw();
  }catch(error){tools.replaceChildren();count.textContent='';target.innerHTML=`<div class="empty"><span>◇</span><b>${esc(error.message)}</b></div>`}
}
async function rowAction(name,row){
  if(!row)return;
  try{
    if(name==='edit')return openEditor(row);
    if(name==='delete')return removeRow(row);
    if(name==='room'){const id=row.department;if(!findSpace(id))return;if(mode!=='3d'){mode='3d';render()}selectSpace(id,true);return}
    if(name==='result')return showTaskResult(row);
    if(name==='plan')return planProject(row);
    if(name==='report')return showProjectReport(row);
    if(name==='reset')return resetPasswordDialog(row);
    if(name==='view')return showDocument(row);
    if(name==='approve')return updateRow('tasks',row,{review_status:'approved'},'Đã phê duyệt');
    if(name==='start')return updateRow('tasks',row,{status:'active'},'Đã chuyển sang Đang làm');
    if(name==='submit')return updateRow('tasks',row,{status:'review'},'Đã gửi kiểm tra');
    if(name==='ai')return runAI(row);
  }catch(error){toast(error.message)}
}
async function updateRow(kind,row,patch,message){if(online&&!user)return toast('Cần đăng nhập');if(online)await api(`${kind}/${row.id}`,{method:'PATCH',body:JSON.stringify(patch)});else{Object.assign(state[kind].find(x=>x.id===row.id)||{},patch,{updated_at:new Date().toISOString()});saveState(state)}await refresh();toast(message)}
async function removeRow(row){const name=row.title||row.name||row.email||'mục này';if(!confirm(`Xóa “${name}”? Thao tác không hoàn tác được.`))return;if(online)await api(`${tab}/${row.id}`,{method:'DELETE'});else{state[tab]=(state[tab]||[]).filter(x=>x.id!==row.id);saveState(state)}await refresh();toast('Đã xóa')}
const AI_NAMES={claude:'Anthropic Claude',deepseek:'DeepSeek',openai:'OpenAI',gemini:'Google Gemini'};
async function runAI(task){
  const settings=await api('ai/settings'),cfg=settings.configured||{},useDefault=!!(settings.defaultProvider&&cfg[settings.defaultProvider]);
  const ready=Object.entries(AI_NAMES).filter(([k])=>cfg[k]);if(!ready.length)throw Error('Chưa cài khóa API nào trên Worker. Xem tab Hạn mức AI.');
  const provider=useDefault?settings.defaultProvider:await choose('Chọn nhà cung cấp AI',ready,'Mỗi lượt tính vào hạn mức AI của hệ thống. Quản trị viên có thể đặt nhà cung cấp mặc định ở tab Hạn mức AI.');if(!provider)return;
  let model;if(provider==='gemini'){const models=await api('ai/models');if(!models.length)throw Error('Khóa Google chưa có model hỗ trợ tạo nội dung');const preferred=['gemini-2.5-flash-lite','gemini-2.5-flash'].find(id=>models.some(m=>m.id===id));model=useDefault?(preferred||models[0].id):await choose('Chọn model Gemini',models.map(m=>[m.id,`${m.name} (${m.id})`]),'Một số model có thể tính phí. Kiểm tra hạn mức trong Google AI Studio.',preferred);if(!model)return}
  if(aiRunning.has(task.id))return toast('AI đang xử lý việc này, chờ chút...');aiRunning.add(task.id);const started=Date.now(),label=`${AI_NAMES[provider]}${useDefault?' (mặc định)':''}`;
  const tick=()=>{const t=document.querySelector('#toast');if(!t)return;clearTimeout(toast.timer);t.textContent=`Trưởng phòng ${dept(task.department)} (${label}) đang xử lý “${task.title}”… ${Math.round((Date.now()-started)/1000)} giây (thường 30–60 giây, đừng tải lại trang)`;t.classList.add('show')};
  tick();const timer=setInterval(tick,1000);document.querySelectorAll(`[data-id="${CSS.escape(task.id)}"] [data-act="ai"]`).forEach(b=>{b.disabled=true;b.textContent='Đang chạy…'});
  try{const run=await api('ai/run',{method:'POST',body:JSON.stringify({taskId:task.id,provider,model})});clearInterval(timer);
    if(run.transferred){await refresh();const moved=state.tasks.find(r=>r.id===task.id)||{...task,department:run.transferred.to,status:'pending',result:''};
      toast(`Trưởng phòng ${dept(run.transferred.from)} chuyển việc sang ${dept(run.transferred.to)}`);
      if(aiAuto.active){aiRunning.delete(task.id);clearInterval(timer);setTimeout(()=>runAI(moved).catch(e=>toast(e.message)),1500);return}
      return showTaskResult(moved)}
    toast(`AI đã làm xong · ${Number((run.usage?.input||0)+(run.usage?.output||0)).toLocaleString('vi-VN')} token`);await refresh();
    showTaskResult(state.tasks.find(r=>r.id===task.id)||{...task,result:run.result,status:run.status})}
  finally{clearInterval(timer);aiRunning.delete(task.id)}
}
const aiRunning=new Set();
// Auto mode: the department head (AI) takes the new task right away; the cron picks up anything this misses.
function autoStart(task){if(!aiAuto.active||!task?.id||task.review_status!=='approved')return;toast(`Đã giao cho Trưởng phòng ${dept(task.department)} (AI)`);setTimeout(()=>runAI(task).catch(e=>toast(e.message)),400)}
setInterval(()=>{if(!aiAuto.active||!online||!user||document.hidden||document.querySelector('dialog[open]')||aiRunning.size)return;if(state.tasks.some(t=>t.review_status==='approved'&&['pending','active'].includes(t.status)&&!t.result))refresh()},20000);
function choose(title,options,note,preferred){return new Promise(resolve=>{const dialog=document.createElement('dialog');dialog.innerHTML=`<form method="dialog"><div class="dialog-head"><h3>${esc(title)}</h3></div><label>Lựa chọn<select name="choice">${options.map(([v,l])=>`<option value="${esc(v)}" ${v===preferred?'selected':''}>${esc(l)}</option>`).join('')}</select></label>${note?`<p class="model-note">${esc(note)}</p>`:''}<div class="dialog-actions"><button value="cancel" class="ghost">Hủy</button><button value="ok" class="primary">Tiếp tục</button></div></form>`;document.body.append(dialog);dialog.addEventListener('close',()=>{const v=dialog.returnValue==='ok'?dialog.querySelector('select').value:null;dialog.remove();resolve(v)},{once:true});dialog.showModal()})}
function useEditor(title,fields,submitLabel,onSubmit){const dialog=document.querySelector('#editor');dialog.classList.toggle('compact',/^(Đăng nhập|Khởi tạo|Đổi mật khẩu|Đặt lại mật khẩu|Khôi phục)/.test(title));dialog.classList.toggle('reading',fields.includes('result-content'));document.querySelector('#editor-title').textContent=title;document.querySelector('#editor-fields').innerHTML=fields;const form=document.querySelector('#editor-form');form.querySelector('button.primary').textContent=submitLabel;form.querySelector('button.primary').hidden=!submitLabel;form.onsubmit=async e=>{e.preventDefault();try{await onSubmit(Object.fromEntries(new FormData(form).entries()))}catch(error){toast(error.message)}};if(!dialog.open)dialog.showModal();return dialog}
// Minimal, safe Markdown for AI output: escape first, then headings, bold, lists, paragraphs.
function md(text){const inline=x=>x.replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/`([^`]+)`/g,'<code>$1</code>');let html='',list='';
  const close=()=>{if(list){html+=`</${list}>`;list=''}};
  for(const raw of esc(text).split('\n')){const line=raw.trimEnd();let m;
    if(m=line.match(/^(#{1,4})\s+(.*)$/)){close();html+=`<h${Math.min(6,m[1].length+2)}>${inline(m[2])}</h${Math.min(6,m[1].length+2)}>`}
    else if(m=line.match(/^\s*[-*•]\s+(.*)$/)){if(list!=='ul'){close();html+='<ul>';list='ul'}html+=`<li>${inline(m[1])}</li>`}
    else if(m=line.match(/^\s*\d+[.)]\s+(.*)$/)){if(list!=='ol'){close();html+='<ol>';list='ol'}html+=`<li>${inline(m[1])}</li>`}
    else if(/^-{3,}$/.test(line.trim())){close();html+='<hr>'}
    else if(!line.trim())close();
    else{close();html+=`<p>${inline(line)}</p>`}}
  close();return html}
function showTaskResult(task){
  const canRun=online&&user&&task.review_status==='approved'&&(can('manager')||aiAuto.active&&can('member')),review=statusKey(task.status)==='review';
  const fields=`<p class="result-meta"><b>${esc(task.title)}</b><span class="chip">⌂ ${esc(dept(task.department))}</span><span class="chip s-${statusKey(task.status)}">${STATUS[statusKey(task.status)]}</span></p>
    <div class="result-bar"><label>Lần chạy<select id="run-pick"><option value="">Kết quả hiện tại</option></select></label><span id="run-info" class="model-note"></span><span class="spacer"></span><button type="button" class="ghost" id="copy-result">Sao chép</button>${canRun?'<button type="button" class="ghost" id="rerun">↻ Chạy lại</button>':''}<button type="button" class="ghost" id="rework">↺ Trả lại để làm tiếp</button></div>
    <div class="result-content md" id="result-body">${md(task.result||'Chưa có kết quả. Xem các lần chạy trước trong ô "Lần chạy".')}</div>`;
  useEditor('Kết quả công việc',fields,review&&can('manager')?'Xác nhận hoàn thành':'',async()=>{await updateRow('tasks',task,{status:'completed'},'Đã xác nhận hoàn thành');closeEditor()});
  let shown=task.result||'';const body=document.querySelector('#result-body'),info=document.querySelector('#run-info'),pick=document.querySelector('#run-pick');
  document.querySelector('#copy-result').onclick=async()=>{try{await navigator.clipboard.writeText(shown);toast('Đã sao chép kết quả')}catch{toast('Trình duyệt không cho sao chép')}};
  document.querySelector('#rework').onclick=async()=>{try{await updateRow('tasks',task,{status:'active'},'Đã trả lại công việc');closeEditor()}catch(e){toast(e.message)}};
  const rerun=document.querySelector('#rerun');if(rerun)rerun.onclick=()=>{closeEditor();runAI(task).catch(e=>toast(e.message))};
  if(!(online&&user))return;
  api('ai/history?taskId='+encodeURIComponent(task.id)).then(runs=>{
    if(!runs.length){info.textContent='Chưa có lần chạy AI nào được lưu.';return}
    const label=r=>{const to=r.status==='ok'&&r.output?/CHUY[ỂE]N\s+PH[ÒO]NG\s*\**\s*[:：]\s*\**\s*(d\d{1,2})/i.exec(r.output.split('\n').slice(0,3).join('\n'))?.[1]:null;
      return `${when(r.created_at)} · ${r.department?dept(r.department):'?'}${to?` → chuyển ${dept(to.toLowerCase())}`:''} · ${r.status==='ok'?'xong':r.status==='error'?'lỗi':'đang chạy'}`};
    pick.innerHTML=`<option value="">Kết quả hiện tại</option>`+runs.map((r,k)=>`<option value="${k}">${esc(label(r))}</option>`).join('');
    info.textContent=`${runs.length} lần chạy được lưu`;
    pick.onchange=()=>{const r=runs[Number(pick.value)];if(pick.value===''||!r){shown=task.result||'';body.innerHTML=md(shown||'Chưa có kết quả.');info.textContent=`${runs.length} lần chạy được lưu`;return}
      shown=r.output||r.error||'';body.innerHTML=r.output?md(r.output):`<p>${r.status==='error'?'Lỗi: '+esc(r.error):'Lần chạy này chưa có nội dung.'}</p>`;
      info.textContent=`${esc(r.provider)} ${esc(r.model||'')} · ${Number(r.input_tokens+r.output_tokens).toLocaleString('vi-VN')} token${r.actor?` · ${r.actor}`:' · tự động'}`};
    if(!task.result){pick.value='0';pick.onchange()}
  }).catch(()=>{info.textContent='Không tải được lịch sử chạy.'})}
function showDocument(doc){useEditor(doc.title,`<div class="result-content md">${md(doc.content||'')||'Trống'}</div>`,'',async()=>{})}
async function planProject(project){if(!online||!user)return toast('Đăng nhập D1 để tạo kế hoạch dự án');if(!confirm(`Tạo 5 công việc cho dự án “${project.name}”?`))return;await api('projects/'+project.id+'/plan',{method:'POST'});tab='tasks';await refresh();toast('Đã tạo kế hoạch 5 giai đoạn để phê duyệt')}
async function showProjectReport(project){if(!online||!user)return toast('Đăng nhập D1 để xem báo cáo');const report=await api('projects/'+project.id+'/report');const s=report.summary;useEditor('Báo cáo · '+project.name,`<div class="result-content"><p>Tiến độ: <b>${s.progress}%</b> · ${s.completed}/${s.total} công việc hoàn thành</p><p>Chờ kiểm tra: ${s.review} · Chưa hoàn thành: ${s.pending}</p><p>Thu: ${money(s.income)} · Chi: ${money(s.expense)} · Còn lại: ${money(s.balance)}</p><hr>${report.tasks.map(t=>`<p>${esc(t.title)} · ${esc(dept(t.department))} · ${STATUS[statusKey(t.status)]}</p>`).join('')||'<p>Chưa có công việc.</p>'}</div>`,'Đóng',async()=>closeEditor())}

// ---------- create / edit ----------
const labels={title:'Tiêu đề',name:'Tên',description:'Mô tả',department:'Phòng ban',priority:'Mức ưu tiên',role:'Vai trò',email:'Email',content:'Nội dung',starts_at:'Bắt đầu',ends_at:'Kết thúc',amount_cents:'Số tiền (VND)',type:'Loại',password:'Mật khẩu (ít nhất 12 ký tự)',status:'Trạng thái',gender:'Giới tính'};
const forms={tasks:[['title','text'],['description','textarea'],['department','department'],['priority','select:normal=Bình thường,high=Cao,urgent=Khẩn']],projects:[['name','text'],['description','textarea'],['status','select:active=Đang chạy,paused=Tạm dừng,done=Hoàn tất']],employees:[['name','text'],['gender','select:male=Nam,female=Nữ'],['role','text'],['department','department'],['email','email'],['status','select:active=Đang làm việc,leave=Nghỉ phép,inactive=Đã nghỉ']],documents:[['title','text'],['content','textarea']],events:[['title','text'],['starts_at','datetime-local'],['ends_at','datetime-local']],budget:[['title','text'],['amount_cents','number'],['type','select:expense=Chi,income=Thu']],users:[['email','email'],['name','text'],['role','select:member=Thành viên,manager=Quản lý,viewer=Người xem,admin=Quản trị'],['password','password']]};
const localInput=v=>{if(!v)return '';const d=new Date(v);if(isNaN(d))return '';const p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`};
function field([name,type],row){const value=row?.[name]??(name==='department'?taskTarget(selected)||'d1':'');const required=['name','title','email','password','starts_at','ends_at','amount_cents'].includes(name)&&!(row&&name==='password');
  if(type==='textarea')return `<label>${labels[name]}<textarea name="${name}" rows="4">${esc(value)}</textarea></label>`;
  if(type==='department')return `<label>${labels[name]}<select name="${name}">${departments.map(d=>`<option value="${d.id}" ${d.id===value?'selected':''}>${esc(d.name)}</option>`).join('')}</select></label>`;
  if(type.startsWith('select:'))return `<label>${labels[name]}<select name="${name}">${type.slice(7).split(',').map(o=>{const [v,l]=o.split('=');return `<option value="${v}" ${v===value?'selected':''}>${l||v}</option>`}).join('')}</select></label>`;
  const v=type==='datetime-local'?localInput(value):value;
  return `<label>${labels[name]}<input name="${name}" type="${type}" value="${esc(v)}" ${required?'required':''} ${type==='password'?'minlength="12" autocomplete="new-password"':''} ${type==='number'?'min="0" step="1"':''}></label>`}
function openEditor(row=null){if(!forms[tab])return;const fields=forms[tab].filter(f=>!(row&&tab==='users'));const title=(row?'Sửa ':'Thêm ')+tabs.find(t=>t[0]===tab)[1].toLowerCase();useEditor(title,fields.map(f=>field(f,row)).join(''),'Lưu',data=>saveEditor(data,row))}
function closeEditor(){document.querySelector('#editor')?.close()}
async function saveEditor(data,row){
  if(online&&!user)return toast('Đăng nhập trước khi lưu dữ liệu D1');
  if(tab==='budget')data.amount_cents=Number(data.amount_cents);
  if(tab==='events'){data.starts_at=new Date(data.starts_at).toISOString();data.ends_at=new Date(data.ends_at).toISOString();if(data.ends_at<data.starts_at)return toast('Thời gian kết thúc phải sau thời gian bắt đầu')}
  if(tab==='tasks'&&!row){data.review_status='required';data.department=data.department||assignDepartment(data.title)}
  if(online){const saved=await api(row?`${tab}/${row.id}`:tab,{method:row?'PATCH':'POST',body:JSON.stringify(data)});if(tab==='tasks'&&!row)autoStart(saved)}
  else{state[tab]=state[tab]||[];if(row)Object.assign(state[tab].find(x=>x.id===row.id)||{},data,{updated_at:new Date().toISOString()});else state[tab].unshift({...data,id:crypto.randomUUID(),created_at:new Date().toISOString(),status:data.status||'pending'});saveState(state)}
  closeEditor();await refresh();toast(online?(row?'Đã cập nhật':'Đã lưu'):'Đã lưu trên thiết bị; chưa đồng bộ D1');
}

// ---------- accounts ----------
function setupDialog(){useEditor('Khởi tạo chủ sở hữu','<p class="model-note">Hệ thống chưa có tài khoản. Nhập mã khởi tạo (ADMIN_BOOTSTRAP_TOKEN) để tạo chủ sở hữu đầu tiên. Bước này chỉ làm được một lần.</p><label>Mã khởi tạo<input name="token" type="password" autocomplete="off" required></label><label>Tên hiển thị<input name="name" type="text" value="Chủ sở hữu" required></label><label>Email<input name="email" type="email" autocomplete="username" required></label><label>Mật khẩu (ít nhất 12 ký tự)<input name="password" type="password" minlength="12" autocomplete="new-password" required></label>','Tạo tài khoản',async data=>{await api('bootstrap',{method:'POST',body:JSON.stringify(data)});setupRequired=false;const response=await api('login',{method:'POST',body:JSON.stringify({email:data.email,password:data.password})});user=response.user;closeEditor();render();await refresh();toast('Đã tạo chủ sở hữu và đăng nhập')})}
function loginDialog(){useEditor('Đăng nhập','<label>Email<input name="email" type="email" autocomplete="username" required></label><label>Mật khẩu<input name="password" type="password" autocomplete="current-password" required></label><button type="button" class="link" id="recover-owner">Khôi phục chủ sở hữu</button>','Đăng nhập',async data=>{const response=await api('login',{method:'POST',body:JSON.stringify(data)});user=response.user;closeEditor();render();await refresh();toast('Đã đăng nhập')});document.querySelector('#recover-owner').onclick=recoverOwnerDialog}
function passwordDialog(){useEditor('Đổi mật khẩu','<label>Mật khẩu hiện tại<input name="currentPassword" type="password" autocomplete="current-password" required></label><label>Mật khẩu mới (ít nhất 12 ký tự)<input name="newPassword" type="password" minlength="12" autocomplete="new-password" required></label>','Đổi mật khẩu',async data=>{await api('me/password',{method:'POST',body:JSON.stringify(data)});closeEditor();toast('Đã đổi mật khẩu. Các phiên đăng nhập khác đã hết hiệu lực.')})}
function resetPasswordDialog(target){useEditor('Đặt lại mật khẩu · '+target.email,'<p class="model-note">Mọi phiên đăng nhập của người này sẽ hết hiệu lực. Gửi mật khẩu mới cho họ qua kênh riêng.</p><label>Mật khẩu mới (ít nhất 12 ký tự)<input name="newPassword" type="password" minlength="12" autocomplete="new-password" required></label>','Đặt lại',async data=>{await api('users/'+encodeURIComponent(target.id)+'/password',{method:'POST',body:JSON.stringify(data)});closeEditor();toast('Đã đặt lại mật khẩu')})}
function recoverOwnerDialog(){useEditor('Khôi phục chủ sở hữu','<p class="model-note">Cần mã ADMIN_BOOTSTRAP_TOKEN đã đặt trên Worker. Mọi phiên của chủ sở hữu sẽ bị đăng xuất.</p><label>Email chủ sở hữu<input name="email" type="email" required></label><label>Mã khôi phục<input name="token" type="password" autocomplete="off" required></label><label>Mật khẩu mới (ít nhất 12 ký tự)<input name="newPassword" type="password" minlength="12" autocomplete="new-password" required></label>','Khôi phục',async data=>{await api('recover-owner',{method:'POST',body:JSON.stringify(data)});toast('Đã đặt mật khẩu mới. Hãy đăng nhập lại.');loginDialog()})}

// build the screen once, after we know who is signed in: rendering before detect() and again after it
// mounted the whole 3D office twice on every page load
app.innerHTML='<div class="boot">Đang tải văn phòng…</div>';detect();
// Service worker: check for a new deploy on every load and whenever the tab comes back,
// and reload once when a new worker takes over an already-open tab.
if('serviceWorker' in navigator){
  const hadController=!!navigator.serviceWorker.controller;let reloaded=false;
  // the page itself is fetched network-first, so a worker that takes over right after load changes nothing:
  // reload only a tab that has been open a while (it may be running an older build)
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(hadController&&!reloaded&&performance.now()>15000){reloaded=true;location.reload()}});
  addEventListener('load',()=>navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'}).then(r=>{r.update().catch(()=>{});document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')r.update().catch(()=>{})})}).catch(()=>{}));
}
