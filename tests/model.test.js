import test from 'node:test';
import assert from 'node:assert/strict';
import {assignDepartment,createTask,defaultState,departments} from '../src/model.js';

test('12 distinct departments',()=>{assert.equal(departments.length,12);assert.equal(new Set(departments.map(d=>d.id)).size,12)});
test('automatic routing follows Phi Long business lines',()=>{
  const cases=[['Bảo hành laptop cho khách','d5'],['Báo giá wifi cho trường học','d3'],['Thi công camera an ninh','d4'],['Kiểm kê tồn kho cuối tháng','d8'],['Trả lời khiếu nại qua Zalo','d7'],['Chạy quảng cáo khuyến mãi','d6'],['Báo cáo công nợ quý','d9'],['Tuyển dụng nhân viên kỹ thuật','d10'],['Trưng bày showroom Hàm Nghi','d2'],['Kế hoạch tháng chi nhánh Huế','d11'],['Bảo trì thang máy tòa nhà','d12'],['Họp chiến lược năm','d1']];
  for(const [text,id] of cases)assert.equal(assignDepartment(text),id,text);
});
test('new tasks require review and leave other state intact',()=>{const state=structuredClone(defaultState);state.projects.push({id:'p1'});const task=createTask(state,{title:'  Xây API  ',department:'d3'});assert.equal(task.title,'Xây API');assert.equal(task.review,'required');assert.equal(state.projects.length,1);assert.equal(state.activity.length,1)});

test('building floors point at real spaces',async()=>{
  const {buildingFloors,findSpace}=await import('../src/model.js');
  assert.equal(buildingFloors.length,17);
  for(const f of buildingFloors)if(f.space)assert.ok(findSpace(f.space),f.label);
});
