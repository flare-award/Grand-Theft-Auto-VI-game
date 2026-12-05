/** Lightweight hit-zone and range scaling for firearm impacts. */
export function damageAtImpact(base, zone, distance, range){
  const multiplier=zone==='head'?1.8:zone==='limb'?.7:1;
  const falloff=1-.35*Math.min(1,Math.max(0,distance)/Math.max(1,range));
  return Math.max(1,base*multiplier*falloff);
}

/** Recoil away from the side from which a hit arrived, in character-local coordinates. */
export function hitDirection(position, source, yaw=0) {
  const dx=(source?.x??position.x)-position.x,dz=(source?.z??position.z)-position.z;
  return dx*Math.cos(yaw)+dz*Math.sin(yaw)>=0?-1:1;
}
export function hitReactionAngle(remaining, direction, duration=.35) {
  const fraction=Math.max(0,Math.min(1,remaining/duration));
  return direction*.3*Math.sin(Math.PI*fraction);
}

/** Nearest visible target in front of the player, bounded by range and height. */
export function selectMeleeTarget(origin,forward,actors,range,isBlocked=()=>false) {
  let selected=null,best=Infinity;const directionLength=Math.hypot(forward.x,forward.z)||1;
  for(const actor of actors){
    const p=actor.mesh.position,dx=p.x-origin.x,dz=p.z-origin.z,distance=Math.hypot(dx,dz);
    if(distance<1e-6||distance>range||distance>=best||Math.abs((p.y||0)-(origin.y||0))>2)continue;
    if((dx*forward.x+dz*forward.z)/(distance*directionLength)<Math.cos(Math.PI/3)||isBlocked(origin,p))continue;
    selected=actor;best=distance;
  }
  return selected;
}

/** Transfer only available reserve ammunition into a magazine. */
export function refillMagazine(ammo, capacity) {
  const loaded=Math.max(0,Math.min(Math.max(0,capacity-ammo.clip),Math.max(0,ammo.reserve)));
  ammo.clip+=loaded;ammo.reserve-=loaded;return loaded;
}
