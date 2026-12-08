/** True if the interior of a line segment intersects a circular piece of cover. */
export function segmentHitsCircle(a, b, center, radius) {
  const dx=b.x-a.x, dz=b.z-a.z, length=dx*dx+dz*dz;
  if (length === 0) return false;
  const t=((center.x-a.x)*dx+(center.z-a.z)*dz)/length;
  if(t<=0 || t>=1) return false;
  return Math.hypot(a.x+t*dx-center.x, a.z+t*dz-center.z)<radius;
}

/** A small A* road/sidewalk search for foot officers. It uses 9 m cells aligned to the street grid. */
export function findFootRoute(start,end,isBlocked,options={}) {
  const {spacing=9,minX=-198,maxX=558,minZ=-198,maxZ=198}=options;
  const snap=p=>({x:Math.round(p.x/spacing)*spacing,z:Math.round(p.z/spacing)*spacing});
  const nearest=p=>{const s=snap(p);let best=null,bestDistance=Infinity;for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++){const x=s.x+dx*spacing,z=s.z+dz*spacing,d=Math.hypot(p.x-x,p.z-z);if(x>=minX&&x<=maxX&&z>=minZ&&z<=maxZ&&d<bestDistance&&!isBlocked(x,z)){best={x,z};bestDistance=d;}}return best;};
  const first=nearest(start),goal=nearest(end);if(!first||!goal)return [];
  const key=(x,z)=>`${x},${z}`, estimate=(x,z)=>Math.hypot(goal.x-x,goal.z-z);
  const open=[], best=new Map([[key(first.x,first.z),0]]), parents=new Map();let sequence=0;
  // A binary heap avoids quadratic scans when an officer has to search a whole district.
  const less=(a,b)=>a.f<b.f||(a.f===b.f&&a.order<b.order);
  const push=node=>{node.order=sequence++;open.push(node);let i=open.length-1;while(i){const p=(i-1)>>1;if(!less(open[i],open[p]))break;[open[i],open[p]]=[open[p],open[i]];i=p;}};
  const pop=()=>{const first=open[0],last=open.pop();if(open.length){open[0]=last;let i=0;for(;;){let n=i,l=i*2+1,r=l+1;if(l<open.length&&less(open[l],open[n]))n=l;if(r<open.length&&less(open[r],open[n]))n=r;if(n===i)break;[open[i],open[n]]=[open[n],open[i]];i=n;}}return first;};
  push({...first,g:0,f:estimate(first.x,first.z)});
  const visited=new Set();let current;
  while(open.length && visited.size<5000){
    current=pop();const k=key(current.x,current.z);if(visited.has(k))continue;visited.add(k);
    if(current.x===goal.x&&current.z===goal.z){const path=[];while(current){path.push({x:current.x,z:current.z});current=parents.get(key(current.x,current.z));}path.reverse();path.push({x:end.x,z:end.z});return path;}
    for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
      if(!dx&&!dz)continue;const x=current.x+dx*spacing,z=current.z+dz*spacing;
      if(x<minX||x>maxX||z<minZ||z>maxZ||isBlocked(x,z))continue;
      if(dx&&dz&&(isBlocked(current.x+dx*spacing,current.z)||isBlocked(current.x,current.z+dz*spacing)))continue;
      const g=current.g+spacing*Math.hypot(dx,dz), nk=key(x,z);if(g>=(best.get(nk)??Infinity))continue;
      best.set(nk,g);parents.set(nk,current);push({x,z,g,f:g+estimate(x,z)});
    }
  }
  return [];
}

/** A patrol sees a suspect only in the same space, within range and without a wall in between. */
export function officerSeesTarget(officer, target, { hidden = false, roomOf, lineBlocked, range = 45 } = {}) {
  if (hidden || !officer.alive) return false;
  const position = officer.driving ? officer.carMesh.position : officer.mesh.position;
  if (roomOf(position) !== roomOf(target) || Math.abs((position.y || 0) - (target.y || 0)) >= 3) return false;
  return Math.hypot(position.x - target.x, position.z - target.z) < range && !lineBlocked(position, target);
}

/** The three-minute escape period starts over whenever a patrol sees the suspect. */
export function stepSearchTimer(remaining, dt, observed) {
  if (observed) return 180;
  return Math.max(0, remaining - Math.max(0, dt));
}

/** Deterministic, distinct search sectors around the last reported location. */
export function searchWaypoint(origin, slot, step, isAllowed) {
  for (let attempt=0; attempt<16; attempt++) {
    const index=(step+attempt)%16, angle=((index%8)+slot*2)*Math.PI/4;
    const radius=index<8?6:12;
    const point={x:origin.x+Math.cos(angle)*radius,y:origin.y??0,z:origin.z+Math.sin(angle)*radius};
    if(isAllowed(point))return point;
  }
  return null;
}
