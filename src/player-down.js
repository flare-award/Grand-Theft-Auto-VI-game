/** A temporary loss of control after a heavy hit, or before the hospital transition. */
export const PLAYER_DOWN_DURATION = 7;
export const PLAYER_STAGGER_DURATION = 1.6;
export function createPlayerDown(fatal=true) { return { fatal, remaining: fatal?PLAYER_DOWN_DURATION:PLAYER_STAGGER_DURATION }; }
export function stepPlayerDown(state, dt) {
  const elapsed=Number.isFinite(dt)?Math.max(0,dt):0;
  state.remaining=Math.max(0,state.remaining-elapsed);
  return state.remaining<=1e-9;
}
