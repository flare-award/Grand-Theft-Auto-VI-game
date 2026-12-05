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

test('third-person sight begins at the muzzle plane and the physical ray converges on aim',async()=>{
  const {cameraSightSegment,muzzleDirection}=await import('../src/projectile.js');
  const camera={x:4,y:2,z:6},origin={x:0,y:1.3,z:0},direction={x:0,y:0,z:-1};
  const sight=cameraSightSegment(camera,origin,direction,55);
  assert.equal(sight.start.z,0);assert.equal(sight.start.x,4);assert.ok(sight.length>55);
  const aim={x:2,y:1.3,z:-10},shot=muzzleDirection(origin,aim,direction);
  assert.ok(Math.abs(Math.hypot(shot.x,shot.y,shot.z)-1)<1e-12);assert.ok(shot.x>0&&shot.z<0);
  assert.deepEqual(muzzleDirection(origin,origin,direction),direction);
  const inFront=cameraSightSegment({x:0,y:1,z:-2},origin,direction,20);assert.equal(inFront.start.z,-2);
});

test('projectile frame travel is clamped to remaining range and handles negative time',async()=>{
  const {projectileTravel}=await import('../src/projectile.js');
  assert.equal(projectileTravel(50,180,.05),9);assert.equal(projectileTravel(4,180,.05),4);
  assert.equal(projectileTravel(4,180,-1),0);assert.equal(projectileTravel(-2,180,1),0);
  assert.equal(projectileTravel(50,0,1),0);
});

test('relative projectile segment accounts for target translation and partial final frames',async()=>{
  const {relativeProjectileSegment}=await import('../src/projectile.js');
  const start={x:0,y:1,z:0},end={x:0,y:1,z:-9},delta={x:2,y:0,z:0};
  assert.deepEqual(relativeProjectileSegment(start,end,delta),{start:{x:2,y:1,z:0},end:{x:0,y:1,z:-9}});
  assert.deepEqual(relativeProjectileSegment(start,end,delta,.5),{start:{x:2,y:1,z:0},end:{x:1,y:1,z:-9}});
  assert.deepEqual(relativeProjectileSegment(start,end,{x:0,y:0,z:0}),{start,end});
});
