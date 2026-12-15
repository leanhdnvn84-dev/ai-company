import test from 'node:test';
import assert from 'node:assert/strict';
import {corridorGraph,nextNode,countTasks} from '../src/office-state.js';
import {tasksForSpace,findSpace} from '../src/model.js';

test('corridor graph links grid neighbours only',()=>{
  const g=corridorGraph([0,1,2],[0,1]);
  assert.equal(g.nodes.length,6);
  assert.deepEqual(g.neighbours[0].sort(),[1,3]);
  assert.deepEqual(g.neighbours[4].sort(),[1,3,5]);
});

test('walkers do not turn back unless at a dead end',()=>{
  const g=corridorGraph([0,1,2],[0]);
  for(let i=0;i<20;i++)assert.equal(nextNode(g,1,0,Math.random),2);
  assert.equal(nextNode(g,2,1,Math.random),1);
});

test('shared spaces pick their tasks',()=>{
  const tasks=[{department:'d1',status:'active'},{department:'d3',status:'review'},{department:'d3',status:'completed'}];
  assert.equal(tasksForSpace('a1',tasks).length,1);
  assert.equal(tasksForSpace('a2',tasks).length,1);
  assert.equal(tasksForSpace('a3',tasks).length,2);
  assert.equal(tasksForSpace('d3',tasks).length,2);
  assert.deepEqual(countTasks(tasks),{total:3,pending:0,active:1,review:1,completed:1});
  assert.equal(findSpace('a2').kind,'meeting');assert.equal(findSpace('zz'),null);
});
