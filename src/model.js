// Phòng ban suy ra từ cách SERVICE 24/7 vận hành theo chính website của họ (đọc ngày 2026-12-16):
// service247.com.vn, /gioi-thieu, /quy-che-hoat-dong, /bang-gia-dang-tin, /doi-tac, /dich-vu.
// Đây là cơ cấu đề xuất cho app, không phải sơ đồ tổ chức chính thức. Chi tiết: docs/SERVICE247-PROFILE.md.
export const company={name:'SERVICE 24/7',legalName:'SERVICE 24/7',tagline:'Trung tâm điều hành'};
export const departments = [
  ['Ban Giám đốc','Board','Chiến lược, quy chế hoạt động, pháp lý'],
  ['Rao vặt & Chợ phiên','Listings','Mua bán, nhà đất, xe cộ, việc làm, chợ phiên'],
  ['Phát triển đối tác','Partners','Tuyển thợ và nhà cung cấp, đăng ký hộ qua điện thoại'],
  ['Kỹ thuật nền tảng','Platform','Website, ứng dụng, máy chủ, bảo mật dữ liệu'],
  ['Ngành hàng Dịch vụ 24/7','Services','Danh mục điện lạnh, điện nước, vệ sinh, giúp việc; gói giá'],
  ['Marketing & Tăng trưởng','Marketing','Quảng cáo, SEO, nội dung, ưu đãi ra mắt'],
  ['Hỗ trợ khách hàng','Care','Hộp thư liên hệ, hướng dẫn đăng tin, an toàn mua bán'],
  ['Doanh nghiệp & Nhà thầu','Business','Hồ sơ doanh nghiệp, yêu cầu báo giá, xây dựng'],
  ['Kế toán – Gói tin','Finance','Gói VIP, ưu tiên, đẩy tin; đối soát chuyển khoản, hóa đơn'],
  ['Nhân sự – Hành chính','People','Tuyển dụng, đào tạo, chế độ, hành chính'],
  ['Kiểm duyệt & Xác minh','Trust','Duyệt tin, báo cáo vi phạm, xác minh hồ sơ và MST'],
  ['Vận hành đơn & Khiếu nại','Orders','Theo dõi đơn từ xác nhận tới nghiệm thu, giải quyết khiếu nại']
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
  [/khiếu nại|tranh chấp|nghiệm thu|đơn dịch vụ|trạng thái đơn|hủy đơn|phân công/,'d12'],
  [/kiểm duyệt|duyệt tin|vi phạm|tin rác|lừa đảo|xác minh|giấy tờ|cccd|mã số thuế|mst/,'d11'],
  [/doanh nghiệp|nhà thầu|báo giá|xây dựng|danh bạ/,'d8'],
  [/gói vip|tin vip|ưu tiên|đẩy tin|đối soát|chuyển khoản|hóa đơn|doanh thu|kế toán|thuế/,'d9'],
  [/website|ứng dụng|máy chủ|server|lỗi hệ thống|bảo mật|tính năng/,'d4'],
  [/đối tác|tuyển thợ|nhà cung cấp|đăng ký hộ/,'d3'],
  [/máy lạnh|điện lạnh|máy giặt|điện nước|vệ sinh|giúp việc|dọn nhà|chuyển nhà|gói giá|danh mục dịch vụ/,'d5'],
  [/hỗ trợ|liên hệ|hộp thư|email|hướng dẫn|an toàn mua bán/,'d7'],
  [/quảng cáo|seo|nội dung|facebook|khuyến mãi|ưu đãi|truyền thông/,'d6'],
  [/tuyển dụng|nhân viên|đào tạo|lương|hành chính/,'d10'],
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
