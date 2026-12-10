import test from 'node:test';
import assert from 'node:assert/strict';
import {beginWitnessCall,interruptWitnessCall,stepWitnessCall} from '../src/witness.js';
test('each caller reports only crimes they actually witnessed',()=>{
  const a={call:0,reportCooldown:0},b={call:0,reportCooldown:0};
  beginWitnessCall(a,2,3);beginWitnessCall(b,1,5);interruptWitnessCall(a);
  assert.equal(stepWitnessCall(a,10),0);assert.equal(stepWitnessCall(b,4),0);assert.equal(stepWitnessCall(b,1),1);
});
test('witness updates report for a new crime, interruption and cooldown',()=>{
  const w={call:0,reportCooldown:0};assert.equal(beginWitnessCall(w,1,4),true);
  assert.equal(beginWitnessCall(w,3,3),false);assert.equal(stepWitnessCall(w,4),3);
  assert.equal(beginWitnessCall(w,1,2),false);w.reportCooldown=0;
  assert.equal(beginWitnessCall(w,2,2),true);interruptWitnessCall(w);assert.equal(stepWitnessCall(w,4),0);
});

test('witness stores a snapshot of the reported location and clears it on interruption or completion',()=>{
  const w={call:0,reportCooldown:0},location={x:4,y:1,z:8};
  beginWitnessCall(w,1,2,location);location.x=90;assert.deepEqual(w.callLocation,{x:4,y:1,z:8});
  beginWitnessCall(w,2,2,{x:7,z:9});assert.deepEqual(w.callLocation,{x:7,y:0,z:9});
  assert.equal(stepWitnessCall(w,2),2);assert.equal(w.callLocation,null);
  w.reportCooldown=0;beginWitnessCall(w,1,2,location);interruptWitnessCall(w);assert.equal(w.callLocation,null);
});

test('witness suspect is cleared with a finished or interrupted call',()=>{
 const w={call:0,reportCooldown:0};beginWitnessCall(w,1,1);w.callTarget=42;assert.equal(stepWitnessCall(w,1),1);assert.equal(w.callTarget,null);w.reportCooldown=0;beginWitnessCall(w,1,1);w.callTarget=42;interruptWitnessCall(w);assert.equal(w.callTarget,null);
});
