import { APARTMENT_DOORS, APARTMENT_SPAWNS } from './housing.js';
// Authoritative, intentionally compact co-op mission. Coordinates are metres.
export const TICK=0.05, MAX_PLAYERS=4;
export const COVER=[{x:-14,z:-10,hw:2,hd:3},{x:14,z:-10,hw:2,hd:3},{x:-8,z:4,hw:2,hd:1.5},{x:8,z:4,hw:2,hd:1.5},{x:-16,z:14,hw:2.5,hd:2},{x:16,z:14,hw:2.5,hd:2},{x:0,z:-24,hw:4,hd:2}];
export const SAFE={x:0,z:-19}, HELI={x:0,z:28};
export const WORLD_MISSION={x:0,z:-90};
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function blocked(x,z,r=.55){return Math.abs(x)>29-r||z< -34+r||z>34-r||COVER.some(c=>Math.abs(x-c.x)<c.hw+r&&Math.abs(z-c.z)<c.hd+r);}
export function clearLine(a,b){for(let i=1,n=Math.ceil(dist(a,b)/.5);i<n;i++){const t=i/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;if(blocked(x,z,0))return false;}return true;}
export function createMission(){return {stage:'lobby',players:new Map(),enemies:[],loot:0,escape:0,time:0,nextEnemy:0};}
export function addPlayer(m,id,name){if(m.players.size>=MAX_PLAYERS||!['lobby','world'].includes(m.stage))return false;const used=new Set([...m.players.values()].map(p=>p.spawnSlot));const i=APARTMENT_SPAWNS.findIndex((_,slot)=>!used.has(slot));const spawn=APARTMENT_SPAWNS[i];m.players.set(id,{id,name,spawnSlot:i,x:(i-1.5)*2,z:20,yaw:0,hp:100,fireWait:0,input:{},kills:0,shotSeq:0,shot:null,gang:'',world:{...spawn,apartment:i,vehicle:'foot',visible:true,shotSeq:0,weapon:'pistol'}});return true;}
export function startMission(m){if(!['lobby','world'].includes(m.stage)||m.players.size===0)return false;m.stage='vault';for(const [i,p] of [...m.players.values()].entries()){p.x=(i-1.5)*2;p.z=20;p.hp=100;p.fireWait=0;p.input={};}m.loot=0;m.escape=0;m.enemies=[];spawnWave(m,[[-20,-24],[20,-24],[-21,-3],[21,-3]]);return true;}
function spawnWave(m,points){for(const [x,z] of points)m.enemies.push({id:++m.nextEnemy,x,z,hp:120,fireWait:1+(m.nextEnemy%4)*.5,shotSeq:0,shot:null});}
export function setInput(player,data){if(!data||typeof data!=='object')return;const yaw=typeof data.yaw==='number'&&Number.isFinite(data.yaw)?data.yaw:player.yaw;player.yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw));player.input={w:data.w===true,s:data.s===true,a:data.a===true,d:data.d===true,fire:data.fire===true,interact:data.interact===true};}
function move(p,dx,dz){if(!blocked(p.x+dx,p.z))p.x+=dx;if(!blocked(p.x,p.z+dz))p.z+=dz;}
function shoot(m,p){const f={x:Math.sin(p.yaw),z:-Math.cos(p.yaw)};let target=null,best=Infinity;for(const e of m.enemies){if(e.hp<=0)continue;const dx=e.x-p.x,dz=e.z-p.z,along=dx*f.x+dz*f.z,side=Math.abs(dx*f.z-dz*f.x);if(along>0&&along<55&&side<1.2&&along<best&&clearLine(p,e)){best=along;target=e;}}p.shotSeq++;p.shot={x:target?.x??(p.x+f.x*50),z:target?.z??(p.z+f.z*50)};if(target){target.hp=Math.max(0,target.hp-40);if(target.hp===0)p.kills++;}}
export function stepMission(m,dt=TICK){if(!['vault','fight','escape','extract'].includes(m.stage))return;dt=clamp(dt,0,.1);m.time+=dt;
  const alive=[...m.players.values()].filter(p=>p.hp>0);if(!alive.length){m.stage='failed';return;}
  for(const p of alive){p.fireWait=Math.max(0,p.fireWait-dt);const i=p.input,f=Number(!!i.w)-Number(!!i.s),s=Number(!!i.d)-Number(!!i.a),len=Math.hypot(f,s)||1;move(p,(Math.sin(p.yaw)*f+Math.cos(p.yaw)*s)*5*dt/len,(-Math.cos(p.yaw)*f+Math.sin(p.yaw)*s)*5*dt/len);if(i.fire&&p.fireWait===0){shoot(m,p);p.fireWait=.24;}}
  for(const enemy of m.enemies){if(enemy.hp<=0)continue;const targets=alive.filter(p=>p.hp>0).sort((a,b)=>dist(a,enemy)-dist(b,enemy));const target=targets[0];if(!target)continue;const d=dist(enemy,target);enemy.fireWait=Math.max(0,enemy.fireWait-dt);if(d<27&&clearLine(enemy,target)){if(enemy.fireWait===0){target.hp=Math.max(0,target.hp-9);enemy.shotSeq++;enemy.shot={x:target.x,z:target.z};enemy.fireWait=1.2;}}else if(d>9){const dx=(target.x-enemy.x)/d*1.8*dt,dz=(target.z-enemy.z)/d*1.8*dt;move(enemy,dx,dz);}}
  if(m.stage==='vault'&&alive.some(p=>p.input.interact&&dist(p,SAFE)<3.5))m.loot=Math.min(5,m.loot+dt);
  if(m.stage==='vault'&&m.loot>=5){m.stage='fight';spawnWave(m,[[-24,-20],[24,-20],[-24,0],[24,0],[-21,20],[21,20],[-10,-29],[10,-29]]);}
  if(m.stage==='fight'&&m.enemies.every(e=>e.hp<=0))m.stage='escape';
  if(m.stage==='escape'&&alive.every(p=>dist(p,HELI)<7)&&alive.some(p=>p.input.interact)){m.stage='extract';m.escape=0;}
  if(m.stage==='extract'){if(alive.some(p=>dist(p,HELI)>8)){m.stage='escape';m.escape=0;}else{m.escape+=dt;if(m.escape>=8)m.stage='won';}}
}
export function snapshot(m){return {stage:m.stage,loot:m.loot,escape:m.escape,time:m.time,players:[...m.players.values()].map(({id,name,x,z,yaw,hp,kills,shotSeq,shot})=>({id,name,x,z,yaw,hp,kills,shotSeq,shot})),enemies:m.enemies.map(({id,x,z,hp,shotSeq,shot})=>({id,x,z,hp,shotSeq,shot}))};}

export function setWorldPosition(player,data){
 if(!data||typeof data!=='object'||![data.x,data.y,data.z,data.yaw].every(n=>typeof n==='number'&&Number.isFinite(n)))return false;
 if(data.x< -240||data.x>1210||data.z< -230||data.z>230||data.y< -5||data.y>220)return false;
 player.world={x:data.x,y:data.y,z:data.z,yaw:Math.atan2(Math.sin(data.yaw),Math.cos(data.yaw)),vehicle:['foot','car','helicopter','bus'].includes(data.vehicle)?data.vehicle:'foot',speed:Number.isFinite(data.speed)?clamp(data.speed,-50,50):0,visible:data.visible!==false,vehicleId:Number.isSafeInteger(data.vehicleId)&&data.vehicleId>0?data.vehicleId:null,dead:data.dead===true,moving:data.moving===true,hp:Number.isFinite(data.hp)?clamp(data.hp,0,100):100,wanted:Number.isFinite(data.wanted)?clamp(Math.floor(data.wanted),0,5):0,money:Number.isFinite(data.money)?clamp(Math.floor(data.money),0,1e9):0,ping:Number.isFinite(data.ping)?clamp(Math.floor(data.ping),0,9999):0,skin:typeof data.skin==='string'&&/^[0-9a-f]{6}$/i.test(data.skin)?data.skin:'d99b79',top:typeof data.top==='string'&&/^[0-9a-f]{6}$/i.test(data.top)?data.top:'f18b83',hair:typeof data.hair==='string'&&/^[0-9a-f]{6}$/i.test(data.hair)?data.hair:'202731',busX:Number.isFinite(data.busX)?clamp(data.busX,1196.5,1203.5):1200,busZ:Number.isFinite(data.busZ)?clamp(data.busZ,-10,10):9,shotSeq:Number.isSafeInteger(data.shotSeq)&&data.shotSeq>=0?data.shotSeq:0,apartment:data.x>1050&&data.x<1150?(Number.isInteger(data.apartment)&&data.apartment>=0&&data.apartment<APARTMENT_DOORS.length?data.apartment:player.spawnSlot):null,weapon:['hands','pistol','smg','shotgun','bat','rifle','rocket','revolver','carbine','sniper'].includes(data.weapon)?data.weapon:'pistol'};return true;
}
export function worldSnapshot(m){return {stage:'world',timeOfDay:m.worldTime??.28,trafficTime:m.trafficTime??0,players:[...m.players.values()].map(p=>({id:p.id,name:p.name,gang:p.gang||'',home:APARTMENT_DOORS[p.spawnSlot],homeSlot:p.spawnSlot,...p.world}))};}
export function returnToWorld(m){if(!['won','failed'].includes(m.stage))return false;m.stage='world';m.enemies=[];return true;}
