// A single personal vehicle can be registered by parking in the marked bay.
export const GARAGE = Object.freeze({x:67.5,z:-22.5});
export function inGarageBay(p){return !!p&&Math.abs(p.x-GARAGE.x)<4.5&&Math.abs(p.z-GARAGE.z)<4.5&&Math.abs(p.y||0)<2;}
export function garageDoorTarget(position,registering=false){return registering?0:position&&Math.hypot(position.x-GARAGE.x,position.z-(GARAGE.z+10))<15?1:0;}
