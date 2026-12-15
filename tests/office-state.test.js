import test from 'node:test';
import assert from 'node:assert/strict';
import {departments} from '../src/model.js';
import {officeTotals,summarizeDepartments} from '../src/office-state.js';

test('office status tracks real tasks by department and ignores unknown rooms',()=>{
  const tasks=[
    {department:'d1',status:'pending'},
    {department:'d1',status:'review'},
    {department:'d2',status:'active'},
    {department:'d2',status:'completed'},
    {department:'missing',status:'active'}
  ];
  const rooms=summarizeDepartments(tasks,departments);
  assert.deepEqual(rooms.d1,{total:2,pending:1,active:0,review:1,completed:0});
  assert.deepEqual(rooms.d2,{total:2,pending:0,active:1,review:0,completed:1});
  assert.equal(rooms.d3.total,0);
  assert.deepEqual(officeTotals(tasks),{total:5,active:2,review:1,pending:1,completed:1});
});
