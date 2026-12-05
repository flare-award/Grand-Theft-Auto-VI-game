import test from 'node:test';
import assert from 'node:assert/strict';
import { MissionManager, MISSIONS } from '../src/missions.js';
const context=(x=0,z=0,extra={})=>({position:{x,z},inside:false,loot:2500,car:false,heli:false,altitude:0,...extra});
test('four missions, hold-to-skip resets on release and activates after five seconds',()=>{
  const m=new MissionManager();assert.equal(MISSIONS.length,4);assert.equal(m.start(2500),true);
  m.update(3,true,context());assert.equal(m.skip,3);m.update(.1,false,context());assert.equal(m.skip,0);
  assert.equal(m.update(5,true,context()),'started');assert.equal(m.state,'active');
});
test('mission objectives require the right transport and reward only after both stages',()=>{
  const m=new MissionManager();m.start(2500);m.update(9,false,context());
  assert.equal(m.update(1,false,context(135,0)) ,null);
  assert.equal(m.update(1,false,context(135,0,{car:true})),'stage');
  assert.deepEqual(m.update(1,false,context(135,-90,{car:true})),{complete:true,reward:800,finished:false});
  assert.equal(m.index,1);assert.equal(m.state,'idle');
});
test('failure and cancel preserve the current mission',()=>{
  const m=new MissionManager();m.start(2500);m.update(9,false,context());assert.equal(m.update(181,false,context()),'failed');assert.equal(m.index,0);assert.equal(m.state,'idle');
  m.start(2500);assert.equal(m.cancel(),true);assert.equal(m.index,0);
});

test('store objective does not complete in a different interior',()=>{const m=new MissionManager();m.index=1;m.start(2500);m.update(9,false,context());assert.equal(m.update(1,false,context(900,0,{inside:true,room:'armory'})),null);assert.equal(m.update(1,false,context(700,0,{inside:true,room:'shop'})),'stage');});
