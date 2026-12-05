import test from 'node:test';
import assert from 'node:assert/strict';
import { vehicleFootprint, obstacleFootprint, footprintContact, collisionResponse } from '../src/vehicle-collision.js';

test('vehicle footprints respect length, width and orientation',()=>{
  const car=vehicleFootprint({x:0,z:0},0);
  assert.equal(footprintContact(car,vehicleFootprint({x:2.8,z:0},0)),null,'parallel cars clear each other sideways');
  assert.ok(footprintContact(car,vehicleFootprint({x:0,z:-5},0)),'parallel cars touch bumper to bumper');
  assert.ok(footprintContact(car,vehicleFootprint({x:3.7,z:0},Math.PI/2)),'perpendicular nose overlaps the side');
  assert.equal(footprintContact(car,vehicleFootprint({x:4.2,z:0},Math.PI/2)),null);
});

test('wall contact returns a separating normal and leaves tangent motion',()=>{
  const car=vehicleFootprint({x:0,z:0},0),wall=obstacleFootprint({x:0,z:-3,hw:10,hd:.5});
  const contact=footprintContact(car,wall);assert.ok(contact);assert.ok(contact.normal.z>0);
  const response=collisionResponse({x:8,z:-20},{x:0,z:0},contact.normal,0);
  assert.equal(response.impact,20);assert.equal(response.x,8);assert.equal(response.z,0);
});

test('cars travelling together neither bounce nor take impact damage',()=>{
  const response=collisionResponse({x:0,z:-20},{x:0,z:-20},{x:0,z:1});
  assert.equal(response.impact,0);assert.equal(response.z,-20);
  const movingAway=collisionResponse({x:0,z:5},{x:0,z:0},{x:0,z:1});
  assert.equal(movingAway.impact,0);assert.equal(movingAway.z,5);
});

test('vehicle sizes match scooter and bus footprints',async()=>{
  const {VEHICLE_PROFILES}=await import('../src/vehicle.js');
  const scooter=vehicleFootprint({x:0,z:0},0,VEHICLE_PROFILES.scooter.halfWidth,VEHICLE_PROFILES.scooter.halfLength);
  const wall=obstacleFootprint({x:1.25,z:0,hw:.5,hd:2});assert.equal(footprintContact(scooter,wall),null);
  const bus=vehicleFootprint({x:0,z:0},0,VEHICLE_PROFILES.bus.halfWidth,VEHICLE_PROFILES.bus.halfLength);
  assert.ok(footprintContact(bus,wall));
});
