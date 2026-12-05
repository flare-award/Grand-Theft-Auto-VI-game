import test from 'node:test';
import assert from 'node:assert/strict';
import { blocked, lineBlocked, isInside, isWater } from '../src/world.js';

test('building and world boundaries block movement', () => {
  const obstacles=[{x:20,z:20,hw:5,hd:5}];
  assert.equal(blocked(obstacles,20,20),true);
  assert.equal(blocked(obstacles,0,0),false);
  assert.equal(blocked(obstacles,-220,0),true);
  assert.equal(blocked(obstacles,700,0),false);
});
test('witnesses cannot see through buildings or between interior and street', () => {
  const wall=[{x:10,z:0,hw:2,hd:5}];
  assert.equal(lineBlocked(wall,{x:0,z:0},{x:20,z:0}),true);
  assert.equal(lineBlocked(wall,{x:0,z:10},{x:20,z:10}),false);
  assert.equal(lineBlocked(wall,{x:0,z:0},{x:700,z:0}),true);
  assert.equal(isInside({x:700}),true); assert.equal(isWater({x:260,z:0}),false); assert.equal(isWater({x:260,z:20}),true);
});
test('interior visibility accounts for counters and gallery partitions',()=>{
  assert.equal(lineBlocked([],{x:700,z:-10},{x:700,z:0}),true);
  assert.equal(lineBlocked([],{x:708,z:-10},{x:708,z:0}),false);
  assert.equal(lineBlocked([],{x:790,z:10},{x:790,z:30}),true);
  assert.equal(lineBlocked([],{x:800,z:40},{x:807,z:-30}),true);
  assert.equal(lineBlocked([{x:5.2,z:0,hw:.05,hd:2}],{x:0,z:0},{x:12,z:0}),true);
});

test('vehicle models have distinct silhouettes, windows and individually addressable wheels',async()=>{
  const THREE=await import('three');const {makeCar,makeBus,makeScooter,materials}=await import('../src/world.js');
  const sport=makeCar(0xabcdef,false,'sport'),sedan=makeCar(0xabcdef,false,'sedan'),suv=makeCar(0xabcdef,false,'suv');
  const height=model=>new THREE.Box3().setFromObject(model).max.y;
  assert.ok(height(sport)<height(sedan)&&height(sedan)<height(suv));
  assert.equal(materials.glass.transparent,true);assert.ok(materials.glass.opacity<1);
  for(const model of [sport,sedan,suv,makeBus()]){
    assert.equal(Object.keys(model.userData.wheels).length,4);
    for(const [id,w] of Object.entries(model.userData.wheels)){assert.equal(w.wheel.userData.isWheel,true);assert.equal(w.wheel.userData.wheelId,id);}
  }
  assert.deepEqual(Object.keys(makeScooter().userData.wheels).sort(),['front-left','rear-left']);
});

test('first person weapon models have independent silhouettes and muzzle flashes',async()=>{
  const {makeHeldWeapon}=await import('../src/world.js');
  for(const kind of ['pistol','smg','shotgun','rifle','rocket']){
    const model=makeHeldWeapon(kind);assert.ok(model.children.length>=3);assert.equal(model.userData.flash.visible,false);assert.ok(model.children.includes(model.userData.flash));
  }
  const bat=makeHeldWeapon('bat');assert.equal(bat.userData.flash.visible,false);assert.equal(bat.children.includes(bat.userData.flash),false);
});

test('nested character accessories, limbs and torso map to the right damage zones',async()=>{
  const {makePerson,applyAppearance,characterHitZone}=await import('../src/world.js');const person=makePerson();applyAppearance(person,{hat:'on',glasses:'on',hairStyle:'long',facialHair:'beard'});const u=person.userData;
  for(const object of [u.head,u.hair,u.eyes[0],u.hat.children[0],u.glasses,u.faceParts.nose,u.faceParts.beard,u.faceParts.sideHair[0]])assert.equal(characterHitZone(person,object),'head');
  for(const object of [u.arms[0].children[0],u.legs[0].children[0],u.shoes[0]])assert.equal(characterHitZone(person,object),'limb');
  assert.equal(characterHitZone(person,u.torso),'body');
});

test('ragdoll visual keeps world-space joint heights when its root is elevated',async()=>{
  const THREE=await import('three');const {makePerson,makeRagdollVisual,drawRagdoll}=await import('../src/world.js');const {createRagdoll}=await import('../src/ragdoll.js');
  const person=makePerson(),visual=makeRagdollVisual(person),ragdoll=createRagdoll({x:2,y:20,z:3},null);drawRagdoll(person,visual,ragdoll.points);person.updateMatrixWorld(true);
  const head=new THREE.Vector3();visual.head.getWorldPosition(head);assert.ok(Math.abs(head.y-ragdoll.points.head.y)<1e-9);assert.ok(Math.abs(person.position.y-ragdoll.points.hips.y)<1e-9);
});

test('ragdoll visuals preserve hit zones and restore the original appearance',async()=>{
  const {makePerson,applyAppearance,makeRagdollVisual,restoreRagdollVisual,characterHitZone}=await import('../src/world.js');const p=makePerson();applyAppearance(p,{hat:'on',glasses:'off',hairStyle:'bald'});p.scale.setScalar(.9);p.rotation.y=1.2;const count=p.children.length;
  const v=makeRagdollVisual(p);assert.equal(characterHitZone(p,v.head),'head');assert.equal(characterHitZone(p,v.leftLowerLeg),'limb');assert.equal(characterHitZone(p,v.torso),'body');restoreRagdollVisual(p,v);
  assert.equal(p.children.length,count);assert.equal(p.scale.x,.9);assert.equal(p.rotation.y,1.2);assert.equal(p.userData.hat.visible,true);assert.equal(p.userData.glasses.visible,false);assert.equal(p.userData.hair.visible,false);assert.equal(p.userData.torso.visible,true);
});
