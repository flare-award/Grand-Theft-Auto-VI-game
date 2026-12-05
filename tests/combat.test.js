import test from 'node:test';
import assert from 'node:assert/strict';
import { damageAtImpact } from '../src/combat.js';
test('head and limb shots differ, damage falls with distance',()=>{
  assert.ok(damageAtImpact(30,'head',10,70)>damageAtImpact(30,'body',10,70));
  assert.ok(damageAtImpact(30,'limb',10,70)<damageAtImpact(30,'body',10,70));
  assert.ok(damageAtImpact(30,'body',70,70)<damageAtImpact(30,'body',0,70));
  assert.ok(damageAtImpact(30,'body',1000,70)>0);
});

test('hit reaction leans away from the impact and returns to neutral',async()=>{
  const {hitDirection,hitReactionAngle}=await import('../src/combat.js');const position={x:0,z:0};
  assert.equal(hitDirection(position,{x:5,z:0},0),-1);
  assert.equal(hitDirection(position,{x:-5,z:0},0),1);
  assert.ok(hitReactionAngle(.175,-1)<-.29);
  assert.equal(hitReactionAngle(0,1),0);
  assert.ok(Math.abs(hitReactionAngle(.35,1))<1e-10);
});

test('melee selects the closest visible target in front rather than array order',async()=>{
  const {selectMeleeTarget}=await import('../src/combat.js');const actor=(x,z,y=0)=>({mesh:{position:{x,y,z}}});
  const near=actor(0,-1),far=actor(0,-2),side=actor(2,0),back=actor(0,1),above=actor(0,-.5,3);
  const origin={x:0,y:0,z:0},forward={x:0,z:-1};
  assert.equal(selectMeleeTarget(origin,forward,[far,side,back,above,near],2.5),near);
  assert.equal(selectMeleeTarget(origin,forward,[near,far],2.5,(_a,b)=>b===near.mesh.position),far);
  assert.equal(selectMeleeTarget(origin,forward,[side,back,above],2.5),null);
});

test('reload only transfers the rounds that fit and are available',async()=>{
  const {refillMagazine}=await import('../src/combat.js');
  const a={clip:5,reserve:7};assert.equal(refillMagazine(a,30),7);assert.deepEqual(a,{clip:12,reserve:0});
  const b={clip:11,reserve:20};assert.equal(refillMagazine(b,12),1);assert.deepEqual(b,{clip:12,reserve:19});
  assert.equal(refillMagazine(b,12),0);
});
