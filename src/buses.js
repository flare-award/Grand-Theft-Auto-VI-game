import { stepTrafficSpeed } from './traffic.js';
// Stops are on straight road segments; corners are waypoints, not 20-second stops.
function loop(left,right,top,bottom) {
  const middleX=(left+right)/2+22.5,middleZ=(top+bottom)/2+22.5;
  // Right-hand lanes, not the centre of the street: east/south/west/north.
  return [{x:middleX,z:top+3,stop:true},{x:right-3,z:top+3,stop:false},
    {x:right-3,z:middleZ,stop:true},{x:right-3,z:bottom-3,stop:false},
    {x:middleX,z:bottom-3,stop:true},{x:left+3,z:bottom-3,stop:false},
    {x:left+3,z:middleZ,stop:true},{x:left+3,z:top+3,stop:false}];
}
export const BUS_ROUTES=[loop(-90,90,-90,90),loop(-135,45,-45,135),loop(-45,135,-135,45)];
export const BUS_DWELL=20, DOOR_TIME=1.5;
export const BUS_SEATS=[[1197,-5],[1203,0],[1197,5],[1203,-5],[1197,0],[1203,5]];
export const STOP_NAMES=[
  ['Северный бульвар','Восточная площадь','Южный парк','Западный квартал'],
  ['Старый город','Центральная площадь','Южный бульвар','Западный парк'],
  ['Северная аллея','Восточный квартал','Городской парк','Музейный район']
];
export function nextBusStop(route,target){
  for(let i=0;i<route.length;i++){const index=(target+i)%route.length;if(route[index].stop!==false)return index;}
  return -1;
}
export function busStopName(routeIndex,waypointIndex){return STOP_NAMES[routeIndex]?.[Math.floor(waypointIndex/2)]||`Остановка ${Math.floor(waypointIndex/2)+1}`;}
/** Distance along remaining route segments to the next scheduled stop. */
export function distanceToNextStop(bus,route){
  let x=bus.x,z=bus.z,total=0;
  for(let i=0;i<route.length;i++){const point=route[(bus.target+i)%route.length];total+=Math.hypot(point.x-x,point.z-z);if(point.stop!==false)return total;x=point.x;z=point.z;}
  return Infinity;
}
export function createBusMotion(route){const a=route[0],b=route[1];return {x:a.x,z:a.z,target:1,dwell:BUS_DWELL,speed:0,doorsOpen:true,doorProgress:1,initialStop:true,angle:Math.atan2(b.x-a.x,-(b.z-a.z))};}
export function stepBus(bus,route,dt,hold=false,gap=Infinity){
  if(bus.dwell>0){bus.dwell=Math.max(0,bus.dwell-Math.max(0,dt));bus.speed=0;const opening=bus.initialStop?1:Math.min(1,(BUS_DWELL-bus.dwell)/DOOR_TIME);bus.doorProgress=Math.max(0,Math.min(opening,bus.dwell/DOOR_TIME));bus.doorsOpen=bus.doorProgress>=.999;return bus;}
  const target=route[bus.target],dx=target.x-bus.x,dz=target.z-bus.z,len=Math.hypot(dx,dz);
  if(len<.05){bus.x=target.x;bus.z=target.z;bus.target=(bus.target+1)%route.length;
    bus.speed=0;if(target.stop!==false){bus.dwell=BUS_DWELL;bus.speed=0;bus.doorProgress=0;bus.initialStop=false;bus.doorsOpen=false;}else bus.doorsOpen=false;
    return bus;}
  const desiredAngle=Math.atan2(dx,-dz),turn=Math.atan2(Math.sin(desiredAngle-bus.angle),Math.cos(desiredAngle-bus.angle));
  // Complete the change of heading before accelerating into a new street.
  // Previously the bus slid sideways after each corner while the mesh caught up.
  if(Math.abs(turn)>.15){bus.angle+=Math.max(-2.5*dt,Math.min(2.5*dt,turn));bus.speed=0;bus.doorProgress=0;bus.doorsOpen=false;return bus;}
  bus.angle=desiredAngle;
  const step=stepTrafficSpeed(bus.speed,hold?0:9,dt,Math.min(len,gap),2,5);
  bus.speed=step.speed;const travel=Math.min(len,step.movement);bus.x+=dx/len*travel;bus.z+=dz/len*travel;
  bus.doorProgress=0;bus.doorsOpen=false;return bus;
}

// A short timing challenge for asking an occupied passenger to give up a seat.
export const SEAT_CYCLE = 1.5;
export function createSeatChallenge() { return { elapsed: 0, duration: 7 }; }
export function seatChallengePhase(challenge) { return (challenge.elapsed % SEAT_CYCLE) / SEAT_CYCLE; }
export function seatChallengeSuccess(challenge) {
  const phase=seatChallengePhase(challenge);
  return challenge.elapsed < challenge.duration && phase >= .36 && phase <= .64;
}

export function createFareState(paid){return {paid,remaining:5,warned:false,reported:false};}
/** The conductor must be able to approach; a warning gives the player time to pay. */
export function stepFare(state,dt,conductorPresent){
  if(!state||state.paid||state.reported||!conductorPresent)return null;
  state.remaining=Math.max(0,state.remaining-Math.max(0,dt));
  if(state.remaining>0)return null;
  if(!state.warned){state.warned=true;state.remaining=8;return 'warn';}
  state.reported=true;return 'report';
}
export function payFare(state,money){
  if(!state||state.paid||state.reported||money<10)return false;
  state.paid=true;return true;
}
