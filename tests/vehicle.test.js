import test from 'node:test';
import assert from 'node:assert/strict';
import { createVehicleState, stepVehicle, VEHICLE_STEP } from '../src/vehicle.js';
const run=(s,input,n,grip=1)=>{for(let i=0;i<n;i++)stepVehicle(s,input,VEHICLE_STEP,grip);return s;};
test('no turning in place, smooth controls and acceleration',()=>{
  const s=createVehicleState();run(s,{steer:1},100);assert.equal(s.yaw,0);
  run(s,{throttle:1,steer:1},100);assert.ok(s.speed>2&&s.speed<8);assert.ok(s.yaw>0);assert.ok(s.steer<=1);
});
test('reverse cannot engage at speed, braking is gradual',()=>{
  const s=createVehicleState();run(s,{throttle:1},500);const before=s.speed;
  run(s,{throttle:1,reverse:true},100);assert.equal(s.gear,1);assert.ok(s.speed<before&&s.speed>0);
  run(s,{throttle:1,reverse:true},600);assert.equal(s.gear,-1);assert.ok(s.speed<0);
});
test('steering self-centres and grip limits braking',()=>{
  const normal=createVehicleState(),slippery=createVehicleState();
  run(normal,{throttle:1,steer:1},300);run(slippery,{throttle:1,steer:1},300);
  const start=normal.speed;run(normal,{brake:1},100,1);run(slippery,{brake:1},100,.3);
  assert.ok(normal.speed<slippery.speed);assert.ok(normal.speed>0&&normal.speed<start);assert.equal(normal.steer,0);
});
test('fixed step integration is deterministic across frame grouping',()=>{
  const a=createVehicleState(),b=createVehicleState();run(a,{throttle:1,steer:.5},500);
  for(let frame=0;frame<100;frame++)run(b,{throttle:1,steer:.5},5);
  assert.deepEqual(a,b);
});
