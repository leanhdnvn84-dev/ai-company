// Phòng ban theo các mảng hoạt động công khai của SERVICE 24/7 (service247.com.vn, service247.com.vn/gioi-thieu):
// sàn rao vặt, đặt dịch vụ tại nhà với nhà cung cấp đã xác minh, duyệt tin, theo dõi đơn và khiếu nại ở Đà Nẵng.
// Cơ cấu phòng ban nội bộ là giả định để vận hành app, không phải sơ đồ tổ chức chính thức.
export const company={name:'SERVICE 24/7',legalName:'SERVICE 24/7',tagline:'Trung tâm điều hành'};
export const departments = [
  ['Ban Giám đốc','Board','Chiến lược, phê duyệt và điều phối toàn sàn'],
  ['Rao vặt & Chợ phiên','Listings','Mua bán, nhà đất, xe cộ, điện tử – tin học, việc làm'],
  ['Đối tác & Xác minh','Partners','Duyệt hồ sơ nhà cung cấp, gói giá, ký hợp tác'],
  ['Kỹ thuật nền tảng','Platform','Website, ứng dụng, máy chủ, bảo mật dữ liệu'],
  ['Sửa chữa & Dịch vụ tại nhà','HomeService','Điện, nước, máy lạnh, máy giặt, giúp việc, vệ sinh'],
  ['Marketing & Truyền thông','Marketing','Quảng cáo, SEO, nội dung, khuyến mãi'],
  ['Tổng đài CSKH 24/7','Care','Hotline, Zalo, hỗ trợ người đăng tin và khách đặt dịch vụ'],
  ['Vận chuyển – Chuyển nhà','Moving','Chuyển nhà, chuyển văn phòng, giao nhận, bốc xếp'],
  ['Kế toán – Thanh toán','Finance','Thu phí đối tác, đối soát, hóa đơn, báo cáo'],
  ['Nhân sự – Đào tạo','People','Tuyển dụng, đào tạo nhân viên và thợ đối tác'],
  ['Kiểm duyệt & Khiếu nại','Trust','Duyệt tin trước khi hiển thị, khiếu nại, nghiệm thu'],
  ['Điều phối & Giám sát đơn','Dispatch','Phân công thợ, theo dõi check-in, trạng thái đơn']
].map(([name,role,description],i)=>({id:`d${i+1}`,name,role,description}));
export const defaultState = {projects:[],tasks:[],employees:[],documents:[],events:[],budget:[],activity:[]};
export function loadState(){try {const value=JSON.parse(localStorage.getItem('aico-v3-state'));return {...structuredClone(defaultState),...value}}catch{return structuredClone(defaultState)}}
export function saveState(state){localStorage.setItem('aico-v3-state',JSON.stringify(state))}
export function createTask(state,{title,department,projectId='',priority='normal'}){
  if(!title?.trim())throw Error('Cần nhập nội dung công việc');
  const task={id:crypto.randomUUID(),title:title.trim(),department,projectId,priority,status:'pending',createdAt:new Date().toISOString(),review:'required'};
  state.tasks.unshift(task);state.activity.unshift({id:crypto.randomUUID(),at:task.createdAt,text:`Đã tạo việc: ${task.title}`});return task;
}
const routing=[
  [/khiếu nại|nghiệm thu|kiểm duyệt|duyệt tin|tin rác|lừa đảo|vi phạm/,'d11'],
  [/điều phối|phân công|check-in|lịch hẹn|đơn dịch vụ|đặt lịch/,'d12'],
  [/chuyển nhà|vận chuyển|chuyển văn phòng|giao nhận|bốc xếp/,'d8'],
  [/website|ứng dụng|máy chủ|server|lỗi hệ thống|bảo mật|tính năng/,'d4'],
  [/sửa|bảo trì|máy lạnh|máy giặt|điện nước|thợ điện|giúp việc|vệ sinh|dọn nhà/,'d5'],
  [/đối tác|nhà cung cấp|xác minh|hồ sơ thợ|gói giá|hợp tác/,'d3'],
  [/hotline|zalo|tổng đài|hỗ trợ|phản hồi|cskh/,'d7'],
  [/quảng cáo|seo|nội dung|facebook|khuyến mãi|livestream|truyền thông/,'d6'],
  [/ngân sách|chi phí|doanh thu|đối soát|thanh toán|hóa đơn|thuế|kế toán|thu phí/,'d9'],
  [/tuyển dụng|nhân viên|đào tạo|lương/,'d10'],
  [/rao vặt|đăng tin|tin đăng|mua bán|chợ phiên|nhà đất|bất động sản|xe cộ|việc làm/,'d2']
];
export function assignDepartment(text){const s=String(text||'').toLowerCase();return (routing.find(([re])=>re.test(s))||[null,'d1'])[1]}
// Shared spaces beside the 12 departments. `tasksFrom` decides which tasks their screens show.
export const sharedSpaces=[
  {id:'a1',name:'Phòng Giám đốc',role:'Director',description:'Giám đốc điều hành, quyết định và phê duyệt cuối cùng',kind:'director',tasksFrom:'d1'},
  {id:'a2',name:'Phòng họp',role:'Meeting',description:'Họp điều phối giữa các phòng ban và đối tác',kind:'meeting',tasksFrom:'review'},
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
