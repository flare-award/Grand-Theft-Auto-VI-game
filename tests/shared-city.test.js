import test from 'node:test';
import assert from 'node:assert/strict';
import {createSharedCity,cityAction,stepSharedCity,CITY_RESTOCK} from '../server/shared-city.js';
test('room loot is atomically shared and rewards are personal',()=>{
 const city=createSharedCity(),a={world:{x:807,y:0,z:10}},b={world:{x:807,y:0,z:10}};
 assert.equal(cityAction(city,a,'gallery-start',0).ok,true);assert.equal(city.alarm,50);
 assert.deepEqual(cityAction(city,a,'gallery-take',0),{ok:true,amount:1200,index:0});
 assert.equal(cityAction(city,b,'gallery-take',0).ok,false);assert.equal(cityAction(city,b,'gallery-take',1).ok,false);
 a.world={x:700,y:0,z:-5};for(let i=0;i<5;i++)assert.equal(cityAction(city,a,'store-take').amount,500);assert.equal(cityAction(city,a,'store-take').ok,false);assert.equal(city.storeRestock,CITY_RESTOCK);
 stepSharedCity(city,30,[a]);assert.equal(city.storeRestock,CITY_RESTOCK);a.world.x=0;stepSharedCity(city,30,[a]);stepSharedCity(city,180,[a]);assert.equal(city.storeLoot,2500);
});
test('gallery panel and guarded inputs',()=>{
 const c=createSharedCity(),p={world:{x:812,y:0,z:35}};assert.equal(cityAction(c,p,'panel').ok,true);
 p.world={x:807,y:0,z:10};assert.equal(cityAction(c,p,'gallery-start',0).ok,true);assert.equal(c.alarm,80);
 p.world.dead=true;assert.equal(cityAction(c,p,'gallery-take',0).ok,false);p.world.dead=false;assert.equal(cityAction(c,p,'gallery-take',-1).ok,false);
});
test('alarm identifies only players who participated, rather than the entire room',()=>{const c=createSharedCity(),a={id:'a',world:{x:807,y:0,z:10}},b={id:'b',world:{x:807,y:0,z:10}};cityAction(c,a,'gallery-start',0);assert.deepEqual(c.alarmSuspects,['a']);cityAction(c,b,'gallery-take',0);assert.deepEqual(c.alarmSuspects,['a','b']);stepSharedCity(c,60,[a,b]);assert.equal(c.alarm,0);a.world={x:700,y:0,z:-5};cityAction(c,a,'store-start');assert.deepEqual(c.alarmSuspects,['a']);});
