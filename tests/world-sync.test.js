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
 const bus=sanitizeScene([{id:2,kind:'bus',x:0,y:0,z:0,rotation:0,doorProgress:.7}]);assert.equal(bus[0].doorProgress,.7);assert.equal(sanitizeScene([{id:2,kind:'bus',x:0,y:0,z:0,rotation:0,doorProgress:Infinity}])[0].doorProgress,0);
 const good={id:1,kind:'person',x:0,y:0,z:0,rotation:0};assert.equal(sanitizeScene([good]).length,1);assert.equal(sanitizeScene([{...good,x:Infinity}]),null);assert.equal(sanitizeScene(Array(201).fill(good)),null);
});
test('two LAN clients receive host scene and combat with gang protection',async()=>{
 const {server,shutdown}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`ws://127.0.0.1:${server.address().port}/coop-ws`,clients=[];
 async function connect(code=''){const ws=new WebSocket(url);clients.push(ws);await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined');send(ws,{type:'join',name:'Player',code});return {ws,info:await joined};}
 try{const host=await connect(),guest=await connect(host.info.code);for(const [i,c] of [host,guest].entries())send(c.ws,{type:'world-position',x:i*2,y:0,z:0,yaw:0,vehicle:'foot',wanted:3,money:1200,hp:80,skin:'754838',top:'303c4d',ping:25});
 const state=await wait(guest.ws,m=>m.type==='state'&&m.players.some(p=>p.id===host.info.id&&p.wanted===3));assert.equal(state.players.find(p=>p.id===host.info.id).money,1200);send(guest.ws,{type:'world-position',x:2,y:0,z:0,yaw:0,trafficTime:999});send(host.ws,{type:'world-position',x:0,y:0,z:0,yaw:0,trafficTime:42});assert.equal((await wait(guest.ws,m=>m.type==='state'&&m.trafficTime===42)).trafficTime,42);
 let scene=wait(guest.ws,m=>m.type==='world-scene');send(host.ws,{type:'world-scene',entities:[{id:5,kind:'car',x:10,y:0,z:0,rotation:0,color:42}]});assert.equal((await scene).entities[0].id,5);
 let sceneHit=wait(host.ws,m=>m.type==='scene-hit');send(guest.ws,{type:'scene-hit',target:5,damage:20});assert.equal((await sceneHit).target,5);
 let hit=wait(guest.ws,m=>m.type==='player-hit');send(host.ws,{type:'player-hit',target:guest.info.id,damage:28});assert.equal((await hit).damage,28);
 for(const c of [host,guest]){let response=wait(c.ws,m=>m.type==='gang');send(c.ws,{type:'gang',code:'crew1'});assert.equal((await response).code,'CREW1');}
 let received=false;const listener=raw=>{if(JSON.parse(raw).type==='player-hit')received=true;};guest.ws.on('message',listener);send(host.ws,{type:'player-hit',target:guest.info.id,damage:28});await new Promise(r=>setTimeout(r,160));guest.ws.off('message',listener);assert.equal(received,false);
 let left=wait(guest.ws,m=>m.type==='gang');send(guest.ws,{type:'gang',code:''});await left;hit=wait(guest.ws,m=>m.type==='player-hit');send(host.ws,{type:'player-hit',target:guest.info.id,damage:28});await hit;
 }finally{clients.forEach(ws=>ws.terminate());await shutdown();}
});
test('vehicle ownership is exclusive, movement reaches host and release permits another driver',async()=>{
 const {server,shutdown}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`ws://127.0.0.1:${server.address().port}/coop-ws`,all=[];
 async function connect(code=''){const ws=new WebSocket(url);all.push(ws);await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined');send(ws,{type:'join',name:'Driver',code});return {ws,info:await joined};}
 try{const host=await connect(),guest=await connect(host.info.code);send(host.ws,{type:'world-position',x:2,y:0,z:0,yaw:0});send(guest.ws,{type:'world-position',x:1,y:0,z:0,yaw:0});
 let scene=wait(guest.ws,m=>m.type==='world-scene');send(host.ws,{type:'world-scene',entities:[{id:7,kind:'car',x:0,y:0,z:0,rotation:0}]});await scene;
 let claim=wait(guest.ws,m=>m.type==='vehicle-claim');send(guest.ws,{type:'vehicle-claim',target:7});assert.equal((await claim).ok,true);
 claim=wait(host.ws,m=>m.type==='vehicle-claim');send(host.ws,{type:'vehicle-claim',target:7});assert.equal((await claim).ok,false);
 const movement=wait(host.ws,m=>m.type==='vehicle-move');send(guest.ws,{type:'world-position',x:3,y:0,z:1,yaw:1,vehicle:'car',vehicleId:7});assert.equal((await movement).target,7);
 const freed=wait(host.ws,m=>m.type==='vehicle-owner'&&m.owner===null);send(guest.ws,{type:'world-position',x:1,y:0,z:0,yaw:0,vehicle:'foot'});send(guest.ws,{type:'vehicle-release',target:7});await freed;
 claim=wait(host.ws,m=>m.type==='vehicle-claim');send(host.ws,{type:'vehicle-claim',target:7});assert.equal((await claim).ok,true);
 }finally{all.forEach(ws=>ws.terminate());await shutdown();}
});
test('garage registration requires the driver and remains visible to late joiners',async()=>{
 const {server,shutdown}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`ws://127.0.0.1:${server.address().port}/coop-ws`,all=[];
 async function connect(code=''){const ws=new WebSocket(url);all.push(ws);await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined');send(ws,{type:'join',name:'Driver',code});return {ws,info:await joined};}
 try{const host=await connect(),guest=await connect(host.info.code);for(const c of [host,guest])send(c.ws,{type:'world-position',x:67.5,y:0,z:-22.5,yaw:0});const scene=wait(guest.ws,m=>m.type==='world-scene');send(host.ws,{type:'world-scene',entities:[{id:7,kind:'car',x:67.5,y:0,z:-22.5,rotation:0}]});await scene;
 let result=wait(guest.ws,m=>m.type==='vehicle-registered');send(guest.ws,{type:'vehicle-register',target:7});assert.equal((await result).ok,false);
 let claim=wait(guest.ws,m=>m.type==='vehicle-claim');send(guest.ws,{type:'vehicle-claim',target:7});assert.equal((await claim).ok,true);
 send(guest.ws,{type:'world-position',x:67.5,y:0,z:-22.5,yaw:0,vehicle:'car',vehicleId:7});const property=wait(host.ws,m=>m.type==='vehicle-property'&&m.target===7);result=wait(guest.ws,m=>m.type==='vehicle-registered');send(guest.ws,{type:'vehicle-register',target:7});assert.equal((await result).ok,true);assert.equal((await property).owner,guest.info.id);
 const third=await connect(host.info.code);const state=await wait(third.ws,m=>m.type==='state'&&m.players.length===3);assert.deepEqual(state.players[0].home,{x:-22.5,z:-9.5});
 }finally{all.forEach(ws=>ws.terminate());await shutdown();}
});
test('one passenger can join a driven vehicle and is released with its driver',async()=>{
 const {server,shutdown}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`ws://127.0.0.1:${server.address().port}/coop-ws`,all=[];
 async function connect(code=''){const ws=new WebSocket(url);all.push(ws);await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined');send(ws,{type:'join',name:'Passenger',code});return {ws,info:await joined};}
 try{const a=await connect(),b=await connect(a.info.code),c=await connect(a.info.code);for(const client of [a,b,c])send(client.ws,{type:'world-position',x:1,y:0,z:0,yaw:0});const scene=wait(b.ws,m=>m.type==='world-scene');send(a.ws,{type:'world-scene',entities:[{id:7,kind:'car',x:0,y:0,z:0,rotation:0}]});await scene;
 let reply=wait(a.ws,m=>m.type==='passenger-joined');send(a.ws,{type:'passenger-join',target:7});assert.equal((await reply).ok,false);
 reply=wait(a.ws,m=>m.type==='vehicle-claim');send(a.ws,{type:'vehicle-claim',target:7});assert.equal((await reply).ok,true);
 const seat=wait(a.ws,m=>m.type==='vehicle-passenger');reply=wait(b.ws,m=>m.type==='passenger-joined');send(b.ws,{type:'passenger-join',target:7});assert.equal((await reply).ok,true);assert.equal((await seat).passenger,b.info.id);
 reply=wait(c.ws,m=>m.type==='passenger-joined');send(c.ws,{type:'passenger-join',target:7});assert.equal((await reply).ok,false);
 const eject=wait(b.ws,m=>m.type==='vehicle-passenger'&&m.passenger===null);send(a.ws,{type:'vehicle-release',target:7});await eject;
 }finally{all.forEach(ws=>ws.terminate());await shutdown();}
});

test('host personal car from a saved game is recovered on first world snapshot',async()=>{
 const {server,shutdown}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const ws=new WebSocket(`ws://127.0.0.1:${server.address().port}/coop-ws`);
 try{await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined');send(ws,{type:'join',name:'Host'});const host=await joined;const restored=wait(ws,m=>m.type==='vehicle-property');send(ws,{type:'world-scene',entities:[{id:12,kind:'car',x:67.5,y:0,z:-22.5,rotation:0,personal:true}]});assert.deepEqual(await restored,{type:'vehicle-property',target:12,owner:host.id});}
 finally{ws.terminate();await shutdown();}
});

test('guest personal vehicle is restored only by host and survives competing host snapshots',async()=>{
 const {server,shutdown}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`ws://127.0.0.1:${server.address().port}/coop-ws`,all=[];
 async function connect(code=''){const ws=new WebSocket(url);all.push(ws);await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined');send(ws,{type:'join',name:'Friend',code});return {ws,info:await joined};}
 try{const host=await connect(),guest=await connect(host.info.code);const v={x:67,z:-23,kind:'sedan',angle:0,color:0x123456,health:190,punctures:['front-left']};
  const request=wait(host.ws,m=>m.type==='personal-restore');send(guest.ws,{type:'personal-restore',vehicle:v});assert.equal((await request).owner,guest.info.id);
  const scene=wait(guest.ws,m=>m.type==='world-scene');send(host.ws,{type:'world-scene',entities:[{id:99,kind:'car',x:67,z:-23,y:0,rotation:0}]});await scene;
  const property=wait(guest.ws,m=>m.type==='vehicle-property'&&m.target===99);send(host.ws,{type:'personal-created',owner:guest.info.id,target:99});assert.equal((await property).owner,guest.info.id);
  send(guest.ws,{type:'world-position',x:67,y:0,z:-23,yaw:0,vehicle:'foot'});const claim=wait(guest.ws,m=>m.type==='vehicle-claim');send(guest.ws,{type:'vehicle-claim',target:99});assert.equal((await claim).ok,true);
  send(guest.ws,{type:'world-position',x:75,y:0,z:-23,yaw:1,vehicle:'car',vehicleId:99});await wait(host.ws,m=>m.type==='vehicle-move'&&m.x===75);
  const relayed=wait(guest.ws,m=>m.type==='world-scene'&&m.entities.some(e=>e.id===99&&e.x===75));send(host.ws,{type:'world-scene',entities:[{id:99,kind:'car',x:67,z:-23,y:0,rotation:0}]});assert.equal((await relayed).entities[0].x,75);
 }finally{all.forEach(ws=>ws.terminate());await shutdown();}
});

test('helicopter is exclusively claimed, moved by pilot and released',async()=>{
 const {server,shutdown}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`ws://127.0.0.1:${server.address().port}/coop-ws`,all=[];
 async function connect(code=''){const ws=new WebSocket(url);all.push(ws);await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined');send(ws,{type:'join',name:'Pilot',code});return {ws,info:await joined};}
 try{const host=await connect(),guest=await connect(host.info.code);const scene=wait(guest.ws,m=>m.type==='world-scene');send(host.ws,{type:'world-scene',entities:[{id:55,kind:'helicopter',x:20,y:0,z:20,rotation:0}]});await scene;
 for(const c of [host,guest])send(c.ws,{type:'world-position',x:20,y:0,z:21,yaw:0});let reply=wait(guest.ws,m=>m.type==='vehicle-claim');send(guest.ws,{type:'vehicle-claim',target:55});assert.equal((await reply).ok,true);
 reply=wait(host.ws,m=>m.type==='vehicle-claim');send(host.ws,{type:'vehicle-claim',target:55});assert.equal((await reply).ok,false);
 const movement=wait(host.ws,m=>m.type==='vehicle-move');send(guest.ws,{type:'world-position',x:22,y:15,z:19,yaw:1,vehicle:'helicopter',vehicleId:55});assert.equal((await movement).y,15);
 const broadcast=wait(guest.ws,m=>m.type==='world-scene'&&m.entities[0].y===15);send(host.ws,{type:'world-scene',entities:[{id:55,kind:'helicopter',x:20,y:0,z:20,rotation:0}]});await broadcast;
 const freed=wait(host.ws,m=>m.type==='vehicle-owner'&&m.target===55&&!m.owner);send(guest.ws,{type:'vehicle-release',target:55});await freed;
 }finally{all.forEach(ws=>ws.terminate());await shutdown();}
});

test('only host can relay police shots at a nearby wanted player and police crime belongs to attacker',async()=>{
 const {server,shutdown}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`ws://127.0.0.1:${server.address().port}/coop-ws`,all=[];
 async function connect(code=''){const ws=new WebSocket(url);all.push(ws);await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined');send(ws,{type:'join',name:'Player',code});return {ws,info:await joined};}
 try{const host=await connect(),guest=await connect(host.info.code);send(guest.ws,{type:'world-position',x:8,y:0,z:0,yaw:0,wanted:3});const scene=wait(guest.ws,m=>m.type==='world-scene');send(host.ws,{type:'world-scene',entities:[{id:10,kind:'police',x:0,y:0,z:0,rotation:0}]});await scene;
 const hit=wait(guest.ws,m=>m.type==='police-hit');send(host.ws,{type:'police-hit',target:guest.info.id,officer:10});assert.equal((await hit).damage,6);
 const crime=wait(guest.ws,m=>m.type==='police-crime');const forwarded=wait(host.ws,m=>m.type==='scene-hit');send(guest.ws,{type:'scene-hit',target:10,damage:20});assert.equal((await crime).level,2);assert.equal((await forwarded).sourceId,guest.info.id);
 let bad=false;guest.ws.on('message',raw=>{if(JSON.parse(raw).type==='police-hit')bad=true;});send(guest.ws,{type:'police-hit',target:guest.info.id,officer:10});send(host.ws,{type:'police-hit',target:guest.info.id,officer:10});await new Promise(r=>setTimeout(r,150));assert.equal(bad,false,'guest and rapid duplicate cannot apply police damage');
 }finally{all.forEach(ws=>ws.terminate());await shutdown();}
});

test('bus riders board only at an open stop, follow the bus, and disembark only at a stop',async()=>{
 const {server,shutdown}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`ws://127.0.0.1:${server.address().port}/coop-ws`,all=[];
 async function connect(code=''){const ws=new WebSocket(url);all.push(ws);await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined');send(ws,{type:'join',name:'Rider',code});return {ws,info:await joined};}
 try{const host=await connect(),guest=await connect(host.info.code);send(guest.ws,{type:'world-position',x:3,y:0,z:0,yaw:0});let scene=wait(guest.ws,m=>m.type==='world-scene');send(host.ws,{type:'world-scene',entities:[{id:12,kind:'bus',x:0,y:0,z:0,rotation:0,doorProgress:1}]});await scene;
 let joined=wait(guest.ws,m=>m.type==='bus-joined');send(guest.ws,{type:'bus-join',target:12});assert.equal((await joined).ok,true);
 let state=wait(host.ws,m=>m.type==='state'&&m.players.find(p=>p.id===guest.info.id)?.vehicle==='bus');assert.equal((await state).players.find(p=>p.id===guest.info.id).vehicleId,12);
 scene=wait(guest.ws,m=>m.type==='world-scene'&&m.entities[0].x===10);send(host.ws,{type:'world-scene',entities:[{id:12,kind:'bus',x:10,y:0,z:0,rotation:0,doorProgress:0}]});await scene;
 let left=wait(guest.ws,m=>m.type==='bus-left');send(guest.ws,{type:'bus-leave'});assert.equal((await left).ok,false);
 state=wait(host.ws,m=>m.type==='state'&&m.players.find(p=>p.id===guest.info.id)?.x===10);await state;
 scene=wait(guest.ws,m=>m.type==='world-scene'&&m.entities[0].doorProgress===1);send(host.ws,{type:'world-scene',entities:[{id:12,kind:'bus',x:10,y:0,z:0,rotation:0,doorProgress:1}]});await scene;left=wait(guest.ws,m=>m.type==='bus-left');send(guest.ws,{type:'bus-leave'});assert.equal((await left).ok,true);
 }finally{all.forEach(ws=>ws.terminate());await shutdown();}
});

test('explosion is relayed once to nearby guests and not distant players',async()=>{
 const {server,shutdown}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`ws://127.0.0.1:${server.address().port}/coop-ws`,all=[];
 async function connect(code=''){const ws=new WebSocket(url);all.push(ws);await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined');send(ws,{type:'join',name:'Player',code});return {ws,info:await joined};}
 try{const host=await connect(),near=await connect(host.info.code),far=await connect(host.info.code);send(near.ws,{type:'world-position',x:4,y:0,z:0,yaw:0});send(far.ws,{type:'world-position',x:100,y:0,z:0,yaw:0});const scene=wait(near.ws,m=>m.type==='world-scene');send(host.ws,{type:'world-scene',entities:[{id:20,kind:'car',x:0,y:0,z:0,rotation:0,health:0,burning:true,destroyed:true}]});await scene;
 const hit=wait(near.ws,m=>m.type==='world-blast');let extras=0;far.ws.on('message',raw=>{if(JSON.parse(raw).type==='world-blast')extras++;});send(host.ws,{type:'world-blast',target:20,targets:[near.info.id,far.info.id]});assert.equal((await hit).damage,35);near.ws.on('message',raw=>{if(JSON.parse(raw).type==='world-blast')extras++;});send(host.ws,{type:'world-blast',target:20,targets:[near.info.id,far.info.id]});await new Promise(r=>setTimeout(r,150));assert.equal(extras,0);
 }finally{all.forEach(ws=>ws.terminate());await shutdown();}
});

test('guest emergency call reaches host and only a nearby host medic can heal',async()=>{
 const {server,shutdown}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`ws://127.0.0.1:${server.address().port}/coop-ws`,all=[];
 async function connect(code=''){const ws=new WebSocket(url);all.push(ws);await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined');send(ws,{type:'join',name:'Player',code});return {ws,info:await joined};}
 try{const host=await connect(),guest=await connect(host.info.code);send(guest.ws,{type:'world-position',x:8,y:0,z:0,yaw:0,vehicle:'foot',hp:50});const call=wait(host.ws,m=>m.type==='service-call');send(guest.ws,{type:'service-call',service:'medical'});assert.equal((await call).position.x,8);
 const scene=wait(guest.ws,m=>m.type==='world-scene');send(host.ws,{type:'world-scene',entities:[{id:88,kind:'medic',x:9,y:0,z:0,rotation:0}]});await scene;const healed=wait(guest.ws,m=>m.type==='service-heal');send(host.ws,{type:'service-heal',target:guest.info.id,medic:88});assert.equal((await healed).amount,50);
 let denied=false;guest.ws.on('message',raw=>{if(JSON.parse(raw).type==='service-heal')denied=true;});send(guest.ws,{type:'service-heal',target:guest.info.id,medic:88});send(host.ws,{type:'service-heal',target:guest.info.id,medic:999});await new Promise(r=>setTimeout(r,150));assert.equal(denied,false);
 }finally{all.forEach(ws=>ws.terminate());await shutdown();}
});


test('a dead bus rider is removed even with closed doors',async()=>{
 const {server,shutdown}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const all=[],url=`ws://127.0.0.1:${server.address().port}/coop-ws`;
 async function connect(code=''){const ws=new WebSocket(url);all.push(ws);await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined');send(ws,{type:'join',name:'Rider',code});return {ws,info:await joined};}
 try{const host=await connect(),guest=await connect(host.info.code);send(guest.ws,{type:'world-position',x:1,y:0,z:0,yaw:0});let scene=wait(guest.ws,m=>m.type==='world-scene');send(host.ws,{type:'world-scene',entities:[{id:12,kind:'bus',x:0,y:0,z:0,rotation:0,doorProgress:1}]});await scene;let joined=wait(guest.ws,m=>m.type==='bus-joined');send(guest.ws,{type:'bus-join',target:12});assert.equal((await joined).ok,true);scene=wait(guest.ws,m=>m.type==='world-scene'&&m.entities[0].doorProgress===0);send(host.ws,{type:'world-scene',entities:[{id:12,kind:'bus',x:0,y:0,z:0,rotation:0,doorProgress:0}]});await scene;const removed=wait(host.ws,m=>m.type==='bus-riders'&&m.riders.length===0);send(guest.ws,{type:'world-position',x:0,y:0,z:0,yaw:0,vehicle:'bus',vehicleId:12,dead:true,hp:0});await removed;const state=wait(host.ws,m=>m.type==='state'&&m.players.find(p=>p.id===guest.info.id)?.dead);assert.equal((await state).players.find(p=>p.id===guest.info.id).dead,true);
 }finally{all.forEach(ws=>ws.terminate());await shutdown();}
});

test('rejoining restores world state, gang and personal vehicle without reserving a driver seat',async()=>{
 const {server,shutdown}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`ws://127.0.0.1:${server.address().port}/coop-ws`,all=[];
 async function connect(code='',resume=''){const ws=new WebSocket(url);all.push(ws);await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined');send(ws,{type:'join',name:'Rider',code,resume});return {ws,info:await joined};}
 try{const host=await connect(),guest=await connect(host.info.code);send(guest.ws,{type:'world-position',x:67,y:0,z:-23,yaw:1,money:3456,hp:73,wanted:2});const gang=wait(guest.ws,m=>m.type==='gang');send(guest.ws,{type:'gang',code:'TEAM'});await gang;
 const v={x:67,z:-23,kind:'sedan',angle:0,color:0x123456,health:190,punctures:[]};const request=wait(host.ws,m=>m.type==='personal-restore');send(guest.ws,{type:'personal-restore',vehicle:v});await request;const scene=wait(guest.ws,m=>m.type==='world-scene');send(host.ws,{type:'world-scene',entities:[{id:99,kind:'car',x:67,z:-23,y:0,rotation:0}]});await scene;const property=wait(guest.ws,m=>m.type==='vehicle-property'&&m.target===99);send(host.ws,{type:'personal-created',owner:guest.info.id,target:99});await property;
 const freed=wait(host.ws,m=>m.type==='vehicle-property'&&m.target===99&&m.owner===null);guest.ws.close();await freed;const restoredProperty=wait(host.ws,m=>m.type==='vehicle-property'&&m.target===99&&m.owner);const again=await connect(host.info.code,guest.info.resume);assert.equal(again.info.resumed,true);assert.equal(again.info.spawn.money,3456);assert.equal(again.info.spawn.hp,73);assert.equal(again.info.spawn.wanted,2);assert.equal(again.info.gang,'TEAM');assert.equal((await restoredProperty).owner,again.info.id);assert.notEqual(again.info.resume,guest.info.resume);const bad=await connect(host.info.code,guest.info.resume);assert.equal(bad.info.resumed,false);
 }finally{all.forEach(ws=>ws.terminate());await shutdown();}
});

test('different apartment instances have distinct addresses and cannot damage one another',async()=>{
 const {server,shutdown}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`ws://127.0.0.1:${server.address().port}/coop-ws`,all=[];
 async function connect(code=''){const ws=new WebSocket(url);all.push(ws);await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined');send(ws,{type:'join',name:'Neighbour',code});return {ws,info:await joined};}
 try{const a=await connect(),b=await connect(a.info.code);assert.notEqual(a.info.homeSlot,b.info.homeSlot);send(a.ws,{type:'world-position',x:1100,y:0,z:4,yaw:0,apartment:a.info.homeSlot});send(b.ws,{type:'world-position',x:1101,y:0,z:4,yaw:0,apartment:b.info.homeSlot});const snapshot=await wait(a.ws,m=>m.type==='state'&&m.players.length===2);assert.notDeepEqual(snapshot.players[0].home,snapshot.players[1].home);let hits=0;b.ws.on('message',raw=>{if(JSON.parse(raw).type==='player-hit')hits++;});send(a.ws,{type:'player-hit',target:b.info.id,damage:20});await new Promise(r=>setTimeout(r,150));assert.equal(hits,0);send(b.ws,{type:'world-position',x:1101,y:0,z:4,yaw:0,apartment:a.info.homeSlot});const same=wait(b.ws,m=>m.type==='player-hit');send(a.ws,{type:'player-hit',target:b.info.id,damage:20});assert.equal((await same).damage,20);
 }finally{all.forEach(ws=>ws.terminate());await shutdown();}
});

test('shared bus seats are exclusive and released when a rider disconnects',async()=>{
 const {server,shutdown}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`ws://127.0.0.1:${server.address().port}/coop-ws`,all=[];
 async function connect(code=''){const ws=new WebSocket(url);all.push(ws);await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined');send(ws,{type:'join',name:'Rider',code});return {ws,info:await joined};}
 try{const host=await connect(),a=await connect(host.info.code),b=await connect(host.info.code);for(const p of [a,b])send(p.ws,{type:'world-position',x:1,y:0,z:0,yaw:0});const scene=wait(a.ws,m=>m.type==='world-scene');send(host.ws,{type:'world-scene',entities:[{id:12,kind:'bus',x:0,y:0,z:0,rotation:0,doorProgress:1}]});await scene;for(const p of [a,b]){const joined=wait(p.ws,m=>m.type==='bus-joined');send(p.ws,{type:'bus-join',target:12});assert.equal((await joined).ok,true);send(p.ws,{type:'world-position',x:0,y:0,z:0,yaw:0,vehicle:'bus',vehicleId:12,busX:1197,busZ:-5});}let result=wait(a.ws,m=>m.type==='bus-seat-result');send(a.ws,{type:'bus-seat',seat:0});assert.equal((await result).ok,true);result=wait(b.ws,m=>m.type==='bus-seat-result');send(b.ws,{type:'bus-seat',seat:0});assert.equal((await result).ok,false);const cleared=wait(b.ws,m=>m.type==='bus-seats'&&!m.seats.length);a.ws.close();await cleared;result=wait(b.ws,m=>m.type==='bus-seat-result');send(b.ws,{type:'bus-seat',seat:0});assert.equal((await result).ok,true);
 }finally{all.forEach(ws=>ws.terminate());await shutdown();}
});

test('a bus rider at the wheel can hijack exclusively while passengers remain aboard',async()=>{
 const {server,shutdown}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`ws://127.0.0.1:${server.address().port}/coop-ws`,all=[];
 async function connect(code=''){const ws=new WebSocket(url);all.push(ws);await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined');send(ws,{type:'join',name:'Rider',code});return {ws,info:await joined};}
 try{const host=await connect(),a=await connect(host.info.code),b=await connect(host.info.code);for(const p of [a,b])send(p.ws,{type:'world-position',x:1,y:0,z:0,yaw:0});const scene=wait(a.ws,m=>m.type==='world-scene');send(host.ws,{type:'world-scene',entities:[{id:12,kind:'bus',x:0,y:0,z:0,rotation:0,doorProgress:1}]});await scene;for(const p of [a,b]){const joined=wait(p.ws,m=>m.type==='bus-joined');send(p.ws,{type:'bus-join',target:12});assert.equal((await joined).ok,true);send(p.ws,{type:'world-position',x:0,y:0,z:0,yaw:0,vehicle:'bus',vehicleId:12,busX:1200,busZ:-9});}const claimed=wait(a.ws,m=>m.type==='vehicle-claim');const riders=wait(host.ws,m=>m.type==='bus-riders'&&m.riders.length===1);send(a.ws,{type:'bus-hijack'});assert.equal((await claimed).ok,true);assert.equal((await riders).riders[0][0],b.info.id);
 const denied=wait(b.ws,m=>m.type==='bus-hijack-denied');send(b.ws,{type:'bus-hijack'});await denied;const move=wait(host.ws,m=>m.type==='vehicle-move');send(a.ws,{type:'world-position',x:20,y:0,z:10,yaw:1,vehicle:'car',vehicleId:12,speed:9});assert.equal((await move).speed,9);const synced=wait(b.ws,m=>m.type==='world-scene'&&m.entities[0].x===20);send(host.ws,{type:'world-scene',entities:[{id:12,kind:'bus',x:0,y:0,z:0,rotation:0,doorProgress:1}]});const item=(await synced).entities[0];assert.equal(item.hijacked,true);assert.equal(item.doorProgress,0);const freed=wait(b.ws,m=>m.type==='vehicle-owner'&&!m.owner);send(a.ws,{type:'vehicle-release',target:12});await freed;
 }finally{all.forEach(ws=>ws.terminate());await shutdown();}
});

test('only the host can relay an existing witness report to its suspect, with a cooldown',async()=>{
 const {server,shutdown}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`ws://127.0.0.1:${server.address().port}/coop-ws`,all=[];
 async function connect(code=''){const ws=new WebSocket(url);all.push(ws);await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined');send(ws,{type:'join',name:'Player',code});return {ws,info:await joined};}
 try{const host=await connect(),suspect=await connect(host.info.code),other=await connect(host.info.code);send(suspect.ws,{type:'world-position',x:5,y:0,z:0,yaw:0});const scene=wait(suspect.ws,m=>m.type==='world-scene');send(host.ws,{type:'world-scene',entities:[{id:41,kind:'person',x:0,y:0,z:0,rotation:0}]});await scene;
 let count=0;const listen=raw=>{if(JSON.parse(raw).type==='police-crime')count++;};suspect.ws.on('message',listen);const msg={type:'witness-crime',target:suspect.info.id,witness:41,level:2,source:{x:5,y:0,z:0}};send(other.ws,msg);send(host.ws,{...msg,witness:999});send(host.ws,{...msg,source:{x:1000,y:0,z:0}});await new Promise(r=>setTimeout(r,200));assert.equal(count,0);
 const crime=wait(suspect.ws,m=>m.type==='police-crime');send(host.ws,msg);assert.deepEqual(await crime,{type:'police-crime',level:2,source:{x:5,y:0,z:0}});send(host.ws,msg);await new Promise(r=>setTimeout(r,200));assert.equal(count,1);suspect.ws.off('message',listen);
 }finally{all.forEach(ws=>ws.terminate());await shutdown();}
});

test('asking an NPC to vacate a bus seat is atomic and scoped to the correct bus',async()=>{
 const {server,shutdown}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`ws://127.0.0.1:${server.address().port}/coop-ws`,all=[];
 async function connect(code=''){const ws=new WebSocket(url);all.push(ws);await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined');send(ws,{type:'join',name:'Rider',code});return {ws,info:await joined};}
 try{const host=await connect(),a=await connect(host.info.code),b=await connect(host.info.code);for(const c of [a,b])send(c.ws,{type:'world-position',x:1,y:0,z:0,yaw:0});const scene=wait(a.ws,m=>m.type==='world-scene');send(host.ws,{type:'world-scene',entities:[{id:12,kind:'bus',x:0,y:0,z:0,rotation:0,doorProgress:1},{id:21,kind:'person',x:1197,y:0,z:0,rotation:0,busId:12,seat:4,sitting:true},{id:22,kind:'person',x:1197,y:0,z:0,rotation:0,busId:13,seat:4,sitting:true},{id:23,kind:'person',x:1197,y:0,z:0,rotation:0,busId:12,seat:4,sitting:true,conductor:true}]});await scene;
 for(const c of [a,b]){const joined=wait(c.ws,m=>m.type==='bus-joined');send(c.ws,{type:'bus-join',target:12});assert.equal((await joined).ok,true);send(c.ws,{type:'world-position',x:0,y:0,z:0,yaw:0,vehicle:'bus',vehicleId:12,busX:1197,busZ:0});}
 for(const target of [22,23]){const result=wait(a.ws,m=>m.type==='bus-seat-result');send(a.ws,{type:'bus-ask-seat',target});assert.equal((await result).ok,false);}
 const vacate=wait(host.ws,m=>m.type==='bus-vacate'),first=wait(a.ws,m=>m.type==='bus-seat-result'),second=wait(b.ws,m=>m.type==='bus-seat-result');send(a.ws,{type:'bus-ask-seat',target:21});send(b.ws,{type:'bus-ask-seat',target:21});assert.deepEqual(await vacate,{type:'bus-vacate',target:21,bus:12,seat:4});assert.equal((await first).ok,true);assert.equal((await second).ok,false);
 }finally{all.forEach(ws=>ws.terminate());await shutdown();}
});

test('LAN city actions reject instant rewards and cancel progress when the player leaves',async()=>{
 const {server,shutdown}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const ws=new WebSocket(`ws://127.0.0.1:${server.address().port}/coop-ws`);
 try{await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined');send(ws,{type:'join',name:'Robber'});await joined;send(ws,{type:'world-position',x:807,y:0,z:10,yaw:0,vehicle:'foot',hp:100});
 let reply=wait(ws,m=>m.type==='city-reward');send(ws,{type:'city-action',action:'gallery-take',index:0});assert.equal((await reply).ok,false);
 send(ws,{type:'city-action',action:'gallery-start',index:0});reply=wait(ws,m=>m.type==='city-reward');send(ws,{type:'city-action',action:'gallery-take',index:0});assert.equal((await reply).early,true);
 send(ws,{type:'world-position',x:780,y:0,z:10,yaw:0,vehicle:'foot',hp:100});send(ws,{type:'world-position',x:807,y:0,z:10,yaw:0,vehicle:'foot',hp:100});reply=wait(ws,m=>m.type==='city-reward');send(ws,{type:'city-action',action:'gallery-take',index:0});assert.equal((await reply).ok,false);
 }finally{ws.terminate();await shutdown();}
});

test('bus riders cannot damage another bus or the exterior via room coordinates',()=>{
 const a={id:'a',gang:'',world:{x:0,y:0,z:0,busX:1198,busZ:0}},b={id:'b',gang:'',world:{x:0,y:0,z:0,busX:1202,busZ:0}},riders=new Map([['a',12],['b',12]]);
 assert.equal(canHit(a,b,20,riders),true);riders.set('b',13);assert.equal(canHit(a,b,20,riders),false);riders.delete('b');assert.equal(canHit(a,b,20,riders),false);riders.delete('a');assert.equal(canHit(a,b,20,riders),true);
});

test('LAN damage checks bus identity for players and replicated passengers',async()=>{
 const {server,shutdown}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`ws://127.0.0.1:${server.address().port}/coop-ws`,all=[];
 async function connect(code=''){const ws=new WebSocket(url);all.push(ws);await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined');send(ws,{type:'join',name:'Rider',code});return {ws,info:await joined};}
 try{const host=await connect(),a=await connect(host.info.code),b=await connect(host.info.code);for(const c of [a,b])send(c.ws,{type:'world-position',x:1,y:0,z:0,yaw:0,vehicle:'foot'});
 const scene=wait(a.ws,m=>m.type==='world-scene');send(host.ws,{type:'world-scene',entities:[{id:12,kind:'bus',x:0,y:0,z:0,rotation:0,doorProgress:1},{id:13,kind:'bus',x:2,y:0,z:0,rotation:0,doorProgress:1},{id:21,kind:'person',x:1198,y:0,z:0,rotation:0,busId:12},{id:22,kind:'person',x:1198,y:0,z:0,rotation:0,busId:13}]});await scene;
 for(const [c,bus] of [[a,12],[b,13]]){const joined=wait(c.ws,m=>m.type==='bus-joined');send(c.ws,{type:'bus-join',target:bus});assert.equal((await joined).ok,true);send(c.ws,{type:'world-position',x:0,y:0,z:0,yaw:0,vehicle:'bus',vehicleId:bus,busX:1198,busZ:0});}
 let cross=0;const watch=raw=>{const m=JSON.parse(raw);if(m.type==='scene-hit'||m.type==='player-hit')cross++;};host.ws.on('message',watch);b.ws.on('message',watch);send(a.ws,{type:'scene-hit',target:22,damage:20});send(a.ws,{type:'player-hit',target:b.info.id,damage:20});send(a.ws,{type:'player-hit',target:host.info.id,damage:20});await new Promise(r=>setTimeout(r,160));assert.equal(cross,0);
 const hit=wait(host.ws,m=>m.type==='scene-hit');send(a.ws,{type:'scene-hit',target:21,damage:20});assert.deepEqual((await hit).source,{x:1198,y:0,z:0});
 let left=wait(b.ws,m=>m.type==='bus-left');send(b.ws,{type:'bus-leave'});assert.equal((await left).ok,true);send(b.ws,{type:'world-position',x:1,y:0,z:0,yaw:0,vehicle:'foot'});const joined=wait(b.ws,m=>m.type==='bus-joined');send(b.ws,{type:'bus-join',target:12});assert.equal((await joined).ok,true);send(b.ws,{type:'world-position',x:0,y:0,z:0,yaw:0,vehicle:'bus',vehicleId:12,busX:1202,busZ:0});const pvp=wait(b.ws,m=>m.type==='player-hit');send(a.ws,{type:'player-hit',target:b.info.id,damage:20});assert.deepEqual((await pvp).source,{x:1198,y:0,z:0});host.ws.off('message',watch);b.ws.off('message',watch);
 }finally{all.forEach(ws=>ws.terminate());await shutdown();}
});

test('shared scooter rental checks funds, rolls back abandoned claims and charges only once',async()=>{
 const {server,shutdown}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`ws://127.0.0.1:${server.address().port}/coop-ws`,all=[];
 async function connect(code=''){const ws=new WebSocket(url);all.push(ws);await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined');send(ws,{type:'join',name:'Rider',code});return {ws,info:await joined};}
 try{const host=await connect(),a=await connect(host.info.code),b=await connect(host.info.code);for(const [c,money] of [[a,99],[b,200]])send(c.ws,{type:'world-position',x:1,y:0,z:0,yaw:0,vehicle:'foot',money});let scene=wait(a.ws,m=>m.type==='world-scene');send(host.ws,{type:'world-scene',entities:[{id:7,kind:'scooter',x:0,y:0,z:0,rotation:0,rental:true,paid:false,health:100}]});await scene;
 let reply=wait(a.ws,m=>m.type==='vehicle-claim');send(a.ws,{type:'vehicle-claim',target:7});assert.equal((await reply).reason,'money');
 reply=wait(b.ws,m=>m.type==='vehicle-claim');send(b.ws,{type:'vehicle-claim',target:7});assert.equal((await reply).cost,100);reply=wait(a.ws,m=>m.type==='vehicle-claim');send(a.ws,{type:'vehicle-claim',target:7});assert.equal((await reply).ok,false);
 const rollback=wait(host.ws,m=>m.type==='vehicle-rental'&&m.paid===false);send(b.ws,{type:'vehicle-release',target:7});await rollback;send(a.ws,{type:'world-position',x:1,y:0,z:0,yaw:0,vehicle:'foot',money:100});reply=wait(a.ws,m=>m.type==='vehicle-claim');send(a.ws,{type:'vehicle-claim',target:7});assert.equal((await reply).cost,100);send(a.ws,{type:'vehicle-accept',target:7});send(a.ws,{type:'vehicle-release',target:7});await wait(b.ws,m=>m.type==='vehicle-owner'&&m.target===7&&!m.owner);
 scene=wait(b.ws,m=>m.type==='world-scene'&&m.entities[0].paid);send(host.ws,{type:'world-scene',entities:[{id:7,kind:'scooter',x:0,y:0,z:0,rotation:0,rental:true,paid:false,health:100}]});assert.equal((await scene).entities[0].paid,true);send(b.ws,{type:'world-position',x:1,y:0,z:0,yaw:0,vehicle:'foot',money:0});reply=wait(b.ws,m=>m.type==='vehicle-claim');send(b.ws,{type:'vehicle-claim',target:7});const result=await reply;assert.equal(result.ok,true);assert.equal(result.cost,undefined);
 }finally{all.forEach(ws=>ws.terminate());await shutdown();}
});

test('shared vehicle claims reject burning, flooded, destroyed and fast vehicles',async()=>{
 const {server,shutdown}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`ws://127.0.0.1:${server.address().port}/coop-ws`,all=[];
 async function connect(code=''){const ws=new WebSocket(url);all.push(ws);await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined');send(ws,{type:'join',name:'Rider',code});return {ws,info:await joined};}
 try{const host=await connect(),guest=await connect(host.info.code);send(guest.ws,{type:'world-position',x:1,y:0,z:0,yaw:0,vehicle:'foot'});for(const [i,state] of [{destroyed:true},{flooded:true},{burning:true},{speed:9}].entries()){const scene=wait(guest.ws,m=>m.type==='world-scene'&&m.entities[0].id===100+i);send(host.ws,{type:'world-scene',entities:[{id:100+i,kind:'car',x:0,y:0,z:0,rotation:0,...state}]});await scene;const claim=wait(guest.ws,m=>m.type==='vehicle-claim');send(guest.ws,{type:'vehicle-claim',target:100+i});const result=await claim;assert.equal(result.ok,false);assert.equal(result.reason,'unavailable');}
 }finally{all.forEach(ws=>ws.terminate());await shutdown();}
});

test('disconnecting before scooter rental confirmation restores availability',async()=>{
 const {server,shutdown}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`ws://127.0.0.1:${server.address().port}/coop-ws`,all=[];
 async function connect(code=''){const ws=new WebSocket(url);all.push(ws);await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined');send(ws,{type:'join',name:'Rider',code});return {ws,info:await joined};}
 try{const host=await connect(),guest=await connect(host.info.code);send(guest.ws,{type:'world-position',x:1,y:0,z:0,yaw:0,vehicle:'foot',money:100});const scene=wait(guest.ws,m=>m.type==='world-scene');send(host.ws,{type:'world-scene',entities:[{id:7,kind:'scooter',x:0,y:0,z:0,rotation:0,rental:true,paid:false}]});await scene;const claim=wait(guest.ws,m=>m.type==='vehicle-claim');send(guest.ws,{type:'vehicle-claim',target:7});assert.equal((await claim).cost,100);const rollback=wait(host.ws,m=>m.type==='vehicle-rental'&&m.paid===false);guest.ws.terminate();await rollback;
 const next=await connect(host.info.code);send(next.ws,{type:'world-position',x:1,y:0,z:0,yaw:0,vehicle:'foot',money:100});const nextClaim=wait(next.ws,m=>m.type==='vehicle-claim');send(next.ws,{type:'vehicle-claim',target:7});assert.equal((await nextClaim).cost,100);
 }finally{all.forEach(ws=>ws.terminate());await shutdown();}
});
