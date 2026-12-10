import { VEHICLE_PROFILES, WHEEL_IDS } from './vehicle.js';

const kinds=new Set(['sedan','sport','suv','scooter']);
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
export function readWorldPoint(value){return value&&finite(value.x,-200,565)&&finite(value.z,-200,200)?{x:value.x,z:value.z}:null;}
/** A bounded snapshot of parked passenger cars and the rental scooter, not active traffic. */
export function readVehicles(value){
  if(!Array.isArray(value)||value.length>40)return null;
  const result=[];let scooter=false;
  for(const c of value){
    const p=readWorldPoint(c);if(!p||!kinds.has(c.kind)||!finite(c.angle,-100000,100000)||!finite(c.health,0,VEHICLE_PROFILES[c.kind].health)||!Number.isInteger(c.color)||c.color<0||c.color>0xffffff)return null;
    if(c.kind==='scooter'){if(scooter)return null;scooter=true;}
    result.push({...p,...(c.personal===true?{personal:true}:{}),kind:c.kind,angle:c.angle,health:c.health,color:c.color,paid:c.kind==='scooter'&&c.paid===true,flooded:c.flooded===true,destroyed:c.destroyed===true||c.health<=0,punctures:WHEEL_IDS.filter(id=>Array.isArray(c.punctures)&&c.punctures.includes(id))});
  }
  return result;
}
export function snapshotVehicles(cars){
  const list=cars.filter(c=>!c.traffic&&!c.police&&kinds.has(c.kind)).slice(0,40).map(c=>({x:c.mesh.position.x,z:c.mesh.position.z,angle:c.angle,...(c.personal?{personal:true}:{}),kind:c.kind,color:c.color??0xaaaaaa,health:Math.max(0,Math.min(VEHICLE_PROFILES[c.kind].health,c.health??VEHICLE_PROFILES[c.kind].health)),paid:!!c.paid,flooded:!!c.flooded,destroyed:!!(c.destroyed||c.burning),punctures:WHEEL_IDS.filter(id=>c.punctures?.[id])}));
  let scooter=false;return list.flatMap(c=>{const valid=readVehicles([c]);if(!valid)return [];if(c.kind==='scooter'){if(scooter)return [];scooter=true;}return valid;});
}
