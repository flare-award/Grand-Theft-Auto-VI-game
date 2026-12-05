/** Lightweight hit-zone and range scaling for firearm impacts. */
export function damageAtImpact(base, zone, distance, range){
  const multiplier=zone==='head'?1.8:zone==='limb'?.7:1;
  const falloff=1-.35*Math.min(1,Math.max(0,distance)/Math.max(1,range));
  return Math.max(1,base*multiplier*falloff);
}
