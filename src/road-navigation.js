import { approach, distance } from './logic.js';
import { findFootRoute } from './police-ai.js';

/** Stateful, low-speed waypoint follower for NPC emergency vehicles. */
export function stepRoadVehicle(vehicle, target, dt, isBlocked, maxSpeed=10) {
  const goalMoved=!vehicle.routeGoal||distance(vehicle.routeGoal,target)>12;
  if(goalMoved||!vehicle.route?.length){
    if(!goalMoved&&vehicle.routeRetry>0){vehicle.routeRetry=Math.max(0,vehicle.routeRetry-dt);vehicle.speed=approach(vehicle.speed,0,5*dt);return false;}
    vehicle.route=findFootRoute(vehicle.mesh.position,target,isBlocked);
    vehicle.routeGoal={x:target.x,z:target.z};vehicle.routeRetry=vehicle.route.length?0:1.5;
  }
  while(vehicle.route?.length&&distance(vehicle.mesh.position,vehicle.route[0])<1e-7)vehicle.route.shift();
  const next=vehicle.route?.[0];
  if(!next){vehicle.speed=approach(vehicle.speed,0,5*dt);return false;}
  const x=vehicle.mesh.position.x,z=vehicle.mesh.position.z,dx=next.x-x,dz=next.z-z,len=Math.hypot(dx,dz);
  if(len<1e-8)return false;
  vehicle.speed=approach(vehicle.speed,maxSpeed,3*dt);
  const travel=Math.min(len,vehicle.speed*dt),nx=x+dx/len*travel,nz=z+dz/len*travel;
  if(isBlocked(nx,nz)){vehicle.speed=0;vehicle.route=null;vehicle.routeRetry=1.5;return false;}
  vehicle.mesh.position.x=nx;vehicle.mesh.position.z=nz;
  const desired=Math.atan2(dx,-dz),difference=Math.atan2(Math.sin(desired-vehicle.angle),Math.cos(desired-vehicle.angle));
  vehicle.angle+=Math.max(-2*dt,Math.min(2*dt,difference));vehicle.mesh.rotation.y=-vehicle.angle;
  return true;
}
