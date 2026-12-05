import test from 'node:test';
import assert from 'node:assert/strict';
import { clamp, distance, nextWanted, speedStep, checkpoints } from '../src/logic.js';
test('clamp and wanted levels remain in bounds', () => {
  assert.equal(clamp(12, 0, 10), 10); assert.equal(nextWanted(5), 5); assert.equal(nextWanted(0, -1), 0);
});
test('distance and checkpoints are valid', () => {
  assert.equal(distance({x: 0, z: 0}, {x: 3, z: 4}), 5); assert.equal(checkpoints.length, 5);
});
test('car acceleration, braking and speed limits', () => {
  assert.ok(speedStep(0, 1, 1) > 0); assert.ok(speedStep(10, 0, 1) < 10);
  assert.ok(speedStep(100, 1, 1) <= 30); assert.ok(speedStep(-100, -1, 1) >= -12);
});
