import test from 'node:test';
import assert from 'node:assert/strict';
import { makePerson,applyAppearance,appearanceDefaults } from '../src/world.js';
test('appearance supports custom colours, hair, facial hair and body build',()=>{
  const person=makePerson();applyAppearance(person,{...appearanceDefaults,top:'5e3344',skin:'445566',hair:'aabbcc',hairStyle:'long',facialHair:'beard',build:'broad'});
  const u=person.userData;assert.equal(u.torso.material.color.getHexString(),'5e3344');assert.equal(u.head.material.color.getHexString(),'445566');
  assert.equal(u.faceParts.beard.visible,true);assert.ok(u.faceParts.sideHair.every(x=>x.visible));assert.ok(u.torso.scale.x>.64);
  applyAppearance(person,{...appearanceDefaults,hairStyle:'bald',build:'slim'});assert.equal(u.hair.visible,false);assert.equal(u.faceParts.beard.visible,false);assert.ok(u.faceParts.sideHair.every(x=>!x.visible));assert.ok(u.torso.scale.x<.64);
  applyAppearance(person,appearanceDefaults);assert.equal(u.hair.visible,true);assert.equal(u.torso.scale.x,.64);
});
test('invalid appearance colours fall back safely and reuse face parts',()=>{
  const person=makePerson();applyAppearance(person,{top:'invalid'});const details=person.userData.faceDetails,children=person.children.length;
  assert.equal(person.userData.torso.material.color.getHexString(),appearanceDefaults.top);applyAppearance(person,{hairStyle:'long'});assert.equal(person.userData.faceDetails,details);assert.equal(person.children.length,children);
});
