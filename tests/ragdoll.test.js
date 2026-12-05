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

test('arms and legs have separate elbow and knee joints',()=>{
  const body=createRagdoll({x:0,y:0,z:0},{x:1,z:0},50);
  for(const name of ['leftElbow','rightElbow','leftKnee','rightKnee'])assert.ok(body.points[name]);
  for(let i=0;i<200;i++)stepRagdoll(body,.01);
  for(const [a,b,target] of [['leftElbow','leftHand',.38],['rightElbow','rightHand',.38],['leftKnee','leftFoot',.44],['rightKnee','rightFoot',.44]]){
    const p=body.points[a],q=body.points[b];assert.ok(Math.abs(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)-target)<.08);
  }
});

test('ragdoll does not freeze after three seconds while still falling',()=>{
  const body=createRagdoll({x:0,y:30,z:0},{x:0,z:0},0);
  for(let i=0;i<310;i++)stepRagdoll(body,.01);
  assert.equal(body.active,true);assert.ok(body.points.hips.y>1);
  for(let i=0;i<1200&&body.active;i++)stepRagdoll(body,.01);
  assert.equal(body.active,false);assert.ok(body.points.hips.y<2);
});

test('joints settle on elevated surfaces and do not snap upwards from underneath',()=>{
  const floor=(x,z,previousY)=>Math.abs(x)<10&&Math.abs(z)<10&&previousY>=20.1?20:0;
  const onRoof=createRagdoll({x:0,y:20,z:0},{x:0,z:0},0);
  for(let i=0;i<1200&&onRoof.active;i++)stepRagdoll(onRoof,.01,()=>false,floor);
  assert.equal(onRoof.active,false);
  for(const joint of Object.values(onRoof.points))assert.ok(joint.y>=20.119,`joint below roof: ${joint.y}`);
  const below=createRagdoll({x:0,y:2,z:0},{x:0,z:0},0);
  for(let i=0;i<100;i++)stepRagdoll(below,.01,()=>false,floor);
  assert.ok(below.points.hips.y<3);
});

test('joints can fall from an elevated surface when outside its footprint',()=>{
  const floor=(x,z,previousY)=>x<0&&previousY>=10.1?10:0;
  const body=createRagdoll({x:-.15,y:10,z:0},{x:-10,z:0},160);
  for(let i=0;i<1300&&body.active;i++)stepRagdoll(body,.01,()=>false,floor);
  assert.ok(body.points.hips.x>0);assert.ok(body.points.hips.y<2);
});

test('another hit restarts a settled body and pushes away from the source',async()=>{
  const {applyRagdollImpulse}=await import('../src/ragdoll.js');const body=createRagdoll({x:0,y:0,z:0},{x:0,z:0},0);
  for(let i=0;i<1200&&body.active;i++)stepRagdoll(body,.01);
  assert.equal(body.active,false);const before=body.points.hips.x;applyRagdollImpulse(body,{x:before-10,z:body.points.hips.z},60);
  assert.equal(body.active,true);for(let i=0;i<50;i++)stepRagdoll(body,.01);assert.ok(body.points.hips.x>before+.1);
});

test('recovery smoothly blends fallen joints into a standing pose at the selected position',async()=>{
  const {createRagdollRecovery,stepRagdollRecovery,RAGDOLL_RECOVERY_DURATION}=await import('../src/ragdoll.js');
  const body=createRagdoll({x:0,y:0,z:0},{x:-4,z:0},80);for(let i=0;i<400;i++)stepRagdoll(body,.01);
  const start=body.points.head.y,stand={x:2,y:10,z:3},rise=createRagdollRecovery(body,stand,Math.PI/2);
  assert.equal(stepRagdollRecovery(body,rise,0),false);assert.equal(body.points.head.y,start);
  assert.equal(stepRagdollRecovery(body,rise,RAGDOLL_RECOVERY_DURATION/2),false);assert.ok(body.points.head.y>start&&body.points.head.y<11.9);
  assert.equal(stepRagdollRecovery(body,rise,RAGDOLL_RECOVERY_DURATION/2),true);assert.ok(Math.abs(body.points.head.y-11.9)<1e-9);assert.equal(body.points.hips.x,2);assert.equal(body.points.hips.z,3);assert.equal(body.points.hips.px,body.points.hips.x);
});
