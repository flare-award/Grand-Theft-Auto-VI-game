// Four entrances share a building template, while each slot is a distinct
// network instance. A visitor may enter another player's door.
export const APARTMENT_DOORS=Object.freeze([
 {x:-22.5,z:-9.5}, {x:-67.5,z:9.5}, {x:22.5,z:-9.5}, {x:67.5,z:-9.5}
].map(p=>Object.freeze(p)));
export const APARTMENT_DOOR=APARTMENT_DOORS[0];
export const APARTMENT_SPAWNS=Object.freeze([{x:1097,z:4},{x:1099,z:4},{x:1101,z:4},{x:1103,z:4}].map(p=>Object.freeze({...p,y:0,yaw:0})));
