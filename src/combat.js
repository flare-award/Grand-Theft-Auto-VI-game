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

/** A swing has one contact instant even if a frame crosses it or spans the whole animation. */
export function createMeleeSwing(kind,yaw,origin){
  const bat=kind==='bat';
  return {kind,yaw,origin:{x:origin.x,y:origin.y,z:origin.z},elapsed:0,contact:bat?.22:.14,duration:bat?.5:.36,resolved:false};
}
/** Hostile pedestrians telegraph their strike longer than the player's punch. */
export function createHostileSwing(yaw,origin){
  const swing=createMeleeSwing('hands',yaw,origin);swing.contact=.45;swing.duration=.7;return swing;
}
export function stepMeleeSwing(swing,dt){
  const before=swing.elapsed;swing.elapsed=Math.min(swing.duration,before+Math.max(0,dt));
  const impact=!swing.resolved&&swing.elapsed>=swing.contact;
  if(impact)swing.resolved=true;
  return {impact,finished:swing.elapsed>=swing.duration};
}
/** Peak of the wind-up/return pose coincides with the contact instant. */
export function meleeSwingPose(swing){
  const t=Math.max(0,Math.min(swing.duration,swing.elapsed));
  return t<=swing.contact?Math.sin(Math.PI/2*t/swing.contact):Math.cos(Math.PI/2*(t-swing.contact)/(swing.duration-swing.contact));
}

/** Transfer only available reserve ammunition into a magazine. */
export function refillMagazine(ammo, capacity) {
  const loaded=Math.max(0,Math.min(Math.max(0,capacity-ammo.clip),Math.max(0,ammo.reserve)));
  ammo.clip+=loaded;ammo.reserve-=loaded;return loaded;
}

/** Swept, oriented vehicle footprint against a pedestrian's position, over one physics step. */
export function sweptPedestrianImpact(start, end, yaw, footprint, pedestrian, radius=.4){
  if(Math.abs((pedestrian.y??0)-(start.y??0))>2.5)return false;
  const sin=Math.sin(yaw),cos=Math.cos(yaw);
  const local=vehicle=>{const x=pedestrian.x-vehicle.x,z=pedestrian.z-vehicle.z;return {x:x*cos+z*sin,z:-x*sin+z*cos};};
  const a=local(start),b=local(end);let enter=0,exit=1;
  for(const [axis,half] of [['x',footprint.halfWidth+radius],['z',footprint.halfLength+radius]]){
    const d=b[axis]-a[axis];if(Math.abs(d)<1e-9){if(Math.abs(a[axis])>half)return false;continue;}
    let t1=(-half-a[axis])/d,t2=(half-a[axis])/d;if(t1>t2)[t1,t2]=[t2,t1];enter=Math.max(enter,t1);exit=Math.min(exit,t2);if(enter>exit)return false;
  }
  return true;
}

/** Radial damage is bounded in three dimensions, not just on the map. */
export function withinBlastRadius(origin, target, radius){
  return Math.hypot(target.x-origin.x,(target.y??0)-(origin.y??0),target.z-origin.z)<radius;
}

/** A delayed projectile cannot hit an actor who moved away from its impact point. */
export function projectileStillHitsActor(impact,position,fallen=false){
  const height=impact.y-(position.y??0);
  return height>=(fallen?-1.2:-.3)&&height<=(fallen?1.8:2.3)&&Math.hypot(impact.x-position.x,impact.z-position.z)<2;
}

/** Group near-simultaneous pellet and burst impacts for knockdown thresholds. */
export function recordRecentImpact(actor,amount){
  if(!Number.isFinite(amount)||amount<=0)return actor.recentImpact||0;
  if(!(actor.impactWindow>0))actor.recentImpact=0;
  actor.recentImpact=(actor.recentImpact||0)+amount;actor.impactWindow=.35;return actor.recentImpact;
}
export function decayRecentImpact(actor,dt){
  actor.impactWindow=Math.max(0,(actor.impactWindow||0)-Math.max(0,dt));
  if(actor.impactWindow===0)actor.recentImpact=0;
}
