import { stepTrafficSpeed } from './traffic.js';
// Stops are on straight road segments; corners are waypoints, not 20-second stops.
function loop(left,right,top,bottom) {
  const middleX=(left+right)/2+22.5,middleZ=(top+bottom)/2+22.5;
  return [{x:middleX,z:top,stop:true},{x:right,z:top,stop:false},
    {x:right,z:middleZ,stop:true},{x:right,z:bottom,stop:false},
    {x:middleX,z:bottom,stop:true},{x:left,z:bottom,stop:false},
    {x:left,z:middleZ,stop:true},{x:left,z:top,stop:false}];
}
export const BUS_ROUTES=[loop(-90,90,-90,90),loop(-135,45,-45,135),loop(-45,135,-135,45)];
export function createBusMotion(route){const a=route[0],b=route[1];return {x:a.x,z:a.z,target:1,dwell:20,speed:0,doorsOpen:true,angle:Math.atan2(b.x-a.x,-(b.z-a.z))};}
export function stepBus(bus,route,dt,hold=false,gap=Infinity){
  if(bus.dwell>0){bus.dwell=Math.max(0,bus.dwell-dt);bus.speed=0;bus.doorsOpen=true;if(bus.dwell===0)bus.doorsOpen=false;return bus;}
  const target=route[bus.target],dx=target.x-bus.x,dz=target.z-bus.z,len=Math.hypot(dx,dz);
  if(len<.05){bus.x=target.x;bus.z=target.z;bus.target=(bus.target+1)%route.length;
    if(target.stop!==false){bus.dwell=20;bus.speed=0;bus.doorsOpen=true;}else bus.doorsOpen=false;
    return bus;}
  const stopAtWaypoint=target.stop!==false?len:Infinity;
  const cornerLimit=target.stop===false?Math.min(9,Math.sqrt(2*5*len+16)):9;
  const step=stepTrafficSpeed(bus.speed,hold?0:cornerLimit,dt,Math.min(stopAtWaypoint,gap),2,5);
  bus.speed=step.speed;const travel=Math.min(len,step.movement);bus.x+=dx/len*travel;bus.z+=dz/len*travel;
  bus.angle=Math.atan2(dx,-dz);bus.doorsOpen=false;return bus;
}

// A short timing challenge for asking an occupied passenger to give up a seat.
export const SEAT_CYCLE = 1.5;
export function createSeatChallenge() { return { elapsed: 0, duration: 7 }; }
export function seatChallengePhase(challenge) { return (challenge.elapsed % SEAT_CYCLE) / SEAT_CYCLE; }
export function seatChallengeSuccess(challenge) {
  const phase=seatChallengePhase(challenge);
  return challenge.elapsed < challenge.duration && phase >= .36 && phase <= .64;
}

export function createFareState(paid){return {paid,remaining:5,reported:false};}
export function stepFare(state,dt,conductorPresent){
  if(!state||state.paid||state.reported)return null;
  state.remaining=Math.max(0,state.remaining-dt);
  if(state.remaining===0&&conductorPresent){state.reported=true;return 'report';}
  return null;
}
