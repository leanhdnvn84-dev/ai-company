import test from 'node:test';
import assert from 'node:assert/strict';
import {assignDepartment,createTask,defaultState,departments} from '../src/model.js';

test('12 distinct departments',()=>{assert.equal(departments.length,12);assert.equal(new Set(departments.map(d=>d.id)).size,12)});
test('automatic routing follows SERVICE 24/7 business lines',()=>{
  const cases=[['Sửa máy lạnh cho khách ở Hải Châu','d5'],['Xác minh hồ sơ nhà cung cấp mới','d3'],['Sửa lỗi hệ thống trang đăng nhập website','d4'],['Báo giá chuyển nhà 2 phòng ngủ','d8'],['Trả lời tin nhắn Zalo của khách','d7'],['Chạy quảng cáo khuyến mãi','d6'],['Đối soát thanh toán tháng 12','d9'],['Tuyển dụng nhân viên kinh doanh','d10'],['Đăng tin mua bán xe cộ','d2'],['Xử lý khiếu nại sau nghiệm thu','d11'],['Phân công thợ cho đơn sáng mai','d12'],['Họp chiến lược năm','d1']];
  for(const [text,id] of cases)assert.equal(assignDepartment(text),id,text);
});
test('new tasks require review and leave other state intact',()=>{const state=structuredClone(defaultState);state.projects.push({id:'p1'});const task=createTask(state,{title:'  Xây API  ',department:'d3'});assert.equal(task.title,'Xây API');assert.equal(task.review,'required');assert.equal(state.projects.length,1);assert.equal(state.activity.length,1)});
