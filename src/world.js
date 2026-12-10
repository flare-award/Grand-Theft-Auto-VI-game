import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { segmentBoxFraction } from './projectile.js';
import { GALLERY_PANEL } from './robberies.js';
import { GARAGE } from '../server/garage.js';
import { APARTMENT_DOOR } from '../server/housing.js';
export const STORE_DOOR = { x: 22.5, z: 9.5 };
export const INSIDE_EXIT = { x: 700, z: 12 };
export const JEWELS = { x: 700, z: -5 };
export const VAULT_DOOR={x:-67.5,z:-54};
export const VAULT_EXIT={x:800,z:40};
export const VAULT_LOOT=[{x:807,z:10},{x:793,z:-10},{x:807,z:-30}];
export const EXTRA_ROOMS=[
  {id:'armory',name:'ОРУЖЕЙНЫЙ',door:{x:67.5,z:9.5},center:900},
  {id:'club',name:'КЛУБ',door:{x:-112.5,z:-9.5},center:1000},
  {id:'apartment',name:'КВАРТИРА',door:APARTMENT_DOOR,center:1100}
];
export const roomOf=p=>p.x>1150?'bus':p.x>1050?'apartment':p.x>950?'club':p.x>850?'armory':p.x>760?'vault':p.x>600?'shop':'outside';
export const isInside = p => p.x > 600;
export const isWater = p => p.x > 235 && p.x < 400 && Math.abs(p.z)>7;
/** Entrances connect separate interior scenes to their street locations. */
export function interiorPortal(room,busPosition=null){
  const sidewalk=door=>({x:door.x,z:door.z+(door.z<0?2:-2)});
  if(room==='shop')return {inside:INSIDE_EXIT,outside:sidewalk(STORE_DOOR)};
  if(room==='vault')return {inside:VAULT_EXIT,outside:sidewalk(VAULT_DOOR)};
  if(room==='bus')return busPosition?{inside:{x:1200,z:10},outside:busPosition}:null;
  const extra=EXTRA_ROOMS.find(item=>item.id===room);
  return extra?{inside:{x:extra.center,z:12},outside:sidewalk(extra.door)}:null;
}
export function interiorGrid(room){
  if(room==='shop')return {spacing:2,minX:686,maxX:714,minZ:-14,maxZ:14};
  if(room==='vault')return {spacing:2,minX:784,maxX:816,minZ:-44,maxZ:44};
  if(room==='bus')return {spacing:2,minX:1196,maxX:1204,minZ:-10,maxZ:10};
  const extra=EXTRA_ROOMS.find(item=>item.id===room);
  return extra?{spacing:2,minX:extra.center-14,maxX:extra.center+14,minZ:-14,maxZ:14}:null;
}

const rand=(a,b)=>a+Math.random()*(b-a);
const blockNoise=(x,z,salt=0)=>{const n=Math.sin(x*127.1+z*311.7+salt*71.9)*43758.5453;return n-Math.floor(n);};
const cache = new Map();
export function mat(color, extra={}) { const key=JSON.stringify([color,extra]);if(!cache.has(key))cache.set(key,new THREE.MeshStandardMaterial({color,roughness:.8,...extra}));return cache.get(key); }
export const materials = { road:mat(0x343846),sidewalk:mat(0xb6a8a2),line:mat(0xe9d1a5),grass:mat(0x849a79),trunk:mat(0x7b5c4c),leaves:mat(0x277663),dark:mat(0x202731),glass:mat(0x78bbcf,{metalness:.1,roughness:.12,transparent:true,opacity:.38,depthWrite:false}),skin:mat(0xd99b79),tire:mat(0x1b2026),chrome:mat(0xdad9cd,{metalness:.6,roughness:.35}) };
const cube=new THREE.BoxGeometry(1,1,1);
export function box(parent,x,y,z,w,h,d,material) {const m=new THREE.Mesh(cube,material);m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;}
const cylinders=new Map();
function cylinder(parent,x,y,z,rt,rb,h,material,segments=8){const key=`${rt}:${rb}:${h}:${segments}`;if(!cylinders.has(key))cylinders.set(key,new THREE.CylinderGeometry(rt,rb,h,segments));const m=new THREE.Mesh(cylinders.get(key),material);m.position.set(x,y,z);parent.add(m);return m;}
export function makePerson(shirt=0xf18b83,pants=0x334b59,skinColor=0xd99b79) {
  const p=new THREE.Group(),shirtMat=mat(shirt),pantsMat=mat(pants),skin=mat(skinColor);
  const torso=box(p,0,1.24,0,.64,.76,.34,shirtMat);box(torso,0,.36,-.51,.5,.09,.03,mat(0xe8cfc4));const head=box(p,0,1.84,0,.38,.42,.34,skin);
  box(p,0,1.43,-.18,.4,.035,.025,materials.chrome);box(p,.13,1.18,-.181,.14,.16,.03,shirtMat);
  const hair=box(p,0,2.07,.02,.4,.11,.36,materials.dark);
  const eyes=[box(p,-.1,1.88,-.177,.045,.05,.02,materials.dark),box(p,.1,1.88,-.177,.045,.05,.02,materials.dark)];const glasses=box(p,0,1.89,-.19,.42,.1,.04,materials.dark);glasses.visible=false;const hat=new THREE.Group();box(hat,0,2.13,0,.52,.08,.48,materials.dark);box(hat,0,2.23,0,.38,.2,.34,materials.dark);hat.visible=false;p.add(hat);
  const arms=[],legs=[],shoes=[];
  for(const x of [-.43,.43]){const pivot=new THREE.Group();pivot.position.set(x,1.55,0);box(pivot,0,-.28,0,.18,.57,.2,skin);box(pivot,0,-.10,0,.21,.22,.22,shirtMat);box(pivot,0,-.52,0,.19,.045,.21,materials.chrome);p.add(pivot);arms.push(pivot);}
  for(const x of [-.17,.17]){const pivot=new THREE.Group();pivot.position.set(x,.86,0);box(pivot,0,-.4,0,.24,.8,.27,pantsMat);shoes.push(box(pivot,0,-.8,-.06,.25,.12,.4,materials.dark));box(pivot,0,-.73,-.13,.19,.025,.12,materials.chrome);p.add(pivot);legs.push(pivot);}
  p.userData={torso,head,hair,eyes,arms,legs,shoes,glasses,hat};p.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return p;
}
/** Resolve a hit on nested character meshes to the corresponding damage zone. */
export function characterHitZone(person,object){
  const u=person.userData;
  for(let part=object;part&&part!==person;part=part.parent){
    if(['head','limb','body'].includes(part.userData.hitZone))return part.userData.hitZone;
    if(part===u.head||part===u.hair||part===u.hat||part===u.glasses||part===u.faceDetails||u.eyes.includes(part))return 'head';
    if(u.arms.includes(part)||u.legs.includes(part))return 'limb';
  }
  return 'body';
}
export const appearanceDefaults={top:'f4d4bd',pants:'335064',skin:'d99b79',hair:'202731',eyes:'202731',shoes:'202731',glasses:'off',hat:'off',hairStyle:'short',facialHair:'none',build:'normal'};
export function applyAppearance(person,appearance={}){
  const a={...appearanceDefaults,...appearance},color=(value,fallback)=>/^[0-9a-f]{6}$/i.test(value)?parseInt(value,16):parseInt(fallback,16),u=person.userData;
  u.torso.material=mat(color(a.top,appearanceDefaults.top));u.head.material=mat(color(a.skin,appearanceDefaults.skin));u.hair.material=mat(color(a.hair,appearanceDefaults.hair));
  for(const arm of u.arms)arm.children[0].material=mat(color(a.skin,appearanceDefaults.skin));for(const leg of u.legs)leg.children[0].material=mat(color(a.pants,appearanceDefaults.pants));
  for(const eye of u.eyes)eye.material=mat(color(a.eyes,appearanceDefaults.eyes));for(const shoe of u.shoes)shoe.material=mat(color(a.shoes,appearanceDefaults.shoes));
  u.glasses.visible=a.glasses==='on';u.hat.visible=a.hat==='on';
  if(!u.faceDetails){const details=new THREE.Group(),nose=box(details,0,1.79,-.192,.085,.10,.065,materials.skin),beard=box(details,0,1.69,-.181,.28,.14,.035,materials.dark);const sideHair=[];for(const x of [-.205,.205])sideHair.push(box(details,x,1.77,.015,.07,.48,.36,materials.dark));sideHair.push(box(details,0,1.74,.19,.39,.53,.07,materials.dark));person.add(details);u.faceDetails=details;u.faceParts={nose,beard,sideHair};}
  const face=u.faceParts;face.nose.material=mat(color(a.skin,appearanceDefaults.skin));face.beard.material=mat(color(a.hair,appearanceDefaults.hair));face.beard.visible=a.facialHair==='beard'||a.facialHair==='stubble';face.beard.scale.y=a.facialHair==='stubble'?.065:.14;
  for(const strand of face.sideHair){strand.material=mat(color(a.hair,appearanceDefaults.hair));strand.visible=a.hairStyle==='long';}
  u.hair.visible=a.hairStyle!=='bald';u.hair.scale.set(.4,a.hairStyle==='long'?.18:.11,.36);u.hair.position.y=a.hairStyle==='long'?2.1:2.07;
  const width=a.build==='slim'?.82:a.build==='broad'?1.2:1;u.torso.scale.x=.64*width;u.arms.forEach((arm,i)=>arm.position.x=(i===0?-.43:.43)*width);u.legs.forEach((leg,i)=>leg.position.x=(i===0?-.17:.17)*width);
}
export function animatePerson(person,phase,strength=1){
  const swing=Math.sin(phase)*.55*strength;
  person.userData.legs[0].rotation.x=swing;person.userData.legs[1].rotation.x=-swing;
  person.userData.arms[0].rotation.x=-swing*.7;person.userData.arms[1].rotation.x=swing*.7;
}
export function makeCar(color=0xf37b9e,police=false,kind='sedan'){
  const c=new THREE.Group(),paint=mat(color,{metalness:.35,roughness:.4});
  const sport=kind==='sport',suv=kind==='suv',roof=sport?1.52:suv?2.08:1.67;
  const front=sport?-.78:-1.02,back=suv?1.76:sport?1.35:1.52;
  const glassBottom=1.05,glassHeight=roof-glassBottom-.08,glassY=glassBottom+glassHeight/2;
  box(c,0,.65,0,2.65,.65,5.1,paint);box(c,0,1,-1.72,2.55,.16,1.45,paint);box(c,0,1,2,2.55,.16,1.05,paint);
  box(c,0,roof,(front+back)/2,2.38,.16,back-front,paint);
  for(const x of [-1.1,1.1])for(const z of [front,back])box(c,x,glassY,z,.14,glassHeight,.16,paint);
  box(c,0,glassY,front,2.05,glassHeight,.06,materials.glass);box(c,0,glassY,back,2.05,glassHeight,.06,materials.glass);
  for(const x of [-1.12,1.12]){
    box(c,x,glassY,(front+back)/2,.05,glassHeight,back-front-.1,materials.glass);
    box(c,x*1.19,.76,.35,.06,.07,2.5,materials.chrome);box(c,x*1.19,.97,.7,.1,.08,.32,materials.dark);
    box(c,x*1.23,1.18,front+.22,.32,.18,.32,materials.dark);
  }
  for(const x of [-.58,.58]){box(c,x,1.02,.2,.65,.42,.75,materials.dark);box(c,x,1.25,.55,.65,.7,.18,materials.dark);}
  const driver=new THREE.Group();const driverBody=box(driver,-.58,1.24,-.05,.4,.4,.3,mat(0x668f9f)),driverHead=box(driver,-.58,1.53,-.05,.25,.25,.24,materials.skin);driverBody.userData.driverZone='body';driverHead.userData.driverZone='head';driver.visible=false;if(sport)driver.position.y=-.16;c.add(driver);
  const passenger=new THREE.Group();box(passenger,.58,1.24,-.05,.4,.4,.3,mat(0xe8c27b));box(passenger,.58,1.53,-.05,.25,.25,.24,materials.skin);passenger.visible=false;if(sport)passenger.position.y=-.16;c.add(passenger);
  box(c,0,.55,-2.59,2.3,.14,.1,materials.chrome);box(c,0,.55,2.59,2.3,.14,.1,materials.chrome);
  box(c,0,.8,-2.6,1.5,.32,.06,materials.dark);for(const x of [-.45,0,.45])box(c,x,.8,-2.64,.22,.05,.03,materials.chrome);
  box(c,0,.7,2.61,.62,.2,.03,mat(0xe7e6d6));for(const x of [-1.32,1.32]){box(c,x,.82,.15,.03,.04,3.8,materials.chrome);box(c,x,.68,-2.3,.04,.13,.28,mat(0xffaa57,{emissive:0xd9681c,emissiveIntensity:.3}));}
  const light=mat(0xffedb1,{emissive:0xffbd72,emissiveIntensity:.7}),tail=mat(0xf04962,{emissive:0xdb204c,emissiveIntensity:.6});
  for(const x of [-.9,.9]){box(c,x,.85,-2.57,.45,.2,.06,light);box(c,x,.85,2.57,.45,.2,.06,tail);}
  const frontWheels=[],wheels={};
  for(const x of [-1.32,1.32])for(const z of [-1.65,1.65]){const pivot=new THREE.Group();pivot.position.set(x,.42,z);const wheel=cylinder(pivot,0,0,0,.42,.42,.3,materials.tire,14);wheel.rotation.z=Math.PI/2;wheel.userData.isWheel=true;wheel.userData.wheelId=`${z<0?'front':'rear'}-${x<0?'left':'right'}`;const hub=cylinder(pivot,x>0?.17:-.17,0,0,.2,.2,.03,materials.chrome,12);hub.rotation.z=Math.PI/2;hub.userData.isWheel=true;hub.userData.wheelId=wheel.userData.wheelId;wheels[wheel.userData.wheelId]={pivot,wheel,hub};c.add(pivot);if(z<0)frontWheels.push(pivot);}
  if(sport){box(c,0,1.12,2.27,2.5,.12,.45,materials.dark);for(const x of [-.95,.95])box(c,x,1.07,2.25,.1,.2,.25,paint);}
  if(suv){for(const x of [-.9,.9])box(c,x,roof+.16,.3,.12,.12,2.8,materials.dark);box(c,0,1.15,2.48,2.35,.2,.24,paint);}
  if(police){box(c,0,roof+.11,.1,1,.12,.3,materials.dark);box(c,-.25,roof+.19,.1,.42,.1,.28,mat(0xff496a,{emissive:0xff0033}));box(c,.25,roof+.19,.1,.42,.1,.28,mat(0x58bbff,{emissive:0x006aff}));}
  c.userData={frontWheels,wheels,driver,passenger,vehicleKind:kind};c.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return c;
}
/** Compact first-person models: one silhouette per weapon, using the game's own geometry. */
export function makeHeldWeapon(kind){
  const model=new THREE.Group(),dark=materials.dark,metal=materials.chrome,wood=mat(0x805a41);
  if(kind==='bat'){
    const barrel=cylinder(model,0,.05,0,.07,.11,.95,wood,10);barrel.rotation.z=-.35;box(model,0,-.45,0,.08,.22,.08,dark);
  }else if(kind==='rocket'){
    const tube=cylinder(model,0,0,-.2,.12,.12,1.1,mat(0x4d5d50),10);tube.rotation.x=Math.PI/2;box(model,0,-.16,.15,.1,.3,.16,dark);box(model,0,.15,-.5,.13,.08,.15,metal);
  }else{
    const long=!['pistol','revolver'].includes(kind),length=kind==='sniper'?1.15:long?.8:.38;
    box(model,0,0,-.1,.14,.14,length,dark);box(model,0,-.15,.07,.12,.25,.13,dark);
    box(model,0,.08,-.1,.07,.04,length*.8,metal);
    if(long){box(model,0,-.05,.43,.13,.12,.35,kind==='shotgun'?wood:dark);box(model,0,-.15,-.1,.13,.24,.15,dark);}if(kind==='revolver'){const drum=cylinder(model,0,0,-.05,.11,.11,.18,metal,10);drum.rotation.x=Math.PI/2;}if(kind==='sniper'){box(model,0,.18,-.1,.16,.12,.48,dark);box(model,0,.18,-.36,.18,.16,.08,metal);}if(kind==='carbine'){box(model,0,.16,-.25,.11,.12,.22,metal);box(model,0,-.19,-.2,.08,.25,.08,metal);}
  }
  const flash=new THREE.Group();if(kind!=='bat'){for(let i=0;i<3;i++){const ray=box(flash,0,0,0,.06,.06,.4,mat(0xffce6a,{emissive:0xff8c20,emissiveIntensity:1}));ray.rotation.z=i*Math.PI/3;}flash.position.z=['pistol','revolver'].includes(kind)?-.35:kind==='sniper'?-.85:-.68;model.add(flash);}
  flash.visible=false;model.userData.flash=flash;return model;
}
function palm(parent,x,z){const p=new THREE.Group();p.position.set(x,0,z);cylinder(p,0,4,0,.27,.45,8,materials.trunk,7);for(let i=0;i<7;i++){const leaf=new THREE.Mesh(new THREE.ConeGeometry(.65,5,5),materials.leaves);leaf.position.set(Math.sin(i*Math.PI*2/7)*1.8,8.1,Math.cos(i*Math.PI*2/7)*1.8);leaf.rotation.z=Math.sin(i*Math.PI*2/7)*1.1;leaf.rotation.x=-Math.cos(i*Math.PI*2/7)*1.1;p.add(leaf)}parent.add(p);}
// Merge static meshes by material so the larger city does not require thousands of draw calls.
function mergeStatic(root,scene){root.updateMatrixWorld(true);const groups=new Map();root.traverse(m=>{if(!m.isMesh)return;const g=m.geometry.clone().applyMatrix4(m.matrixWorld);if(!groups.has(m.material))groups.set(m.material,[]);groups.get(m.material).push(g);});for(const [material,geometries] of groups){const geometry=mergeGeometries(geometries);for(const g of geometries)g.dispose();if(geometry){const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);}}}
function createReflectionSky(){
  const faces=Array.from({length:6},(_,i)=>{const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;const c=canvas.getContext('2d'),gradient=c.createLinearGradient(0,0,0,64);gradient.addColorStop(0,i===3?'#456c72':'#75b0d2');gradient.addColorStop(.56,'#d9bdab');gradient.addColorStop(1,'#648c8d');c.fillStyle=gradient;c.fillRect(0,0,64,64);return canvas;});
  const texture=new THREE.CubeTexture(faces);texture.colorSpace=THREE.SRGBColorSpace;texture.needsUpdate=true;return texture;
}
function interiorSign(scene,text,x,y,z){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;const context=canvas.getContext('2d');context.fillStyle='rgba(18,28,39,.9)';context.fillRect(0,0,512,96);context.fillStyle='#8ff5df';context.fillRect(0,0,9,96);context.font='bold 34px sans-serif';context.textAlign='center';context.textBaseline='middle';context.fillStyle='#ffffff';context.fillText(text,263,48,480);const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;const sign=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false}));sign.position.set(x,y,z);sign.scale.set(5.5,1.03,1);scene.add(sign);
}
export function createWorld(scene){
  const s=new THREE.Group(),obstacles=[];
  box(s,0,-.2,0,420,.3,420,materials.grass);
  box(s,317,-.55,0,165,.3,440,mat(0x56b6b6,{metalness:.2,roughness:.35}));
  box(s,222,-.1,0,30,.2,420,mat(0xe5c69a));
  for(let n=-180;n<=180;n+=45){box(s,n,.01,0,13,.08,400,materials.road);box(s,0,.02,n,400,.08,13,materials.road);for(let p=-195;p<195;p+=9){box(s,n,.07,p,.18,.02,3,materials.line);box(s,p,.08,n,3,.02,.18,materials.line);}}
  // A second district across the sea, connected to the city by a drivable bridge.
  box(s,480,-.2,0,160,.3,300,materials.grass);box(s,320,.2,0,230,.4,14,materials.road);
  for(let x=230;x<=400;x+=12){box(s,x,.45,0,5,.03,.16,materials.line);box(s,x,1.2,-7,.25,2,.25,materials.chrome);box(s,x,1.2,7,.25,2,.25,materials.chrome);}
  for(let x=405;x<=540;x+=45)box(s,x,.04,0,13,.1,280,materials.road);
  for(let z=-90;z<=90;z+=45)box(s,480,.04,z,160,.1,13,materials.road);
  // Distinct, windowed buildings and marked streets across the bridge.
  const sharedLitWindow=mat(0xd8b479,{emissive:0xffb958,emissiveIntensity:0});
  const districtPalette=[0xc2b4bd,0xe0c6b0,0x9eb9bb,0xd7afaa],districtWindow=mat(0x445d6a,{metalness:.18,roughness:.4}),litWindow=sharedLitWindow;
  for(let x=427.5;x<=517.5;x+=45)for(let z=-112.5;z<=112.5;z+=45){
    const h=16+blockNoise(x,z,3)*28,index=(Math.round(x/45)+Math.round(z/45)+20)%districtPalette.length;
    box(s,x,.1,z,31,.2,31,materials.sidewalk);box(s,x,h/2,z,22,h,22,mat(districtPalette[index]));box(s,x,h+.3,z,23,.6,23,mat(0xe7d6ca));
    for(let y=4;y<h-1;y+=4.4)for(let a=-8;a<=8;a+=4){const window=((Math.round(y)+Math.round(a)+index)%5===0)?litWindow:districtWindow;box(s,x+a,y,z-11.04,2,2.3,.08,window);box(s,x+a,y,z+11.04,2,2.3,.08,window);box(s,x-11.04,y,z+a,.08,2.3,2,window);box(s,x+11.04,y,z+a,.08,2.3,2,window);}
    box(s,x,2,z-11.12,12,.25,.5,mat(index%2?0x61b9ae:0xe58a9c,{emissive:index%2?0x226e68:0x87354d,emissiveIntensity:.5}));
    box(s,x,1.3,z-11.08,3,2.6,.12,mat(0x374a57));box(s,x,h+.65,z,7,.35,3,materials.dark);
    obstacles.push({x,z,hw:12,hd:12,height:h});palm(s,x-13,z+13);
  }
  for(let x=405;x<=540;x+=45){for(let z=-135;z<=135;z+=9)box(s,x,.1,z,.18,.03,3,materials.line);for(let z=-90;z<=90;z+=45)for(let i=-2;i<=2;i++)for(const side of [-1,1]){box(s,x+i*1.6,.11,z+side*9,1,.02,2.2,materials.line);box(s,x+side*9,.11,z+i*1.6,2.2,.02,1,materials.line);}}
  for(let z=-90;z<=90;z+=45)for(let x=402;x<=555;x+=9)box(s,x,.1,z,3,.03,.18,materials.line);
  const streetLamps=[];
  for(let x=405;x<=540;x+=45)for(let z=-90;z<=90;z+=45){streetLamps.push({x:x+8.7,z:z+8});box(s,x+8,4,z+8,.18,8,.18,materials.dark);box(s,x+8,8,z+8,1.8,.18,.35,materials.dark);box(s,x+8.7,7.9,z+8,.45,.12,.4,mat(0xffdca8,{emissive:0xffa958,emissiveIntensity:.5}));}

  const palette=[0xe9b8ab,0xe9d2bb,0xc6c5bc,0xb0c7c2,0xdba4b2,0xe3c4a8];
  for(let ix=-4;ix<4;ix++)for(let iz=-4;iz<4;iz++){
    const x=ix*45+22.5,z=iz*45+22.5;box(s,x,.1,z,31,.2,31,materials.sidewalk);
    if(ix===1&&iz===-1){
      // Open bay faces the road at z=0. Only the sides and back are solid.
      const wall=mat(0xb6c5bf),trim=mat(0x69e9d1,{emissive:0x197f70,emissiveIntensity:.7});
      box(s,x,0.15,z,23,.25,23,mat(0x58666a));box(s,x-10.5,2.7,z,.8,5.4,22,wall);box(s,x+10.5,2.7,z,.8,5.4,22,wall);box(s,x,2.7,z-10.5,21,5.4,.8,wall);box(s,x,5.5,z,22,.45,22,wall);
      box(s,x,4.8,z+10.8,22,.7,.8,materials.dark);box(s,x,5.2,z+11.25,12,.2,.2,trim);
      for(const dx of [-6,6])box(s,x+dx,.28,z,.12,.03,17,materials.line);
      obstacles.push({x:x-10.5,z,hw:.45,hd:11,height:5.4},{x:x+10.5,z,hw:.45,hd:11,height:5.4},{x,z:z-10.5,hw:10.5,hd:.45,height:5.4});
      continue;
    }
    if((ix===0&&iz===0)||(ix===-1&&iz===0)){
      box(s,x,.24,z,27,.2,27,materials.grass);
      if(ix===0){box(s,x,4,z,21,8,20,mat(0xf2cfbb));box(s,x,5,z-10.05,18,4,.1,materials.glass);box(s,x,8.2,z,22,.5,21,mat(0x70e6d4,{emissive:0x1b766e}));obstacles.push({x,z,hw:11,hd:10.5});}
      else {for(let i=-1;i<=1;i++)palm(s,x+i*9,z+8);for(let i=-1;i<=1;i++){box(s,x+i*8,.5,z-6,3,.25,1,mat(0x815b46));box(s,x+i*8,1,z-5.6,3,.8,.15,mat(0x815b46));}
        box(s,x,.37,z,3,.08,25,mat(0xd7c7ab));box(s,x,.38,z,25,.08,3,mat(0xd7c7ab));cylinder(s,x,.6,z,3.5,3.5,.5,mat(0xe2d4c5),16);cylinder(s,x,.88,z,2.8,2.8,.08,mat(0x68c1c0,{metalness:.2,roughness:.25}),16);cylinder(s,x,1.4,z,.5,.7,1.2,mat(0xe6d7cc),10);for(const dx of [-9,9])for(const dz of [-10,3]){cylinder(s,x+dx,.45,z+dz,1.5,1.5,.4,mat(0xe0c4b3),8);cylinder(s,x+dx,.95,z+dz,1.1,1.1,1,mat(0x659064),8);}}

      continue;
    }
    const h=10+blockNoise(ix,iz,1)*19,w=19+blockNoise(ix,iz,2)*6,d=19+blockNoise(ix,iz,3)*6;
    box(s,x,h/2+.2,z,w,h,d,mat(palette[(ix+iz+16)%palette.length]));box(s,x,h+.5,z,w+1,.7,d+1,mat(0xf5ded0));
    const windowMat=mat(0x46606a,{emissive:0x513c4b,emissiveIntensity:.3}),litWindow=sharedLitWindow;
    for(let y=3;y<h-1;y+=3.8)for(let a=-w/2+2;a<w/2-1;a+=4){box(s,x+a,y,z-d/2-.03,1.7,2,.08,Math.random()<.16?litWindow:windowMat);box(s,x+a,y,z+d/2+.03,1.7,2,.08,Math.random()<.16?litWindow:windowMat);}
    for(let y=3;y<h-1;y+=3.8)for(let a=-d/2+2;a<d/2-1;a+=4){box(s,x-w/2-.03,y,z+a,.08,2,1.7,Math.random()<.16?litWindow:windowMat);box(s,x+w/2+.03,y,z+a,.08,2,1.7,Math.random()<.16?litWindow:windowMat);}
    for(let y=4;y<h-1;y+=7.6){box(s,x,y,z-d/2-.16,w+.2,.12,.3,materials.chrome);for(let a=-w/2+3;a<w/2-2;a+=8){box(s,x+a,y-.65,z-d/2-.7,3.2,.12,1.3,materials.chrome);box(s,x+a,y-.2,z-d/2-1.25,3.2,.85,.08,materials.chrome);}}box(s,x+3,h+1.2,z,3,1.2,2,materials.dark);box(s,x+3,h+1.9,z,.2,1.4,.2,materials.chrome);
    const neon=mat((ix+iz)%2===0?0xff709d:0x70e8de,{emissive:(ix+iz)%2===0?0xff337a:0x38d5c7,emissiveIntensity:.8});box(s,x,2,z-d/2-.1,w,.13,.13,neon);box(s,x,h-1,z-d/2-.1,w,.13,.13,neon);
    box(s,x,1.3,z-d/2-.09,3,2.5,.12,mat(0x394e58));box(s,x,3,z-d/2-.32,Math.min(11,w-3),.25,.7,mat((ix+iz)%2===0?0xe78095:0x73b9ad));for(const a of [-w/2+1,w/2-1])box(s,x+a,h/2,z-d/2-.09,.17,h-1,.18,mat(0xf0d4bf));
    obstacles.push({x,z,hw:w/2+1,hd:d/2+1,height:h});palm(s,x-13,z-13);palm(s,x+13,z+13);
  }
  // Crosswalk markings are aligned with the intersection grid.
  for(let x=-180;x<=180;x+=45)for(let z=-180;z<=180;z+=45){for(let i=-2;i<=2;i++)for(const side of [-1,1]){box(s,x+i*1.6,.09,z+side*9,1,.02,2.2,materials.line);box(s,x+side*9,.09,z+i*1.6,2.2,.02,1,materials.line);}}
  for(let z=-190;z<=190;z+=25)palm(s,209,z);
  // Lamps and simple beach furniture improve landmarks and make the shore readable.
  for(let z=-180;z<=180;z+=45)for(const x of [-90,0,90,180]){streetLamps.push({x:x+8.7,z:z+8});box(s,x+8,4,z+8,.18,8,.18,materials.dark);box(s,x+8,8,z+8,1.8,.18,.35,materials.dark);box(s,x+8.7,7.9,z+8,.45,.12,.4,mat(0xffdca8,{emissive:0xffa958,emissiveIntensity:.5}));}
  for(let z=-150;z<=150;z+=20){cylinder(s,220,1.3,z,.07,.07,2.6,materials.chrome);const umbrella=new THREE.Mesh(new THREE.ConeGeometry(2.5,.7,12),mat(z%40===0?0xff799d:0xece5d6));umbrella.position.set(220,2.8,z);s.add(umbrella);box(s,225,.3,z,1.1,.2,2.4,mat(0xf0ede3));}
  // A beachfront promenade and lightweight scenic furniture (decorative, not collision geometry).
  box(s,212,.04,0,4,.15,385,mat(0xb88c69));for(let z=-190;z<=190;z+=3)box(s,212,.125,z,3.9,.02,.06,mat(0x8e6d57));
  for(const z of [-125,-75,75,125]){box(s,229,2,z,3.8,.2,3.8,mat(0xe5dbcb));for(const dx of [-1.6,1.6])for(const dz of [-1.6,1.6])box(s,229+dx,1,z+dz,.15,2,.15,materials.chrome);box(s,229,3.2,z,3.4,2.1,3.4,mat(z>0?0x76c8bd:0xee9da8));box(s,229,4.4,z,4.2,.25,4.2,mat(0xf6e4cc));box(s,230.8,3.3,z,.06,1.1,2.2,materials.glass);}
  for(let z=-160;z<=160;z+=40){box(s,206,.6,z,2.8,.18,1,mat(0x8d654b));for(const x of [205,207])box(s,x,.32,z,.12,.6,.12,materials.dark);}
  // Isolated interior: crimes cannot be witnessed through the walls.
  box(s,700,-.2,0,30,.3,30,mat(0xd7c4bc));box(s,700,4,-15,30,8,.5,mat(0xd9b2b2));box(s,685,4,0,.5,8,30,mat(0xd9b2b2));box(s,715,4,0,.5,8,30,mat(0xd9b2b2));box(s,700,4,15,30,8,.5,mat(0xd9b2b2));
  box(s,700,8,0,30,.3,30,mat(0xe5d5d1));
  for(let x=688;x<=712;x+=6){box(s,x,7.8,0,3,.08,.7,mat(0xfff1d9,{emissive:0xffd3ac,emissiveIntensity:.8}));box(s,x,.03,0,.05,.02,29,mat(0xb9a7a5));}
  for(let z=-12;z<=12;z+=6)box(s,700,.04,z,29,.02,.05,mat(0xb9a7a5));
  box(s,700,4,-14.7,18,.2,.2,mat(0xff85aa,{emissive:0xf04b7d,emissiveIntensity:.8}));
  for(let x of [690,710]){box(s,x,3,-14.5,3,4,.25,mat(0x906f80));box(s,x,3,-14.3,2.5,3.5,.1,mat(0x5e8090,{metalness:.3}));}
  box(s,700,1,-5,8,2,2,mat(0x966e79));box(s,700,2.05,-5,8,.12,2,materials.glass);
  // Secure gallery: alternating corridor partitions create a traversable zig-zag route.
  box(s,800,-.2,0,34,.3,90,mat(0xb6b8c4));box(s,783,4,0,.5,8,90,mat(0x505973));box(s,817,4,0,.5,8,90,mat(0x505973));box(s,800,4,-45,34,8,.5,mat(0x505973));box(s,800,4,45,34,8,.5,mat(0x505973));box(s,800,8,0,34,.3,90,mat(0x687289));
  for(const [x,z] of [[791,20],[809,0],[791,-20]])box(s,x,3,z,20,6,1,mat(0x45536a));
  for(const p of VAULT_LOOT){box(s,p.x,.9,p.z,5,1.8,3,mat(0x735b7d));box(s,p.x,1.85,p.z,5,.1,3,materials.glass);}
  box(s,815.7,2,GALLERY_PANEL.z,.3,2.2,2.2,materials.dark);box(s,815.48,2.1,GALLERY_PANEL.z,.1,1.5,1.5,mat(0x65959c));for(let z=-.4;z<=.4;z+=.4)box(s,815.4,1.7,GALLERY_PANEL.z+z,.06,.12,.15,materials.chrome);
  for(let z=-35;z<=35;z+=10)box(s,800,7.7,z,5,.1,.7,mat(0xdfeaff,{emissive:0x8caee8,emissiveIntensity:.7}));
  // Small decorative fittings, shelves and frames in the existing interiors.
  const detailWood=mat(0x745548),detailPaper=mat(0xe9d9b9),detailMetal=mat(0x858f93),detailPlant=mat(0x426a54);
  for(let i=0;i<4;i++){box(s,690+i*6,2.7,-14.1,3,.12,.4,detailWood);box(s,690+i*6,3.1,-13.9,1.8,.7,.12,detailPaper);}
  for(let z=-30;z<=30;z+=15){box(s,784,3,z,.1,2.4,4,detailWood);box(s,784.1,3,z,.1,2,3.5,detailPaper);}
  for(let i=0;i<4;i++){box(s,1090+i*3,2.4,-14.35,2.5,.15,.5,detailWood);box(s,1090+i*3,2.8,-14.1,.35,.7,.35,detailPaper);}
  for(const [x,z] of [[1089,10],[1111,10],[991,10],[1012,-10]]){cylinder(s,x,.5,z,.6,.5,1,detailWood);cylinder(s,x,1.4,z,.9,.7,1.5,detailPlant);}
  // A separate passenger cabin lets the player walk while the street bus is moving.
  box(s,1200,-.2,0,9,.3,24,mat(0xa8adb1));box(s,1195.5,2,0,.3,4,24,mat(0x5c6d76));box(s,1204.5,2,0,.3,4,24,mat(0x5c6d76));box(s,1200,2,-12,9,4,.3,mat(0x5c6d76));box(s,1200,2,12,9,4,.3,mat(0x5c6d76));box(s,1200,4,0,9,.2,24,mat(0xc9d1d1));
  for(const x of [1197,1203])for(const z of [-5,0,5]){box(s,x,.65,z,1.8,1.3,1.8,mat(0x6a7493));box(s,x,1.45,z+.75,1.8,1.3,.2,mat(0x6a7493));}
  for(const x of [1199,1201]){box(s,x,3.65,0,.12,.12,20,materials.chrome);for(const z of [-7,0,7])box(s,x,1.9,z,.1,3.5,.1,materials.chrome);}for(const z of [-7,0,7])for(const x of [1195.7,1204.3])box(s,x,2.7,z,.08,1.3,3.4,mat(0x85a7b2));
  for(const x of [-90,90])for(const z of [-90,90]){box(s,x+11,1.7,z+9,.2,3.4,.2,materials.dark);box(s,x+11,3.5,z+9,5,.2,2,mat(0x63b5b6));box(s,x+11,.7,z+9,3,.3,1,mat(0x7e5f4c));}
  for(const room of EXTRA_ROOMS){const x=room.center;box(s,x,-.2,0,30,.3,30,mat(0xb6a5a6));box(s,x,4,-15,30,8,.4,mat(room.id==='club'?0x3d324f:0xb3a09e));box(s,x-15,4,0,.4,8,30,mat(0x665b66));box(s,x+15,4,0,.4,8,30,mat(0x665b66));box(s,x,4,15,30,8,.4,mat(0x665b66));box(s,x,8,0,30,.3,30,mat(0x8a828f));
    if(room.id==='armory'){box(s,x+11,1,-9,2,2,4,mat(0x6a554e));box(s,x+10.9,2.15,-9,1,.3,2,mat(0x93a99c));box(s,x,1,-5,10,2,2,mat(0x6a554e));box(s,x,4,-14.6,13,3,.15,mat(0x48575b));for(let a=-5;a<=5;a+=2){box(s,x+a,4,-14.45,1,.2,.15,materials.dark);box(s,x+a+.3,3.8,-14.4,.15,.5,.1,materials.dark);}box(s,x,.08,1,12,.03,8,mat(0x705b57));}
    if(room.id==='club'){box(s,x+11,1,5,2,2,5,mat(0x71515f));for(const dz of [-1,0,1])box(s,x+10.85,2.15,5+dz,.3,.3,.3,mat(0x92d8cc));box(s,x,2,-8,8,4,1,mat(0xd6669f,{emissive:0x8c1a62,emissiveIntensity:.6}));box(s,x,4,-10,.3,8,.3,materials.chrome);for(let dx=-6;dx<=6;dx+=3)for(let dz=-3;dz<=6;dz+=3)box(s,x+dx,.04,dz,2.7,.04,2.7,mat((dx+dz)%2?0x64456e:0x3d6475,{emissive:(dx+dz)%2?0x4d174b:0x154053,emissiveIntensity:.35}));for(const dx of [-12,12]){box(s,x+dx,3,0,.16,4,16,mat(0xff6fa7,{emissive:0xff357e,emissiveIntensity:.7}));}}
    if(room.id==='apartment'){box(s,x+12,2,-8,.5,1.5,2,mat(0xe8e2d9));box(s,x+11.7,2,-8,.1,.8,.2,mat(0xd85b63));box(s,x+11.65,2,-8,.1,.2,.8,mat(0xd85b63));box(s,x,1,-6,9,1.5,6,mat(0xf0ded5));box(s,x,1.9,-6,8,.3,5,mat(0x7d99aa));box(s,x-10,1,4,4,2,2,mat(0x936d72));box(s,x-5,.04,4,8,.04,7,mat(0xc38e8d));box(s,x-5,.6,4,2.5,1.1,1.4,mat(0x8d695a));box(s,x+9,3,-14.6,6,3,.15,mat(0x7b9da9));box(s,x+9,3,-14.48,5.4,2.4,.08,mat(0xaec9cb));box(s,x+9,2.7,-14.4,.1,2.4,.06,materials.chrome);cylinder(s,x-11,1.6,-8,.08,.08,3,materials.chrome);box(s,x-11,3,-8,1,.4,1,mat(0xffe0b0,{emissive:0xf1a75a,emissiveIntensity:.6}));}}
  // A separate head faces each approach, so the visible signal always belongs
  // to the direction of travel (including the eastern district).
  const signals=[];const intersections=[];for(let x=-180;x<=180;x+=45)for(let z=-180;z<=180;z+=45)intersections.push([x,z]);for(let x=405;x<=540;x+=45)for(let z=-90;z<=90;z+=45)intersections.push([x,z]);
  for(const [x,z] of intersections)for(const [dx,dz,axis,faceX,faceZ] of [[8,8,'z',0,1],[-8,-8,'z',0,-1],[-8,8,'x',-1,0],[8,-8,'x',1,0]]){const px=x+dx,pz=z+dz;box(s,px,2.2,pz,.16,4.4,.16,materials.dark);box(s,px,4.6,pz,axis==='x'?.3:.55,.9,axis==='x'?.55:.3,materials.dark);signals.push({x:px+faceX*.17,z:pz+faceZ*.17,axis});}
  mergeStatic(s,scene);
  const galleryPanelLight=new THREE.Mesh(cube,new THREE.MeshBasicMaterial({color:0xff644c}));galleryPanelLight.position.set(815.38,2.5,GALLERY_PANEL.z);galleryPanelLight.scale.set(.08,.25,.25);scene.add(galleryPanelLight);
  const vaultJewels=[];for(const p of VAULT_LOOT){const gem=new THREE.Mesh(new THREE.OctahedronGeometry(.7),mat(0xf7c3ff,{emissive:0x9b3bbb}));gem.position.set(p.x,2.5,p.z);scene.add(gem);vaultJewels.push(gem);}
  const waterMaterial=new THREE.MeshStandardMaterial({color:0x4faab5,metalness:.4,roughness:.3});waterMaterial.onBeforeCompile=shader=>{shader.uniforms.uTime={value:0};shader.vertexShader='uniform float uTime;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.z += sin(position.x * .14 + uTime * 1.2) * .18 + sin(position.y * .1 - uTime) * .12;');waterMaterial.userData.shader=shader;};const water=new THREE.Mesh(new THREE.PlaneGeometry(165,410,50,60),waterMaterial);water.rotation.x=-Math.PI/2;water.position.set(317,-.38,0);scene.add(water);
  const jewels=[];for(let i=0;i<5;i++){const jewel=new THREE.Mesh(new THREE.OctahedronGeometry(.4),mat(0x80f5e8,{emissive:0x208f88}));jewel.position.set(696.8+i*1.6,2.5,-5);scene.add(jewel);jewels.push(jewel);}
  const foam=new THREE.Group(),foamMaterial=new THREE.MeshBasicMaterial({color:0xecffff,transparent:true,opacity:.45,depthWrite:false});
  for(let z=-190;z<=190;z+=20){if(Math.abs(z)<15)continue;const strip=new THREE.Mesh(new THREE.PlaneGeometry(1.3,15),foamMaterial);strip.rotation.x=-Math.PI/2;strip.position.set(236.5,-.03,z);foam.add(strip);}scene.add(foam);
  const starPositions=[];for(let i=0;i<180;i++){const a=i*2.399963,r=180+(i%7)*22;starPositions.push(Math.cos(a)*r,90+(i*31)%155,Math.sin(a)*r);}const starGeometry=new THREE.BufferGeometry();starGeometry.setAttribute('position',new THREE.Float32BufferAttribute(starPositions,3));const starMaterial=new THREE.PointsMaterial({color:0xe1edff,size:1.6,transparent:true,opacity:0,depthWrite:false,fog:false});const stars=new THREE.Points(starGeometry,starMaterial);stars.frustumCulled=false;scene.add(stars);
  const sun=new THREE.Mesh(new THREE.SphereGeometry(13,24,16),new THREE.MeshBasicMaterial({color:0xffeeaa,fog:false}));scene.add(sun);
  const glowCanvas=document.createElement('canvas');glowCanvas.width=128;glowCanvas.height=128;const glowCtx=glowCanvas.getContext('2d');const gradient=glowCtx.createRadialGradient(64,64,2,64,64,64);gradient.addColorStop(0,'rgba(255,247,195,.7)');gradient.addColorStop(.25,'rgba(255,218,142,.25)');gradient.addColorStop(1,'rgba(255,218,142,0)');glowCtx.fillStyle=gradient;glowCtx.fillRect(0,0,128,128);const sunGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(glowCanvas),transparent:true,depthWrite:false,fog:false}));sunGlow.scale.set(80,80,1);scene.add(sunGlow);
  const airplane=new THREE.Group();box(airplane,0,0,0,2,2,18,mat(0xe8e9e9));box(airplane,0,0,0,20,.25,4,mat(0xd4dcdd));box(airplane,0,2,7,.3,4,3,mat(0xd4dcdd));scene.add(airplane);
  for(let x=-500;x<=500;x+=80){const mountain=new THREE.Mesh(new THREE.ConeGeometry(75,70,5),mat(0x91a7b1));mountain.position.set(x,-7,-430+Math.random()*35);scene.add(mountain);}
  const moon=new THREE.Mesh(new THREE.SphereGeometry(8,20,12),new THREE.MeshBasicMaterial({color:0xe4ecff,fog:false}));scene.add(moon);
  const clouds=new THREE.Group(),cloudMaterial=new THREE.MeshLambertMaterial({color:0xffffff,transparent:true,opacity:.78,depthWrite:false});
  for(let i=0;i<38;i++){const cluster=new THREE.Group();cluster.position.set(rand(-300,300),rand(85,130),rand(-300,300));for(let n=0;n<4;n++){const cloud=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),cloudMaterial);cloud.position.set((n-1.5)*7,rand(-1,2),rand(-3,3));cloud.scale.set(rand(7,12),rand(2,4),rand(5,8));cluster.add(cloud);}clouds.add(cluster);}scene.add(clouds);
  const signalLamps=new THREE.InstancedMesh(cube,new THREE.MeshBasicMaterial({color:0xffffff}),signals.length),matrix=new THREE.Matrix4(),lightColor=new THREE.Color();
  signals.forEach((signal,index)=>{matrix.makeScale(signal.axis==='x'?.07:.3,.3,signal.axis==='x'?.3:.07);matrix.setPosition(signal.x,4.7,signal.z);signalLamps.setMatrixAt(index,matrix);signalLamps.setColorAt(index,lightColor.setHex(0xff503b));});signalLamps.instanceMatrix.needsUpdate=true;signalLamps.instanceColor.needsUpdate=true;signalLamps.frustumCulled=false;scene.add(signalLamps);

  const marker=new THREE.Mesh(new THREE.CylinderGeometry(4,4,12,32,1,true),new THREE.MeshBasicMaterial({color:0x74ffe2,transparent:true,opacity:.55,side:THREE.DoubleSide}));scene.add(marker);
  const ring=new THREE.Mesh(new THREE.RingGeometry(3.4,4.2,32),new THREE.MeshBasicMaterial({color:0x95ffeb,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=-5.9;marker.add(ring);
  interiorSign(scene,'ПАНЕЛЬ ОХРАНЫ',814,4,35);interiorSign(scene,'ПАТРОНЫ · $80',910.8,4,-9);interiorSign(scene,'НАПИТКИ · $20',1010,4,5);interiorSign(scene,'АПТЕЧКА · $100',1111,4,-8);
  // Static pools of light remain visible at every streetlamp, even at a distance.
  const lampGlowCanvas=document.createElement('canvas');lampGlowCanvas.width=128;lampGlowCanvas.height=128;const lampGlowCtx=lampGlowCanvas.getContext('2d'),lampGradient=lampGlowCtx.createRadialGradient(64,64,0,64,64,64);lampGradient.addColorStop(0,'rgba(255,211,143,.65)');lampGradient.addColorStop(.38,'rgba(255,185,104,.28)');lampGradient.addColorStop(1,'rgba(255,170,90,0)');lampGlowCtx.fillStyle=lampGradient;lampGlowCtx.fillRect(0,0,128,128);const lampGlowTexture=new THREE.CanvasTexture(lampGlowCanvas);lampGlowTexture.colorSpace=THREE.SRGBColorSpace;
  const lightPools=new THREE.InstancedMesh(new THREE.PlaneGeometry(24,24),new THREE.MeshBasicMaterial({map:lampGlowTexture,transparent:true,opacity:0,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}),streetLamps.length);const lightMatrix=new THREE.Matrix4(),rotation=new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2,0,0));streetLamps.forEach((p,i)=>{lightMatrix.compose(new THREE.Vector3(p.x,.13,p.z),rotation,new THREE.Vector3(1,1,1));lightPools.setMatrixAt(i,lightMatrix);});lightPools.instanceMatrix.needsUpdate=true;scene.add(lightPools);
  const garageDoor=new THREE.Group();garageDoor.position.set(GARAGE.x,0,GARAGE.z+10.65);const shutter=mat(0x526971,{metalness:.45,roughness:.5});box(garageDoor,0,2.1,0,19.5,4.2,.25,shutter);for(let y=.35;y<4.2;y+=.55)box(garageDoor,0,y,.14,19.4,.04,.04,materials.chrome);scene.add(garageDoor);interiorSign(scene,'ГАРАЖ · СВОЯ МАШИНА',GARAGE.x,6.7,GARAGE.z+11);
  const reflectionSky=createReflectionSky();
  return { garageDoor,obstacles,marker,clouds,streetLamps,lightPools,reflectionSky,sunDisc:sun,sunGlow,airplane,moon,jewels,vaultJewels,galleryPanelLight,signals,signalLamps,foam,stars,waterMaterial,litWindows:sharedLitWindow };
}
export function blocked(obstacles,x,z,r=1){
  if(x>1150)return x<1196+r||x>1204-r||z< -11+r||z>11-r;
  if(x>850){const center=x>1050?1100:x>950?1000:900;return x<center-14+r||x>center+14-r||z< -14+r||z>14-r;}
  if(x>760){if(x<784+r||x>816-r||z< -44+r||z>44-r)return true;for(const wall of [{x:791,z:20,hw:10,hd:.5},{x:809,z:0,hw:10,hd:.5},{x:791,z:-20,hw:10,hd:.5}])if(Math.abs(x-wall.x)<wall.hw+r&&Math.abs(z-wall.z)<wall.hd+r)return true;return false;}
  if(x>600)return x<686+r||x>714-r||z<-14+r||z>14-r || (Math.abs(x-700)<4+r&&Math.abs(z+5)<1+r);
  return x < -198 || x > 558 || z < -198 || z > 198 || obstacles.some(o=>Math.abs(x-o.x)<o.hw+r&&Math.abs(z-o.z)<o.hd+r);
}
// A 2D segment/rectangle test, used for witness line of sight and camera obstruction.
export function lineBlocked(obstacles,a,b){
  const room=roomOf(a);if(room!==roomOf(b))return true;
  const walls=room==='outside'?obstacles:room==='shop'?[{x:700,z:-5,hw:4,hd:1}]:room==='vault'?[{x:791,z:20,hw:10,hd:.5},{x:809,z:0,hw:10,hd:.5},{x:791,z:-20,hw:10,hd:.5}]:[];
  // Exact segment/axis-aligned rectangle intersection; sampling can miss thin walls.
  return walls.some(w=>{let lo=0,hi=1;for(const axis of ['x','z']){const origin=a[axis],delta=b[axis]-origin,half=axis==='x'?w.hw:w.hd,min=w[axis]-half,max=w[axis]+half;if(Math.abs(delta)<1e-9){if(origin<min||origin>max)return false;continue;}let t1=(min-origin)/delta,t2=(max-origin)/delta;if(t1>t2)[t1,t2]=[t2,t1];lo=Math.max(lo,t1);hi=Math.min(hi,t2);if(lo>hi)return false;}return true;});
}

/** First solid world impact on a projectile path, including thin interior partitions. */
export function firstWorldImpact(obstacles,start,end){
  const room=roomOf(start),walls=[];
  const add=(x,z,hw,hd,height=8)=>walls.push({min:{x:x-hw,y:0,z:z-hd},max:{x:x+hw,y:height,z:z+hd}});
  if(room==='outside'){for(const o of obstacles)add(o.x,o.z,o.hw,o.hd,o.height??8);}
  else{
    const bounds=room==='vault'?{x:800,halfX:17,halfZ:45,height:8}:room==='bus'?{x:1200,halfX:4.5,halfZ:12,height:4}: {x:room==='shop'?700:room==='armory'?900:room==='club'?1000:1100,halfX:15,halfZ:15,height:8};
    add(bounds.x-bounds.halfX,0,.3,bounds.halfZ,bounds.height);add(bounds.x+bounds.halfX,0,.3,bounds.halfZ,bounds.height);
    add(bounds.x,-bounds.halfZ,bounds.halfX,.3,bounds.height);add(bounds.x,bounds.halfZ,bounds.halfX,.3,bounds.height);
    walls.push({min:{x:bounds.x-bounds.halfX,y:bounds.height-.15,z:-bounds.halfZ},max:{x:bounds.x+bounds.halfX,y:bounds.height+.15,z:bounds.halfZ}});
    if(room==='shop')add(700,-5,4,1,2.1);
    if(room==='vault')for(const [x,z] of [[791,20],[809,0],[791,-20]])add(x,z,10,.5,6);
  }
  let fraction=Infinity;
  for(const wall of walls){const hit=segmentBoxFraction(start,end,wall);if(hit!==null&&hit<fraction)fraction=hit;}
  if(start.y>0&&end.y<=0)fraction=Math.min(fraction,start.y/(start.y-end.y));
  if(!Number.isFinite(fraction))return null;
  return {fraction,point:{x:start.x+(end.x-start.x)*fraction,y:start.y+(end.y-start.y)*fraction,z:start.z+(end.z-start.z)*fraction}};
}

export const HELIPAD = { x: -135, z: -135 };
export function makeHelicopter(){
  const h=new THREE.Group(),paint=mat(0x314c62,{metalness:.35,roughness:.45});
  box(h,0,1.55,0,2.8,1.7,5,paint);box(h,0,1.75,-2.53,2.2,1.05,.08,materials.glass);
  box(h,0,1.25,4.25,.55,.55,4,paint);box(h,0,2,6.3,.18,1.8,.7,paint);
  for(const x of [-1,1]){box(h,x,.35,0,.13,.13,5,materials.dark);box(h,x,.8,-1,.13,1,.13,materials.dark);box(h,x,.8,1,.13,1,.13,materials.dark);}
  const rotor=new THREE.Group();rotor.position.y=2.65;box(rotor,0,0,0,12,.12,.32,materials.dark);box(rotor,0,0,0,.32,.12,12,materials.dark);h.add(rotor);
  const pilot=new THREE.Group();box(pilot,-.55,1.55,-.7,.38,.45,.3,mat(0x5b99a0));box(pilot,-.55,1.92,-.7,.25,.3,.25,materials.skin);pilot.visible=false;h.add(pilot);
  h.userData={rotor,pilot};h.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return h;
}

export function makeBus(){
  const b=new THREE.Group(),paint=mat(0xe6d9cb,{metalness:.2,roughness:.55});box(b,0,1,0,3,1.5,8,paint);box(b,0,3.1,0,3,.2,8,paint);
  for(const x of [-1.42,1.42]){for(const z of [-3.6,-1,1,3.6])box(b,x,2,z,.14,2,.15,paint);box(b,x,2,0,.08,1.6,7,materials.glass);}
  box(b,0,2,-4,2.7,1.6,.08,materials.glass);box(b,0,2,4,2.7,1.6,.08,materials.glass);
  const wheels={};for(const x of [-1.4,1.4])for(const z of [-2.7,2.7]){const pivot=new THREE.Group();pivot.position.set(x,.5,z);const wheel=cylinder(pivot,0,0,0,.5,.5,.4,materials.tire,12);wheel.rotation.z=Math.PI/2;wheel.userData.isWheel=true;wheel.userData.wheelId=`${z<0?'front':'rear'}-${x<0?'left':'right'}`;wheels[wheel.userData.wheelId]={pivot,wheel,radius:.5};b.add(pivot);}
  const driver=new THREE.Group();box(driver,-.7,1.8,-2.8,.5,.8,.3,mat(0x517d87));box(driver,-.7,2.4,-2.8,.3,.3,.3,materials.skin);b.add(driver);
  const doors=new THREE.Group();doors.position.set(1.5,0,1.9);for(const z of [-.5,.5]){box(doors,0,1.55,z,.08,2.25,.9,mat(0x60737b));box(doors,.05,1.85,z,.04,1.2,.72,materials.glass);}b.add(doors);
  const passengers=[];for(const [x,z,color] of [[-.8,-.3,0xf18b83],[.8,.4,0x7cb5b0],[-.8,2.5,0xe9c989],[.8,-1.7,0xb09ad1],[-.8,1.1,0x75b9b2],[.8,2.5,0xe8c27b]]){const p=new THREE.Group();box(p,x,1.6,z,.5,.65,.35,mat(color));box(p,x,2.1,z,.27,.3,.27,materials.skin);b.add(p);p.visible=passengers.length<3;passengers.push(p);}
  b.userData={driver,doors,passengers,frontWheels:[wheels['front-left'].pivot,wheels['front-right'].pivot],wheels,vehicleKind:'bus'};return b;
}

export const SCOOTER_RENTAL = { x: -30, z: 9 };
export function makeScooter() {
  const scooter = new THREE.Group();
  const paint = mat(0x68e4cd, { metalness: .3, roughness: .45 });
  box(scooter,0,.35,0,.45,.18,1.5,paint);
  box(scooter,0,.9,-.58,.1,1.1,.1,materials.dark);
  box(scooter,0,1.45,-.58,.8,.08,.1,paint);
  const wheels={};for(const z of [-.65,.65]){const pivot=new THREE.Group();pivot.position.set(0,.22,z);const wheel=cylinder(pivot,0,0,0,.22,.22,.14,materials.tire,12);wheel.rotation.z=Math.PI/2;wheel.userData.isWheel=true;wheel.userData.wheelId=z<0?'front-left':'rear-left';wheels[wheel.userData.wheelId]={pivot,wheel,radius:.22};scooter.add(pivot);}
  const driver=makePerson(0x62bbaa);driver.scale.setScalar(.7);driver.position.set(0,.42,.25);driver.visible=false;scooter.add(driver);
  scooter.userData={driver,frontWheels:[],wheels,vehicleKind:'scooter'};return scooter;
}

/** Articulated visual driven by world-space joints; the original model can be restored. */
export function makeRagdollVisual(person){
  const u=person.userData, skin=u.head.material, clothing=u.torso.material, pants=u.legs[0].children[0].material, hair=u.hair.material;
  const original={scale:person.scale.clone(),rotation:person.rotation.clone(),children:person.children.map(child=>({child,visible:child.visible}))};
  for(const {child} of original.children)child.visible=false;
  person.rotation.set(0,0,0);person.scale.set(1,1,1);
  const model=new THREE.Group();person.add(model);
  const part=(material,zone)=>{const mesh=box(model,0,0,0,1,1,1,material);mesh.userData.hitZone=zone;return mesh;};
  return {model,original,torso:part(clothing,'body'),head:part(skin,'head'),hair:part(hair,'head'),leftUpperArm:part(skin,'limb'),leftLowerArm:part(skin,'limb'),rightUpperArm:part(skin,'limb'),rightLowerArm:part(skin,'limb'),leftUpperLeg:part(pants,'limb'),leftLowerLeg:part(pants,'limb'),rightUpperLeg:part(pants,'limb'),rightLowerLeg:part(pants,'limb')};
}
export function restoreRagdollVisual(person,visual){
  person.remove(visual.model);person.scale.copy(visual.original.scale);person.rotation.copy(visual.original.rotation);
  for(const {child,visible} of visual.original.children)child.visible=visible;
}
export function drawRagdoll(person,visual,points){
  const hip=points.hips;person.position.set(hip.x,hip.y,hip.z);const local=p=>new THREE.Vector3(p.x-hip.x,p.y-hip.y,p.z-hip.z);
  const up=new THREE.Vector3(0,1,0);
  const limb=(mesh,a,b,width,depth,trim=1)=>{const start=local(a),end=local(b),delta=end.clone().sub(start);mesh.position.copy(start).add(end).multiplyScalar(.5);mesh.scale.set(width,Math.max(.01,delta.length()*trim),depth);mesh.quaternion.setFromUnitVectors(up,delta.normalize());};
  limb(visual.torso,points.hips,points.head,.64,.34,.78);
  limb(visual.leftUpperArm,points.head,points.leftElbow,.18,.2,.8);limb(visual.leftLowerArm,points.leftElbow,points.leftHand,.17,.19);
  limb(visual.rightUpperArm,points.head,points.rightElbow,.18,.2,.8);limb(visual.rightLowerArm,points.rightElbow,points.rightHand,.17,.19);
  limb(visual.leftUpperLeg,points.hips,points.leftKnee,.24,.27);limb(visual.leftLowerLeg,points.leftKnee,points.leftFoot,.22,.25);
  limb(visual.rightUpperLeg,points.hips,points.rightKnee,.24,.27);limb(visual.rightLowerLeg,points.rightKnee,points.rightFoot,.22,.25);
  visual.head.position.copy(local(points.head));visual.head.scale.set(.38,.42,.34);
  visual.hair.position.copy(visual.head.position).add(new THREE.Vector3(0,.23,0));visual.hair.scale.set(.4,.1,.36);
}

export function makeEmergencyVehicle(type){
  if(type==='police')return makeCar(0xe5e7e9,true);
  const vehicle=makeCar(type==='medical'?0xf1f1e9:0xd44842);
  if(type==='medical'){
    box(vehicle,0,1.8,1.1,2.25,1.2,2.1,mat(0xf1f1e9));
    for(const x of [-1.14,1.14]){box(vehicle,x,1.8,1.1,.04,.8,.24,mat(0xe04a50));box(vehicle,x,1.8,1.1,.04,.24,.8,mat(0xe04a50));}
  }else{
    box(vehicle,0,1.65,1,2.3,.95,2.3,mat(0xd44842));box(vehicle,0,2.2,1,2.2,.15,2.4,materials.chrome);
    for(const x of [-.8,.8])box(vehicle,x,2.35,1,.08,.08,2.8,materials.chrome);
    for(let z=-.2;z<2.3;z+=.4)box(vehicle,0,2.36,z,1.7,.08,.08,materials.chrome);
  }
  box(vehicle,-.4,2.5,-.7,.5,.15,.35,mat(0xff4e5e,{emissive:0xff1834,emissiveIntensity:1}));
  box(vehicle,.4,2.5,-.7,.5,.15,.35,mat(0x58bbff,{emissive:0x006aff,emissiveIntensity:1}));
  return vehicle;
}
