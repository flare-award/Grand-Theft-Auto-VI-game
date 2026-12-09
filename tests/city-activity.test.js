import test from 'node:test';
import assert from 'node:assert/strict';
import {createSharedCity} from '../server/shared-city.js';
import {runCityActivity,cancelInvalidCityActivity} from '../server/city-activity.js';
const player=(id,x,z)=>({id,world:{x,y:0,z,vehicle:'foot',hp:100,wanted:0,dead:false}});
test('server requires uninterrupted time before one player gets a gallery item',()=>{
 const city=createSharedCity(),a=player('a',807,10),b=player('b',807,10);
 assert.equal(runCityActivity(city,a,'gallery-take',0,0).ok,false);
 assert.equal(runCityActivity(city,a,'gallery-start',0,0).ok,true);assert.equal(runCityActivity(city,b,'gallery-start',0,20).ok,true);
 assert.deepEqual(runCityActivity(city,a,'gallery-take',0,100),{ok:false,early:true});
 assert.equal(runCityActivity(city,a,'gallery-take',1,5000).ok,false);
 assert.deepEqual(runCityActivity(city,a,'gallery-take',0,5000),{ok:true,amount:1200,index:0});
 assert.equal(runCityActivity(city,b,'gallery-take',0,5100).ok,false);assert.deepEqual(city.alarmSuspects,['a','b']);
});
test('moving away, damage, cancellation, and new actions invalidate progress',()=>{
 const c=createSharedCity(),p=player('a',700,-5);
 assert.equal(runCityActivity(c,p,'store-start',null,0).ok,true);p.world.x=720;cancelInvalidCityActivity(c,p,100);p.world.x=700;assert.equal(runCityActivity(c,p,'store-take',null,4000).ok,false);
 runCityActivity(c,p,'store-start',null,5000);p.world.hp=80;cancelInvalidCityActivity(c,p,100);assert.equal(runCityActivity(c,p,'store-take',null,9000).ok,false);
 runCityActivity(c,p,'store-start',null,10000);assert.equal(runCityActivity(c,p,'store-take',null,13000).amount,500);assert.equal(runCityActivity(c,p,'store-take',null,13001).early,true);assert.equal(runCityActivity(c,p,'store-take',null,16000).amount,500);
 runCityActivity(c,p,'cancel',null,16001);assert.equal(runCityActivity(c,p,'store-take',null,20000).ok,false);
});
test('panel progress is timed, exclusive at completion, and interrupted by an alarm',()=>{
 const c=createSharedCity(),a=player('a',812,35),b=player('b',812,35);assert.equal(runCityActivity(c,a,'panel',null,8000).ok,false);
 assert.equal(runCityActivity(c,a,'panel-start',null,0).ok,true);assert.equal(runCityActivity(c,b,'panel-start',null,0).ok,true);assert.equal(runCityActivity(c,a,'panel',null,100).early,true);
 assert.equal(runCityActivity(c,a,'panel',null,6000).ok,true);assert.equal(runCityActivity(c,b,'panel',null,6000).ok,false);assert.equal(c.galleryPrepared,true);
 const other=createSharedCity(),p=player('p',812,35);runCityActivity(other,p,'panel-start',null,0);other.alarm=10;cancelInvalidCityActivity(other,p,100);other.alarm=0;assert.equal(runCityActivity(other,p,'panel',null,6000).ok,false);
});
