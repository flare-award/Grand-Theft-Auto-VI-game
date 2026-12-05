import test from 'node:test';
import assert from 'node:assert/strict';
import { clamp, distance, nextWanted, speedStep, steerStep, turnRate, staminaStep, jumpStep, checkpoints } from '../src/logic.js';
test('clamp and wanted levels remain in bounds', () => {
  assert.equal(clamp(12, 0, 10), 10); assert.equal(nextWanted(5), 5); assert.equal(nextWanted(0, -1), 0);
});
test('distance and checkpoints are valid', () => {
  assert.equal(distance({x: 0, z: 0}, {x: 3, z: 4}), 5); assert.equal(checkpoints.length, 5);
});
test('driving accelerates smoothly, brakes before reversing, and coasts', () => {
  let speed = 0; for(let i=0;i<10;i++) speed = speedStep(speed, 1, .1);
  assert.ok(speed > 5 && speed < 8); assert.ok(speedStep(speed, 0, .1) < speed);
  assert.ok(speedStep(speed, -1, .1) < speedStep(speed, 0, .1));
  assert.ok(speedStep(speed, 0, .1, true) < speedStep(speed, -1, .1));
  assert.ok(speedStep(1, -1, .1) >= -1); assert.ok(speedStep(-5, 1, .1) > -5);
  for(let i=0;i<1000;i++) speed=speedStep(speed,1,.1); assert.equal(speed,30);
});
test('steering has correct direction, reverses, and cannot spin in place', () => {
  assert.ok(steerStep(0,1,.1)>0); assert.equal(turnRate(0,1),0);
  assert.ok(turnRate(10,1)>0); assert.ok(turnRate(-10,1)<0);
  assert.ok(turnRate(30,1)<turnRate(10,1));
});
test('stamina is bounded and jump lands with realistic height', () => {
  assert.deepEqual(jumpStep(0,0,.05),{y:0,velocity:0});assert.equal(staminaStep(0,true,1),0); assert.equal(staminaStep(100,false,1),100);
  let y=0, velocity=5.5, peak=0;
  for(let i=0;i<200;i++){({y,velocity}=jumpStep(y,velocity,.01));peak=Math.max(peak,y);if(y===0&&velocity===0)break;}
  assert.ok(peak>.7 && peak<1);assert.equal(y,0);assert.equal(velocity,0);
});
test('map routes follow the street grid between intersections', async () => {
  const { snapRoad, streetRoute } = await import('../src/logic.js');
  assert.deepEqual(snapRoad({x:4,z:20}),{x:0,z:20,vertical:true});
  const route=streetRoute({x:4,z:20},{x:83,z:50});
  assert.equal(route[1].x,0); assert.equal(route.at(-2).z,45);
  for(let i=2;i<route.length-1;i++) assert.ok(route[i].x===route[i-1].x || route[i].z===route[i-1].z);
});
test('route between districts crosses the bridge', async () => {
  const { streetRoute }=await import('../src/logic.js');const path=streetRoute({x:0,z:90},{x:450,z:90});
  assert.ok(path.some(p=>p.x===225&&p.z===0));assert.ok(path.some(p=>p.x===405&&p.z===0));
});
