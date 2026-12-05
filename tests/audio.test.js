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

test('ambient music and effects have independent volume controls',()=>{
  const sound=new AudioEngine(),levels=[];const parameter={setValueAtTime(){},exponentialRampToValueAtTime(){}};
  sound.context={state:'running',currentTime:0,destination:{},createOscillator:()=>({frequency:parameter,connect:()=>({connect(){}}),start(){},stop(){}}),createGain:()=>({gain:{setValueAtTime(v){levels.push(v);},exponentialRampToValueAtTime(){}}})};
  sound.master=1;sound.effects=0;sound.ambient=1;sound.tone(440,.2,'sine',.1,440,'ambient');sound.tone(440,.2,'sine',.1);assert.equal(levels[0],.1);assert.equal(levels[1],.0001);
  sound.effects=1;sound.ambient=0;sound.tone(440,.2,'sine',.1);sound.tone(440,.2,'sine',.1,440,'ambient');assert.equal(levels[2],.1);assert.equal(levels[3],.0001);
});
