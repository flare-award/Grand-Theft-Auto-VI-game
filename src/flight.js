import { approach } from './logic.js';

// Height of the roof underneath a point; building dimensions are collision extents.
export function roofHeight(obstacles, x, z) {
  let roof = 0;
  for (const building of obstacles) {
    if (Math.abs(x-building.x) < building.hw && Math.abs(z-building.z) < building.hd)
      roof = Math.max(roof, (building.height ?? 8) + .85);
  }
  return roof;
}

/** Prevent a helicopter descending through a roof without snapping up from below it. */
export function helicopterLandingHeight(obstacles,x,z,previousY,nextY){
  const roof=roofHeight(obstacles,x,z);
  return roof>0&&previousY>=roof-.02&&nextY<roof?roof:Math.max(0,nextY);
}

/** Advance a falling player in metres/seconds. A canopy slows, but does not instantly stop, a fall. */
export function stepFall(fall, dt, surface) {
  const previousY = fall.y;
  fall.velocity = fall.deployed
    ? approach(fall.velocity, -4.5, 12 * dt)
    : Math.max(-48, fall.velocity - 18 * dt);
  fall.y += fall.velocity * dt;
  if (surface <= previousY + .01 && fall.y <= surface) {
    const impact = Math.max(0, -fall.velocity);
    fall.y = surface;
    return { landed: true, impact };
  }
  return { landed: false, impact: 0 };
}
