import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTaskDraft, manilaDeadline, manilaDate, parseTaskMutation } from '../../src/features/personal-tasks/contract.ts';
const valid = { title: '  Read chapter 2  ', description: '', dueDate: '2026-11-10', courseId: null, priority: 'normal', progress: 'todo' };
test('a task title is trimmed and constrained, with no caller-controlled ownership', () => {
  assert.equal(parseTaskDraft(valid).value.title, 'Read chapter 2');
  for (const title of ['', '  ', 'x'.repeat(301)]) assert.equal(parseTaskDraft({...valid,title}).ok, false);
  for (const field of ['user_id','userId','provider','officialStatus','id']) assert.equal(parseTaskDraft({...valid,[field]:'injected'}).ok,false);
});
test('only two personal states and supported priorities are accepted', () => {
  for (const progress of ['todo','done']) assert.equal(parseTaskDraft({...valid,progress}).ok,true);
  for (const progress of ['in_progress','submitted',null]) assert.equal(parseTaskDraft({...valid,progress}).ok,false);
  assert.equal(parseTaskDraft({...valid,priority:'urgent'}).ok,false);
  assert.equal(parseTaskDraft({...valid,description:'x'.repeat(10001)}).ok,false);
});
test('date-only deadlines use Manila end of day and never shift the intended date', () => {
  assert.equal(manilaDeadline('2026-11-10'),'2026-11-10T15:59:59.000Z');
  assert.equal(manilaDate(manilaDeadline('2026-11-10')),'2026-11-10');
  for(const dueDate of ['2026-02-30','2026-13-01','2026-1-1','2026-11-10T00:00:00Z']) assert.equal(parseTaskDraft({...valid,dueDate}).ok,false);
  assert.equal(parseTaskDraft({...valid,dueDate:null}).ok,true);
  assert.equal(parseTaskDraft({...valid,courseId:'demo-net-101'}).ok,false);
});
test('mutations require a valid concurrency token and reject provider transitions', () => {
  const expectedVersion=1;
  assert.equal(parseTaskMutation({kind:'progress',progress:'done',expectedVersion}).ok,true);
  for(const input of [{kind:'progress',progress:'in_progress',expectedVersion},{kind:'progress',progress:'done'},{kind:'edit',draft:valid,expectedVersion:0},{kind:'submit',expectedVersion}]) assert.equal(parseTaskMutation(input).ok,false);
});

test('a task request is bound to the authenticated workspace owner',async()=>{
 const {taskOwnerMatches}=await import('../../src/features/personal-tasks/contract.ts');
 const a='a1000000-1111-4000-8000-000000000001',b='b1000000-1111-4000-8000-000000000002';
 assert.equal(taskOwnerMatches(a,a),true);for(const expected of [null,'',b,'forged'])assert.equal(taskOwnerMatches(expected,a),false);
});
