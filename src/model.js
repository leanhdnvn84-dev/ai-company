export const departments = [
  ['Điều hành','CEO','Chiến lược, quyết định và phê duyệt'],
  ['Sản phẩm','Product','Lộ trình, yêu cầu và ưu tiên'],
  ['Kỹ thuật','Engineering','Kiến trúc, phát triển và vận hành'],
  ['Thiết kế','Design','Trải nghiệm và giao diện'],
  ['Tiếp thị','Marketing','Nội dung và tăng trưởng'],
  ['Kinh doanh','Sales','Khách hàng và doanh thu'],
  ['Chăm sóc khách hàng','Support','Hỗ trợ và phản hồi'],
  ['Nhân sự','People','Tuyển dụng và phát triển'],
  ['Tài chính','Finance','Ngân sách và báo cáo'],
  ['Pháp lý','Legal','Hợp đồng và tuân thủ'],
  ['Dữ liệu','Data','Đo lường và phân tích'],
  ['Kiểm thử','QA','Chất lượng và kiểm tra']
].map(([name,role,description],i)=>({id:`d${i+1}`,name,role,description}));
export const defaultState = {projects:[],tasks:[],employees:[],documents:[],events:[],budget:[],activity:[]};
export function loadState(){try {const value=JSON.parse(localStorage.getItem('aico-v3-state'));return {...structuredClone(defaultState),...value}}catch{return structuredClone(defaultState)}}
export function saveState(state){localStorage.setItem('aico-v3-state',JSON.stringify(state))}
export function createTask(state,{title,department,projectId='',priority='normal'}){
  if(!title?.trim())throw Error('Cần nhập nội dung công việc');
  const task={id:crypto.randomUUID(),title:title.trim(),department,projectId,priority,status:'pending',createdAt:new Date().toISOString(),review:'required'};
  state.tasks.unshift(task);state.activity.unshift({id:crypto.randomUUID(),at:task.createdAt,text:`Đã tạo việc: ${task.title}`});return task;
}
export function assignDepartment(text){const s=text.toLowerCase();const rules=[[/giao diện|thiết kế|ux|ui/,'d4'],[/lỗi|kiểm thử|test|qa/,'d12'],[/mã|api|triển khai|website|code/,'d3'],[/khách hàng|hỗ trợ|khiếu nại/,'d7'],[/ngân sách|chi phí|doanh thu/,'d9'],[/dữ liệu|báo cáo|phân tích/,'d11'],[/nội dung|quảng cáo|seo/,'d5'],[/bán hàng|đơn hàng/,'d6'],[/tuyển dụng|nhân viên/,'d8'],[/hợp đồng|pháp lý/,'d10']];return (rules.find(([re])=>re.test(s))||[null,'d2'])[1]}
// Shared spaces beside the 12 departments. `tasksFrom` decides which tasks their screens show.
export const sharedSpaces=[
  {id:'a1',name:'Phòng Chủ tịch',role:'Chairman',description:'Quyết định chiến lược và phê duyệt cuối cùng',kind:'chairman',tasksFrom:'d1'},
  {id:'a2',name:'Phòng họp',role:'Meeting',description:'Họp điều phối giữa các phòng ban',kind:'meeting',tasksFrom:'review'},
  {id:'a3',name:'Trung tâm điều hành',role:'Operations',description:'Giám sát toàn bộ công việc theo thời gian thực',kind:'ops',tasksFrom:'all'}
];
export const findSpace=id=>departments.find(d=>d.id===id)||sharedSpaces.find(s=>s.id===id)||null;
export function tasksForSpace(id,tasks){
  const rows=tasks||[],space=sharedSpaces.find(s=>s.id===id);
  if(!space)return rows.filter(t=>t.department===id);
  if(space.tasksFrom==='all')return rows.filter(t=>t.status!=='completed');
  if(space.tasksFrom==='review')return rows.filter(t=>t.status==='review');
  return rows.filter(t=>t.department===space.tasksFrom);
}
