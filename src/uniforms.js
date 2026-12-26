// Staff design for SERVICE 24/7: one look per department.
// Every look shares the brand: an ID card on a lanyard in the department colour, and the company green (#155a47) / orange (#fc8823).
// `style` picks the garment cut in human.js: suit, blazer, polo, vest, hoodie, shirt, tech.
export const BRAND={green:'#155a47',orange:'#fc8823'};

export const DEPT_UNIFORMS={
  d1:{name:'Ban Giám đốc',style:'suit',color:'#c9a15a',jacket:'#20252e',top:'#f4f1ea',bottom:'#20252e',tie:'#6b1f2a',pocket:'#c9a15a',skirtF:true,
    note:'Vest than chì may đo, sơ mi trắng, cà vạt đỏ rượu, khăn cài túi vàng đồng. Nữ: vest và chân váy bút chì cùng màu.'},
  d2:{name:'Rao vặt & Chợ phiên',style:'polo',color:BRAND.orange,top:BRAND.orange,collar:BRAND.green,bottom:'#c8b48f',prop:'tablet',
    note:'Áo polo cam thương hiệu cổ xanh, quần kaki be. Cầm máy tính bảng để duyệt và hỗ trợ đăng tin.'},
  d3:{name:'Phát triển đối tác',style:'blazer',color:'#4f8fd6',jacket:'#1f3a63',top:'#dbe7f4',bottom:'#3a4250',pocket:BRAND.green,prop:'folder',
    note:'Blazer xanh navy, sơ mi xanh nhạt không cà vạt, khăn cài túi xanh thương hiệu. Cầm bìa hồ sơ hợp đồng đối tác.'},
  d4:{name:'Kỹ thuật nền tảng',style:'hoodie',color:'#4fd1c5',jacket:'#2a2f3a',top:'#3a4150',trim:'#4fd1c5',bottom:'#2f3f5c',prop:'laptop',
    note:'Áo hoodie xám than viền ngọc, quần jean. Kỹ sư mang laptop, phong cách thoải mái.'},
  d5:{name:'Ngành hàng Dịch vụ 24/7',style:'tech',color:'#19c2c8',prop:'toolbox',
    note:'Đồng phục kỹ thuật viên xanh teal viền cyan, quần túi hộp. Mang hộp dụng cụ và máy tính bảng nhận đơn.'},
  d6:{name:'Marketing & Tăng trưởng',style:'blazer',color:'#e56b6b',jacket:'#d9605a',top:'#1d1f24',bottom:'#2c3240',prop:'phone',
    note:'Blazer san hô trên áo thun đen, quần jean tối. Năng động, sáng tạo; cầm điện thoại quay nội dung.'},
  d7:{name:'Hỗ trợ khách hàng',style:'vest',color:BRAND.green,jacket:BRAND.green,top:'#f6f4ef',bottom:'#2a2f38',headset:true,
    note:'Gile xanh thương hiệu trên sơ mi trắng, tai nghe có micro để nghe máy tổng đài.'},
  d8:{name:'Doanh nghiệp & Nhà thầu',style:'blazer',color:'#b9824a',jacket:'#6b4a2e',top:'#e7edf3',bottom:'#3b3f46',tie:'#1f3a6d',prop:'clipboard',
    note:'Blazer nâu tweed, sơ mi trắng, cà vạt xanh đậm. Cầm bảng kẹp hồ sơ khảo sát công trình.'},
  d9:{name:'Kế toán – Gói tin',style:'vest',color:'#7cc47f',jacket:'#2c3e50',top:'#ffffff',bottom:'#2c3e50',tie:'#3a5a40',glasses:true,skirtF:true,
    note:'Gile xanh đen trên sơ mi trắng, cà vạt xanh rêu, kính gọng mảnh. Gọn gàng, chính xác.'},
  d10:{name:'Nhân sự – Hành chính',style:'blazer',color:'#b9a6e0',jacket:'#8e7cc3',top:'#f7f3fb',bottom:'#4a4458',prop:'clipboard',skirtF:true,
    note:'Blazer tím oải hương trên áo trắng, chân váy hoặc quần xám tím. Thân thiện, cầm bảng kẹp danh sách.'},
  d11:{name:'Kiểm duyệt & Xác minh',style:'shirt',color:'#e56b6b',top:'#22252b',bottom:'#22252b',tie:'#a32630',prop:'tablet',shield:true,
    note:'Sơ mi đen, cà vạt đỏ, phù hiệu khiên bạc trên ngực. Cầm máy tính bảng soi tin vi phạm.'},
  d12:{name:'Vận hành đơn & Khiếu nại',style:'polo',color:'#5fb39a',top:BRAND.green,collar:BRAND.orange,bottom:'#2a2f38',headset:true,prop:'tablet',
    note:'Áo polo xanh thương hiệu cổ cam, tai nghe một bên để điều phối đơn và xử lý khiếu nại.'}
};

// buildHuman options for a department's staff member. mode: 'sit' | 'stand' | 'walk'. Props only in standing/walking hands.
export function uniformLook(deptId,{mode='sit',rnd=Math.random}={}){
  const u=DEPT_UNIFORMS[deptId];if(!u)return undefined;
  if(u.style==='tech')return {uniform:'tech',tablet:mode==='stand',toolbox:mode==='walk'||(mode==='stand'&&rnd()<.5),badge:u.color};
  const hands=mode!=='sit';
  return {outfit:u.style,jacket:['suit','blazer','vest','hoodie'].includes(u.style)?u.jacket:null,top:u.top,bottom:u.bottom,
    tie:u.tie||false,collarColor:u.collar,pocket:u.pocket,trim:u.trim,badge:u.color,headset:!!u.headset,shield:!!u.shield,
    glasses:u.glasses?true:undefined,skirtOk:!!u.skirtF,
    tablet:hands&&u.prop==='tablet',toolbox:hands&&u.prop==='toolbox',clipboard:hands&&u.prop==='clipboard',folder:hands&&u.prop==='folder',
    laptop:hands&&u.prop==='laptop',phone:hands&&u.prop==='phone'};
}
