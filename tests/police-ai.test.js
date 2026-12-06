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

test('search timer needs three uninterrupted minutes out of sight', async()=>{
  const {stepSearchTimer}=await import('../src/police-ai.js');
  assert.equal(stepSearchTimer(180,179,false),1);
  assert.equal(stepSearchTimer(1,1,true),180, 'sighting at expiration prevents escape');
  assert.equal(stepSearchTimer(1,1,false),0);
  assert.equal(stepSearchTimer(10,-1,false),10);
});

test('both driving and foot officers observe only visible nearby suspects', async()=>{
  const {officerSeesTarget}=await import('../src/police-ai.js');
  const roomOf=p=>p.x>=100?'inside':'outside';
  const wall=(a,b)=>a.z<0&&b.z>0;
  const opt={roomOf,lineBlocked:wall};
  const cop={alive:true,driving:true,carMesh:{position:{x:0,y:0,z:-2}},mesh:{position:{x:80,y:0,z:0}}};
  assert.equal(officerSeesTarget(cop,{x:5,y:0,z:-2},opt),true);
  assert.equal(officerSeesTarget(cop,{x:5,y:0,z:2},opt),false, 'wall blocks sight');
  assert.equal(officerSeesTarget(cop,{x:5,y:0,z:-2},{...opt,hidden:true}),false);
  assert.equal(officerSeesTarget(cop,{x:110,y:0,z:-2},opt),false);
  assert.equal(officerSeesTarget(cop,{x:5,y:10,z:-2},opt),false);
  cop.driving=false;assert.equal(officerSeesTarget(cop,{x:5,y:0,z:-2},opt),false);
  cop.mesh.position={x:6,y:0,z:-2};assert.equal(officerSeesTarget(cop,{x:5,y:0,z:-2},opt),true);
  cop.alive=false;assert.equal(officerSeesTarget(cop,{x:5,y:0,z:-2},opt),false);
});

test('search sectors are distinct, bounded, and skip blocked points',async()=>{
  const {searchWaypoint}=await import('../src/police-ai.js');
  const origin={x:10,y:0,z:20};
  const first=searchWaypoint(origin,0,0,()=>true),second=searchWaypoint(origin,1,0,()=>true);
  assert.notDeepEqual(first,second);assert.equal(Math.hypot(first.x-origin.x,first.z-origin.z),6);
  const next=searchWaypoint(origin,0,0,p=>Math.abs(p.x-first.x)>.01||Math.abs(p.z-first.z)>.01);
  assert.notDeepEqual(first,next);assert.equal(searchWaypoint(origin,0,0,()=>false),null);
});
