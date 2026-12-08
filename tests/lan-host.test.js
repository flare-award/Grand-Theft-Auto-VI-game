import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import WebSocket from 'ws';
import {serverURL} from '../src/coop/address.js';
const require=createRequire(import.meta.url),{createLanHost,listAddresses}=require('../electron/lan-host.cjs');
function connect(port,code=''){return new Promise((resolve,reject)=>{const ws=new WebSocket(`ws://127.0.0.1:${port}/coop-ws`);ws.on('error',reject);ws.on('open',()=>ws.send(JSON.stringify({type:'join',name:'test',code})));ws.on('message',raw=>{const m=JSON.parse(raw);if(m.type==='joined')resolve({ws,...m});});});}
test('live adapter list highlights likely Radmin and updates after VPN starts',()=>{
 const interfaces={Ethernet:[{family:'IPv4',address:'192.168.1.4',internal:false}],Loopback:[{family:'IPv4',address:'127.0.0.1',internal:true}],VPN:[{family:4,address:'26.1.2.3',internal:false}],IPv6:[{family:'IPv6',address:'::1',internal:false}]};assert.deepEqual(listAddresses(interfaces).map(a=>a.address),['26.1.2.3','192.168.1.4']);assert.equal(listAddresses(interfaces)[0].radminHint,true);const host=createLanHost({getInterfaces:()=>interfaces});assert.equal(host.info().port,null);delete interfaces.VPN;assert.equal(host.info().addresses.length,1);
});
test('embedded server starts once, accepts players, stops with connected clients and restarts',async()=>{
 const host=createLanHost();let a,b;try{const [first,second]=await Promise.all([host.start(),host.start()]);assert.equal(first.port,second.port);assert.ok(first.port>0);a=await connect(first.port);b=await connect(first.port,a.code);assert.equal(b.code,a.code);const closed=new Promise(resolve=>b.ws.once('close',resolve));await host.stop();await closed;assert.equal(host.info().port,null);const restart=await host.start();assert.ok(restart.port>0);const c=await connect(restart.port);c.ws.close();}finally{a?.ws.terminate();b?.ws.terminate();await host.stop();}
});
test('simple IP:port and full websocket URLs work, mixed content is rejected',()=>{
 const file={protocol:'file:',host:''},https={protocol:'https:',host:'example.test'};assert.equal(serverURL('26.12.1.2:4321',file),'ws://26.12.1.2:4321/coop-ws');assert.equal(serverURL('http://192.168.0.1:80/',file),'ws://192.168.0.1/coop-ws');assert.equal(serverURL('',https),'wss://example.test/coop-ws');assert.throws(()=>serverURL('',file),/Введите/);assert.throws(()=>serverURL('26.12.1.2:4321',https),/HTTPS/);assert.throws(()=>serverURL('ws://user:pass@example.com',file),/Некорректный/);
});
