/** Lightweight, fixed-step articulated fall. Positions are in world metres. */
export const RAGDOLL_STEP = .01;
const LINKS = [
  ['hips','head',1.0],
  ['head','leftElbow',.62], ['head','rightElbow',.62],
  ['leftElbow','leftHand',.38], ['rightElbow','rightHand',.38],
  ['hips','leftKnee',.44], ['hips','rightKnee',.44],
  ['leftKnee','leftFoot',.44], ['rightKnee','rightFoot',.44],
  ['leftElbow','rightElbow',.84], ['leftFoot','rightFoot',.36]
];
export function createRagdoll(position, source, amount=0, yaw=0){
  const right={x:Math.cos(yaw),z:Math.sin(yaw)};
  const dx=position.x-(source?.x??position.x),dz=position.z-(source?.z??position.z),length=Math.hypot(dx,dz)||1;
  const push=Math.min(7,1+Math.max(0,amount)/30),vx=dx/length*push,vz=dz/length*push;
  const make=(x,y,z)=>({x,y,z,px:x-vx*RAGDOLL_STEP,py:y-.02*RAGDOLL_STEP,pz:z-vz*RAGDOLL_STEP});
  const {x,z}=position,y=Math.max(0,position.y||0);
  const side=(sign,offset,height)=>make(x+right.x*offset*sign,y+height,z+right.z*offset*sign);
  return {points:{hips:make(x,y+.9,z),head:make(x,y+1.9,z),leftElbow:side(-1,.42,1.45),rightElbow:side(1,.42,1.45),leftHand:side(-1,.6,1.12),rightHand:side(1,.6,1.12),leftKnee:side(-1,.18,.48),rightKnee:side(1,.18,.48),leftFoot:side(-1,.18,.1),rightFoot:side(1,.18,.1)},elapsed:0,settledFor:0,accumulator:0,active:true};
}
/** A further hit can move a body already on the ground without rebuilding its joints. */
export function applyRagdollImpulse(ragdoll,source,amount=0){
  const hip=ragdoll.points.hips,dx=hip.x-(source?.x??hip.x),dz=hip.z-(source?.z??hip.z),length=Math.hypot(dx,dz)||1;
  const speed=Math.min(4,Math.max(0,Number.isFinite(amount)?amount:0)/25),vx=dx/length*speed,vz=dz/length*speed;
  for(const point of Object.values(ragdoll.points)){point.px-=vx*RAGDOLL_STEP;point.pz-=vz*RAGDOLL_STEP;}
  ragdoll.active=true;ragdoll.settledFor=0;ragdoll.elapsed=0;
}
/** floorAt returns the height beneath a joint, given its previous world height. */
export function stepRagdoll(ragdoll,dt,isBlocked=()=>false,floorAt=()=>0){
  if(!ragdoll.active)return ragdoll;
  ragdoll.accumulator+=Math.min(Math.max(0,dt),.1);
  while(ragdoll.accumulator+1e-9>=RAGDOLL_STEP){
    const h=RAGDOLL_STEP;
    for(const p of Object.values(ragdoll.points)){
      const ox=p.x,oy=p.y,oz=p.z;
      const nx=p.x+(p.x-p.px)*.985,nz=p.z+(p.z-p.pz)*.985;
      p.y+=(p.y-p.py)*.985-9.81*h*h;
      if(!isBlocked(nx,nz,p.y)){p.x=nx;p.z=nz;}else{p.px=p.x;p.pz=p.z;}
      p.px=ox;p.py=oy;p.pz=oz;
    }
    for(let iteration=0;iteration<6;iteration++){
      for(const [a,b,target] of LINKS){const p=ragdoll.points[a],q=ragdoll.points[b],dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z,len=Math.hypot(dx,dy,dz)||1,correction=(len-target)/len*.5;p.x+=dx*correction;p.y+=dy*correction;p.z+=dz*correction;q.x-=dx*correction;q.y-=dy*correction;q.z-=dz*correction;}
      for(const p of Object.values(ragdoll.points)){if(isBlocked(p.x,p.z,p.y)&&!isBlocked(p.px,p.pz,p.py)){p.x=p.px;p.z=p.pz;}const floor=floorAt(p.x,p.z,p.py)+.12;if(p.y<floor){p.y=floor;if(p.py<p.y)p.py=p.y;p.px+=(p.x-p.px)*.12;p.pz+=(p.z-p.pz)*.12;}}
    }
    ragdoll.elapsed+=h;ragdoll.accumulator-=h;
    const maxSpeed=Math.max(...Object.values(ragdoll.points).map(p=>Math.hypot(p.x-p.px,p.y-p.py,p.z-p.pz)/h));
    ragdoll.settledFor=maxSpeed<.08?ragdoll.settledFor+h:0;
    if((ragdoll.elapsed>=.8&&ragdoll.settledFor>=.5)||ragdoll.elapsed>=15){ragdoll.active=false;break;}
  }
  return ragdoll;
}

/** Blend the current articulated pose into an upright pose without changing models mid-motion. */
export const RAGDOLL_RECOVERY_DURATION = .65;
export function createRagdollRecovery(ragdoll,stand,yaw=0){
  const upright=createRagdoll(stand,null,0,yaw).points,start={},target={};
  for(const [name,point] of Object.entries(ragdoll.points)){
    start[name]={x:point.x,y:point.y,z:point.z};target[name]={x:upright[name].x,y:upright[name].y,z:upright[name].z};
  }
  return {elapsed:0,duration:RAGDOLL_RECOVERY_DURATION,start,target,stand:{...stand}};
}
export function stepRagdollRecovery(ragdoll,recovery,dt){
  recovery.elapsed=Math.min(recovery.duration,recovery.elapsed+(Number.isFinite(dt)?Math.max(0,dt):0));
  const t=recovery.elapsed/recovery.duration,blend=t*t*(3-2*t);
  for(const [name,point] of Object.entries(ragdoll.points))for(const axis of ['x','y','z']){
    point[axis]=recovery.start[name][axis]+(recovery.target[name][axis]-recovery.start[name][axis])*blend;
    point[`p${axis}`]=point[axis];
  }
  return recovery.elapsed>=recovery.duration-1e-9;
}
