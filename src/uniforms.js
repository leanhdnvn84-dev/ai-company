// Staff design for SERVICE 24/7: one colour per department. `style` picks the garment cut in human.js.
export const BRAND={yellow:'#f2c230',brown:'#4a2c1a',cream:'#fbf3df'};
const BROWN=BRAND.brown;

// SERVICE 24/7 uniform, after the reference the user supplied: long-sleeve polo with a dark brown collar.
// Every department wears the same cut in its own colour, so a room reads at a glance; the colour also tints the ID lanyard.
// Field technicians (D5) wear the full reference look: yellow polo, brown apron with logo, yellow cap, wrench and pen.
export const DEPT_UNIFORMS={
  d1:{name:'Ban Giám đốc',style:'blazer',color:'#c99a2e',top:'#c99a2e',collar:BROWN,jacket:'#3b2417',bottom:'#2a1a12',pocket:BRAND.yellow,skirtF:true,
    note:'Polo vàng đồng cổ nâu, khoác blazer nâu sô-cô-la, khăn cài túi vàng. Màu đậm nhất trong bảng, dành cho lãnh đạo.'},
  d2:{name:'Rao vặt & Chợ phiên',style:'polo',color:'#f08a24',top:'#f08a24',collar:BROWN,bottom:'#3b2a20',prop:'tablet',
    note:'Polo cam cổ nâu, quần nâu. Cam là màu chợ phiên, nổi bật khi đứng quầy; cầm máy tính bảng duyệt tin.'},
  d3:{name:'Phát triển đối tác',style:'polo',color:'#2f7fd1',top:'#2f7fd1',collar:BROWN,bottom:'#2a2f38',prop:'folder',
    note:'Polo xanh dương cổ nâu, màu của sự tin cậy khi đi gặp đối tác; cầm bìa hồ sơ hợp đồng.'},
  d4:{name:'Kỹ thuật nền tảng',style:'polo',color:'#16a3a3',top:'#16a3a3',collar:BROWN,bottom:'#23303d',prop:'laptop',
    note:'Polo xanh ngọc cổ nâu, quần jean tối; kỹ sư mang laptop.'},
  d5:{name:'Ngành hàng Dịch vụ 24/7',style:'polo',color:BRAND.yellow,top:BRAND.yellow,collar:BROWN,bottom:'#3b2417',apron:BROWN,cap:BRAND.yellow,prop:'toolbox',
    note:'Theo ảnh mẫu: polo vàng cổ nâu, tạp dề nâu, mũ lưỡi trai vàng vành nâu, cờ lê và bút ở tạp dề. Đi lại mang hộp dụng cụ.'},
  d6:{name:'Marketing & Tăng trưởng',style:'polo',color:'#e0457b',top:'#e0457b',collar:BROWN,bottom:'#2c2430',prop:'phone',
    note:'Polo hồng cổ nâu, màu sáng tạo và năng động; cầm điện thoại quay nội dung.'},
  d7:{name:'Hỗ trợ khách hàng',style:'polo',color:'#43a047',top:'#43a047',collar:BROWN,bottom:'#2a2f2a',headset:true,
    note:'Polo xanh lá cổ nâu, màu thân thiện, dễ chịu; đeo tai nghe có micro để nghe tổng đài.'},
  d8:{name:'Doanh nghiệp & Nhà thầu',style:'polo',color:'#a0632e',top:'#a0632e',collar:BROWN,bottom:'#3a3028',prop:'clipboard',
    note:'Polo nâu đất cổ nâu đậm, màu công trình; cầm bảng kẹp hồ sơ khảo sát.'},
  d9:{name:'Kế toán – Gói tin',style:'polo',color:'#1f4e79',top:'#1f4e79',collar:BROWN,bottom:'#1f2a38',glasses:true,skirtF:true,
    note:'Polo xanh navy cổ nâu, kính gọng mảnh. Màu trầm cho bộ phận cần sự chính xác.'},
  d10:{name:'Nhân sự – Hành chính',style:'polo',color:'#8e63c9',top:'#8e63c9',collar:BROWN,bottom:'#3a3048',prop:'clipboard',skirtF:true,
    note:'Polo tím cổ nâu, màu mềm mại, gần gũi; cầm bảng kẹp danh sách nhân sự.'},
  d11:{name:'Kiểm duyệt & Xác minh',style:'polo',color:'#c62828',top:'#c62828',collar:BROWN,bottom:'#2a1f1f',prop:'tablet',shield:true,
    note:'Polo đỏ cổ nâu, phù hiệu khiên bạc trên ngực. Đỏ báo hiệu vai trò gác cổng, chặn tin vi phạm.'},
  d12:{name:'Vận hành đơn & Khiếu nại',style:'polo',color:'#5c7a8a',top:'#5c7a8a',collar:BROWN,bottom:'#26303a',headset:true,prop:'tablet',
    note:'Polo xám xanh cổ nâu, tai nghe để điều phối đơn; cầm máy tính bảng theo dõi khiếu nại.'}
};

// buildHuman options for a department's staff member. mode: 'sit' | 'stand' | 'walk'. Props only in standing/walking hands.
export function uniformLook(deptId,{mode='sit',rnd=Math.random}={}){
  const u=DEPT_UNIFORMS[deptId];if(!u)return undefined;
  if(u.style==='tech')return {uniform:'tech',tablet:mode==='stand',toolbox:mode==='walk'||(mode==='stand'&&rnd()<.5),badge:u.color};
  const hands=mode!=='sit';
  return {outfit:u.style,jacket:['suit','blazer','vest','hoodie'].includes(u.style)?u.jacket:null,top:u.top,bottom:u.bottom,
    tie:u.tie||false,collarColor:u.collar,pocket:u.pocket,trim:u.trim,badge:u.color,headset:!!u.headset,shield:!!u.shield,
    glasses:u.glasses?true:undefined,skirtOk:!!u.skirtF,apron:u.apron,seated:!hands,cap:u.cap,brim:u.cap?BROWN:undefined,
    tablet:hands&&u.prop==='tablet',toolbox:hands&&u.prop==='toolbox',clipboard:hands&&u.prop==='clipboard',folder:hands&&u.prop==='folder',
    laptop:hands&&u.prop==='laptop',phone:hands&&u.prop==='phone'};
}
