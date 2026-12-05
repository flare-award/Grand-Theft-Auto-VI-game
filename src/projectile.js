/** Return the first fraction on a segment that intersects an axis-aligned 3D box. */
export function segmentBoxFraction(start, end, bounds) {
  let enter=0,exit=1;
  for(const axis of ['x','y','z']){
    const origin=start[axis], delta=end[axis]-origin;
    if(Math.abs(delta)<1e-10){if(origin<bounds.min[axis]||origin>bounds.max[axis])return null;continue;}
    let a=(bounds.min[axis]-origin)/delta,b=(bounds.max[axis]-origin)/delta;
    if(a>b)[a,b]=[b,a];enter=Math.max(enter,a);exit=Math.min(exit,b);
    if(enter>exit)return null;
  }
  return enter;
}

/** Eight discrete pellets use one shell; total body damage is distributed across them. */
export function shotgunSpread(random=Math.random){
  const radius=.035*Math.sqrt(random()),angle=random()*Math.PI*2;
  return {horizontal:radius*Math.cos(angle),vertical:radius*Math.sin(angle)};
}

/** Start the sight ray at the muzzle's forward plane so a third-person camera cannot aim behind the shooter. */
export function cameraSightSegment(camera,origin,direction,range){
  const projection=Math.max(0,(origin.x-camera.x)*direction.x+(origin.y-camera.y)*direction.y+(origin.z-camera.z)*direction.z);
  const start={x:camera.x+direction.x*projection,y:camera.y+direction.y*projection,z:camera.z+direction.z*projection};
  const length=range+Math.hypot(start.x-origin.x,start.y-origin.y,start.z-origin.z);
  return {start,end:{x:start.x+direction.x*length,y:start.y+direction.y*length,z:start.z+direction.z*length},length};
}

/** Point the real muzzle ray towards the sight point; its collision path remains independent of the camera. */
export function muzzleDirection(origin,aim,fallback){
  const x=aim.x-origin.x,y=aim.y-origin.y,z=aim.z-origin.z,length=Math.hypot(x,y,z);
  return length>1e-9?{x:x/length,y:y/length,z:z/length}:{x:fallback.x,y:fallback.y,z:fallback.z};
}

/** Distance travelled this frame, bounded by the remaining weapon range. */
export function projectileTravel(remaining,speed,dt){
  return Math.min(Math.max(0,remaining),Math.max(0,speed)*Math.max(0,dt));
}

/** Express a projectile segment in the target's end-of-frame translation frame.
 * frameFraction is the portion of the frame that the projectile is still travelling. */
export function relativeProjectileSegment(start,end,displacement,frameFraction=1){
  const remainder=1-Math.max(0,Math.min(1,frameFraction));
  const point=(p,scale)=>({x:p.x+displacement.x*scale,y:p.y+displacement.y*scale,z:p.z+displacement.z*scale});
  return {start:point(start,1),end:point(end,remainder)};
}
