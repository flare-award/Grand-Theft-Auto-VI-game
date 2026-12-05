import { approach } from './logic.js';
export const BUS_ROUTES=[
  [{x:-90,z:-90},{x:90,z:-90},{x:90,z:90},{x:-90,z:90}],
  [{x:-135,z:-45},{x:45,z:-45},{x:45,z:135},{x:-135,z:135}],
  [{x:-45,z:-135},{x:135,z:-135},{x:135,z:45},{x:-45,z:45}]
];
export function createBusMotion(route){return {x:route[0].x,z:route[0].z,target:1,dwell:20,speed:0,doorsOpen:true,angle:0};}
export function stepBus(bus,route,dt,hold=false){
  if(bus.dwell>0){bus.dwell=Math.max(0,bus.dwell-dt);bus.speed=0;bus.doorsOpen=true;if(bus.dwell===0)bus.doorsOpen=false;return bus;}
  const target=route[bus.target],dx=target.x-bus.x,dz=target.z-bus.z,len=Math.hypot(dx,dz);
  if(len<.05){bus.x=target.x;bus.z=target.z;bus.target=(bus.target+1)%route.length;bus.dwell=20;bus.speed=0;bus.doorsOpen=true;return bus;}
  const desired=hold?0:Math.min(9,Math.sqrt(2*4*len));bus.speed=approach(bus.speed,desired,(desired<bus.speed?4:2)*dt);
  const step=Math.min(len,bus.speed*dt);bus.x+=dx/len*step;bus.z+=dz/len*step;bus.angle=Math.atan2(dx,-dz);bus.doorsOpen=false;return bus;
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
