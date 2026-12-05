import test from 'node:test';
import assert from 'node:assert/strict';
import { BUS_ROUTES,createBusMotion,stepBus } from '../src/buses.js';
test('three routes: buses close doors, travel, then stop and open doors',()=>{
  assert.equal(BUS_ROUTES.length,3);const route=BUS_ROUTES[0],bus=createBusMotion(route);
  stepBus(bus,route,19);assert.equal(bus.doorsOpen,true);stepBus(bus,route,1);assert.equal(bus.doorsOpen,false);
  for(let i=0;i<1000&&!bus.doorsOpen;i++)stepBus(bus,route,.05);
  assert.equal(bus.doorsOpen,true);assert.equal(bus.speed,0);assert.equal(bus.x,route[1].x);assert.equal(bus.z,route[1].z);
});
