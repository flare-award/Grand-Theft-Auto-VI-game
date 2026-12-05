import test from 'node:test';
import assert from 'node:assert/strict';
import { verticalLook,cameraFov } from '../src/camera-settings.js';
test('mouse inversion and sensitivity affect vertical camera movement',()=>{
  assert.ok(verticalLook(0,10,4,false)<0);assert.ok(verticalLook(0,10,4,true)>0);
  assert.ok(Math.abs(verticalLook(0,10,8))>Math.abs(verticalLook(0,10,2)));
  assert.equal(verticalLook(0,-1e9,4),.6);assert.equal(verticalLook(0,1e9,4),-.85);
});
test('field of view stays in bounds and narrows while aiming',()=>{
  assert.equal(cameraFov(75),75);assert.ok(cameraFov(75,true)<75);assert.equal(cameraFov(999),90);assert.equal(cameraFov(-10),50);assert.equal(cameraFov(NaN),58);
});
