import {sanitizeScene,normalizeGang,canHit} from './world-sync.js';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {randomBytes} from 'node:crypto';
import {WebSocketServer,WebSocket} from 'ws';
import {createMission,addPlayer,startMission,setInput,stepMission,snapshot,TICK,setWorldPosition,worldSnapshot,returnToWorld,WORLD_MISSION} from './coop-sim.js';

const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff','.ico':'image/x-icon'};
export function createCoopServer({staticDir=resolve('dist')}={}){
 const root=resolve(staticDir),rooms=new Map();let nextId=0;
 const server=createServer(async(req,res)=>{try{if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405).end();return;}const url=new URL(req.url,'http://local');const pathname=decodeURIComponent(url.pathname);const file=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403).end();return;}const bytes=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?undefined:bytes);}catch{res.writeHead(404).end('Not found');}});
 const wss=new WebSocketServer({noServer:true,maxPayload:65536});
 server.on('upgrade',(req,socket,head)=>{if(new URL(req.url,'http://local').pathname!=='/coop-ws'||wss.clients.size>=200){socket.destroy();return;}wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws));});
 const send=(ws,message)=>{if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify(message));};
 wss.on('connection',ws=>{ws.isAlive=true;ws.on('pong',()=>{ws.isAlive=true;});const id=String(++nextId);let room=null,rate=0;const timeout=setTimeout(()=>{if(!room)ws.close(1008,'join timeout');},10000);
  ws.on('rate-reset',()=>{rate=0;});
  ws.on('message',raw=>{if(++rate>150){ws.close(1008,'rate limit');return;}let msg;try{msg=JSON.parse(raw.toString());}catch{return;}if(!msg||typeof msg!=='object')return;
   if(msg.type==='join'&&!room){let code=typeof msg.code==='string'?msg.code.toUpperCase().trim():'';if(code&&!/^[A-Z0-9]{4,8}$/.test(code)){send(ws,{type:'error',message:'Код комнаты: 4–8 латинских букв или цифр'});return;}if(!code){do{code=randomBytes(3).toString('hex').toUpperCase();}while(rooms.has(code));}let target=rooms.get(code);if(!target&&typeof msg.code==='string'&&msg.code.trim()){send(ws,{type:'error',message:'Комната не найдена'});return;}if(!target){if(rooms.size>=100){send(ws,{type:'error',message:'Сервер заполнен'});return;}target={code,mission:createMission(),clients:new Map(),host:id};target.mission.stage='world';rooms.set(code,target);}const name=typeof msg.name==='string'?msg.name.trim().slice(0,20):'';if(!addPlayer(target.mission,id,name||`Игрок ${id}`)){send(ws,{type:'error',message:'Комната заполнена или миссия уже началась'});return;}room=target;target.clients.set(id,ws);clearTimeout(timeout);send(ws,{type:'joined',id,code,host:target.host});return;}
   if(!room)return;const p=room.mission.players.get(id);if(msg.type==='ping'&&Number.isFinite(msg.at))send(ws,{type:'pong',at:msg.at});
   else if(msg.type==='gang'&&p){const gang=normalizeGang(msg.code);if(gang===null)send(ws,{type:'notice',message:'Код банды: от 3 до 12 латинских букв или цифр'});else{p.gang=gang;send(ws,{type:'gang',code:gang});}}
   else if(msg.type==='world-scene'&&id===room.host&&room.mission.stage==='world'){const entities=sanitizeScene(msg.entities);if(entities){const update={type:'world-scene',entities};for(const [other,client] of room.clients)if(other!==id)send(client,update);}}
   else if(msg.type==='player-hit'&&p&&room.mission.stage==='world'){const victim=room.mission.players.get(msg.target);if(canHit(p,victim,msg.damage))send(room.clients.get(msg.target),{type:'player-hit',damage:msg.damage,source:{x:p.world.x,y:p.world.y,z:p.world.z},name:p.name});}
   else if(msg.type==='scene-hit'&&p&&id!==room.host&&room.mission.stage==='world'&&Number.isSafeInteger(msg.target)&&Number.isFinite(msg.damage)&&msg.damage>0&&msg.damage<=100){send(room.clients.get(room.host),{type:'scene-hit',target:msg.target,damage:msg.damage,source:{x:p.world.x,y:p.world.y,z:p.world.z}});}
   else if(msg.type==='input'&&p&&room.mission.stage!=='world')setInput(p,msg);else if(msg.type==='world-position'&&p&&room.mission.stage==='world'){setWorldPosition(p,msg);if(id===room.host&&typeof msg.dayTime==='number'&&Number.isFinite(msg.dayTime)&&msg.dayTime>=0&&msg.dayTime<1)room.mission.worldTime=msg.dayTime;}else if(msg.type==='start'&&p&&room.mission.stage==='world'&&Math.hypot(p.world.x-WORLD_MISSION.x,p.world.z-WORLD_MISSION.z)<12)startMission(room.mission);else if(msg.type==='return'&&room.host===id)returnToWorld(room.mission);
  });
  ws.on('close',()=>{clearTimeout(timeout);if(!room)return;room.clients.delete(id);room.mission.players.delete(id);if(!room.clients.size)rooms.delete(room.code);else if(room.host===id)room.host=room.clients.keys().next().value;});ws.on('error',()=>{});
 });
 const tick=setInterval(()=>{for(const room of rooms.values()){stepMission(room.mission,TICK);const msg={type:'state',host:room.host,...(room.mission.stage==='world'?worldSnapshot(room.mission):snapshot(room.mission))};for(const ws of room.clients.values())send(ws,msg);}},TICK*1000);
 const heartbeat=setInterval(()=>{for(const ws of wss.clients){if(!ws.isAlive){ws.terminate();continue;}ws.isAlive=false;ws.ping();}},30000);
 const limiter=setInterval(()=>{for(const ws of wss.clients){/* reset stored per-connection counters below */ws.emit('rate-reset');}},1000);
 server.on('close',()=>{clearInterval(tick);clearInterval(limiter);clearInterval(heartbeat);for(const ws of wss.clients)ws.terminate();wss.close();});
 const shutdown=()=>new Promise(resolve=>{for(const ws of wss.clients)ws.terminate();server.close(()=>resolve());});
 return {server,rooms,shutdown};
}
