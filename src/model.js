// Phòng ban theo lĩnh vực hoạt động công khai của Phi Long Technology (philong.com.vn/gioi-thieu).
// Cơ cấu phòng ban nội bộ là giả định để vận hành app, không phải sơ đồ tổ chức chính thức.
export const company={name:'Phi Long Technology',legalName:'Công ty TNHH Công nghệ Tin học Phi Long',tagline:'Trung tâm điều hành'};
export const departments = [
  ['Ban Giám đốc','Board','Chiến lược, điều phối và phê duyệt'],
  ['Kinh doanh bán lẻ','Retail','Showroom 152 Hàm Nghi và 52 Nguyễn Văn Linh'],
  ['Khách hàng doanh nghiệp','B2B','Cơ quan, trường học, bệnh viện, ngân hàng, khu công nghiệp'],
  ['Giải pháp & Thi công CNTT','Solutions','Mạng, an ninh, viễn thông, phòng net / gaming center'],
  ['Kỹ thuật & Bảo hành','Service','Bảo hành, sửa chữa, lắp ráp PC'],
  ['Marketing & TMĐT','Marketing','Website, nội dung, quảng cáo, khuyến mãi'],
  ['Chăm sóc khách hàng','Care','Hotline / Zalo, phản hồi và khiếu nại'],
  ['Mua hàng & Kho vận','Supply','Nhập hàng từ hãng, tồn kho, giao hàng'],
  ['Kế toán – Tài chính','Finance','Ngân sách, công nợ, hóa đơn, báo cáo'],
  ['Nhân sự – Đào tạo','People','Tuyển dụng, đào tạo, chế độ'],
  ['Chi nhánh Huế','Huế','Showroom 48 Hùng Vương, TP. Huế'],
  ['Quản lý tòa nhà','Facilities','Vận hành tòa nhà, mặt bằng, an toàn']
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
  [/bảo hành|sửa chữa|sửa máy|lắp ráp|cài đặt|kỹ thuật viên/,'d5'],
  [/huế|hùng vương/,'d11'],
  [/tòa nhà|thang máy|điện nước|mặt bằng|cho thuê|phòng cháy/,'d12'],
  [/doanh nghiệp|dự án|đấu thầu|báo giá|cơ quan|trường học|bệnh viện|ngân hàng/,'d3'],
  [/mạng|wifi|camera|an ninh|thi công|giải pháp|máy chủ|server|phòng net|gaming center/,'d4'],
  [/nhập hàng|tồn kho|kho hàng|giao hàng|nhà cung cấp/,'d8'],
  [/khiếu nại|hỗ trợ|hotline|zalo|đánh giá|phản hồi/,'d7'],
  [/website|quảng cáo|seo|nội dung|facebook|khuyến mãi|livestream/,'d6'],
  [/ngân sách|chi phí|doanh thu|công nợ|hóa đơn|thuế|kế toán/,'d9'],
  [/tuyển dụng|nhân viên|đào tạo|lương/,'d10'],
  [/showroom|bán lẻ|laptop|bán hàng|đơn hàng|khách lẻ/,'d2']
];
export function assignDepartment(text){const s=String(text||'').toLowerCase();return (routing.find(([re])=>re.test(s))||[null,'d1'])[1]}
// Shared spaces beside the 12 departments. `tasksFrom` decides which tasks their screens show.
export const sharedSpaces=[
  {id:'a1',name:'Phòng Chủ tịch',role:'Chairman',description:'Quyết định chiến lược và phê duyệt cuối cùng',kind:'chairman',tasksFrom:'d1'},
  {id:'a2',name:'Phòng họp',role:'Meeting',description:'Họp điều phối giữa các phòng ban và chi nhánh',kind:'meeting',tasksFrom:'review'},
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
// Tòa nhà 52 Nguyễn Văn Linh, Đà Nẵng: 17 tầng (nguồn: tin tuyển dụng Phi Long trên LinkedIn).
// Phân bổ phòng ban theo tầng dưới đây là GIẢ ĐỊNH để minh họa, không phải sơ đồ thực tế — sửa tại đây.
export const buildingFloors=[
  {label:'Tầng 1 · Sảnh lễ tân & Showroom',space:'d2'},
  {label:'Tầng 2 · Showroom phụ kiện',space:'d2'},
  {label:'Tầng 3 · Kỹ thuật & Bảo hành',space:'d5'},
  {label:'Tầng 4 · Chăm sóc khách hàng',space:'d7'},
  {label:'Tầng 5 · Mua hàng & Kho vận',space:'d8'},
  {label:'Tầng 6 · Khách hàng doanh nghiệp',space:'d3'},
  {label:'Tầng 7 · Giải pháp & Thi công CNTT',space:'d4'},
  {label:'Tầng 8 · Marketing & TMĐT',space:'d6'},
  {label:'Tầng 9 · Kế toán – Tài chính',space:'d9'},
  {label:'Tầng 10 · Nhân sự – Đào tạo',space:'d10'},
  {label:'Tầng 11 · Quản lý tòa nhà',space:'d12'},
  {label:'Tầng 12 · Sân vườn & hồ bơi',space:null},
  {label:'Tầng 13 · Phòng họp',space:'a2'},
  {label:'Tầng 14 · Trung tâm điều hành',space:'a3'},
  {label:'Tầng 15 · Ban Giám đốc',space:'d1'},
  {label:'Tầng 16 · Phòng Chủ tịch',space:'a1'},
  {label:'Tầng 17 · Sân thượng',space:null}
];
