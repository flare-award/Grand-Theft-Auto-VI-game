/** 2D oriented vehicle footprints. Coordinates and sizes are metres. */
export function vehicleFootprint(position, yaw, halfWidth = 1.35, halfLength = 2.55) {
  return { x:position.x, z:position.z, halfWidth, halfLength,
    right:{x:Math.cos(yaw),z:Math.sin(yaw)}, forward:{x:Math.sin(yaw),z:-Math.cos(yaw)} };
}
export function obstacleFootprint(obstacle) {
  return {x:obstacle.x,z:obstacle.z,halfWidth:obstacle.hw,halfLength:obstacle.hd,
    right:{x:1,z:0},forward:{x:0,z:1}};
}

/** Separating axis test; normal points from b towards a. Touching alone is not penetration. */
export function footprintContact(a,b) {
  const dx=a.x-b.x,dz=a.z-b.z;
  const radiusA=Math.hypot(a.halfWidth,a.halfLength),radiusB=Math.hypot(b.halfWidth,b.halfLength);
  if(dx*dx+dz*dz>=(radiusA+radiusB)**2)return null;
  let depth=Infinity,normal=null;
  for(const axis of [a.right,a.forward,b.right,b.forward]){
    const projection=dx*axis.x+dz*axis.z;
    const radius=(shape)=>shape.halfWidth*Math.abs(shape.right.x*axis.x+shape.right.z*axis.z)+shape.halfLength*Math.abs(shape.forward.x*axis.x+shape.forward.z*axis.z);
    const overlap=radius(a)+radius(b)-Math.abs(projection);
    if(overlap<=0)return null;
    if(overlap<depth){depth=overlap;const sign=projection<0?-1:1;normal={x:axis.x*sign,z:axis.z*sign};}
  }
  return {depth,normal};
}

/** Remove only incoming relative normal velocity; tangential velocity can slide along cover. */
export function collisionResponse(velocity,otherVelocity,normal,restitution=.1) {
  const relative=(velocity.x-otherVelocity.x)*normal.x+(velocity.z-otherVelocity.z)*normal.z;
  const impact=Math.max(0,-relative), impulse=impact*(1+restitution);
  return {impact, x:velocity.x+normal.x*impulse, z:velocity.z+normal.z*impulse};
}
