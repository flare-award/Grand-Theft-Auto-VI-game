import test from 'node:test';
import assert from 'node:assert/strict';
import { BUS_ROUTES,createBusMotion,stepBus } from '../src/buses.js';
test('three routes: buses close doors, travel, then stop and open doors',()=>{
  assert.equal(BUS_ROUTES.length,3);const route=BUS_ROUTES[0],bus=createBusMotion(route);
  stepBus(bus,route,19);assert.equal(bus.doorsOpen,true);stepBus(bus,route,1);assert.equal(bus.doorsOpen,false);
  for(let i=0;i<1000&&!bus.doorsOpen;i++)stepBus(bus,route,.05);
  assert.equal(bus.doorsOpen,true);assert.equal(bus.speed,0);assert.equal(bus.x,route[2].x);assert.equal(bus.z,route[2].z);
});
test('seat challenge only succeeds inside the timing window and before timeout',async()=>{
  const { createSeatChallenge,seatChallengeSuccess }=await import('../src/buses.js');
  const c=createSeatChallenge();assert.equal(seatChallengeSuccess(c),false);
  c.elapsed=.75;assert.equal(seatChallengeSuccess(c),true);
  c.elapsed=1.2;assert.equal(seatChallengeSuccess(c),false);
  c.elapsed=8.25;assert.equal(seatChallengeSuccess(c),false);
});
test('a bus slows for an obstruction without opening its doors',()=>{
  const route=BUS_ROUTES[0],bus=createBusMotion(route);bus.dwell=0;bus.doorsOpen=false;bus.speed=8;
  for(let i=0;i<50;i++)stepBus(bus,route,.05,true);
  assert.equal(bus.speed,0);assert.equal(bus.doorsOpen,false);assert.equal(bus.dwell,0);
  stepBus(bus,route,.05,false);assert.ok(bus.speed>0);
});
test('the conductor reports unpaid fare after a delay only once',async()=>{
  const { createFareState,stepFare }=await import('../src/buses.js');
  const fare=createFareState(false);assert.equal(stepFare(fare,4,true),null);assert.equal(stepFare(fare,1,false),null);assert.equal(stepFare(fare,.1,true),'report');assert.equal(stepFare(fare,10,true),null);
  assert.equal(stepFare(createFareState(true),10,true),null);
});

test('corners are not stops and buses wait only at marked stops away from junctions',()=>{
  for(const route of BUS_ROUTES){assert.equal(route.filter(p=>p.stop).length,4);for(const p of route.filter(p=>p.stop))assert.ok(Math.max(Math.abs(p.x-Math.round(p.x/45)*45),Math.abs(p.z-Math.round(p.z/45)*45))>15);}
  const route=BUS_ROUTES[0],bus=createBusMotion(route);bus.x=route[1].x;bus.z=route[1].z;bus.dwell=0;bus.doorsOpen=false;stepBus(bus,route,.05);assert.equal(bus.target,2);assert.equal(bus.doorsOpen,false);assert.equal(bus.dwell,0);
});
