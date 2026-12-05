import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAYER_DOWN_DURATION, createPlayerDown, stepPlayerDown } from '../src/player-down.js';

test('incapacitation only completes after three seconds of simulation time',()=>{
  const down=createPlayerDown();assert.equal(down.remaining,PLAYER_DOWN_DURATION);
  assert.equal(stepPlayerDown(down,1),false);assert.equal(stepPlayerDown(down,0),false);
  assert.equal(stepPlayerDown(down,-1),false);assert.equal(stepPlayerDown(down,NaN),false);
  assert.equal(stepPlayerDown(down,1.99),false);assert.equal(stepPlayerDown(down,.01),true);
  assert.ok(down.remaining<1e-8);assert.equal(stepPlayerDown(down,1),true);
});

test('a survivable knockdown recovers faster and is not fatal',()=>{
  const down=createPlayerDown(false);assert.equal(down.fatal,false);
  assert.equal(stepPlayerDown(down,1.5),false);assert.equal(stepPlayerDown(down,.1),true);
});
