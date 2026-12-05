import test from 'node:test';
import assert from 'node:assert/strict';
import { createRagdoll, stepRagdoll } from '../src/ragdoll.js';

test('articulated body falls, settles and stays above ground',()=>{
  const body=createRagdoll({x:0,y:0,z:0},{x:-4,z:0},80);
  for(let i=0;i<400;i++)stepRagdoll(body,.01);
  assert.equal(body.active,false);
  for(const p of Object.values(body.points)){assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z));assert.ok(p.y>=.119);}
  assert.ok(body.points.head.y<1.9);assert.ok(body.points.hips.x>0);
  assert.ok(Math.abs(Math.hypot(body.points.head.x-body.points.hips.x,body.points.head.y-body.points.hips.y,body.points.head.z-body.points.hips.z)-1)<.08);
});
test('fixed-step fall is deterministic across frame grouping',()=>{
  const a=createRagdoll({x:0,y:0,z:0},{x:2,z:3},50),b=createRagdoll({x:0,y:0,z:0},{x:2,z:3},50);
  for(let i=0;i<100;i++)stepRagdoll(a,.01);for(let i=0;i<20;i++)stepRagdoll(b,.05);
  assert.ok(Math.abs(a.points.head.x-b.points.head.x)<1e-9);assert.ok(Math.abs(a.points.head.y-b.points.head.y)<1e-9);
});

test('falling joints do not pass through a wall',()=>{const wall=(x)=>x>0&&x<10;const body=createRagdoll({x:-2,y:0,z:0},{x:-10,z:0},150);for(let i=0;i<300;i++){stepRagdoll(body,.01,wall);for(const p of Object.values(body.points))assert.equal(wall(p.x),false);}});
