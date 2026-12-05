import test from 'node:test';
import assert from 'node:assert/strict';
import { stepRoadVehicle } from '../src/road-navigation.js';
test('emergency vehicle follows a route around buildings',()=>{
  const blocked=(x,z)=>Math.abs(x)<10&&Math.abs(z)<18;
  const vehicle={mesh:{position:{x:-27,z:0},rotation:{y:0}},angle:0,speed:0};
  let closest=Infinity;
  for(let i=0;i<1200;i++){stepRoadVehicle(vehicle,{x:27,z:0},.05,blocked);assert.equal(blocked(vehicle.mesh.position.x,vehicle.mesh.position.z),false);closest=Math.min(closest,Math.hypot(vehicle.mesh.position.x-27,vehicle.mesh.position.z));if(closest<2)break;}
  assert.ok(closest<2,`vehicle reached target, remaining ${closest}`);
});
test('vehicle stops when no route can be found',()=>{
  const vehicle={mesh:{position:{x:0,z:0},rotation:{y:0}},angle:0,speed:4};
  assert.equal(stepRoadVehicle(vehicle,{x:27,z:0},.1,()=>true),false);assert.ok(vehicle.speed<4);
});
test('route between districts stays on the bridge rather than entering the sea',()=>{
  const water=(x,z)=>x>235&&x<400&&Math.abs(z)>7;
  const vehicle={mesh:{position:{x:180,z:0},rotation:{y:0}},angle:0,speed:0};
  let min=Infinity;
  for(let i=0;i<1000;i++){stepRoadVehicle(vehicle,{x:405,z:0},.05,water,12);assert.equal(water(vehicle.mesh.position.x,vehicle.mesh.position.z),false);min=Math.min(min,Math.hypot(vehicle.mesh.position.x-405,vehicle.mesh.position.z));if(min<2)break;}
  assert.ok(min<2);
});
