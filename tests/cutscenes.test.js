import test from 'node:test';
import assert from 'node:assert/strict';
import { CUTSCENES, SHOT_DURATION, CINEMATIC_DURATION, cutsceneFrame } from '../src/cutscenes.js';
import { MissionManager } from '../src/missions.js';

test('four mission intros feature four distinct shots, two speakers and timed subtitles',()=>{
  assert.equal(CUTSCENES.length,4);assert.equal(CINEMATIC_DURATION,16);
  for(let i=0;i<CUTSCENES.length;i++){
    const pos={x:1,y:0,z:2},partner={x:4,y:0,z:3},frames=[.2,4.2,8.2,12.2].map(t=>cutsceneFrame(i,t,pos,partner));
    assert.deepEqual(frames.map(f=>f.index),[0,1,2,3]);assert.equal(new Set(frames.map(f=>f.subtitle)).size,4);
    for(const f of frames){assert.ok(f.camera.every(Number.isFinite));assert.ok(f.target.every(Number.isFinite));assert.ok(f.fade>=0&&f.fade<=1);}
    assert.notDeepEqual(frames[0].camera,frames[1].camera);assert.deepEqual(pos,{x:1,y:0,z:2});assert.deepEqual(partner,{x:4,y:0,z:3});
  }
  assert.equal(cutsceneFrame(4,1,{x:0,y:0,z:0}),null);
});
test('camera moves within each shot and fades cleanly at cuts',()=>{
  const p={x:0,y:0,z:0},first=cutsceneFrame(0,1,p),later=cutsceneFrame(0,3,p);
  assert.notDeepEqual(first.camera,later.camera);assert.equal(first.fade,0);assert.equal(cutsceneFrame(0,SHOT_DURATION,p).fade,1);
});
test('intro runs to completion or a continuous five second skip',()=>{
  const m=new MissionManager(),context={};m.start(0);assert.equal(m.update(15.9,false,context),null);assert.equal(m.update(.2,false,context),'started');
  const n=new MissionManager();n.start(0);n.update(4,true,context);n.update(.1,false,context);assert.equal(n.skip,0);assert.equal(n.update(5,true,context),'started');
});
