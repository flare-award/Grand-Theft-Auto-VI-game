import test from 'node:test';
import assert from 'node:assert/strict';
import { BUS_ROUTES,createBusMotion,stepBus } from '../src/buses.js';
test('three routes: buses close doors, travel, then stop and open doors',()=>{
  assert.equal(BUS_ROUTES.length,3);const route=BUS_ROUTES[0],bus=createBusMotion(route);
  stepBus(bus,route,18);assert.equal(bus.doorsOpen,true);stepBus(bus,route,1);assert.equal(bus.doorsOpen,false);assert.ok(bus.doorProgress>0&&bus.doorProgress<1);stepBus(bus,route,1);assert.equal(bus.doorProgress,0);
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
  const fare=createFareState(false);assert.equal(stepFare(fare,4,true),null);assert.equal(stepFare(fare,1,false),null);assert.equal(stepFare(fare,1,true),'warn');assert.equal(stepFare(fare,7,true),null);assert.equal(stepFare(fare,1,true),'report');assert.equal(stepFare(fare,10,true),null);
  assert.equal(stepFare(createFareState(true),10,true),null);
});

test('corners are not stops and buses wait only at marked stops away from junctions',()=>{
  for(const route of BUS_ROUTES){assert.equal(route.filter(p=>p.stop).length,4);for(const p of route.filter(p=>p.stop))assert.ok(Math.max(Math.abs(p.x-Math.round(p.x/45)*45),Math.abs(p.z-Math.round(p.z/45)*45))>15);}
  const route=BUS_ROUTES[0],bus=createBusMotion(route);bus.x=route[1].x;bus.z=route[1].z;bus.dwell=0;bus.doorsOpen=false;stepBus(bus,route,.05);assert.equal(bus.target,2);assert.equal(bus.doorsOpen,false);assert.equal(bus.dwell,0);
});

test('fare can be paid after warning but not after a report',async()=>{
  const {createFareState,stepFare,payFare}=await import('../src/buses.js');
  const f=createFareState(false);assert.equal(payFare(f,9),false);assert.equal(stepFare(f,5,true),'warn');assert.equal(payFare(f,10),true);assert.equal(stepFare(f,20,true),null);
  const other=createFareState(false);stepFare(other,5,true);stepFare(other,8,true);assert.equal(payFare(other,10),false);
});
test('stop names, approach distances and door animation follow the route',async()=>{
  const {busStopName,nextBusStop,distanceToNextStop}=await import('../src/buses.js');
  const route=BUS_ROUTES[0],bus=createBusMotion(route);assert.equal(nextBusStop(route,1),2);assert.equal(busStopName(0,2),'Восточная площадь');
  assert.ok(distanceToNextStop(bus,route)>100);bus.x=route[2].x;bus.z=route[2].z;bus.target=2;bus.dwell=0;stepBus(bus,route,.05);assert.equal(bus.doorsOpen,false);assert.equal(bus.doorProgress,0);stepBus(bus,route,.75);assert.ok(bus.doorProgress>.4&&bus.doorProgress<.6);stepBus(bus,route,.75);assert.equal(bus.doorsOpen,true);
});

test('at corners buses stop and face the new street before moving',()=>{
  const route=BUS_ROUTES[0],b=createBusMotion(route);b.x=route[1].x;b.z=route[1].z;b.target=1;b.dwell=0;b.speed=8;stepBus(b,route,.05);assert.equal(b.speed,0);assert.equal(b.target,2);
  const x=b.x,z=b.z;stepBus(b,route,.05);assert.equal(b.x,x);assert.equal(b.z,z);assert.equal(b.speed,0);
  for(let i=0;i<100;i++)stepBus(b,route,.05);assert.ok(b.z>z);assert.equal(b.x,x);
  assert.ok(Math.abs(Math.sin(b.angle))<1e-6,'bus faces along the new street');
});

test('buses follow right-hand lanes on each straight segment',()=>{
 for(const route of BUS_ROUTES){const [top,ne,right,se,bottom,sw,left,nw]=route;
  assert.equal(top.z,ne.z);assert.equal(right.x,ne.x);assert.equal(right.x,se.x);assert.equal(bottom.z,se.z);assert.equal(bottom.z,sw.z);assert.equal(left.x,sw.x);assert.equal(left.x,nw.x);assert.equal(top.z,nw.z);
  assert.equal(((top.z%45)+45)%45,3);assert.equal(((right.x%45)+45)%45,42);assert.equal(((bottom.z%45)+45)%45,42);assert.equal(((left.x%45)+45)%45,3);
 }
});
