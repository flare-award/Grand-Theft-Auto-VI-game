// LAN co-op is host-simulated. Validate sizes and finite values before relaying.
const bounded=(n,a,b)=>typeof n==='number'&&Number.isFinite(n)&&n>=a&&n<=b;
export function sanitizeScene(value){
 if(!Array.isArray(value)||value.length>200)return null;
 const out=[];
 for(const item of value){
  if(!item||typeof item!=='object'||!Number.isSafeInteger(item.id)||item.id<1||item.id>10000000||!['person','police','car','police-car','bus','scooter','helicopter','dog','medical-car','fire-car','service-police','medic'].includes(item.kind)||!bounded(item.x,-250,1210)||!bounded(item.y,-5,220)||!bounded(item.z,-230,230)||!bounded(item.rotation,-10000,10000))return null;
  out.push({id:item.id,kind:item.kind,x:item.x,y:item.y,z:item.z,rotation:item.rotation,color:Number.isInteger(item.color)?Math.max(0,Math.min(0xffffff,item.color)):0x88aa99,variant:['sedan','sport','suv'].includes(item.variant)?item.variant:'sedan',apartment:item.x>1050&&item.x<1150&&Number.isInteger(item.apartment)&&item.apartment>=0&&item.apartment<4?item.apartment:null,busId:Number.isSafeInteger(item.busId)&&item.busId>0?item.busId:null,seat:Number.isInteger(item.seat)&&item.seat>=0&&item.seat<6?item.seat:null,sitting:item.sitting===true,conductor:item.conductor===true,available:item.available!==false,alive:item.alive!==false,visible:item.visible!==false,personal:item.personal===true,rental:item.kind==='scooter'&&item.rental===true,paid:item.kind==='scooter'&&item.paid===true,traffic:item.kind==='car'&&item.traffic===true,speed:bounded(item.speed,-100,100)?item.speed:0,hijacked:item.hijacked===true,doorProgress:bounded(item.doorProgress,0,1)?item.doorProgress:0,health:bounded(item.health,0,10000)?item.health:null,burning:item.burning===true,destroyed:item.destroyed===true,flooded:item.flooded===true,punctures:Array.isArray(item.punctures)?item.punctures.filter(w=>['front-left','front-right','rear-left','rear-right'].includes(w)).slice(0,4):[]});
 }
 return out;
}
export function normalizeGang(value){if(typeof value!=='string')return null;const code=value.trim().toUpperCase();return code===''?'':/^[A-Z0-9]{3,12}$/.test(code)?code:null;}
export function canHit(attacker,target,damage,busRiders=null){
 if(!attacker||!target||attacker===target||attacker.world.dead||target.world.dead||!bounded(damage,0.01,100))return false;
 if(attacker.gang&&attacker.gang===target.gang)return false;
 const a=attacker.world,b=target.world;
 const aBus=busRiders?.get(attacker.id),bBus=busRiders?.get(target.id);
 if(aBus||bBus){if(!aBus||aBus!==bBus)return false;return Math.hypot(a.busX-b.busX,a.busZ-b.busZ)<=150;}
 if(a.x>1050&&a.x<1150&&b.x>1050&&b.x<1150&&a.apartment!==b.apartment)return false;
 return Math.hypot(a.x-b.x,a.z-b.z)<=150&&Math.abs(a.y-b.y)<=25;
}

// Validate a single saved vehicle before asking the host to materialize it.
export function sanitizePersonalVehicle(v){
 const max={sedan:200,sport:170,suv:260,scooter:100};
 if(!v||!Object.hasOwn(max,v.kind)||!bounded(v.x,-200,565)||!bounded(v.z,-200,200)||!bounded(v.angle,-100000,100000)||!bounded(v.health,0,max[v.kind])||!Number.isInteger(v.color)||v.color<0||v.color>0xffffff)return null;
 return {x:v.x,z:v.z,angle:v.angle,kind:v.kind,color:v.color,health:v.health,paid:v.kind==='scooter'&&v.paid===true,flooded:v.flooded===true,destroyed:v.destroyed===true||v.health<=0,punctures:Array.isArray(v.punctures)?['front-left','front-right','rear-left','rear-right'].filter(w=>v.punctures.includes(w)):[]};
}
