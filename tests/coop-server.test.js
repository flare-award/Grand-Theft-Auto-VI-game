import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import {createCoopServer} from '../server/coop-server.js';
function wait(ws,predicate){return new Promise((resolve,reject)=>{const timeout=setTimeout(()=>{ws.off('message',handle);reject(new Error('message timeout'));},5000);function handle(raw){const msg=JSON.parse(raw);if(predicate(msg)){clearTimeout(timeout);ws.off('message',handle);resolve(msg);}}ws.on('message',handle);});}
test('four real clients share world positions, join anywhere in world, find mission and return',async()=>{
 const {server,rooms,shutdown}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`ws://127.0.0.1:${server.address().port}/coop-ws`,clients=[];
 async function connect(code=''){const ws=new WebSocket(url);clients.push(ws);await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined'||m.type==='error');ws.send(JSON.stringify({type:'join',name:'Friend',code}));return {ws,result:await joined};}
 try{const first=await connect();const code=first.result.code;const others=[];for(let i=0;i<3;i++)others.push(await connect(code));const fifth=await connect(code);assert.equal(fifth.result.type,'error');let state=await wait(others[0].ws,m=>m.type==='state'&&m.players.length===4);assert.equal(state.stage,'world');assert.equal(state.host,first.result.id);
  first.ws.send(JSON.stringify({type:'world-position',x:20,y:0,z:12,yaw:1,vehicle:'car',shotSeq:1,weapon:'rifle'}));state=await wait(others[0].ws,m=>m.type==='state'&&m.players.find(p=>p.id===first.result.id)?.x===20);assert.equal(state.players[0].vehicle,'car');
  first.ws.send(JSON.stringify({type:'start'}));state=await wait(others[0].ws,m=>m.type==='state');assert.equal(state.stage,'world','cannot start from afar');
  first.ws.send(JSON.stringify({type:'world-position',x:0,y:0,z:-90,yaw:0,vehicle:'foot'}));first.ws.send(JSON.stringify({type:'start'}));await wait(others[0].ws,m=>m.type==='state'&&m.stage==='vault');
  rooms.get(code).mission.stage='won';first.ws.send(JSON.stringify({type:'return'}));state=await wait(others[0].ws,m=>m.type==='state'&&m.stage==='world');assert.equal(state.players[0].z,-90);
  first.ws.close();state=await wait(others[0].ws,m=>m.type==='state'&&m.players.length===3);assert.equal(state.host,others[0].result.id);
 }finally{for(const ws of clients)ws.terminate();await shutdown();}
});
