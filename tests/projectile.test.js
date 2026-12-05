import test from 'node:test';
import assert from 'node:assert/strict';
import { segmentBoxFraction, shotgunSpread } from '../src/projectile.js';
import { firstWorldImpact } from '../src/world.js';
test('segment-box intersection is exact in all three dimensions',()=>{
  const box={min:{x:5,y:0,z:-1},max:{x:5.01,y:5,z:1}};
  assert.equal(segmentBoxFraction({x:0,y:1,z:0},{x:10,y:1,z:0},box),.5);
  assert.equal(segmentBoxFraction({x:0,y:6,z:0},{x:10,y:6,z:0},box),null);
  assert.equal(segmentBoxFraction({x:0,y:1,z:2},{x:10,y:1,z:2},box),null);
});
test('shots stop at the nearest obstacle, not the farthest',()=>{
  const obstacles=[{x:8,z:0,hw:1,hd:1,height:8},{x:4,z:0,hw:.1,hd:1,height:8}];
  const hit=firstWorldImpact(obstacles,{x:0,y:1,z:0},{x:20,y:1,z:0});assert.ok(Math.abs(hit.point.x-3.9)<1e-8);
  assert.equal(firstWorldImpact(obstacles,{x:0,y:10,z:0},{x:20,y:10,z:0}),null);
});
test('gallery partitions, room walls, counter height and ground stop shots',()=>{
  const gallery=firstWorldImpact([],{x:790,y:1.3,z:30},{x:790,y:1.3,z:0});assert.ok(Math.abs(gallery.point.z-20.5)<1e-8);
  assert.equal(firstWorldImpact([],{x:790,y:7,z:30},{x:790,y:7,z:10}),null);
  const wall=firstWorldImpact([],{x:1100,y:1,z:0},{x:1100,y:1,z:-30});assert.ok(wall.point.z< -14&&wall.point.z> -16);
  assert.equal(firstWorldImpact([],{x:700,y:3,z:0},{x:700,y:3,z:-10}),null);
  const ground=firstWorldImpact([],{x:0,y:2,z:0},{x:0,y:-2,z:-4});assert.equal(ground.point.y,0);
});
test('shotgun spread is bounded and varies with randomness',()=>{
  const center=shotgunSpread(()=>0);assert.deepEqual(center,{horizontal:0,vertical:0});
  const edge=shotgunSpread(()=>1);assert.ok(Math.hypot(edge.horizontal,edge.vertical)<=.03500001);
});
