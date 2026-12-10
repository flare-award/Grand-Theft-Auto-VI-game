import test from 'node:test';
import assert from 'node:assert/strict';
import {createMission,addPlayer,startMission,setInput,stepMission,snapshot,clearLine} from '../server/coop-sim.js';

test('room caps at four, cannot join during a mission, inputs are sanitized',()=>{
 const m=createMission();for(let i=0;i<4;i++)assert.equal(addPlayer(m,String(i),`P${i}`),true);assert.equal(addPlayer(m,'5','extra'),false);assert.equal(startMission(m),true);m.players.delete('3');assert.equal(addPlayer(m,'5','late'),false);
 const p=m.players.get('0');setInput(p,{w:true,s:'true',yaw:Infinity,fire:1});assert.equal(p.input.w,true);assert.equal(p.input.s,false);assert.equal(p.input.fire,false);assert.equal(p.yaw,0);
});
test('server advances vault, battle, team extraction and failure',()=>{
 const m=createMission();addPlayer(m,'a','A');addPlayer(m,'b','B');startMission(m);const a=m.players.get('a'),b=m.players.get('b');a.x=0;a.z=-17;b.x=2;b.z=-17;for(const e of m.enemies)e.hp=0;setInput(a,{interact:true,yaw:0});for(let i=0;i<102;i++)stepMission(m,.05);assert.equal(m.stage,'fight');assert.equal(m.enemies.filter(e=>e.hp>0).length,8);for(const e of m.enemies)e.hp=0;stepMission(m,.05);assert.equal(m.stage,'escape');a.x=0;a.z=28;b.x=20;b.z=20;setInput(a,{interact:true,yaw:0});stepMission(m,.05);assert.equal(m.stage,'escape');b.x=2;b.z=28;stepMission(m,.05);assert.equal(m.stage,'extract');b.x=20;stepMission(m,.05);assert.equal(m.stage,'escape');b.x=2;stepMission(m,.05);for(let i=0;i<162;i++)stepMission(m,.05);assert.equal(m.stage,'won');assert.equal(snapshot(m).players.length,2);
 const f=createMission();addPlayer(f,'a','A');startMission(f);f.players.get('a').hp=0;stepMission(f,.05);assert.equal(f.stage,'failed');
});
test('shooting and enemy attacks use server-side line of sight and damage',()=>{
 const m=createMission();addPlayer(m,'a','A');startMission(m);const p=m.players.get('a');p.x=0;p.z=10;p.yaw=0;m.enemies=[{id:1,x:0,z:0,hp:120,fireWait:0,shotSeq:0}];assert.equal(clearLine(p,m.enemies[0]),true);setInput(p,{yaw:0,fire:true});for(let i=0;i<13;i++)stepMission(m,.05);assert.equal(m.enemies[0].hp,0);assert.ok(p.hp<100);assert.equal(p.kills,1);assert.ok(p.shotSeq>=3);
});
