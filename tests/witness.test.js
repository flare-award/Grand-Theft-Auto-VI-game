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
