/** Every witness owns their report: interrupting one call must not affect another. */
export function beginWitnessCall(witness, level, delay) {
  if (witness.call > 0) {
    witness.callLevel = Math.max(witness.callLevel || 1, level);
    return false;
  }
  if (witness.reportCooldown > 0) return false;
  witness.call = Math.max(.001, delay);
  witness.callLevel = level;
  witness.reportCooldown = 30;
  return true;
}
export function interruptWitnessCall(witness) {
  witness.call = 0;
  witness.callLevel = 0;
}
export function stepWitnessCall(witness, dt) {
  if (!(witness.call > 0)) return 0;
  witness.call = Math.max(0, witness.call - dt);
  if (witness.call > 0) return 0;
  const level = witness.callLevel || 1;
  witness.callLevel = 0;
  return level;
}
