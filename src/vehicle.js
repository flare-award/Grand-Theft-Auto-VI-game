import { approach, clamp } from './logic.js';

export const VEHICLE_STEP = 0.01;
export const vehicleDefaults = { wheelbase: 2.8, grip: 1.0, engine: 7.5, brake: 10, topSpeed: 32, reverseSpeed: 10 };

/** A low-speed bicycle model with world-space velocity, limited tire forces and smoothed controls.
 * Units are metres, seconds and radians. Step only with a fixed timestep.
 * Axis convention: yaw zero points towards negative Z; positive steering turns right.
 */
export function createVehicleState(x = 0, z = 0, yaw = 0) {
  return { x, z, vx: 0, vz: 0, yaw, yawRate: 0, speed: 0, steer: 0, throttle: 0, brake: 0, gear: 1, wheelAngle: 0 };
}
export function stepVehicle(s, input, dt = VEHICLE_STEP, surfaceGrip = 1, config = vehicleDefaults) {
  const fX = Math.sin(s.yaw), fZ = -Math.cos(s.yaw), rX = Math.cos(s.yaw), rZ = Math.sin(s.yaw);
  let forward = s.vx*fX + s.vz*fZ, lateral = s.vx*rX + s.vz*rZ;
  const gas = clamp(input.throttle || 0, 0, 1), requestedBrake = clamp(input.brake || 0, 0, 1);
  // Reverse is selected only after the car has almost stopped. Pressing the opposite pedal brakes first.
  let desiredGear = input.reverse ? -1 : 1;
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
  let acceleration = s.gear*engine - (Math.abs(forward)>.02 ? Math.sign(forward)*drag : 0);
  const brakeForce = Math.min(config.brake*s.brake + (input.handbrake ? 5 : 0), maxGrip);
  if (Math.abs(forward) > .02) acceleration -= Math.sign(forward)*brakeForce;
  let nextForward=forward+acceleration*dt;
  if (forward*nextForward<0 && (braking || input.handbrake || !gas)) nextForward=0;
  nextForward=clamp(nextForward,-config.reverseSpeed,config.topSpeed);
  const speed=Math.abs(nextForward);
  const maxAngle=.55/(1+speed/18); // physical front wheel angle decreases at speed
  s.wheelAngle=s.steer*maxAngle;
  const requestedYaw=nextForward/config.wheelbase*Math.tan(s.wheelAngle);
  const lateralLimit=maxGrip/Math.max(speed,1);
  const brakeSteerFactor=1-.3*s.brake;
  const targetYaw=clamp(requestedYaw,-lateralLimit,lateralLimit)*brakeSteerFactor;
  s.yawRate=approach(s.yawRate,targetYaw,(input.handbrake?1.5:3.8)*dt);
  if(speed<.08) s.yawRate=approach(s.yawRate,0,6*dt);
  const rotation=s.yawRate*dt;
  s.yaw += rotation;
  // Rotate the old world velocity into the new body frame before tire forces.
  // A lower-grip surface cannot instantly align velocity with the chassis.
  const rotatedForward=nextForward*Math.cos(rotation)+lateral*Math.sin(rotation);
  lateral=-nextForward*Math.sin(rotation)+lateral*Math.cos(rotation);
  lateral=approach(lateral,0,maxGrip*(input.handbrake?.35:1)*dt);
  const nfX=Math.sin(s.yaw),nfZ=-Math.cos(s.yaw),nrX=Math.cos(s.yaw),nrZ=Math.sin(s.yaw);
  s.vx=nfX*rotatedForward+nrX*lateral;s.vz=nfZ*rotatedForward+nrZ*lateral;
  s.x+=s.vx*dt;s.z+=s.vz*dt;s.speed=rotatedForward;
  return s;
}
