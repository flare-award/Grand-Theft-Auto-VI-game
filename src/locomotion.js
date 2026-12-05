import { clamp } from './logic.js';

/** Frame-independent gait state for the player. Phase advances only when moving. */
export function createLocomotion() { return { phase:0, blend:0, run:0 }; }
export function stepLocomotion(state, { speed=0, crouched=false, airborne=false, water=false, running=false, direction=1 } = {}, dt=0) {
  dt=clamp(dt,0,.1);speed=Math.max(0,Number.isFinite(speed)?speed:0);
  const blendTarget=airborne?0:clamp(speed/3,0,1);
  const runTarget=crouched||water||airborne?0:running&&speed>.1?1:clamp((speed-5)/4,0,1);
  const mix=1-Math.exp(-dt*8);
  state.blend+=(blendTarget-state.blend)*mix;
  state.run+=(runTarget-state.run)*mix;
  state.phase=(state.phase+speed*dt*(water?1.4:1.8)*(direction<0?-1:1))%(Math.PI*2);
  const stride=Math.sin(state.phase)*state.blend*(.52+.25*state.run)*(crouched?.65:1);
  return { leftLeg:stride,rightLeg:-stride,leftArm:-stride*(.65+.2*state.run),rightArm:stride*(.65+.2*state.run),
    lean:state.run*state.blend*.1+(crouched?state.blend*.06:0) };
}
