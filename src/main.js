import './style.css';
import * as THREE from 'three';
import { clamp, distance, nextWanted, speedStep, steerStep, turnRate, staminaStep, jumpStep, checkpoints, snapRoad, streetRoute } from './logic.js';
import { AudioEngine } from './audio.js';
import { createWorld, makePerson, makeCar, box, mat, materials, blocked, lineBlocked, isInside, isWater, STORE_DOOR, INSIDE_EXIT, JEWELS } from './world.js';

const $ = id => document.getElementById(id);
const show = (el, visible = true) => el.classList.toggle('hidden', !visible);
const ui = Object.fromEntries(['menu','loading','hud','pause','controls','settings','prompt','toast','wanted','cash','health-bar','health-num','stamina-bar','objective-text','vehicle-info','speed','weapon-name','weapon-wheel','phone','robbery-progress','robbery-text','robbery-bar'].map(id => [id,$(id)]));
const defaults={forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',sprint:'ShiftLeft',interact:'KeyE',jump:'Space',crouch:'KeyC',view:'KeyV',wheel:'KeyQ',phone:'ArrowUp'};
const labels={forward:'Вперёд',back:'Назад',left:'Влево',right:'Вправо',sprint:'Бег',interact:'Действие',jump:'Прыжок / тормоз',crouch:'Присесть',view:'Вид камеры',wheel:'Оружие',phone:'Телефон'};
let saved={};try{saved=JSON.parse(localStorage.getItem('neon-settings')||'{}');}catch{}
const settings={quality:'high',skin:'0',master:55,effects:70,ambient:35,sensitivity:4,...saved,bindings:{...defaults,...saved.bindings}};
const sound=new AudioEngine();
let game=null,state='menu',toastTimer,settingsFrom='menu',rebind=null;
const weapons=[{name:'БЕЗ ОРУЖИЯ',kind:'hands',delay:.5,range:2.2},{name:'ПИСТОЛЕТ',kind:'pistol',delay:.33,range:52},{name:'ПИСТОЛЕТ-ПУЛЕМЁТ',kind:'smg',delay:.11,range:45},{name:'ДРОБОВИК',kind:'shotgun',delay:.8,range:28}];
function saveSettings(){try{localStorage.setItem('neon-settings',JSON.stringify(settings));}catch{}}
function toast(text){ui.toast.textContent=text;show(ui.toast);clearTimeout(toastTimer);toastTimer=setTimeout(()=>show(ui.toast,false),3300);}
function applySettings(){sound.master=settings.master/100;sound.effects=settings.effects/100;sound.ambient=settings.ambient/100;if(game){game.applyQuality();game.applySkin();}saveSettings();}
for(const [id,key] of [['quality','quality'],['skin','skin'],['master-volume','master'],['effects-volume','effects'],['ambient-volume','ambient'],['sensitivity','sensitivity']]){const el=$(id);el.value=settings[key];el.addEventListener('input',()=>{settings[key]=el.type==='range'?Number(el.value):el.value;applySettings();});}
function renderBindings(){const root=$('bindings');root.replaceChildren();for(const [action,label] of Object.entries(labels)){const b=document.createElement('button');b.type='button';b.innerHTML=`${label}<b>${settings.bindings[action]}</b>`;b.addEventListener('click',()=>{rebind=action;renderBindings();});if(rebind===action){b.classList.add('waiting');b.querySelector('b').textContent='НАЖМИ КЛАВИШУ';}root.append(b);}}
window.addEventListener('keydown',e=>{if(!rebind||ui.settings.classList.contains('hidden'))return;e.preventDefault();e.stopImmediatePropagation();if(e.code!=='Escape'&&!Object.values(settings.bindings).some((v)=>v===e.code)){settings.bindings[rebind]=e.code;applySettings();}else if(e.code!=='Escape'){toast('Эта клавиша уже занята');}rebind=null;renderBindings();},true);
function openSettings(from){settingsFrom=from;show(ui.pause,false);show(ui.settings);renderBindings();}
function closeSettings(){rebind=null;show(ui.settings,false);if(settingsFrom==='pause')show(ui.pause);}
$('settings-open').onclick=()=>openSettings('menu');$('pause-settings').onclick=()=>openSettings('pause');$('settings-close').onclick=$('settings-done').onclick=closeSettings;
$('how').onclick=()=>show(ui.controls);$('close-controls').onclick=$('controls-play').onclick=()=>show(ui.controls,false);
$('exit-game').onclick=()=>{if(window.desktop)window.desktop.quit();else alert('Для выхода закройте вкладку браузера.');};
$('play').onclick=()=>{sound.start();show(ui.menu,false);show(ui.loading);state='loading';setTimeout(()=>{try{if(!game)game=new Game();game.reset();state='playing';show(ui.loading,false);show(ui.hud);toast('Кликни по игре, чтобы захватить мышь');}catch(error){console.error(error);state='menu';show(ui.loading,false);show(ui.menu);alert('Не удалось запустить 3D-графику. Проверьте поддержку WebGL.');}},400);};
function pauseGame(){if(state!=='playing')return;state='paused';game?.clearKeys();show(ui['weapon-wheel'],false);show(ui.phone,false);game?.unlock();show(ui.pause);game?.drawWorldMap();}
function resumeGame(){if(state!=='paused')return;state='playing';show(ui.pause,false);game?.requestLock();}
$('resume').onclick=resumeGame;$('to-menu').onclick=()=>{state='menu';show(ui.pause,false);show(ui.hud,false);show(ui.menu);game?.unlock();game?.clearKeys();};
$('phone-close').onclick=()=>show(ui.phone,false);
$('phone-route').onclick=()=>{if(!game)return;game.waypoint={...STORE_DOOR};show(ui.phone,false);toast('Магазин отмечен на карте');game.requestLock();};
$('phone-heal').onclick=()=>{if(!game)return;if(game.money>=200){game.money-=200;game.health=Math.min(100,game.health+50);game.updateHud();toast('Аптечка использована');}else toast('Нужно $200');show(ui.phone,false);game.requestLock();};
window.addEventListener('keydown',e=>{if(e.code==='Escape'){if(!ui.settings.classList.contains('hidden')){closeSettings();return;}if(!ui.controls.classList.contains('hidden')){show(ui.controls,false);return;}if(state==='playing'){e.preventDefault();pauseGame();}}});
const rand=(a,b)=>a+Math.random()*(b-a), wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));

class Game {
  constructor(){
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0xeaa39a);this.scene.fog=new THREE.Fog(0xeaa39a,120,390);
    this.camera=new THREE.PerspectiveCamera(58,innerWidth/innerHeight,.08,900);this.scene.add(this.camera);
    this.renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});this.renderer.setSize(innerWidth,innerHeight);this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.15;$('game').append(this.renderer.domElement);
    this.scene.add(new THREE.HemisphereLight(0xb8e8fa,0x9f6980,2.2));const sun=new THREE.DirectionalLight(0xffd1a1,2.4);sun.position.set(-80,100,50);this.scene.add(sun);
    const world=createWorld(this.scene);Object.assign(this,world);
    this.player=makePerson();this.scene.add(this.player);this.cars=[];this.people=[];this.police=[];this.effects=[];this.dogs=[];
    if(import.meta.env.DEV)window.__neonGame=this;this.keys={};this.mouse={left:false,right:false};
    this.hands=new THREE.Group();this.camera.add(this.hands);box(this.hands,-.32,-.4,-.65,.15,.17,.65,materials.skin);box(this.hands,.32,-.4,-.65,.15,.17,.65,materials.skin);this.gun=box(this.hands,.23,-.32,-.95,.14,.18,.6,materials.dark);
    this.applyQuality();this.applySkin();this.bindInput();this.clock=new THREE.Clock();this.animate();
  }
  applyQuality(){const ratio=settings.quality==='high'?Math.min(devicePixelRatio,2):settings.quality==='medium'?Math.min(devicePixelRatio,1.2):.75;this.renderer.setPixelRatio(ratio);this.scene.fog.far=settings.quality==='low'?230:settings.quality==='medium'?300:390;}
  applySkin(){const colors=[0xf4d4bd,0x5ac9be,0x303c4d];if(this.player?.children[0])this.player.children[0].material=mat(colors[Number(settings.skin)]||colors[0]);}
  bindInput(){
    window.addEventListener('resize',()=>{this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(innerWidth,innerHeight);});
    window.addEventListener('keydown',e=>{if(state!=='playing')return;if(Object.values(settings.bindings).includes(e.code)||['ArrowDown','Space'].includes(e.code))e.preventDefault();this.keys[e.code]=true;if(e.repeat)return;
      if(e.code===settings.bindings.interact)this.interact();
      if(e.code===settings.bindings.jump&&!this.car&&this.jumpY===0&&!isWater(this.player.position))this.jumpVelocity=5.5;
      if(e.code===settings.bindings.crouch&&!this.car)this.crouched=!this.crouched;
      if(e.code===settings.bindings.view){this.firstPerson=!this.firstPerson;toast(this.firstPerson?'Вид от первого лица':'Вид от третьего лица');}
      if(e.code===settings.bindings.wheel)this.openWheel();
      if(e.code===settings.bindings.phone){const opening=ui.phone.classList.contains('hidden');show(ui.phone,opening);if(opening)this.unlock();else this.requestLock();}else if(e.code==='ArrowDown'&&!ui.phone.classList.contains('hidden')){show(ui.phone,false);this.requestLock();}
    });
    window.addEventListener('keyup',e=>{this.keys[e.code]=false;if(e.code===settings.bindings.wheel&&!ui['weapon-wheel'].classList.contains('hidden'))this.closeWheel();});
    window.addEventListener('blur',()=>this.clearKeys());
    this.renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
    this.renderer.domElement.addEventListener('mousedown',e=>{if(state!=='playing')return;sound.start();if(document.pointerLockElement!==this.renderer.domElement){this.requestLock();return;}if(e.button===0)this.mouse.left=true;if(e.button===2)this.mouse.right=true;});
    window.addEventListener('mouseup',e=>{if(e.button===0)this.mouse.left=false;if(e.button===2)this.mouse.right=false;});
    window.addEventListener('mousemove',e=>{if(state!=='playing'||document.pointerLockElement!==this.renderer.domElement)return;this.lastLook=performance.now()/1000;this.yaw+=e.movementX*(.0007*settings.sensitivity);this.pitch=clamp(this.pitch-e.movementY*(.0007*settings.sensitivity),-.85,.6);});
    window.addEventListener('wheel',e=>{if(state!=='playing'||!ui.phone.classList.contains('hidden'))return;e.preventDefault();this.selectWeapon((this.weapon+(e.deltaY>0?1:-1)+weapons.length)%weapons.length);},{passive:false});
    document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement===this.renderer.domElement){if(state!=='playing'||!ui.phone.classList.contains('hidden')||!ui['weapon-wheel'].classList.contains('hidden'))this.unlock();}else{this.mouse.left=false;this.mouse.right=false;if(this.intentionalUnlock)this.intentionalUnlock=false;else if(state==='playing')pauseGame();}});
    const map=$('world-map');map.addEventListener('wheel',e=>{e.preventDefault();this.mapZoom=clamp(this.mapZoom+(e.deltaY<0?.2:-.2),.7,2.8);this.drawWorldMap();},{passive:false});
    map.addEventListener('click',e=>{const r=map.getBoundingClientRect(),p=this.car?.mesh.position||this.player.position;const scale=this.mapScale();const x=(e.clientX-r.left)/r.width*map.width,z=(e.clientY-r.top)/r.height*map.height;this.waypoint=snapRoad({x:clamp((x-map.width/2)/scale,-180,180),z:clamp((z-map.height/2)/scale,-180,180)});if(isInside(p))toast('Метка установлена снаружи');this.drawWorldMap();});
  }
  requestLock(){if(state==='playing'&&this.renderer.domElement.requestPointerLock){const result=this.renderer.domElement.requestPointerLock();result?.catch?.(()=>{});}}
  unlock(){if(document.pointerLockElement===this.renderer.domElement){this.intentionalUnlock=true;document.exitPointerLock();}}
  clearKeys(){this.keys={};this.mouse={left:false,right:false};}
  down(action){return !!this.keys[settings.bindings[action]];}
  openWheel(){if(this.car)return;this.unlock();const root=$('weapon-options');root.replaceChildren();weapons.forEach((w,i)=>{const button=document.createElement('button');button.textContent=w.name;button.classList.toggle('selected',i===this.weapon);button.addEventListener('mouseenter',()=>{this.wheelChoice=i;});button.addEventListener('click',()=>{this.wheelChoice=i;this.closeWheel();});root.append(button);});this.wheelChoice=this.weapon;show(ui['weapon-wheel']);}
  closeWheel(){if(ui['weapon-wheel'].classList.contains('hidden'))return;this.selectWeapon(this.wheelChoice);show(ui['weapon-wheel'],false);this.requestLock();}
  selectWeapon(index){this.weapon=index;ui['weapon-name'].textContent=weapons[index].name;sound.click();}
  reset(){
    for(const entity of [...this.cars,...this.people,...this.police,...this.dogs]){if(entity.mesh)this.scene.remove(entity.mesh);if(entity.carMesh)this.scene.remove(entity.carMesh);}for(const e of this.effects){this.scene.remove(e.mesh);e.mesh.geometry.dispose();e.mesh.material.dispose();}if(this.helicopter)this.scene.remove(this.helicopter);this.helicopter=null;
    this.cars=[];this.people=[];this.police=[];this.effects=[];this.dogs=[];this.clearKeys();this.player.position.set(3,0,8);this.player.visible=true;this.player.scale.set(1,1,1);this.player.rotation.y=0;this.player.userData.head.visible=true;this.player.userData.hair.visible=true;
    this.yaw=0;this.pitch=-.12;this.lastLook=0;this.car=null;this.health=100;this.stamina=100;this.money=0;this.wanted=0;this.crimeTimer=0;this.mission=0;this.weapon=0;this.jumpY=0;this.jumpVelocity=0;this.crouched=false;this.firstPerson=false;this.shotCooldown=0;this.policeTimer=0;this.dispatchDelay=0;this.pendingCrime=0;this.robbery=null;this.storeLoot=2500;this.alarm=0;this.waypoint=null;this.mapZoom=1;this.lastFootstep=0;
    for(const [x,z,a,c] of [[7,0,0,0xfa759f],[-5,-40,Math.PI,0x5ce0cf],[50,5,Math.PI/2,0xffc761],[-85,4,0,0xa4b6e8],[4,90,0,0xe6e2d9],[135,-40,0,0xf18075]])this.addCar(x,z,a,c);
    for(let i=0;i<12;i++){const horizontal=i%2===0,road=(Math.floor(i/2)%7-3)*45,lane=i%4<2?3:-3,a=horizontal?(lane>0?Math.PI/2:-Math.PI/2):(lane>0?0:Math.PI);const x=horizontal?rand(-175,175):road+lane,z=horizontal?road+lane:rand(-175,175);const c=this.addCar(x,z,a,[0xe77d83,0x75b9b2,0xe8c27b,0xb09ad1][i%4]);c.traffic=true;c.cruise=rand(8,12);}
    const shirts=[0xe77d83,0x75b9b2,0xe8c27b,0xb09ad1,0xeeeecc];
    for(let i=0;i<55;i++){const vertical=i%2,road=(Math.floor(i/2)%7-3)*45;const x=vertical?road+9:rand(-175,175),z=vertical?rand(-175,175):road+9;this.addPerson(x,z,shirts[i%shirts.length]);}
    this.addPerson(706,-9,0xf18b83,true);this.addPerson(693,2,0xe8c27b,true);
    for(let i=0;i<3;i++){const owner=this.addPerson(-29+i*5,26,shirts[i]);const dog=new THREE.Group();box(dog,0,.5,0,.7,.5,1.1,mat(i===1?0xc7a278:0x675245));box(dog,0,.7,-.65,.48,.48,.4,mat(i===1?0xc7a278:0x675245));for(const x of [-.25,.25])for(const z of [-.35,.35])box(dog,x,.2,z,.15,.4,.15,materials.dark);this.scene.add(dog);this.dogs.push({mesh:dog,owner});}
    this.selectWeapon(0);this.updateHud();this.setMarker();show(ui['vehicle-info'],false);show(ui['robbery-progress'],false);show(ui.phone,false);this.camera.position.set(3,7,18);
  }
  addCar(x,z,angle,color,police=false){const mesh=makeCar(color,police);mesh.position.set(x,0,z);mesh.rotation.y=angle;this.scene.add(mesh);const c={mesh,angle,speed:0,steering:0,traffic:false};this.cars.push(c);return c;}
  addPerson(x,z,color,inside=false){const mesh=makePerson(color,0x40515a);mesh.scale.setScalar(.9);mesh.position.set(x,0,z);this.scene.add(mesh);const p={mesh,angle:rand(0,Math.PI*2),timer:rand(1,4),alive:true,panic:0,call:0,reportCooldown:0,seenBodies:new Set(),inside};this.people.push(p);return p;}
  setMarker(){const p=checkpoints[this.mission%checkpoints.length];this.marker.position.set(p.x,6,p.z);ui['objective-text'].textContent=`Доберись до точки: ${p.name}`;}
  interact(){
    if(this.car){const c=this.car;const side=new THREE.Vector3(Math.cos(c.angle)*3.2,0,Math.sin(c.angle)*3.2);let p=c.mesh.position.clone().add(side);if(blocked(this.obstacles,p.x,p.z,.5))p=c.mesh.position.clone().sub(side);if(blocked(this.obstacles,p.x,p.z,.5)){toast('Здесь нельзя выйти');return;}this.player.position.copy(p);this.player.visible=true;c.speed=0;this.car=null;show(ui['vehicle-info'],false);toast('Ты вышел из машины');return;}
    const p=this.player.position;
    if(!isInside(p)&&distance(p,STORE_DOOR)<5){this.player.position.set(700,0,10);this.jumpY=0;this.yaw=0;this.pitch=-.12;this.snapCamera();toast('Ювелирный магазин · E у витрины для ограбления');return;}
    if(isInside(p)&&distance(p,INSIDE_EXIT)<4){this.player.position.set(STORE_DOOR.x,0,STORE_DOOR.z);this.jumpY=0;this.snapCamera();toast('Ты вышел из магазина');return;}
    if(isInside(p)&&distance(p,JEWELS)<5){if(this.storeLoot<=0){toast('Витрина уже пуста');return;}if(!this.robbery){this.robbery={time:0,loot:0};if(this.alarm<=0&&!this.wanted)this.alarm=20;toast('Ограбление началось! Оставайся у витрины');}return;}
    const near=this.cars.find(c=>distance(c.mesh.position,p)<5&&Math.abs(c.speed)<7);
    if(near){if(near.traffic){near.traffic=false;const driver=this.addPerson(p.x+2,p.z+2,0x77bcb0);driver.panic=18;if(Math.random()<.3){driver.call=3;driver.reportCooldown=30;this.pendingCrime=Math.max(this.pendingCrime,1);}toast('Водитель покинул автомобиль');}this.car=near;this.player.visible=false;this.yaw=near.angle;show(ui['vehicle-info']);toast('W — газ · S — тормоз / назад · SPACE — ручник');}
  }
  updateHud(){ui.wanted.textContent='★'.repeat(this.wanted)+'☆'.repeat(5-this.wanted);ui.cash.textContent=`$ ${this.money.toLocaleString('ru-RU')}`;ui['health-bar'].style.width=`${this.health}%`;ui['health-num'].textContent=Math.ceil(this.health);ui['stamina-bar'].style.width=`${this.stamina}%`;document.querySelector('.map-wrap').classList.toggle('alert',this.wanted>0);}
  reportCrime(level=1){this.wanted=nextWanted(this.wanted,level);this.crimeTimer=45;this.policeTimer=0;this.dispatchDelay=Math.max(this.dispatchDelay,7);this.updateHud();toast('Вызвана полиция. Патруль уже в пути');}
  witnessCrime(pos,level=1){let found=false;for(const p of this.people){if(!p.alive||distance(p.mesh.position,pos)>25||lineBlocked(this.obstacles,p.mesh.position,pos))continue;p.panic=20;if(!p.call&&p.reportCooldown<=0){p.reportCooldown=30;p.call=rand(2,5);this.pendingCrime=Math.max(this.pendingCrime,level);found=true;}}if(found)toast('Очевидцы в панике — кто-то звонит в полицию');}
  shoot(){
    if(this.car||this.shotCooldown>0)return;
    const w=weapons[this.weapon];this.shotCooldown=w.delay;
    const origin=this.player.position.clone().add(new THREE.Vector3(0,1.3,0));
    const direction=new THREE.Vector3();this.camera.getWorldDirection(direction);
    const ray=new THREE.Raycaster(this.camera.position,direction,0,w.range+12);
    const actors=[...this.people,...this.police].filter(p=>p.alive&&p.mesh.visible);
    for(const actor of actors)actor.mesh.updateMatrixWorld(true);
    let target=null,point=null;
    for(const hit of ray.intersectObjects(actors.map(p=>p.mesh),true)){
      let root=hit.object;while(root.parent&&root.parent!==this.scene)root=root.parent;
      const candidate=actors.find(p=>p.mesh===root);
      if(candidate&&distance(candidate.mesh.position,this.player.position)<=w.range&&!lineBlocked(this.obstacles,this.player.position,candidate.mesh.position)){target=candidate;point=hit.point;break;}
    }
    if(w.kind==='hands'){
      // Melee is short range even if the camera is behind the player.
      const forward=new THREE.Vector3(Math.sin(this.yaw),0,-Math.cos(this.yaw));
      target=actors.find(p=>{const d=p.mesh.position.clone().sub(this.player.position);return d.length()<w.range&&d.dot(forward)>0&&!lineBlocked(this.obstacles,this.player.position,p.mesh.position);})||null;
    }else{
      sound.shot(w.kind);const end=point||origin.clone().addScaledVector(direction,w.range);
      const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([origin,end]),new THREE.LineBasicMaterial({color:0xffefb0}));this.scene.add(line);this.effects.push({mesh:line,time:.08});this.witnessCrime(this.player.position,1);
    }
    if(target){target.alive=false;target.mesh.rotation.z=Math.PI/2;target.mesh.position.y=.3;this.witnessCrime(target.mesh.position,2);if(this.police.includes(target))this.reportCrime(2);}
  }
  update(dt,t){
    this.shotCooldown=Math.max(0,this.shotCooldown-dt);if(this.mouse.left&&ui['weapon-wheel'].classList.contains('hidden')&&ui.phone.classList.contains('hidden'))this.shoot();
    if(this.car)this.updateCar(dt,t);else this.updatePlayer(dt,t);
    this.updateTraffic(dt);this.updatePeople(dt,t);this.updateDogs(dt);this.updatePolice(dt,t);this.updateRobbery(dt);
    const target=this.car?this.car.mesh:this.player;
    if(!isInside(target.position)&&distance(target.position,this.marker.position)<6){this.money+=500;this.mission++;this.setMarker();this.updateHud();toast('Контрольная точка пройдена: +$500');}
    if(this.waypoint&&!isInside(target.position)&&distance(target.position,this.waypoint)<6){this.waypoint=null;toast('Ты прибыл к метке');}
    this.marker.material.opacity=.35+Math.sin(t*3)*.12;this.marker.rotation.y+=dt*.3;
    for(const effect of this.effects)effect.time-=dt;for(const effect of this.effects.filter(e=>e.time<=0)){this.scene.remove(effect.mesh);effect.mesh.geometry.dispose();effect.mesh.material.dispose();}this.effects=this.effects.filter(e=>e.time>0);
    this.updatePrompt();this.updateCamera(dt);this.drawMap(target.position);
  }
  updateCar(dt,t){const c=this.car,throttle=(this.down('forward')?1:0)-(this.down('back')?1:0),steer=(this.down('right')?1:0)-(this.down('left')?1:0),handbrake=this.down('jump');
    c.speed=speedStep(c.speed,throttle,dt,handbrake);c.steering=steerStep(c.steering,steer,dt);c.angle=wrapAngle(c.angle+turnRate(c.speed,c.steering,handbrake)*dt);c.mesh.rotation.y=c.angle;
    const nx=c.mesh.position.x+Math.sin(c.angle)*c.speed*dt,nz=c.mesh.position.z-Math.cos(c.angle)*c.speed*dt;
    if(!blocked(this.obstacles,nx,nz,2)&&nx<230){c.mesh.position.x=nx;c.mesh.position.z=nz;}else c.speed=0;
    ui.speed.textContent=Math.round(Math.abs(c.speed)*3.6);if(t-this.lastLook>2&&!this.mouse.right)this.yaw+=wrapAngle(c.angle-this.yaw)*(1-Math.exp(-dt*1.3));sound.engine(c.speed,t);
    for(const p of this.people){if(p.alive&&Math.abs(c.speed)>4&&distance(p.mesh.position,c.mesh.position)<2){p.alive=false;p.mesh.rotation.z=Math.PI/2;p.mesh.position.y=.3;c.speed*=.55;this.witnessCrime(p.mesh.position,2);}}
  }
  updatePlayer(dt,t){
    const forward=(this.down('forward')?1:0)-(this.down('back')?1:0),side=(this.down('right')?1:0)-(this.down('left')?1:0),moving=!!(forward||side),water=isWater(this.player.position);
    const sprint=moving&&this.down('sprint')&&this.stamina>1&&!this.crouched&&!water;this.stamina=staminaStep(this.stamina,sprint,dt);this.updateHud();
    if(moving){const v=new THREE.Vector3(Math.sin(this.yaw)*forward+Math.cos(this.yaw)*side,0,-Math.cos(this.yaw)*forward+Math.sin(this.yaw)*side).normalize(),speed=water?3:this.crouched?2.4:sprint?9:5;
      const nx=this.player.position.x+v.x*speed*dt,nz=this.player.position.z+v.z*speed*dt;
      const crowd=(x,z)=>this.people.some(p=>p.alive&&distance(p.mesh.position,{x,z})<.65)||this.police.some(p=>p.alive&&p.mesh.visible&&distance(p.mesh.position,{x,z})<.7);
      if(!blocked(this.obstacles,nx,this.player.position.z,.45)&&!crowd(nx,this.player.position.z))this.player.position.x=nx;
      if(!blocked(this.obstacles,this.player.position.x,nz,.45)&&!crowd(this.player.position.x,nz))this.player.position.z=nz;
      this.player.rotation.y=Math.atan2(-v.x,-v.z);const pace=sprint?12:8,step=Math.sin(t*pace)*.45;
      this.player.userData.legs[0].rotation.x=step;this.player.userData.legs[1].rotation.x=-step;this.player.userData.arms[0].rotation.x=-step*.6;this.player.userData.arms[1].rotation.x=step*.6;
      if(t-this.lastFootstep>(sprint?.3:.48)&&!water){sound.footstep();this.lastFootstep=t;}
    }else{for(const part of [...this.player.userData.legs,...this.player.userData.arms])part.rotation.x=0;}
    if(water){this.jumpY=0;this.jumpVelocity=0;this.player.position.y=-.75+Math.sin(t*3)*.08;}else{const jump=jumpStep(this.jumpY,this.jumpVelocity,dt);this.jumpY=jump.y;this.jumpVelocity=jump.velocity;this.player.position.y=this.jumpY;}
    this.player.scale.y=this.crouched?.65:1;
  }
  updateTraffic(dt){const target=this.car?.mesh.position||this.player.position;for(const c of this.cars){if(!c.traffic||c===this.car)continue;const f={x:Math.sin(c.angle),z:-Math.cos(c.angle)},dx=target.x-c.mesh.position.x,dz=target.z-c.mesh.position.z,along=dx*f.x+dz*f.z,across=Math.abs(dx*f.z-dz*f.x);const stopping=along>0&&along<12&&across<3;c.speed=THREE.MathUtils.lerp(c.speed,stopping?0:c.cruise,Math.min(1,dt*(stopping?5:1)));c.mesh.position.x+=f.x*c.speed*dt;c.mesh.position.z+=f.z*c.speed*dt;if(c.mesh.position.x>195)c.mesh.position.x=-195;if(c.mesh.position.x< -195)c.mesh.position.x=195;if(c.mesh.position.z>195)c.mesh.position.z=-195;if(c.mesh.position.z< -195)c.mesh.position.z=195;}}
  updatePeople(dt,t){
    const target=this.car?.mesh.position||this.player.position;
    for(const p of this.people){if(!p.alive)continue;
      if(!this.car&&this.weapon>0&&distance(p.mesh.position,target)<15&&!lineBlocked(this.obstacles,p.mesh.position,target))p.panic=Math.max(p.panic,5);
      p.reportCooldown=Math.max(0,p.reportCooldown-dt);if(p.call>0){p.call-=dt;if(p.call<=0){this.reportCrime(Math.max(1,this.pendingCrime));this.pendingCrime=0;for(const other of this.people)other.call=0;}}
      if(p.panic>0){p.panic-=dt;for(const other of this.people){if(other!==p&&other.alive&&other.panic<=0&&distance(other.mesh.position,p.mesh.position)<4&&!lineBlocked(this.obstacles,other.mesh.position,p.mesh.position))other.panic=8;}}
      const corpse=this.people.find(q=>!q.alive&&!p.seenBodies.has(q)&&distance(q.mesh.position,p.mesh.position)<12&&!lineBlocked(this.obstacles,p.mesh.position,q.mesh.position));if(corpse){p.seenBodies.add(corpse);p.panic=20;if(p.reportCooldown<=0&&!p.call){p.reportCooldown=30;p.call=rand(2,5);this.pendingCrime=Math.max(this.pendingCrime,2);}}
      p.timer-=dt;if(p.timer<=0){p.angle+=rand(-1.5,1.5);p.timer=rand(1,4);}if(p.panic>0&&distance(p.mesh.position,target)<25){const d=p.mesh.position.clone().sub(target);p.angle=Math.atan2(d.x,-d.z);}
      const speed=p.panic>0?4:1.5,nx=p.mesh.position.x+Math.sin(p.angle)*dt*speed,nz=p.mesh.position.z-Math.cos(p.angle)*dt*speed;
      const hitPlayer=!this.car&&distance({x:nx,z:nz},this.player.position)<.7;const hitCrowd=this.people.some(other=>other!==p&&other.alive&&distance(other.mesh.position,{x:nx,z:nz})<.65);
      if(!blocked(this.obstacles,nx,nz,.45)&&!hitPlayer&&!hitCrowd){p.mesh.position.x=nx;p.mesh.position.z=nz;}else p.angle+=Math.PI*.7;
      p.mesh.rotation.y=p.angle;const step=Math.sin(t*(p.panic>0?11:6))*.4;p.mesh.userData.legs[0].rotation.x=step;p.mesh.userData.legs[1].rotation.x=-step;p.mesh.userData.arms[0].rotation.x=-step*.6;p.mesh.userData.arms[1].rotation.x=step*.6;
    }
  }
  updateDogs(dt){for(const dog of this.dogs){const target=dog.owner.mesh.position,d=target.clone().sub(dog.mesh.position);d.y=0;const len=d.length();if(len>2&&dog.owner.alive){d.normalize();dog.mesh.position.addScaledVector(d,Math.min(len-1.5,dt*3));dog.mesh.rotation.y=Math.atan2(-d.x,-d.z);}}}
  spawnPolice(pos){const inside=isInside(pos);const spawn=inside?{x:700,z:10}:{x:clamp(Math.round((pos.x+rand(-45,45))/45)*45+3,-183,183),z:clamp(Math.round((pos.z+rand(-45,45))/45)*45+3,-183,183)};
    const mesh=makePerson(0x273f6a,0x283a53),carMesh=makeCar(0xe7e8e7,true);mesh.position.set(spawn.x,0,spawn.z);carMesh.position.copy(mesh.position);mesh.visible=inside;carMesh.visible=!inside;this.scene.add(mesh,carMesh);this.police.push({mesh,carMesh,alive:true,driving:!inside,angle:0,speed:0});}
  updatePolice(dt,t){
    if(this.alarm>0){this.alarm-=dt;if(this.alarm<=0)this.reportCrime(3);}
    if(this.wanted>0){this.crimeTimer-=dt;this.dispatchDelay=Math.max(0,this.dispatchDelay-dt);this.policeTimer-=dt;if(this.dispatchDelay===0&&this.policeTimer<=0&&this.police.filter(p=>p.alive).length<Math.min(this.wanted+1,5)){this.spawnPolice(this.car?.mesh.position||this.player.position);this.policeTimer=8;}if(this.crimeTimer<=0){this.wanted--;this.crimeTimer=35;this.updateHud();}if(this.police.some(p=>p.alive))sound.siren(t);}
    else if(this.police.length){for(const p of this.police){this.scene.remove(p.mesh,p.carMesh);}this.police=[];}
    const target=this.car?.mesh.position||this.player.position;
    for(const p of this.police){if(!p.alive)continue;
      if(isInside(target)!==isInside(p.mesh.position)&&!p.driving){if(isInside(target)){p.mesh.position.set(700,0,10);p.carMesh.visible=false;}else{p.mesh.position.set(STORE_DOOR.x,0,STORE_DOOR.z);p.carMesh.position.set(3,0,0);p.carMesh.visible=true;}}
      if(p.driving){const d=target.clone().sub(p.carMesh.position);d.y=0;const len=d.length();if((!this.car&&len<12)||len<5){p.driving=false;p.mesh.visible=true;p.mesh.position.copy(p.carMesh.position);p.mesh.position.x+=2;continue;}
        const desired=Math.atan2(d.x,-d.z),diff=wrapAngle(desired-p.angle);p.angle=wrapAngle(p.angle+clamp(diff,-1,1)*dt);p.carMesh.rotation.y=p.angle;p.speed=THREE.MathUtils.lerp(p.speed,12,dt);const nx=p.carMesh.position.x+Math.sin(p.angle)*p.speed*dt,nz=p.carMesh.position.z-Math.cos(p.angle)*p.speed*dt;
        if(!blocked(this.obstacles,nx,nz,1.6)&&nx<200){p.carMesh.position.x=nx;p.carMesh.position.z=nz;}else{p.driving=false;p.mesh.visible=true;p.mesh.position.copy(p.carMesh.position);}p.mesh.position.copy(p.carMesh.position);continue;}
      if(this.car&&!isInside(target)&&distance(p.mesh.position,target)>8){const back=p.carMesh.position.clone().sub(p.mesh.position);back.y=0;if(back.length()<3){p.driving=true;p.mesh.visible=false;p.speed=0;continue;}this.moveCop(p,back,dt,7);continue;}
      const d=target.clone().sub(p.mesh.position);d.y=0;const len=d.length();if(len>2.1)this.moveCop(p,d,dt,len>12?6:4);else{this.health=Math.max(0,this.health-dt*8);this.updateHud();if(this.health<=0){this.respawn();break;}}
    }
    if(this.wanted>=5){if(!this.helicopter){this.helicopter=new THREE.Group();box(this.helicopter,0,0,0,3,1.4,6,materials.dark);box(this.helicopter,0,.5,3.8,.4,.4,4,materials.dark);box(this.helicopter,0,1,0,11,.1,.2,materials.dark);this.scene.add(this.helicopter);}this.helicopter.position.lerp(new THREE.Vector3(target.x+8,32,target.z+8),Math.min(1,dt));this.helicopter.children[2].rotation.y+=dt*14;}
    else if(this.helicopter){this.scene.remove(this.helicopter);this.helicopter=null;}
  }
  moveCop(p,d,dt,speed){d.normalize();const nx=p.mesh.position.x+d.x*dt*speed,nz=p.mesh.position.z+d.z*dt*speed;if(!blocked(this.obstacles,nx,nz,.45)){p.mesh.position.x=nx;p.mesh.position.z=nz;}else if(!blocked(this.obstacles,nx,p.mesh.position.z,.45))p.mesh.position.x=nx;else if(!blocked(this.obstacles,p.mesh.position.x,nz,.45))p.mesh.position.z=nz;p.mesh.rotation.y=Math.atan2(-d.x,-d.z);}
  respawn(){this.health=100;this.stamina=100;this.money=Math.max(0,this.money-500);this.wanted=0;this.pendingCrime=0;this.alarm=0;if(this.car){this.car.speed=0;this.car=null;show(ui['vehicle-info'],false);}this.player.visible=true;this.player.position.set(3,0,8);this.jumpY=0;this.snapCamera();for(const p of this.police)this.scene.remove(p.mesh,p.carMesh);this.police=[];this.updateHud();toast('Больница: восстановление, штраф до $500');}
  updateRobbery(dt){if(!this.robbery){show(ui['robbery-progress'],false);return;}if(!isInside(this.player.position)||distance(this.player.position,JEWELS)>5){this.robbery=null;show(ui['robbery-progress'],false);toast('Ограбление прервано');return;}
    this.robbery.time+=dt;show(ui['robbery-progress']);const remaining=Math.max(0,this.alarm);ui['robbery-text'].textContent=remaining>0?`Полиция через ${Math.ceil(remaining)} сек · добыча $${this.robbery.loot}`:`Полиция вызвана · добыча $${this.robbery.loot}`;ui['robbery-bar'].style.width=`${(this.robbery.time%3)/3*100}%`;
    if(this.robbery.time>=3){this.robbery.time-=3;this.robbery.loot+=500;this.money+=500;this.storeLoot=Math.max(0,this.storeLoot-500);this.updateHud();sound.click();if(this.storeLoot<=0){this.robbery=null;show(ui['robbery-progress'],false);toast('Украдено $2500. Пора уходить!');}}
  }
  updatePrompt(){let text='';const p=this.player.position;if(!this.car){if(!isInside(p)&&distance(p,STORE_DOOR)<5)text='E — ВОЙТИ В ЮВЕЛИРНЫЙ';else if(isInside(p)&&distance(p,INSIDE_EXIT)<4)text='E — ВЫЙТИ ИЗ МАГАЗИНА';else if(isInside(p)&&distance(p,JEWELS)<5&&!this.robbery)text='E — НАЧАТЬ ОГРАБЛЕНИЕ';else if(this.cars.some(c=>distance(c.mesh.position,p)<5&&Math.abs(c.speed)<7))text='E — СЕСТЬ В МАШИНУ';else if(isWater(p))text='ПЛЫВИ К БЕРЕГУ · W A S D';}if(!text&&document.pointerLockElement!==this.renderer.domElement&&ui.phone.classList.contains('hidden')&&ui['weapon-wheel'].classList.contains('hidden'))text='КЛИКНИ ПО ИГРЕ ДЛЯ УПРАВЛЕНИЯ МЫШЬЮ';ui.prompt.textContent=text;show(ui.prompt,!!text);}
  snapCamera(){this.camera.position.copy(this.car?.mesh.position||this.player.position);this.updateCamera(.8);}
  updateCamera(dt){const target=this.car?.mesh||this.player,pos=target.position,inside=isInside(pos),eye=this.car?1.5:(this.crouched?1.05:1.65);const direction=new THREE.Vector3(Math.sin(this.yaw)*Math.cos(this.pitch),Math.sin(this.pitch),-Math.cos(this.yaw)*Math.cos(this.pitch));
    this.player.userData.head.visible=!this.firstPerson;this.player.userData.hair.visible=!this.firstPerson;this.player.userData.eyes.forEach(eye=>eye.visible=!this.firstPerson);this.hands.visible=this.firstPerson&&!this.car&&(this.mouse.right||this.weapon>0||this.pitch<-.25);this.gun.visible=this.weapon>0;
    if(this.firstPerson){const desired=pos.clone().add(new THREE.Vector3(0,eye,0));this.camera.position.lerp(desired,Math.min(1,dt*18));this.camera.lookAt(this.camera.position.clone().add(direction));}
    else{const center=pos.clone().add(new THREE.Vector3(0,eye,0));const dist=this.mouse.right?5.5:this.car?11:8;let desired=center.clone().addScaledVector(direction,-dist);desired.y+=this.car?2.5:1.4;
      // Bring the camera towards the player when a wall would obstruct the view.
      for(let i=8;i>=1;i--){const point=center.clone().lerp(desired,i/8);if(blocked(this.obstacles,point.x,point.z,.2)){desired=center.clone().lerp(desired,(i-1)/8);}}
      desired.y=Math.max(inside?1.1:.4,desired.y);if(inside)desired.y=Math.min(desired.y,7);this.camera.position.lerp(desired,1-Math.exp(-dt*8));this.camera.lookAt(center.clone().addScaledVector(direction,3));}
    const fov=this.mouse.right?45:58;if(Math.abs(this.camera.fov-fov)>.01){this.camera.fov=THREE.MathUtils.lerp(this.camera.fov,fov,Math.min(1,dt*10));this.camera.updateProjectionMatrix();}
  }
  mapScale(){return Math.min($('world-map').width,$('world-map').height)/450*this.mapZoom;}
  mapBase(ctx,w,h,center,scale){ctx.fillStyle='#1c343a';ctx.fillRect(0,0,w,h);ctx.save();ctx.translate(w/2,h/2);ctx.scale(scale,scale);ctx.translate(-center.x,-center.z);ctx.fillStyle='#374e4b';ctx.fillRect(-205,-205,410,410);ctx.fillStyle='#d6bc91';ctx.fillRect(205,-205,30,410);ctx.fillStyle='#448f96';ctx.fillRect(235,-205,115,410);ctx.fillStyle='#68727a';for(let n=-180;n<=180;n+=45){ctx.fillRect(n-6.5,-200,13,400);ctx.fillRect(-200,n-6.5,400,13);}for(const o of this.obstacles){ctx.fillStyle='#a39791';ctx.fillRect(o.x-o.hw,o.z-o.hd,o.hw*2,o.hd*2);}const mark=this.waypoint||checkpoints[this.mission%checkpoints.length];const player=this.car?.mesh.position||this.player.position;if(!isInside(player)){ctx.strokeStyle='#77f6e2';ctx.lineWidth=2.5/scale;ctx.setLineDash([5/scale,4/scale]);ctx.beginPath();const route=streetRoute(player,mark);ctx.moveTo(route[0].x,route[0].z);for(const point of route.slice(1))ctx.lineTo(point.x,point.z);ctx.stroke();ctx.setLineDash([]);}ctx.fillStyle='#ff85ac';ctx.fillRect(STORE_DOOR.x-4,STORE_DOOR.z-4,8,8);ctx.fillStyle='#8df6e2';ctx.beginPath();ctx.arc(mark.x,mark.z,5,0,Math.PI*2);ctx.fill();for(const p of this.police){if(p.alive){const loc=p.driving?p.carMesh.position:p.mesh.position;ctx.fillStyle='#ff6680';ctx.fillRect(loc.x-3,loc.z-3,6,6);}}ctx.restore();}
  drawMap(pos){const c=$('minimap'),ctx=c.getContext('2d'),center=isInside(pos)?STORE_DOOR:pos;this.mapBase(ctx,c.width,c.height,center,1);ctx.save();ctx.translate(85,85);ctx.rotate(this.yaw);ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(-5,5);ctx.lineTo(0,3);ctx.lineTo(5,5);ctx.closePath();ctx.fill();ctx.restore();}
  drawWorldMap(){const c=$('world-map'),ctx=c.getContext('2d'),pos=this.car?.mesh.position||this.player.position,scale=this.mapScale();this.mapBase(ctx,c.width,c.height,{x:0,z:0},scale);const p=isInside(pos)?STORE_DOOR:pos;ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(c.width/2+p.x*scale,c.height/2+p.z*scale,6,0,Math.PI*2);ctx.fill();}
  animate(){requestAnimationFrame(()=>this.animate());const dt=Math.min(this.clock.getDelta(),.05);if(state==='playing')this.update(dt,performance.now()/1000);if(state==='playing'||state==='paused')this.renderer.render(this.scene,this.camera);}
}
applySettings();
