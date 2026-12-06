import test from 'node:test';
import assert from 'node:assert/strict';
import {RESTOCK_SECONDS,restockTimer,advanceRestock,robberyAlarm,GALLERY_ALARM_SECONDS,PREPARED_ALARM_SECONDS} from '../src/robberies.js';

test('restock counts active eligible play only, clamped at zero',()=>{
  assert.equal(advanceRestock(30,10,false),30);
  assert.equal(advanceRestock(30,-1,true),30);
  assert.equal(advanceRestock(30,NaN,true),30);
  assert.equal(advanceRestock(30,12,true),18);
  assert.equal(advanceRestock(18,40,true),0);
});
test('old saves and invalid depleted timers get a full cooldown, nonempty stock has none',()=>{
  assert.equal(restockTimer(undefined,true),RESTOCK_SECONDS);
  assert.equal(restockTimer(-1,true),RESTOCK_SECONDS);
  assert.equal(restockTimer(1000,true),RESTOCK_SECONDS);
  assert.equal(restockTimer(31,true),31);
  assert.equal(restockTimer(31,false),0);
});
test('gallery preparation delays but never disables the alarm',()=>{
  assert.equal(robberyAlarm(false),GALLERY_ALARM_SECONDS);
  assert.equal(robberyAlarm(true),PREPARED_ALARM_SECONDS);
  assert.ok(robberyAlarm(true)>robberyAlarm(false));
});

test('gallery entrance, panel and all displays remain reachable around partitions',async()=>{
  const {blocked,interiorGrid,VAULT_EXIT,VAULT_LOOT,roomOf}=await import('../src/world.js');
  const {findFootRoute}=await import('../src/police-ai.js');
  const {GALLERY_PANEL}=await import('../src/robberies.js');
  const points=[VAULT_EXIT,GALLERY_PANEL,...VAULT_LOOT,VAULT_EXIT];
  for(let i=0;i<points.length-1;i++){
    const route=findFootRoute(points[i],points[i+1],(x,z)=>roomOf({x,z})!=='vault'||blocked([],x,z,.4),interiorGrid('vault'));
    assert.ok(route.length>0,`route ${i} is reachable`);
    assert.deepEqual(route.at(-1),points[i+1]);
  }
});
