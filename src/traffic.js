import { approach } from './logic.js';

export const SIGNAL_PERIOD = 12;
export const ROAD_GRID = 45;
export const ALL_RED = 2;
export const PEDESTRIAN_SPEED = 2;
export function isGreen(vertical, time) {
  const t=Math.max(0,time),phase=Math.floor(t/SIGNAL_PERIOD);
  return (phase % 2 === 0) === vertical && t % SIGNAL_PERIOD < SIGNAL_PERIOD-ALL_RED;
}
/** Only start crossing when there is time to clear the road before the light changes. */
export function pedestrianMayEnter(vertical, time) {
  return isGreen(vertical,time) && time % SIGNAL_PERIOD <= SIGNAL_PERIOD-ALL_RED-16/PEDESTRIAN_SPEED;
}
/** Distance to the next stop line. After passing it, this refers to the following junction. */
export function stopLineDistance(coordinate, direction, offset = 9) {
  const forward = coordinate * Math.sign(direction || 1);
  const intersection = Math.ceil((forward + offset - 1e-8) / ROAD_GRID) * ROAD_GRID;
  return Math.max(0, intersection - offset - forward);
}
/** Desired stopping gap to the red light; once past the line, clear the junction. */
export function signalStopDistance(position, forward, time, offset = 9) {
  const vertical = Math.abs(forward.z) > Math.abs(forward.x);
  if (isGreen(vertical, time)) return Infinity;
  return stopLineDistance(vertical ? position.z : position.x, vertical ? forward.z : forward.x, offset);
}
/** Distance to an object ahead within the lane, with a configurable safety margin. */
export function obstacleGap(position, forward, obstacle, width, margin) {
  const x = obstacle.x - position.x, z = obstacle.z - position.z;
  const ahead = x * forward.x + z * forward.z;
  const side = Math.abs(x * forward.z - z * forward.x);
  return ahead > 0 && side < width ? Math.max(0, ahead - margin) : Infinity;
}
/** Velocity and distance for traffic, bounded by the closest signal or obstacle. */
export function stepTrafficSpeed(speed, cruise, dt, gap = Infinity, acceleration = 2, braking = 7) {
  const distance = Math.max(0, gap);
  const desired = Math.min(cruise, Math.sqrt(2 * braking * distance));
  const next = approach(speed, desired, (desired < speed ? braking : acceleration) * dt);
  const movement = Math.min(distance, Math.max(0, (speed + next) * .5 * dt));
  return { speed: movement >= distance && Number.isFinite(distance) ? 0 : next, movement };
}
/** Red lights stop pedestrians before the road; those already on it continue across. */
export function pedestrianDistance(coordinate, direction, distance, green) {
  return green ? distance : Math.min(distance, stopLineDistance(coordinate, direction, 8));
}

/** Yield at the line if a perpendicular vehicle is still clearing the junction. */
export function occupiedJunctionGap(position,forward,vehicles,offset=9){
  const vertical=Math.abs(forward.z)>Math.abs(forward.x),coord=vertical?position.z:position.x;
  const direction=vertical?forward.z:forward.x,dist=stopLineDistance(coord,direction,offset);
  if(dist>25)return Infinity;
  const center=coord+Math.sign(direction||1)*(dist+offset);
  for(const vehicle of vehicles){
    const p=vehicle.position,f=vehicle.forward;if(!p||!f||Math.abs((p.y??0)-(position.y??0))>=3)continue;
    if((Math.abs(f.z)>Math.abs(f.x))===vertical)continue;
    if(Math.abs(p.x-(vertical?Math.round(position.x/ROAD_GRID)*ROAD_GRID:center))<8&&
       Math.abs(p.z-(vertical?center:Math.round(position.z/ROAD_GRID)*ROAD_GRID))<8)return dist;
  }
  return Infinity;
}
