import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export const STORE_DOOR = { x: 22.5, z: 9.5 };
export const INSIDE_EXIT = { x: 700, z: 12 };
export const JEWELS = { x: 700, z: -5 };
export const isInside = p => p.x > 600;
export const isWater = p => p.x > 235 && p.x < 350;
const rand=(a,b)=>a+Math.random()*(b-a);
const cache = new Map();
export function mat(color, extra={}) { const key=JSON.stringify([color,extra]);if(!cache.has(key))cache.set(key,new THREE.MeshStandardMaterial({color,roughness:.8,...extra}));return cache.get(key); }
export const materials = { road:mat(0x343846),sidewalk:mat(0xb6a8a2),line:mat(0xe9d1a5),grass:mat(0x849a79),trunk:mat(0x7b5c4c),leaves:mat(0x277663),dark:mat(0x202731),glass:mat(0x477481,{metalness:.3,roughness:.25}),skin:mat(0xd99b79),tire:mat(0x1b2026),chrome:mat(0xdad9cd,{metalness:.6,roughness:.35}) };
const cube=new THREE.BoxGeometry(1,1,1);
export function box(parent,x,y,z,w,h,d,material) {const m=new THREE.Mesh(cube,material);m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;}
function cylinder(parent,x,y,z,rt,rb,h,material,segments=8){const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,segments),material);m.position.set(x,y,z);parent.add(m);return m;}
export function makePerson(shirt=0xf18b83,pants=0x334b59) {
  const p=new THREE.Group(),shirtMat=mat(shirt),pantsMat=mat(pants);
  box(p,0,1.24,0,.64,.76,.34,shirtMat); const head=box(p,0,1.84,0,.38,.42,.34,materials.skin);
  const hair=box(p,0,2.07,.02,.4,.11,.36,materials.dark);
  const eyes=[box(p,-.1,1.88,-.177,.045,.05,.02,materials.dark),box(p,.1,1.88,-.177,.045,.05,.02,materials.dark)];
  const arms=[box(p,-.43,1.25,0,.18,.65,.2,materials.skin),box(p,.43,1.25,0,.18,.65,.2,materials.skin)];
  const legs=[box(p,-.17,.43,0,.24,.85,.27,pantsMat),box(p,.17,.43,0,.24,.85,.27,pantsMat)];
  const shoes=[box(p,-.17,.06,-.06,.25,.12,.4,materials.dark),box(p,.17,.06,-.06,.25,.12,.4,materials.dark)];
  p.userData={head,hair,eyes,arms,legs,shoes};return p;
}
export function makeCar(color=0xf37b9e,police=false){
  const c=new THREE.Group(),paint=mat(color,{metalness:.35,roughness:.4});
  box(c,0,.75,0,2.7,.65,5.1,paint);box(c,0,1.25,.25,2.35,.7,2.65,paint);
  box(c,0,1.31,-1.05,2.18,.55,.08,materials.glass);box(c,0,1.31,1.56,2.18,.5,.08,materials.glass);
  box(c,-1.19,1.3,.25,.05,.48,2.35,materials.glass);box(c,1.19,1.3,.25,.05,.48,2.35,materials.glass);
  box(c,0,.65,-2.58,2.3,.14,.1,materials.chrome);box(c,0,.65,2.58,2.3,.14,.1,materials.chrome);
  const light=mat(0xffedb1,{emissive:0xffbd72,emissiveIntensity:.7}),tail=mat(0xf04962,{emissive:0xdb204c,emissiveIntensity:.6});
  for(const x of [-.9,.9]){box(c,x,.85,-2.57,.45,.2,.06,light);box(c,x,.85,2.57,.45,.2,.06,tail);}
  for(const x of [-1.32,1.32])for(const z of [-1.65,1.65]){const wheel=cylinder(c,x,.42,z,.42,.42,.3,materials.tire,12);wheel.rotation.z=Math.PI/2;}
  if(police){box(c,0,1.72,.1,1,.16,.3,materials.dark);box(c,-.25,1.82,.1,.42,.1,.28,mat(0xff496a,{emissive:0xff0033}));box(c,.25,1.82,.1,.42,.1,.28,mat(0x58bbff,{emissive:0x006aff}));}
  return c;
}
function palm(parent,x,z){const p=new THREE.Group();p.position.set(x,0,z);cylinder(p,0,4,0,.27,.45,8,materials.trunk,7);for(let i=0;i<7;i++){const leaf=new THREE.Mesh(new THREE.ConeGeometry(.65,5,5),materials.leaves);leaf.position.set(Math.sin(i*Math.PI*2/7)*1.8,8.1,Math.cos(i*Math.PI*2/7)*1.8);leaf.rotation.z=Math.sin(i*Math.PI*2/7)*1.1;leaf.rotation.x=-Math.cos(i*Math.PI*2/7)*1.1;p.add(leaf)}parent.add(p);}
// Merge static meshes by material so the larger city does not require thousands of draw calls.
function mergeStatic(root,scene){root.updateMatrixWorld(true);const groups=new Map();root.traverse(m=>{if(!m.isMesh)return;const g=m.geometry.clone().applyMatrix4(m.matrixWorld);if(!groups.has(m.material))groups.set(m.material,[]);groups.get(m.material).push(g);});for(const [material,geometries] of groups){const geometry=mergeGeometries(geometries);for(const g of geometries)g.dispose();if(geometry)scene.add(new THREE.Mesh(geometry,material));}}
export function createWorld(scene){
  const s=new THREE.Group(),obstacles=[];
  box(s,0,-.2,0,420,.3,420,materials.grass);
  box(s,287,-.55,0,115,.3,440,mat(0x56b6b6,{metalness:.2,roughness:.35}));
  box(s,222,-.1,0,30,.2,420,mat(0xe5c69a));
  for(let n=-180;n<=180;n+=45){box(s,n,.01,0,13,.08,400,materials.road);box(s,0,.02,n,400,.08,13,materials.road);for(let p=-195;p<195;p+=9){box(s,n,.07,p,.18,.02,3,materials.line);box(s,p,.08,n,3,.02,.18,materials.line);}}
  const palette=[0xe9b8ab,0xe9d2bb,0xc6c5bc,0xb0c7c2,0xdba4b2,0xe3c4a8];
  for(let ix=-4;ix<4;ix++)for(let iz=-4;iz<4;iz++){
    const x=ix*45+22.5,z=iz*45+22.5;box(s,x,.1,z,31,.2,31,materials.sidewalk);
    if((ix===0&&iz===0)||(ix===-1&&iz===0)){
      box(s,x,.24,z,27,.2,27,materials.grass);
      if(ix===0){box(s,x,4,z,21,8,20,mat(0xf2cfbb));box(s,x,5,z-10.05,18,4,.1,materials.glass);box(s,x,8.2,z,22,.5,21,mat(0x70e6d4,{emissive:0x1b766e}));obstacles.push({x,z,hw:11,hd:10.5});}
      else for(let i=-1;i<=1;i++)palm(s,x+i*9,z+8);
      continue;
    }
    const h=rand(10,29),w=rand(19,25),d=rand(19,25);
    box(s,x,h/2+.2,z,w,h,d,mat(palette[(ix+iz+16)%palette.length]));box(s,x,h+.5,z,w+1,.7,d+1,mat(0xf5ded0));
    const windowMat=mat(0x46606a,{emissive:0x513c4b,emissiveIntensity:.3});
    for(let y=3;y<h-1;y+=3.8)for(let a=-w/2+2;a<w/2-1;a+=4){box(s,x+a,y,z-d/2-.03,1.7,2,.08,windowMat);box(s,x+a,y,z+d/2+.03,1.7,2,.08,windowMat);}
    for(let y=3;y<h-1;y+=3.8)for(let a=-d/2+2;a<d/2-1;a+=4){box(s,x-w/2-.03,y,z+a,.08,2,1.7,windowMat);box(s,x+w/2+.03,y,z+a,.08,2,1.7,windowMat);}
    const neon=mat((ix+iz)%2===0?0xff709d:0x70e8de,{emissive:(ix+iz)%2===0?0xff337a:0x38d5c7,emissiveIntensity:.8});box(s,x,2,z-d/2-.1,w,.13,.13,neon);box(s,x,h-1,z-d/2-.1,w,.13,.13,neon);
    obstacles.push({x,z,hw:w/2+1,hd:d/2+1});palm(s,x-13,z-13);palm(s,x+13,z+13);
  }
  for(let z=-190;z<=190;z+=25)palm(s,209,z);
  // Isolated interior: crimes cannot be witnessed through the walls.
  box(s,700,-.2,0,30,.3,30,mat(0xd7c4bc));box(s,700,4,-15,30,8,.5,mat(0xd9b2b2));box(s,685,4,0,.5,8,30,mat(0xd9b2b2));box(s,715,4,0,.5,8,30,mat(0xd9b2b2));box(s,700,4,15,30,8,.5,mat(0xd9b2b2));
  box(s,700,8,0,30,.3,30,mat(0xe5d5d1));
  for(let x=688;x<=712;x+=6){box(s,x,7.8,0,3,.08,.7,mat(0xfff1d9,{emissive:0xffd3ac,emissiveIntensity:.8}));box(s,x,.03,0,.05,.02,29,mat(0xb9a7a5));}
  for(let z=-12;z<=12;z+=6)box(s,700,.04,z,29,.02,.05,mat(0xb9a7a5));
  box(s,700,4,-14.7,18,.2,.2,mat(0xff85aa,{emissive:0xf04b7d,emissiveIntensity:.8}));
  for(let x of [690,710]){box(s,x,3,-14.5,3,4,.25,mat(0x906f80));box(s,x,3,-14.3,2.5,3.5,.1,mat(0x5e8090,{metalness:.3}));}
  box(s,700,1,-5,8,2,2,mat(0x966e79));box(s,700,2.05,-5,8,.12,2,materials.glass);
  for(let x=697;x<=703;x+=2){const jewel=new THREE.Mesh(new THREE.OctahedronGeometry(.4),mat(0x80f5e8,{emissive:0x208f88}));jewel.position.set(x,2.5,-5);s.add(jewel);}
  mergeStatic(s,scene);
  const sun=new THREE.Mesh(new THREE.SphereGeometry(15,24,16),new THREE.MeshBasicMaterial({color:0xffc39e}));sun.position.set(-155,65,-300);scene.add(sun);
  const clouds=new THREE.Group();for(let i=0;i<15;i++){const cloud=new THREE.Mesh(new THREE.SphereGeometry(1,10,6),new THREE.MeshBasicMaterial({color:0xffdcd2,transparent:true,opacity:.5}));cloud.position.set(rand(-280,280),rand(65,110),rand(-280,280));cloud.scale.set(rand(12,28),rand(2,4),rand(5,10));clouds.add(cloud)}scene.add(clouds);
  const marker=new THREE.Mesh(new THREE.CylinderGeometry(4,4,12,32,1,true),new THREE.MeshBasicMaterial({color:0x74ffe2,transparent:true,opacity:.55,side:THREE.DoubleSide}));scene.add(marker);
  const ring=new THREE.Mesh(new THREE.RingGeometry(3.4,4.2,32),new THREE.MeshBasicMaterial({color:0x95ffeb,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=-5.9;marker.add(ring);
  return { obstacles,marker,clouds };
}
export function blocked(obstacles,x,z,r=1){if(x>600)return x<686+r||x>714-r||z<-14+r||z>14-r || (Math.abs(x-700)<4+r&&Math.abs(z+5)<1+r);return x < -198 || x > 340 || z < -198 || z > 198 || obstacles.some(o=>Math.abs(x-o.x)<o.hw+r&&Math.abs(z-o.z)<o.hd+r);}
// A 2D segment/rectangle test, used for witness line of sight and camera obstruction.
export function lineBlocked(obstacles,a,b){if(isInside(a)!==isInside(b))return true;if(isInside(a))return false;const steps=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/2);for(let i=1;i<steps;i++){const t=i/steps;const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;if(obstacles.some(o=>Math.abs(x-o.x)<o.hw&&Math.abs(z-o.z)<o.hd))return true;}return false;}
