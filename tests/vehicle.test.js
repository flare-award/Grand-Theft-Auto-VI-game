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

test('vehicle classes have different acceleration, speed limits and durability',async()=>{
  const {VEHICLE_PROFILES:p}=await import('../src/vehicle.js');
  const sport=createVehicleState(),suv=createVehicleState();
  for(let i=0;i<500;i++){stepVehicle(sport,{throttle:1},VEHICLE_STEP,1,p.sport);stepVehicle(suv,{throttle:1},VEHICLE_STEP,1,p.suv);}
  assert.ok(sport.speed>suv.speed);assert.ok(p.sport.topSpeed>p.sedan.topSpeed);assert.ok(p.suv.health>p.sedan.health);
});

test('individual tyres are independent and degrade handling without instantaneous speed loss',async()=>{
  const {VEHICLE_PROFILES:p,punctureTyre,damagedHandling}=await import('../src/vehicle.js');
  const vehicle={};assert.equal(punctureTyre(vehicle,'front-left'),true);assert.equal(punctureTyre(vehicle,'front-left'),false);assert.equal(punctureTyre(vehicle,'nonsense'),false);
  let h=damagedHandling(p.sedan,vehicle.punctures);assert.ok(h.pull<0);assert.ok(h.grip<1&&h.config.topSpeed<p.sedan.topSpeed);
  const s=createVehicleState();s.vz=-30;s.speed=30;stepVehicle(s,{},VEHICLE_STEP,h.grip,h.config);assert.ok(s.speed>29.9,'puncture must not instantly clamp speed');
  assert.equal(punctureTyre(vehicle,'front-right'),true);h=damagedHandling(p.sedan,vehicle.punctures);assert.equal(h.pull,0);assert.ok(h.grip<.8);
});

test('collision severity depends on relative closing speed',async()=>{
  const {closingSpeed}=await import('../src/vehicle.js');const rear={x:0,z:4};
  assert.equal(closingSpeed({x:0,z:-20},{x:0,z:-20},rear),0);
  assert.equal(closingSpeed({x:0,z:-20},{x:0,z:-15},rear),5);
  assert.equal(closingSpeed({x:0,z:-20},{x:0,z:10},rear),30);
  assert.equal(closingSpeed({x:10,z:0},{x:0,z:0},rear),0);
});

test('acceleration and braking consume the same tyre grip as steering',async()=>{
  const {lateralGripBudget}=await import('../src/vehicle.js');
  assert.equal(lateralGripBudget(10,0),10);
  assert.equal(lateralGripBudget(10,10),0);
  assert.equal(lateralGripBudget(10,-12),0);
  assert.ok(Math.abs(lateralGripBudget(10,6)-8)<1e-9);
});

test('holding forward or reverse and steering follows the nose without unintended sideways drift',()=>{
  for(const reverse of [false,true])for(const steer of [-1,1]){
    const s=createVehicleState();run(s,{throttle:1,reverse},300);let worst=0;
    for(let i=0;i<350;i++){
      stepVehicle(s,{throttle:1,reverse,steer},VEHICLE_STEP);
      const along=s.vx*Math.sin(s.yaw)-s.vz*Math.cos(s.yaw),side=s.vx*Math.cos(s.yaw)+s.vz*Math.sin(s.yaw);
      assert.ok(reverse?along<0:along>0,'movement must match selected direction');
      worst=Math.max(worst,Math.abs(side)/Math.max(1,Math.abs(along)));
    }
    assert.ok(worst<.16,`normal turn drift ratio ${worst}`);
    assert.ok(Math.sign(s.yaw)===(reverse?-steer:steer),'reverse steering direction is correct');
  }
});
test('letting go while reversing coasts without switching gear or braking',()=>{
  const s=createVehicleState();run(s,{throttle:1,reverse:true},300);const speed=s.speed;run(s,{},50);
  assert.equal(s.gear,-1);assert.ok(s.speed<0);assert.ok(Math.abs(s.speed-speed)<2);
});
