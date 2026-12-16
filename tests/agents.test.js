import test from 'node:test';
import assert from 'node:assert/strict';
import {buildAgentPrompt,AGENT_PROFILES} from '../src/agents.js';
import {departments} from '../src/model.js';

test('every department has an agent profile',()=>{for(const d of departments)assert.ok(AGENT_PROFILES[d.id]?.mission,d.id)});
test('agent prompt names the room, its rules and asks it to check the routing',()=>{
  const p=buildAgentPrompt({title:'Trả lời khiếu nại đơn sửa máy lạnh',description:'Khách báo thợ làm chưa xong',department:'d12',priority:'high'});
  assert.match(p,/phòng "Vận hành đơn & Khiếu nại"/);
  assert.match(p,/2 ngày làm việc/);
  assert.match(p,/Mức ưu tiên: Cao/);
  assert.match(p,/có đúng phòng không/);
  assert.match(p,/Kiểm duyệt & Xác minh:/);
  assert.doesNotMatch(p,/^- Vận hành đơn & Khiếu nại:/m);
});

test('auto mode prompt makes the agent the department head and finalizes',()=>{
  const p=buildAgentPrompt({title:'Viết bài quảng cáo',department:'d6',priority:'normal'},{auto:true});
  assert.match(p,/Trưởng phòng "Marketing & Tăng trưởng"/);assert.match(p,/Chế độ tự động/);assert.match(p,/vượt quyền phải báo Ban Giám đốc/);
  const manual=buildAgentPrompt({title:'x',department:'d6'});assert.match(manual,/quản lý kiểm tra/);assert.doesNotMatch(manual,/Chế độ tự động/);
});
