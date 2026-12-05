import './style.css';
import * as THREE from 'three';
import { clamp, distance, nextWanted, speedStep, checkpoints } from './logic.js';

const $ = (id) => document.getElementById(id);
const ui = Object.fromEntries(['menu','loading','hud','pause','controls','prompt','toast','wanted','cash','health-bar','health-num','objective-title','objective-text','vehicle-info','speed','weapon-name'].map(id => [id, $(id)]));
const show = (el, yes = true) => el.classList.toggle('hidden', !yes);
let game, state = 'menu', toastTimer;
function toast(text) { ui.toast.textContent = text; show(ui.toast); clearTimeout(toastTimer); toastTimer = setTimeout(() => show(ui.toast, false), 3000); }
$('how').onclick = () => show(ui.controls);
$('close-controls').onclick = $('controls-play').onclick = () => show(ui.controls, false);
$('play').onclick = () => {
  show(ui.menu, false); show(ui.loading); state = 'loading';
  setTimeout(() => {
    try { if (!game) game = new Game(); game.reset(); state = 'playing'; show(ui.loading, false); show(ui.hud); toast('Добро пожаловать в Neon Coast'); }
    catch (error) { console.error(error); state = 'menu'; show(ui.loading, false); show(ui.menu); alert('Не удалось запустить 3D-графику. Проверьте поддержку WebGL и попробуйте снова.'); }
  }, 650);
};
$('resume').onclick = () => { state = 'playing'; show(ui.pause, false); };
$('to-menu').onclick = () => { state = 'menu'; show(ui.pause, false); show(ui.hud, false); show(ui.menu); if (game) game.clearKeys(); };
window.addEventListener('keydown', e => {
  if (e.code === 'Escape' && (state === 'playing' || state === 'paused')) {
    state = state === 'playing' ? 'paused' : 'playing'; show(ui.pause, state === 'paused'); if (game) game.clearKeys();
  }
});

const rand = (a,b) => a + Math.random() * (b-a);
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .8, ...extra });
const materials = {
  road: mat(0x343846), sidewalk: mat(0xb6a8a2), line: mat(0xe9d1a5), grass: mat(0x849a79),
  trunk: mat(0x7b5c4c), leaves: mat(0x277663), dark: mat(0x202731), glass: mat(0x477481, { metalness:.3, roughness:.25 }),
  skin: mat(0xd99b79), tire: mat(0x1b2026), chrome: mat(0xdad9cd, {metalness:.6,roughness:.35})
};
const boxGeometry = new THREE.BoxGeometry(1,1,1);
function box(parent, x,y,z,w,h,d, material, cast = false) {
  const mesh = new THREE.Mesh(boxGeometry, material); mesh.position.set(x,y,z); mesh.scale.set(w,h,d); mesh.castShadow = cast; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
function cylinder(parent,x,y,z,rt,rb,h,material,segments=8) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,segments),material); mesh.position.set(x,y,z); parent.add(mesh); return mesh;
}
function makePerson(shirt = 0xf18b83, pants = 0x334b59) {
  const p = new THREE.Group();
  const shirtMat = mat(shirt), pantsMat = mat(pants);
  box(p,0,1.24,0,.65,.75,.34,shirtMat,true); box(p,0,1.84,0,.38,.42,.34,materials.skin,true);
  box(p,0,2.07,.02,.4,.11,.36,materials.dark); // hair
  box(p,-.43,1.25,0,.18,.65,.2,materials.skin); box(p,.43,1.25,0,.18,.65,.2,materials.skin);
  const left=box(p,-.17,.43,0,.24,.85,.27,pantsMat,true), right=box(p,.17,.43,0,.24,.85,.27,pantsMat,true);
  box(p,-.17,.06,-.06,.25,.12,.4,materials.dark); box(p,.17,.06,-.06,.25,.12,.4,materials.dark);
  p.userData.legs = [left,right]; return p;
}
function makeCar(color = 0xf37b9e, police = false) {
  const c = new THREE.Group(), paint = mat(color,{metalness:.35,roughness:.4});
  box(c,0,.75,0,2.7,.65,5.1,paint,true); box(c,0,1.25,.25,2.35,.7,2.65,paint,true);
  box(c,0,1.31,-1.05,2.18,.55,.08,materials.glass); box(c,0,1.31,1.56,2.18,.5,.08,materials.glass);
  box(c,-1.19,1.3,.25,.05,.48,2.35,materials.glass); box(c,1.19,1.3,.25,.05,.48,2.35,materials.glass);
  box(c,0,.65,-2.58,2.3,.14,.1,materials.chrome); box(c,0,.65,2.58,2.3,.14,.1,materials.chrome);
  const light = mat(0xffedb1,{emissive:0xffbd72,emissiveIntensity:.7});
  box(c,-.9,.85,-2.57,.45,.2,.06,light); box(c,.9,.85,-2.57,.45,.2,.06,light);
  const tail = mat(0xf04962,{emissive:0xdb204c,emissiveIntensity:.6});
  box(c,-.9,.85,2.57,.45,.2,.06,tail); box(c,.9,.85,2.57,.45,.2,.06,tail);
  for (const x of [-1.32,1.32]) for (const z of [-1.65,1.65]) { const wheel = cylinder(c,x,.42,z,.42,.42,.3,materials.tire,12); wheel.rotation.z=Math.PI/2; }
  if (police) { box(c,0,1.72,.1,1,.16,.3,mat(0x323342)); box(c,-.25,1.82,.1,.42,.1,.28,mat(0xff496a,{emissive:0xff0033})); box(c,.25,1.82,.1,.42,.1,.28,mat(0x58bbff,{emissive:0x006aff})); }
  return c;
}
class Game {
  constructor() {
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0xeaa39a); this.scene.fog = new THREE.Fog(0xeaa39a, 110, 320);
    this.camera = new THREE.PerspectiveCamera(55, innerWidth/innerHeight,.1,600);
    this.renderer = new THREE.WebGLRenderer({antialias:true, powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); this.renderer.setSize(innerWidth,innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace; this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.15;
    $('game').appendChild(this.renderer.domElement);
    this.scene.add(new THREE.HemisphereLight(0xb8e8fa,0x9f6980,2.2));
    const sun = new THREE.DirectionalLight(0xffd1a1,2.4); sun.position.set(-80,100,50); this.scene.add(sun);
    this.buildWorld();
    this.player = makePerson(0xf4d4bd,0x335064); this.scene.add(this.player);
    this.cars = []; this.people = []; this.police = []; this.effects = [];
    this.keys = {}; this.yaw = 0; this.dragging = false;
    window.addEventListener('resize', () => {this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(innerWidth,innerHeight)});
    window.addEventListener('keydown', e => { if (state !== 'playing') return; this.keys[e.code]=true; if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault(); if (e.code==='KeyE' && !e.repeat) this.interact(); });
    window.addEventListener('keyup', e => { this.keys[e.code]=false; });
    window.addEventListener('blur', () => this.clearKeys());
    this.renderer.domElement.addEventListener('mousedown', e => { if(state==='playing' && e.button===0) this.dragging=true; });
    window.addEventListener('mouseup', () => this.dragging=false);
    window.addEventListener('mousemove', e => { if(state==='playing' && this.dragging) this.yaw -= e.movementX * .004; });
    this.clock = new THREE.Clock(); this.animate();
  }
  clearKeys() { this.keys={}; this.dragging=false; }
  buildWorld() {
    const s=this.scene; this.obstacles=[];
    box(s,0,-.2,0,320,.3,320,materials.grass);
    box(s,210,-.45,0,110,.3,450,mat(0x56b6b6,{metalness:.2,roughness:.35}));
    box(s,156,-.1,0,20,.2,320,mat(0xe5c69a));
    // Streets form an evenly spaced grid; all building blocks sit between them.
    for(let n=-135;n<=135;n+=45) {
      box(s,n,.01,0,13,.08,310,materials.road); box(s,0,.02,n,310,.08,13,materials.road);
      for(let p=-150;p<150;p+=8) { box(s,n,.07,p,.18,.02,3,materials.line); box(s,p,.08,n,3,.02,.18,materials.line); }
    }
    const palette=[0xe9b8ab,0xe9d2bb,0xc6c5bc,0xb0c7c2,0xdba4b2,0xe3c4a8];
    for(let ix=-3;ix<3;ix++) for(let iz=-3;iz<3;iz++) {
      const x=ix*45+22.5,z=iz*45+22.5;
      box(s,x,.1,z,31,.2,31,materials.sidewalk);
      if ((ix===0 && iz===0) || (ix===-1 && iz===0)) { // little park
        box(s,x,.24,z,27,.2,27,materials.grass); for(let i=-1;i<=1;i++) this.palm(x+i*9,z+8); continue;
      }
      const height=rand(10,29), width=rand(19,25), depth=rand(19,25), color=palette[(ix+iz+12)%palette.length];
      box(s,x,height/2+.2,z,width,height,depth,mat(color),true);
      box(s,x,height+.5,z,width+1,.7,depth+1,mat(0xf5ded0));
      // Art deco facade lines and dark windows, facing the roads.
      const windowMat=mat(0x46606a,{emissive:0x513c4b,emissiveIntensity:.3});
      for(let y=3;y<height-1;y+=3.6) for(let a=-width/2+2;a<width/2-1;a+=4) {
        box(s,x+a,y,z-depth/2-.03,1.7,2,.08,windowMat); box(s,x+a,y,z+depth/2+.03,1.7,2,.08,windowMat);
      }
      for(let y=3;y<height-1;y+=3.6) for(let a=-depth/2+2;a<depth/2-1;a+=4) {
        box(s,x-width/2-.03,y,z+a,.08,2,1.7,windowMat); box(s,x+width/2+.03,y,z+a,.08,2,1.7,windowMat);
      }
      const neon=mat((ix+iz)%2===0?0xff709d:0x70e8de,{emissive:(ix+iz)%2===0?0xff337a:0x38d5c7,emissiveIntensity:.8});
      box(s,x,2,z-depth/2-.1,width,.13,.13,neon); box(s,x,height-1,z-depth/2-.1,width,.13,.13,neon);
      this.obstacles.push({x,z,hw:width/2+1,hd:depth/2+1});
      this.palm(x-13,z-13); this.palm(x+13,z+13);
    }
    for(let z=-140;z<=140;z+=25) this.palm(151,z);
    // Sunset disc.
    const disc=new THREE.Mesh(new THREE.SphereGeometry(15,24,16),new THREE.MeshBasicMaterial({color:0xffc39e})); disc.position.set(-155,45,-240); s.add(disc);
    const markerMat=new THREE.MeshBasicMaterial({color:0x74ffe2,transparent:true,opacity:.55,side:THREE.DoubleSide});
    this.marker=new THREE.Mesh(new THREE.CylinderGeometry(4,4,12,32,1,true),markerMat); s.add(this.marker);
    const ring=new THREE.Mesh(new THREE.RingGeometry(3.4,4.2,32),new THREE.MeshBasicMaterial({color:0x95ffeb,side:THREE.DoubleSide})); ring.rotation.x=-Math.PI/2;ring.position.y=-5.9;this.marker.add(ring);
  }
  palm(x,z) {
    const p=new THREE.Group();p.position.set(x,0,z);cylinder(p,0,4,0,.27,.45,8,materials.trunk,7);
    for(let i=0;i<7;i++){const leaf=new THREE.Mesh(new THREE.ConeGeometry(.65,5,5),materials.leaves);leaf.position.set(Math.sin(i*Math.PI*2/7)*1.8,8.1,Math.cos(i*Math.PI*2/7)*1.8);leaf.rotation.z=Math.sin(i*Math.PI*2/7)*1.1;leaf.rotation.x=Math.cos(i*Math.PI*2/7)*-1.1;p.add(leaf)}this.scene.add(p);
  }
  reset() {
    for (const a of [...this.cars,...this.people,...this.police]) this.scene.remove(a.mesh);
    for (const effect of this.effects) this.scene.remove(effect.mesh);
    this.cars=[];this.people=[];this.police=[];this.effects=[];this.clearKeys();
    this.player.position.set(3,0,8);this.player.rotation.y=0;this.player.visible=true;this.yaw=0;this.car=null;this.health=100;this.money=0;this.wanted=0;this.crimeTimer=0;this.mission=0;this.shotCooldown=0;this.policeTimer=0;
    const cars=[[7,0,0,0xfa759f],[-5,-40,Math.PI,0x5ce0cf],[50,5,Math.PI/2,0xffc761],[-85,4,0,0xa4b6e8],[4,90,0,0xe6e2d9],[90,-40,0,0xf18075]];
    for (const [x,z,a,c] of cars) {const mesh=makeCar(c);mesh.position.set(x,0,z);mesh.rotation.y=a;this.scene.add(mesh);this.cars.push({mesh,angle:a,speed:0});}
    const shirts=[0xe77d83,0x75b9b2,0xe8c27b,0xb09ad1,0xeeeecc];
    for(let i=0;i<22;i++){let x,z; if(i<11){x=rand(-130,130);z=Math.round(rand(-2,2))*45+rand(8,11)}else{x=Math.round(rand(-2,2))*45+rand(8,11);z=rand(-130,130)}const mesh=makePerson(shirts[i%shirts.length],0x40515a);mesh.scale.setScalar(.9);mesh.position.set(x,0,z);this.scene.add(mesh);this.people.push({mesh,angle:rand(0,Math.PI*2),timer:rand(1,4),alive:true});}
    this.updateHud(); this.setMarker(); this.camera.position.set(3,9,23); this.camera.lookAt(3,1,8);
  }
  setMarker(){const p=checkpoints[this.mission % checkpoints.length];this.marker.position.set(p.x,6,p.z);ui['objective-text'].textContent=`Доберись до точки: ${p.name}`;}
  interact() {
    if(this.car){ const c=this.car; const side=new THREE.Vector3(Math.cos(c.angle)*3.2,0,Math.sin(c.angle)*3.2); let p=c.mesh.position.clone().add(side); if(this.blocked(p.x,p.z,0.5)) p=c.mesh.position.clone().sub(side); if(this.blocked(p.x,p.z,.5)) {toast('Здесь нельзя выйти');return;} this.player.position.copy(p);this.player.visible=true;c.speed=0;this.car=null;show(ui['vehicle-info'],false);toast('Ты вышел из машины');return; }
    const near=this.cars.find(c=>distance(c.mesh.position,this.player.position)<5);
    if(near){this.car=near;this.player.visible=false;this.yaw=near.angle;show(ui['vehicle-info']);toast('Ты за рулём. W / S — газ и тормоз');}
  }
  blocked(x,z,r=1){return x < -153 || x > 150 || z < -153 || z > 153 || this.obstacles.some(o=>Math.abs(x-o.x)<o.hw+r && Math.abs(z-o.z)<o.hd+r);}
  addCrime(){this.wanted=nextWanted(this.wanted);this.crimeTimer=25;this.updateHud();}
  shoot(){
    if(this.shotCooldown>0 || this.car)return;this.shotCooldown=.35;
    const forward=new THREE.Vector3(Math.sin(this.yaw),0,-Math.cos(this.yaw));const origin=this.player.position.clone().add(new THREE.Vector3(0,1.3,0));
    let hitDist=45, target=null;
    for(const p of [...this.people,...this.police]){if(p.alive===false)continue;const diff=p.mesh.position.clone().sub(this.player.position);const along=diff.dot(forward);const across=Math.abs(diff.x*forward.z-diff.z*forward.x);if(along>0 && along<hitDist && across<1.5){hitDist=along;target=p;}}
    const end=origin.clone().addScaledVector(forward,hitDist); const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([origin,end]),new THREE.LineBasicMaterial({color:0xffefb0}));this.scene.add(line);this.effects.push({mesh:line,time:.1});
    if(target){target.alive=false;target.mesh.rotation.z=Math.PI/2;target.mesh.position.y=.3;this.addCrime();toast('Полиция обратила на тебя внимание');}
  }
  updateHud(){ui.wanted.textContent='★'.repeat(this.wanted)+'☆'.repeat(5-this.wanted);ui.cash.textContent=`$ ${this.money.toLocaleString('ru-RU')}`;ui['health-bar'].style.width=`${this.health}%`;ui['health-num'].textContent=Math.ceil(this.health);}
  update(dt,t){
    this.shotCooldown=Math.max(0,this.shotCooldown-dt);
    if(this.keys.Space)this.shoot();
    const target=this.car?this.car.mesh:this.player;
    if(this.car){
      const car=this.car;const throttle=(this.keys.KeyW||this.keys.ArrowUp?1:0)-(this.keys.KeyS||this.keys.ArrowDown?1:0);const steer=(this.keys.KeyA||this.keys.ArrowLeft?1:0)-(this.keys.KeyD||this.keys.ArrowRight?1:0);
      car.speed=speedStep(car.speed,throttle,dt);car.angle+=steer*dt*1.5*clamp(car.speed/8,-1,1);car.mesh.rotation.y=car.angle;
      const nx=car.mesh.position.x+Math.sin(car.angle)*car.speed*dt,nz=car.mesh.position.z-Math.cos(car.angle)*car.speed*dt;
      if(!this.blocked(nx,nz,2)){car.mesh.position.x=nx;car.mesh.position.z=nz;}else car.speed*=-.2;
      ui.speed.textContent=Math.round(Math.abs(car.speed)*3.6);this.yaw=THREE.MathUtils.lerp(this.yaw,car.angle,Math.min(1,dt*2));
      for(const p of this.people){if(p.alive && Math.abs(car.speed)>5 && distance(p.mesh.position,car.mesh.position)<2.4){p.alive=false;p.mesh.rotation.z=Math.PI/2;p.mesh.position.y=.3;car.speed*=.7;this.addCrime();toast('На тебя объявлена охота');}}
    }else{
      const forward=(this.keys.KeyW||this.keys.ArrowUp?1:0)-(this.keys.KeyS||this.keys.ArrowDown?1:0),side=(this.keys.KeyD||this.keys.ArrowRight?1:0)-(this.keys.KeyA||this.keys.ArrowLeft?1:0);
      if(forward||side){const v=new THREE.Vector3(Math.sin(this.yaw)*forward+Math.cos(this.yaw)*side,0,-Math.cos(this.yaw)*forward+Math.sin(this.yaw)*side).normalize();const speed=(this.keys.ShiftLeft||this.keys.ShiftRight)?11:6;const nx=this.player.position.x+v.x*speed*dt,nz=this.player.position.z+v.z*speed*dt;if(!this.blocked(nx,this.player.position.z,.5))this.player.position.x=nx;if(!this.blocked(this.player.position.x,nz,.5))this.player.position.z=nz;this.player.rotation.y=Math.atan2(-v.x,-v.z);this.player.userData.legs[0].rotation.x=Math.sin(t*10)*.5;this.player.userData.legs[1].rotation.x=-Math.sin(t*10)*.5;}
      else {this.player.userData.legs.forEach(leg=>leg.rotation.x=0);}
    }
    for(const p of this.people){if(!p.alive)continue;p.timer-=dt;if(p.timer<=0){p.angle+=rand(-1.7,1.7);p.timer=rand(1,4)}const x=p.mesh.position.x+Math.sin(p.angle)*dt*1.6,z=p.mesh.position.z-Math.cos(p.angle)*dt*1.6;if(!this.blocked(x,z,.5)){p.mesh.position.x=x;p.mesh.position.z=z}else p.angle+=Math.PI;p.mesh.rotation.y=p.angle;p.mesh.userData.legs[0].rotation.x=Math.sin(t*6)*.4;p.mesh.userData.legs[1].rotation.x=-Math.sin(t*6)*.4;}
    if(this.wanted){this.crimeTimer-=dt;this.policeTimer-=dt;if(this.policeTimer<=0 && this.police.filter(p=>p.alive).length<Math.min(this.wanted,3)){this.spawnPolice(target.position);this.policeTimer=7;}if(this.crimeTimer<=0){this.wanted--;this.crimeTimer=20;this.updateHud();}}
    for(const cop of this.police){if(!cop.alive)continue;const d=target.position.clone().sub(cop.mesh.position);d.y=0;const len=d.length();if(len>3){d.normalize();const nx=cop.mesh.position.x+d.x*dt*4,nz=cop.mesh.position.z+d.z*dt*4;if(!this.blocked(nx,nz,.5)){cop.mesh.position.x=nx;cop.mesh.position.z=nz;}cop.mesh.rotation.y=Math.atan2(-d.x,-d.z);}else{this.health=Math.max(0,this.health-dt*7);this.updateHud();if(this.health<=0){this.health=100;this.money=Math.max(0,this.money-500);this.wanted=0;this.crimeTimer=0;if(this.car){this.car.speed=0;this.car=null;show(ui['vehicle-info'],false);}this.player.visible=true;this.player.position.set(3,0,8);for(const p of this.police)this.scene.remove(p.mesh);this.police=[];this.updateHud();toast('Ты очнулся в городе. Больница забрала $500');break;}}}
    if(distance(target.position,this.marker.position)<6){this.money+=500;this.mission++;this.setMarker();this.updateHud();toast('Контрольная точка пройдена: +$500');}
    this.marker.material.opacity=.35+Math.sin(t*3)*.12;this.marker.rotation.y+=dt*.3;
    for(const effect of this.effects)effect.time-=dt;for(const effect of this.effects.filter(e=>e.time<=0)){this.scene.remove(effect.mesh);effect.mesh.geometry.dispose();effect.mesh.material.dispose();}this.effects=this.effects.filter(e=>e.time>0);
    const near=!this.car&&this.cars.some(c=>distance(c.mesh.position,this.player.position)<5);show(ui.prompt,near);if(near)ui.prompt.textContent='E  —  СЕСТЬ В МАШИНУ';
    const cameraTarget=target.position.clone().add(new THREE.Vector3(0,1.4,0));const desired=cameraTarget.clone().add(new THREE.Vector3(-Math.sin(this.yaw)*13,8,Math.cos(this.yaw)*13));this.camera.position.lerp(desired,1-Math.exp(-dt*5));this.camera.lookAt(cameraTarget);
    this.drawMap(target.position);
  }
  spawnPolice(pos){let x=clamp(pos.x+rand(-20,20),-145,145),z=clamp(pos.z+rand(-20,20),-145,145);if(this.blocked(x,z,1)){x=clamp(pos.x+8,-145,145);z=pos.z;}const mesh=makePerson(0x273f6a,0x283a53);mesh.position.set(x,0,z);this.scene.add(mesh);this.police.push({mesh,alive:true});}
  drawMap(pos){const c=$('minimap'),ctx=c.getContext('2d'),scale=1.1;ctx.clearRect(0,0,170,170);ctx.fillStyle='#1c3033';ctx.fillRect(0,0,170,170);ctx.save();ctx.translate(85,85);ctx.scale(scale,scale);ctx.translate(-pos.x,-pos.z);ctx.fillStyle='#58616a';for(let n=-135;n<=135;n+=45){ctx.fillRect(n-6.5,-160,13,320);ctx.fillRect(-160,n-6.5,320,13);}ctx.fillStyle='#d8be91';ctx.fillRect(150,-160,12,320);ctx.fillStyle='#4aa8aa';ctx.fillRect(162,-160,100,320);const point=checkpoints[this.mission%checkpoints.length];ctx.fillStyle='#84f6e0';ctx.beginPath();ctx.arc(point.x,point.z,4,0,Math.PI*2);ctx.fill();for(const cop of this.police){if(cop.alive){ctx.fillStyle='#ff6b87';ctx.fillRect(cop.mesh.position.x-2,cop.mesh.position.z-2,4,4)}}ctx.restore();ctx.save();ctx.translate(85,85);ctx.rotate(this.yaw);ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(-5,5);ctx.lineTo(0,3);ctx.lineTo(5,5);ctx.closePath();ctx.fill();ctx.restore();}
  animate(){requestAnimationFrame(()=>this.animate());const dt=Math.min(this.clock.getDelta(),.05);if(state==='playing')this.update(dt,performance.now()/1000);if(state==='playing'||state==='paused')this.renderer.render(this.scene,this.camera);}
}
