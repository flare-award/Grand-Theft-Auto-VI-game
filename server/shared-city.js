// Room-wide valuables and alarms are serialized on the server so two players
// cannot collect the same item. Personal money remains each player's balance.
export const CITY_RESTOCK=180;
const GALLERY=[{x:807,z:10},{x:793,z:-10},{x:807,z:-30}];
const close=(p,q,r)=>p&&Math.hypot(p.x-q.x,p.z-q.z)<=r&&Math.abs(p.y||0)<3;
export function createSharedCity(){return {storeLoot:2500,vaultCollected:[false,false,false],storeRestock:0,vaultRestock:0,galleryPrepared:false,alarm:0,alarmLocation:null,alarmRevision:0,alarmSuspects:[]};}
function markSuspect(city,player){if(typeof player.id==='string'&&!city.alarmSuspects.includes(player.id))city.alarmSuspects.push(player.id);}
export function cityAction(city,player,action,index){
 const p=player?.world;if(!p||p.dead)return {ok:false};
 if(action==='store-start'&&close(p,{x:700,z:-5},6)&&city.storeLoot>0){if(city.alarm<=0){city.alarmSuspects=[];city.alarm=20;city.alarmLocation={x:700,y:0,z:-5};city.alarmRevision++;}markSuspect(city,player);return {ok:true};}
 if(action==='gallery-start'&&Number.isInteger(index)&&GALLERY[index]&&close(p,GALLERY[index],5)&&!city.vaultCollected[index]){if(city.alarm<=0){city.alarmSuspects=[];city.alarm=city.galleryPrepared?80:50;city.alarmLocation={...GALLERY[index],y:0};city.alarmRevision++;}markSuspect(city,player);return {ok:true};}
 if(action==='panel'&&close(p,{x:812,z:35},4)&&city.alarm<=0&&!city.vaultCollected.every(Boolean)){city.galleryPrepared=true;return {ok:true};}
 if(action==='store-take'&&close(p,{x:700,z:-5},6)&&city.storeLoot>0){markSuspect(city,player);city.storeLoot-=500;if(!city.storeLoot)city.storeRestock=CITY_RESTOCK;return {ok:true,amount:500};}
 if(action==='gallery-take'&&Number.isInteger(index)&&GALLERY[index]&&close(p,GALLERY[index],5)&&!city.vaultCollected[index]){markSuspect(city,player);city.vaultCollected[index]=true;if(city.vaultCollected.every(Boolean))city.vaultRestock=CITY_RESTOCK;return {ok:true,amount:1200,index};}
 return {ok:false};
}
export function stepSharedCity(city,dt,players){
 if(city.alarm>0)city.alarm=Math.max(0,city.alarm-dt);
 // Refill only when no one is in the affected building or wanted.
 const free=city.alarm<=0&&![...players].some(p=>p.world?.wanted>0);
 if(free&&city.storeRestock>0&&![...players].some(p=>p.world?.x>=680&&p.world?.x<=720)){
  city.storeRestock=Math.max(0,city.storeRestock-dt);if(!city.storeRestock)city.storeLoot=2500;
 }
 if(free&&city.vaultRestock>0&&![...players].some(p=>p.world?.x>=780&&p.world?.x<=820)){
  city.vaultRestock=Math.max(0,city.vaultRestock-dt);if(!city.vaultRestock){city.vaultCollected.fill(false);city.galleryPrepared=false;}
 }
}
