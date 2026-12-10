import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocomotion,stepLocomotion} from '../src/locomotion.js';

test('locomotion fades smoothly and advances only while moving',()=>{
  const state=createLocomotion();const first=stepLocomotion(state,{speed:5},.01);
  assert.ok(state.blend>0&&state.blend<.1);assert.notEqual(first.leftLeg,0);
  for(let i=0;i<100;i++)stepLocomotion(state,{speed:5},.01);
  assert.ok(state.blend>.99);const phase=state.phase;
  for(let i=0;i<200;i++)stepLocomotion(state,{speed:0},.01);
  assert.equal(state.phase,phase);assert.ok(state.blend<.001);
});

test('sprinting leans and crouching does not trigger the run gait',()=>{
  const run=createLocomotion(),crouch=createLocomotion();let a,b;
  for(let i=0;i<100;i++){a=stepLocomotion(run,{speed:9},.01);b=stepLocomotion(crouch,{speed:9,crouched:true},.01);}
  assert.ok(a.lean>.09);assert.equal(crouch.run,0);assert.ok(b.lean<.07);
});

test('state blending is stable across frame sizes and backward motion reverses gait phase',()=>{
  const a=createLocomotion(),b=createLocomotion(),back=createLocomotion();
  for(let i=0;i<100;i++)stepLocomotion(a,{speed:5},.01);
  for(let i=0;i<20;i++)stepLocomotion(b,{speed:5},.05);
  stepLocomotion(back,{speed:5,direction:-1},.1);
  assert.ok(Math.abs(a.blend-b.blend)<1e-10);assert.ok(Math.abs(a.phase-b.phase)<1e-10);assert.ok(back.phase<0);
});

test('panicked NPCs can use the running gait at pedestrian speeds without sliding at rest',()=>{
  const npc=createLocomotion();for(let i=0;i<50;i++)stepLocomotion(npc,{speed:4,running:true},.02);
  assert.ok(npc.run>.9);const phase=npc.phase;
  for(let i=0;i<100;i++)stepLocomotion(npc,{speed:0,running:true},.02);
  assert.equal(npc.phase,phase);assert.ok(npc.blend<.001);assert.ok(npc.run<.001);
});
