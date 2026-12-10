import test from 'node:test';
import assert from 'node:assert/strict';
import {atmosphere} from '../src/environment.js';
test('daylight and twilight follow a periodic cycle without stars',()=>{
  const noon=atmosphere(.25),sunset=atmosphere(.5),night=atmosphere(.75),again=atmosphere(1.25);
  assert.equal(noon.day,1);assert.ok(night.day<.1);assert.ok(sunset.twilight>.99);
  assert.equal(night.stars,0);assert.equal(noon.stars,0);assert.ok(night.sky.b<.05);assert.ok(noon.reflection>night.reflection);
  assert.ok(Math.abs(noon.sky.b-again.sky.b)<1e-12);
  for(let t=-1;t<2;t+=.01){const f=atmosphere(t);for(const c of Object.values(f.sky))assert.ok(c>=0&&c<=1);}
});

test('minimap labels distinguish the coast, bridge, district and interiors',async()=>{
  const {locationName}=await import('../src/environment.js');
  assert.equal(locationName({x:223,z:15}),'ПЛЯЖ');
  assert.equal(locationName({x:300,z:0}),'МОСТ');
  assert.equal(locationName({x:300,z:40}),'ЗАЛИВ');
  assert.equal(locationName({x:450,z:0}),'ВОСТОЧНЫЙ РАЙОН');
  assert.equal(locationName({x:-20,z:20}),'ПАРК');
  assert.equal(locationName({x:1100,z:0}),'КВАРТИРА');
  assert.equal(locationName({x:1200,z:0}),'АВТОБУС');
});
