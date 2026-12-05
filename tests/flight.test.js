import test from 'node:test';
import assert from 'node:assert/strict';
import { roofHeight, stepFall } from '../src/flight.js';

test('roof height uses only the building underneath',()=>{
  const buildings=[{x:10,z:5,hw:3,hd:4,height:20}];
  assert.equal(roofHeight(buildings,10,5),20.85);
  assert.equal(roofHeight(buildings,14,5),0);
});
test('parachute reduces descent and lands on the roof',()=>{
  const fall={y:60,velocity:-20,deployed:true};let impact=0;
  for(let i=0;i<1000;i++){const result=stepFall(fall,.05,20);if(result.landed){impact=result.impact;break;}}
  assert.equal(fall.y,20);assert.ok(impact<=5);
});
test('free fall reaches the ground with significant impact',()=>{
  const fall={y:60,velocity:0,deployed:false};let impact=0;
  for(let i=0;i<1000;i++){const result=stepFall(fall,.05,0);if(result.landed){impact=result.impact;break;}}
  assert.equal(fall.y,0);assert.ok(impact>12);
});
test('a roof above the falling player cannot teleport them upward',()=>{
  const fall={y:10,velocity:-1,deployed:false};assert.equal(stepFall(fall,.05,30).landed,false);assert.ok(fall.y<10);
});
