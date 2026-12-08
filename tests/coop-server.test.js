import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import {createCoopServer} from '../server/coop-server.js';
function wait(ws,predicate){return new Promise((resolve,reject)=>{const timeout=setTimeout(()=>{ws.off('message',handle);reject(new Error('message timeout'));},3000);function handle(raw){const msg=JSON.parse(raw);if(predicate(msg)){clearTimeout(timeout);ws.off('message',handle);resolve(msg);}}ws.on('message',handle);});}
test('real socket clients share authoritative room; maximum four and host transfers',async()=>{
 const {server}=createCoopServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`ws://127.0.0.1:${server.address().port}/coop-ws`,clients=[];
 async function connect(code=''){const ws=new WebSocket(url);clients.push(ws);await new Promise(r=>ws.once('open',r));const joined=wait(ws,m=>m.type==='joined'||m.type==='error');ws.send(JSON.stringify({type:'join',name:'Friend',code}));return {ws,result:await joined};}
 try{const first=await connect();assert.equal(first.result.type,'joined');const code=first.result.code;const others=[];for(let i=0;i<3;i++)others.push(await connect(code));const fifth=await connect(code);assert.equal(fifth.result.type,'error');const state=wait(others[0].ws,m=>m.type==='state'&&m.players.length===4);assert.equal((await state).host,first.result.id);first.ws.send(JSON.stringify({type:'start'}));await wait(others[0].ws,m=>m.type==='state'&&m.stage==='vault');const playerId=others[0].result.id;let s=await wait(others[0].ws,m=>m.type==='state');const z=s.players.find(p=>p.id===playerId).z;others[0].ws.send(JSON.stringify({type:'input',yaw:0,w:true}));s=await wait(others[0].ws,m=>m.type==='state'&&m.players.find(p=>p.id===playerId).z<z-.3);assert.ok(s.players.find(p=>p.id===playerId).z<z);first.ws.close();s=await wait(others[0].ws,m=>m.type==='state'&&m.players.length===3);assert.equal(s.host,playerId);
 }finally{for(const ws of clients)ws.terminate();await new Promise(r=>server.close(r));}
});
