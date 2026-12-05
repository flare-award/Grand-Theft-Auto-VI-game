/** Lightweight, fixed-step articulated fall. Positions are in world metres. */
export const RAGDOLL_STEP = .01;
const LINKS = [
  ['hips','head',1.0], ['head','leftHand',.78], ['head','rightHand',.78],
  ['hips','leftFoot',.87], ['hips','rightFoot',.87], ['leftHand','rightHand',.85],
  ['leftFoot','rightFoot',.36]
];
export function createRagdoll(position, source, amount=0, yaw=0){
  const right={x:Math.cos(yaw),z:Math.sin(yaw)};
  const dx=position.x-(source?.x??position.x),dz=position.z-(source?.z??position.z),length=Math.hypot(dx,dz)||1;
  const push=Math.min(7,1+Math.max(0,amount)/30),vx=dx/length*push,vz=dz/length*push;
  const make=(x,y,z)=>({x,y,z,px:x-vx*RAGDOLL_STEP,py:y-.02*RAGDOLL_STEP,pz:z-vz*RAGDOLL_STEP});
  const {x,z}=position,y=Math.max(0,position.y||0);
  return {points:{hips:make(x,y+.9,z),head:make(x,y+1.9,z),leftHand:make(x-right.x*.5,y+1.3,z-right.z*.5),rightHand:make(x+right.x*.5,y+1.3,z+right.z*.5),leftFoot:make(x-right.x*.18,y+.1,z-right.z*.18),rightFoot:make(x+right.x*.18,y+.1,z+right.z*.18)},elapsed:0,accumulator:0,active:true};
}
export function stepRagdoll(ragdoll,dt,isBlocked=()=>false){
  if(!ragdoll.active)return ragdoll;
  ragdoll.accumulator+=Math.min(Math.max(0,dt),.1);
  while(ragdoll.accumulator+1e-9>=RAGDOLL_STEP){
    const h=RAGDOLL_STEP;
    for(const p of Object.values(ragdoll.points)){
      const ox=p.x,oy=p.y,oz=p.z;
      const nx=p.x+(p.x-p.px)*.985,nz=p.z+(p.z-p.pz)*.985;
      p.y+=(p.y-p.py)*.985-9.81*h*h;
      if(!isBlocked(nx,nz)){p.x=nx;p.z=nz;}else{p.px=p.x;p.pz=p.z;}
      p.px=ox;p.py=oy;p.pz=oz;
    }
    for(let iteration=0;iteration<6;iteration++){
      for(const [a,b,target] of LINKS){const p=ragdoll.points[a],q=ragdoll.points[b],dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z,len=Math.hypot(dx,dy,dz)||1,correction=(len-target)/len*.5;p.x+=dx*correction;p.y+=dy*correction;p.z+=dz*correction;q.x-=dx*correction;q.y-=dy*correction;q.z-=dz*correction;}
      for(const p of Object.values(ragdoll.points)){if(isBlocked(p.x,p.z)&&!isBlocked(p.px,p.pz)){p.x=p.px;p.z=p.pz;}if(p.y<.12){p.y=.12;if(p.py<p.y)p.py=p.y;p.px+=(p.x-p.px)*.12;p.pz+=(p.z-p.pz)*.12;}}
    }
    ragdoll.elapsed+=h;ragdoll.accumulator-=h;if(ragdoll.elapsed>=3){ragdoll.active=false;break;}
  }
  return ragdoll;
}
