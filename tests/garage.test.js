import test from 'node:test';
import assert from 'node:assert/strict';
import { GARAGE, inGarageBay,garageDoorTarget } from '../server/garage.js';
import { readVehicles,snapshotVehicles } from '../src/save-world.js';
import { APARTMENT_DOOR } from '../server/housing.js';
import {createMission,addPlayer,worldSnapshot} from '../server/coop-sim.js';
test('garage bay and automatic shutter use bounded positions',()=>{assert.ok(inGarageBay({...GARAGE,y:0}));assert.equal(inGarageBay({x:GARAGE.x+5,z:GARAGE.z}),false);assert.equal(garageDoorTarget({x:GARAGE.x,z:GARAGE.z+10}),1);assert.equal(garageDoorTarget({x:0,z:0}),0);assert.equal(garageDoorTarget(GARAGE,true),0);});
test('personal vehicle survives serialization and apartment markers refer to the actual shared building',()=>{const car={kind:'sedan',color:0x123456,angle:0,health:190,personal:true,mesh:{position:{x:2,z:3}}};const vehicles=snapshotVehicles([car]);assert.equal(vehicles[0].personal,true);assert.equal(readVehicles(vehicles)[0].personal,true);const m=createMission();m.stage='world';addPlayer(m,'1','Friend');assert.deepEqual(worldSnapshot(m).players[0].home,APARTMENT_DOOR);});

test('apartment arrivals use distinct, reusable slots and start inside the real apartment',()=>{const m=createMission();m.stage='world';for(let i=0;i<4;i++)assert.equal(addPlayer(m,String(i),'Friend'),true);const positions=[...m.players.values()].map(p=>`${p.world.x},${p.world.z}`);assert.equal(new Set(positions).size,4);assert.ok([...m.players.values()].every(p=>p.world.x>1050&&p.world.x<1150));m.players.delete('1');assert.equal(addPlayer(m,'new','New'),true);assert.equal(m.players.get('new').world.x,1099);});
