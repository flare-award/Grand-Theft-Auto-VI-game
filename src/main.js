import './style.css';
import * as THREE from 'three';
import { clamp, distance, nextWanted, speedStep, steerStep, turnRate, staminaStep, jumpStep, checkpoints, snapRoad, streetRoute } from './logic.js';
import { AudioEngine } from './audio.js';
import { MissionManager, MISSION_START } from './missions.js';
import { WorldMap3D } from './map3d.js';
import { CharacterPreview } from './editor.js';
import { BUS_ROUTES, createBusMotion, stepBus, createSeatChallenge, seatChallengePhase, seatChallengeSuccess } from './buses.js';
import { roofHeight, stepFall } from './flight.js';
import { findFootRoute, segmentHitsCircle } from './police-ai.js';
import { VEHICLE_STEP, vehicleDefaults, createVehicleState, stepVehicle } from './vehicle.js';
import { createWorld, makePerson, applyAppearance, appearanceDefaults, animatePerson, makeCar, makeBus, makeScooter, makeHelicopter, HELIPAD, SCOOTER_RENTAL, box, mat, materials, blocked, lineBlocked, isInside, isWater, roomOf, STORE_DOOR, INSIDE_EXIT, JEWELS, VAULT_DOOR, VAULT_EXIT, VAULT_LOOT, EXTRA_ROOMS } from './world.js';

const $ = id => document.getElementById(id);
const show = (el, visible = true) => el.classList.toggle('hidden', !visible);
const ui = Object.fromEntries(['menu','loading','hud','pause','controls','settings','prompt','toast','wanted','cash','health-bar','health-num','stamina-bar','objective-text','vehicle-info','speed','weapon-name','weapon-wheel','phone','robbery-progress','robbery-text','robbery-bar'].map(id => [id,$(id)]));
const defaults={forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',sprint:'ShiftLeft',interact:'KeyE',jump:'Space',crouch:'ControlLeft',reload:'KeyR',view:'KeyV',wheel:'KeyQ',phone:'ArrowUp'};
const labels={forward:'Вперёд',back:'Назад',left:'Влево',right:'Вправо',sprint:'Бег',interact:'Действие',jump:'Прыжок / тормоз',crouch:'Присесть',reload:'Перезарядка',view:'Вид камеры',wheel:'Оружие',phone:'Телефон'};
let saved={};try{saved=JSON.parse(localStorage.getItem('neon-settings')||'{}');}catch{}
const settings={quality:'high',skin:'0',master:55,effects:70,ambient:35,sensitivity:4,...saved,appearance:{...appearanceDefaults,...saved.appearance},bindings:{...defaults,...saved.bindings}};
const sound=new AudioEngine();
let game=null,state='menu',toastTimer,settingsFrom='menu',rebind=null;
const weapons=[
  {name:'КУЛАКИ',icon:'✊',kind:'hands',delay:.55,range:2.2,damage:12},
  {name:'ПИСТОЛЕТ',icon:'⌐',kind:'pistol',delay:.34,range:55,damage:28,clip:12,reserve:72,reload:1.4},
  {name:'ПИСТОЛЕТ-ПУЛЕМЁТ',icon:'╾',kind:'smg',delay:.13,range:50,damage:18,clip:30,reserve:120,reload:1.7},
  {name:'ДРОБОВИК',icon:'═',kind:'shotgun',delay:.9,range:28,damage:48,clip:8,reserve:32,reload:2},
  {name:'БИТА',icon:'╱',kind:'bat',delay:.75,range:2.6,damage:28},
  {name:'АВТОМАТ',icon:'┳',kind:'rifle',delay:.16,range:70,damage:30,clip:30,reserve:120,reload:2},
  {name:'РАКЕТНИЦА',icon:'▰',kind:'rocket',delay:1.5,range:75,damage:95,clip:1,reserve:5,reload:2.5}
];
function saveSettings(){try{localStorage.setItem('neon-settings',JSON.stringify(settings));}catch{}}
function toast(text){ui.toast.textContent=text;show(ui.toast);clearTimeout(toastTimer);toastTimer=setTimeout(()=>show(ui.toast,false),3300);}
let characterPreview;
const appearanceLabels={top:'Верх',pants:'Штаны',skin:'Цвет кожи',hair:'Волосы',eyes:'Цвет глаз',shoes:'Обувь',glasses:'Очки',hat:'Головной убор'};
const appearanceChoices={top:[['f4d4bd','Светлый'],['5ac9be','Бирюзовый'],['303c4d','Тёмный'],['cf647a','Розовый']],pants:[['335064','Синие'],['282c35','Чёрные'],['c4ac93','Песочные']],skin:[['d99b79','Средний'],['f0c5a5','Светлый'],['754838','Тёмный']],hair:[['202731','Чёрные'],['654431','Каштановые'],['d6af72','Светлые']],eyes:[['202731','Тёмные'],['42807c','Зелёные'],['5c83b5','Синие']],shoes:[['202731','Тёмные'],['e9e5d7','Белые'],['904f4f','Красные']],glasses:[['off','Нет'],['on','Да']],hat:[['off','Нет'],['on','Да']]};
$('editor-open').onclick=()=>{show($('editor'));const root=$('appearance-options');root.replaceChildren();for(const [key,label] of Object.entries(appearanceLabels)){const wrapper=document.createElement('label');wrapper.textContent=label;const select=document.createElement('select');for(const [value,text] of appearanceChoices[key])select.add(new Option(text,value));select.value=settings.appearance[key];select.onchange=()=>{settings.appearance[key]=select.value;characterPreview.update(settings.appearance);applySettings();};wrapper.append(select);root.append(wrapper);}characterPreview ||= new CharacterPreview($('character-preview'));characterPreview.update(settings.appearance);};
$('editor-done').onclick=()=>show($('editor'),false);
function applySettings(){sound.master=settings.master/100;sound.effects=settings.effects/100;sound.ambient=settings.ambient/100;if(game){game.applyQuality();game.applySkin();}saveSettings();}
for(const [id,key] of [['quality','quality'],['skin','skin'],['master-volume','master'],['effects-volume','effects'],['ambient-volume','ambient'],['sensitivity','sensitivity']]){const el=$(id);el.value=settings[key];el.addEventListener('input',()=>{settings[key]=el.type==='range'?Number(el.value):el.value;if(key==='skin')settings.appearance.top=['f4d4bd','5ac9be','303c4d'][Number(el.value)]||'f4d4bd';applySettings();});}
function renderBindings(){const root=$('bindings');root.replaceChildren();for(const [action,label] of Object.entries(labels)){const b=document.createElement('button');b.type='button';b.innerHTML=`${label}<b>${settings.bindings[action]}</b>`;b.addEventListener('click',()=>{rebind=action;renderBindings();});if(rebind===action){b.classList.add('waiting');b.querySelector('b').textContent='НАЖМИ КЛАВИШУ';}root.append(b);}}
window.addEventListener('keydown',e=>{if(!rebind||ui.settings.classList.contains('hidden'))return;e.preventDefault();e.stopImmediatePropagation();if(e.code!=='Escape'&&!Object.values(settings.bindings).some((v)=>v===e.code)){settings.bindings[rebind]=e.code;applySettings();}else if(e.code!=='Escape'){toast('Эта клавиша уже занята');}rebind=null;renderBindings();},true);
function openSettings(from){settingsFrom=from;show(ui.pause,false);show(ui.settings);renderBindings();}
function closeSettings(){rebind=null;show(ui.settings,false);if(settingsFrom==='pause')show(ui.pause);}
$('settings-open').onclick=()=>openSettings('menu');$('pause-settings').onclick=()=>openSettings('pause');$('settings-close').onclick=$('settings-done').onclick=closeSettings;
$('how').onclick=()=>show(ui.controls);$('close-controls').onclick=$('controls-play').onclick=()=>show(ui.controls,false);
$('exit-game').onclick=()=>{if(window.desktop)window.desktop.quit();else alert('Для выхода закройте вкладку браузера.');};
function startGame(load=false){sound.start();show(ui.menu,false);show(ui.loading);state='loading';setTimeout(()=>{try{if(!game)game=new Game();game.reset();if(load)game.loadProgress();state='playing';show(ui.loading,false);show(ui.hud);if(!load)toast('Кликни по игре, чтобы захватить мышь');}catch(error){console.error(error);state='menu';show(ui.loading,false);show(ui.menu);alert('Не удалось запустить 3D-графику. Проверьте поддержку WebGL.');}},400);}
$('play').onclick=()=>startGame(false);$('load-game').onclick=()=>{try{if(!localStorage.getItem('neon-save')){toast('Сохранений пока нет: отдохни в квартире');return;}}catch{toast('Хранилище недоступно');return;}startGame(true);};
function pauseGame(){if(state!=='playing')return;state='paused';show($('cancel-mission'),!!game&&game.story.state!=='idle');game?.clearKeys();show(ui['weapon-wheel'],false);show(ui.phone,false);game?.unlock();show(ui.pause);game?.drawWorldMap();}
function resumeGame(){if(state!=='paused')return;state='playing';show(ui.pause,false);game?.requestLock();}
$('resume').onclick=resumeGame;$('to-menu').onclick=()=>{state='menu';show(ui.pause,false);show(ui.hud,false);show(ui.menu);game?.unlock();game?.clearKeys();};
$('cancel-mission').onclick=()=>{if(game){game.story.cancel();game.finishCutscene();game.refreshStory();toast('Миссия отменена');}show($('cancel-mission'),false);};
$('phone-close').onclick=()=>show(ui.phone,false);
$('phone-emergency').onclick=()=>{show($('phone-home'),false);show($('phone-call'));};
$('call-back').onclick=()=>{show($('phone-call'),false);show($('phone-home'));};
$('phone-wallpaper').onclick=()=>{ui.phone.classList.toggle('alt-wallpaper');$('phone-status').textContent='Обои изменены';sound.click();};
for(const [id,type] of [['call-police','police'],['call-medics','medical'],['call-fire','fire']])$(id).onclick=()=>{if(game)game.callService(type);$('phone-status').textContent='Служба направлена';show($('phone-call'),false);show($('phone-home'));};
$('phone-route').onclick=()=>{if(!game)return;game.waypoint={...STORE_DOOR};show(ui.phone,false);toast('Магазин отмечен на карте');game.requestLock();};
$('phone-heal').onclick=()=>{if(!game)return;if(game.money>=200){game.money-=200;game.health=Math.min(100,game.health+50);game.updateHud();toast('Аптечка использована');}else toast('Нужно $200');show(ui.phone,false);game.requestLock();};
window.addEventListener('keydown',e=>{if(e.code==='Escape'){if(!ui.settings.classList.contains('hidden')){closeSettings();return;}if(!ui.controls.classList.contains('hidden')){show(ui.controls,false);return;}if(state==='playing'){e.preventDefault();pauseGame();}}});
const rand=(a,b)=>a+Math.random()*(b-a), wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));

class Game {
  constructor(){
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0x74b5e5);this.scene.fog=new THREE.Fog(0x91bfe0,200,500);
    this.camera=new THREE.PerspectiveCamera(58,innerWidth/innerHeight,.08,900);this.scene.add(this.camera);
    this.renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});this.renderer.setSize(innerWidth,innerHeight);this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.15;$('game').append(this.renderer.domElement);
    this.hemi=new THREE.HemisphereLight(0xcbeaff,0x8e8c82,2.1);this.scene.add(this.hemi);this.sunLight=new THREE.DirectionalLight(0xffe1b5,2.5);this.sunLight.castShadow=true;this.sunLight.shadow.mapSize.set(1024,1024);Object.assign(this.sunLight.shadow.camera,{left:-80,right:80,top:80,bottom:-80,near:1,far:350});this.sunLight.shadow.bias=-.0003;this.scene.add(this.sunLight);this.scene.add(this.sunLight.target);this.streetLight=new THREE.PointLight(0xffb47b,0,35);this.streetLight.position.set(0,8,0);this.scene.add(this.streetLight);this.headlight=new THREE.SpotLight(0xffedcc,0,55,Math.PI/5,.5,1);this.scene.add(this.headlight);this.scene.add(this.headlight.target);
    const world=createWorld(this.scene);Object.assign(this,world);
    this.player=makePerson();this.scene.add(this.player);
    this.parachute=new THREE.Group();const canopy=new THREE.Mesh(new THREE.SphereGeometry(3,20,10,0,Math.PI*2,0,Math.PI/2),mat(0xff779d,{side:THREE.DoubleSide}));canopy.position.y=5;this.parachute.add(canopy);for(const x of [-2,2])for(const z of [-1.5,1.5]){const points=[new THREE.Vector3(0,1.5,0),new THREE.Vector3(x,5,z)];this.parachute.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0xeae4d6})));}this.parachute.visible=false;this.player.add(this.parachute);
    const labelCanvas=document.createElement('canvas');labelCanvas.width=128;labelCanvas.height=128;const labelCtx=labelCanvas.getContext('2d');labelCtx.fillStyle='#ffd263';labelCtx.font='bold 96px sans-serif';labelCtx.textAlign='center';labelCtx.fillText('M',64,96);this.storySprite=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(labelCanvas),transparent:true,depthTest:false}));this.storySprite.position.set(MISSION_START.x,5,MISSION_START.z);this.storySprite.scale.set(5,5,1);this.scene.add(this.storySprite);
    this.story=new MissionManager();this.cars=[];this.people=[];this.police=[];this.effects=[];this.dogs=[];this.services=[];this.buses=[];
    if(import.meta.env.DEV)window.__neonGame=this;this.keys={};this.mouse={left:false,right:false};
    this.hands=new THREE.Group();this.camera.add(this.hands);box(this.hands,-.32,-.4,-.65,.15,.17,.65,materials.skin);box(this.hands,.32,-.4,-.65,.15,.17,.65,materials.skin);this.gun=box(this.hands,.23,-.32,-.95,.14,.18,.6,materials.dark);
    this.applyQuality();this.applySkin();this.bindInput();this.clock=new THREE.Clock();this.animate();
  }
  applyQuality(){const ratio=settings.quality==='high'?Math.min(devicePixelRatio,2):settings.quality==='medium'?Math.min(devicePixelRatio,1.2):.75;this.renderer.setPixelRatio(ratio);this.renderer.shadowMap.enabled=settings.quality!=='low';this.scene.fog.far=settings.quality==='low'?230:settings.quality==='medium'?300:390;}
  applySkin(){if(this.player)applyAppearance(this.player,settings.appearance);}
  bindInput(){
    window.addEventListener('resize',()=>{this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(innerWidth,innerHeight);});
    window.addEventListener('keydown',e=>{if(state!=='playing')return;if(this.story.state==='intro'){if(e.code==='Space'){e.preventDefault();this.keys.Space=true;}return;}if(Object.values(settings.bindings).includes(e.code)||['ArrowDown','Space'].includes(e.code))e.preventDefault();this.keys[e.code]=true;if(e.repeat)return;if(this.hiding){if(e.code===settings.bindings.interact)this.interact();return;}
      if(e.code===settings.bindings.interact)this.interact();
      if(e.code===settings.bindings.jump&&!this.car&&!this.heli){if(this.fall&&!this.fall.deployed){this.fall.deployed=true;this.parachute.visible=true;toast('Парашют раскрыт');}else if(!this.fall&&this.jumpY===0&&!isWater(this.player.position))this.jumpVelocity=5.5;}
      if(e.code===settings.bindings.crouch&&!this.car&&!this.heli)this.crouched=!this.crouched;
      if(e.code===settings.bindings.reload)this.reloadWeapon();
      if(e.code==='KeyH'&&this.car?.police){this.car.siren=!this.car.siren;toast(this.car.siren?'Сирена включена':'Сирена выключена');}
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
    map.addEventListener('click',e=>{const p=this.car?.mesh.position||this.heli?.mesh.position||this.player.position,point=this.map3d?.pointAt(e.clientX,e.clientY);if(!point)return;this.waypoint=snapRoad({x:clamp(point.x,-180,540),z:clamp(point.z,-180,180)});if(isInside(p))toast('Метка установлена снаружи');this.drawWorldMap();});
  }
  requestLock(){if(state==='playing'&&this.renderer.domElement.requestPointerLock){const result=this.renderer.domElement.requestPointerLock();result?.catch?.(()=>{});}}
  unlock(){if(document.pointerLockElement===this.renderer.domElement){this.intentionalUnlock=true;document.exitPointerLock();}}
  clearKeys(){this.keys={};this.mouse={left:false,right:false};}
  down(action){return !!this.keys[settings.bindings[action]];}
  openWheel(){if(this.car||this.heli)return;this.unlock();const root=$('weapon-options');root.replaceChildren();weapons.forEach((w,i)=>{const button=document.createElement('button');button.innerHTML=`<span class="wheel-icon">${w.icon}</span><small>${w.name}</small>`;button.style.setProperty('--angle',`${i*360/weapons.length}deg`);button.classList.toggle('selected',i===this.weapon);button.addEventListener('mouseenter',()=>{this.wheelChoice=i;});button.addEventListener('click',()=>{this.wheelChoice=i;this.closeWheel();});root.append(button);});this.wheelChoice=this.weapon;show(ui['weapon-wheel']);}
  closeWheel(){if(ui['weapon-wheel'].classList.contains('hidden'))return;this.selectWeapon(this.wheelChoice);show(ui['weapon-wheel'],false);this.requestLock();}
  selectWeapon(index){this.weapon=index;ui['weapon-name'].textContent=weapons[index].name;this.updateAmmo();sound.click();}
  updateAmmo(){const w=weapons[this.weapon],a=this.ammo?.[this.weapon];$('ammo').textContent=a?(this.reloading>0?'…':`${a.clip} / ${a.reserve}`):'∞';}
  reloadWeapon(){const w=weapons[this.weapon],a=this.ammo[this.weapon];if(!a||this.reloading>0||a.clip>=w.clip||a.reserve<=0)return;this.reloading=w.reload;this.reloadIndex=this.weapon;this.updateAmmo();toast('Перезарядка');}
  reset(){
    for(const entity of [...this.cars,...this.people,...this.police,...this.dogs,...this.services,...this.buses]){if(entity.mesh)this.scene.remove(entity.mesh);if(entity.carMesh)this.scene.remove(entity.carMesh);if(entity.medic)this.scene.remove(entity.medic);}for(const e of this.effects){this.scene.remove(e.mesh);e.mesh.geometry.dispose();e.mesh.material.dispose();}if(this.helicopter)this.scene.remove(this.helicopter);this.helicopter=null;if(this.playerHelicopter)this.scene.remove(this.playerHelicopter.mesh);this.playerHelicopter=null;
    this.cars=[];this.people=[];this.police=[];this.effects=[];this.dogs=[];this.services=[];this.buses=[];this.busRide=null;this.seatChallenge=null;this.seated=false;this.companion=null;this.companionFollowing=false;this.clearKeys();this.player.position.set(3,0,8);this.player.visible=true;this.player.scale.set(1,1,1);this.player.rotation.y=0;this.player.userData.head.visible=true;this.player.userData.hair.visible=true;
    this.yaw=0;this.pitch=-.12;this.lastLook=0;this.car=null;this.heli=null;this.health=100;this.stamina=100;this.money=0;this.wanted=0;this.crimeTimer=0;this.mission=0;this.fall=null;this.groundY=0;this.hiding=false;this.policeShotWait=0;this.parachute.visible=false;this.weapon=0;this.jumpY=0;this.jumpVelocity=0;this.crouched=false;this.firstPerson=false;this.shotCooldown=0;this.policeTimer=0;this.dispatchDelay=0;this.pendingCrime=0;this.robbery=null;this.storeLoot=2500;this.alarm=0;this.waypoint=null;this.mapZoom=1;this.lastFootstep=0;this.dayTime=.28;this.arrestTimer=0;this.story=new MissionManager();this.finishCutscene();this.refreshStory();this.reloading=0;this.reloadIndex=null;this.ammo=weapons.map(w=>w.clip?{clip:w.clip,reserve:w.reserve}:null);this.jewels.forEach(j=>j.visible=true);this.vaultJewels.forEach(j=>j.visible=true);this.vaultCollected=[false,false,false];this.vaultRobbery=null;
    const helicopterMesh=makeHelicopter();helicopterMesh.position.set(HELIPAD.x,0,HELIPAD.z);this.scene.add(helicopterMesh);this.playerHelicopter={mesh:helicopterMesh,angle:0,speed:0,verticalSpeed:0};
    const scooter=makeScooter();scooter.position.set(SCOOTER_RENTAL.x,0,SCOOTER_RENTAL.z);this.scene.add(scooter);this.cars.push({mesh:scooter,angle:0,speed:0,health:100,traffic:false,rental:true,paid:false});
    for(const [x,z,a,c] of [[7,0,0,0xfa759f],[-5,-40,Math.PI,0x5ce0cf],[50,5,Math.PI/2,0xffc761],[-85,4,0,0xa4b6e8],[4,90,0,0xe6e2d9],[135,-40,0,0xf18075]])this.addCar(x,z,a,c);
    for(let i=0;i<12;i++){const horizontal=i%2===0,road=(Math.floor(i/2)%7-3)*45,lane=i%4<2?3:-3,a=horizontal?(lane>0?Math.PI/2:-Math.PI/2):(lane>0?0:Math.PI);const x=horizontal?rand(-175,175):road+lane,z=horizontal?road+lane:rand(-175,175);const c=this.addCar(x,z,a,[0xe77d83,0x75b9b2,0xe8c27b,0xb09ad1][i%4]);c.traffic=true;c.mesh.userData.driver.visible=true;c.cruise=rand(8,12);}
    for(const [index,route] of BUS_ROUTES.entries()){const mesh=makeBus(),motion=createBusMotion(route);mesh.position.set(motion.x,0,motion.z);this.scene.add(mesh);this.buses.push({mesh,motion,route,index});}
    const shirts=[0xe77d83,0x75b9b2,0xe8c27b,0xb09ad1,0xeeeecc];
    for(let i=0;i<55;i++){const vertical=i%2,road=(Math.floor(i/2)%7-3)*45;const x=vertical?road+9:rand(-175,175),z=vertical?rand(-175,175):road+9;const pedestrian=this.addPerson(x,z,shirts[i%shirts.length]);pedestrian.sidewalk={vertical:!!vertical,dir:Math.random()<.5?-1:1};}
    for(let i=0;i<8;i++){const b=this.addPerson(221+(i%3)*3,-130+i*35,shirts[i%shirts.length]);b.sunbathing=true;b.mesh.rotation.z=Math.PI/2;b.mesh.position.y=.3;}
    for(let i=0;i<4;i++){const swimmer=this.addPerson(250+i*7,-100+i*55,shirts[i%shirts.length]);swimmer.mesh.position.y=-.75;swimmer.swimmer=true;}
    for(const color of [0x9247c4,0x56a469]){const leader=this.addPerson(color===0x9247c4?-88:88,45,color);for(let i=0;i<2;i++){const member=this.addPerson(leader.mesh.position.x+i*2,48+i*2,color);member.leader=leader;}}
    for(const [x,z] of [[1197,-5],[1203,0],[1197,5]]){const passenger=this.addPerson(x,z,shirts[Math.floor(Math.random()*shirts.length)],true);passenger.busPassenger=true;passenger.sitting=true;passenger.mesh.position.y=-.35;passenger.mesh.userData.legs.forEach(leg=>leg.rotation.x=-1.1);}
    const conductor=this.addPerson(1202,-8,0x598a9d,true);conductor.busPassenger=true;conductor.conductor=true;
    this.addPerson(706,-9,0xf18b83,true);this.addPerson(693,2,0xe8c27b,true);this.addPerson(905,-8,0x7c9b99,true);for(let i=0;i<5;i++){const guest=this.addPerson(994+i*3,-4,shirts[i],true);if(i===1){this.clubGuest=guest;guest.angle=0;}}
    for(let i=0;i<3;i++){const owner=this.addPerson(-29+i*5,26,shirts[i]);const dog=new THREE.Group();box(dog,0,.5,0,.7,.5,1.1,mat(i===1?0xc7a278:0x675245));box(dog,0,.7,-.65,.48,.48,.4,mat(i===1?0xc7a278:0x675245));for(const x of [-.25,.25])for(const z of [-.35,.35])box(dog,x,.2,z,.15,.4,.15,materials.dark);this.scene.add(dog);this.dogs.push({mesh:dog,owner});}
    this.selectWeapon(0);this.updateHud();this.setMarker();show(ui['vehicle-info'],false);show(ui['robbery-progress'],false);show(ui.phone,false);this.camera.position.set(3,7,18);
  }
  addCar(x,z,angle,color,police=false){const mesh=makeCar(color,police);mesh.position.set(x,0,z);mesh.rotation.y=angle;this.scene.add(mesh);const c={mesh,angle,speed:0,steering:0,traffic:false,health:200,police};this.cars.push(c);return c;}
  addPerson(x,z,color,inside=false){const mesh=makePerson(color,0x40515a,Math.random()<.14?0x754838:0xd99b79);mesh.scale.setScalar(.9);mesh.position.set(x,0,z);this.scene.add(mesh);const p={mesh,angle:rand(0,Math.PI*2),timer:rand(1,4),alive:true,health:100,panic:0,call:0,reportCooldown:0,seenBodies:new Set(),fightBack:Math.random()<.25,attackCooldown:0,corpseTime:0,inside};this.people.push(p);return p;}
  setMarker(){const p=checkpoints[this.mission%checkpoints.length];this.marker.position.set(p.x,6,p.z);ui['objective-text'].textContent=`Доберись до точки: ${p.name}`;}
  interact(){
    if(this.hiding){this.hiding=false;this.player.visible=true;this.snapCamera();toast('Ты вышел из шкафа');return;}
    if(this.heli){const h=this.heli,altitude=h.mesh.position.y;if(altitude>2&&altitude<8){toast('Поднимись выше для прыжка или приземлись');return;}this.player.position.set(h.mesh.position.x+4,altitude>2?altitude:0,h.mesh.position.z);this.player.visible=true;h.mesh.userData.pilot.visible=false;h.speed=0;this.heli=null;show(ui['vehicle-info'],false);if(altitude>=8){this.groundY=0;this.jumpY=0;this.fall={y:altitude,velocity:Math.min(0,h.verticalSpeed),deployed:false};toast('Прыжок! Нажми SPACE, чтобы раскрыть парашют');}return;}
    if(this.fall||this.groundY>2){toast('На крыше можно прыгнуть вниз и раскрыть парашют');return;}
    if(this.car){const c=this.car;const side=new THREE.Vector3(Math.cos(c.angle)*3.2,0,Math.sin(c.angle)*3.2);let p=c.mesh.position.clone().add(side);if(blocked(this.obstacles,p.x,p.z,.5))p=c.mesh.position.clone().sub(side);if(blocked(this.obstacles,p.x,p.z,.5)){toast('Здесь нельзя выйти');return;}this.player.position.copy(p);this.groundY=0;this.player.visible=true;c.mesh.userData.driver.visible=false;c.speed=0;this.car=null;show(ui['vehicle-info'],false);toast('Ты вышел из машины');return;}
    const p=this.player.position;
    if(this.busRide&&roomOf(p)==='bus'){
      const bus=this.busRide;
      if(this.seated){this.seated=false;toast('Ты встал с места');return;}
      if(this.seatChallenge){const challenge=this.seatChallenge;if(seatChallengeSuccess(challenge)&&challenge.passenger.alive&&challenge.passenger.sitting){challenge.passenger.sitting=false;challenge.passenger.panic=8;challenge.passenger.mesh.position.y=0;this.player.position.set(challenge.passenger.mesh.position.x,0,challenge.passenger.mesh.position.z);this.seated=true;toast('Место свободно · E — встать');}else toast('Не получилось занять место');this.seatChallenge=null;show(ui['robbery-progress'],false);return;}
      if(distance(p,{x:1200,z:10})<4){if(!bus.motion.doorsOpen){toast('Дождись остановки автобуса');return;}this.busRide=null;this.seatChallenge=null;this.seated=false;this.player.position.set(bus.mesh.position.x+5,0,bus.mesh.position.z);this.snapCamera();toast('Ты вышел из автобуса');return;}
      if(distance(p,{x:1200,z:-9})<4){this.busRide=null;bus.mesh.userData.doors.position.z=1.9;this.player.position.copy(bus.mesh.position);this.player.visible=false;this.cars.push({mesh:bus.mesh,angle:bus.motion.angle,speed:bus.motion.speed,health:250,traffic:false});this.buses=this.buses.filter(b=>b!==bus);this.car=this.cars.at(-1);this.car.physics=createVehicleState(bus.mesh.position.x,bus.mesh.position.z,bus.motion.angle);this.car.accumulator=0;this.yaw=bus.motion.angle;show(ui['vehicle-info']);for(const passenger of this.people.filter(q=>q.busPassenger))passenger.panic=20;this.witnessCrime(this.player.position,2);toast('Автобус угнан');return;}
      const passenger=this.people.find(q=>q.busPassenger&&q.sitting&&q.alive&&distance(q.mesh.position,p)<2.6);if(passenger){this.seatChallenge={...createSeatChallenge(),passenger};toast('Нажми E, когда индикатор окажется в центре');return;}
    }
    const boarding=this.buses.find(b=>b.motion.doorsOpen&&distance(b.mesh.position,p)<6);if(boarding){this.busRide=boarding;this.player.position.set(1200,0,9);this.jumpY=0;this.snapCamera();if(this.money>=10){this.money-=10;this.updateHud();toast(`Маршрут ${boarding.index+1}: оплата $10`);}else{toast('Нет денег на билет — вызвана полиция');this.reportCrime(1);}return;}
    if(this.story.state==='idle'&&this.story.mission&&distance(p,MISSION_START)<5){if(this.story.index===1&&this.storeLoot<=0){this.storeLoot=2500;this.jewels.forEach(j=>j.visible=true);}this.story.start(this.storeLoot);sound.tone(300,.5,'sine',.08,430);show($('cinematic'));this.refreshStory();return;}
    if(distance(p,this.playerHelicopter.mesh.position)<6){this.heli=this.playerHelicopter;this.heli.mesh.userData.pilot.visible=true;this.player.visible=false;this.yaw=this.heli.angle;show(ui['vehicle-info']);toast('Вертолёт: W/S — движение, A/D — поворот, SPACE/CTRL — высота');return;}
    const outsideRoom=EXTRA_ROOMS.find(room=>!isInside(p)&&distance(p,room.door)<5);if(outsideRoom){const from=p.clone();this.player.position.set(outsideRoom.center,0,10);this.companionThroughDoor(from,this.player.position);this.jumpY=0;this.yaw=0;this.pitch=-.12;this.snapCamera();toast(outsideRoom.name);return;}
    const currentRoom=EXTRA_ROOMS.find(room=>room.id===roomOf(p));if(currentRoom&&distance(p,{x:currentRoom.center,z:12})<4){const from=p.clone();this.player.position.set(currentRoom.door.x,0,currentRoom.door.z);this.companionThroughDoor(from,this.player.position);this.jumpY=0;this.snapCamera();return;}
    if(this.clubGuest?.alive&&roomOf(this.clubGuest.mesh.position)===roomOf(p)&&distance(this.clubGuest.mesh.position,p)<3){this.companion=this.clubGuest;if(roomOf(p)==='apartment'){this.companionFollowing=false;toast('Гостья осталась в квартире');}else{this.companionFollowing=true;toast('Знакомство: гостья пойдёт за тобой пешком');}return;}
    if(currentRoom?.id==='armory'&&distance(p,{x:900,z:-5})<5){if(this.money<200){toast('Боеприпасы стоят $200');return;}this.money-=200;for(let i=0;i<weapons.length;i++)if(this.ammo[i])this.ammo[i].reserve=weapons[i].reserve;this.updateAmmo();this.updateHud();toast('Боеприпасы пополнены');return;}
    if(currentRoom?.id==='apartment'&&distance(p,{x:1090,z:4})<4){this.hiding=true;this.player.visible=false;this.clearKeys();toast('Ты спрятался в шкафу · E — выйти');return;}
    if(currentRoom?.id==='apartment'&&distance(p,{x:1100,z:-6})<6){this.dayTime=(this.dayTime+.5)%1;this.health=100;this.stamina=100;this.updateHud();this.saveProgress();return;}
    if(!isInside(p)&&distance(p,VAULT_DOOR)<5){this.player.position.set(800,0,40);this.jumpY=0;this.yaw=0;this.pitch=-.12;this.snapCamera();toast('Галерея: пройди коридоры и найди три витрины');return;}
    if(roomOf(p)==='vault'&&distance(p,VAULT_EXIT)<4){this.player.position.set(VAULT_DOOR.x,0,VAULT_DOOR.z);this.jumpY=0;this.vaultRobbery=null;this.snapCamera();toast('Ты покинул галерею');return;}
    if(roomOf(p)==='vault'){const index=VAULT_LOOT.findIndex((v,i)=>!this.vaultCollected[i]&&distance(p,v)<4);if(index>=0){if(!this.vaultRobbery){this.vaultRobbery={index,time:0};if(this.alarm<=0&&!this.wanted)this.alarm=50;toast('Сбор драгоценностей: оставайся у витрины');}return;}}
    if(!isInside(p)&&distance(p,STORE_DOOR)<5){this.player.position.set(700,0,10);this.jumpY=0;this.yaw=0;this.pitch=-.12;this.snapCamera();toast('Ювелирный магазин · E у витрины для ограбления');return;}
    if(isInside(p)&&distance(p,INSIDE_EXIT)<4){this.player.position.set(STORE_DOOR.x,0,STORE_DOOR.z);this.jumpY=0;this.snapCamera();toast('Ты вышел из магазина');return;}
    if(isInside(p)&&distance(p,JEWELS)<5){if(this.storeLoot<=0){toast('Витрина уже пуста');return;}if(!this.robbery){this.robbery={time:0,loot:0};if(this.alarm<=0&&!this.wanted)this.alarm=20;toast('Ограбление началось! Оставайся у витрины');}return;}
    let near=this.cars.find(c=>distance(c.mesh.position,p)<5&&Math.abs(c.speed)<7);
    if(!near){const officer=this.police.find(c=>c.alive&&!c.driving&&c.carMesh.visible&&distance(c.carMesh.position,p)<5);if(officer){near={mesh:officer.carMesh,angle:officer.angle,speed:0,health:200,police:true,traffic:false};this.cars.push(near);officer.carMesh=new THREE.Group();officer.carMesh.visible=false;officer.carStolen=true;toast('Полицейская машина угнана');}}
    if(near){if(near.destroyed){toast('Транспорт уничтожен');return;}if(near.flooded){toast('Двигатель залит — транспорт не заводится');return;}if(near.rental&&!near.paid){if(this.money<100){toast('Прокат самоката стоит $100');return;}this.money-=100;near.paid=true;this.updateHud();toast('Самокат арендован за $100');}if(near.traffic){near.traffic=false;const driver=this.addPerson(p.x+2,p.z+2,0x77bcb0);driver.panic=18;if(Math.random()<.3){driver.call=3;driver.reportCooldown=30;this.pendingCrime=Math.max(this.pendingCrime,1);}toast('Водитель покинул автомобиль');}this.car=near;near.physics=createVehicleState(near.mesh.position.x,near.mesh.position.z,near.angle);near.physics.vx=Math.sin(near.angle)*near.speed;near.physics.vz=-Math.cos(near.angle)*near.speed;near.physics.speed=near.speed;near.accumulator=0;near.mesh.userData.driver.visible=true;this.player.visible=false;this.yaw=near.angle;show(ui['vehicle-info']);toast('W — газ · S — тормоз / назад · SPACE — ручник');}
  }
  saveProgress(){try{localStorage.setItem('neon-save',JSON.stringify({version:1,money:this.money,health:this.health,dayTime:this.dayTime,missionIndex:this.story.index,storeLoot:this.storeLoot,vaultCollected:this.vaultCollected,ammo:this.ammo}));toast('Отдых завершён — игра сохранена');}catch{toast('Не удалось сохранить игру');}}
  loadProgress(){try{const data=JSON.parse(localStorage.getItem('neon-save'));if(data?.version!==1)throw new Error('invalid save');this.money=clamp(Number(data.money)||0,0,1e9);this.health=clamp(Number(data.health)||100,1,100);this.dayTime=clamp(Number(data.dayTime)||0,0,1);this.story.index=clamp(Math.floor(Number(data.missionIndex)||0),0,4);this.storeLoot=clamp(Number(data.storeLoot)||0,0,2500);this.jewels.forEach((j,i)=>j.visible=i>=this.jewels.length-Math.ceil(this.storeLoot/500));this.vaultCollected=[0,1,2].map(i=>!!data.vaultCollected?.[i]);this.vaultJewels.forEach((j,i)=>j.visible=!this.vaultCollected[i]);if(Array.isArray(data.ammo))this.ammo.forEach((a,i)=>{if(a&&data.ammo[i]){a.clip=clamp(Number(data.ammo[i].clip)||0,0,weapons[i].clip);a.reserve=clamp(Number(data.ammo[i].reserve)||0,0,999);}});this.player.position.set(1100,0,4);this.snapCamera();this.refreshStory();this.updateHud();this.updateAmmo();toast('Игра загружена в квартире');}catch{toast('Не удалось загрузить сохранение');}}
  companionThroughDoor(from,to){const guest=this.companion;if(!guest?.alive||!this.companionFollowing||roomOf(guest.mesh.position)!==roomOf(from)||distance(guest.mesh.position,from)>15)return;const spots=[[3,0],[-3,0],[0,3],[0,-3]];const spot=spots.find(([x,z])=>!blocked(this.obstacles,to.x+x,to.z+z,.45))||[0,0];guest.mesh.position.set(to.x+spot[0],0,to.z+spot[1]);guest.route=null;}
  updateHud(){ui.wanted.textContent='★'.repeat(this.wanted);show(ui.wanted,this.wanted>0);ui.cash.textContent=`$ ${this.money.toLocaleString('ru-RU')}`;ui['health-bar'].style.width=`${this.health}%`;ui['health-num'].textContent=Math.ceil(this.health);ui['stamina-bar'].style.width=`${this.stamina}%`;document.querySelector('.map-wrap').classList.toggle('alert',this.wanted>0);}
  reportCrime(level=1){this.wanted=nextWanted(this.wanted,level);this.crimeTimer=180;this.policeTimer=0;this.dispatchDelay=Math.max(this.dispatchDelay,7);this.updateHud();toast('Вызвана полиция. Патруль уже в пути');}
  witnessCrime(pos,level=1){let found=false;for(const p of this.people){if(!p.alive||distance(p.mesh.position,pos)>25||lineBlocked(this.obstacles,p.mesh.position,pos))continue;p.panic=20;if(!this.wanted&&!p.call&&p.reportCooldown<=0){p.reportCooldown=30;p.call=rand(2,5);this.pendingCrime=Math.max(this.pendingCrime,level);found=true;}}if(found)toast('Очевидцы в панике — кто-то звонит в полицию');}
  damagePlayer(amount){this.health=Math.max(0,this.health-amount);const flash=$('damage-flash');flash.classList.add('hit');clearTimeout(this.hitFlashTimer);this.hitFlashTimer=setTimeout(()=>flash.classList.remove('hit'),180);this.updateHud();if(this.health<=0)this.respawn();}
  damagePerson(person,amount,source){
    if(!person.alive)return;
    person.health=(person.health??130)-amount;person.hitReaction=.3;
    const stain=new THREE.Mesh(new THREE.CircleGeometry(.3,12),new THREE.MeshBasicMaterial({color:0x77172c,transparent:true,opacity:.65,depthWrite:false}));stain.rotation.x=-Math.PI/2;stain.position.set(person.mesh.position.x,.09,person.mesh.position.z);this.scene.add(stain);this.effects.push({mesh:stain,time:90});
    if(person.health<=0){person.alive=false;person.call=0;person.corpseTime=240;person.mesh.rotation.z=Math.PI/2;person.mesh.position.y=.3;this.witnessCrime(person.mesh.position,2);}
    else if(person.fightBack){person.anger=15;person.panic=0;}
    if(this.police.includes(person)&&this.wanted===0)this.reportCrime(2);
  }
  shoot(){
    if(this.hiding||this.car||this.heli||this.shotCooldown>0||(this.reloading>0&&this.reloadIndex===this.weapon))return;
    const w=weapons[this.weapon],ammo=this.ammo[this.weapon];
    if(ammo&&ammo.clip<=0){this.reloadWeapon();return;}
    this.shotCooldown=w.delay;if(ammo){ammo.clip--;this.updateAmmo();}
    const origin=this.player.position.clone().add(new THREE.Vector3(0,1.3,0));
    const direction=new THREE.Vector3();this.camera.getWorldDirection(direction);
    const ray=new THREE.Raycaster(this.camera.position,direction,0,w.range+12);
    const actors=[...this.people,...this.police].filter(p=>p.alive&&p.mesh.visible);const carTargets=[...this.cars,...this.police.filter(p=>p.carMesh.visible).map(p=>({mesh:p.carMesh,police:true,owner:p}))];
    for(const vehicle of carTargets)vehicle.mesh.updateMatrixWorld(true);
    for(const actor of actors)actor.mesh.updateMatrixWorld(true);
    let target=null,targetCar=null,point=null,hitWheel=false;
    for(const hit of ray.intersectObjects([...actors.map(p=>p.mesh),...carTargets.map(c=>c.mesh)],true)){
      let root=hit.object;while(root.parent&&root.parent!==this.scene)root=root.parent;
      const candidate=actors.find(p=>p.mesh===root),vehicle=carTargets.find(c=>c.mesh===root);
      if(vehicle&&distance(vehicle.mesh.position,this.player.position)<=w.range&&!lineBlocked(this.obstacles,this.player.position,vehicle.mesh.position)){targetCar=vehicle;point=hit.point;hitWheel=!!hit.object.userData.isWheel;break;}
      if(candidate&&distance(candidate.mesh.position,this.player.position)<=w.range&&!lineBlocked(this.obstacles,this.player.position,candidate.mesh.position)){target=candidate;point=hit.point;break;}
    }
    if(w.kind==='hands'||w.kind==='bat'){
      const forward=new THREE.Vector3(Math.sin(this.yaw),0,-Math.cos(this.yaw));
      target=actors.find(p=>{const d=p.mesh.position.clone().sub(this.player.position);return d.length()<w.range&&d.dot(forward)>0&&!lineBlocked(this.obstacles,this.player.position,p.mesh.position);})||null;
      if(target)this.damagePerson(target,w.damage,origin);sound.shot('hands');return;
    }
    sound.shot(w.kind);this.witnessCrime(this.player.position,1);
    let end=point||origin.clone().addScaledVector(direction,w.range);
    // Limit the tracer at the first building crossed by the line of fire.
    if(!point&&!isInside(origin)){for(let i=1;i<=80;i++){const p=origin.clone().lerp(end,i/80);if(blocked(this.obstacles,p.x,p.z,.05)){end=p;break;}}}
    const bullet=new THREE.Mesh(new THREE.SphereGeometry(w.kind==='rocket'?.16:.055,8,6),new THREE.MeshBasicMaterial({color:w.kind==='rocket'?0xff813f:0xffe19b}));bullet.position.copy(origin);this.scene.add(bullet);
    this.effects.push({mesh:bullet,time:Math.max(.04,origin.distanceTo(end)/(w.kind==='rocket'?45:180)),duration:Math.max(.04,origin.distanceTo(end)/(w.kind==='rocket'?45:180)),start:origin,end,target,targetCar,hitWheel,damage:w.damage,rocket:w.kind==='rocket',projectile:true});
  }
  update(dt,t){
    if(this.story.state==='intro'){this.updateStory(dt,t);this.updateEnvironment(dt,t);return;}
    this.policeShotWait=Math.max(0,this.policeShotWait-dt);
    this.shotCooldown=Math.max(0,this.shotCooldown-dt);if(this.reloading>0){this.reloading=Math.max(0,this.reloading-dt);if(this.reloading===0){const a=this.ammo[this.reloadIndex],w=weapons[this.reloadIndex],n=Math.min(w.clip-a.clip,a.reserve);a.clip+=n;a.reserve-=n;this.reloadIndex=null;this.updateAmmo();}}if(this.mouse.left&&ui['weapon-wheel'].classList.contains('hidden')&&ui.phone.classList.contains('hidden'))this.shoot();
    if(this.car)this.updateCar(dt,t);else if(this.heli)this.updateHelicopter(dt,t);else if(!this.hiding)this.updatePlayer(dt,t);
    this.updateTraffic(dt,t);this.updateBuses(dt);this.updatePeople(dt,t);this.updateDogs(dt);this.updatePolice(dt,t);this.updateServices(dt,t);this.updateVehicleIncidents(dt,t);this.updateRobbery(dt);this.updateVaultRobbery(dt);this.updateSeatChallenge(dt);this.updateEnvironment(dt,t);this.updateStory(dt,t);
    const target=this.car?this.car.mesh:this.heli?this.heli.mesh:this.player;
    if(this.story.state==='idle'&&!isInside(target.position)&&distance(target.position,this.marker.position)<6){this.money+=500;this.mission++;this.setMarker();this.updateHud();toast('Контрольная точка пройдена: +$500');}
    if(this.waypoint&&!isInside(target.position)&&distance(target.position,this.waypoint)<6){this.waypoint=null;toast('Ты прибыл к метке');}
    this.marker.material.opacity=.35+Math.sin(t*3)*.12;this.marker.rotation.y+=dt*.3;
    this.updateEffects(dt);
    this.updatePrompt();this.updateCamera(dt);this.drawMap(target.position);
  }
  finishCutscene(){show($('cinematic'),false);show($('skip-hint'),false);this.keys.Space=false;}
  refreshStory(){const active=this.story.state==='active';document.querySelector('.objective').classList.toggle('active',active);this.storySprite.visible=this.story.state==='idle'&&!!this.story.mission;if(active){$('objective-title').textContent=this.story.mission.title;ui['objective-text'].textContent=`${this.story.goal.text} · ${Math.ceil(this.story.time)} с`;this.marker.position.set(this.story.goal.point.x,6,this.story.goal.point.z);this.marker.material.color.set(0xffd35c);}else if(this.marker){this.marker.material.color.set(0x74ffe2);this.setMarker();}}
  updateStory(dt,t){
    if(this.story.state==='idle')return;
    const previous=this.story.state,p=this.car?.mesh.position||this.heli?.mesh.position||this.player.position;
    const event=this.story.update(dt,!!this.keys.Space,{position:p,inside:isInside(p),room:roomOf(p),loot:this.storeLoot,car:!!this.car,heli:!!this.heli,altitude:this.heli?.mesh.position.y||0});
    if(previous==='intro'&&this.story.state==='intro'){$('subtitle').textContent=this.story.elapsed<4?this.story.mission.title:this.story.mission.subtitle;show($('skip-hint'),!!this.keys.Space);$('skip-bar').style.width=`${this.story.skip/5*100}%`;const angle=this.story.elapsed*.25;this.camera.position.set(this.player.position.x+Math.sin(angle)*14,7+Math.sin(angle*.5)*2,this.player.position.z+Math.cos(angle)*14);this.camera.lookAt(this.player.position.x,1.5,this.player.position.z);return;}
    if(event==='started'){this.finishCutscene();this.snapCamera();this.refreshStory();toast('Миссия началась');}
    else if(event==='stage'){this.refreshStory();sound.click();}
    else if(event==='failed'){this.finishCutscene();this.refreshStory();toast('Миссия провалена — время вышло');}
    else if(event?.complete){this.money+=event.reward;this.finishCutscene();this.refreshStory();this.updateHud();toast(event.finished?'Все 4 миссии пройдены. Новые появятся позже!':`Миссия пройдена: +$${event.reward}`);}
    else if(this.story.state==='active')ui['objective-text'].textContent=`${this.story.goal.text} · ${Math.ceil(this.story.time)} с`;
  }
  updateEffects(dt){for(const e of this.effects){e.time-=dt;if(e.projectile){e.mesh.position.lerpVectors(e.start,e.end,1-Math.max(0,e.time)/e.duration);if(e.time<=0&&e.rocket)this.explode(e.end);else if(e.time<=0){if(e.target&&e.target.alive&&distance(e.target.mesh.position,e.end)<2)this.damagePerson(e.target,e.damage,e.start);if(e.targetCar)this.damageVehicle(e.targetCar,e.damage,e.hitWheel);}}}for(const e of this.effects.filter(e=>e.time<=0)){this.scene.remove(e.mesh);e.mesh.geometry.dispose();e.mesh.material.dispose();}this.effects=this.effects.filter(e=>e.time>0);}
  explode(point){sound.shot('shotgun');for(const p of [...this.people,...this.police])if(p.alive&&p.mesh.visible&&distance(p.mesh.position,point)<5&&!lineBlocked(this.obstacles,point,p.mesh.position))this.damagePerson(p,95,point);for(const car of this.cars)if(distance(car.mesh.position,point)<6&&!lineBlocked(this.obstacles,point,car.mesh.position))this.damageVehicle(car,130,false);if(!this.car&&distance(this.player.position,point)<5&&!lineBlocked(this.obstacles,point,this.player.position))this.damagePlayer(35);const blast=new THREE.Mesh(new THREE.SphereGeometry(2,12,8),new THREE.MeshBasicMaterial({color:0xff993e,transparent:true,opacity:.65}));blast.position.copy(point);this.scene.add(blast);this.effects.push({mesh:blast,time:.25});}
  damageVehicle(car,amount,wheel){if(car.owner){car.owner.vehicleHealth=(car.owner.vehicleHealth??200)-amount;if(wheel)car.owner.tireDamaged=true;return;}if(wheel){car.tireDamaged=true;toast('Колесо пробито');}car.health=(car.health??200)-amount;if(car.health<=0&&!car.burning&&!car.destroyed){car.burning=true;car.burnTime=5;car.fireLife=120;const flames=new THREE.Group();for(let i=0;i<4;i++){const flame=new THREE.Mesh(new THREE.ConeGeometry(.45,2,6),new THREE.MeshBasicMaterial({color:i%2?0xffb442:0xf04f26}));flame.position.set((i-1.5)*.5,1.4,-1.5);flames.add(flame);}car.mesh.add(flames);car.flames=flames;this.callService('fire',{mesh:car.mesh});toast('Машина горит — вызывают пожарных');}}
  updateVehicleIncidents(dt,t){for(const car of this.cars){if(!car.burning)continue;if(car.flames)car.flames.scale.y=.8+Math.sin(t*8)*.2;car.fireLife-=dt;if(!car.destroyed){car.burnTime-=dt;if(car.burnTime<=0){car.destroyed=true;car.speed=0;if(car.physics){car.physics.vx*=.3;car.physics.vz*=.3;}for(const p of [...this.people,...this.police])if(p.alive&&p.mesh.visible&&distance(p.mesh.position,car.mesh.position)<6)this.damagePerson(p,90,car.mesh.position);if(!this.car&&distance(this.player.position,car.mesh.position)<6)this.damagePlayer(35);toast('Взрыв автомобиля');sound.shot('shotgun');}}if(car.fireLife<=0){car.burning=false;if(car.flames){car.mesh.remove(car.flames);car.flames=null;}}}}
  updateEnvironment(dt,t){
    this.dayTime=(this.dayTime+dt/900)%1;const phase=this.dayTime*Math.PI*2,altitude=Math.sin(phase),day=clamp((altitude+.12)*1.5,.06,1);
    this.scene.background.setRGB(.035+.38*day,.055+.58*day,.12+.72*day);this.scene.fog.color.copy(this.scene.background);
    this.hemi.intensity=.28+1.75*day;this.sunLight.intensity=.08+2.1*day;const p=this.car?.mesh.position||this.heli?.mesh.position||this.player.position,center=isInside(p)?{x:0,z:0}:p;
    this.sunLight.position.set(center.x+Math.cos(phase)*110,45+Math.max(0,altitude)*130,center.z-90);this.sunLight.target.position.set(center.x,0,center.z);this.sunLight.target.updateMatrixWorld();
    this.sunDisc.position.set(center.x+Math.cos(phase)*230,Math.max(-30,altitude*180),center.z-250);this.sunDisc.visible=altitude>-.05;this.sunGlow.position.copy(this.sunDisc.position);this.sunGlow.visible=this.sunDisc.visible;this.airplane.position.set(((t*9)%700)-350,125,-180);this.airplane.rotation.y=Math.PI/2;
    this.moon.position.set(center.x-Math.cos(phase)*230,Math.max(-30,-altitude*180),center.z+250);this.moon.visible=altitude<.05;
    this.streetLight.position.set(Math.round(center.x/45)*45+8,8,Math.round(center.z/45)*45+8);this.streetLight.intensity=(1-day)*65;this.litWindows.emissiveIntensity=(1-day)*1.5;if(this.waterMaterial.userData.shader)this.waterMaterial.userData.shader.uniforms.uTime.value=t;if(this.car){const c=this.car;this.headlight.position.set(c.mesh.position.x,1.1,c.mesh.position.z);this.headlight.target.position.set(c.mesh.position.x+Math.sin(c.angle)*25,.2,c.mesh.position.z-Math.cos(c.angle)*25);this.headlight.target.updateMatrixWorld();this.headlight.intensity=(1-day)*140;}else this.headlight.intensity=0;const phaseTraffic=Math.floor(t/12)%2;for(const signal of this.signals)signal.lamp.material=mat((signal.axis==='z')===(phaseTraffic===0)?0x5dfb8a:0xff503b,{emissive:(signal.axis==='z')===(phaseTraffic===0)?0x0b992c:0xff1010});
  }
  updateCar(dt,t){
    const c=this.car, ps=c.physics;
    const input={throttle:(!c.flooded&&!c.destroyed&&(this.down('forward')||this.down('back')))?1:0,brake:this.down('back')&&this.down('forward')?1:0,reverse:this.down('back')&&!this.down('forward'),steer:(this.down('right')?1:0)-(this.down('left')?1:0),handbrake:this.down('jump')};
    c.accumulator=Math.min((c.accumulator||0)+dt,.1);
    while(c.accumulator>=VEHICLE_STEP){
      const oldX=ps.x,oldZ=ps.z;
      const onRoad=Math.abs(ps.x-Math.round(ps.x/45)*45)<6.5||Math.abs(ps.z-Math.round(ps.z/45)*45)<6.5;
      stepVehicle(ps,input,VEHICLE_STEP,(onRoad?1:.58)*(c.tireDamaged?.65:1),c.rental?{...vehicleDefaults,wheelbase:1.25,engine:3.8,topSpeed:8.5,reverseSpeed:2.5}:vehicleDefaults);
      const other=this.cars.find(other=>other!==c&&distance(other.mesh.position,ps)<3.3);
      const policeCar=this.police.find(p=>p.alive&&p.carMesh.visible&&distance(p.carMesh.position,ps)<3.3);
      if(blocked(this.obstacles,ps.x,ps.z,1.7)||other||policeCar){
        ps.x=oldX;ps.z=oldZ;ps.vx*=-.12;ps.vz*=-.12;ps.speed*=.12;ps.yawRate*=.25;
        if(other){other.speed*=.45;}if(policeCar)policeCar.speed*=.35;
      }
      c.accumulator-=VEHICLE_STEP;
    }
    if(isWater(ps)){c.flooded=true;ps.vx*=.96;ps.vz*=.96;ps.speed*=.96;c.mesh.position.y=Math.max(-1.8,c.mesh.position.y-dt*.25);}else c.mesh.position.y=0;c.mesh.position.x=ps.x;c.mesh.position.z=ps.z;c.angle=ps.yaw;c.speed=ps.speed;c.mesh.rotation.y=ps.yaw;
    if(c.mesh.userData.frontWheels)for(const pivot of c.mesh.userData.frontWheels)pivot.rotation.y=ps.wheelAngle;
    ui.speed.textContent=Math.round(Math.abs(c.speed)*3.6);if(t-this.lastLook>2&&!this.mouse.right)this.yaw+=wrapAngle(c.angle-this.yaw)*(1-Math.exp(-dt*1.3));sound.engine(c.speed,t);if(c.police&&c.siren)sound.siren(t);
    for(const p of [...this.people,...this.police]){if(p.alive&&p.mesh.visible&&Math.abs(c.speed)>4&&distance(p.mesh.position,c.mesh.position)<2.2){this.damagePerson(p,Math.abs(c.speed)*8,c.mesh.position);c.speed*=.55;ps.vx*=.55;ps.vz*=.55;this.witnessCrime(p.mesh.position,2);}}
  }
  updateHelicopter(dt,t){
    const h=this.heli,throttle=(this.down('forward')?1:0)-(this.down('back')?1:0),turn=(this.down('right')?1:0)-(this.down('left')?1:0),lift=(this.down('jump')?1:0)-(this.down('crouch')?1:0);
    h.angle+=turn*dt*.9;h.speed=THREE.MathUtils.lerp(h.speed,throttle*24,Math.min(1,dt*1.3));h.verticalSpeed=THREE.MathUtils.lerp(h.verticalSpeed,lift*9,Math.min(1,dt*2));
    const nx=h.mesh.position.x+Math.sin(h.angle)*h.speed*dt,nz=h.mesh.position.z-Math.cos(h.angle)*h.speed*dt,ny=clamp(h.mesh.position.y+h.verticalSpeed*dt,0,85);
    if(nx>-190&&nx<550&&nz>-190&&nz<190&&(ny>35||!blocked(this.obstacles,nx,nz,2))){h.mesh.position.x=nx;h.mesh.position.z=nz;}else h.speed*=.5;
    h.mesh.position.y=ny;h.mesh.rotation.y=h.angle;h.mesh.userData.rotor.rotation.y+=dt*18;ui.speed.textContent=Math.round(Math.abs(h.speed)*3.6);sound.engine(18,t);
    if(t-this.lastLook>2)this.yaw+=wrapAngle(h.angle-this.yaw)*(1-Math.exp(-dt));
  }
  blockedAtHeight(x,z,r,y){if(isInside({x,z}))return blocked(this.obstacles,x,z,r);return blocked(this.obstacles.filter(o=>(o.height??8)+.85>y+.1),x,z,r);}
  updatePlayer(dt,t){
    const forward=(this.down('forward')?1:0)-(this.down('back')?1:0),side=(this.down('right')?1:0)-(this.down('left')?1:0),moving=!!(forward||side),water=isWater(this.player.position);
    if(moving)this.seated=false;const sprint=moving&&this.down('sprint')&&this.stamina>1&&!this.crouched&&!water&&!this.fall;this.stamina=staminaStep(this.stamina,sprint,dt);this.updateHud();
    if(moving){const v=new THREE.Vector3(Math.sin(this.yaw)*forward+Math.cos(this.yaw)*side,0,-Math.cos(this.yaw)*forward+Math.sin(this.yaw)*side).normalize(),speed=this.fall?(this.fall.deployed?6:3):water?3:this.crouched?2.4:sprint?9:5;
      const nx=this.player.position.x+v.x*speed*dt,nz=this.player.position.z+v.z*speed*dt;
      const crowd=(x,z)=>this.people.some(p=>p.alive&&distance(p.mesh.position,{x,z})<.65)||this.police.some(p=>p.alive&&p.mesh.visible&&distance(p.mesh.position,{x,z})<.7);
      if(!this.blockedAtHeight(nx,this.player.position.z,.45,this.player.position.y)&&((this.player.position.y>3)||!crowd(nx,this.player.position.z)))this.player.position.x=nx;
      if(!this.blockedAtHeight(this.player.position.x,nz,.45,this.player.position.y)&&((this.player.position.y>3)||!crowd(this.player.position.x,nz)))this.player.position.z=nz;
      this.player.rotation.y=Math.atan2(-v.x,-v.z);const pace=sprint?12:8,step=Math.sin(t*pace)*.45;
      animatePerson(this.player,t*pace,sprint?1.1:.75);
      if(t-this.lastFootstep>(sprint?.3:.48)&&!water){sound.footstep();this.lastFootstep=t;}
    }else{for(const part of [...this.player.userData.legs,...this.player.userData.arms])part.rotation.x=0;}
    const p=this.player.position,roof=isInside(p)?0:roofHeight(this.obstacles,p.x,p.z),surface=roof<=p.y+.1?roof:0;
    if(!this.fall&&this.groundY>surface+.5){this.fall={y:this.groundY+this.jumpY,velocity:this.jumpVelocity,deployed:false};this.jumpY=0;this.jumpVelocity=0;}
    if(this.fall){const result=stepFall(this.fall,dt,surface);p.y=this.fall.y;if(result.landed){this.groundY=surface;this.fall=null;this.parachute.visible=false;if(result.impact>12&&!water){this.damagePlayer(Math.min(100,(result.impact-12)*4));toast('Жёсткое приземление');}else toast(surface>0?'Приземление на крышу':'Приземление');}}
    else if(water){this.groundY=0;this.jumpY=0;this.jumpVelocity=0;p.y=-.75+Math.sin(t*3)*.08;}
    else{this.groundY=surface;const jump=jumpStep(this.jumpY,this.jumpVelocity,dt);this.jumpY=jump.y;this.jumpVelocity=jump.velocity;p.y=this.groundY+this.jumpY;}
    this.player.scale.y=this.seated?.72:this.crouched?.65:1;
  }
  updateTraffic(dt,t){
    const target=this.car?.mesh.position||this.heli?.mesh.position||this.player.position;
    for(const c of this.cars){if(!c.traffic||c===this.car)continue;
      const f={x:Math.sin(c.angle),z:-Math.cos(c.angle)},dx=target.x-c.mesh.position.x,dz=target.z-c.mesh.position.z,along=dx*f.x+dz*f.z,across=Math.abs(dx*f.z-dz*f.x);
      let stopping=along>0&&along<12&&across<3;
      const vertical=Math.abs(f.z)>.5,axis=vertical?c.mesh.position.z*f.z:c.mesh.position.x*f.x;
      const until=Math.ceil((axis+5)/45)*45-axis,green=(Math.floor(t/12)%2===0)===vertical;
      if(!green&&until>5&&until<13)stopping=true;
      for(const other of this.cars){if(other===c)continue;const ox=other.mesh.position.x-c.mesh.position.x,oz=other.mesh.position.z-c.mesh.position.z;const ahead=ox*f.x+oz*f.z,side=Math.abs(ox*f.z-oz*f.x);if(ahead>0&&ahead<9&&side<2.8){stopping=true;break;}}
      c.speed=THREE.MathUtils.lerp(c.speed,stopping?0:c.cruise,Math.min(1,dt*(stopping?3:1)));c.mesh.position.x+=f.x*c.speed*dt;c.mesh.position.z+=f.z*c.speed*dt;
      if(c.mesh.position.x>195)c.mesh.position.x=-195;if(c.mesh.position.x< -195)c.mesh.position.x=195;if(c.mesh.position.z>195)c.mesh.position.z=-195;if(c.mesh.position.z< -195)c.mesh.position.z=195;
    }
  }
  updateBuses(dt){for(const bus of this.buses){const wasOpen=bus.motion.doorsOpen;stepBus(bus.motion,bus.route,dt);bus.mesh.position.set(bus.motion.x,0,bus.motion.z);bus.mesh.rotation.y=bus.motion.angle;bus.mesh.userData.doors.position.z=bus.motion.doorsOpen?2.8:1.9;if(this.busRide===bus&&!wasOpen&&bus.motion.doorsOpen){const stop=(bus.motion.target+bus.route.length-1)%bus.route.length+1;toast(`Маршрут ${bus.index+1}: остановка ${stop}, двери открыты на 20 секунд`);sound.click();}}}
  updatePeople(dt,t){
    const target=this.car?.mesh.position||this.heli?.mesh.position||this.player.position;
    for(const p of this.people){if(!p.alive){p.corpseTime-=dt;p.bodyAge=(p.bodyAge||0)+dt;continue;}
      if(!this.car&&!this.heli&&this.weapon>0&&distance(p.mesh.position,target)<15&&!lineBlocked(this.obstacles,p.mesh.position,target))p.panic=Math.max(p.panic,5);
      p.reportCooldown=Math.max(0,p.reportCooldown-dt);if(this.wanted>0)p.call=0;if(p.call>0){p.call-=dt;if(p.call<=0){this.reportCrime(Math.max(1,this.pendingCrime));this.pendingCrime=0;for(const other of this.people)other.call=0;}}
      if(p.panic>0){p.panic-=dt;for(const other of this.people){if(other!==p&&other.alive&&other.panic<=0&&distance(other.mesh.position,p.mesh.position)<4&&!lineBlocked(this.obstacles,other.mesh.position,p.mesh.position))other.panic=8;}}
      const corpse=this.people.find(q=>!q.alive&&!p.seenBodies.has(q)&&distance(q.mesh.position,p.mesh.position)<12&&!lineBlocked(this.obstacles,p.mesh.position,q.mesh.position));if(corpse){p.seenBodies.add(corpse);p.panic=20;if(!this.wanted&&p.reportCooldown<=0&&!p.call){p.reportCooldown=30;p.call=rand(2,5);this.pendingCrime=Math.max(this.pendingCrime,2);}}
      if(p===this.companion&&this.companionFollowing&&!this.car&&!this.heli&&roomOf(p.mesh.position)===roomOf(target)&&p.panic<=0&&!p.anger){const dist=distance(p.mesh.position,target);if(dist>3){let next=target;if(!isInside(target)&&lineBlocked(this.obstacles,p.mesh.position,target)){p.routeTimer=(p.routeTimer||0)-dt;if(p.routeTimer<=0||!p.route?.length){p.route=findFootRoute(p.mesh.position,target,(x,z)=>blocked(this.obstacles,x,z,.45));p.routeTimer=2;}while(p.route?.length&&distance(p.mesh.position,p.route[0])<2.5)p.route.shift();next=p.route?.[0]||target;}const d=new THREE.Vector3(next.x-p.mesh.position.x,0,next.z-p.mesh.position.z);this.moveCop(p,d,dt,4.5);animatePerson(p.mesh,t*7,.8);}continue;}
      if(p.sitting&&p.panic<=0&&!p.anger)continue;if(p.sitting){p.sitting=false;p.mesh.position.y=0;}
      if(p.conductor&&p.panic<=0&&!p.anger)continue;
      if(p.sunbathing&&p.panic<=0&&!p.anger)continue;if(p.sunbathing){p.sunbathing=false;p.mesh.rotation.z=0;p.mesh.position.y=0;}if(p.leader?.alive&&p.panic<=0&&distance(p.mesh.position,p.leader.mesh.position)>3){const d=p.leader.mesh.position.clone().sub(p.mesh.position);p.angle=Math.atan2(d.x,-d.z);}
      p.timer-=dt;if(p.timer<=0){if(p.sidewalk)p.sidewalk.dir*=-1;else p.angle+=rand(-1.5,1.5);p.timer=rand(6,15);}if(p.sidewalk&&p.panic<=0&&!p.anger){p.angle=p.sidewalk.vertical?(p.sidewalk.dir>0?Math.PI:0):(p.sidewalk.dir>0?Math.PI/2:-Math.PI/2);}if(p.panic>0&&distance(p.mesh.position,target)<25){const d=p.mesh.position.clone().sub(target);p.angle=Math.atan2(d.x,-d.z);}
      if(p.anger>0){p.anger-=dt;const d=target.clone().sub(p.mesh.position);p.angle=Math.atan2(d.x,-d.z);p.attackCooldown=Math.max(0,p.attackCooldown-dt);if(!this.car&&d.length()<2&&p.attackCooldown<=0){this.damagePlayer(8);p.attackCooldown=1.2;}}
      let speed=(p.panic>0||p.anger>0)?4:1.5;if(p.sidewalk&&p.panic<=0&&!p.anger){const coordinate=p.sidewalk.vertical?p.mesh.position.z:p.mesh.position.x;const nearCross=Math.abs(coordinate-Math.round(coordinate/45)*45);const green=(Math.floor(t/12)%2===0)===p.sidewalk.vertical;if(!green&&nearCross>6&&nearCross<10)speed=0;}const nx=p.mesh.position.x+Math.sin(p.angle)*dt*speed,nz=p.mesh.position.z-Math.cos(p.angle)*dt*speed;
      const hitPlayer=!this.car&&distance({x:nx,z:nz},this.player.position)<.7;const hitCrowd=this.people.some(other=>other!==p&&other.alive&&distance(other.mesh.position,{x:nx,z:nz})<.65);
      if(!blocked(this.obstacles,nx,nz,.45)&&!hitPlayer&&!hitCrowd){p.mesh.position.x=nx;p.mesh.position.z=nz;}else p.angle+=Math.PI*.7;
      if(p.swimmer)p.mesh.position.y=isWater(p.mesh.position)?-.75+Math.sin(t*3)*.08:0;p.mesh.rotation.y=p.angle;animatePerson(p.mesh,t*(p.panic>0?11:6),p.panic>0?1:.7);
    }
    for(const p of this.people.filter(person=>!person.alive&&person.corpseTime<=0)){this.scene.remove(p.mesh);}this.people=this.people.filter(person=>person.alive||person.corpseTime>0);
  }
  callService(type,body=null){
    const location=body?.mesh.position||this.car?.mesh.position||this.heli?.mesh.position||this.player.position;const extra=EXTRA_ROOMS.find(room=>room.id===roomOf(location));const target=isInside(location)?(extra?.door||(roomOf(location)==='vault'?VAULT_DOOR:STORE_DOOR)):location;
    const spawn={x:clamp(Math.round((target.x+90)/45)*45,-180,180),z:clamp(Math.round((target.z+90)/45)*45,-180,180)};
    const mesh=makeCar(type==='medical'?0xf1f1e9:type==='fire'?0xd44842:0xe5e7e9,type==='police');mesh.position.set(spawn.x,0,spawn.z);mesh.userData.driver.visible=true;this.scene.add(mesh);
    const medic=makePerson(type==='medical'?0x7bc7ca:type==='fire'?0xe6bb63:0x273f6a,0x303d50);medic.visible=false;this.scene.add(medic);
    if(body)body.serviceAssigned=true;this.services.push({type,mesh,medic,body,goal:{x:target.x,z:target.z},state:'arriving',speed:0,angle:0,wait:0,load:0});toast('Служба 911 направлена к месту');
  }
  updateServices(dt,t){
    const waiting=this.people.filter(p=>!p.alive&&!p.serviceAssigned&&p.bodyAge>=60&&!isInside(p.mesh.position));
    if(waiting.length){const existing=this.services.filter(s=>s.type==='medical'&&s.state!=='leaving').length;const needed=Math.max(0,Math.ceil(waiting.length/3)-existing);for(let i=0;i<needed;i++)this.callService('medical',waiting[i*3]);}
    for(const s of this.services){
      if(s.state==='arriving'||s.state==='leaving'){
        const target=s.state==='leaving'?{x:-180,z:-180}:s.goal,route=streetRoute(s.mesh.position,target),next=route.find((v,i)=>i>0&&distance(v,s.mesh.position)>4)||target;
        const desired=Math.atan2(next.x-s.mesh.position.x,-(next.z-s.mesh.position.z));s.angle+=clamp(wrapAngle(desired-s.angle),-1,1)*dt;s.mesh.rotation.y=s.angle;s.speed=THREE.MathUtils.lerp(s.speed,9,Math.min(1,dt));
        const nx=s.mesh.position.x+Math.sin(s.angle)*s.speed*dt,nz=s.mesh.position.z-Math.cos(s.angle)*s.speed*dt;if(!blocked(this.obstacles,nx,nz,1.5)){s.mesh.position.x=nx;s.mesh.position.z=nz;}else{s.state=s.state==='leaving'?'done':'waiting';s.wait=6;}
        if(distance(s.mesh.position,target)<9){if(s.state==='leaving')s.state='done';else if(s.type==='medical'&&s.body){s.state='to-body';s.medic.position.copy(s.mesh.position);s.medic.visible=true;}else{s.state='waiting';s.wait=8;if(s.type==='fire')for(const car of this.cars){if(car.burning&&distance(car.mesh.position,s.mesh.position)<15){car.burning=false;if(car.flames){car.mesh.remove(car.flames);car.flames=null;}}}}}
      }else if(s.state==='waiting'){s.wait-=dt;if(s.wait<=0)s.state='leaving';}
      else if(s.state==='to-body'||s.state==='to-car'){
        if(!s.body||s.body.alive||!this.people.includes(s.body)){s.state='leaving';s.medic.visible=false;continue;}
        const goal=s.state==='to-body'?s.body.mesh.position:s.mesh.position,d=goal.clone().sub(s.medic.position);d.y=0;const len=d.length();
        if(len<2){if(s.state==='to-body')s.state='to-car';else{this.scene.remove(s.body.mesh);this.people=this.people.filter(p=>p!==s.body);s.load++;s.body=this.people.find(p=>!p.alive&&!p.serviceAssigned&&p.bodyAge>=60&&!isInside(p.mesh.position));if(s.body&&s.load<3){s.body.serviceAssigned=true;s.state='to-body';}else{s.medic.visible=false;s.state='leaving';}}}
        else{d.normalize();const nx=s.medic.position.x+d.x*dt*3,nz=s.medic.position.z+d.z*dt*3;if(!blocked(this.obstacles,nx,nz,.4)){s.medic.position.x=nx;s.medic.position.z=nz;}else{s.wait+=dt;if(s.wait>12){s.body.serviceAssigned=false;s.medic.visible=false;s.state='leaving';}}s.medic.rotation.y=Math.atan2(-d.x,-d.z);animatePerson(s.medic,t*7,.8);if(s.state==='to-car'){s.body.mesh.position.set(s.medic.position.x,.8,s.medic.position.z);s.body.corpseTime=120;}}
      }
    }
    for(const s of this.services.filter(s=>s.state==='done'))this.scene.remove(s.mesh,s.medic);this.services=this.services.filter(s=>s.state!=='done');
    $('phone-clock').textContent=`${String(Math.floor(this.dayTime*24)).padStart(2,'0')}:${String(Math.floor((this.dayTime*24%1)*60)).padStart(2,'0')}`;
  }
  updateDogs(dt){for(const dog of this.dogs){const target=dog.owner.mesh.position,d=target.clone().sub(dog.mesh.position);d.y=0;const len=d.length();if(len>2&&dog.owner.alive){d.normalize();dog.mesh.position.addScaledVector(d,Math.min(len-1.5,dt*3));dog.mesh.rotation.y=Math.atan2(-d.x,-d.z);}}}
  spawnPolice(pos){const inside=isInside(pos);const spawn=inside?{x:700,z:10}:{x:clamp(Math.round((pos.x+rand(-45,45))/45)*45+3,-183,183),z:clamp(Math.round((pos.z+rand(-45,45))/45)*45+3,-183,183)};
    const mesh=makePerson(this.wanted>=5?0x18202b:0x273f6a,0x283a53),carMesh=makeCar(0xe7e8e7,true);carMesh.userData.driver.visible=true;mesh.position.set(spawn.x,0,spawn.z);carMesh.position.copy(mesh.position);mesh.visible=inside;carMesh.visible=!inside;this.scene.add(mesh,carMesh);this.police.push({mesh,carMesh,alive:true,health:this.wanted>=5?240:140,driving:!inside,angle:0,speed:0,attackCooldown:rand(.5,2)});}
  updatePolice(dt,t){
    if(this.alarm>0){this.alarm-=dt;if(this.alarm<=0)this.reportCrime(3);}
    if(this.wanted>0){this.crimeTimer-=dt;this.dispatchDelay=Math.max(0,this.dispatchDelay-dt);this.policeTimer-=dt;if(this.dispatchDelay===0&&this.policeTimer<=0&&this.police.filter(p=>p.alive).length<Math.min(this.wanted+1,5)){this.spawnPolice(this.car?.mesh.position||this.heli?.mesh.position||this.player.position);this.policeTimer=8;}if(this.crimeTimer<=0){this.wanted=0;this.updateHud();toast('Розыск прекращён');}if(this.police.some(p=>p.alive))sound.siren(t);}
    else if(this.police.length){for(const p of this.police){this.scene.remove(p.mesh,p.carMesh);}this.police=[];}
    const target=this.car?.mesh.position||this.heli?.mesh.position||this.player.position;
    let closeOfficer=false;for(const p of this.police){if(!p.alive)continue;
      if(this.hiding)continue;
      if(roomOf(target)!==roomOf(p.mesh.position)&&!p.driving){if(isInside(target)){const targetRoom=EXTRA_ROOMS.find(room=>room.id===roomOf(target));p.mesh.position.set(targetRoom?.center||(roomOf(target)==='bus'?1200:roomOf(target)==='vault'?800:700),0,roomOf(target)==='vault'?38:10);p.carMesh.visible=false;}else{p.mesh.position.set(STORE_DOOR.x,0,STORE_DOOR.z);p.carMesh.position.set(3,0,0);p.carMesh.visible=true;}}
      if(p.driving){const d=target.clone().sub(p.carMesh.position);d.y=0;const len=d.length();if((!this.car&&len<12)||len<5){p.driving=false;p.mesh.visible=true;p.mesh.position.copy(p.carMesh.position);p.mesh.position.x+=2;continue;}
        const route=streetRoute(p.carMesh.position,target),next=route.find((v,i)=>i>0&&distance(v,p.carMesh.position)>4)||target;const desired=Math.atan2(next.x-p.carMesh.position.x,-(next.z-p.carMesh.position.z)),diff=wrapAngle(desired-p.angle);p.angle=wrapAngle(p.angle+clamp(diff,-1,1)*dt);p.carMesh.rotation.y=p.angle;p.speed=THREE.MathUtils.lerp(p.speed,12,dt);const nx=p.carMesh.position.x+Math.sin(p.angle)*p.speed*dt,nz=p.carMesh.position.z-Math.cos(p.angle)*p.speed*dt;
        if(!blocked(this.obstacles,nx,nz,1.6)&&nx<200){p.carMesh.position.x=nx;p.carMesh.position.z=nz;}else{p.driving=false;p.mesh.visible=true;p.mesh.position.copy(p.carMesh.position);}p.mesh.position.copy(p.carMesh.position);continue;}
      if(this.car&&!p.carStolen&&!isInside(target)&&distance(p.mesh.position,target)>8){const back=p.carMesh.position.clone().sub(p.mesh.position);back.y=0;if(back.length()<3){p.driving=true;p.mesh.visible=false;p.speed=0;continue;}this.moveCop(p,back,dt,7);continue;}
      const d=target.clone().sub(p.mesh.position);d.y=0;const len=d.length(),visible=len<45&&Math.abs(target.y-p.mesh.position.y)<3&&!lineBlocked(this.obstacles,p.mesh.position,target);
      if(visible)this.crimeTimer=180;
      p.attackCooldown=Math.max(0,p.attackCooldown-dt);
      const covered=[...this.cars,...this.buses,...this.services,...this.police.filter(c=>c.carMesh.visible).map(c=>({mesh:c.carMesh}))].some(c=>c.mesh.visible&&segmentHitsCircle(p.mesh.position,target,c.mesh.position,c.rental?.6:1.6));
      if(this.wanted>=3&&!this.car&&visible&&!covered&&len>4&&len<25&&p.attackCooldown<=0&&this.policeShotWait<=0){p.attackCooldown=rand(1.8,3);this.policeShotWait=.8;this.damagePlayer(this.wanted>=5?11:6);sound.shot('pistol');}
      if(len>2.1){if(!visible&&!isInside(target)&&!isInside(p.mesh.position)){p.routeTimer=(p.routeTimer||0)-dt;if(p.routeTimer<=0||!p.route?.length){p.route=findFootRoute(p.mesh.position,target,(x,z)=>blocked(this.obstacles,x,z,.6));p.routeTimer=2;}while(p.route?.length&&distance(p.mesh.position,p.route[0])<2.5)p.route.shift();if(p.route?.length)d.set(p.route[0].x-p.mesh.position.x,0,p.route[0].z-p.mesh.position.z);}this.moveCop(p,d,dt,len>12?6:4);animatePerson(p.mesh,t*(len>12?11:7),len>12?1:.7);}
      else if(!this.car&&Math.abs(target.y-p.mesh.position.y)<3){closeOfficer=true;this.arrestTimer+=dt;if(this.arrestTimer>1.5&&this.arrestTimer-dt<=1.5)toast('Ты оглушён — полиция пытается задержать');if(this.arrestTimer>=4){this.arrestTimer=0;this.respawn();toast('Задержан полицией');break;}}
    }
    if(!closeOfficer)this.arrestTimer=Math.max(0,this.arrestTimer-dt*2);
    if(this.wanted>=5){if(!this.helicopter){this.helicopter=new THREE.Group();box(this.helicopter,0,0,0,3,1.4,6,materials.dark);box(this.helicopter,0,.5,3.8,.4,.4,4,materials.dark);box(this.helicopter,0,1,0,11,.1,.2,materials.dark);this.scene.add(this.helicopter);}this.helicopter.position.lerp(new THREE.Vector3(target.x+8,32,target.z+8),Math.min(1,dt));this.helicopter.children[2].rotation.y+=dt*14;}
    else if(this.helicopter){this.scene.remove(this.helicopter);this.helicopter=null;}
  }
  moveCop(p,d,dt,speed){d.normalize();const nx=p.mesh.position.x+d.x*dt*speed,nz=p.mesh.position.z+d.z*dt*speed;if(!blocked(this.obstacles,nx,nz,.45)){p.mesh.position.x=nx;p.mesh.position.z=nz;}else if(!blocked(this.obstacles,nx,p.mesh.position.z,.45))p.mesh.position.x=nx;else if(!blocked(this.obstacles,p.mesh.position.x,nz,.45))p.mesh.position.z=nz;p.mesh.rotation.y=Math.atan2(-d.x,-d.z);}
  respawn(){if(this.story.state!=='idle'){this.story.cancel();this.finishCutscene();this.refreshStory();toast('Миссия провалена');}this.health=100;this.stamina=100;this.money=Math.max(0,this.money-500);this.wanted=0;this.pendingCrime=0;this.alarm=0;if(this.car){this.car.speed=0;this.car=null;show(ui['vehicle-info'],false);}this.busRide=null;this.seatChallenge=null;this.seated=false;if(this.heli){this.heli.mesh.userData.pilot.visible=false;this.heli=null;show(ui['vehicle-info'],false);}this.player.visible=true;this.player.position.set(3,0,8);this.jumpY=0;this.groundY=0;this.fall=null;this.hiding=false;this.parachute.visible=false;this.snapCamera();for(const p of this.police)this.scene.remove(p.mesh,p.carMesh);this.police=[];this.updateHud();toast('Больница: восстановление, штраф до $500');}
  updateSeatChallenge(dt){const c=this.seatChallenge;ui['robbery-progress'].classList.toggle('seat',!!c);$('progress-title').textContent=c?'МЕСТО В АВТОБУСЕ':'ОГРАБЛЕНИЕ';if(!c)return;if(!this.busRide||!c.passenger.alive||!c.passenger.sitting||distance(this.player.position,c.passenger.mesh.position)>3){this.seatChallenge=null;show(ui['robbery-progress'],false);return;}c.elapsed+=dt;if(c.elapsed>=c.duration){this.seatChallenge=null;show(ui['robbery-progress'],false);toast('Время вышло — место осталось занято');return;}show(ui['robbery-progress']);ui['robbery-text'].textContent='Нажми E, когда шкала между 36% и 64%';ui['robbery-bar'].style.width=`${seatChallengePhase(c)*100}%`;}
  updateVaultRobbery(dt){if(!this.vaultRobbery)return;const r=this.vaultRobbery,p=this.player.position;if(roomOf(p)!=='vault'||distance(p,VAULT_LOOT[r.index])>5){this.vaultRobbery=null;show(ui['robbery-progress'],false);toast('Сбор прерван');return;}r.time+=dt;show(ui['robbery-progress']);ui['robbery-text'].textContent=`Галерея · полиция через ${Math.ceil(Math.max(0,this.alarm))} с`;ui['robbery-bar'].style.width=`${Math.min(100,r.time/5*100)}%`;if(r.time>=5){this.vaultCollected[r.index]=true;this.vaultJewels[r.index].visible=false;this.money+=1200;this.updateHud();this.vaultRobbery=null;show(ui['robbery-progress'],false);toast('Драгоценность получена: +$1200');}}
  updateRobbery(dt){if(!this.robbery){if(!this.vaultRobbery)show(ui['robbery-progress'],false);return;}if(!isInside(this.player.position)||distance(this.player.position,JEWELS)>5){this.robbery=null;show(ui['robbery-progress'],false);toast('Ограбление прервано');return;}
    this.robbery.time+=dt;show(ui['robbery-progress']);const remaining=Math.max(0,this.alarm);ui['robbery-text'].textContent=remaining>0?`Полиция через ${Math.ceil(remaining)} сек · добыча $${this.robbery.loot}`:`Полиция вызвана · добыча $${this.robbery.loot}`;ui['robbery-bar'].style.width=`${(this.robbery.time%3)/3*100}%`;
    if(this.robbery.time>=3){this.robbery.time-=3;this.robbery.loot+=500;this.money+=500;this.storeLoot=Math.max(0,this.storeLoot-500);const taken=Math.floor((2500-this.storeLoot)/500)-1;if(this.jewels[taken])this.jewels[taken].visible=false;this.updateHud();sound.click();if(this.storeLoot<=0){this.robbery=null;show(ui['robbery-progress'],false);toast('Украдено $2500. Пора уходить!');}}
  }
  updatePrompt(){let text='';const p=this.player.position;if(!this.car&&!this.heli){if(this.hiding)text='E — ВЫЙТИ ИЗ ШКАФА';else if(this.fall&&!this.fall.deployed)text='SPACE — РАСКРЫТЬ ПАРАШЮТ';else if(roomOf(p)==='apartment'&&distance(p,{x:1090,z:4})<4)text='E — СПРЯТАТЬСЯ В ШКАФ';else if(this.story.state==='idle'&&this.story.mission&&distance(p,MISSION_START)<5)text='E — НАЧАТЬ СЮЖЕТНУЮ МИССИЮ';else if(distance(p,this.playerHelicopter.mesh.position)<6)text='E — СЕСТЬ В ВЕРТОЛЁТ';else if(!isInside(p)&&EXTRA_ROOMS.some(room=>distance(p,room.door)<5))text='E — ВОЙТИ В ЗДАНИЕ';else if(EXTRA_ROOMS.some(room=>room.id===roomOf(p)&&distance(p,{x:room.center,z:12})<4))text='E — ВЫЙТИ';else if(this.clubGuest?.alive&&roomOf(this.clubGuest.mesh.position)===roomOf(p)&&distance(this.clubGuest.mesh.position,p)<3)text=roomOf(p)==='apartment'?'E — ПРИГЛАСИТЬ ОСТАТЬСЯ':'E — ПОЗНАКОМИТЬСЯ';else if(roomOf(p)==='armory'&&distance(p,{x:900,z:-5})<5)text='E — КУПИТЬ БОЕПРИПАСЫ · $200';else if(roomOf(p)==='apartment'&&distance(p,{x:1100,z:-6})<6)text='E — ОТДОХНУТЬ';else if(!isInside(p)&&distance(p,VAULT_DOOR)<5)text='E — ВОЙТИ В ГАЛЕРЕЮ';else if(roomOf(p)==='vault'&&distance(p,VAULT_EXIT)<4)text='E — ВЫЙТИ ИЗ ГАЛЕРЕИ';else if(roomOf(p)==='vault'&&VAULT_LOOT.some((v,i)=>!this.vaultCollected[i]&&distance(p,v)<4))text='E — СОБРАТЬ ДРАГОЦЕННОСТЬ';else if(!isInside(p)&&distance(p,STORE_DOOR)<5)text='E — ВОЙТИ В ЮВЕЛИРНЫЙ';else if(isInside(p)&&distance(p,INSIDE_EXIT)<4)text='E — ВЫЙТИ ИЗ МАГАЗИНА';else if(isInside(p)&&distance(p,JEWELS)<5&&!this.robbery)text='E — НАЧАТЬ ОГРАБЛЕНИЕ';else if(this.cars.some(c=>c.rental&&distance(c.mesh.position,p)<5))text=this.cars.find(c=>c.rental&&distance(c.mesh.position,p)<5).paid?'E — СЕСТЬ НА САМОКАТ':'E — АРЕНДА САМОКАТА · $100';else if(this.cars.some(c=>distance(c.mesh.position,p)<5&&Math.abs(c.speed)<7))text='E — СЕСТЬ В МАШИНУ';else if(this.seatChallenge)text='E — ПОПРОСИТЬ МЕСТО';else if(this.seated)text='E — ВСТАТЬ';else if(this.busRide&&this.people.some(q=>q.busPassenger&&q.sitting&&q.alive&&distance(q.mesh.position,p)<2.6))text='E — ПОПРОСИТЬ МЕСТО';else if(this.busRide&&roomOf(p)==='bus'&&distance(p,{x:1200,z:10})<4)text=this.busRide.motion.doorsOpen?'E — ВЫЙТИ ИЗ АВТОБУСА':'ДОЖДИСЬ ОСТАНОВКИ';else if(this.busRide&&roomOf(p)==='bus'&&distance(p,{x:1200,z:-9})<4)text='E — УГНАТЬ АВТОБУС';else if(this.buses.some(b=>b.motion.doorsOpen&&distance(b.mesh.position,p)<6))text='E — СЕСТЬ В АВТОБУС · $10';else if(isWater(p))text='ПЛЫВИ К БЕРЕГУ · W A S D';}if(!text&&document.pointerLockElement!==this.renderer.domElement&&ui.phone.classList.contains('hidden')&&ui['weapon-wheel'].classList.contains('hidden'))text='КЛИКНИ ПО ИГРЕ ДЛЯ УПРАВЛЕНИЯ МЫШЬЮ';ui.prompt.textContent=text;show(ui.prompt,!!text);}
  snapCamera(){this.camera.position.copy(this.car?.mesh.position||this.heli?.mesh.position||this.player.position);this.updateCamera(.8);}
  updateCamera(dt){const target=this.car?.mesh||this.heli?.mesh||this.player,pos=target.position,inside=isInside(pos),eye=this.car?1.5:(this.crouched?1.05:1.65);const direction=new THREE.Vector3(Math.sin(this.yaw)*Math.cos(this.pitch),Math.sin(this.pitch),-Math.cos(this.yaw)*Math.cos(this.pitch));
    this.player.userData.head.visible=!this.firstPerson;this.player.userData.hair.visible=!this.firstPerson;this.player.userData.eyes.forEach(eye=>eye.visible=!this.firstPerson);this.player.userData.glasses.visible=!this.firstPerson&&settings.appearance.glasses==='on';this.player.userData.hat.visible=!this.firstPerson&&settings.appearance.hat==='on';this.hands.visible=this.firstPerson&&!this.car&&!this.heli&&(this.mouse.right||this.weapon>0||this.pitch<-.25);this.gun.visible=this.weapon>0;
    if(this.firstPerson){const desired=pos.clone().add(new THREE.Vector3(0,eye,0));this.camera.position.lerp(desired,Math.min(1,dt*18));this.camera.lookAt(this.camera.position.clone().add(direction));}
    else{const center=pos.clone().add(new THREE.Vector3(0,eye,0));const dist=this.mouse.right?5.5:this.heli?17:this.car?11:8;let desired=center.clone().addScaledVector(direction,-dist);desired.y+=this.car?2.5:1.4;
      // Bring the camera towards the player when a wall would obstruct the view.
      for(let i=8;i>=1;i--){const point=center.clone().lerp(desired,i/8);if(this.blockedAtHeight(point.x,point.z,.2,point.y)){desired=center.clone().lerp(desired,(i-1)/8);}}
      desired.y=Math.max(inside?1.1:.4,desired.y);if(inside)desired.y=Math.min(desired.y,7);this.camera.position.lerp(desired,1-Math.exp(-dt*8));this.camera.lookAt(center.clone().addScaledVector(direction,3));}
    const fov=this.mouse.right?45:58;if(Math.abs(this.camera.fov-fov)>.01){this.camera.fov=THREE.MathUtils.lerp(this.camera.fov,fov,Math.min(1,dt*10));this.camera.updateProjectionMatrix();}
  }
  mapScale(){return Math.min($('world-map').width,$('world-map').height)/450*this.mapZoom;}
  mapBase(ctx,w,h,center,scale){ctx.fillStyle='#1c343a';ctx.fillRect(0,0,w,h);ctx.save();ctx.translate(w/2,h/2);ctx.scale(scale,scale);ctx.translate(-center.x,-center.z);ctx.fillStyle='#374e4b';ctx.fillRect(-205,-205,410,410);ctx.fillStyle='#d6bc91';ctx.fillRect(205,-205,30,410);ctx.fillStyle='#448f96';ctx.fillRect(235,-205,165,410);ctx.fillStyle='#374e4b';ctx.fillRect(400,-150,160,300);ctx.fillStyle='#68727a';ctx.fillRect(225,-7,190,14);for(let x=405;x<=540;x+=45)ctx.fillRect(x-6.5,-140,13,280);for(let z=-90;z<=90;z+=45)ctx.fillRect(400,z-6.5,160,13);ctx.fillStyle='#68727a';for(let n=-180;n<=180;n+=45){ctx.fillRect(n-6.5,-200,13,400);ctx.fillRect(-200,n-6.5,400,13);}for(const o of this.obstacles){ctx.fillStyle='#a39791';ctx.fillRect(o.x-o.hw,o.z-o.hd,o.hw*2,o.hd*2);}const mark=this.waypoint||(this.story.state==='active'?this.story.goal.point:checkpoints[this.mission%checkpoints.length]);const routeColor=this.waypoint?'#ba87ff':this.story.state==='active'?'#ffd35c':'#77f6e2';const player=this.car?.mesh.position||this.heli?.mesh.position||this.player.position;if(!isInside(player)){ctx.strokeStyle=routeColor;ctx.lineWidth=2.5/scale;ctx.setLineDash([5/scale,4/scale]);ctx.beginPath();const route=streetRoute(player,mark);ctx.moveTo(route[0].x,route[0].z);for(const point of route.slice(1))ctx.lineTo(point.x,point.z);ctx.stroke();ctx.setLineDash([]);}ctx.fillStyle='#ff85ac';ctx.fillRect(STORE_DOOR.x-4,STORE_DOOR.z-4,8,8);ctx.fillRect(VAULT_DOOR.x-4,VAULT_DOOR.z-4,8,8);for(const room of EXTRA_ROOMS)ctx.fillRect(room.door.x-3,room.door.z-3,6,6);ctx.fillStyle='#ffffff';ctx.font='bold 9px sans-serif';ctx.fillText('H',this.playerHelicopter.mesh.position.x-3,this.playerHelicopter.mesh.position.z+3);ctx.fillStyle='#80ffe3';ctx.fillText('S',SCOOTER_RENTAL.x-3,SCOOTER_RENTAL.z+3);ctx.fillStyle=routeColor;ctx.beginPath();ctx.arc(mark.x,mark.z,5,0,Math.PI*2);ctx.fill();if(this.story.state==='idle'&&this.story.mission){ctx.fillStyle='#ffd35c';ctx.font='bold 10px sans-serif';ctx.fillText('M',MISSION_START.x-3,MISSION_START.z+3);}for(const p of this.police){if(p.alive){const loc=p.driving?p.carMesh.position:p.mesh.position;ctx.fillStyle='#ff6680';ctx.fillRect(loc.x-3,loc.z-3,6,6);}}ctx.restore();}
  drawMap(pos){const c=$('minimap'),ctx=c.getContext('2d'),center=this.busRide&&roomOf(pos)==='bus'?this.busRide.mesh.position:isInside(pos)?(EXTRA_ROOMS.find(r=>r.id===roomOf(pos))?.door||(roomOf(pos)==='vault'?VAULT_DOOR:STORE_DOOR)):pos;this.mapBase(ctx,c.width,c.height,center,1);ctx.save();ctx.translate(85,85);ctx.rotate(this.yaw);ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(-5,5);ctx.lineTo(0,3);ctx.lineTo(5,5);ctx.closePath();ctx.fill();ctx.restore();}
  drawWorldMap(){const canvas=$('world-map');if(!this.map3d)this.map3d=new WorldMap3D(canvas,this.obstacles);const pos=this.car?.mesh.position||this.heli?.mesh.position||this.player.position;const room=EXTRA_ROOMS.find(r=>r.id===roomOf(pos));const position=this.busRide&&roomOf(pos)==='bus'?this.busRide.mesh.position:isInside(pos)?(room?.door||(roomOf(pos)==='vault'?VAULT_DOOR:STORE_DOOR)):pos;const goal=this.waypoint||(this.story.state==='active'?this.story.goal.point:MISSION_START);this.map3d.render({position,goal,custom:!!this.waypoint,zoom:this.mapZoom,helicopter:this.playerHelicopter.mesh.position,missionAvailable:this.story.state==='idle'&&!!this.story.mission});}
  animate(){requestAnimationFrame(()=>this.animate());const dt=Math.min(this.clock.getDelta(),.05);if(state==='playing')this.update(dt,performance.now()/1000);if(state==='playing'||state==='paused')this.renderer.render(this.scene,this.camera);}
}
applySettings();
