// The room serializes progress as well as rewards. It deliberately trusts player
// positions and health reports: this is a cooperative LAN protocol, not anti-cheat.
import {cityAction} from './shared-city.js';
const GALLERY=[{x:807,z:10},{x:793,z:-10},{x:807,z:-30}];
const near=(w,point,r)=>!!w&&!w.dead&&w.vehicle==='foot'&&Math.abs(w.y)<3&&Math.hypot(w.x-point.x,w.z-point.z)<=r;
function valid(city,player,activity){
 const w=player.world;
 if(activity.kind==='store')return city.storeLoot>0&&near(w,{x:700,z:-5},6);
 if(activity.kind==='gallery')return !city.vaultCollected[activity.index]&&near(w,GALLERY[activity.index],5);
 if(activity.kind==='panel')return !city.galleryPrepared&&city.alarm<=0&&!w.wanted&&!city.vaultCollected.every(Boolean)&&near(w,{x:812,z:35},3.5);
 return false;
}
export function cancelInvalidCityActivity(city,player,previousHealth){
 if(player.cityActivity&&(!valid(city,player,player.cityActivity)||(Number.isFinite(previousHealth)&&player.world.hp<previousHealth)))player.cityActivity=null;
}
export function runCityActivity(city,player,action,index,now=Date.now()){
 if(!player?.world||player.world.dead)return {ok:false};
 if(action==='cancel'){player.cityActivity=null;return {ok:true};}
 const kinds={'store-start':'store','gallery-start':'gallery','panel-start':'panel'};
 if(kinds[action]){
  if(action==='gallery-start'&&(!Number.isInteger(index)||!GALLERY[index]))return {ok:false};
  const activity={kind:kinds[action],index,started:now};player.cityActivity=null;
  if(!valid(city,player,activity))return {ok:false};
  if(activity.kind!=='panel'&&!cityAction(city,player,action,index).ok)return {ok:false};
  player.cityActivity=activity;return {ok:true};
 }
 const kindsEnd={'store-take':'store','gallery-take':'gallery','panel':'panel'},kind=kindsEnd[action],activity=player.cityActivity;
 if(!kind||!activity||activity.kind!==kind||(kind==='gallery'&&activity.index!==index)||!valid(city,player,activity))return {ok:false};
 // Clients advance animations in capped simulation steps; a small tolerance covers
 // clock granularity and tick scheduling without allowing instant collection.
 const duration=kind==='store'?3000:kind==='gallery'?5000:6000;
 if(now-activity.started<duration-150)return {ok:false,early:true};
 const result=cityAction(city,player,action,index);
 if(result.ok&&kind==='store')activity.started=now;else player.cityActivity=null;
 return result;
}
