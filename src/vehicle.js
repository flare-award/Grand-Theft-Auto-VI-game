import { approach, clamp } from './logic.js';

export const VEHICLE_STEP = 0.01;
export const vehicleDefaults = { wheelbase: 2.8, grip: 1.0, engine: 7.5, brake: 10, topSpeed: 32, reverseSpeed: 10, halfWidth: 1.35, halfLength: 2.55 };

/** A low-speed bicycle model with world-space velocity, limited tire forces and smoothed controls.
 * Units are metres, seconds and radians. Step only with a fixed timestep.
 * Axis convention: yaw zero points towards negative Z; positive steering turns right.
 */
/** Longitudinal and lateral tyre forces share a finite friction circle. */
export function lateralGripBudget(maxGrip, longitudinalForce) {
  return Math.sqrt(Math.max(0,maxGrip*maxGrip-Math.min(maxGrip,Math.abs(longitudinalForce))**2));
}
export function createVehicleState(x = 0, z = 0, yaw = 0) {
  return { x, z, vx: 0, vz: 0, yaw, yawRate: 0, speed: 0, steer: 0, throttle: 0, brake: 0, gear: 1, wheelAngle: 0 };
}
export function stepVehicle(s, input, dt = VEHICLE_STEP, surfaceGrip = 1, config = vehicleDefaults) {
  const fX = Math.sin(s.yaw), fZ = -Math.cos(s.yaw), rX = Math.cos(s.yaw), rZ = Math.sin(s.yaw);
  let forward = s.vx*fX + s.vz*fZ, lateral = s.vx*rX + s.vz*rZ;
  const gas = clamp(input.throttle || 0, 0, 1), requestedBrake = clamp(input.brake || 0, 0, 1);
  // Reverse is selected only after the car has almost stopped. Pressing the opposite pedal brakes first.
  let desiredGear = gas > 0 ? (input.reverse ? -1 : 1) : s.gear;
  let braking = requestedBrake;
  if (desiredGear !== s.gear) {
    if (Math.abs(forward) < .4) s.gear = desiredGear;
    else braking = 1;
  }
  s.throttle = approach(s.throttle, desiredGear === s.gear ? gas : 0, 2.5*dt);
  s.brake = approach(s.brake, braking, 6*dt);
  s.steer = approach(s.steer, clamp(input.steer || 0, -1, 1), 2.8*dt);
  const grip = Math.max(.15, config.grip*surfaceGrip), maxGrip = grip*9.81;
  const limit = s.gear > 0 ? config.topSpeed : config.reverseSpeed;
  const engine = Math.min(maxGrip, config.engine*s.throttle*Math.max(.15,1-Math.abs(forward)/limit));
  const drag = .18 + .007*forward*forward;
  const brakeForce = Math.min(config.brake*s.brake + (input.handbrake ? 5 : 0), maxGrip);
  const signedBrake=Math.abs(forward)>.02?Math.sign(forward)*brakeForce:0;
  const longitudinal=clamp(s.gear*engine-signedBrake,-maxGrip,maxGrip);
  const acceleration=longitudinal-(Math.abs(forward)>.02?Math.sign(forward)*drag:0);
  // Steering assistance is independent of full-throttle acceleration: otherwise
  // the friction circle can remove all cornering grip while W is held.
  const sideGrip=maxGrip;
  let nextForward=forward+acceleration*dt;
  if (forward*nextForward<0 && (braking || input.handbrake || !gas)) nextForward=0;
  // If the vehicle is already above a newly reduced limit (e.g. a puncture),
  // decelerate instead of abruptly discarding speed in one simulation step.
  if(nextForward>config.topSpeed)nextForward=Math.max(config.topSpeed,nextForward-2*dt);
  else if(nextForward< -config.reverseSpeed)nextForward=Math.min(-config.reverseSpeed,nextForward+2*dt);
  const speed=Math.abs(nextForward);
  const maxAngle=.4/(1+speed/15); // physical front wheel angle decreases at speed
  s.wheelAngle=s.steer*maxAngle;
  const requestedYaw=nextForward/config.wheelbase*Math.tan(s.wheelAngle);
  const lateralLimit=Math.min(.85,sideGrip/Math.max(speed,1));
  const brakeSteerFactor=1-.3*s.brake;
  const targetYaw=clamp(requestedYaw,-lateralLimit,lateralLimit)*brakeSteerFactor;
  s.yawRate=approach(s.yawRate,targetYaw,(input.handbrake?2:5)*dt);
  if(speed<.08) s.yawRate=approach(s.yawRate,0,6*dt);
  const rotation=s.yawRate*dt;
  s.yaw += rotation;
  // Rotate the old world velocity into the new body frame before tire forces.
  // A lower-grip surface cannot instantly align velocity with the chassis.
  const rotatedForward=nextForward*Math.cos(rotation)+lateral*Math.sin(rotation);
  lateral=-nextForward*Math.sin(rotation)+lateral*Math.cos(rotation);
  // Arcade-stable traction: follow the nose during ordinary turns, while a
  // handbrake or poor surface permits some slip. Avoid a 90-degree drift
  // when accelerating and steering at the same time.
  const alignment=(input.handbrake?1.8:10)*Math.max(.35,Math.min(1,grip));
  lateral*=Math.exp(-alignment*dt);
  const nfX=Math.sin(s.yaw),nfZ=-Math.cos(s.yaw),nrX=Math.cos(s.yaw),nrZ=Math.sin(s.yaw);
  s.vx=nfX*rotatedForward+nrX*lateral;s.vz=nfZ*rotatedForward+nrZ*lateral;
  s.x+=s.vx*dt;s.z+=s.vz*dt;s.speed=rotatedForward;
  return s;
}

// Different vehicle classes retain the same fixed-step solver but have distinct handling.
export const VEHICLE_PROFILES = Object.freeze({
  sedan: { ...vehicleDefaults, label: 'СЕДАН', health: 200 },
  sport: { ...vehicleDefaults, label: 'СПОРТКАР', health: 170, wheelbase: 2.5, grip: 1.08, engine: 10, topSpeed: 38 },
  suv: { ...vehicleDefaults, label: 'ВНЕДОРОЖНИК', health: 260, wheelbase: 3.1, grip: .94, engine: 6.4, topSpeed: 27 },
  scooter: { ...vehicleDefaults, label: 'САМОКАТ', health: 100, wheelbase: 1.25, engine: 3.8, topSpeed: 8.5, reverseSpeed: 2.5, halfWidth: .4, halfLength: .85 },
  bus: { ...vehicleDefaults, label: 'АВТОБУС', health: 250, wheelbase: 4.5, grip: .85, engine: 4.5, topSpeed: 20, halfWidth: 1.55, halfLength: 4 }
});
export const WHEEL_IDS = ['front-left','rear-left','front-right','rear-right'];

/** Punctures are idempotent: repeated hits on one tyre are not additional flat tyres. */
export function punctureTyre(vehicle, id) {
  if (!WHEEL_IDS.includes(id)) return false;
  vehicle.punctures ||= {};
  if (vehicle.punctures[id]) return false;
  vehicle.punctures[id] = true;
  vehicle.tireDamaged = true;
  return true;
}

export function damagedHandling(profile, punctures = {}) {
  const count = WHEEL_IDS.filter(id => punctures[id]).length;
  const left = Number(!!punctures['front-left']) + Number(!!punctures['rear-left']);
  const right = Number(!!punctures['front-right']) + Number(!!punctures['rear-right']);
  return { config: { ...profile, topSpeed: profile.topSpeed * Math.max(.35, 1 - .18 * count) },
    grip: Math.max(.4, 1 - .15 * count), pull: profile.label==='САМОКАТ'?0:(right - left) * .12 };
}

/** Closing speed along the line between cars, not absolute speed over the ground. */
export function closingSpeed(velocity, otherVelocity, separation) {
  const length = Math.hypot(separation.x, separation.z);
  if (length < 1e-6) return Math.hypot(velocity.x - otherVelocity.x, velocity.z - otherVelocity.z);
  return Math.max(0, -((velocity.x-otherVelocity.x)*separation.x+(velocity.z-otherVelocity.z)*separation.z)/length);
}
