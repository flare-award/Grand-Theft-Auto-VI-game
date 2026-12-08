import test from 'node:test';
import assert from 'node:assert/strict';
import { isGreen, pedestrianMayEnter, stopLineDistance, signalStopDistance, obstacleGap, stepTrafficSpeed, pedestrianDistance } from '../src/traffic.js';

test('perpendicular signals alternate consistently',()=>{
  assert.equal(isGreen(true,0),true);assert.equal(isGreen(false,0),false);
  assert.equal(isGreen(true,12),false);assert.equal(isGreen(false,12),true);assert.equal(isGreen(true,10),false);assert.equal(isGreen(false,10),false);
  assert.equal(signalStopDistance({x:-20,z:3},{x:1,z:0},0),11);
  assert.equal(signalStopDistance({x:-20,z:3},{x:1,z:0},12),Infinity);
});
test('stop lines handle both directions and let committed traffic clear',()=>{
  assert.equal(stopLineDistance(-20,1),11);assert.equal(stopLineDistance(20,-1),11);
  assert.ok(stopLineDistance(-8,1)>40);assert.ok(stopLineDistance(8,-1)>40);
  assert.equal(stopLineDistance(-9,1),0);assert.equal(stopLineDistance(9,-1),0);
});
test('bounded braking stops at a red light then resumes on green',()=>{
  let x=-40,speed=11;for(let i=0;i<200;i++){const gap=signalStopDistance({x,z:0},{x:1,z:0},0),step=stepTrafficSpeed(speed,11,.05,gap);x+=step.movement;speed=step.speed;}
  assert.ok(x<=-9+1e-7&&x>=-9.5,`stopped at ${x}`);assert.equal(speed,0);
  for(let i=0;i<80;i++){const step=stepTrafficSpeed(speed,11,.05,signalStopDistance({x,z:0},{x:1,z:0},12));x+=step.movement;speed=step.speed;}
  assert.ok(x>0);
});
test('obstacles and braking maintain safe gap without backward travel',()=>{
  assert.equal(obstacleGap({x:0,z:0},{x:1,z:0},{x:10,z:1},2,5),5);
  assert.equal(obstacleGap({x:0,z:0},{x:1,z:0},{x:10,z:3},2,5),Infinity);
  assert.equal(obstacleGap({x:0,z:0},{x:1,z:0},{x:-3,z:0},2,5),Infinity);
  const step=stepTrafficSpeed(10,10,.5,1);assert.equal(step.movement,1);assert.equal(step.speed,0);
});
test('pedestrians stop before crossing on red but finish after signal changes',()=>{
  assert.equal(pedestrianDistance(-8.1,1,1,false).toFixed(1),'0.1');
  assert.equal(pedestrianDistance(-8,1,1,false),0);
  assert.equal(pedestrianDistance(-7,1,1,false),1);
  assert.equal(pedestrianDistance(8,-1,1,false),0);
  assert.equal(pedestrianDistance(-8,1,1,true),1);
});

test('pedestrians do not start crossing too late in the green phase',()=>{
  assert.equal(pedestrianMayEnter(true,0),true);assert.equal(pedestrianMayEnter(true,2),true);assert.equal(pedestrianMayEnter(true,2.01),false);assert.equal(pedestrianMayEnter(false,12),true);assert.equal(pedestrianMayEnter(false,22),false);
});

test('vehicles yield before entering a junction occupied by perpendicular traffic',async()=>{
  const {occupiedJunctionGap}=await import('../src/traffic.js');
  const p={x:-20,y:0,z:3},f={x:1,z:0},cross={position:{x:0,y:0,z:3},forward:{x:0,z:1}};
  assert.equal(occupiedJunctionGap(p,f,[cross]),11);
  assert.equal(occupiedJunctionGap(p,f,[{...cross,position:{x:0,y:8,z:3}}]),Infinity);
  assert.equal(occupiedJunctionGap(p,f,[{...cross,forward:{x:1,z:0}}]),Infinity);
  assert.equal(occupiedJunctionGap({x:-8,y:0,z:3},f,[cross]),Infinity,'already committed traffic clears the crossing');
});

test('cars in all four directions stop at their own red and clear the junction',()=>{
 for(const [position,forward,red,green,axis] of [
   [{x:-35,z:3},{x:1,z:0},0,12,'x'],[{x:35,z:-3},{x:-1,z:0},0,12,'x'],
   [{x:3,z:35},{x:0,z:-1},12,0,'z'],[{x:-3,z:-35},{x:0,z:1},12,0,'z']]){
   const p={...position};let speed=10;
   for(let i=0;i<240;i++){const step=stepTrafficSpeed(speed,10,.05,signalStopDistance(p,forward,red));speed=step.speed;p.x+=forward.x*step.movement;p.z+=forward.z*step.movement;}
   assert.ok(Math.abs(Math.abs(p[axis])-9)<.01,JSON.stringify({p,forward}));assert.equal(speed,0);
   for(let i=0;i<100;i++){const step=stepTrafficSpeed(speed,10,.05,signalStopDistance(p,forward,green));speed=step.speed;p.x+=forward.x*step.movement;p.z+=forward.z*step.movement;}
   assert.ok(p[axis]*forward[axis]>0,JSON.stringify({p,forward}));
 }
});
