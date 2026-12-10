/** Every witness owns their report: interrupting one call must not affect another. */
export function beginWitnessCall(witness, level, delay, location = null) {
  const rememberLocation=()=>{if(location)witness.callLocation={x:location.x,y:location.y??0,z:location.z};};
  if (witness.call > 0) {
    witness.callLevel = Math.max(witness.callLevel || 1, level);
    rememberLocation();
    return false;
  }
  if (witness.reportCooldown > 0) return false;
  witness.call = Math.max(.001, delay);
  witness.callLevel = level;
  rememberLocation();
  witness.reportCooldown = 30;
  return true;
}
export function interruptWitnessCall(witness) {
  witness.call = 0;
  witness.callLevel = 0;
  witness.callLocation = null;
  witness.callTarget = null;
}
export function stepWitnessCall(witness, dt) {
  if (!(witness.call > 0)) return 0;
  witness.call = Math.max(0, witness.call - dt);
  if (witness.call > 0) return 0;
  const level = witness.callLevel || 1;
  witness.callLevel = 0;
  witness.callLocation = null;
  witness.callTarget = null;
  return level;
}
