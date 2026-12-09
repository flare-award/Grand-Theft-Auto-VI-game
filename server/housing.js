// The current city contains one apartment building and a shared interior.
// All players' apartment markers therefore refer to this same actual entrance.
export const APARTMENT_DOOR=Object.freeze({x:-22.5,z:-9.5});

// Four distinct arrival points in the existing shared apartment interior.
export const APARTMENT_SPAWNS=Object.freeze([{x:1097,z:4},{x:1099,z:4},{x:1101,z:4},{x:1103,z:4}].map(p=>Object.freeze({...p,y:0,yaw:0})));
