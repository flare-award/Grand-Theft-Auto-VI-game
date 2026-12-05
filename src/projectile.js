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
