import test from 'node:test';
import assert from 'node:assert/strict';
import { damageAtImpact } from '../src/combat.js';
test('head and limb shots differ, damage falls with distance',()=>{
  assert.ok(damageAtImpact(30,'head',10,70)>damageAtImpact(30,'body',10,70));
  assert.ok(damageAtImpact(30,'limb',10,70)<damageAtImpact(30,'body',10,70));
  assert.ok(damageAtImpact(30,'body',70,70)<damageAtImpact(30,'body',0,70));
  assert.ok(damageAtImpact(30,'body',1000,70)>0);
});
