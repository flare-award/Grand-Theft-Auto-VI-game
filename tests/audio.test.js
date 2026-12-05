import test from 'node:test';
import assert from 'node:assert/strict';
import { AudioEngine } from '../src/audio.js';
test('mission cue plays once per beat and resets for the next cutscene',()=>{
  const sound=new AudioEngine(),calls=[];sound.tone=(...args)=>calls.push(args);
  sound.beginCinematic();sound.cinematic(0,0);const first=calls.length;assert.equal(first,2);
  sound.cinematic(0,.1);assert.equal(calls.length,first);
  sound.cinematic(0,.51);assert.equal(calls.length,first+1);
  sound.beginCinematic();sound.cinematic(1,0);assert.equal(calls.length,first+3);
});
