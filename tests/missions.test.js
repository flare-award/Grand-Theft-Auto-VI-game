import test from 'node:test';
import assert from 'node:assert/strict';
import { MissionManager, MISSIONS } from '../src/missions.js';
import { CINEMATIC_DURATION } from '../src/cutscenes.js';
const context=(x=0,z=0,extra={})=>({position:{x,z},inside:false,loot:2500,car:false,heli:false,altitude:0,...extra});
test('four missions, hold-to-skip resets on release and activates after five seconds',()=>{
  const m=new MissionManager();assert.equal(MISSIONS.length,4);assert.equal(m.start(2500),true);
  m.update(3,true,context());assert.equal(m.skip,3);m.update(.1,false,context());assert.equal(m.skip,0);
  assert.equal(m.update(5,true,context()),'started');assert.equal(m.state,'active');
});
test('mission objectives require the right transport and reward only after both stages',()=>{
  const m=new MissionManager();m.start(2500);m.update(CINEMATIC_DURATION,false,context());
  assert.equal(m.update(1,false,context(135,0)) ,null);
  assert.equal(m.update(1,false,context(135,0,{car:true})),'stage');
  assert.deepEqual(m.update(1,false,context(135,-90,{car:true})),{complete:true,reward:800,finished:false});
  assert.equal(m.index,1);assert.equal(m.state,'idle');
});
test('failure and cancel preserve the current mission',()=>{
  const m=new MissionManager();m.start(2500);m.update(CINEMATIC_DURATION,false,context());assert.equal(m.update(181,false,context()),'failed');assert.equal(m.index,0);assert.equal(m.state,'idle');
  m.start(2500);assert.equal(m.cancel(),true);assert.equal(m.index,0);
});

test('store objective does not complete in a different interior',()=>{const m=new MissionManager();m.index=1;m.start(2500);m.update(CINEMATIC_DURATION,false,context());assert.equal(m.update(1,false,context(900,0,{inside:true,room:'armory'})),null);assert.equal(m.update(1,false,context(700,0,{inside:true,room:'shop'})),'stage');});
test('all four missions complete once and free play remains available',()=>{
  const m=new MissionManager();let result;
  const run=(stages)=>{assert.equal(m.start(2500),true);assert.equal(m.update(5,true,context()),'started');for(const stage of stages)result=m.update(.1,false,stage);return result;};
  assert.equal(run([context(135,0,{car:true}),context(135,-90,{car:true})]).complete,true);
  assert.equal(run([context(700,0,{inside:true,room:'shop'}),context(700,0,{inside:true,room:'shop',loot:2000}),context(22.5,9.5)]).complete,true);
  assert.equal(run([context(450,90,{car:true}),context(0,45,{car:true})]).complete,true);
  result=run([context(-135,-135,{heli:true,altitude:12}),context(90,90,{heli:true,altitude:12}),context(-135,-135,{heli:true,altitude:0})]);
  assert.deepEqual(result,{complete:true,reward:2500,finished:true});assert.equal(m.index,4);assert.equal(m.mission,null);assert.equal(m.start(2500),false);assert.equal(m.update(1,false,context()),null);
});
