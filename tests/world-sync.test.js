import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import {sanitizeScene,normalizeGang,canHit} from '../server/world-sync.js';
import {createCoopServer} from '../server/coop-server.js';
const wait=(ws,predicate,ms=3000)=>new Promise((resolve,reject)=>{const t=setTimeout(()=>{ws.off('message',handler);reject(Error('message timeout'));},ms);function handler(raw){const m=JSON.parse(raw);if(predicate(m)){clearTimeout(t);ws.off('message',handler);resolve(m);}}ws.on('message',handler);});
const send=(ws,m)=>ws.send(JSON.stringify(m));
test('scene input is bounded and gang friendly fire requires matching non-empty code',()=>{
 const a={gang:'',world:{x:0,y:0,z:0}},b={gang:'',world:{x:2,y:0,z:0}};
 assert.equal(canHit(a,b,28),true);a.gang=b.gang='TEAM';assert.equal(canHit(a,b,28),false);b.gang='';assert.equal(canHit(a,b,101),false);b.world.dead=true;assert.equal(canHit(a,b,28),false);
 assert.equal(normalizeGang(' ab3 '),'AB3');assert.equal(normalizeGang('bad!'),null);assert.equal(normalizeGang(''),'');
 const good={id:1,kind:'person',x:0,y:0,z:0,rotation:0};assert.equal(sanitizeScene([good]).length,1);assert.equal(sanitizeScene([{...good,x:Infinity}]),null);assert.equal(sanitizeScene(Array(201).fill(good)),null);
});
test('two LAN clients receive host scene and combat with gang protection',async()=>{
 const {server,shutdown}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`ws://127.0.0.1:${server.address().port}/coop-ws`,clients=[];
 async function connect(code=''){const ws=new WebSocket(url);clients.push(ws);await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined');send(ws,{type:'join',name:'Player',code});return {ws,info:await joined};}
 try{const host=await connect(),guest=await connect(host.info.code);for(const [i,c] of [host,guest].entries())send(c.ws,{type:'world-position',x:i*2,y:0,z:0,yaw:0,vehicle:'foot',wanted:3,money:1200,hp:80,skin:'754838',top:'303c4d',ping:25});
 const state=await wait(guest.ws,m=>m.type==='state'&&m.players.some(p=>p.id===host.info.id&&p.wanted===3));assert.equal(state.players.find(p=>p.id===host.info.id).money,1200);
 let scene=wait(guest.ws,m=>m.type==='world-scene');send(host.ws,{type:'world-scene',entities:[{id:5,kind:'car',x:10,y:0,z:0,rotation:0,color:42}]});assert.equal((await scene).entities[0].id,5);
 let sceneHit=wait(host.ws,m=>m.type==='scene-hit');send(guest.ws,{type:'scene-hit',target:5,damage:20});assert.equal((await sceneHit).target,5);
 let hit=wait(guest.ws,m=>m.type==='player-hit');send(host.ws,{type:'player-hit',target:guest.info.id,damage:28});assert.equal((await hit).damage,28);
 for(const c of [host,guest]){let response=wait(c.ws,m=>m.type==='gang');send(c.ws,{type:'gang',code:'crew1'});assert.equal((await response).code,'CREW1');}
 let received=false;const listener=raw=>{if(JSON.parse(raw).type==='player-hit')received=true;};guest.ws.on('message',listener);send(host.ws,{type:'player-hit',target:guest.info.id,damage:28});await new Promise(r=>setTimeout(r,160));guest.ws.off('message',listener);assert.equal(received,false);
 let left=wait(guest.ws,m=>m.type==='gang');send(guest.ws,{type:'gang',code:''});await left;hit=wait(guest.ws,m=>m.type==='player-hit');send(host.ws,{type:'player-hit',target:guest.info.id,damage:28});await hit;
 }finally{clients.forEach(ws=>ws.terminate());await shutdown();}
});
