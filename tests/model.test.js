import test from 'node:test';
import assert from 'node:assert/strict';
import {assignDepartment,createTask,defaultState,departments} from '../src/model.js';

test('12 distinct departments',()=>{assert.equal(departments.length,12);assert.equal(new Set(departments.map(d=>d.id)).size,12)});
test('automatic routing selects relevant departments',()=>{assert.equal(assignDepartment('Kiểm thử lỗi giao diện'), 'd4');assert.equal(assignDepartment('Phân tích dữ liệu doanh thu'), 'd9');assert.equal(assignDepartment('Xây dựng API'), 'd3')});
test('new tasks require review and leave other state intact',()=>{const state=structuredClone(defaultState);state.projects.push({id:'p1'});const task=createTask(state,{title:'  Xây API  ',department:'d3'});assert.equal(task.title,'Xây API');assert.equal(task.review,'required');assert.equal(state.projects.length,1);assert.equal(state.activity.length,1)});
