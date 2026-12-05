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

test('swept vehicle footprint catches a person on its path, but not above or beside it',async()=>{
  const {sweptPedestrianImpact}=await import('../src/combat.js');const shape={halfWidth:1,halfLength:2};
  const a={x:0,y:0,z:0},b={x:0,y:0,z:-12};
  assert.equal(sweptPedestrianImpact(a,b,0,shape,{x:1.2,y:0,z:-6}),true);
  assert.equal(sweptPedestrianImpact(a,b,0,shape,{x:2,y:0,z:-6}),false);
  assert.equal(sweptPedestrianImpact(a,b,0,shape,{x:0,y:20,z:-6}),false);
  assert.equal(sweptPedestrianImpact({x:0,y:0,z:0},{x:12,y:0,z:0},Math.PI/2,shape,{x:6,y:0,z:1.2}),true);
  assert.equal(sweptPedestrianImpact(a,a,0,shape,{x:0,y:0,z:-2.3}),true);
  assert.equal(sweptPedestrianImpact(a,a,0,shape,{x:0,y:0,z:-3}),false);
});

test('blast and delayed bullet checks account for the target height',async()=>{
  const {withinBlastRadius,projectileStillHitsActor}=await import('../src/combat.js');
  const origin={x:0,y:0,z:0};
  assert.equal(withinBlastRadius(origin,{x:3,y:3,z:0},5),true);
  assert.equal(withinBlastRadius(origin,{x:0,y:6,z:0},5),false);
  assert.equal(projectileStillHitsActor({x:0,y:1.6,z:0},origin),true);
  assert.equal(projectileStillHitsActor({x:0,y:1.6,z:0},{x:0,y:10,z:0}),false);
  assert.equal(projectileStillHitsActor({x:0,y:1.6,z:0},{x:3,y:0,z:0}),false);
});

test('a close burst accumulates impact, but separated shots do not',async()=>{
  const {recordRecentImpact,decayRecentImpact}=await import('../src/combat.js');const p={};
  assert.equal(recordRecentImpact(p,12),12);decayRecentImpact(p,.1);assert.equal(recordRecentImpact(p,18),30);assert.equal(recordRecentImpact(p,10),40);
  decayRecentImpact(p,.36);assert.equal(recordRecentImpact(p,8),8);decayRecentImpact(p,1);assert.equal(p.recentImpact,0);
});

test('a delayed hit can reach a fallen actor below their hip but not one on another floor',async()=>{
  const {projectileStillHitsActor}=await import('../src/combat.js');const actor={x:0,y:.6,z:0};
  assert.equal(projectileStillHitsActor({x:0,y:.12,z:0},actor),false);
  assert.equal(projectileStillHitsActor({x:0,y:.12,z:0},actor,true),true);
  assert.equal(projectileStillHitsActor({x:0,y:10,z:0},actor,true),false);
});

test('melee wind-up reaches one contact and returns even across a large frame',async()=>{
  const {createMeleeSwing,stepMeleeSwing,meleeSwingPose}=await import('../src/combat.js');
  for(const kind of ['hands','bat']){
    const swing=createMeleeSwing(kind,.8,{x:1,y:2,z:3});
    assert.equal(meleeSwingPose(swing),0);assert.equal(stepMeleeSwing(swing,swing.contact/2).impact,false);
    assert.ok(meleeSwingPose(swing)>.7&&meleeSwingPose(swing)<.71);
    assert.equal(stepMeleeSwing(swing,swing.contact/2).impact,true);assert.ok(Math.abs(meleeSwingPose(swing)-1)<1e-10);
    assert.deepEqual(stepMeleeSwing(swing,100),{impact:false,finished:true});assert.ok(Math.abs(meleeSwingPose(swing))<1e-10);
    const skipped=createMeleeSwing(kind,0,{x:0,y:0,z:0});assert.deepEqual(stepMeleeSwing(skipped,10),{impact:true,finished:true});
    assert.deepEqual(stepMeleeSwing(skipped,10),{impact:false,finished:true});
  }
});

test('hostile strike gives a visible wind-up and resolves once at contact',async()=>{
  const {createHostileSwing,stepMeleeSwing,meleeSwingPose}=await import('../src/combat.js');
  const swing=createHostileSwing(Math.PI/2,{x:0,y:0,z:0});
  assert.equal(swing.contact,.45);assert.equal(swing.duration,.7);
  assert.equal(stepMeleeSwing(swing,.2).impact,false);assert.ok(meleeSwingPose(swing)>.6);
  assert.equal(stepMeleeSwing(swing,.25).impact,true);assert.ok(Math.abs(meleeSwingPose(swing)-1)<1e-12);
  assert.deepEqual(stepMeleeSwing(swing,1),{impact:false,finished:true});
});
