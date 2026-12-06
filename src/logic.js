export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function nextWanted(current, amount = 1) { return clamp(current + amount, 0, 5); }
export function approach(value, target, delta) {
  return value < target ? Math.min(value + delta, target) : Math.max(value - delta, target);
}
// Speed is signed: W accelerates forward, S brakes first and only then reverses.
// Releasing both pedals coasts; space is a stronger handbrake.
export function speedStep(speed, throttle, dt, handbrake = false) {
  dt = clamp(dt, 0, .1);
  if (handbrake) return approach(speed, 0, 22 * dt);
  if (throttle > 0) return clamp(approach(speed, 30, (speed < 0 ? 15 : 7) * dt), -12, 30);
  if (throttle < 0) return clamp(approach(speed, -12, (speed > 0 ? 15 : 5) * dt), -12, 30);
  return approach(speed, 0, (0.8 + Math.abs(speed) * .08) * dt);
}
export function steerStep(steering, input, dt) { return approach(steering, clamp(input, -1, 1), 3 * clamp(dt, 0, .1)); }
export function turnRate(speed, steering, handbrake = false) {
  // Positive steering turns right; reversing naturally inverts steering.
  const grip = handbrake ? 1.3 : 1;
  return steering * clamp(speed / 8, -1, 1) * (0.65 / (1 + Math.abs(speed) / 35)) * grip;
}
export function staminaStep(value, sprinting, dt) { return clamp(value + (sprinting ? -19 : 13) * dt, 0, 100); }
export function jumpStep(y, velocity, dt) {
  if (y <= 0 && velocity <= 0) return { y: 0, velocity: 0 };
  const next = y + velocity * dt;
  return next <= 0 && velocity < 0 ? { y: 0, velocity: 0 } : { y: next, velocity: velocity - 18 * dt };
}
export const checkpoints = [
  { x: 0, z: -135, name: 'Оушен-драйв' },
  { x: 135, z: -135, name: 'Арт-деко' },
  { x: 135, z: 0, name: 'Неоновый квартал' },
  { x: 0, z: 135, name: 'Пальмовая авеню' },
  { x: -135, z: 0, name: 'Закатный бульвар' }
];
// Approximate Manhattan routing on the 45-unit street grid, not a straight line through blocks.
export function snapRoad(point) {
  const x=Math.round(point.x/45)*45, z=Math.round(point.z/45)*45;
  return Math.abs(point.x-x)<=Math.abs(point.z-z)?{x,z:point.z,vertical:true}:{x:point.x,z,vertical:false};
}
export function streetRoute(start, end) {
  const startIsland=start.x>=400,endIsland=end.x>=400;
  if(startIsland!==endIsland){const near=startIsland?{x:405,z:0}:{x:225,z:0},far=startIsland?{x:225,z:0}:{x:405,z:0};return [...streetRouteLocal(start,near),far,...streetRouteLocal(far,end).slice(1)];}
  return streetRouteLocal(start,end);
}
function streetRouteLocal(start,end) {
  const a=snapRoad(start), b=snapRoad(end); let via;
  if(a.vertical&&b.vertical){const z=Math.round(a.z/45)*45;via=[{x:a.x,z},{x:b.x,z}];}
  else if(!a.vertical&&!b.vertical){const x=Math.round(a.x/45)*45;via=[{x,z:a.z},{x,z:b.z}];}
  else if(a.vertical)via=[{x:a.x,z:b.z}];
  else via=[{x:b.x,z:a.z}];
  return [start,a,...via,b,end];
}
