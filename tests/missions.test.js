import test from 'node:test';
import assert from 'node:assert/strict';
import { MissionManager, MISSIONS } from '../src/missions.js';
import { CINEMATIC_DURATION } from '../src/cutscenes.js';
const ctx=(x=0,z=0,extra={})=>({position:{x,z},inside:false,room:'outside',loot:2500,car:false,carKind:'sedan',heli:false,altitude:0,speed:0,...extra});
const begin=(m,loot=2500)=>{assert.equal(m.start(loot),true);assert.equal(m.update(5,true,ctx()),'started');};
const step=(m,c)=>{const result=m.update(.1,false,c);assert.ok(result?.stage,`expected a stage advance at ${m.goal?.text}`);};
const speak=(m,c)=>{const result=m.interact(c);assert.ok(result?.stage,`expected conversation at ${m.goal?.text}`);};

test('exactly four missions, continuous five-second skip and timer starts only afterwards',()=>{
  const m=new MissionManager();assert.equal(MISSIONS.length,4);assert.equal(m.start(2500),true);
  m.update(3,true,ctx());assert.equal(m.skip,3);assert.equal(m.time,MISSIONS[0].limit);m.update(.1,false,ctx());assert.equal(m.skip,0);
  assert.equal(m.update(5,true,ctx()),'started');assert.equal(m.state,'active');assert.equal(m.stage,0);
});
test('first mission requires a car, stopping and a real conversation on foot',()=>{
  const m=new MissionManager();begin(m);assert.equal(m.update(1,false,ctx(0,0,{car:true,carKind:'bus'})),null);
  step(m,ctx(0,0,{car:true}));assert.equal(m.update(1,false,ctx(135,0,{car:true,speed:10})),null);
  step(m,ctx(135,0,{car:true,speed:1}));assert.equal(m.update(1,false,ctx(143,0)),null);
  assert.equal(m.interact(ctx(143,0,{car:true})),null);assert.equal(m.interact(ctx(143,0,{blocked:true})),null);assert.equal(m.interact(ctx(150,0)),null);
  speak(m,ctx(143,0));assert.equal(m.goal.carry,true);step(m,ctx(135,-90,{car:true}));
  const result=m.interact(ctx(143,-90));assert.equal(result.complete,true);assert.equal(result.reward,800);assert.equal(m.index,1);assert.equal(m.state,'idle');
});
test('shop requires two fresh portions, correct room, exit and delivery',()=>{
  const m=new MissionManager();m.index=1;begin(m,1500);assert.equal(m.update(1,false,ctx(900,0,{inside:true,room:'armory'})),null);
  step(m,ctx(700,0,{inside:true,room:'shop',loot:1500}));assert.equal(m.update(1,false,ctx(700,0,{inside:true,room:'shop',loot:1000})),null);
  assert.equal(m.update(1,false,ctx(900,0,{inside:true,room:'armory',loot:500})),null);step(m,ctx(700,0,{inside:true,room:'shop',loot:500}));
  assert.equal(m.update(1,false,ctx(700,0,{inside:true,room:'shop'})),null);step(m,ctx(22,9));assert.equal(m.interact(ctx(-37,-45)).complete,true);
});
test('all four longer missions complete once in order, then free play remains',()=>{
  const m=new MissionManager();let result;
  begin(m);step(m,ctx(0,0,{car:true}));step(m,ctx(135,0,{car:true}));speak(m,ctx(143,0));step(m,ctx(135,-90,{car:true}));result=m.interact(ctx(143,-90));assert.equal(result.reward,800);
  begin(m);step(m,ctx(700,0,{inside:true,room:'shop'}));step(m,ctx(700,0,{inside:true,room:'shop',loot:1500}));step(m,ctx(22,9));result=m.interact(ctx(-37,-45));assert.equal(result.reward,1200);
  begin(m);speak(m,ctx(-82,0));step(m,ctx(-90,0,{car:true}));step(m,ctx(320,0,{car:true}));step(m,ctx(450,90,{car:true}));speak(m,ctx(458,90));step(m,ctx(0,45,{car:true}));result=m.interact(ctx(8,45));assert.equal(result.reward,1500);
  begin(m);step(m,ctx(-135,-135,{heli:true,altitude:12}));step(m,ctx(0,-135,{heli:true,altitude:12}));step(m,ctx(90,90,{heli:true,altitude:12}));assert.equal(m.update(.1,false,ctx(-135,-135,{heli:true,altitude:0,speed:5})),null);step(m,ctx(-135,-135,{heli:true,altitude:0}));result=m.interact(ctx(-127,-135));
  assert.equal(result.complete,true);assert.equal(result.reward,2500);assert.equal(result.finished,true);assert.ok(result.endLine.includes('журналистам'));assert.equal(m.index,4);assert.equal(m.mission,null);assert.equal(m.start(2500),false);assert.equal(m.update(1,false,ctx()),null);
});
test('timeout and cancellation preserve mission and retry clears transient state',()=>{
  const m=new MissionManager();m.index=1;begin(m,1500);step(m,ctx(700,0,{inside:true,room:'shop'}));assert.equal(m.update(400,false,ctx()),'failed');assert.equal(m.index,1);assert.equal(m.state,'idle');
  begin(m,1000);assert.equal(m.initialLoot,1000);assert.equal(m.stage,0);assert.equal(m.cancel(),true);assert.equal(m.index,1);assert.equal(m.cancel(),false);
});
test('cutscene also finishes naturally without skipping',()=>{const m=new MissionManager();m.start(2500);assert.equal(m.update(CINEMATIC_DURATION,false,ctx()),'started');});
test('meeting places and the shop are reachable with actual world obstacles',async()=>{
  const THREE=await import('three');const {createWorld,blocked,lineBlocked,isWater,interiorGrid,roomOf,JEWELS}=await import('../src/world.js');
  const {findFootRoute}=await import('../src/police-ai.js');
  const gradient={addColorStop(){}};const context={createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,fillRect(){},fillText(){}};
  const original=globalThis.document;let obstacles;
  try{globalThis.document={createElement:()=>({getContext:()=>context})};obstacles=createWorld(new THREE.Scene()).obstacles;}finally{if(original===undefined)delete globalThis.document;else globalThis.document=original;}
  assert.ok(obstacles.length>0);
  for(const mission of MISSIONS)for(const stage of mission.stages){
    if(stage.kind!=='action')continue;
    assert.equal(blocked(obstacles,stage.point.x,stage.point.z,.45),false,`${mission.title}: ${stage.text}`);
    const start=stage.point.x>=400?{x:405,z:0}:{x:0,z:0};
    const route=findFootRoute(start,stage.point,(x,z)=>blocked(obstacles,x,z,.45)||isWater({x,z}));
    assert.ok(route.length>1,`${mission.title}: no path to ${stage.text}`);
    assert.equal(lineBlocked(obstacles,route.at(-2),route.at(-1)),false,`${mission.title}: destination approach blocked`);
  }
  const route=findFootRoute({x:700,z:10},{x:700,z:-2.5},(x,z)=>roomOf({x,z})!=='shop'||blocked(obstacles,x,z,.4),interiorGrid('shop'));
  assert.ok(route.length>0);assert.ok(Math.hypot(route.at(-1).x-JEWELS.x,route.at(-1).z-JEWELS.z)<5);
});
