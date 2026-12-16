import test from 'node:test';
import assert from 'node:assert/strict';
import {assignDepartment,createTask,defaultState,departments} from '../src/model.js';

test('12 distinct departments',()=>{assert.equal(departments.length,12);assert.equal(new Set(departments.map(d=>d.id)).size,12)});
test('automatic routing follows SERVICE 24/7 business lines',()=>{
  const cases=[['Xử lý khiếu nại sau nghiệm thu','d12'],['Duyệt tin đăng mới trong ngày','d11'],['Xác minh CCCD của thợ mới','d11'],['Chuyển yêu cầu báo giá cho nhà thầu','d8'],['Đối soát chuyển khoản gói VIP','d9'],['Sửa lỗi hệ thống trang đăng nhập website','d4'],['Gọi điện đăng ký hộ đối tác','d3'],['Thêm gói giá vệ sinh máy lạnh','d5'],['Trả lời hộp thư liên hệ','d7'],['Chạy quảng cáo ưu đãi ra mắt','d6'],['Tuyển dụng nhân viên hành chính','d10'],['Rà tin mua bán xe cộ','d2'],['Họp chiến lược năm','d1']];
  for(const [text,id] of cases)assert.equal(assignDepartment(text),id,text);
});
test('new tasks require review and leave other state intact',()=>{const state=structuredClone(defaultState);state.projects.push({id:'p1'});const task=createTask(state,{title:'  Xây API  ',department:'d3'});assert.equal(task.title,'Xây API');assert.equal(task.review,'required');assert.equal(state.projects.length,1);assert.equal(state.activity.length,1)});
