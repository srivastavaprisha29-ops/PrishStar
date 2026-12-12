import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planner,combine} from '../lib/daily.ts';
import {dashboard} from '../app/daily/dashboard.ts';
const day='2026-12-13';
const t=text=>({text,done:false});
const empty={days:{},tools:{}};
const backup={days:{[day]:[t('Read'),t(''),t('Plan')]},tools:{customHabits:['Piano'],notes:'Hello',Goals:[t('Build')],['events:'+day]:[t('Train')],['diet:'+day]:[{name:'Pear',kcal:70}],['habits:'+day]:{Study:true}}};
test('Daily data survives import and repeat import',()=>{
  const input=planner.parse(backup);
  const first=combine(empty,input);
  assert.deepEqual(first.result.tools,backup.tools);
  assert.deepEqual(first.result.days[day].map(t=>t.text),['Read','Plan']);
  assert.deepEqual(combine(first.result,input),first);
});
test('preserves owner updates and reports full days',()=>{
  const current={days:{[day]:[t('A'),t('B'),t('C')]},tools:{notes:'Earlier',['habits:'+day]:{Study:false}}};
  const merge=combine(current,backup);
  assert.deepEqual(merge.conflicts,[day]);
  assert.equal(merge.result.tools['habits:'+day].Study,false);
  assert.equal(current.tools.notes,'Earlier');
});
test('invalid shapes rejected, dashboard compiles without browser storage',()=>{
  for(const tools of [{Goals:5},{customHabits:[t('a')]},{notes:[]},{bad:[]}])assert.equal(planner.safeParse({days:{},tools}).success,false);
  assert(!dashboard.includes('localStorage'));
  const code=dashboard.split('<script>')[1].split('</script>')[0];
  new Function(code.replace('/*INITIAL*/','{}'));
});
