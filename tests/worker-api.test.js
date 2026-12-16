import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker,{aiLimits,extractUsage,quotaDecision,resetRefusal,usageWindow} from '../src/worker.js';

// Minimal D1 stand-in backed by node:sqlite so the real SQL in worker.js runs.
function d1(){
  const db=new DatabaseSync(':memory:');
  for(const file of ['0001_v3.sql','0002_ai_usage.sql','0003_employee_gender.sql','0004_settings.sql','0005_ai_output.sql'])db.exec(readFileSync(new URL('../migrations/'+file,import.meta.url),'utf8'));
  const statement=(sql,args=[])=>({
    bind:(...values)=>statement(sql,values.map(v=>v===undefined?null:v)),
    first:async()=>db.prepare(sql).get(...args)??null,
    all:async()=>({results:db.prepare(sql).all(...args)}),
    run:async()=>{const r=db.prepare(sql).run(...args);return {meta:{changes:Number(r.changes)}}}
  });
  return {prepare:sql=>statement(sql),raw:db};
}

const TOKEN='bootstrap-token-for-tests-only';
function setup(extra={}){
  const env={DB:d1(),ADMIN_BOOTSTRAP_TOKEN:TOKEN,OPENAI_API_KEY:'test-key',...extra};
  const call=async(path,{method='GET',body,session}={})=>{
    const headers={'content-type':'application/json'};if(session)headers.cookie='aico_session='+session;
    const response=await worker.fetch(new Request('https://example.test/api/'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)}),env);
    const data=await response.json();
    const session_=response.headers.get('set-cookie')?.match(/aico_session=([^;]*)/)?.[1];
    return {status:response.status,data,session:session_};
  };
  const login=async(email,password)=>(await call('login',{method:'POST',body:{email,password}}));
  return {env,call,login};
}
async function withOwner(extra){
  const t=setup(extra);
  assert.equal((await t.call('bootstrap',{method:'POST',body:{token:TOKEN,email:'owner@example.test',password:'owner-password-1'}})).status,201);
  t.owner=(await t.login('owner@example.test','owner-password-1')).session;
  assert.ok(t.owner);
  return t;
}

test('extractUsage reads token counts for each provider',()=>{
  assert.deepEqual(extractUsage('openai',{usage:{input_tokens:10,output_tokens:5}}),{input:10,output:5});
  assert.deepEqual(extractUsage('claude',{usage:{input_tokens:7,output_tokens:3}}),{input:7,output:3});
  assert.deepEqual(extractUsage('gemini',{usageMetadata:{promptTokenCount:4,candidatesTokenCount:2}}),{input:4,output:2});
  assert.deepEqual(extractUsage('openai',{}),{input:0,output:0});
});

test('aiLimits uses defaults and accepts 0 to block AI',()=>{
  assert.deepEqual(aiLimits({}),{dailyRuns:20,monthlyTokens:300000});
  assert.deepEqual(aiLimits({AI_DAILY_RUN_LIMIT:'0',AI_MONTHLY_TOKEN_LIMIT:'1000'}),{dailyRuns:0,monthlyTokens:1000});
  assert.deepEqual(aiLimits({AI_DAILY_RUN_LIMIT:'abc',AI_MONTHLY_TOKEN_LIMIT:'-5'}),{dailyRuns:20,monthlyTokens:300000});
  assert.equal(quotaDecision({runsToday:0,tokensMonth:0},{dailyRuns:0,monthlyTokens:10}).ok,false);
});

test('usageWindow starts at UTC day and month',()=>{
  assert.deepEqual(usageWindow(new Date('2026-12-15T23:30:00+07:00')),{day:'2026-12-15T00:00:00.000Z',month:'2026-12-01T00:00:00.000Z'});
});

test('resetRefusal protects owner, self and admins',()=>{
  const owner={id:'o',role:'owner'},admin={id:'a',role:'admin'},member={id:'m',role:'member'};
  assert.match(resetRefusal(admin,owner),/chủ sở hữu/);
  assert.match(resetRefusal(admin,{id:'a2',role:'admin'}),/Chỉ chủ sở hữu/);
  assert.match(resetRefusal(admin,admin),/Đổi mật khẩu/);
  assert.equal(resetRefusal(admin,member),null);
  assert.equal(resetRefusal(owner,{id:'a2',role:'admin'}),null);
});

test('admin resets a member password and ends their sessions',async()=>{
  const t=await withOwner();
  const admin=await t.call('users',{method:'POST',session:t.owner,body:{email:'admin@example.test',name:'Admin',role:'admin',password:'admin-password-1'}});
  const member=await t.call('users',{method:'POST',session:t.owner,body:{email:'member@example.test',name:'Member',role:'member',password:'member-password-1'}});
  const adminSession=(await t.login('admin@example.test','admin-password-1')).session;
  const memberSession=(await t.login('member@example.test','member-password-1')).session;

  assert.equal((await t.call(`users/${member.data.id}/password`,{method:'POST',session:memberSession,body:{newPassword:'x'.repeat(12)}})).status,403);
  assert.equal((await t.call(`users/${member.data.id}/password`,{method:'POST',session:adminSession,body:{newPassword:'short'}})).status,400);
  const ownerId=t.env.DB.raw.prepare("SELECT id FROM v3_users WHERE role='owner'").get().id;
  assert.equal((await t.call(`users/${ownerId}/password`,{method:'POST',session:adminSession,body:{newPassword:'new-password-123'}})).status,403);

  assert.equal((await t.call(`users/${member.data.id}/password`,{method:'POST',session:adminSession,body:{newPassword:'member-password-2'}})).status,200);
  assert.equal((await t.call('me',{session:memberSession})).status,401);
  assert.equal((await t.login('member@example.test','member-password-1')).status,401);
  assert.equal((await t.login('member@example.test','member-password-2')).status,200);
  assert.equal((await t.call(`users/${admin.data.id}/password`,{method:'POST',session:t.owner,body:{newPassword:'admin-password-2'}})).status,200);
});

test('owner recovers access with ADMIN_BOOTSTRAP_TOKEN',async()=>{
  const t=await withOwner();
  assert.equal((await t.call('recover-owner',{method:'POST',body:{token:'wrong',email:'owner@example.test',newPassword:'owner-password-2'}})).status,401);
  assert.equal((await t.call('recover-owner',{method:'POST',body:{token:TOKEN,email:'nobody@example.test',newPassword:'owner-password-2'}})).status,404);
  assert.equal((await t.call('recover-owner',{method:'POST',body:{token:TOKEN,email:'owner@example.test',newPassword:'owner-password-2'}})).status,200);
  assert.equal((await t.call('me',{session:t.owner})).status,401);
  assert.equal((await t.login('owner@example.test','owner-password-1')).status,401);
  assert.equal((await t.login('owner@example.test','owner-password-2')).status,200);
  const noToken=setup({ADMIN_BOOTSTRAP_TOKEN:undefined});
  assert.equal((await noToken.call('recover-owner',{method:'POST',body:{token:'',email:'a',newPassword:'x'.repeat(12)}})).status,503);
});

async function approvedTask(t){
  const task=await t.call('tasks',{method:'POST',session:t.owner,body:{title:'Viết báo cáo'}});
  await t.call('tasks/'+task.data.id,{method:'PATCH',session:t.owner,body:{review_status:'approved'}});
  return task.data.id;
}
function mockOpenAI(responses){
  const original=globalThis.fetch;let calls=0;
  globalThis.fetch=async()=>{const r=responses[Math.min(calls++,responses.length-1)];return new Response(JSON.stringify(r.body),{status:r.status||200,headers:{'content-type':'application/json'}})};
  return {restore:()=>{globalThis.fetch=original},count:()=>calls};
}
const ok=(input,output)=>({body:{output:[{content:[{type:'output_text',text:'Kết quả'}]}],usage:{input_tokens:input,output_tokens:output}}});

test('daily run limit blocks AI calls before reaching the provider',async()=>{
  const t=await withOwner({AI_DAILY_RUN_LIMIT:'2'});const taskId=await approvedTask(t);
  const mock=mockOpenAI([ok(10,5)]);
  try{
    for(let i=0;i<2;i++)assert.equal((await t.call('ai/run',{method:'POST',session:t.owner,body:{taskId,provider:'openai'}})).status,200);
    const blocked=await t.call('ai/run',{method:'POST',session:t.owner,body:{taskId,provider:'openai'}});
    assert.equal(blocked.status,429);assert.match(blocked.data.error,/2 lượt/);
    assert.equal(mock.count(),2);
    const usage=await t.call('ai/usage',{session:t.owner});
    assert.equal(usage.status,200);
    assert.deepEqual(usage.data.usage,{runsToday:2,tokensMonth:30});
    assert.equal(usage.data.recent[0].status,'ok');assert.equal(usage.data.recent[0].input_tokens,10);
  }finally{mock.restore()}
});

test('monthly token limit and provider errors are recorded',async()=>{
  const t=await withOwner({AI_MONTHLY_TOKEN_LIMIT:'100'});const taskId=await approvedTask(t);
  const mock=mockOpenAI([{status:429,body:{error:{code:'insufficient_quota'}}},ok(120,30)]);
  try{
    const failed=await t.call('ai/run',{method:'POST',session:t.owner,body:{taskId,provider:'openai'}});
    assert.equal(failed.status,429);assert.match(failed.data.error,/Billing/);
    assert.equal((await t.call('ai/run',{method:'POST',session:t.owner,body:{taskId,provider:'openai'}})).status,200);
    const blocked=await t.call('ai/run',{method:'POST',session:t.owner,body:{taskId,provider:'openai'}});
    assert.equal(blocked.status,429);assert.match(blocked.data.error,/token/);
    assert.equal(mock.count(),2);
    const rows=t.env.DB.raw.prepare('SELECT status FROM v3_ai_usage ORDER BY created_at').all().map(r=>r.status).sort();
    assert.deepEqual(rows,['error','ok']);
  }finally{mock.restore()}
});

test('AI usage endpoint requires manager role',async()=>{
  const t=await withOwner();
  await t.call('users',{method:'POST',session:t.owner,body:{email:'m@example.test',name:'M',role:'member',password:'member-password-1'}});
  const member=(await t.login('m@example.test','member-password-1')).session;
  assert.equal((await t.call('ai/usage',{session:member})).status,403);
  assert.equal((await t.call('ai/usage')).status,401);
});

test('delete requires manager (admin for employees/budget), blocks projects with tasks and is audited',async()=>{
  const t=await withOwner();
  await t.call('users',{method:'POST',session:t.owner,body:{email:'mem@example.test',name:'Mem',role:'member',password:'member-password-1'}});
  const member=(await t.login('mem@example.test','member-password-1')).session;
  const task=await t.call('tasks',{method:'POST',session:member,body:{title:'Việc tạm'}});
  assert.equal((await t.call('tasks/'+task.data.id,{method:'DELETE',session:member})).status,403);
  const project=await t.call('projects',{method:'POST',session:t.owner,body:{name:'Dự án A'}});
  await t.call('tasks/'+task.data.id,{method:'PATCH',session:t.owner,body:{project_id:project.data.id}});
  assert.equal((await t.call('projects/'+project.data.id,{method:'DELETE',session:t.owner})).status,409);
  assert.equal((await t.call('tasks/'+task.data.id,{method:'DELETE',session:t.owner})).status,200);
  assert.equal((await t.call('tasks/'+task.data.id,{method:'DELETE',session:t.owner})).status,404);
  assert.equal((await t.call('projects/'+project.data.id,{method:'DELETE',session:t.owner})).status,200);
  const audit=t.env.DB.raw.prepare("SELECT entity FROM v3_audit WHERE action='delete' ORDER BY entity").all().map(r=>r.entity);
  assert.deepEqual(audit,['projects','tasks']);
});

test('employees store gender (Nam/Nữ) and reject other values',async()=>{
  const t=await withOwner();
  const e=await t.call('employees',{method:'POST',session:t.owner,body:{name:'Lan',role:'Kế toán',department:'d9',gender:'female'}});
  assert.equal(e.status,201);assert.equal(e.data.gender,'female');
  const none=await t.call('employees',{method:'POST',session:t.owner,body:{name:'Minh',role:'Kỹ thuật',department:'d5'}});
  assert.equal(none.data.gender,'');
  assert.equal((await t.call('employees',{method:'POST',session:t.owner,body:{name:'X',role:'Y',department:'d1',gender:'robot'}})).status,400);
  assert.equal((await t.call('employees/'+none.data.id,{method:'PATCH',session:t.owner,body:{gender:'male'}})).status,200);
  const rows=(await t.call('employees',{session:t.owner})).data;
  assert.deepEqual(rows.map(r=>[r.name,r.gender]).sort(),[['Lan','female'],['Minh','male']]);
});

const say=text=>({body:{output:[{content:[{type:'output_text',text}]}],usage:{input_tokens:10,output_tokens:5}}});
test('agent transfers a task that belongs to another department, and every run stays in history',async()=>{
  const t=await withOwner();const taskId=await approvedTask(t);
  const mock=mockOpenAI([say('CHUYỂN PHÒNG: d11\nTin nghi lừa đảo thuộc Kiểm duyệt.'),say('## 1. Phân tích\nĐúng phòng Kiểm duyệt.')]);
  try{
    const first=await t.call('ai/run',{method:'POST',session:t.owner,body:{taskId,provider:'openai'}});
    assert.equal(first.status,200);assert.deepEqual(first.data.transferred,{from:'d2',to:'d11'});
    let task=(await t.call('tasks',{session:t.owner})).data.find(r=>r.id===taskId);
    assert.equal(task.department,'d11');assert.equal(task.status,'pending');assert.equal(task.result,'');
    const second=await t.call('ai/run',{method:'POST',session:t.owner,body:{taskId,provider:'openai'}});
    assert.equal(second.status,200);assert.equal(second.data.transferred,undefined);assert.equal(second.data.status,'review');
    const history=(await t.call('ai/history?taskId='+taskId,{session:t.owner})).data;
    assert.equal(history.length,2);assert.deepEqual(history.map(h=>h.department),['d11','d2']);assert.match(history[1].output,/CHUYỂN PHÒNG: d11/);
  }finally{mock.restore()}
});
test('transfers stop after the limit so agents cannot pass a task around forever',async()=>{
  const t=await withOwner();const taskId=await approvedTask(t);
  const mock=mockOpenAI([say('CHUYỂN PHÒNG: d11'),say('CHUYỂN PHÒNG: d2'),say('CHUYỂN PHÒNG: d11\nvẫn muốn chuyển')]);
  try{
    for(let i=0;i<2;i++)assert.ok((await t.call('ai/run',{method:'POST',session:t.owner,body:{taskId,provider:'openai'}})).data.transferred);
    const third=await t.call('ai/run',{method:'POST',session:t.owner,body:{taskId,provider:'openai'}});
    assert.equal(third.data.transferred,undefined);assert.equal(third.data.status,'review');
  }finally{mock.restore()}
});
test('DeepSeek runs through the chat completions format and reports clear errors',async()=>{
  const t=await withOwner({DEEPSEEK_API_KEY:'ds-test'});const taskId=await approvedTask(t);
  let seen;const original=globalThis.fetch;
  globalThis.fetch=async(url,opts)=>{seen={url:String(url),opts};return new Response(JSON.stringify({choices:[{message:{content:'## 1. Phân tích\nĐúng phòng.'},finish_reason:'stop'}],usage:{prompt_tokens:120,completion_tokens:80}}),{status:200})};
  try{
    const run=await t.call('ai/run',{method:'POST',session:t.owner,body:{taskId,provider:'deepseek'}});
    assert.equal(run.status,200);assert.match(run.data.result,/Đúng phòng/);assert.deepEqual(run.data.usage,{input:120,output:80});
    assert.equal(seen.url,'https://api.deepseek.com/chat/completions');assert.equal(seen.opts.headers.authorization,'Bearer ds-test');
    const body=JSON.parse(seen.opts.body);assert.equal(body.model,'deepseek-flash');assert.equal(body.messages[0].role,'user');
    globalThis.fetch=async()=>new Response(JSON.stringify({error:{message:'Insufficient Balance'}}),{status:402});
    const broke=await t.call('ai/run',{method:'POST',session:t.owner,body:{taskId,provider:'deepseek'}});
    assert.match(broke.data.error,/hết số dư/);
  }finally{globalThis.fetch=original}
});
