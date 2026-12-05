import test from 'node:test';
import assert from 'node:assert/strict';
import { findFootRoute, segmentHitsCircle } from '../src/police-ai.js';
test('car cover blocks a shot only when between the endpoints',()=>{
  const a={x:0,z:0},b={x:20,z:0};
  assert.equal(segmentHitsCircle(a,b,{x:10,z:1},2),true);
  assert.equal(segmentHitsCircle(a,b,{x:10,z:3},2),false);
  assert.equal(segmentHitsCircle(a,b,{x:25,z:0},2),false);
});
test('police foot route avoids a building between officer and player',()=>{
  const wall=(x,z)=>Math.abs(x)<10&&Math.abs(z)<18;
  const path=findFootRoute({x:-27,z:0},{x:27,z:0},wall);
  assert.ok(path.length>3);assert.ok(path.some(p=>Math.abs(p.z)>=18));
  assert.ok(path.slice(0,-1).every(p=>!wall(p.x,p.z)));
  for(let i=1;i<path.length-1;i++)assert.ok(Math.abs(path[i].x-path[i-1].x)<=9&&Math.abs(path[i].z-path[i-1].z)<=9);
});
test('interior route finds a path through the gallery zig-zag',async()=>{
  const {blocked,interiorGrid}=await import('../src/world.js');
  const path=findFootRoute({x:800,z:40},{x:807,z:-30},(x,z)=>blocked([],x,z,.45),interiorGrid('vault'));
  assert.ok(path.length>30);assert.ok(path.every(p=>!blocked([],p.x,p.z,.45)));
  assert.ok(path.some(p=>p.z>19&&p.z<22&&p.x>800));
  assert.ok(path.some(p=>p.z>-1&&p.z<2&&p.x<800));
});
