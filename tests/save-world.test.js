import test from 'node:test';
import assert from 'node:assert/strict';
import {readVehicles,snapshotVehicles,readWorldPoint} from '../src/save-world.js';

test('world snapshot stores parked transport, state and punctures but not active traffic',()=>{
 const cars=[{kind:'sport',color:0x123456,angle:1,health:50,mesh:{position:{x:12,z:34}},punctures:{'front-left':true},flooded:true},{kind:'sedan',traffic:true,mesh:{position:{x:0,z:0}}},{kind:'scooter',angle:0,health:100,paid:true,rental:true,mesh:{position:{x:30,z:10}}}];
 const save=snapshotVehicles(cars);assert.equal(save.length,2);assert.deepEqual(save[0].punctures,['front-left']);assert.equal(save[0].flooded,true);assert.equal(save[1].paid,true);assert.deepEqual(readVehicles(save),save);
});
test('reject malformed vehicle snapshots without partially replacing defaults',()=>{
 const car={kind:'sedan',x:0,z:0,angle:0,health:200,color:1};assert.equal(readVehicles([car,{...car,x:Infinity}]),null);assert.equal(readVehicles([{...car,kind:'unknown'}]),null);assert.equal(readVehicles(Array(41).fill(car)),null);assert.equal(readVehicles([{...car,kind:'scooter',health:100},{...car,kind:'scooter',health:100}]),null);assert.equal(readVehicles(null),null);assert.deepEqual(readVehicles([]),[]);assert.equal(readWorldPoint({x:'5',z:0}),null);assert.equal(readWorldPoint({x:300,z:-10}).x,300);
});
