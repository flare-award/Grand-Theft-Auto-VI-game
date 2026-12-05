import { clamp } from './logic.js';
export function verticalLook(pitch, movement, sensitivity, inverted=false){
  return clamp(pitch-movement*.0007*clamp(sensitivity,1,10)*(inverted?-1:1),-.85,.6);
}
export function cameraFov(base, aiming=false){
  const value=clamp(Number.isFinite(base)?base:58,50,90);
  return aiming?Math.max(30,value*.78):value;
}
