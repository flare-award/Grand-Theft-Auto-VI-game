import { readVehicles, snapshotVehicles, readWorldPoint } from './save-world.js';
import './style.css';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { improveSurfaces } from './visuals.js';
import { NetworkWorld } from './network-world.js';
import { WORLD_MISSION } from '../server/coop-sim.js';
import { clamp, distance, nextWanted, speedStep, steerStep, turnRate, staminaStep, jumpStep, checkpoints, snapRoad, streetRoute } from './logic.js';
import { AudioEngine } from './audio.js';
import { MissionManager, MISSION_START } from './missions.js';
import { cutsceneFrame } from './cutscenes.js';
import { WorldMap3D } from './map3d.js';
import { CharacterPreview } from './editor.js';
import { BUS_ROUTES, BUS_SEATS, createBusMotion, stepBus, nextBusStop, busStopName, distanceToNextStop, createSeatChallenge, seatChallengePhase, seatChallengeSuccess, createFareState, stepFare, payFare } from './buses.js';
import { roofHeight, stepFall, helicopterLandingHeight } from './flight.js';
import { findFootRoute, segmentHitsCircle, officerSeesTarget, stepSearchTimer, searchWaypoint } from './police-ai.js';
import { createRagdoll, stepRagdoll, applyRagdollImpulse, createRagdollRecovery, stepRagdollRecovery } from './ragdoll.js';
import { createPlayerDown, stepPlayerDown } from './player-down.js';
import { stepRoadVehicle } from './road-navigation.js';
import { damageAtImpact, hitDirection, hitReactionAngle, selectMeleeTarget, createMeleeSwing, createHostileSwing, stepMeleeSwing, meleeSwingPose, refillMagazine, sweptPedestrianImpact, withinBlastRadius, recordRecentImpact, decayRecentImpact } from './combat.js';
import { beginWitnessCall, interruptWitnessCall, stepWitnessCall } from './witness.js';
import { isGreen, pedestrianMayEnter, PEDESTRIAN_SPEED, signalStopDistance, obstacleGap, occupiedJunctionGap, stepTrafficSpeed, pedestrianDistance } from './traffic.js';
import { shotgunSpread, cameraSightSegment, muzzleDirection, projectileTravel, relativeProjectileSegment } from './projectile.js';
import { verticalLook, cameraFov } from './camera-settings.js';
import { CONTACTS, TOPICS, ACTIVITIES, socialPlace, topicLine, socialAction, saveContacts, readContactSave } from './social.js';
import { createLocomotion, stepLocomotion } from './locomotion.js';
import { atmosphere, locationName } from './environment.js';
import { RESTOCK_SECONDS, GALLERY_PANEL, PANEL_SECONDS, restockTimer, advanceRestock, robberyAlarm } from './robberies.js';
import { VEHICLE_STEP, VEHICLE_PROFILES, createVehicleState, stepVehicle, punctureTyre, damagedHandling } from './vehicle.js';
import { vehicleFootprint, obstacleFootprint, footprintContact, collisionResponse } from './vehicle-collision.js';
import { createWorld, makePerson, applyAppearance, appearanceDefaults, animatePerson, characterHitZone, makeRagdollVisual, restoreRagdollVisual, drawRagdoll, makeCar, makeHeldWeapon, makeEmergencyVehicle, makeBus, makeScooter, makeHelicopter, HELIPAD, SCOOTER_RENTAL, box, mat, materials, blocked, lineBlocked, firstWorldImpact, isInside, isWater, roomOf, interiorPortal, interiorGrid, STORE_DOOR, INSIDE_EXIT, JEWELS, VAULT_DOOR, VAULT_EXIT, VAULT_LOOT, EXTRA_ROOMS } from './world.js';

const $ = id => document.getElementById(id);
const show = (el, visible = true) => el.classList.toggle('hidden', !visible);
const ui = Object.fromEntries(['menu','loading','hud','pause','controls','settings','prompt','toast','wanted','wanted-status','cash','health-bar','health-num','stamina-bar','objective-text','vehicle-info','vehicle-status','speed','weapon-name','weapon-wheel','phone','robbery-progress','robbery-text','robbery-bar'].map(id => [id,$(id)]));
const defaults={forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',sprint:'ShiftLeft',interact:'KeyE',jump:'Space',crouch:'ControlLeft',reload:'KeyR',view:'KeyV',wheel:'KeyQ',phone:'ArrowUp'};
const labels={forward:'Вперёд',back:'Назад',left:'Влево',right:'Вправо',sprint:'Бег',interact:'Действие',jump:'Прыжок / тормоз',crouch:'Присесть',reload:'Перезарядка',view:'Вид камеры',wheel:'Оружие',phone:'Телефон'};
let saved={};try{saved=JSON.parse(localStorage.getItem('neon-settings')||'{}');}catch{}
const settings={quality:'high',skin:'0',master:55,effects:70,ambient:35,sensitivity:4,fieldOfView:58,invertY:false,shadows:true,...saved,appearance:{...appearanceDefaults,...saved.appearance},bindings:{...defaults,...saved.bindings}};
const sound=new AudioEngine();
let game=null,state='menu',toastTimer,settingsFrom='menu',rebind=null;
const weapons=[
  {name:'КУЛАКИ',icon:'✊',kind:'hands',delay:.55,range:2.2,damage:12},
  {name:'ПИСТОЛЕТ',icon:'⌐',kind:'pistol',delay:.34,range:55,damage:28,clip:12,reserve:72,reload:1.4},
  {name:'ПИСТОЛЕТ-ПУЛЕМЁТ',icon:'╾',kind:'smg',delay:.13,range:50,damage:18,clip:30,reserve:120,reload:1.7},
  {name:'ДРОБОВИК',icon:'═',kind:'shotgun',delay:.9,range:28,damage:48,clip:8,reserve:32,reload:2},
  {name:'БИТА',icon:'╱',kind:'bat',delay:.75,range:2.6,damage:28},
  {name:'АВТОМАТ',icon:'┳',kind:'rifle',delay:.16,range:70,damage:30,clip:30,reserve:120,reload:2},
  {name:'РАКЕТНИЦА',icon:'▰',kind:'rocket',delay:1.5,range:75,damage:95,clip:1,reserve:5,reload:2.5},
  {name:'РЕВОЛЬВЕР',icon:'⌐',kind:'revolver',delay:.55,range:65,damage:48,clip:6,reserve:36,reload:1.9},
  {name:'КАРАБИН',icon:'╾',kind:'carbine',delay:.22,range:85,damage:34,clip:24,reserve:96,reload:2.1},
  {name:'СНАЙПЕРСКАЯ',icon:'╼',kind:'sniper',delay:1.1,range:140,damage:85,clip:5,reserve:25,reload:2.5}
];
function saveSettings(){try{localStorage.setItem('neon-settings',JSON.stringify(settings));}catch{}}
function toast(text){ui.toast.textContent=text;show(ui.toast);clearTimeout(toastTimer);toastTimer=setTimeout(()=>show(ui.toast,false),3300);}
let characterPreview,editorOriginal;
function refreshSaveInfo(){try{const data=JSON.parse(localStorage.getItem('neon-save')||'null');$('save-info').textContent=data&&[1,2,3].includes(data.version)?`СОХРАНЕНИЕ · МИССИЙ ПРОЙДЕНО: ${Math.min(4,Math.max(0,Number(data.missionIndex)||0))} · $${Math.max(0,Number(data.money)||0)}`:'СОХРАНЕНИЕ ЕЩЁ НЕ СОЗДАНО';}catch{$('save-info').textContent='СОХРАНЕНИЕ НЕ УДАЛОСЬ ПРОЧИТАТЬ';}}
refreshSaveInfo();
const appearanceLabels={top:'Верх',pants:'Штаны',skin:'Цвет кожи',hair:'Волосы',eyes:'Цвет глаз',shoes:'Обувь',hairStyle:'Причёска',facialHair:'Борода',build:'Телосложение',glasses:'Очки',hat:'Головной убор'};
const appearanceChoices={top:[['f4d4bd','Светлый'],['5ac9be','Бирюзовый'],['303c4d','Тёмный'],['cf647a','Розовый']],pants:[['335064','Синие'],['282c35','Чёрные'],['c4ac93','Песочные']],skin:[['d99b79','Средний'],['f0c5a5','Светлый'],['754838','Тёмный']],hair:[['202731','Чёрные'],['654431','Каштановые'],['d6af72','Светлые']],eyes:[['202731','Тёмные'],['42807c','Зелёные'],['5c83b5','Синие']],shoes:[['202731','Тёмные'],['e9e5d7','Белые'],['904f4f','Красные']],hairStyle:[['short','Короткая'],['long','Длинная'],['bald','Без волос']],facialHair:[['none','Нет'],['stubble','Щетина'],['beard','Борода']],build:[['slim','Стройное'],['normal','Среднее'],['broad','Крупное']],glasses:[['off','Нет'],['on','Да']],hat:[['off','Нет'],['on','Да']]};
function renderEditor(){show($('editor'));const root=$('appearance-options');root.replaceChildren();for(const [key,label] of Object.entries(appearanceLabels)){const wrapper=document.createElement('label'),caption=document.createElement('span');caption.textContent=label;wrapper.append(caption);const select=document.createElement('select');select.dataset.appearance=key;for(const [value,text] of appearanceChoices[key])select.add(new Option(text,value));const colorField=['top','pants','skin','hair','eyes','shoes'].includes(key);wrapper.classList.toggle('has-color',colorField);const value=settings.appearance[key];if(colorField&&!appearanceChoices[key].some(([v])=>v===value)&&/^[0-9a-f]{6}$/i.test(value)){const customOption=new Option('Свой цвет',value);customOption.dataset.custom='true';select.add(customOption);}select.value=value;const commit=()=>{characterPreview.update(settings.appearance);applySettings();};let picker=null;if(colorField){picker=document.createElement('input');picker.type='color';picker.dataset.appearanceColor=key;picker.value='#'+value;picker.setAttribute('aria-label',`${label}: свой цвет`);picker.oninput=()=>{const custom=picker.value.slice(1);settings.appearance[key]=custom;let option=Array.from(select.options).find(o=>o.value===custom);if(!option){option=select.querySelector('option[data-custom]');if(!option){option=new Option('Свой цвет',custom);option.dataset.custom='true';select.add(option);}option.value=custom;}select.value=custom;commit();};}select.onchange=()=>{settings.appearance[key]=select.value;if(picker)picker.value='#'+select.value;commit();};wrapper.append(select);if(picker)wrapper.append(picker);root.append(wrapper);}characterPreview ||= new CharacterPreview($('character-preview'));characterPreview.update(settings.appearance);}
$('editor-open').onclick=()=>{editorOriginal={...settings.appearance};renderEditor();};
$('editor-reset').onclick=()=>{settings.appearance={...appearanceDefaults};applySettings();renderEditor();};
$('editor-cancel').onclick=()=>{settings.appearance={...editorOriginal};applySettings();show($('editor'),false);};
$('editor-done').onclick=()=>show($('editor'),false);
function applySettings(){sound.master=settings.master/100;sound.effects=settings.effects/100;sound.ambient=settings.ambient/100;if(game){game.applyQuality();game.applySkin();}saveSettings();}
for(const [id,key] of [['quality','quality'],['skin','skin'],['master-volume','master'],['effects-volume','effects'],['ambient-volume','ambient'],['sensitivity','sensitivity'],['field-of-view','fieldOfView'],['invert-y','invertY'],['shadows','shadows']]){const el=$(id);if(el.type==='checkbox')el.checked=!!settings[key];else el.value=settings[key];el.addEventListener('input',()=>{settings[key]=el.type==='checkbox'?el.checked:el.type==='range'?Number(el.value):el.value;if(key==='skin')settings.appearance.top=['f4d4bd','5ac9be','303c4d'][Number(el.value)]||'f4d4bd';applySettings();});}
for(const id of ['master-volume','effects-volume','ambient-volume','sensitivity','field-of-view']){const el=$(id),out=document.createElement('output');el.parentElement.insertBefore(out,el);const update=()=>out.textContent=el.value+(id.includes('volume')?'%':id==='field-of-view'?'°':'');el.addEventListener('input',update);update();}
$('settings-reset').onclick=()=>{Object.assign(settings,{quality:'high',skin:'0',master:55,effects:70,ambient:35,sensitivity:4,fieldOfView:58,invertY:false,shadows:true,bindings:{...defaults}});settings.appearance.top=appearanceDefaults.top;for(const [id,key] of [['quality','quality'],['skin','skin'],['master-volume','master'],['effects-volume','effects'],['ambient-volume','ambient'],['sensitivity','sensitivity'],['field-of-view','fieldOfView'],['invert-y','invertY'],['shadows','shadows']]){const el=$(id);if(el.type==='checkbox')el.checked=settings[key];else el.value=settings[key];if(el.type==='range')el.dispatchEvent(new Event('input'));}applySettings();rebind=null;renderBindings();};
function renderBindings(){const root=$('bindings');root.replaceChildren();for(const [action,label] of Object.entries(labels)){const b=document.createElement('button');b.type='button';b.innerHTML=`${label}<b>${settings.bindings[action]}</b>`;b.addEventListener('click',()=>{rebind=action;renderBindings();});if(rebind===action){b.classList.add('waiting');b.querySelector('b').textContent='НАЖМИ КЛАВИШУ';}root.append(b);}}
window.addEventListener('keydown',e=>{if(!rebind||ui.settings.classList.contains('hidden'))return;e.preventDefault();e.stopImmediatePropagation();if(e.code!=='Escape'&&!Object.values(settings.bindings).some((v)=>v===e.code)){settings.bindings[rebind]=e.code;applySettings();}else if(e.code!=='Escape'){toast('Эта клавиша уже занята');}rebind=null;renderBindings();},true);
function openSettings(from){settingsFrom=from;show(ui.pause,false);show(ui.settings);renderBindings();}
function closeSettings(){rebind=null;show(ui.settings,false);if(settingsFrom==='pause')show(ui.pause);}
$('settings-open').onclick=()=>openSettings('menu');$('pause-settings').onclick=()=>openSettings('pause');$('settings-close').onclick=$('settings-done').onclick=closeSettings;
$('how').onclick=()=>show(ui.controls);$('close-controls').onclick=$('controls-play').onclick=()=>show(ui.controls,false);
$('exit-game').onclick=()=>{if(window.desktop)window.desktop.quit();else alert('Для выхода закройте вкладку браузера.');};
function startGame(load=false){sound.start();show(ui.menu,false);show(ui.loading);state='loading';setTimeout(()=>{try{if(!game)game=new Game();game.reset();if(load)game.loadProgress();state='playing';show(ui.loading,false);show(ui.hud);if(!load)toast('Кликни по игре, чтобы захватить мышь');}catch(error){console.error(error);state='menu';show(ui.loading,false);show(ui.menu);alert('Не удалось запустить 3D-графику. Проверьте поддержку WebGL.');}},400);}
let coopFrom='menu',coopLocal=false,coopBusy=false,coopConnection=null,networkWorld=null;
function setCoopBusy(value){coopBusy=value;for(const id of ['coop-host','coop-connect','coop-lobby-close'])$(id).disabled=value;}
function openCoop(from){coopFrom=from;show(ui.pause,false);show($('coop-lobby'));$('coop-error').textContent='';}
function clearNetworkWorld(){if(networkWorld){networkWorld.destroy();if(game)game.network=null;networkWorld=null;}show($('network-panel'),false);show($('pause-coop'));}
function returnFromCoop(){if(coopFrom==='pause'){state='paused';show(ui.hud);show(ui.pause);}else{state='menu';show(ui.hud,false);show(ui.pause,false);show(ui.menu);}}
async function stopLocalCoop(){if(coopLocal){coopLocal=false;try{await window.desktop.stopLan();}catch(error){console.error(error);}}}
$('coop-open').onclick=()=>openCoop('menu');$('pause-coop').onclick=()=>openCoop('pause');
$('coop-lobby-close').onclick=()=>{if(coopBusy)return;show($('coop-lobby'),false);returnFromCoop();};
async function startCoop(hosting){
 if(coopBusy)return;
 if(!hosting&&!$('coop-code').value.trim()){$('coop-error').textContent='Введите код комнаты от друга';return;}
 setCoopBusy(true);$('coop-error').textContent='';
 try{
  let url=$('coop-url').value,code=$('coop-code').value;
  if(hosting){code='';if(window.desktop?.startLan){const info=await window.desktop.startLan();coopLocal=true;url=`ws://127.0.0.1:${info.port}/coop-ws`;}else{url='';}}
  const {connectCoop}=await import('./coop/client.js');
  coopConnection=connectCoop({name:$('coop-name').value,code,url,localHost:coopLocal,
   onJoin:()=>{setCoopBusy(false);show($('coop-lobby'),false);show(ui.menu,false);show(ui.pause,false);if(!game){game=new Game();game.reset();}sound.start();networkWorld=new NetworkWorld(game);game.network=networkWorld;game.waypoint={...WORLD_MISSION};show(ui.hud);show($('network-panel'));show($('pause-coop'),false);state='playing';toast('Сетевой город открыт. Ограбление отмечено на карте.');},
   getWorldPosition:()=>{if(!game)return null;const vehicle=game.car?'car':game.heli?'helicopter':'foot',p=game.car?.mesh.position||game.heli?.mesh.position||game.player.position;return {x:p.x,y:p.y,z:p.z,yaw:game.car?.angle??game.heli?.angle??game.yaw,vehicle,visible:!game.hiding,shotSeq:game.networkShotSeq||0,weapon:weapons[game.weapon].kind,dayTime:game.dayTime,hp:game.health,dead:!!game.playerDown?.fatal,wanted:game.wanted,money:game.money,moving:!!(game.down('forward')||game.down('back')||game.down('left')||game.down('right')),skin:settings.appearance.skin,top:settings.appearance.top,hair:settings.appearance.hair};},
   onWorldState:(data,id)=>{networkWorld?.apply(data,id);if(data.host!==id&&Number.isFinite(data.timeOfDay))game.dayTime=data.timeOfDay;$('network-players').textContent=data.players.map(p=>p.name).join(' · ');},
   getScene:()=>networkWorld?.capture(),onScene:entities=>networkWorld?.applyScene(entities),onSceneHit:msg=>networkWorld?.applySceneHit(msg),onPlayerHit:msg=>{game?.damagePlayer(msg.damage,msg.source);},onGang:code=>{$('gang-current').textContent=code?`ВАША БАНДА: ${code}`:'ВЫ НЕ В БАНДЕ';toast(code?`Вы в банде ${code}`:'Вы вышли из банды');},onNotice:message=>toast(message),
   onMission:()=>{game?.clearKeys();game?.unlock();state='coop';show(ui.hud,false);show(ui.pause,false);show($('network-panel'),false);},
   onWorldReturn:()=>{state='playing';show(ui.hud);show($('network-panel'));toast('Команда вернулась в город');},
   onExit:async message=>{coopConnection=null;clearNetworkWorld();await stopLocalCoop();returnFromCoop();if(message){show(ui.pause,false);show($('coop-lobby'));$('coop-error').textContent=message;}} ,
   onError:async message=>{await stopLocalCoop();setCoopBusy(false);$('coop-error').textContent=message;}});
 }catch(error){await stopLocalCoop();setCoopBusy(false);$('coop-error').textContent=error.message||'Не удалось запустить сервер';}
}
$('network-exit').onclick=()=>coopConnection?.disconnect();$('network-toggle').onclick=()=>$('network-panel').classList.toggle('collapsed');
$('coop-host').onclick=()=>startCoop(true);$('coop-connect').onclick=()=>startCoop(false);
$('play').onclick=()=>startGame(false);$('load-game').onclick=()=>{try{if(!localStorage.getItem('neon-save')){toast('Сохранений пока нет: отдохни в квартире');return;}}catch{toast('Хранилище недоступно');return;}startGame(true);};
function pauseGame(){if(state!=='playing')return;state='paused';show($('cancel-mission'),!!game&&game.story.state!=='idle');game?.clearKeys();show(ui['weapon-wheel'],false);show(ui.phone,false);game?.unlock();show(ui.pause);game?.drawWorldMap();}
function resumeGame(){if(state!=='paused')return;state='playing';show(ui.pause,false);game?.requestLock();}
$('resume').onclick=resumeGame;$('to-menu').onclick=()=>{if(coopConnection){coopFrom='menu';coopConnection.disconnect();}if(game?.story.state!=='idle'){game.story.cancel();game.finishCutscene();game.refreshStory();}game?.cancelSocialActivity(false);game?.clearStoryDialogue();state='menu';refreshSaveInfo();show(ui.pause,false);show(ui.hud,false);show(ui.menu);game?.unlock();game?.clearKeys();};
$('cancel-mission').onclick=()=>{if(game){game.story.cancel();game.finishCutscene();game.clearStoryDialogue();game.snapCamera();game.refreshStory();toast('Миссия отменена');}show($('cancel-mission'),false);};
$('phone-gang').onclick=()=>{show($('phone-home'),false);show($('phone-gang-screen'));};
$('gang-back').onclick=()=>{show($('phone-gang-screen'),false);show($('phone-home'));};
$('gang-join').onclick=()=>{if(!coopConnection){toast('Банда доступна в сетевой игре');return;}coopConnection.setGang($('gang-code').value);};
$('gang-leave').onclick=()=>coopConnection?.setGang('');
window.addEventListener('keydown',e=>{if(e.code==='Tab'&&networkWorld&&state==='playing'){e.preventDefault();show($('scoreboard'));}});
window.addEventListener('keyup',e=>{if(e.code==='Tab')show($('scoreboard'),false);});
window.addEventListener('blur',()=>show($('scoreboard'),false));
$('phone-close').onclick=()=>{show(ui.phone,false);game?.requestLock();};
for(const action of ['city','interests','plans','follow','stay','coffee','meal','music','dance','park','beach','goodbye'])$(`conversation-${action}`).onclick=()=>game?.conversationAction(action);
$('conversation-close').onclick=()=>game?.closeConversation();
$('phone-emergency').onclick=()=>{show($('phone-home'),false);show($('phone-call'));};
$('call-back').onclick=()=>{show($('phone-call'),false);show($('phone-home'));};
$('phone-wallpaper').onclick=()=>{ui.phone.classList.toggle('alt-wallpaper');$('phone-status').textContent='Обои изменены';sound.click();};
for(const [id,type] of [['call-police','police'],['call-medics','medical'],['call-fire','fire']])$(id).onclick=()=>{const sent=game?.callService(type);$('phone-status').textContent=sent?'Служба направлена':'Не удалось определить адрес';show($('phone-call'),false);show($('phone-home'));};
const destinations=[['Ювелирный',STORE_DOOR],['Галерея',VAULT_DOOR],['Квартира',EXTRA_ROOMS.find(r=>r.id==='apartment').door],['Клуб',EXTRA_ROOMS.find(r=>r.id==='club').door],['Вертолётная площадка',HELIPAD],['Сюжетная миссия',MISSION_START]];
for(const [name,point] of destinations){const button=document.createElement('button');button.textContent=name;button.onclick=()=>{if(!game)return;game.waypoint={x:point.x,z:point.z};show(ui.phone,false);toast(`${name}: метка установлена`);game.requestLock();};$('phone-destination-list').append(button);}
$('phone-route').onclick=()=>{show($('phone-home'),false);show($('phone-call'),false);show($('phone-destinations'));};$('phone-route-back').onclick=()=>{show($('phone-destinations'),false);show($('phone-home'));};
for(const [id,delta] of [['map-zoom-in',.2],['map-zoom-out',-.2]])$(id).onclick=()=>{if(game){game.mapZoom=clamp(game.mapZoom+delta,.7,2.8);game.drawWorldMap();}};$('map-clear').onclick=()=>{if(game){game.waypoint=null;game.drawWorldMap();}};
$('phone-heal').onclick=()=>{if(!game)return;if(game.money>=200){game.money-=200;game.health=Math.min(100,game.health+50);game.updateHud();toast('Аптечка использована');}else toast('Нужно $200');show(ui.phone,false);game.requestLock();};
window.addEventListener('keydown',e=>{if(e.code==='Escape'){if(!ui.settings.classList.contains('hidden')){closeSettings();return;}if(!ui.controls.classList.contains('hidden')){show(ui.controls,false);return;}if(!$('editor').classList.contains('hidden')){$('editor-cancel').click();return;}if(state==='playing'&&game?.conversation){e.preventDefault();game.closeConversation();return;}if(state==='playing'&&!ui.phone.classList.contains('hidden')){e.preventDefault();$('phone-close').click();return;}if(state==='playing'){e.preventDefault();pauseGame();}}});
const rand=(a,b)=>a+Math.random()*(b-a), wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));

class Game {
  constructor(){
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0x74b5e5);this.scene.fog=new THREE.Fog(0x91bfe0,200,500);
    this.camera=new THREE.PerspectiveCamera(58,innerWidth/innerHeight,.08,900);this.scene.add(this.camera);
    this.renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});this.renderer.setSize(innerWidth,innerHeight);this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.15;$('game').append(this.renderer.domElement);
    this.hemi=new THREE.HemisphereLight(0xcbeaff,0x8e8c82,2.1);this.scene.add(this.hemi);this.sunLight=new THREE.DirectionalLight(0xffe1b5,2.5);this.sunLight.castShadow=true;this.sunLight.shadow.mapSize.set(1024,1024);Object.assign(this.sunLight.shadow.camera,{left:-80,right:80,top:80,bottom:-80,near:1,far:350});this.sunLight.shadow.bias=-.0003;this.scene.add(this.sunLight);this.scene.add(this.sunLight.target);this.streetLights=Array.from({length:4},()=>{const light=new THREE.PointLight(0xffc98a,0,32,2);this.scene.add(light);return light;});this.headlight=new THREE.SpotLight(0xffedcc,0,55,Math.PI/5,.5,1);this.scene.add(this.headlight);this.scene.add(this.headlight.target);this.interiorLight=new THREE.PointLight(0xffdfbe,0,65,2);this.scene.add(this.interiorLight);this.greenSignalColor=new THREE.Color(0x5dfb8a);this.redSignalColor=new THREE.Color(0xff503b);this.signalPhase=null;
    const world=createWorld(this.scene);Object.assign(this,world);improveSurfaces(materials);this.composer=new EffectComposer(this.renderer);this.composer.addPass(new RenderPass(this.scene,this.camera));this.bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.22,.35,1.05);this.composer.addPass(this.bloom);this.composer.addPass(new OutputPass());
    this.player=makePerson();this.scene.add(this.player);this.worldBat=makeHeldWeapon('bat');this.worldBat.position.y=-.95;this.worldBat.rotation.z=Math.PI;this.worldBat.visible=false;this.player.userData.arms[1].add(this.worldBat);
    this.parachute=new THREE.Group();const canopy=new THREE.Mesh(new THREE.SphereGeometry(3,20,10,0,Math.PI*2,0,Math.PI/2),mat(0xff779d,{side:THREE.DoubleSide}));canopy.position.y=5;this.parachute.add(canopy);for(const x of [-2,2])for(const z of [-1.5,1.5]){const points=[new THREE.Vector3(0,1.5,0),new THREE.Vector3(x,5,z)];this.parachute.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0xeae4d6})));}this.parachute.visible=false;this.player.add(this.parachute);
    const labelCanvas=document.createElement('canvas');labelCanvas.width=128;labelCanvas.height=128;const labelCtx=labelCanvas.getContext('2d');labelCtx.fillStyle='#ffd263';labelCtx.font='bold 96px sans-serif';labelCtx.textAlign='center';labelCtx.fillText('M',64,96);this.storySprite=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(labelCanvas),transparent:true,depthTest:false}));this.storySprite.position.set(MISSION_START.x,5,MISSION_START.z);this.storySprite.scale.set(5,5,1);this.scene.add(this.storySprite);
    this.storyActors={};for(const [name,appearance] of [['ЛЕЯ',{top:'ce728d',hairStyle:'long'}],['МАРК',{top:'567989',skin:'754838',facialHair:'stubble'}],['АРТЁМ',{top:'9eaa75',skin:'f0c5a5',hairStyle:'bald'}],['ИВО',{top:'9884ad',hat:'on',facialHair:'beard'}]]){const actor=makePerson();applyAppearance(actor,appearance);actor.visible=false;this.scene.add(actor);this.storyActors[name]=actor;}
    const nameCanvas=document.createElement('canvas');nameCanvas.width=256;nameCanvas.height=64;this.storyNameCanvas=nameCanvas;this.storyNameTexture=new THREE.CanvasTexture(nameCanvas);this.storyNameTexture.colorSpace=THREE.SRGBColorSpace;this.storyName=new THREE.Sprite(new THREE.SpriteMaterial({map:this.storyNameTexture,transparent:true,depthWrite:false}));this.storyName.scale.set(3.1,.78,1);this.storyName.visible=false;this.scene.add(this.storyName);
    this.storyParcel=new THREE.Group();box(this.storyParcel,0,0,0,.38,.25,.12,mat(0xe3c6a0));box(this.storyParcel,0,0,-.065,.04,.25,.02,mat(0x825b51));this.storyParcel.position.set(0,-.6,-.13);this.storyParcel.visible=false;this.player.userData.arms[1].add(this.storyParcel);this.storyLines=[];this.storyLineTime=0;this.storyPlayerRotation=null;
    this.story=new MissionManager();this.cars=[];this.people=[];this.police=[];this.effects=[];this.projectilePositions=null;this.dogs=[];this.services=[];this.buses=[];
    if(import.meta.env.DEV)window.__neonGame=this;this.keys={};this.mouse={left:false,right:false};
    this.hands=new THREE.Group();this.camera.add(this.hands);box(this.hands,-.32,-.4,-.65,.15,.17,.65,materials.skin);box(this.hands,.32,-.4,-.65,.15,.17,.65,materials.skin);this.gun=new THREE.Group();this.gun.position.set(.23,-.32,-.95);this.hands.add(this.gun);this.heldModels={};for(const kind of ['pistol','smg','shotgun','bat','rifle','rocket','revolver','carbine','sniper']){const model=makeHeldWeapon(kind);this.heldModels[kind]=model;this.gun.add(model);}
    this.applyQuality();this.applySkin();this.bindInput();this.clock=new THREE.Clock();this.animate();
  }
  applyQuality(){const ratio=settings.quality==='high'?Math.min(devicePixelRatio,2):settings.quality==='medium'?Math.min(devicePixelRatio,1.2):.75;this.renderer.setPixelRatio(ratio);this.composer?.setPixelRatio(ratio);if(this.bloom)this.bloom.strength=settings.quality==='high'?.22:.12;this.renderer.shadowMap.enabled=settings.shadows&&settings.quality!=='low';this.scene.fog.far=settings.quality==='low'?230:settings.quality==='medium'?300:390;this.scene.environment=settings.quality==='low'?null:this.reflectionSky;}
  applySkin(){if(this.player)applyAppearance(this.player,settings.appearance);}
  bindInput(){
    window.addEventListener('resize',()=>{this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(innerWidth,innerHeight);this.composer?.setSize(innerWidth,innerHeight);});
    window.addEventListener('keydown',e=>{if(state!=='playing'||this.conversation||this.playerDown)return;if(!ui.phone.classList.contains('hidden')&&e.code!==settings.bindings.phone&&e.code!=='ArrowDown')return;if(this.story.state==='intro'){if(e.code==='Space'){e.preventDefault();this.keys.Space=true;}return;}if(Object.values(settings.bindings).includes(e.code)||['ArrowDown','Space'].includes(e.code))e.preventDefault();this.keys[e.code]=true;if(e.repeat)return;if(this.hiding){if(e.code===settings.bindings.interact)this.interact();return;}if(this.arrestTimer>=1.5)return;
      if(e.code===settings.bindings.interact)this.interact();
      if(e.code===settings.bindings.jump&&!this.car&&!this.heli){if(this.fall&&!this.fall.deployed){this.fall.deployed=true;this.parachute.visible=true;toast('Парашют раскрыт');}else if(!this.fall&&this.jumpY===0&&!isWater(this.player.position))this.jumpVelocity=5.5;}
      if(e.code===settings.bindings.crouch&&!this.car&&!this.heli)this.crouched=!this.crouched;
      if(e.code===settings.bindings.reload)this.reloadWeapon();
      if(e.code==='KeyH'&&this.car?.police){this.car.siren=!this.car.siren;toast(this.car.siren?'Сирена включена':'Сирена выключена');}
      if(e.code===settings.bindings.view){this.firstPerson=!this.firstPerson;toast(this.firstPerson?'Вид от первого лица':'Вид от третьего лица');}
      if(e.code===settings.bindings.wheel)this.openWheel();
      if(e.code===settings.bindings.phone){const opening=ui.phone.classList.contains('hidden');show(ui.phone,opening);if(opening){show($('phone-home'));show($('phone-call'),false);show($('phone-destinations'),false);show($('phone-gang-screen'),false);$('phone-status').textContent=`$${Math.round(this.money)} · здоровье ${Math.round(this.health)}`;this.clearKeys();this.unlock();}else this.requestLock();}else if(e.code==='ArrowDown'&&!ui.phone.classList.contains('hidden')){show(ui.phone,false);this.requestLock();}
    });
    window.addEventListener('keyup',e=>{this.keys[e.code]=false;if(e.code===settings.bindings.wheel&&!ui['weapon-wheel'].classList.contains('hidden'))this.closeWheel();});
    window.addEventListener('blur',()=>this.clearKeys());
    this.renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
    this.renderer.domElement.addEventListener('mousedown',e=>{if(state!=='playing'||this.playerDown)return;sound.start();if(document.pointerLockElement!==this.renderer.domElement){this.requestLock();return;}if(e.button===0)this.mouse.left=true;if(e.button===2)this.mouse.right=true;});
    window.addEventListener('mouseup',e=>{if(e.button===0)this.mouse.left=false;if(e.button===2)this.mouse.right=false;});
    window.addEventListener('mousemove',e=>{if(state!=='playing'||document.pointerLockElement!==this.renderer.domElement)return;this.lastLook=performance.now()/1000;this.yaw+=e.movementX*(.0007*settings.sensitivity);this.pitch=verticalLook(this.pitch,e.movementY,settings.sensitivity,settings.invertY);});
    window.addEventListener('wheel',e=>{if(state!=='playing'||this.conversation||this.playerDown||this.hiding||this.arrestTimer>=1.5||this.car||this.heli||!ui.phone.classList.contains('hidden')||!ui['weapon-wheel'].classList.contains('hidden'))return;e.preventDefault();this.selectWeapon((this.weapon+(e.deltaY>0?1:-1)+weapons.length)%weapons.length);},{passive:false});
    document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement===this.renderer.domElement){if(state!=='playing'||this.conversation||!ui.phone.classList.contains('hidden')||!ui['weapon-wheel'].classList.contains('hidden'))this.unlock();}else{this.mouse.left=false;this.mouse.right=false;if(this.intentionalUnlock)this.intentionalUnlock=false;else if(state==='playing'&&!this.conversation&&ui.phone.classList.contains('hidden')&&ui['weapon-wheel'].classList.contains('hidden'))pauseGame();}});
    const map=$('world-map');map.addEventListener('wheel',e=>{e.preventDefault();this.mapZoom=clamp(this.mapZoom+(e.deltaY<0?.2:-.2),.7,2.8);this.drawWorldMap();},{passive:false});
    map.addEventListener('click',e=>{const p=this.car?.mesh.position||this.heli?.mesh.position||this.player.position,point=this.map3d?.pointAt(e.clientX,e.clientY);if(!point)return;this.waypoint=snapRoad({x:clamp(point.x,-180,540),z:clamp(point.z,-180,180)});if(isInside(p))toast('Метка установлена снаружи');this.drawWorldMap();});
  }
  requestLock(){if(state==='playing'&&this.renderer.domElement.requestPointerLock){const result=this.renderer.domElement.requestPointerLock();result?.catch?.(()=>{});}}
  unlock(){if(document.pointerLockElement===this.renderer.domElement){this.intentionalUnlock=true;document.exitPointerLock();}}
  cancelMelee(){if(this.meleeSwing)this.weaponAction=0;this.meleeSwing=null;}
  clearKeys(){this.keys={};this.mouse={left:false,right:false};this.cancelMelee();}
  down(action){return !!this.keys[settings.bindings[action]];}
  openWheel(){if(this.playerDown||this.car||this.heli)return;this.unlock();const root=$('weapon-options');root.replaceChildren();weapons.forEach((w,i)=>{const button=document.createElement('button');button.innerHTML=`<span class="wheel-icon">${w.icon}</span><small>${w.name}</small>`;button.style.setProperty('--angle',`${i*360/weapons.length}deg`);button.classList.toggle('selected',i===this.weapon);button.addEventListener('mouseenter',()=>{this.wheelChoice=i;});button.addEventListener('click',()=>{this.wheelChoice=i;this.closeWheel();});root.append(button);});this.wheelChoice=this.weapon;show(ui['weapon-wheel']);}
  closeWheel(){if(ui['weapon-wheel'].classList.contains('hidden'))return;this.selectWeapon(this.wheelChoice);show(ui['weapon-wheel'],false);this.requestLock();}
  selectWeapon(index){if(index!==this.weapon){this.cancelReload();this.cancelMelee();}this.weapon=index;for(const [kind,model] of Object.entries(this.heldModels))model.visible=kind===weapons[index].kind;ui['weapon-name'].textContent=weapons[index].name;this.updateAmmo();sound.click();}
  cancelReload(){this.reloading=0;this.reloadIndex=null;}
  updateAmmo(){const w=weapons[this.weapon],a=this.ammo?.[this.weapon];$('ammo').textContent=a?(this.reloading>0&&this.reloadIndex===this.weapon?'…':`${a.clip} / ${a.reserve}`):'∞';}
  reloadWeapon(){const w=weapons[this.weapon],a=this.ammo[this.weapon];if(this.playerDown||!a||this.reloading>0||a.clip>=w.clip||a.reserve<=0||this.car||this.heli||this.hiding||this.arrestTimer>=1.5||!ui.phone.classList.contains('hidden')||!ui['weapon-wheel'].classList.contains('hidden'))return;this.reloading=w.reload;this.reloadIndex=this.weapon;this.updateAmmo();toast('Перезарядка');}
  reset(){
    this.cancelSocialActivity(false);this.clearStoryDialogue();this.clearPlayerDown();this.closeConversation(false);
    for(const entity of [...this.cars,...this.people,...this.police,...this.dogs,...this.services,...this.buses]){if(entity.mesh)this.scene.remove(entity.mesh);if(entity.carMesh)this.scene.remove(entity.carMesh);if(entity.medic)this.scene.remove(entity.medic);if(entity.spray){this.scene.remove(entity.spray);entity.spray.geometry.dispose();entity.spray.material.dispose();}}for(const e of this.effects){this.scene.remove(e.mesh);e.mesh.geometry.dispose();e.mesh.material.dispose();}if(this.helicopter)this.scene.remove(this.helicopter);this.helicopter=null;if(this.playerHelicopter)this.scene.remove(this.playerHelicopter.mesh);this.playerHelicopter=null;
    this.cars=[];this.people=[];this.police=[];this.effects=[];this.projectilePositions=null;this.dogs=[];this.services=[];this.buses=[];this.busRide=null;this.busFare=null;this.seatChallenge=null;this.seated=false;this.playerBusSeat=null;this.companion=null;this.companionFollowing=false;this.companionCar=null;this.clubGuests=[];this.clubGuest=null;this.clearKeys();this.player.position.set(3,0,8);this.player.visible=true;this.player.scale.set(1,1,1);this.player.rotation.y=0;this.player.userData.head.visible=true;this.player.userData.hair.visible=settings.appearance.hairStyle!=='bald';if(this.player.userData.faceDetails)this.player.userData.faceDetails.visible=true;
    this.yaw=0;this.pitch=-.12;this.lastLook=0;this.playerHitReaction=0;this.playerHitDirection=1;this.locomotion=createLocomotion();this.car=null;this.heli=null;this.health=100;this.stamina=100;this.money=0;this.wanted=0;this.crimeTimer=0;this.crimeEscalationTimer=0;this.lastPoliceSighting=null;this.lastPoliceBus=null;this.lastPoliceInCar=false;this.mission=0;this.fall=null;this.groundY=0;this.hiding=false;this.policeShotWait=0;this.parachute.visible=false;this.weapon=0;this.jumpY=0;this.jumpVelocity=0;this.crouched=false;this.firstPerson=false;this.shotCooldown=0;this.weaponAction=0;this.meleeSwing=null;this.muzzleFlash=0;this.policeTimer=0;this.dispatchDelay=0;this.robbery=null;this.storeLoot=2500;this.alarm=0;this.alarmLocation=null;this.waypoint=null;this.mapZoom=1;this.lastFootstep=0;this.trafficClock=0;this.dayTime=.28;this.arrestTimer=0;this.story=new MissionManager();this.finishCutscene();this.refreshStory();this.reloading=0;this.reloadIndex=null;this.ammo=weapons.map(w=>w.clip?{clip:w.clip,reserve:w.reserve}:null);this.jewels.forEach(j=>j.visible=true);this.vaultJewels.forEach(j=>j.visible=true);this.vaultCollected=[false,false,false];this.vaultRobbery=null;this.galleryPrepared=false;this.galleryPanelAction=null;this.galleryVisitLoot=0;this.galleryAlarmStarted=false;this.storeRestock=0;this.vaultRestock=0;this.galleryPanelLight.material.color.setHex(0xff644c);
    const helicopterMesh=makeHelicopter();helicopterMesh.position.set(HELIPAD.x,0,HELIPAD.z);this.scene.add(helicopterMesh);this.playerHelicopter={mesh:helicopterMesh,angle:0,speed:0,verticalSpeed:0};
    const scooter=makeScooter();scooter.position.set(SCOOTER_RENTAL.x,0,SCOOTER_RENTAL.z);this.scene.add(scooter);this.cars.push({mesh:scooter,angle:0,speed:0,health:100,kind:'scooter',color:0xaaaaaa,traffic:false,rental:true,paid:false});
    for(const [x,z,a,c,kind] of [[7,0,0,0xfa759f,'sedan'],[-5,-40,Math.PI,0x5ce0cf,'sport'],[50,5,Math.PI/2,0xffc761,'suv'],[-85,4,0,0xa4b6e8,'sedan'],[4,90,0,0xe6e2d9,'sport'],[135,-40,0,0xf18075,'suv']])this.addCar(x,z,a,c,false,kind);
    for(let i=0;i<12;i++){const horizontal=i%2===0,road=(Math.floor(i/2)%7-3)*45,lane=i%4<2?3:-3,a=horizontal?(lane>0?Math.PI/2:-Math.PI/2):(lane>0?0:Math.PI);let position;for(let attempt=0;attempt<100;attempt++){const d=rand(-175,175),candidate={x:horizontal?d:road+lane,z:horizontal?road+lane:d};if(this.cars.every(car=>distance(car.mesh.position,candidate)>10)&&BUS_ROUTES.every(route=>distance(route[0],candidate)>12)&&distance(this.player.position,candidate)>10){position=candidate;break;}}if(!position)continue;const c=this.addCar(position.x,position.z,a,[0xe77d83,0x75b9b2,0xe8c27b,0xb09ad1][i%4],false,['sedan','sport','suv'][i%3]);c.traffic=true;c.mesh.userData.driver.visible=true;c.cruise=rand(8,12);}
    // A small independent traffic loop gives the district across the bridge its own life.
    for(let i=0;i<8;i++){const horizontal=i%2===0,lane=i%4<2?3:-3,road=(Math.floor(i/2)-1)*45,a=horizontal?(lane>0?Math.PI/2:-Math.PI/2):(lane>0?0:Math.PI);const x=horizontal?420+i*13:405+Math.floor(i/2)*45+lane,z=horizontal?road+lane:-100+i*24;const c=this.addCar(x,z,a,[0xd88483,0x76bdb4,0xe3c381,0x9aadd0][i%4],false,['sedan','sport','suv'][i%3]);c.traffic=true;c.trafficDistrict='east';c.mesh.userData.driver.visible=true;c.cruise=rand(7.5,10.5);}
    for(const [index,route] of BUS_ROUTES.entries()){const mesh=makeBus(),motion=createBusMotion(route);mesh.position.set(motion.x,0,motion.z);mesh.rotation.y=-motion.angle;this.scene.add(mesh);this.buses.push({mesh,motion,route,index});}
    const shirts=[0xe77d83,0x75b9b2,0xe8c27b,0xb09ad1,0xeeeecc];
    for(let i=0;i<55;i++){const vertical=i%2,road=(Math.floor(i/2)%7-3)*45;const x=vertical?road+9:rand(-175,175),z=vertical?rand(-175,175):road+9;const pedestrian=this.addPerson(x,z,shirts[i%shirts.length]);pedestrian.sidewalk={vertical:!!vertical,dir:Math.random()<.5?-1:1};}
    for(let i=0;i<14;i++){const vertical=i%2===0,road=405+(i%4)*45;const x=vertical?road+9:420+(i*19)%120,z=vertical?-125+(i*23)%250:((i%5)-2)*45+9;const pedestrian=this.addPerson(x,z,shirts[(i+2)%shirts.length]);pedestrian.sidewalk={vertical,dir:i%4<2?1:-1,min:vertical?-140:402,max:vertical?140:558};}
    for(let i=0;i<8;i++){const b=this.addPerson(221+(i%3)*3,-130+i*35,shirts[i%shirts.length]);b.sunbathing=true;b.mesh.rotation.z=Math.PI/2;b.mesh.position.y=.3;}
    for(let i=0;i<4;i++){const swimmer=this.addPerson(250+i*7,-100+i*55,shirts[i%shirts.length]);swimmer.mesh.position.y=-.75;swimmer.swimmer=true;}
    for(const color of [0x9247c4,0x56a469]){const leader=this.addPerson(color===0x9247c4?-88:88,45,color);for(let i=0;i<2;i++){const member=this.addPerson(leader.mesh.position.x+i*2,48+i*2,color);member.leader=leader;}}
    for(const bus of this.buses){for(const [index,[x,z]] of [[1197,-5],[1203,0],[1197,5]].entries()){const passenger=this.addPerson(x,z,shirts[(bus.index+index)%shirts.length],true);passenger.busPassenger=true;passenger.ownerBus=bus;passenger.seatIndex=index;passenger.commuteStops=2+(index+bus.index)%3;passenger.sitting=true;passenger.mesh.visible=false;passenger.mesh.position.y=-.35;passenger.mesh.userData.legs.forEach(leg=>leg.rotation.x=-1.1);}
      const conductor=this.addPerson(1202,-8,0x598a9d,true);conductor.busPassenger=true;conductor.ownerBus=bus;conductor.conductor=true;conductor.mesh.visible=false;}
    this.addPerson(706,-9,0xf18b83,true);this.addPerson(693,2,0xe8c27b,true);this.addPerson(905,-8,0x7c9b99,true);for(let i=0;i<5;i++){const guest=this.addPerson(994+i*3,-4,shirts[i],true);guest.contactId=i;guest.contactName=CONTACTS[i].name;guest.known=false;guest.visits=0;guest.bond=0;guest.topics=0;guest.activities=0;this.clubGuests.push(guest);if(i===1){this.clubGuest=guest;guest.angle=0;}}
    for(let i=0;i<3;i++){const owner=this.addPerson(-29+i*5,26,shirts[i]);const dog=new THREE.Group();box(dog,0,.5,0,.7,.5,1.1,mat(i===1?0xc7a278:0x675245));box(dog,0,.7,-.65,.48,.48,.4,mat(i===1?0xc7a278:0x675245));for(const x of [-.25,.25])for(const z of [-.35,.35])box(dog,x,.2,z,.15,.4,.15,materials.dark);this.scene.add(dog);this.dogs.push({mesh:dog,owner});}
    this.selectWeapon(0);this.updateHud();this.setMarker();show(ui['vehicle-info'],false);show($('bus-status'),false);show(ui['robbery-progress'],false);show(ui.phone,false);this.camera.position.set(3,7,18);
  }
  addCar(x,z,angle,color,police=false,kind='sedan'){const profile=VEHICLE_PROFILES[kind]||VEHICLE_PROFILES.sedan;const mesh=makeCar(color,police,kind);mesh.position.set(x,0,z);mesh.rotation.y=-angle;this.scene.add(mesh);const c={mesh,angle,speed:0,steering:0,traffic:false,health:profile.health,kind,police,color};this.cars.push(c);return c;}
  setBusInteriorVisibility(bus){for(const p of this.people)if(p.busPassenger)p.mesh.visible=p.ownerBus===bus;}
  busDoorPoint(bus){const a=bus.motion.angle;return {x:bus.mesh.position.x+Math.cos(a)*4+Math.sin(a)*1.9,z:bus.mesh.position.z-Math.sin(a)*4+Math.cos(a)*1.9};}
  evacuateBusPassenger(person,bus){person.meleeSwing=null;if(person.knockdown)this.recoverPerson(person);const door=this.busDoorPoint(bus),candidates=[door,{x:bus.mesh.position.x-4,z:bus.mesh.position.z},{x:bus.mesh.position.x,z:bus.mesh.position.z+5},{x:bus.mesh.position.x,z:bus.mesh.position.z-5}],spot=candidates.find(q=>!blocked(this.obstacles,q.x,q.z,.45))||door;person.mesh.position.set(spot.x,0,spot.z);person.mesh.visible=true;person.busPassenger=false;person.ownerBus=null;person.bodyBus=null;person.sitting=false;person.commuteState=null;person.boardingBus=null;if(person.ragdoll)person.ragdoll.active=false;if(person.seatIndex!==undefined&&bus.mesh.userData.passengers[person.seatIndex])bus.mesh.userData.passengers[person.seatIndex].visible=false;person.seatIndex=undefined;}
  busSeatTaken(bus,index){return (this.busRide===bus&&this.seated&&this.playerBusSeat===index)||this.people.some(p=>p.alive&&p.ownerBus===bus&&p.seatIndex===index&&(p.sitting||p.commuteState==='entering'))||this.people.some(p=>p.alive&&p.boardingBus===bus&&p.reservedSeat===index);}
  busStopPassengers(bus){
    const passengers=this.people.filter(p=>p.ownerBus===bus&&p.busPassenger&&p.alive&&!p.knockdown&&p.sitting&&!p.conductor&&p.panic<=0&&!p.commuteState);
    for(const p of passengers)p.commuteStops=Math.max(0,(p.commuteStops??2)-1);
    const leaving=passengers.find(p=>p.commuteStops===0);
    if(leaving){leaving.sitting=false;leaving.mesh.position.y=0;leaving.commuteState='alighting';bus.mesh.userData.passengers[leaving.seatIndex].visible=false;}
  }
  assignBusBoarder(bus){
    if(!bus.motion.doorsOpen||this.people.some(p=>p.boardingBus===bus))return;
    const seat=BUS_SEATS.findIndex((_,i)=>!this.busSeatTaken(bus,i));if(seat<0)return;
    const door=this.busDoorPoint(bus),candidate=this.people.filter(p=>p.alive&&p.mesh.visible&&p.sidewalk&&!p.busPassenger&&!p.boardingBus&&!p.knockdown&&!p.panic&&!p.anger&&p!==this.companion&&!p.leader&&!this.dogs.some(d=>d.owner===p)&&Math.abs(p.mesh.position.y)<2&&distance(p.mesh.position,door)<14).sort((a,b)=>distance(a.mesh.position,door)-distance(b.mesh.position,door))[0];
    if(candidate){candidate.boardingBus=bus;candidate.reservedSeat=seat;}
  }
  updateCommuter(p,dt){
    if(p.boardingBus){const bus=p.boardingBus;if(!this.buses.includes(bus)||!bus.motion.doorsOpen||p.panic>0||p.anger>0){p.boardingBus=null;p.reservedSeat=undefined;return false;}const goal=this.busDoorPoint(bus),d=new THREE.Vector3(goal.x-p.mesh.position.x,0,goal.z-p.mesh.position.z);if(d.length()<1.5){p.busPassenger=true;p.ownerBus=bus;p.seatIndex=p.reservedSeat;p.reservedSeat=undefined;p.boardingBus=null;p.commuteState='entering';p.mesh.position.set(1200,0,10);p.mesh.visible=this.busRide===bus;}else{this.moveCop(p,d,dt,Math.min(2.6,d.length()/Math.max(dt,.001)));p.commuteClock=(p.commuteClock||0)+dt;animatePerson(p.mesh,p.commuteClock*7,.7);}return true;}
    if(!p.commuteState)return false;
    if(!p.ownerBus||!this.buses.includes(p.ownerBus)||p.panic>0||p.anger>0){p.commuteState=null;return false;}
    const bus=p.ownerBus,target=p.commuteState==='alighting'?{x:1200,z:10}:{x:BUS_SEATS[p.seatIndex][0],z:BUS_SEATS[p.seatIndex][1]};
    const d=new THREE.Vector3(target.x-p.mesh.position.x,0,target.z-p.mesh.position.z);
    if(d.length()<1.2){if(p.commuteState==='alighting'){if(bus.motion.doorsOpen)this.evacuateBusPassenger(p,bus);}else{p.mesh.position.set(target.x,-.35,target.z);p.sitting=true;p.commuteState=null;p.commuteStops=2+(bus.index+p.seatIndex)%3;p.mesh.userData.legs.forEach(leg=>leg.rotation.x=-1.1);bus.mesh.userData.passengers[p.seatIndex].visible=true;}}
    else{this.moveCop(p,d,dt,Math.min(2.8,d.length()/Math.max(dt,.001)));if(p.mesh.visible){p.commuteClock=(p.commuteClock||0)+dt;animatePerson(p.mesh,p.commuteClock*7,.7);}}
    return true;
  }
  boardCompanion(car){const guest=this.companion;if(!guest?.alive||guest.knockdown||!this.companionFollowing||guest.panic>0||guest.anger>0||!car.mesh.userData.passenger||roomOf(guest.mesh.position)!=='outside'||distance(guest.mesh.position,car.mesh.position)>9)return;this.companionCar=car;car.mesh.userData.passenger.visible=true;guest.mesh.visible=false;guest.route=null;}
  releaseCompanion(){const car=this.companionCar,guest=this.companion;if(!car||!guest)return;this.companionCar=null;if(car.mesh.userData.passenger)car.mesh.userData.passenger.visible=false;const a=car.angle,c=Math.cos(a),s=Math.sin(a);const spots=[[4,0],[-4,0],[0,5],[0,-5]];const spot=spots.map(([x,z])=>({x:car.mesh.position.x+x*c+z*s,z:car.mesh.position.z+x*s-z*c})).find(p=>!blocked(this.obstacles,p.x,p.z,.45)&&!isWater(p));guest.mesh.position.set(spot?.x??this.player.position.x,0,spot?.z??this.player.position.z);guest.mesh.visible=true;guest.route=null;}
  addPerson(x,z,color,inside=false){const mesh=makePerson(color,0x40515a,Math.random()<.14?0x754838:0xd99b79);mesh.scale.setScalar(.9);mesh.position.set(x,0,z);this.scene.add(mesh);const p={mesh,angle:rand(0,Math.PI*2),timer:rand(1,4),alive:true,health:100,panic:0,call:0,reportCooldown:0,seenBodies:new Set(),fightBack:Math.random()<.25,attackCooldown:0,corpseTime:0,inside};this.people.push(p);return p;}
  nearContact(position){const room=roomOf(position);if(!['club','apartment','outside'].includes(room))return null;if(room==='outside'&&this.cars.some(c=>distance(c.mesh.position,position)<5&&Math.abs(c.speed)<7))return null;return this.clubGuests.filter(guest=>guest.alive&&!guest.knockdown&&guest.panic<=0&&!guest.anger&&guest.mesh.visible&&(room!=='outside'||guest.known)&&roomOf(guest.mesh.position)===room&&Math.abs(guest.mesh.position.y-position.y)<2&&distance(guest.mesh.position,position)<3&&!lineBlocked(this.obstacles,guest.mesh.position,position)).sort((a,b)=>distance(a.mesh.position,position)-distance(b.mesh.position,position))[0]||null;}
  refreshConversation(line){const guest=this.conversation;if(!guest)return;const room=roomOf(guest.mesh.position),place=socialPlace(room,this.player.position),guestPlace=socialPlace(room,guest.mesh.position);$('conversation-name').textContent=guest.contactName;if(line!==undefined)$('conversation-line').textContent=line;$('conversation-status').textContent=guest.known?`${(guest.bond||0)>=40?'ДРУЗЬЯ':'ЗНАКОМЫ'} · ${guest.bond||0} очков · ВСТРЕЧ ДОМА: ${guest.visits||0} · ЗАНЯТИЯ ЕСТЬ В ПАРКЕ И НА ПЛЯЖЕ`:'НОВОЕ ЗНАКОМСТВО';show($('conversation-stay'),guest.known);show($('conversation-goodbye'),guest.known);$('conversation-follow').textContent=guest.known?'Пойти вместе':'Познакомиться и пойти вместе';$('conversation-stay').textContent=room==='apartment'?'Остаться в квартире':'Остаться здесь';for(const [key,activity] of Object.entries(ACTIVITIES))show($(`conversation-${key}`),guest.known&&place===activity.room&&guestPlace===place);}
  openConversation(guest){if(!guest?.alive||this.socialActivity)return;this.conversation=guest;this.clearKeys();this.unlock();show(ui.prompt,false);show(ui.toast,false);clearTimeout(toastTimer);const profile=CONTACTS[guest.contactId];this.refreshConversation(guest.known?`${guest.contactName}: Привет снова! О чём поговорим?`:(profile?.intro||'Привет! Познакомимся?'));show($('conversation'));$('conversation-city').focus();}
  closeConversation(relock=true){this.conversation=null;show($('conversation'),false);if(relock)this.requestLock();}
  conversationAction(action){const guest=this.conversation;if(!guest?.alive){this.closeConversation();return;}if(TOPICS.includes(action)){const line=topicLine(guest,action);if(line)this.refreshConversation(line);return;}if(ACTIVITIES[action]){this.startSocialActivity(guest,action);return;}const outcome=socialAction(guest,action,roomOf(guest.mesh.position));if(!outcome)return;if(outcome==='follow'){this.companion=guest;this.companionFollowing=true;toast(`${guest.contactName}: пойдём вместе`);}else if(outcome==='stay'){this.companion=guest;this.companionFollowing=false;toast(`${guest.contactName}: останусь здесь`);}else if(outcome==='goodbye'){if(this.companion===guest){this.companion=null;this.companionFollowing=false;}toast(`${guest.contactName}: до встречи`);}this.closeConversation();}
  startSocialActivity(guest,kind){const activity=ACTIVITIES[kind],p=this.player.position,room=roomOf(p),place=socialPlace(room,p);if(!activity||!guest?.alive||!guest.known||place!==activity.room||socialPlace(roomOf(guest.mesh.position),guest.mesh.position)!==place||distance(p,guest.mesh.position)>=3||lineBlocked(this.obstacles,p,guest.mesh.position)||guest.panic>0||guest.anger||guest.knockdown||this.weapon>0||this.car||this.heli||this.playerDown||this.hiding){this.refreshConversation('Сейчас нельзя начать это занятие. Уберите оружие и подойдите ближе.');return;}if(this.money<activity.cost){this.refreshConversation(`Для этого занятия нужно $${activity.cost}.`);return;}if(kind==='music'||kind==='dance')sound.beginCinematic();this.socialActivity={guest,kind,place,time:0,playerOrigin:{x:p.x,z:p.z},guestOrigin:{x:guest.mesh.position.x,z:guest.mesh.position.z}};this.closeConversation();show($('social-progress'));$('social-progress-title').textContent=activity.label.toUpperCase();$('social-progress-text').textContent=`${guest.contactName} · оставайтесь рядом`;this.cancelMelee();this.cancelReload();this.updateAmmo();}
  cancelSocialActivity(notify=true){const activity=this.socialActivity;if(!activity)return;this.socialActivity=null;show($('social-progress'),false);if(activity.guest.alive&&!activity.guest.knockdown)animatePerson(activity.guest.mesh,0,0);if(!this.playerDown)animatePerson(this.player,0,0);if(notify)toast('Совместное занятие прервано');}
  updateSocialActivity(dt,t){const a=this.socialActivity;if(!a)return;const guest=a.guest,p=this.player.position,config=ACTIVITIES[a.kind],room=roomOf(p);if(!guest.alive||guest.knockdown||guest.hitReaction>0||guest.panic>0||guest.anger||!guest.mesh.visible||this.playerDown||this.car||this.heli||this.hiding||this.weapon>0||room!==roomOf(guest.mesh.position)||socialPlace(room,p)!==a.place||socialPlace(room,guest.mesh.position)!==a.place||distance(p,guest.mesh.position)>4||distance(p,a.playerOrigin)>1.5||distance(guest.mesh.position,a.guestOrigin)>1.5||lineBlocked(this.obstacles,p,guest.mesh.position)){this.cancelSocialActivity();return;}a.time+=dt;if(a.kind==='music'||a.kind==='dance')sound.cinematic(a.kind==='dance'?0:1,a.time);const phase=a.time*3,gesture=a.kind==='dance'?.65:.25;animatePerson(guest.mesh,phase,gesture);animatePerson(this.player,phase+.8,gesture);guest.mesh.userData.arms[1].rotation.x-=a.kind==='dance'?.7:.25;this.player.userData.arms[0].rotation.x-=a.kind==='dance'?.6:.2;$('social-progress-bar').style.width=`${Math.min(100,a.time/config.duration*100)}%`;if(a.time>=config.duration){if(this.money<config.cost){this.cancelSocialActivity();toast('Не хватает денег');return;}this.money-=config.cost;socialAction(guest,a.kind,a.place);if(a.kind==='coffee'){this.dayTime=(this.dayTime+30/1440)%1;this.health=Math.min(100,this.health+15);this.stamina=100;}if(a.kind==='meal')this.health=Math.min(100,this.health+25);if(a.kind==='park'||a.kind==='beach')this.stamina=100;this.updateHud();this.cancelSocialActivity(false);toast(`${guest.contactName}: спасибо за время вместе`);}}
  enterHelicopter(){this.cancelReload();this.updateAmmo();this.heli=this.playerHelicopter;this.heli.mesh.userData.pilot.visible=true;this.player.visible=false;this.yaw=this.heli.angle;show(ui['vehicle-info']);toast('Вертолёт: W/S — движение, A/D — поворот, SPACE/CTRL — высота');}
  canEnterHelicopter(p){return distance(p,this.playerHelicopter.mesh.position)<6&&Math.abs(p.y-this.playerHelicopter.mesh.position.y)<2;}
  setMarker(){const p=checkpoints[this.mission%checkpoints.length];this.marker.position.set(p.x,6,p.z);ui['objective-text'].textContent=`Доберись до точки: ${p.name}`;}
  interact(){
    if(this.playerDown||this.arrestTimer>=1.5)return;
    if(this.hiding){this.hiding=false;this.player.visible=true;this.snapCamera();toast('Ты вышел из шкафа');return;}
    if(this.heli){const h=this.heli,altitude=h.mesh.position.y,surface=roofHeight(this.obstacles,h.mesh.position.x,h.mesh.position.z),clearance=Math.max(0,altitude-surface);if(clearance>2&&clearance<8){toast('Поднимись выше для прыжка или приземлись');return;}const jump=clearance>=8;const offsets=[[4,0],[-4,0],[0,4],[0,-4],[0,0]],spot=offsets.find(([x,z])=>jump||(Math.abs(roofHeight(this.obstacles,h.mesh.position.x+x,h.mesh.position.z+z)-surface)<.1&&!this.blockedAtHeight(h.mesh.position.x+x,h.mesh.position.z+z,.45,surface)))||[0,0];this.player.position.set(h.mesh.position.x+spot[0],jump?altitude:surface,h.mesh.position.z+spot[1]);this.player.visible=true;h.mesh.userData.pilot.visible=false;h.speed=0;const descent=h.verticalSpeed;h.verticalSpeed=0;this.heli=null;show(ui['vehicle-info'],false);this.groundY=jump?0:surface;this.jumpY=0;if(jump){this.fall={y:altitude,velocity:Math.min(0,descent),deployed:false};toast('Прыжок! Нажми SPACE, чтобы раскрыть парашют');}else toast(surface>0?'Ты вышел на крышу':'Ты вышел из вертолёта');return;}
    if(this.fall){toast('Раскрой парашют или дождись приземления');return;}if(this.groundY>2){if(this.canEnterHelicopter(this.player.position))this.enterHelicopter();else toast('На крыше можно прыгнуть вниз и раскрыть парашют');return;}
    if(this.car){const c=this.car;if(Math.abs(c.speed)>3){toast('Остановись, прежде чем выйти');return;}const side=new THREE.Vector3(Math.cos(c.angle)*3.2,0,Math.sin(c.angle)*3.2);let p=c.mesh.position.clone().add(side);if(blocked(this.obstacles,p.x,p.z,.5))p=c.mesh.position.clone().sub(side);if(blocked(this.obstacles,p.x,p.z,.5)){toast('Здесь нельзя выйти');return;}this.player.position.copy(p);this.groundY=0;this.player.visible=true;this.releaseCompanion();c.mesh.userData.driver.visible=false;c.speed=0;this.car=null;show(ui['vehicle-info'],false);toast('Ты вышел из машины');return;}
    const p=this.player.position;
    if(networkWorld&&!isInside(p)&&distance(p,WORLD_MISSION)<8){coopConnection?.startMission();toast('Запускаем ограбление для всей команды');return;}
    if(this.busRide&&roomOf(p)==='bus'){
      const bus=this.busRide;
      if(this.seated){this.seated=false;this.playerBusSeat=null;toast('Ты встал с места');return;}
      if(this.seatChallenge){const challenge=this.seatChallenge;if(seatChallengeSuccess(challenge)&&challenge.passenger.alive&&challenge.passenger.sitting){challenge.passenger.sitting=false;challenge.passenger.panic=8;challenge.passenger.mesh.position.y=0;bus.mesh.userData.passengers[challenge.passenger.seatIndex].visible=false;this.player.position.set(challenge.passenger.mesh.position.x,0,challenge.passenger.mesh.position.z);this.seated=true;this.playerBusSeat=challenge.passenger.seatIndex;toast('Место свободно · E — встать');}else toast('Не получилось занять место');this.seatChallenge=null;show(ui['robbery-progress'],false);return;}
      if(distance(p,{x:1200,z:10})<4){if(!bus.motion.doorsOpen){toast('Дождись остановки автобуса');return;}const door=this.busDoorPoint(bus);if(blocked(this.obstacles,door.x,door.z,.5)||isWater(door)){toast('Выход перекрыт — дождись следующей остановки');return;}this.transitionPlayer(door.x,0,door.z);this.busRide=null;this.busFare=null;this.setBusInteriorVisibility(null);this.seatChallenge=null;this.seated=false;this.playerBusSeat=null;show($('bus-status'),false);this.snapCamera();toast('Ты вышел из автобуса');return;}
      if(distance(p,{x:1200,z:-9})<4){this.busRide=null;this.busFare=null;this.playerBusSeat=null;show($('bus-status'),false);bus.mesh.userData.doors.position.z=1.9;this.player.position.copy(bus.mesh.position);this.player.visible=false;this.cars.push({mesh:bus.mesh,angle:bus.motion.angle,speed:bus.motion.speed,health:250,kind:'bus',traffic:false});this.buses=this.buses.filter(b=>b!==bus);this.cancelReload();this.updateAmmo();this.car=this.cars.at(-1);this.car.physics=createVehicleState(bus.mesh.position.x,bus.mesh.position.z,bus.motion.angle);this.car.accumulator=0;this.yaw=bus.motion.angle;show(ui['vehicle-info']);for(const passenger of this.people.filter(q=>q.ownerBus===bus)){this.evacuateBusPassenger(passenger,bus);if(passenger.alive)passenger.panic=20;}const driver=this.addPerson(bus.mesh.position.x+3,bus.mesh.position.z+3,0x598a9d);driver.panic=20;this.witnessCrime(this.player.position,2);toast('Автобус угнан');return;}
      const conductor=this.people.find(q=>q.conductor&&q.ownerBus===bus&&q.alive&&!q.knockdown&&q.panic<=0&&distance(q.mesh.position,p)<3);
      if(conductor&&this.busFare&&!this.busFare.paid&&!this.busFare.reported){if(payFare(this.busFare,this.money)){this.money-=10;this.updateHud();toast('Кондуктор: билет оплачен · $10');}else toast('Кондуктор: для оплаты нужно $10');return;}
      const passenger=this.people.find(q=>q.busPassenger&&q.ownerBus===bus&&q.sitting&&q.alive&&distance(q.mesh.position,p)<2.6);if(passenger){this.seatChallenge={...createSeatChallenge(),passenger};toast('Нажми E, когда индикатор окажется в центре');return;}
      const free=BUS_SEATS.findIndex(([x,z],i)=>distance(p,{x,z})<2.6&&!this.busSeatTaken(bus,i));if(free>=0){this.player.position.set(BUS_SEATS[free][0],0,BUS_SEATS[free][1]);this.seated=true;this.playerBusSeat=free;toast('Ты сел · E — встать');return;}
    }
    if(this.story.state==='active'&&this.story.goal?.kind==='action'){const goal=this.story.goal,event=this.story.interact({position:p,car:!!this.car,heli:!!this.heli,inside:isInside(p),blocked:lineBlocked(this.obstacles,p,goal.point)});if(event){this.handleStoryEvent(event);return;}}
    const boarding=this.buses.find(b=>b.motion.doorsOpen&&distance(b.mesh.position,p)<6);if(boarding){this.busRide=boarding;this.setBusInteriorVisibility(boarding);this.transitionPlayer(1200,0,9);this.jumpY=0;this.snapCamera();const paid=this.money>=10;this.busFare=createFareState(paid);if(paid){this.money-=10;this.updateHud();toast(`Маршрут ${boarding.index+1}: оплата $10`);}else toast('Нет денег на билет — кондуктор проверит оплату');return;}
    if(this.story.state==='idle'&&this.story.mission&&distance(p,MISSION_START)<5){if(this.story.index===1&&this.storeLoot<1000){this.storeLoot=2500;this.storeRestock=0;this.jewels.forEach(j=>j.visible=true);}this.story.start(this.storeLoot);this.clearStoryDialogue();this.storyPlayerRotation=this.player.rotation.y;this.player.rotation.y=-Math.atan2(2.7,-1);const actor=this.storyActors[this.story.mission.contact];actor.position.set(p.x+2.7,0,p.z+1);actor.rotation.y=Math.atan2(p.x-actor.position.x,p.z-actor.position.z);actor.visible=true;this.cancelMelee();this.setPlayerCameraVisibility(false);sound.beginCinematic();sound.tone(300,.5,'sine',.08,430);$('cinema-title').textContent=this.story.mission.title;ui.hud.classList.add('cinematic-hide');this.hands.visible=false;show($('cinematic'));show($('skip-hint'));this.refreshStory();return;}
    if(this.canEnterHelicopter(p)){this.enterHelicopter();return;}
    const outsideRoom=EXTRA_ROOMS.find(room=>!isInside(p)&&distance(p,room.door)<5);if(outsideRoom){const from=p.clone();this.transitionPlayer(outsideRoom.center,0,10);this.companionThroughDoor(from,this.player.position);this.jumpY=0;this.yaw=0;this.pitch=-.12;this.snapCamera();toast(outsideRoom.name);return;}
    const currentRoom=EXTRA_ROOMS.find(room=>room.id===roomOf(p));if(currentRoom&&distance(p,{x:currentRoom.center,z:12})<4){const from=p.clone();this.transitionPlayer(currentRoom.door.x,0,currentRoom.door.z);this.companionThroughDoor(from,this.player.position);this.jumpY=0;this.snapCamera();return;}
    const contact=this.nearContact(p);if(contact){this.openConversation(contact);return;}
    if(currentRoom?.id==='armory'&&distance(p,{x:911,z:-9})<3){const a=this.ammo[this.weapon],w=weapons[this.weapon];if(!a){toast('Выбери огнестрельное оружие');return;}if(a.reserve>=999){toast('Запас этого оружия полон');return;}if(this.money<80){toast('Патроны для выбранного оружия стоят $80');return;}this.money-=80;a.reserve=Math.min(999,a.reserve+w.clip*2);this.updateAmmo();this.updateHud();toast(`Патроны: ${w.name} · $80`);return;}
    if(currentRoom?.id==='armory'&&distance(p,{x:900,z:-5})<5){if(!this.ammo.some((a,i)=>a&&a.reserve<weapons[i].reserve)){toast('Комплект уже пополнен');return;}if(this.money<200){toast('Боеприпасы стоят $200');return;}this.money-=200;for(let i=0;i<weapons.length;i++)if(this.ammo[i])this.ammo[i].reserve=Math.max(this.ammo[i].reserve,weapons[i].reserve);this.updateAmmo();this.updateHud();toast('Боеприпасы пополнены');return;}
    if(currentRoom?.id==='club'&&distance(p,{x:1010,z:5})<3){if(this.stamina>=100){toast('Энергия уже восстановлена');return;}if(this.money<20){toast('Напиток стоит $20');return;}this.money-=20;this.stamina=Math.min(100,this.stamina+50);this.updateHud();toast('Напиток: +50 энергии · $20');return;}
    if(currentRoom?.id==='apartment'&&distance(p,{x:1110,z:-8})<3){if(this.health>=100){toast('Здоровье уже восстановлено');return;}if(this.money<100){toast('Аптечка стоит $100');return;}this.money-=100;this.health=Math.min(100,this.health+35);this.updateHud();toast('Аптечка: +35 здоровья · $100');return;}
    if(currentRoom?.id==='apartment'&&distance(p,{x:1090,z:4})<4){this.cancelReload();this.updateAmmo();this.hiding=true;this.player.visible=false;this.clearKeys();toast('Ты спрятался в шкафу · E — выйти');return;}
    if(currentRoom?.id==='apartment'&&distance(p,{x:1100,z:-6})<6){if(this.story.state!=='idle'||this.wanted||this.alarm||this.socialActivity){toast('Отдых доступен после миссии, розыска и текущего занятия');return;}this.dayTime=(this.dayTime+.5)%1;this.health=100;this.stamina=100;this.updateHud();this.saveProgress();return;}
    if(!isInside(p)&&distance(p,VAULT_DOOR)<5){this.galleryVisitLoot=0;this.galleryAlarmStarted=false;this.transitionPlayer(800,0,40);this.jumpY=0;this.yaw=0;this.pitch=-.12;this.snapCamera();toast('Галерея: панель справа задержит сигнал; за коридорами три витрины');return;}
    if(roomOf(p)==='vault'&&distance(p,VAULT_EXIT)<4){const bonus=this.galleryVisitLoot>0&&this.galleryAlarmStarted&&this.alarm>0&&!this.wanted;this.transitionPlayer(VAULT_DOOR.x,0,VAULT_DOOR.z);this.jumpY=0;this.vaultRobbery=null;this.galleryPanelAction=null;this.galleryPrepared=false;this.galleryVisitLoot=0;this.galleryAlarmStarted=false;this.galleryPanelLight.material.color.setHex(0xff644c);show(ui['robbery-progress'],false);if(bonus){this.money+=300;this.updateHud();}this.snapCamera();toast(bonus?'Быстрый выход: +$300 · сигнал ещё сработает':'Ты покинул галерею');return;}
    if(roomOf(p)==='vault'&&distance(p,GALLERY_PANEL)<3){if(this.vaultCollected.every(Boolean)){toast(`Галерея пуста · пополнение через ${Math.ceil(this.vaultRestock)} с вне розыска`);return;}if(this.galleryPrepared){toast('Панель подготовлена: сигнал задержится на 30 секунд');return;}if(this.alarm>0||this.wanted){toast('Во время тревоги подготовить панель нельзя');return;}if(!this.galleryPanelAction){this.galleryPanelAction={time:0};toast('Подготовка панели: оставайся рядом 6 секунд');}return;}
    if(roomOf(p)==='vault'){const index=VAULT_LOOT.findIndex((v,i)=>distance(p,v)<4);if(index>=0){if(this.vaultCollected[index]){toast(this.vaultCollected.every(Boolean)?`Витрины пусты · пополнение через ${Math.ceil(this.vaultRestock)} с вне розыска`:'Эта витрина уже пуста');return;}if(!this.vaultRobbery){this.galleryPanelAction=null;this.vaultRobbery={index,time:0};if(this.alarm<=0&&!this.wanted){this.alarm=robberyAlarm(this.galleryPrepared);this.galleryAlarmStarted=true;this.alarmLocation={x:p.x,y:p.y,z:p.z};}toast('Сбор драгоценностей: оставайся у витрины');}return;}}
    if(!isInside(p)&&distance(p,STORE_DOOR)<5){this.transitionPlayer(700,0,10);this.jumpY=0;this.yaw=0;this.pitch=-.12;this.snapCamera();toast('Ювелирный магазин · E у витрины для ограбления');return;}
    if(isInside(p)&&distance(p,INSIDE_EXIT)<4){this.transitionPlayer(STORE_DOOR.x,0,STORE_DOOR.z);this.jumpY=0;this.snapCamera();toast('Ты вышел из магазина');return;}
    if(isInside(p)&&distance(p,JEWELS)<5){if(this.storeLoot<=0){toast(`Витрина пуста · пополнение через ${Math.ceil(this.storeRestock)} с вне розыска`);return;}if(!this.robbery){this.robbery={time:0,loot:0};if(this.alarm<=0&&!this.wanted){this.alarm=20;this.alarmLocation={x:p.x,y:p.y,z:p.z};}toast('Ограбление началось! Оставайся у витрины');}return;}
    let near=this.cars.find(c=>distance(c.mesh.position,p)<5&&Math.abs(c.speed)<7);
    if(!near){const officer=this.police.find(c=>c.alive&&!c.driving&&c.carMesh.visible&&distance(c.carMesh.position,p)<5);if(officer){near={mesh:officer.carMesh,angle:officer.angle,speed:0,health:officer.vehicleHealth??200,police:true,traffic:false,punctures:officer.punctures,tireDamaged:officer.tireDamaged};this.cars.push(near);officer.carMesh=new THREE.Group();officer.carMesh.visible=false;officer.carStolen=true;toast('Полицейская машина угнана');}}
    if(near){if(near.destroyed){toast('Транспорт уничтожен');return;}if(near.flooded){toast('Двигатель залит — транспорт не заводится');return;}if(near.rental&&!near.paid){if(this.money<100){toast('Прокат самоката стоит $100');return;}this.money-=100;near.paid=true;this.updateHud();toast('Самокат арендован за $100');}if(near.traffic){near.traffic=false;const driver=this.addPerson(p.x+2,p.z+2,0x77bcb0);driver.panic=18;if(Math.random()<.3){beginWitnessCall(driver,1,3,p);}toast('Водитель покинул автомобиль');}this.cancelReload();this.updateAmmo();this.car=near;this.boardCompanion(near);near.physics=createVehicleState(near.mesh.position.x,near.mesh.position.z,near.angle);near.physics.vx=Math.sin(near.angle)*near.speed;near.physics.vz=-Math.cos(near.angle)*near.speed;near.physics.speed=near.speed;near.accumulator=0;near.mesh.userData.driver.visible=true;this.player.visible=false;this.yaw=near.angle;show(ui['vehicle-info']);toast('W — газ · S — тормоз / назад · SPACE — ручник');}
  }
  saveProgress(){try{localStorage.setItem('neon-save',JSON.stringify({version:3,vehicles:snapshotVehicles(this.cars),helicopter:{x:this.playerHelicopter.mesh.position.x,z:this.playerHelicopter.mesh.position.z,y:this.playerHelicopter.mesh.position.y,angle:this.playerHelicopter.angle},waypoint:this.waypoint,contacts:saveContacts(this.clubGuests,this.companion,this.companionFollowing),money:this.money,health:this.health,dayTime:this.dayTime,missionIndex:this.story.index,storeLoot:this.storeLoot,vaultCollected:this.vaultCollected,storeRestock:this.storeRestock,vaultRestock:this.vaultRestock,ammo:this.ammo}));refreshSaveInfo();toast('Отдых завершён — игра сохранена');}catch{toast('Не удалось сохранить игру');}}
  loadProgress(){try{const data=JSON.parse(localStorage.getItem('neon-save'));if(data?.version!==1&&data?.version!==2&&data?.version!==3)throw new Error('invalid save');this.money=clamp(Number(data.money)||0,0,1e9);this.health=clamp(Number(data.health)||100,1,100);this.dayTime=clamp(Number(data.dayTime)||0,0,1);this.story.index=clamp(Math.floor(Number(data.missionIndex)||0),0,4);this.storeLoot=clamp(Number(data.storeLoot)||0,0,2500);this.jewels.forEach((j,i)=>j.visible=i>=this.jewels.length-Math.ceil(this.storeLoot/500));this.vaultCollected=[0,1,2].map(i=>!!data.vaultCollected?.[i]);this.vaultJewels.forEach((j,i)=>j.visible=!this.vaultCollected[i]);this.storeRestock=restockTimer(data.storeRestock,this.storeLoot<=0);this.vaultRestock=restockTimer(data.vaultRestock,this.vaultCollected.every(Boolean));this.galleryPrepared=false;this.galleryPanelAction=null;this.galleryVisitLoot=0;this.galleryAlarmStarted=false;this.galleryPanelLight.material.color.setHex(0xff644c);if(Array.isArray(data.ammo))this.ammo.forEach((a,i)=>{if(a&&data.ammo[i]){a.clip=clamp(Number(data.ammo[i].clip)||0,0,weapons[i].clip);a.reserve=clamp(Number(data.ammo[i].reserve)||0,0,999);}});if(data.version>=2){this.companion=null;this.companionFollowing=false;for(const contact of readContactSave(data.contacts)){const guest=this.clubGuests.find(g=>g.contactId===contact.id);if(!guest)continue;guest.known=contact.known;guest.visits=contact.visits;guest.bond=contact.bond;guest.topics=contact.topics;guest.activities=contact.activities;if(contact.known&&contact.apartment){guest.mesh.position.set(1103+contact.id%3*2,0,2+Math.floor(contact.id/3)*3);if(contact.following&&!this.companion){this.companion=guest;this.companionFollowing=true;}}}}if(data.version===3)this.restoreWorld(data);this.player.position.set(1100,0,4);this.snapCamera();this.refreshStory();this.updateHud();this.updateAmmo();toast('Игра загружена в квартире');}catch{toast('Не удалось загрузить сохранение');}}
  restoreWorld(data){const vehicles=readVehicles(data.vehicles);if(vehicles){if(this.car){this.releaseCompanion();this.car=null;this.player.visible=true;show(ui['vehicle-info'],false);}for(const c of this.cars.filter(c=>!c.traffic&&!c.police&&['sedan','sport','suv','scooter'].includes(c.kind)))this.scene.remove(c.mesh);this.cars=this.cars.filter(c=>c.traffic||c.police||!['sedan','sport','suv','scooter'].includes(c.kind));for(const v of vehicles){let c;if(v.kind==='scooter'){const mesh=makeScooter();mesh.position.set(v.x,0,v.z);this.scene.add(mesh);c={mesh,kind:'scooter',rental:true,traffic:false,color:v.color};this.cars.push(c);}else c=this.addCar(v.x,v.z,v.angle,v.color,false,v.kind);c.angle=v.angle;c.mesh.rotation.y=-v.angle;c.speed=0;c.health=v.health;c.paid=v.paid;c.flooded=v.flooded;c.destroyed=v.destroyed;this.showVehicleDamage(c.mesh,c.health,VEHICLE_PROFILES[c.kind].health);for(const wheel of v.punctures)this.markTyre(c,c.mesh,wheel);}}const heli=data.helicopter,point=readWorldPoint(heli);if(point&&Number.isFinite(heli.y)&&heli.y>=0&&heli.y<=200&&Number.isFinite(heli.angle)&&Math.abs(heli.angle)<100000){this.playerHelicopter.mesh.position.set(point.x,heli.y,point.z);this.playerHelicopter.angle=heli.angle;this.playerHelicopter.mesh.rotation.y=-heli.angle;this.playerHelicopter.speed=0;this.playerHelicopter.verticalSpeed=0;}this.waypoint=readWorldPoint(data.waypoint);}
  companionThroughDoor(from,to){const guest=this.companion;if(!guest?.alive||guest.knockdown||!this.companionFollowing||roomOf(guest.mesh.position)!==roomOf(from)||distance(guest.mesh.position,from)>15)return;const spots=[[3,0],[-3,0],[0,3],[0,-3]];const spot=spots.find(([x,z])=>!blocked(this.obstacles,to.x+x,to.z+z,.45))||[0,0];guest.mesh.position.set(to.x+spot[0],0,to.z+spot[1]);guest.route=null;guest.routeGoal=null;}
  updateHud(){ui.wanted.textContent='★'.repeat(this.wanted);show(ui.wanted,this.wanted>0);show(ui['wanted-status'],this.wanted>0);ui.cash.textContent=`$ ${this.money.toLocaleString('ru-RU')}`;ui['health-bar'].style.width=`${this.health}%`;ui['health-num'].textContent=Math.ceil(this.health);ui['stamina-bar'].style.width=`${this.stamina}%`;document.querySelector('.map-wrap').classList.toggle('alert',this.wanted>0);}
  rememberPoliceLocation(location,inCar=false){this.lastPoliceSighting={x:location.x,y:location.y??0,z:location.z};this.lastPoliceBus=roomOf(location)==='bus'?this.busRide:null;this.lastPoliceInCar=inCar;}
  reportCrime(level=1,location=null){const alreadyWanted=this.wanted>0;this.wanted=nextWanted(this.wanted,level);this.crimeTimer=180;this.rememberPoliceLocation(location||this.car?.mesh.position||this.heli?.mesh.position||this.player.position,!location&&!!this.car);this.policeTimer=0;if(!alreadyWanted)this.dispatchDelay=3;this.updateHud();toast('Вызвана полиция. Патруль уже в пути');}
  policeSees(p,target){return (roomOf(target)!=='bus'||!!this.busRide&&p.bus===this.busRide)&&officerSeesTarget(p,target,{hidden:this.hiding,roomOf,lineBlocked:(a,b)=>lineBlocked(this.obstacles,a,b)});}
  notePoliceTransition(from,to){if(this.wanted&&this.police.some(p=>!p.knockdown&&this.policeSees(p,from))){this.rememberPoliceLocation(to);this.crimeTimer=180;}}
  transitionPlayer(x,y,z){const from=this.player.position.clone();this.player.position.set(x,y,z);this.notePoliceTransition(from,this.player.position);}
  witnessCrime(pos,level=1){let found=false,observed=this.police.some(p=>!p.knockdown&&this.policeSees(p,pos));for(const p of this.people){if(!p.alive||p.knockdown||!p.mesh.visible||Math.abs(p.mesh.position.y-(pos.y??0))>=3||distance(p.mesh.position,pos)>25||lineBlocked(this.obstacles,p.mesh.position,pos))continue;p.panic=20;observed=true;if(!this.wanted&&beginWitnessCall(p,level,rand(2,5),pos))found=true;}if(found)toast('Очевидцы в панике — кто-то звонит в полицию');if(this.wanted&&observed&&this.crimeEscalationTimer<=0){this.crimeEscalationTimer=8;this.reportCrime(1,pos);}}
  damagePlayer(amount,source){if(this.playerDown||!Number.isFinite(amount)||amount<=0)return;this.cancelSocialActivity();if(this.robbery||this.vaultRobbery||this.galleryPanelAction){this.robbery=null;this.vaultRobbery=null;this.galleryPanelAction=null;show(ui['robbery-progress'],false);toast('Действие прервано попаданием');}this.health=Math.max(0,this.health-amount);this.playerHitReaction=.35;this.playerHitDirection=hitDirection(this.player.position,source,this.player.rotation.y);if(!this.car&&!this.heli&&!this.hiding&&this.player.visible){this.spawnBlood(this.player.position,source,amount);this.player.userData.torso.rotation.z=hitReactionAngle(.22,this.playerHitDirection);}const flash=$('damage-flash');flash.classList.add('hit');clearTimeout(this.hitFlashTimer);this.hitFlashTimer=setTimeout(()=>flash.classList.remove('hit'),180);this.updateHud();if(this.health<=0)this.beginPlayerDown(amount,source,true);else if(amount>=35&&!this.car&&!this.heli&&!this.hiding&&this.player.visible&&!this.fall&&this.jumpY<.1&&!isWater(this.player.position))this.beginPlayerDown(amount,source,false);}
  beginPlayerDown(amount,source,fatal){
    if(this.playerDown)return;this.cancelSocialActivity();
    const down=createPlayerDown(fatal);this.playerDown=down;if(fatal){show($('wasted'));$('wasted').classList.remove('enter');void $('wasted').offsetWidth;$('wasted').classList.add('enter');}this.cancelReload();this.updateAmmo();this.clearKeys();show(ui.phone,false);show(ui['weapon-wheel'],false);show(ui.prompt,false);show(ui['robbery-progress'],false);this.robbery=null;this.vaultRobbery=null;this.galleryPanelAction=null;this.seatChallenge=null;
    if(fatal&&this.story.state!=='idle'){this.story.cancel();this.finishCutscene();this.clearStoryDialogue();this.refreshStory();}
    if(!this.car&&!this.heli&&this.player.visible){const mesh=makePerson();applyAppearance(mesh,settings.appearance);mesh.position.copy(this.player.position);mesh.rotation.y=this.player.rotation.y;this.scene.add(mesh);down.mesh=mesh;down.ragdoll=createRagdoll(mesh.position,source,amount,mesh.rotation.y);down.ragdollVisual=makeRagdollVisual(mesh);drawRagdoll(mesh,down.ragdollVisual,down.ragdoll.points);this.player.visible=false;this.parachute.visible=false;}
    toast(fatal?'Тяжёлое ранение — больница':'Ты сбит с ног');
  }
  clearPlayerDown(){show($('wasted'),false);if(this.playerDown?.mesh)this.scene.remove(this.playerDown.mesh);this.playerDown=null;}
  updatePlayerDown(dt,t=0,advanceWorld=false){
    const down=this.playerDown;if(!down)return;if(advanceWorld)this.advanceWorldDuringDown(dt,t,down);let recovered=false;
    if(down.recovery){recovered=stepRagdollRecovery(down.ragdoll,down.recovery,dt);drawRagdoll(down.mesh,down.ragdollVisual,down.ragdoll.points);}
    else if(down.mesh)this.updateRagdoll(down,dt);
    this.updateEffects(dt);this.updateCamera(dt);this.drawMap(down.mesh?.position||this.car?.mesh.position||this.heli?.mesh.position||this.player.position);
    if(recovered){this.recoverPlayerDown(down,down.recovery.stand);return;}
    if(!down.recovery&&stepPlayerDown(down,dt)){
      if(down.fatal){this.respawn();return;}
      const hip=down.ragdoll.points.hips,roof=isInside(hip)?0:roofHeight(this.obstacles,hip.x,hip.z),surface=roof<=hip.y+.1?roof:0;
      if(hip.y>=surface+1.1){this.recoverPlayerDown(down);return;}
      let stand=this.findRecoveryStand(hip,surface);if(!stand){down.recoveryWait=(down.recoveryWait||0)+Math.max(0,dt);if(down.recoveryWait>=2)stand=this.findRecoveryStand(hip,surface,null,true);}if(stand)down.recovery=createRagdollRecovery(down.ragdoll,stand,down.ragdollVisual.original.rotation.y);
    }
  }
  advanceWorldDuringDown(dt,t,down){
    if(down.mesh)this.player.position.copy(down.mesh.position);
    this.updateStoryDialogue(dt);this.animateStoryActor(t);
    this.trafficClock+=dt;this.policeShotWait=Math.max(0,this.policeShotWait-dt);
    this.updateTraffic(dt,this.trafficClock);this.updateBuses(dt,this.trafficClock);this.updatePeople(dt,t,this.trafficClock);this.updateDogs(dt);this.updatePolice(dt,t);this.updateServices(dt,t);this.updateVehicleIncidents(dt,t);this.updateEnvironment(dt,t,this.trafficClock);
  }
  recoverPlayerDown(down,stand=null){
    const hip=down.ragdoll.points.hips,roof=isInside(hip)?0:roofHeight(this.obstacles,hip.x,hip.z),surface=roof<=hip.y+.1?roof:0,height=Math.max(surface,hip.y-.3);
    this.clearPlayerDown();this.clearKeys();this.player.position.set(stand?.x??hip.x,height>surface+1?height:surface,stand?.z??hip.z);this.player.visible=true;this.groundY=surface;this.jumpY=0;this.jumpVelocity=0;this.fall=height>surface+1?{y:height,velocity:Math.min(0,(hip.y-hip.py)/.01),deployed:false}:null;this.locomotion=createLocomotion();this.player.scale.set(1,1,1);animatePerson(this.player,0,0);this.player.userData.torso.rotation.set(0,0,0);this.snapCamera();toast('Ты поднялся');
  }
  damagePerson(person,amount,source){if(this.socialActivity?.guest===person&&amount>0)this.cancelSocialActivity();
    if(!person.alive||!Number.isFinite(amount)||amount<=0)return;
    if(person.meleeSwing){person.meleeSwing=null;person.attackCooldown=Math.max(person.attackCooldown||0,.6);}
    const accumulatedImpact=recordRecentImpact(person,amount);person.health=(person.health??130)-amount;person.hitReaction=.35;person.hitDirection=hitDirection(person.mesh.position,source,person.mesh.rotation.y);interruptWitnessCall(person);
    this.spawnBlood(person.mesh.position,source,amount);
    if(person.knockdown){if(person.knockdown.recovery){person.knockdown.recovery=null;person.knockdown.remaining=1.2;}applyRagdollImpulse(person.ragdoll,source,amount);}
    if(person.health<=0){person.alive=false;if(this.police.includes(person)&&!person.carStolen&&person.carMesh?.parent===this.scene){const mesh=person.carMesh;mesh.userData.driver.visible=false;this.cars.push({mesh,angle:person.angle,speed:0,health:person.vehicleHealth??200,police:true,traffic:false,tireDamaged:person.tireDamaged,punctures:person.punctures});person.carMesh=new THREE.Group();person.carMesh.visible=false;person.carStolen=true;person.driving=false;}interruptWitnessCall(person);person.corpseTime=240;person.bodyAge=0;person.bodyBus=roomOf(person.mesh.position)==='bus'?(person.ownerBus||this.busRide):null;if(person.ownerBus&&person.seatIndex!==undefined)person.ownerBus.mesh.userData.passengers[person.seatIndex].visible=false;if(person.knockdown)person.knockdown=null;else{person.ragdoll=createRagdoll(person.mesh.position,source,amount,person.mesh.rotation.y);person.ragdollVisual=makeRagdollVisual(person.mesh);drawRagdoll(person.mesh,person.ragdollVisual,person.ragdoll.points);}this.witnessCrime(person.mesh.position,2);}
    else{if(!person.knockdown&&!person.knockdownCooldown&&accumulatedImpact>=40&&person.mesh.visible&&!isWater(person.mesh.position))this.knockDownPerson(person,amount,source);if(person.fightBack){person.anger=15;person.panic=0;}}
    if(this.police.includes(person)&&this.crimeEscalationTimer<=0){this.crimeEscalationTimer=8;if(!this.wanted)this.reportCrime(2);else{this.wanted=nextWanted(this.wanted,1);this.crimeTimer=180;this.updateHud();toast('Нападение на полицейского: розыск усилен');}}
  }
  knockDownPerson(person,amount,source){
    if(person.sitting){person.sitting=false;person.mesh.position.y=0;if(person.ownerBus&&person.seatIndex!==undefined)person.ownerBus.mesh.userData.passengers[person.seatIndex].visible=false;}
    if(person.sunbathing){person.sunbathing=false;person.mesh.rotation.z=0;person.mesh.position.y=0;}
    person.ragdoll=createRagdoll(person.mesh.position,source,amount,person.mesh.rotation.y);person.ragdollVisual=makeRagdollVisual(person.mesh);person.knockdown={remaining:2.2};drawRagdoll(person.mesh,person.ragdollVisual,person.ragdoll.points);
  }
  recoverPerson(person,stand=null){
    const hip=person.ragdoll.points.hips,roof=isInside(hip)?0:roofHeight(this.obstacles,hip.x,hip.z),surface=roof<=hip.y+.1?roof:0;
    restoreRagdollVisual(person.mesh,person.ragdollVisual);person.mesh.position.set(stand?.x??hip.x,surface,stand?.z??hip.z);animatePerson(person.mesh,0,0);person.mesh.userData.torso.rotation.set(0,0,0);person.hitReaction=0;person.knockdown=null;person.knockdownCooldown=3;person.recentImpact=0;person.impactWindow=0;person.ragdoll=null;person.ragdollVisual=null;person.locomotion=createLocomotion();
  }
  findRecoveryStand(hip,surface,person=null,ignoreCrowd=false){
    const offsets=[[0,0]];for(const radius of [.55,1.05,1.6,2.5])for(let i=0;i<8;i++)offsets.push([Math.cos(i*Math.PI/4)*radius,Math.sin(i*Math.PI/4)*radius]);
    return offsets.map(([x,z])=>({x:hip.x+x,y:surface,z:hip.z+z})).find(point=>{
      if(roomOf(point)!==roomOf(hip)||this.blockedAtHeight(point.x,point.z,.45,surface)||(surface<1&&distance(point,hip)>.01&&lineBlocked(this.obstacles,hip,point)))return false;
      if(surface>1&&!isInside(point)){for(let i=1;i<=4;i++){const t=i/4;if(Math.abs(roofHeight(this.obstacles,hip.x+(point.x-hip.x)*t,hip.z+(point.z-hip.z)*t)-surface)>.1)return false;}}
      if(ignoreCrowd)return true;
      if(!this.car&&!this.heli&&this.player.visible&&Math.abs(this.player.position.y-surface)<2&&distance(this.player.position,point)<.7)return false;
      return ![...this.people,...this.police].some(other=>other!==person&&other.alive&&other.mesh.visible&&Math.abs(other.mesh.position.y-surface)<2&&distance(other.mesh.position,point)<.65);
    });
  }
  updatePersonKnockdown(person,dt){
    const down=person.knockdown;if(down.recovery){const complete=stepRagdollRecovery(person.ragdoll,down.recovery,dt);drawRagdoll(person.mesh,person.ragdollVisual,person.ragdoll.points);if(complete)this.recoverPerson(person,down.recovery.stand);return;}
    this.updateRagdoll(person,dt);down.remaining=Math.max(0,down.remaining-dt);
    const hip=person.ragdoll.points.hips,roof=isInside(hip)?0:roofHeight(this.obstacles,hip.x,hip.z),surface=roof<=hip.y+.1?roof:0;
    if(down.remaining>0||hip.y>=surface+1.1)return;
    const stand=this.findRecoveryStand(hip,surface,person);if(stand)down.recovery=createRagdollRecovery(person.ragdoll,stand,person.ragdollVisual.original.rotation.y);
  }
  spawnBlood(position,source,amount){
    if(isWater(position))return;
    const stains=this.effects.filter(e=>e.bloodStain&&e.time>0);if(stains.length>=60)stains[0].time=0;
    const roof=isInside(position)?0:roofHeight(this.obstacles,position.x,position.z),floor=(roof>0&&position.y>=roof-.01?roof:0)+.09,radius=clamp(.16+amount*.002,.18,.5);
    const stain=new THREE.Mesh(new THREE.CircleGeometry(radius,12),new THREE.MeshBasicMaterial({color:0x77172c,transparent:true,opacity:.65,depthWrite:false}));stain.rotation.x=-Math.PI/2;stain.position.set(position.x,floor,position.z);this.scene.add(stain);this.effects.push({mesh:stain,time:60,bloodStain:true});
    const dx=position.x-(source?.x??position.x),dz=position.z-(source?.z??position.z),length=Math.hypot(dx,dz)||1;
    for(let i=0;i<2;i++){const drop=new THREE.Mesh(new THREE.SphereGeometry(.055,6,5),new THREE.MeshBasicMaterial({color:0x9c243a}));drop.position.set(position.x,Math.max(floor+.1,position.y+1.15),position.z);this.scene.add(drop);this.effects.push({mesh:drop,time:.6,bloodParticle:true,floor,velocity:new THREE.Vector3(dx/length*2+rand(-.7,.7),rand(.8,2),dz/length*2+rand(-.7,.7))});}
  }
  shoot(){
    if(this.playerDown||this.hiding||this.arrestTimer>=1.5||this.car||this.heli||this.shotCooldown>0||(this.reloading>0&&this.reloadIndex===this.weapon))return;
    const w=weapons[this.weapon],ammo=this.ammo[this.weapon];
    if(ammo&&ammo.clip<=0){this.reloadWeapon();return;}
    this.networkShotSeq=(this.networkShotSeq||0)+1;this.shotCooldown=w.delay;this.weaponAction=.28;this.muzzleFlash=(w.kind==='hands'||w.kind==='bat')?0:.075;if(ammo){ammo.clip--;this.updateAmmo();}
    const origin=this.player.position.clone().add(new THREE.Vector3(0,this.crouched?.85:this.seated?.95:1.3,0));
    if(w.kind==='hands'||w.kind==='bat'){
      this.meleeSwing=createMeleeSwing(w.kind,this.yaw,this.player.position);sound.shot('hands');return;
    }
    sound.shot(w.kind);this.witnessCrime(this.player.position,1);
    const roots=this.projectileRoots();
    if(!this.effects.some(e=>e.projectile))this.projectilePositions=this.captureProjectilePositions(roots);
    const findEntityHit=(start,direction,range)=>this.findProjectileHit(start,direction,range,roots);
    const cameraDirection=new THREE.Vector3();this.camera.getWorldDirection(cameraDirection);
    const right=new THREE.Vector3(1,0,0).applyQuaternion(this.camera.quaternion),up=new THREE.Vector3(0,1,0).applyQuaternion(this.camera.quaternion);
    const pellets=w.kind==='shotgun'?8:1;
    for(let pellet=0;pellet<pellets;pellet++){
      const spread=pellets>1?shotgunSpread():{horizontal:0,vertical:0};
      const sightDirection=cameraDirection.clone().addScaledVector(right,spread.horizontal).addScaledVector(up,spread.vertical).normalize();
      const sight=cameraSightSegment(this.camera.position,origin,sightDirection,w.range),sightStart=new THREE.Vector3(sight.start.x,sight.start.y,sight.start.z),sightEnd=new THREE.Vector3(sight.end.x,sight.end.y,sight.end.z);
      const sightEntity=findEntityHit(sightStart,sightDirection,sight.length),sightWorld=firstWorldImpact(this.obstacles,sightStart,sightEnd);
      let aim=sightEntity?.hit.point||sightEnd;if(sightWorld&&(!sightEntity||sightWorld.fraction*sight.length<sightEntity.hit.distance))aim=new THREE.Vector3(sightWorld.point.x,sightWorld.point.y,sightWorld.point.z);
      const vector=muzzleDirection(origin,aim,sightDirection),direction=new THREE.Vector3(vector.x,vector.y,vector.z);
      const bullet=new THREE.Mesh(new THREE.SphereGeometry(w.kind==='rocket'?.16:.055,8,6),new THREE.MeshBasicMaterial({color:w.kind==='rocket'?0xff813f:0xffe19b}));bullet.position.copy(origin);this.scene.add(bullet);
      const speed=w.kind==='rocket'?45:180,duration=w.range/speed;
      this.effects.push({mesh:bullet,time:duration,start:origin,direction,speed,remaining:w.range,travelled:0,baseDamage:w.damage/pellets,range:w.range,rocket:w.kind==='rocket',projectile:true});
    }
  }
  projectileRoots(){
    const roots=new Map();
    for(const vehicle of [...this.cars,...this.police.filter(p=>p.carMesh.visible).map(p=>({mesh:p.carMesh,police:true,owner:p}))])if(vehicle.mesh.visible&&vehicle.mesh.parent===this.scene)roots.set(vehicle.mesh,{vehicle});
    for(const actor of [...this.people,...this.police])if(actor.alive&&actor.mesh.visible&&actor.mesh.parent===this.scene)roots.set(actor.mesh,{actor});
    if(networkWorld){for(const [id,p] of networkWorld.players)if(p.target.visible&&!p.target.dead)roots.set(p.root,{remotePlayer:id});if(!networkWorld.host)for(const [id,e] of networkWorld.entities)if(e.mesh.visible)roots.set(e.mesh,{remoteScene:id});}
    return roots;
  }
  captureProjectilePositions(roots=this.projectileRoots()){
    return new Map([...roots.keys()].map(mesh=>[mesh,mesh.position.clone()]));
  }
  findMovingProjectileHit(from,to,distance,dt,speed,roots){
    const frameFraction=Math.min(1,distance/(speed*dt)),previous=this.projectilePositions;let best=null,bestFraction=Infinity;
    for(const [mesh,entity] of roots){
      const old=previous?.get(mesh),current=mesh.position,delta={x:0,y:0,z:0};
      if(old&&dt<=.1&&roomOf(old)===roomOf(current)){
        const x=current.x-old.x,y=current.y-old.y,z=current.z-old.z,limit=entity.vehicle?Math.max(4,dt*120+1):Math.max(2,dt*18+.5);
        // Room transitions and implausible jumps are teleports, not motion through intervening space.
        if(x*x+y*y+z*z<=limit*limit)Object.assign(delta,{x,y,z});
      }
      const relative=relativeProjectileSegment(from,to,delta,frameFraction),vx=relative.end.x-relative.start.x,vy=relative.end.y-relative.start.y,vz=relative.end.z-relative.start.z,length=Math.hypot(vx,vy,vz);
      const ix=length>1e-9?vx/length:0,iy=length>1e-9?vy/length:0,iz=length>1e-9?vz/length:-1;
      const x=current.x-relative.start.x,y=current.y+1-relative.start.y,z=current.z-relative.start.z,projection=THREE.MathUtils.clamp(x*ix+y*iy+z*iz,0,length),radius=entity.vehicle?12:3;
      if((x-projection*ix)**2+(y-projection*iy)**2+(z-projection*iz)**2>radius*radius)continue;
      const start=new THREE.Vector3(relative.start.x,relative.start.y,relative.start.z),direction=new THREE.Vector3(ix,iy,iz);
      const hit=this.findProjectileHit(start,direction,length,new Map([[mesh,entity]]));if(!hit)continue;
      const fraction=length>1e-9?THREE.MathUtils.clamp(hit.hit.distance/length,0,1):0;
      if(fraction<bestFraction){bestFraction=fraction;best={...hit,hit:{...hit.hit,distance:fraction*distance,point:from.clone().lerp(to,fraction)}};}
    }
    return best;
  }
  findProjectileHit(start,direction,range,roots){
    // Broad phase: avoid raycasting every mesh in the city for each projectile step.
    const candidates=[];
    for(const [mesh,entity] of roots){
      const x=mesh.position.x-start.x,y=mesh.position.y+1-start.y,z=mesh.position.z-start.z;
      const projection=THREE.MathUtils.clamp(x*direction.x+y*direction.y+z*direction.z,0,range),radius=entity.vehicle?12:3;
      if((x-projection*direction.x)**2+(y-projection*direction.y)**2+(z-projection*direction.z)**2<=radius*radius){mesh.updateMatrixWorld(true);candidates.push(mesh);}
    }
    // Three.js front-face rays do not report a box when an actor moves onto the current projectile position.
    for(const root of candidates){
      const entity=roots.get(root),center=root.position,dx=center.x-start.x,dy=center.y+1-start.y,dz=center.z-start.z,radius=entity.vehicle?12:3;
      if(dx*dx+dy*dy+dz*dz>radius*radius)continue;
      let inside=null;root.traverseVisible(part=>{
        if(inside||!part.isMesh||part.geometry.type!=='BoxGeometry'||(entity.vehicle&&part.material===materials.glass))return;
        const bounds=part.geometry.boundingBox||(part.geometry.computeBoundingBox(),part.geometry.boundingBox);
        if(bounds.containsPoint(part.worldToLocal(start.clone())))inside=part;
      });
      if(inside)return {...entity,hit:{object:inside,point:start.clone(),distance:0}};
    }
    const ray=new THREE.Raycaster(start,direction,0,range);
    for(const hit of ray.intersectObjects(candidates,true)){
      let root=hit.object,visible=true;while(root.parent&&root.parent!==this.scene){if(!root.visible)visible=false;root=root.parent;}if(!root.visible||!visible)continue;
      const entity=roots.get(root);if(!entity)continue;if(entity.vehicle&&hit.object.material===materials.glass)continue;
      return {...entity,hit};
    }
    return null;
  }
  meleeBlocked(a,b,startHeight=1.2,endHeight=1){
    if(roomOf(a)!==roomOf(b))return true;
    const start=new THREE.Vector3(a.x,a.y+startHeight,a.z),end=new THREE.Vector3(b.x,b.y+endHeight,b.z);
    if(firstWorldImpact(this.obstacles,start,end))return true;
    const vector=end.clone().sub(start),length=vector.length();if(length<1e-6)return false;
    const vehicles=[...this.cars.map(c=>c.mesh),...this.police.map(officer=>officer.carMesh),...this.buses.map(bus=>bus.mesh),...this.services.map(service=>service.mesh)].filter(mesh=>mesh?.visible&&mesh.parent===this.scene);
    for(const vehicle of vehicles)vehicle.updateMatrixWorld(true);
    return new THREE.Raycaster(start,vector.normalize(),0,length).intersectObjects(vehicles,true).some(hit=>{let part=hit.object;while(part&&part!==this.scene){if(!part.visible)return false;part=part.parent;}return true;});
  }
  updateMelee(dt){
    const swing=this.meleeSwing;if(!swing)return;
    const p=this.player.position;
    if(this.playerDown||this.hiding||this.car||this.heli||this.arrestTimer>=1.5||this.conversation||this.story.state==='intro'||!ui.phone.classList.contains('hidden')||!ui['weapon-wheel'].classList.contains('hidden')||weapons[this.weapon].kind!==swing.kind||roomOf(p)!==roomOf(swing.origin)||p.distanceTo(new THREE.Vector3(swing.origin.x,swing.origin.y,swing.origin.z))>3){this.cancelMelee();return;}
    const {impact,finished}=stepMeleeSwing(swing,dt);
    if(impact){
      const w=weapons[this.weapon],forward={x:Math.sin(swing.yaw),z:-Math.cos(swing.yaw)};
      const actors=[...this.people,...this.police].filter(actor=>actor.alive&&actor.mesh.visible);
      const blocked=(a,b)=>this.meleeBlocked(a,b,this.crouched?.85:this.seated?.95:1.2,actors.find(actor=>actor.mesh.position===b)?.knockdown?.25:1);
      const target=selectMeleeTarget(p,forward,actors,w.range,blocked);
      if(target){this.damagePerson(target,w.damage,p);this.witnessCrime(p,1);}else if(networkWorld){let best=null,bestDistance=w.range;for(const [id,remote] of networkWorld.players){const q=remote.root.position,dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz);if(!remote.target.dead&&remote.target.visible&&d<bestDistance&&d>0&&(dx*forward.x+dz*forward.z)/d>.5&&!this.meleeBlocked(p,q)){best=id;bestDistance=d;}}if(best!==null)coopConnection?.hit(best,w.damage);}
    }
    if(finished)this.meleeSwing=null;
  }
  update(dt,t){
    networkWorld?.update(dt,t);
    if(this.playerDown){this.updatePlayerDown(dt,t,true);return;}if(this.conversation)return;if(this.story.state==='intro'){this.updateStory(dt,t);this.updateEnvironment(dt,t,this.trafficClock);return;}
    this.updateStoryDialogue(dt);this.animateStoryActor(t);
    this.trafficClock+=dt;
    this.playerHitReaction=Math.max(0,this.playerHitReaction-dt);this.player.userData.torso.rotation.z=hitReactionAngle(this.playerHitReaction,this.playerHitDirection);
    this.policeShotWait=Math.max(0,this.policeShotWait-dt);
    this.shotCooldown=Math.max(0,this.shotCooldown-dt);if(this.reloading>0){this.reloading=Math.max(0,this.reloading-dt);if(this.reloading===0){const a=this.ammo[this.reloadIndex],w=weapons[this.reloadIndex];refillMagazine(a,w.clip);this.reloadIndex=null;this.updateAmmo();}}if(this.mouse.left&&ui['weapon-wheel'].classList.contains('hidden')&&ui.phone.classList.contains('hidden'))this.shoot();
    if(this.car)this.updateCar(dt,t);else if(this.heli)this.updateHelicopter(dt,t);else if(!this.hiding&&this.arrestTimer<1.5)this.updatePlayer(dt,t);
    if(this.playerDown){this.updatePlayerDown(dt);return;}this.updateTraffic(dt,this.trafficClock);this.updateBuses(dt,this.trafficClock);this.updatePeople(dt,t,this.trafficClock);if(this.playerDown){this.updatePlayerDown(dt);return;}this.updateDogs(dt);this.updatePolice(dt,t);if(this.playerDown){this.updatePlayerDown(dt);return;}this.updateServices(dt,t);this.updateVehicleIncidents(dt,t);if(this.playerDown){this.updatePlayerDown(dt);return;}this.updateSocialActivity(dt,t);this.updateRobbery(dt);this.updateVaultRobbery(dt);this.updateGalleryPanel(dt);this.updateRestocks(dt);this.updateSeatChallenge(dt);this.updateEnvironment(dt,t,this.trafficClock);this.updateStory(dt,t);
    const target=this.car?this.car.mesh:this.heli?this.heli.mesh:this.player;
    if(this.story.state==='idle'&&!isInside(target.position)&&distance(target.position,this.marker.position)<6){this.money+=500;this.mission++;this.setMarker();this.updateHud();toast('Контрольная точка пройдена: +$500');}
    if(this.waypoint&&!isInside(target.position)&&distance(target.position,this.waypoint)<6){this.waypoint=null;toast('Ты прибыл к метке');}
    this.marker.material.opacity=.35+Math.sin(t*3)*.12;this.marker.rotation.y+=dt*.3;
    this.updateMelee(dt);this.updateEffects(dt);
    this.updateCombatAnimation(dt);this.updatePrompt();this.updateCamera(dt);this.drawMap(target.position);
  }
  clearStoryDialogue(){this.storyLines=[];this.storyLineTime=0;show($('story-dialogue'),false);}
  queueStoryLine(line){if(!line)return;this.storyLines.push(line);if(this.storyLineTime<=0)this.nextStoryLine();}
  nextStoryLine(){const line=this.storyLines.shift();if(!line){this.storyLineTime=0;show($('story-dialogue'),false);return;}const colon=line.indexOf(':');$('story-speaker').textContent=colon<0?'':line.slice(0,colon);$('story-line').textContent=colon<0?line:line.slice(colon+1).trim();this.storyLineTime=Math.max(4.5,Math.min(7,line.length/14));show($('story-dialogue'));}
  updateStoryDialogue(dt){if(this.storyLineTime<=0)return;this.storyLineTime-=dt;if(this.storyLineTime<=0)this.nextStoryLine();}
  showStoryActor(name,position,label=true){for(const [key,actor] of Object.entries(this.storyActors))actor.visible=key===name;if(!name||!this.storyActors[name]){this.storyName.visible=false;return;}const actor=this.storyActors[name];actor.position.set(position.x,0,position.z);if(label){const canvas=this.storyNameCanvas,ctx=canvas.getContext('2d');ctx.clearRect(0,0,256,64);ctx.fillStyle='rgba(15,20,28,.9)';ctx.fillRect(0,0,256,64);ctx.fillStyle='#ffd46d';ctx.font='bold 32px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(name,128,32);this.storyNameTexture.needsUpdate=true;this.storyName.position.set(position.x,3,position.z);this.storyName.visible=true;}else this.storyName.visible=false;}
  animateStoryActor(t){for(const actor of Object.values(this.storyActors)){if(!actor.visible)continue;animatePerson(actor,t*1.4,.08);actor.userData.arms[1].rotation.x=-.25-Math.sin(t*2)*.12;const target=this.player.position;if(distance(actor.position,target)<12){actor.rotation.y=Math.atan2(actor.position.x-target.x,actor.position.z-target.z);}}}
  finishCutscene(){show($('cinematic'),false);show($('skip-hint'),false);ui.hud.classList.remove('cinematic-hide');$('cinema-fade').style.opacity='0';this.keys.Space=false;if(this.player){animatePerson(this.player,0,0);this.player.userData.torso.rotation.x=0;if(this.storyPlayerRotation!==null){this.player.rotation.y=this.storyPlayerRotation;this.storyPlayerRotation=null;}}}
  storyMarker(){const goal=this.story.goal,p=this.car?.mesh.position||this.heli?.mesh.position||this.player.position,point=goal.interiorPoint&&roomOf(p)==='shop'?goal.interiorPoint:goal.point;this.marker.position.set(point.x,6,point.z);}
  storyObjective(){return `ЭТАП ${this.story.stage+1}/${this.story.mission.stages.length} · ${this.story.goal.text} · ${Math.ceil(this.story.time)} с`;}
  refreshStory(){const active=this.story.state==='active';document.querySelector('.objective').classList.toggle('active',active);this.storySprite.visible=this.story.state==='idle'&&!!this.story.mission;this.storyParcel.visible=!!(active&&this.story.goal.carry);if(active){$('objective-title').textContent=this.story.mission.title;ui['objective-text'].textContent=this.storyObjective();this.storyMarker();this.marker.material.color.set(0xffd35c);const goal=this.story.goal;if(goal.kind==='action')this.showStoryActor(goal.actor,goal.point);else this.showStoryActor(null,null);}else{if(this.story.state==='intro'){const name=this.story.mission.contact;this.showStoryActor(name,this.storyActors[name].position,false);}else this.showStoryActor(null,null);if(this.marker){this.marker.material.color.set(0x74ffe2);this.setMarker();}}}
  handleStoryEvent(event){
    if(event==='started'){this.finishCutscene();this.snapCamera();this.refreshStory();this.queueStoryLine(this.story.goal.dialogue);toast('Миссия началась');}
    else if(event?.stage){this.clearStoryDialogue();this.refreshStory();if(event.line)this.queueStoryLine(event.line);this.queueStoryLine(this.story.goal.dialogue);sound.click();}
    else if(event==='failed'){this.finishCutscene();this.clearStoryDialogue();this.refreshStory();toast('Миссия провалена — время вышло');}
    else if(event?.complete){this.money+=event.reward;this.finishCutscene();this.clearStoryDialogue();this.refreshStory();this.updateHud();if(event.line)this.queueStoryLine(event.line);this.queueStoryLine(event.endLine);toast(event.finished?`Все четыре миссии пройдены · +$${event.reward}`:`Миссия пройдена: +$${event.reward}`);}
  }
  updateStory(dt,t){
    if(this.story.state==='idle')return;
    const previous=this.story.state,p=this.car?.mesh.position||this.heli?.mesh.position||this.player.position;
    const event=this.story.update(dt,!!this.keys.Space,{position:p,inside:isInside(p),room:roomOf(p),loot:this.storeLoot,car:!!this.car,carKind:this.car?.kind,heli:!!this.heli,altitude:this.heli?.mesh.position.y||0,speed:this.car?.speed??this.heli?.speed??0});
    if(previous==='intro'&&this.story.state==='intro'){sound.cinematic(this.story.index,this.story.elapsed);animatePerson(this.player,this.story.elapsed*2,.18);const actor=this.storyActors[this.story.mission.contact];animatePerson(actor,this.story.elapsed*1.8,.12);actor.userData.arms[1].rotation.x=-.3-Math.sin(this.story.elapsed*2)*.22;const shot=cutsceneFrame(this.story.index,this.story.elapsed,this.player.position,actor.position);$('subtitle').textContent=shot.subtitle;$('cinema-fade').style.opacity=shot.fade.toFixed(3);$('skip-bar').style.width=`${this.story.skip/5*100}%`;this.camera.position.set(...shot.camera);this.camera.lookAt(...shot.target);return;}
    if(event)this.handleStoryEvent(event);
    else if(this.story.state==='active'){ui['objective-text'].textContent=this.storyObjective();this.storyMarker();}
  }
  updateEffects(dt){
    if(!Number.isFinite(dt)||dt<=0)return;
    for(const e of this.effects){
      if(e.projectile){
        const distance=projectileTravel(e.remaining,e.speed,dt),from=e.mesh.position.clone(),to=from.clone().addScaledVector(e.direction,distance);
        const entity=distance>0?this.findMovingProjectileHit(from,to,distance,dt,e.speed,this.projectileRoots()):null;
        const world=distance>0?firstWorldImpact(this.obstacles,from,to):null;
        const worldFirst=world&&(!entity||world.fraction*distance<=entity.hit.distance);
        if(worldFirst||entity){
          const impactDistance=worldFirst?Math.max(0,world.fraction*distance-.02):entity.hit.distance;
          e.mesh.position.copy(from).addScaledVector(e.direction,impactDistance);e.travelled+=impactDistance;e.remaining-=impactDistance;e.time=0;
          if(e.rocket)this.explode(e.mesh.position);
          else if(!worldFirst&&entity.remotePlayer){coopConnection?.hit(entity.remotePlayer,Math.min(100,e.baseDamage));}
          else if(!worldFirst&&entity.remoteScene){coopConnection?.hitScene(entity.remoteScene,Math.min(100,e.baseDamage));}
          else if(!worldFirst&&entity.actor){const zone=characterHitZone(entity.actor.mesh,entity.hit.object);this.damagePerson(entity.actor,damageAtImpact(e.baseDamage,zone,e.travelled,e.range),e.start);}
          else if(!worldFirst&&entity.vehicle){const vehicle=entity.vehicle,object=entity.hit.object,occupant=!!object.userData.driverZone&&(vehicle.owner?.driving||vehicle.traffic),wheel=object.userData.isWheel?(object.userData.wheelId||'front-left'):false;
            if(occupant)this.damageVehicleDriver(vehicle,damageAtImpact(e.baseDamage,object.userData.driverZone,e.travelled,e.range),e.start);else this.damageVehicle(vehicle,e.baseDamage,wheel);
          }
        }else{
          e.mesh.position.copy(to);e.remaining=Math.max(0,e.remaining-distance);e.travelled+=distance;e.time=e.remaining/e.speed;
          if(e.remaining<=1e-8){e.time=0;if(e.rocket)this.explode(e.mesh.position);}
        }
      }else{
        e.time-=dt;if(e.bloodParticle){e.velocity.y-=9.81*dt;e.mesh.position.addScaledVector(e.velocity,dt);if(e.mesh.position.y<=e.floor)e.time=0;}
      }
    }
    for(const e of this.effects.filter(e=>e.time<=0)){this.scene.remove(e.mesh);e.mesh.geometry.dispose();e.mesh.material.dispose();}this.effects=this.effects.filter(e=>e.time>0);
    this.projectilePositions=this.effects.some(e=>e.projectile)?this.captureProjectilePositions():null;
  }
  damageVehicleDriver(vehicle,amount,source){
    const mesh=vehicle.mesh,officer=vehicle.owner;if(!mesh.userData.driver?.visible)return;
    if(officer&&(!officer.alive||!officer.driving||officer.carMesh!==mesh))return;
    if(!officer&&!vehicle.traffic)return;
    const pos=mesh.position,offsets=[[3,0],[-3,0],[0,4],[0,-4]],spot=offsets.find(([x,z])=>!blocked(this.obstacles,pos.x+x,pos.z+z,.45))||[3,0];
    const person=officer||this.addPerson(pos.x+spot[0],pos.z+spot[1],0x77bcb0);person.mesh.position.set(pos.x+spot[0],0,pos.z+spot[1]);person.mesh.visible=true;mesh.userData.driver.visible=false;
    if(officer){officer.driving=false;officer.speed=0;officer.driveNav=null;}else{vehicle.traffic=false;vehicle.speed=0;person.panic=20;}
    this.damagePerson(person,amount,source);
  }
  damagePlayerFromBlast(point,radius,amount){if(this.car||this.hiding)return;const location=this.heli?.mesh.position||this.player.position;if(withinBlastRadius(point,location,radius)&&!lineBlocked(this.obstacles,point,location))this.damagePlayer(amount,point);}
  explode(point){sound.shot('shotgun');if(networkWorld){for(const [id,remote] of networkWorld.players)if(remote.target.visible&&!remote.target.dead&&withinBlastRadius(point,remote.root.position,5)&&!lineBlocked(this.obstacles,point,remote.root.position))coopConnection?.hit(id,95);if(!networkWorld.host)for(const [id,entity] of networkWorld.entities)if(entity.mesh.visible&&withinBlastRadius(point,entity.mesh.position,5)&&!lineBlocked(this.obstacles,point,entity.mesh.position))coopConnection?.hitScene(id,95);}for(const p of [...this.people,...this.police])if(p.alive&&p.mesh.visible&&withinBlastRadius(point,p.mesh.position,5)&&!lineBlocked(this.obstacles,point,p.mesh.position))this.damagePerson(p,95,point);for(const car of [...this.cars,...this.police.filter(p=>p.alive&&p.carMesh.visible).map(p=>({mesh:p.carMesh,owner:p}))])if(withinBlastRadius(point,car.mesh.position,6)&&!lineBlocked(this.obstacles,point,car.mesh.position))this.damageVehicle(car,130,false);this.damagePlayerFromBlast(point,5,35);const blast=new THREE.Mesh(new THREE.SphereGeometry(2,12,8),new THREE.MeshBasicMaterial({color:0xff993e,transparent:true,opacity:.65}));blast.position.copy(point);this.scene.add(blast);this.effects.push({mesh:blast,time:.25});}
  markTyre(vehicle,mesh,wheel){const id=wheel===true?'front-left':wheel;if(!punctureTyre(vehicle,id))return;const visual=mesh.userData.wheels?.[id];if(visual){visual.wheel.scale.x=.7;visual.wheel.scale.z=.7;visual.pivot.position.y-=.1;}toast('Колесо пробито');}
  showVehicleDamage(mesh,health,maxHealth){const stage=health<=maxHealth*.3?2:health<=maxHealth*.65?1:0;const previous=mesh.userData.damageStage||0;if(stage<=previous)return;mesh.userData.damageStage=stage;for(let i=previous;i<stage;i++){const kind=mesh.userData.vehicleKind,small=kind==='scooter',bus=kind==='bus';const scorch=box(mesh,small?0:i===0?-.55:.5,small?.45:bus?1.76:1.095,small?(i===0?-.3:.3):bus?(i===0?-3.1:3.1):i===0?-1.7:1.9,small?.18:.7,.03,small?.2:.5,mat(0x34312f));scorch.rotation.y=i===0?.16:-.2;}}
  damageVehicle(car,amount,wheel){if(car.owner){const officer=car.owner;if(officer.carStolen)return;officer.vehicleHealth=(officer.vehicleHealth??200)-amount;this.showVehicleDamage(car.mesh,officer.vehicleHealth,200);if(wheel)this.markTyre(officer,car.mesh,wheel);if(!this.wanted)this.reportCrime(2);if(officer.vehicleHealth<=0){const mesh=officer.carMesh,position=mesh.position,wasDriving=officer.driving;mesh.userData.driver.visible=false;const wreck={mesh,angle:officer.angle,speed:0,health:1,police:true,traffic:false,tireDamaged:officer.tireDamaged,punctures:officer.punctures};this.cars.push(wreck);officer.carMesh=new THREE.Group();officer.carMesh.visible=false;officer.carStolen=true;officer.driving=false;officer.mesh.visible=officer.alive;const offsets=[[3,0],[-3,0],[0,3],[0,-3]];const spot=offsets.find(([x,z])=>!blocked(this.obstacles,position.x+x,position.z+z,.45))||[3,0];if(wasDriving)officer.mesh.position.set(position.x+spot[0],0,position.z+spot[1]);this.damageVehicle(wreck,1,false);}return;}if(wheel)this.markTyre(car,car.mesh,wheel);car.health=(car.health??200)-amount;this.showVehicleDamage(car.mesh,car.health,(VEHICLE_PROFILES[car.kind]||VEHICLE_PROFILES.sedan).health);if(car.health<=0&&!car.burning&&!car.destroyed){if(car.traffic&&car.mesh.userData.driver?.visible){car.traffic=false;car.speed=0;car.mesh.userData.driver.visible=false;const position=car.mesh.position;const spot=[[3,0],[-3,0],[0,3],[0,-3]].find(([x,z])=>!blocked(this.obstacles,position.x+x,position.z+z,.45))||[3,0];const driver=this.addPerson(position.x+spot[0],position.z+spot[1],0x77bcb0);driver.panic=20;}car.burning=true;car.burnTime=5;car.fireLife=120;const flames=new THREE.Group();for(let i=0;i<4;i++){const flame=new THREE.Mesh(new THREE.ConeGeometry(.45,2,6),new THREE.MeshBasicMaterial({color:i%2?0xffb442:0xf04f26}));flame.position.set((i-1.5)*.5,1.4,-1.5);flames.add(flame);}car.mesh.add(flames);car.flames=flames;this.callService('fire',{mesh:car.mesh});toast('Машина горит — вызывают пожарных');}}
  updateVehicleIncidents(dt,t){for(const car of this.cars){if(isWater(car.mesh.position)){car.flooded=true;car.speed*=Math.exp(-.8*dt);car.mesh.position.y=Math.max(-1.8,car.mesh.position.y-dt*.25);if(car.burning){car.burning=false;if(car.flames){car.mesh.remove(car.flames);car.flames=null;}toast('Вода потушила пожар');}}else if(!car.flooded)car.mesh.position.y=0;if(!car.burning)continue;if(car.flames)car.flames.scale.y=.8+Math.sin(t*8)*.2;car.fireLife-=dt;if(!car.destroyed){car.burnTime-=dt;if(car.burnTime<=0){car.destroyed=true;car.speed=0;if(car.physics){car.physics.vx*=.3;car.physics.vz*=.3;}for(const p of [...this.people,...this.police])if(p.alive&&p.mesh.visible&&withinBlastRadius(car.mesh.position,p.mesh.position,6)&&!lineBlocked(this.obstacles,car.mesh.position,p.mesh.position))this.damagePerson(p,90,car.mesh.position);if(this.car===car)this.damagePlayer(70);else this.damagePlayerFromBlast(car.mesh.position,6,35);if(!this.playerDown)toast('Взрыв автомобиля');sound.shot('shotgun');}}if(car.fireLife<=0){car.burning=false;if(car.flames){car.mesh.remove(car.flames);car.flames=null;}}}}
  updateEnvironment(dt,t,trafficTime=t){
    this.dayTime=(this.dayTime+dt/900)%1;const {phase,altitude,day,twilight,sky,stars,reflection}=atmosphere(this.dayTime);
    this.scene.background.setRGB(sky.r,sky.g,sky.b);this.scene.environmentIntensity=reflection;this.sunLight.color.setRGB(1,.77-.12*twilight,.61-.12*twilight);this.scene.fog.color.copy(this.scene.background);
    this.hemi.intensity=.10+1.75*day;this.sunLight.intensity=.02+2.1*day;const p=this.story.state==='intro'?this.camera.position:(this.car?.mesh.position||this.heli?.mesh.position||this.player.position),center=isInside(p)?{x:0,z:0}:p;
    this.sunLight.position.set(center.x+Math.cos(phase)*110,45+Math.max(0,altitude)*130,center.z-90);this.sunLight.target.position.set(center.x,0,center.z);this.sunLight.target.updateMatrixWorld();
    this.interiorLight.position.set(p.x,6,p.z);this.interiorLight.intensity=isInside(p)?65:0;this.stars.position.set(center.x,0,center.z);this.stars.visible=false;this.stars.material.opacity=0;this.clouds.position.set(center.x+Math.sin(t*.02)*12,0,center.z+Math.cos(t*.015)*8);this.foam.position.x=Math.sin(t*.9)*.55;
    this.sunDisc.position.set(center.x+Math.cos(phase)*230,Math.max(-30,altitude*180),center.z-250);this.sunDisc.visible=altitude>-.05;this.sunGlow.position.copy(this.sunDisc.position);this.sunGlow.visible=this.sunDisc.visible;this.airplane.position.set(((t*9)%700)-350,125,-180);this.airplane.rotation.y=Math.PI/2;
    this.moon.position.set(center.x-Math.cos(phase)*230,Math.max(-30,-altitude*180),center.z+250);this.moon.visible=altitude<.05;
    this.lightPools.material.opacity=isInside(p)?0:(1-day)*.85;const nearby=this.streetLamps.map(l=>({l,d:(l.x-center.x)**2+(l.z-center.z)**2})).sort((a,b)=>a.d-b.d);this.streetLights.forEach((light,i)=>{const lamp=nearby[i];if(lamp){light.position.set(lamp.l.x,7.8,lamp.l.z);light.visible=!isInside(p)&&settings.quality!=='low'&&day<.5;light.intensity=light.visible?(1-day)*90:0;}else light.intensity=0;});this.litWindows.emissiveIntensity=(1-day)*1.5;if(this.waterMaterial.userData.shader)this.waterMaterial.userData.shader.uniforms.uTime.value=t;if(this.car){const c=this.car;c.mesh.updateMatrixWorld(true);this.headlight.position.copy(c.mesh.localToWorld(new THREE.Vector3(0,1.1,c.kind==='bus'?-4.5:c.kind==='scooter'?-.85:-2.6)));this.headlight.target.position.copy(c.mesh.localToWorld(new THREE.Vector3(0,.2,c.kind==='bus'?-29:c.kind==='scooter'?-25.85:-27.6)));this.headlight.target.updateMatrixWorld();this.headlight.intensity=(1-day)*140;}else this.headlight.intensity=0;const vertical=isGreen(true,trafficTime),horizontal=isGreen(false,trafficTime),signalPhase=`${vertical}:${horizontal}`;if(this.signalPhase!==signalPhase){this.signals.forEach((signal,i)=>this.signalLamps.setColorAt(i,(signal.axis==='z'?vertical:horizontal)?this.greenSignalColor:this.redSignalColor));this.signalLamps.instanceColor.needsUpdate=true;this.signalPhase=signalPhase;}
  }
  rotateWheels(mesh,distanceTravelled){for(const w of Object.values(mesh.userData.wheels||{})){w.wheel.rotateY(distanceTravelled/(w.radius||.42));w.hub?.rotateY(distanceTravelled/(w.radius||.42));}}
  updateCar(dt,t){
    const c=this.car, ps=c.physics;c.collisionCooldown=Math.max(0,(c.collisionCooldown||0)-dt);
    const input={throttle:(!c.flooded&&!c.destroyed&&(this.down('forward')!==this.down('back')))?1:0,brake:this.down('back')&&this.down('forward')?1:0,reverse:this.down('back')&&!this.down('forward'),steer:(this.down('right')?1:0)-(this.down('left')?1:0),handbrake:this.down('jump')};
    c.accumulator=Math.min((c.accumulator||0)+dt,.1);c.pedestrianImpacts ||= new Map();for(const [person,time] of c.pedestrianImpacts){if(time<=dt)c.pedestrianImpacts.delete(person);else c.pedestrianImpacts.set(person,time-dt);}
    while(c.accumulator>=VEHICLE_STEP){
      const oldX=ps.x,oldZ=ps.z,oldYaw=ps.yaw;
      const onRoad=Math.abs(ps.x-Math.round(ps.x/45)*45)<6.5||Math.abs(ps.z-Math.round(ps.z/45)*45)<6.5;
      const handling=damagedHandling(VEHICLE_PROFILES[c.kind]||VEHICLE_PROFILES.sedan,c.punctures);const pull=Math.abs(ps.speed)>2?handling.pull:0;
      stepVehicle(ps,{...input,steer:clamp(input.steer+pull,-1,1)},VEHICLE_STEP,(onRoad?1:.58)*handling.grip,handling.config);
      if(isWater(ps)){ps.vx*=Math.exp(-.8*VEHICLE_STEP);ps.vz*=Math.exp(-.8*VEHICLE_STEP);ps.speed*=Math.exp(-.8*VEHICLE_STEP);}
      const shape=vehicleFootprint(ps,ps.yaw,handling.config.halfWidth,handling.config.halfLength);
      const oldShape=vehicleFootprint({x:oldX,z:oldZ},oldYaw,handling.config.halfWidth,handling.config.halfLength);
      const bounds=[{x:-200,z:0,hw:2,hd:202},{x:560,z:0,hw:2,hd:202},{x:180,z:-200,hw:380,hd:2},{x:180,z:200,hw:380,hd:2}];
      let contact=null,collider=null;
      for(const obstacle of [...this.obstacles,...bounds]){const wallShape=obstacleFootprint(obstacle),hit=footprintContact(shape,wallShape);if(hit){const before=footprintContact(oldShape,wallShape);if(!before||hit.depth>before.depth+1e-7){contact=hit;break;}}}
      if(!contact){
        const targets=[...this.cars.filter(other=>other!==c).map(other=>({kind:other.kind,mesh:other.mesh,angle:other.angle,speed:other.speed,car:other})),
          ...this.police.filter(p=>p.alive&&p.carMesh.visible).map(p=>({mesh:p.carMesh,angle:p.angle,speed:p.speed,officer:p})),
          ...this.buses.map(bus=>({kind:'bus',mesh:bus.mesh,angle:bus.motion.angle,speed:bus.motion.speed,bus})),
          ...this.services.map(service=>({mesh:service.mesh,angle:service.angle,speed:service.speed,service}))];
        for(const target of targets){const profile=VEHICLE_PROFILES[target.kind]||VEHICLE_PROFILES.sedan,otherShape=vehicleFootprint(target.mesh.position,target.angle,profile.halfWidth,profile.halfLength);const hit=footprintContact(shape,otherShape);if(hit){const before=footprintContact(oldShape,otherShape);if(!before||hit.depth>before.depth+1e-7){contact=hit;collider=target;break;}}}
      }
      if(contact){
        const v=collider?{x:Math.sin(collider.angle)*collider.speed,z:-Math.cos(collider.angle)*collider.speed}:{x:0,z:0};
        const result=collisionResponse({x:ps.vx,z:ps.vz},v,contact.normal);
        if(result.impact>8&&c.collisionCooldown===0){c.collisionCooldown=.8;this.damageVehicle(c,(result.impact-8)*3,false);if(collider?.car)this.damageVehicle(collider.car,(result.impact-8)*2,false);if(collider?.officer)this.damageVehicle({mesh:collider.mesh,owner:collider.officer},(result.impact-8)*2,false);if(result.impact>22)this.damagePlayer((result.impact-22)*2);}
        ps.x+=contact.normal.x*(contact.depth+.001);ps.z+=contact.normal.z*(contact.depth+.001);ps.vx=result.x;ps.vz=result.z;ps.speed=ps.vx*Math.sin(ps.yaw)-ps.vz*Math.cos(ps.yaw);if(result.impact>1)ps.yawRate*=.5;
        if(collider){const factor=Math.max(0,1-result.impact/30);if(collider.car)collider.car.speed*=factor;if(collider.officer){collider.officer.speed*=factor;if(collider.officer.driveNav)collider.officer.driveNav.speed=collider.officer.speed;}if(collider.bus)collider.bus.motion.speed*=factor;if(collider.service)collider.service.speed*=factor;}
      }
      const impactSpeed=Math.hypot(ps.vx,ps.vz),start={x:oldX,y:c.mesh.position.y,z:oldZ},end={x:ps.x,y:c.mesh.position.y,z:ps.z};
      if(impactSpeed>4)for(const person of [...this.people,...this.police]){
        if(!person.alive||!person.mesh.visible||c.pedestrianImpacts.has(person)||roomOf(person.mesh.position)!==roomOf(start))continue;
        if(sweptPedestrianImpact(start,end,ps.yaw,handling.config,person.mesh.position)&&!lineBlocked(this.obstacles,start,person.mesh.position)){
          c.pedestrianImpacts.set(person,.8);this.damagePerson(person,impactSpeed*8,start);this.witnessCrime(person.mesh.position,2);ps.vx*=.55;ps.vz*=.55;ps.speed*=.55;break;
        }
      }
      c.accumulator-=VEHICLE_STEP;
    }
    if(isWater(ps))c.flooded=true;c.mesh.position.x=ps.x;c.mesh.position.z=ps.z;c.angle=ps.yaw;c.speed=ps.speed;c.mesh.rotation.y=-ps.yaw;
    if(c.mesh.userData.frontWheels)for(const pivot of c.mesh.userData.frontWheels)pivot.rotation.y=-ps.wheelAngle;this.rotateWheels(c.mesh,c.speed*dt);
    const flats=Object.values(c.punctures||{}).filter(Boolean).length;ui['vehicle-status'].textContent=`${(VEHICLE_PROFILES[c.kind]||VEHICLE_PROFILES.sedan).label}${c.flooded?' · ДВИГАТЕЛЬ ЗАЛИТ':c.destroyed?' · УНИЧТОЖЕН':c.burning?' · ПОЖАР':flats?` · ПРОБИТО КОЛЁС: ${flats}`:c.health<(VEHICLE_PROFILES[c.kind]||VEHICLE_PROFILES.sedan).health*.35?' · ПОВРЕЖДЁН':''}`;
    ui.speed.textContent=Math.round(Math.abs(c.speed)*3.6);if(t-this.lastLook>2&&!this.mouse.right)this.yaw+=wrapAngle(c.angle-this.yaw)*(1-Math.exp(-dt*1.3));sound.engine(c.speed,t);if(c.police&&c.siren)sound.siren(t);
  }
  updateHelicopter(dt,t){
    const h=this.heli,throttle=(this.down('forward')?1:0)-(this.down('back')?1:0),turn=(this.down('right')?1:0)-(this.down('left')?1:0),lift=(this.down('jump')?1:0)-(this.down('crouch')?1:0);
    h.angle+=turn*dt*.9;h.speed=THREE.MathUtils.lerp(h.speed,throttle*24,Math.min(1,dt*1.3));h.verticalSpeed=THREE.MathUtils.lerp(h.verticalSpeed,lift*9,Math.min(1,dt*2));
    const nx=h.mesh.position.x+Math.sin(h.angle)*h.speed*dt,nz=h.mesh.position.z-Math.cos(h.angle)*h.speed*dt,oldY=h.mesh.position.y;let ny=clamp(oldY+h.verticalSpeed*dt,0,85);
    if(nx>-190&&nx<550&&nz>-190&&nz<190&&!this.blockedAtHeight(nx,nz,2,ny)){h.mesh.position.x=nx;h.mesh.position.z=nz;}else h.speed*=.5;
    const landing=helicopterLandingHeight(this.obstacles,h.mesh.position.x,h.mesh.position.z,oldY,ny);if(landing>ny){ny=landing;h.verticalSpeed=0;}h.mesh.position.y=ny;h.mesh.rotation.y=-h.angle;h.mesh.userData.rotor.rotation.y+=dt*18;ui.speed.textContent=Math.round(Math.abs(h.speed)*3.6);sound.engine(18,t);
    if(t-this.lastLook>2)this.yaw+=wrapAngle(h.angle-this.yaw)*(1-Math.exp(-dt));
  }
  blockedAtHeight(x,z,r,y){if(isInside({x,z}))return blocked(this.obstacles,x,z,r);return blocked(this.obstacles.filter(o=>(o.height??8)+.85>y+.1),x,z,r);}
  updatePlayer(dt,t){
    const forward=(this.down('forward')?1:0)-(this.down('back')?1:0),side=(this.down('right')?1:0)-(this.down('left')?1:0),moving=!!(forward||side),water=isWater(this.player.position);
    const beforeX=this.player.position.x,beforeZ=this.player.position.z;
    if(moving){this.seated=false;this.playerBusSeat=null;}const sprint=moving&&this.down('sprint')&&this.stamina>1&&!this.crouched&&!water&&!this.fall;
    if(moving){const v=new THREE.Vector3(Math.sin(this.yaw)*forward+Math.cos(this.yaw)*side,0,-Math.cos(this.yaw)*forward+Math.sin(this.yaw)*side).normalize(),speed=this.fall?(this.fall.deployed?6:3):water?3:this.crouched?2.4:sprint?9:5;
      const nx=this.player.position.x+v.x*speed*dt,nz=this.player.position.z+v.z*speed*dt;
      const crowd=(x,z)=>this.people.some(p=>p.alive&&p.mesh.visible&&Math.abs(p.mesh.position.y-this.player.position.y)<2&&distance(p.mesh.position,{x,z})<.65)||this.police.some(p=>p.alive&&p.mesh.visible&&Math.abs(p.mesh.position.y-this.player.position.y)<2&&distance(p.mesh.position,{x,z})<.7);
      if(!this.blockedAtHeight(nx,this.player.position.z,.45,this.player.position.y)&&((this.player.position.y>3)||!crowd(nx,this.player.position.z)))this.player.position.x=nx;
      if(!this.blockedAtHeight(this.player.position.x,nz,.45,this.player.position.y)&&((this.player.position.y>3)||!crowd(this.player.position.x,nz)))this.player.position.z=nz;
      this.player.rotation.y=Math.atan2(-v.x,-v.z);
    }
    const actualSpeed=dt>0?Math.hypot(this.player.position.x-beforeX,this.player.position.z-beforeZ)/dt:0;
    this.stamina=staminaStep(this.stamina,sprint&&actualSpeed>.1,dt);this.updateHud();if(actualSpeed>.1&&!water&&t-this.lastFootstep>(sprint?.3:.48)){sound.footstep();this.lastFootstep=t;}
    const pose=stepLocomotion(this.locomotion,{speed:actualSpeed,crouched:this.crouched,airborne:!!this.fall||this.jumpY>.1,water,direction:forward},dt);const u=this.player.userData;u.legs[0].rotation.x=pose.leftLeg;u.legs[1].rotation.x=pose.rightLeg;u.arms[0].rotation.x=pose.leftArm;u.arms[1].rotation.x=pose.rightArm;u.torso.rotation.x=pose.lean;
    const p=this.player.position,roof=isInside(p)?0:roofHeight(this.obstacles,p.x,p.z),surface=roof<=p.y+.1?roof:0;
    if(!this.fall&&this.groundY>surface+.5){this.fall={y:this.groundY+this.jumpY,velocity:this.jumpVelocity,deployed:false};this.jumpY=0;this.jumpVelocity=0;}
    if(this.fall){const result=stepFall(this.fall,dt,surface);p.y=this.fall.y;if(result.landed){this.groundY=surface;this.fall=null;this.parachute.visible=false;if(result.impact>12&&!water){this.damagePlayer(Math.min(100,(result.impact-12)*4));if(!this.playerDown)toast('Жёсткое приземление');}else toast(surface>0?'Приземление на крышу':'Приземление');}}
    else if(water){this.groundY=0;this.jumpY=0;this.jumpVelocity=0;p.y=-.75+Math.sin(t*3)*.08;}
    else{this.groundY=surface;const jump=jumpStep(this.jumpY,this.jumpVelocity,dt);this.jumpY=jump.y;this.jumpVelocity=jump.velocity;p.y=this.groundY+this.jumpY;}
    this.player.scale.y=this.seated?.72:this.crouched?.65:1;
  }
  junctionVehicles(){return [...this.cars.map(c=>({position:c.mesh.position,forward:{x:Math.sin(c.angle),z:-Math.cos(c.angle)}})),...this.buses.map(b=>({position:b.mesh.position,forward:{x:Math.sin(b.motion.angle),z:-Math.cos(b.motion.angle)}})),...this.services.map(s=>({position:s.mesh.position,forward:{x:Math.sin(s.angle||0),z:-Math.cos(s.angle||0)}}))];}
  updateTraffic(dt,t){
    const junction=this.junctionVehicles();
    for(const c of this.cars){if(!c.traffic||c===this.car)continue;if(c.destroyed||c.burning||c.flooded){c.speed=0;continue;}
      const pos=c.mesh.position,f={x:Math.sin(c.angle),z:-Math.cos(c.angle)};
      let gap=Math.min(signalStopDistance(pos,f,t),occupiedJunctionGap(pos,f,junction));
      const limit=(p,width,margin)=>{gap=Math.min(gap,obstacleGap(pos,f,p,width,margin));};
      if(!this.car&&!this.heli&&!isInside(this.player.position))limit(this.player.position,2.2,5);
      for(const other of this.cars)if(other!==c)limit(other.mesh.position,2.8,6);
      for(const p of [...this.people,...this.police])if(p.alive&&p.mesh.visible&&!isInside(p.mesh.position))limit(p.mesh.position,2.2,4);
      for(const bus of this.buses)limit(bus.mesh.position,3.2,8);
      for(const service of this.services)limit(service.mesh.position,2.8,6);
      const step=stepTrafficSpeed(c.speed,c.cruise*(c.tireDamaged?.55:1),dt,gap);c.speed=step.speed;
      c.mesh.position.x+=f.x*step.movement;c.mesh.position.z+=f.z*step.movement;this.rotateWheels(c.mesh,step.movement);
      if(c.trafficDistrict==='east'){
        const wrap=c.mesh.position.x>556?{x:404,z:c.mesh.position.z}:c.mesh.position.x<404?{x:556,z:c.mesh.position.z}:c.mesh.position.z>140?{x:c.mesh.position.x,z:-140}:c.mesh.position.z< -140?{x:c.mesh.position.x,z:140}:null;
        if(wrap){const occupied=this.cars.some(other=>other!==c&&distance(other.mesh.position,wrap)<9)||this.buses.some(b=>distance(b.mesh.position,wrap)<10)||this.people.some(p=>p.alive&&p.mesh.visible&&!isInside(p.mesh.position)&&distance(p.mesh.position,wrap)<5)||(!this.car&&!this.heli&&distance(this.player.position,wrap)<7);if(!occupied){c.mesh.position.x=wrap.x;c.mesh.position.z=wrap.z;}else{c.mesh.position.x=clamp(c.mesh.position.x,404,556);c.mesh.position.z=clamp(c.mesh.position.z,-140,140);c.speed=0;}}
      }else{const wrap=c.mesh.position.x>195?{x:-195,z:c.mesh.position.z}:c.mesh.position.x< -195?{x:195,z:c.mesh.position.z}:c.mesh.position.z>195?{x:c.mesh.position.x,z:-195}:c.mesh.position.z< -195?{x:c.mesh.position.x,z:195}:null;if(wrap){const occupied=this.cars.some(other=>other!==c&&distance(other.mesh.position,wrap)<9)||this.buses.some(b=>distance(b.mesh.position,wrap)<10)||this.people.some(p=>p.alive&&p.mesh.visible&&!isInside(p.mesh.position)&&distance(p.mesh.position,wrap)<5)||(!this.car&&!this.heli&&distance(this.player.position,wrap)<7);if(!occupied){c.mesh.position.x=wrap.x;c.mesh.position.z=wrap.z;}else{c.mesh.position.x=clamp(c.mesh.position.x,-195,195);c.mesh.position.z=clamp(c.mesh.position.z,-195,195);c.speed=0;}}}
    }
  }
  updateBuses(dt,t=0){const junction=this.junctionVehicles();for(const bus of this.buses){
    const wasOpen=bus.motion.doorsOpen,next=bus.route[bus.motion.target],dx=next.x-bus.motion.x,dz=next.z-bus.motion.z,len=Math.hypot(dx,dz)||1,f={x:dx/len,z:dz/len},pos=bus.mesh.position;
    let gap=Math.min(signalStopDistance(pos,f,t,11),occupiedJunctionGap(pos,f,junction,11));
    const limit=(p,width,margin)=>{gap=Math.min(gap,obstacleGap(pos,f,p,width,margin));};
    for(const c of this.cars)limit(c.mesh.position,3.2,9);
    for(const other of this.buses)if(other!==bus)limit(other.mesh.position,3.5,10);
    for(const p of [...this.people,...this.police])if(p.alive&&p.mesh.visible&&!isInside(p.mesh.position))limit(p.mesh.position,3,6);
    for(const service of this.services)limit(service.mesh.position,3.2,9);
    if(!this.car&&!this.heli&&!isInside(this.player.position))limit(this.player.position,3,6);
    const oldX=bus.motion.x,oldZ=bus.motion.z;stepBus(bus.motion,bus.route,dt,false,gap);this.rotateWheels(bus.mesh,Math.hypot(bus.motion.x-oldX,bus.motion.z-oldZ));bus.mesh.position.set(bus.motion.x,0,bus.motion.z);bus.mesh.rotation.y=-bus.motion.angle;bus.mesh.userData.doors.position.z=1.9+.9*(bus.motion.doorProgress??(bus.motion.doorsOpen?1:0));
    if(!wasOpen&&bus.motion.doorsOpen){this.busStopPassengers(bus);bus.approachAnnounced=null;if(this.busRide===bus){const stop=(bus.motion.target+bus.route.length-1)%bus.route.length;toast(`Маршрут ${bus.index+1}: ${busStopName(bus.index,stop)} · остановка`);sound.click();}}
    this.assignBusBoarder(bus);
    if(this.busRide===bus){const nextStop=nextBusStop(bus.route,bus.motion.target),next=busStopName(bus.index,nextStop),near=distanceToNextStop(bus.motion,bus.route);if(!bus.motion.dwell&&near<55&&bus.approachAnnounced!==nextStop){bus.approachAnnounced=nextStop;toast(`Следующая остановка: ${next}`);sound.click();}show($('bus-status'));$('bus-route-label').textContent=`МАРШРУТ ${bus.index+1}`;$('bus-next-stop').textContent=bus.motion.doorsOpen?`ОСТАНОВКА · ${busStopName(bus.index,(bus.motion.target+bus.route.length-1)%bus.route.length)}`:`ДАЛЕЕ · ${next}`;const fare=this.busFare?.paid?'билет оплачен':this.busFare?.reported?'вызвана полиция':'билет не оплачен';$('bus-detail').textContent=bus.motion.doorsOpen?`Двери открыты · ${Math.ceil(bus.motion.dwell)} с · ${fare}`:`${bus.motion.dwell>0?(bus.motion.dwell>18.5?'Двери открываются':'Двери закрываются'):`${Math.round(near)} м до остановки`} · ${fare}`;}}
    if(this.busRide&&this.busFare){const conductor=this.people.find(p=>p.conductor&&p.ownerBus===this.busRide&&p.alive&&!p.knockdown&&p.panic<=0&&p.mesh.visible&&distance(p.mesh.position,this.player.position)<3&&!lineBlocked(this.obstacles,p.mesh.position,this.player.position));const event=stepFare(this.busFare,dt,!!conductor);if(event==='warn')toast('Кондуктор: оплатите $10 · E рядом со мной');else if(event==='report'){if(!this.wanted)this.reportCrime(1);toast('Кондуктор сообщил о неоплаченном проезде');}}
    if(!this.busRide)show($('bus-status'),false);
  }
  updatePeople(dt,t,trafficTime=t){
    const target=this.car?.mesh.position||this.heli?.mesh.position||this.player.position;
    for(const p of this.people){if(p===this.companion&&this.companionCar)continue;if(!p.alive){p.corpseTime=p.serviceAssigned?Math.max(120,p.corpseTime):p.corpseTime-dt;p.bodyAge=(p.bodyAge||0)+dt;this.updateRagdoll(p,dt);continue;}decayRecentImpact(p,dt);if(p.knockdown){this.updatePersonKnockdown(p,dt);continue;}p.knockdownCooldown=Math.max(0,(p.knockdownCooldown||0)-dt);if((p.boardingBus||p.commuteState)&&p.hitReaction>0){this.updateHitReaction(p,dt);continue;}if(this.updateCommuter(p,dt))continue;if(p.busPassenger&&p.ownerBus!==this.busRide&&p.panic<=0)continue;this.updateHitReaction(p,dt);
      const beforeX=p.mesh.position.x,beforeZ=p.mesh.position.z;try{
      if(p.hitReaction>0)continue;
      if(!this.playerDown&&!this.car&&!this.heli&&!this.hiding&&Math.abs(p.mesh.position.y-target.y)<3&&this.weapon>0&&distance(p.mesh.position,target)<15&&!lineBlocked(this.obstacles,p.mesh.position,target))p.panic=Math.max(p.panic,5);
      p.reportCooldown=Math.max(0,p.reportCooldown-dt);if(this.wanted>0)interruptWitnessCall(p);const reportLocation=p.callLocation;const report=stepWitnessCall(p,dt);if(report){this.reportCrime(report,reportLocation);for(const other of this.people)interruptWitnessCall(other);}
      if(p.panic>0){p.panic-=dt;for(const other of this.people){if(other!==p&&other.alive&&other.mesh.visible&&other.panic<=0&&Math.abs(other.mesh.position.y-p.mesh.position.y)<3&&distance(other.mesh.position,p.mesh.position)<4&&!lineBlocked(this.obstacles,other.mesh.position,p.mesh.position))other.panic=8;}}
      const corpse=this.people.find(q=>!q.alive&&q.mesh.visible&&!p.seenBodies.has(q)&&Math.abs(q.mesh.position.y-p.mesh.position.y)<3&&distance(q.mesh.position,p.mesh.position)<12&&!lineBlocked(this.obstacles,p.mesh.position,q.mesh.position));if(corpse){p.seenBodies.add(corpse);p.panic=20;if(!this.wanted)beginWitnessCall(p,2,rand(2,5),corpse.mesh.position);}
      if(p===this.socialActivity?.guest&&p.panic<=0&&!p.anger)continue;
      if(p===this.companion&&this.companionFollowing&&!this.car&&!this.heli&&roomOf(p.mesh.position)===roomOf(target)&&p.panic<=0&&!p.anger){const dist=distance(p.mesh.position,target);if(dist>3){let next=target;const room=roomOf(target);if(p.route?.length||lineBlocked(this.obstacles,p.mesh.position,target)){const changed=!p.routeGoal||distance(p.routeGoal,target)>6;p.routeTimer=Math.max(0,(p.routeTimer||0)-dt);if(changed||(!p.route?.length&&p.routeTimer===0)){p.route=findFootRoute(p.mesh.position,target,(x,z)=>roomOf({x,z})!==room||blocked(this.obstacles,x,z,.45)||(room==='outside'&&isWater({x,z})),interiorGrid(room)||undefined);p.routeGoal={x:target.x,z:target.z};p.routeTimer=2;}while(p.route?.length&&distance(p.mesh.position,p.route[0])<.01)p.route.shift();next=p.route?.[0]||target;}const d=new THREE.Vector3(next.x-p.mesh.position.x,0,next.z-p.mesh.position.z);this.moveCop(p,d,dt,Math.min(4.5,d.length()/Math.max(dt,.001)));}continue;}
      if(p.busPassenger&&p.panic>0){p.meleeSwing=null;if(p.sitting){p.sitting=false;p.mesh.position.y=0;}const exit=new THREE.Vector3(1200,0,10).sub(p.mesh.position);if(exit.length()<1.5){if(p.ownerBus?.motion.doorsOpen)this.evacuateBusPassenger(p,p.ownerBus);}else{this.moveCop(p,exit,dt,Math.min(4,exit.length()/Math.max(dt,.001)));}continue;}
      if(p.sitting&&p.panic<=0&&!p.anger)continue;if(p.sitting){p.sitting=false;p.mesh.position.y=0;}
      if(p.conductor&&p.panic<=0&&!p.anger){if(p.ownerBus===this.busRide&&this.busFare&&!this.busFare.paid&&!this.busFare.reported&&roomOf(target)==='bus'){const d=new THREE.Vector3(target.x-p.mesh.position.x,0,target.z-p.mesh.position.z),len=d.length();if(len>2.2)this.moveCop(p,d,dt,Math.min(2.3,(len-2.2)/Math.max(dt,.001)));}continue;}
      if(p.sunbathing&&p.panic<=0&&!p.anger)continue;if(p.sunbathing){p.sunbathing=false;p.mesh.rotation.z=0;p.mesh.position.y=0;}if(p.leader?.alive&&p.panic<=0&&distance(p.mesh.position,p.leader.mesh.position)>3){const d=p.leader.mesh.position.clone().sub(p.mesh.position);p.angle=Math.atan2(d.x,-d.z);}
      p.timer-=dt;if(p.timer<=0){if(p.sidewalk)p.sidewalk.dir*=-1;else p.angle+=rand(-1.5,1.5);p.timer=rand(6,15);}if(p.sidewalk&&p.panic<=0&&!p.anger){p.angle=p.sidewalk.vertical?(p.sidewalk.dir>0?Math.PI:0):(p.sidewalk.dir>0?Math.PI/2:-Math.PI/2);}if(p.panic>0&&distance(p.mesh.position,target)<25){const d=p.mesh.position.clone().sub(target);p.angle=Math.atan2(d.x,-d.z);}
      let chaseLimit=Infinity;
      if(p.anger>0){p.anger=Math.max(0,p.anger-dt);p.attackCooldown=Math.max(0,p.attackCooldown-dt);const room=roomOf(p.mesh.position),canEngage=p.mesh.visible&&!this.playerDown&&!this.car&&!this.heli&&!this.hiding&&room===roomOf(target)&&Math.abs(p.mesh.position.y-target.y)<2.5;
        if(canEngage){const d=target.clone().sub(p.mesh.position),visible=!lineBlocked(this.obstacles,p.mesh.position,target);
          if(p.meleeSwing){
            const swing=p.meleeSwing,{impact,finished}=stepMeleeSwing(swing,dt);chaseLimit=0;p.angle=swing.yaw;
            if(impact){const forward={x:Math.sin(swing.yaw),z:-Math.cos(swing.yaw)},player={mesh:this.player};
              if(Math.abs(p.mesh.position.y-target.y)<1.5&&selectMeleeTarget(p.mesh.position,forward,[player],2,(a,b)=>this.meleeBlocked(a,b,1,this.crouched?.85:this.seated?.95:1.1)))this.damagePlayer(8,p.mesh.position);
            }
            if(finished)p.meleeSwing=null;
          }else if(d.length()<2&&visible&&p.attackCooldown<=0&&!this.meleeBlocked(p.mesh.position,target,1,this.crouched?.85:this.seated?.95:1.1)){
            p.angle=Math.atan2(d.x,-d.z);p.meleeSwing=createHostileSwing(p.angle,p.mesh.position);p.attackCooldown=1.4;chaseLimit=0;
          }else{
            let next=target;if(!visible||p.angerRoute?.length){const changed=!p.angerGoal||distance(p.angerGoal,target)>6;p.angerRetry=Math.max(0,(p.angerRetry||0)-dt);if(changed||(!p.angerRoute?.length&&p.angerRetry===0)){p.angerRoute=findFootRoute(p.mesh.position,target,(x,z)=>roomOf({x,z})!==room||blocked(this.obstacles,x,z,.45)||(room==='outside'&&isWater({x,z})),interiorGrid(room)||undefined);p.angerGoal={x:target.x,z:target.z};p.angerRetry=2;}while(p.angerRoute?.length&&distance(p.mesh.position,p.angerRoute[0])<.25)p.angerRoute.shift();next=p.angerRoute?.[0]||target;}
            const dx=next.x-p.mesh.position.x,dz=next.z-p.mesh.position.z;p.angle=Math.atan2(dx,-dz);chaseLimit=Math.hypot(dx,dz);
          }
        }else{p.angerRoute=null;p.angerGoal=null;p.meleeSwing=null;}
      }else p.meleeSwing=null;
      let speed=(p.panic>0||p.anger>0)?4:(p.sidewalk?PEDESTRIAN_SPEED:1.5),travel=Math.min(speed*dt,chaseLimit);if(p.sidewalk&&p.panic<=0&&!p.anger){const coordinate=p.sidewalk.vertical?p.mesh.position.z:p.mesh.position.x;travel=pedestrianDistance(coordinate,p.sidewalk.dir,travel,pedestrianMayEnter(p.sidewalk.vertical,trafficTime));const min=p.sidewalk.min??-192,max=p.sidewalk.max??192;if((coordinate>max&&p.sidewalk.dir>0)||(coordinate<min&&p.sidewalk.dir<0)){p.sidewalk.dir*=-1;travel=0;}}const nx=p.mesh.position.x+Math.sin(p.angle)*travel,nz=p.mesh.position.z-Math.cos(p.angle)*travel;
      const hitPlayer=!this.car&&!this.heli&&!this.hiding&&Math.abs(p.mesh.position.y-this.player.position.y)<2&&distance({x:nx,z:nz},this.player.position)<.7;const hitCrowd=this.people.some(other=>other!==p&&other.alive&&other.mesh.visible&&Math.abs(other.mesh.position.y-p.mesh.position.y)<2&&distance(other.mesh.position,{x:nx,z:nz})<.65);
      if(!this.pedestrianBlocked(p.mesh.position,nx,nz)&&!hitPlayer&&!hitCrowd){p.mesh.position.x=nx;p.mesh.position.z=nz;}else p.angle+=Math.PI*.7;
      if(p.swimmer)p.mesh.position.y=isWater(p.mesh.position)?-.75+Math.sin(t*3)*.08:0;p.mesh.rotation.y=-p.angle;
      }finally{if(p.alive&&p.mesh.visible&&!p.sitting&&!p.sunbathing){const travelled=Math.hypot(p.mesh.position.x-beforeX,p.mesh.position.z-beforeZ);const speed=dt>0&&travelled<=12*dt+.1?travelled/dt:0;p.locomotion ||= createLocomotion();const pose=stepLocomotion(p.locomotion,{speed,water:!!p.swimmer&&isWater(p.mesh.position),running:p.panic>0||p.anger>0},dt);const u=p.mesh.userData;u.legs[0].rotation.x=pose.leftLeg;u.legs[1].rotation.x=pose.rightLeg;u.arms[0].rotation.x=pose.leftArm;u.arms[1].rotation.x=pose.rightArm;u.torso.rotation.x=pose.lean;if(p.meleeSwing){p.mesh.rotation.y=-p.meleeSwing.yaw;u.arms[1].rotation.x+=1.3*meleeSwingPose(p.meleeSwing);}}}
    }
    for(const p of this.people.filter(person=>!person.alive&&person.corpseTime<=0)){this.scene.remove(p.mesh);}this.people=this.people.filter(person=>person.alive||person.corpseTime>0);
  }
  updateHitReaction(person,dt){if(!person.hitReaction)return;person.hitReaction=Math.max(0,person.hitReaction-dt);person.mesh.userData.torso.rotation.z=hitReactionAngle(person.hitReaction,person.hitDirection||1);}
  updateRagdoll(person,dt){if(!person.ragdoll?.active)return;stepRagdoll(person.ragdoll,dt,(x,z,y)=>this.blockedAtHeight(x,z,.1,y),(x,z,previousY)=>{if(isInside({x,z}))return 0;const roof=roofHeight(this.obstacles,x,z);return roof>0&&previousY>=roof+.1?roof:0;});drawRagdoll(person.mesh,person.ragdollVisual,person.ragdoll.points);}
  exteriorPosition(location,body=null){if(!isInside(location))return location;const bus=body?.bodyBus||this.busRide;return interiorPortal(roomOf(location),bus?.mesh.position)?.outside||null;}
  callService(type,body=null){
    const location=body?.mesh.position||this.car?.mesh.position||this.heli?.mesh.position||this.player.position,target=this.exteriorPosition(location,body);if(!target||(type==='medical'&&!body&&!isInside(location)&&location.y>=3)){toast('Служба не может определить доступный адрес');return false;}
    const spawn={x:target.x>=400?clamp(Math.round((target.x+45)/45)*45,405,540):clamp(Math.round((target.x+90)/45)*45,-180,180),z:clamp(Math.round((target.z+90)/45)*45,-180,180)};
    const mesh=makeEmergencyVehicle(type);mesh.position.set(spawn.x,0,spawn.z);mesh.userData.driver.visible=true;this.scene.add(mesh);
    const medic=makePerson(type==='medical'?0x7bc7ca:type==='fire'?0xe6bb63:0x273f6a,0x303d50);medic.visible=false;this.scene.add(medic);
    if(body)body.serviceAssigned=true;this.services.push({type,mesh,medic,body,goal:{x:target.x,z:target.z},patientGoal:type==='medical'&&!body?{x:location.x,y:location.y??0,z:location.z}:null,patientBus:roomOf(location)==='bus'?this.busRide:null,state:'arriving',speed:0,angle:0,wait:0,load:0});toast('Служба 911 направлена к месту');return true;
  }
  // Walk between the street and the original call location without teleporting to the patient.
  moveMedicalResponder(s, destination, dt, t){
    const from=roomOf(s.medic.position),to=roomOf(destination),bus=s.patientBus;
    let portal=null,transition=null,goal=destination;
    if(from!==to){
      const room=from==='outside'?to:from;
      if(room==='bus'&&(!bus||!this.buses.includes(bus)))return 'failed';
      portal=interiorPortal(room,bus?.mesh.position);if(!portal)return 'failed';
      transition=from==='outside'?'enter':'exit';goal=transition==='enter'?portal.outside:portal.inside;
    }
    const len=distance(goal,s.medic.position);
    if(len<(transition?2.8:2)){
      if(!transition)return 'arrived';
      if((from==='bus'||to==='bus')&&!bus.motion.doorsOpen){s.portalWait=(s.portalWait||0)+dt;return s.portalWait>90?'failed':'moving';}
      const next=transition==='enter'?portal.inside:portal.outside;s.medic.position.set(next.x,0,next.z);s.footRoute=null;s.footGoal=null;s.wait=0;s.portalWait=0;return 'moving';
    }
    let next=goal;
    if(s.footRoute?.length||lineBlocked(this.obstacles,s.medic.position,goal)){
      const changed=!s.footGoal||distance(s.footGoal,goal)>5;s.footRetry=Math.max(0,(s.footRetry||0)-dt);
      if(changed||(!s.footRoute?.length&&s.footRetry===0)){
        s.footRoute=findFootRoute(s.medic.position,goal,(x,z)=>roomOf({x,z})!==from||blocked(this.obstacles,x,z,.4)||(from==='outside'&&isWater({x,z})),interiorGrid(from)||undefined);
        s.footGoal={x:goal.x,z:goal.z};s.footRetry=1.5;
      }
      while(s.footRoute?.length&&distance(s.medic.position,s.footRoute[0])<.01)s.footRoute.shift();next=s.footRoute?.[0]||goal;
    }
    const direction=new THREE.Vector3(next.x-s.medic.position.x,0,next.z-s.medic.position.z),before=s.medic.position.clone();
    this.moveCop({mesh:s.medic},direction,dt,Math.min(3,direction.length()/Math.max(dt,.001)));animatePerson(s.medic,t*7,.8);
    s.wait=distance(before,s.medic.position)>.001?0:s.wait+dt;
    return s.wait>12?'failed':'moving';
  }
  updateServices(dt,t){
    const bodies=()=>[...this.people,...this.police].filter(p=>!p.alive);const eligible=p=>!p.serviceAssigned&&p.bodyAge>=60&&(roomOf(p.mesh.position)!=='outside'||p.mesh.position.y<3)&&(roomOf(p.mesh.position)!=='bus'||!!p.bodyBus&&this.buses.includes(p.bodyBus));const waiting=bodies().filter(eligible);
    if(waiting.length){const available=this.services.filter(s=>s.type==='medical'&&s.body&&['arriving','to-body','to-car'].includes(s.state)).reduce((sum,s)=>sum+Math.max(0,2-s.load),0);const needed=Math.ceil(Math.max(0,waiting.length-available)/3);for(let i=0;i<needed;i++)this.callService('medical',waiting[i*3]);}
    for(const s of this.services){
      if(s.state==='arriving'||s.state==='leaving'){
        const patientBus=s.type==='medical'&&!s.body&&s.patientGoal&&roomOf(s.patientGoal)==='bus'?s.patientBus:null;if(s.state==='arriving'&&patientBus&&!this.buses.includes(patientBus)){s.state='done';continue;}const target=s.state==='leaving'?{x:-180,z:-180}:s.body?this.exteriorPosition(s.body.mesh.position,s.body):patientBus?patientBus.mesh.position:s.goal;if(!target){if(s.body)s.body.serviceAssigned=false;s.state='done';continue;}if(s.state==='arriving')sound.siren(t);const targetBus=s.body&&roomOf(s.body.mesh.position)==='bus'?s.body.bodyBus:patientBus;if(s.state==='arriving'&&s.type==='medical'&&targetBus&&!targetBus.motion.doorsOpen&&distance(s.mesh.position,target)<9){s.speed=0;s.stalled=0;continue;}
        const moved=stepRoadVehicle(s,target,dt,(x,z)=>blocked(this.obstacles,x,z,1.5)||isWater({x,z}),9);s.stalled=moved?0:(s.stalled||0)+dt;
        if(s.stalled>30){if(s.body)s.body.serviceAssigned=false;s.state='done';continue;}
        if(distance(s.mesh.position,target)<9){if(s.state==='arriving'&&s.type==='medical'&&targetBus&&!targetBus.motion.doorsOpen){s.speed=0;s.stalled=0;continue;}if(s.state==='leaving')s.state='done';else if(s.type==='medical'&&s.body){if(roomOf(s.body.mesh.position)==='bus'&&!s.body.bodyBus.motion.doorsOpen){s.stalled=0;continue;}s.state='to-body';s.medic.position.copy(s.mesh.position);s.medic.visible=true;}else if(s.type==='medical'&&!s.body){s.state='to-patient';s.wait=0;s.medic.position.copy(s.mesh.position);s.medic.visible=true;toast('Скорая прибыла: медик идёт на вызов');}else if(s.type==='fire'&&this.cars.some(car=>car.burning&&roomOf(car.mesh.position)==='outside'&&Math.abs(car.mesh.position.y-s.mesh.position.y)<3&&distance(car.mesh.position,s.mesh.position)<15&&!lineBlocked(this.obstacles,s.mesh.position,car.mesh.position))){s.state='extinguishing';s.wait=6;s.medic.visible=true;s.medic.position.copy(s.mesh.position).add(new THREE.Vector3(2,0,0));s.fire=this.cars.find(car=>car.burning&&roomOf(car.mesh.position)==='outside'&&Math.abs(car.mesh.position.y-s.mesh.position.y)<3&&distance(car.mesh.position,s.mesh.position)<15&&!lineBlocked(this.obstacles,s.medic.position,car.mesh.position));if(!s.fire){s.medic.visible=false;s.state='waiting';s.wait=8;}else{const points=[s.medic.position.clone().add(new THREE.Vector3(0,1.5,0)),s.fire.mesh.position.clone().add(new THREE.Vector3(0,1,0))];s.spray=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0x8ae7ff}));this.scene.add(s.spray);}}else{s.state='waiting';s.wait=8;if(s.type==='police'){s.medic.position.copy(s.mesh.position).add(new THREE.Vector3(2,0,0));s.medic.visible=true;toast('Полиция прибыла на вызов');}}}
      }else if(s.state==='to-patient'||s.state==='return-patient'){
        const going=s.state==='to-patient',result=this.moveMedicalResponder(s,going?s.patientGoal:s.mesh.position,dt,t);
        if(result==='failed'){s.medic.visible=false;s.state='leaving';}
        else if(result==='arrived'){
          if(going){s.state='treating';s.careWait=15;s.treatmentTime=0;toast('Медик на месте: подойдите для помощи');}
          else{s.medic.visible=false;s.state='leaving';}
        }
      }else if(s.state==='treating'){
        s.careWait-=dt;const patient=this.player.position;
        const available=!this.playerDown&&!this.car&&!this.heli&&!this.hiding&&roomOf(patient)===roomOf(s.medic.position)&&
          (roomOf(patient)!=='bus'||this.busRide===s.patientBus)&&Math.abs(patient.y-s.medic.position.y)<3&&distance(patient,s.medic.position)<3&&!lineBlocked(this.obstacles,s.medic.position,patient);
        if(available)s.treatmentTime+=dt;else s.treatmentTime=0;
        if(s.treatmentTime>=5){this.health=Math.min(100,this.health+50);this.updateHud();toast('Медик оказал помощь');s.state='return-patient';s.footRoute=null;s.footGoal=null;s.wait=0;}
        else if(s.careWait<=0){s.state='return-patient';s.footRoute=null;s.footGoal=null;s.wait=0;}
      }
      else if(s.state==='extinguishing'){const fire=s.fire,reachable=fire&&this.cars.includes(fire)&&fire.burning&&roomOf(fire.mesh.position)==='outside'&&Math.abs(fire.mesh.position.y-s.medic.position.y)<3&&distance(fire.mesh.position,s.medic.position)<15&&!lineBlocked(this.obstacles,s.medic.position,fire.mesh.position);if(reachable){s.wait-=dt;animatePerson(s.medic,t*4,.2);const pos=s.spray.geometry.attributes.position;pos.setXYZ(1,fire.mesh.position.x,fire.mesh.position.y+1,fire.mesh.position.z);pos.needsUpdate=true;}if(!reachable||s.wait<=0){if(reachable&&s.wait<=0){fire.burning=false;if(fire.health<=0)fire.destroyed=true;if(fire.flames){fire.mesh.remove(fire.flames);fire.flames=null;}}s.medic.visible=false;if(s.spray){this.scene.remove(s.spray);s.spray.geometry.dispose();s.spray.material.dispose();s.spray=null;}s.fire=null;s.state='leaving';}}
      else if(s.state==='waiting'){s.wait-=dt;if(s.wait<=0){s.medic.visible=false;s.state='leaving';}}
      else if(s.state==='to-body'||s.state==='to-car'){
        if(!s.body||s.body.alive||!bodies().includes(s.body)){s.state='leaving';s.medic.visible=false;continue;}
        const carrying=s.state==='to-car',medicRoom=roomOf(s.medic.position),bodyRoom=roomOf(s.body.mesh.position);
        let portal=null,transition=null,goal;
        if(medicRoom!=='outside'&&(carrying||medicRoom!==bodyRoom)){
          portal=interiorPortal(medicRoom,s.body.bodyBus?.mesh.position);transition='exit';goal=portal?.inside;
        }else if(!carrying&&medicRoom==='outside'&&bodyRoom!=='outside'){
          portal=interiorPortal(bodyRoom,s.body.bodyBus?.mesh.position);transition='enter';goal=portal?.outside;
        }else goal=carrying?s.mesh.position:s.body.mesh.position;
        if(!goal){s.body.serviceAssigned=false;s.medic.visible=false;s.state='leaving';continue;}
        const len=distance(goal,s.medic.position);
        if(len<(transition?2.8:2)){
          if(transition){if(((bodyRoom==='bus'&&transition==='enter')||(medicRoom==='bus'&&transition==='exit'))&&!s.body.bodyBus.motion.doorsOpen)continue;const destination=transition==='enter'?portal.inside:portal.outside;s.medic.position.set(destination.x,0,destination.z);if(carrying){s.body.mesh.position.set(destination.x,.8,destination.z);if(medicRoom==='bus'&&transition==='exit'){s.body.busPassenger=false;s.body.ownerBus=null;s.body.bodyBus=null;s.body.mesh.visible=true;}}s.footRoute=null;s.footGoal=null;s.wait=0;continue;}
          if(!carrying){s.state='to-car';s.footRoute=null;s.footGoal=null;}
          else{this.scene.remove(s.body.mesh);if(s.body.carMesh)this.scene.remove(s.body.carMesh);this.people=this.people.filter(p=>p!==s.body);this.police=this.police.filter(p=>p!==s.body);s.load++;s.body=bodies().filter(eligible).sort((a,b)=>distance(this.exteriorPosition(a.mesh.position,a)||a.mesh.position,s.mesh.position)-distance(this.exteriorPosition(b.mesh.position,b)||b.mesh.position,s.mesh.position))[0];if(s.body&&s.load<3){s.body.serviceAssigned=true;s.state='to-body';s.footRoute=null;s.footGoal=null;}else{s.medic.visible=false;s.state='leaving';}}
        }else{
          let next=goal;if(s.footRoute?.length||lineBlocked(this.obstacles,s.medic.position,goal)){const changed=!s.footGoal||distance(s.footGoal,goal)>5;s.footRetry=Math.max(0,(s.footRetry||0)-dt);if(changed||(!s.footRoute?.length&&s.footRetry===0)){const grid=interiorGrid(medicRoom)||undefined;s.footRoute=findFootRoute(s.medic.position,goal,(x,z)=>roomOf({x,z})!==medicRoom||blocked(this.obstacles,x,z,.4)||(medicRoom==='outside'&&isWater({x,z})),grid);s.footGoal={x:goal.x,z:goal.z};s.footRetry=1.5;}while(s.footRoute?.length&&distance(s.medic.position,s.footRoute[0])<.01)s.footRoute.shift();next=s.footRoute?.[0]||goal;}
          const direction=new THREE.Vector3(next.x-s.medic.position.x,0,next.z-s.medic.position.z),before=s.medic.position.clone();this.moveCop({mesh:s.medic},direction,dt,Math.min(3,direction.length()/Math.max(dt,.001)));if(distance(before,s.medic.position)>.001)s.wait=0;else{s.wait+=dt;if(s.wait>12){s.body.serviceAssigned=false;s.medic.visible=false;s.state='leaving';}}animatePerson(s.medic,t*7,.8);if(carrying){s.body.mesh.position.set(s.medic.position.x,.8,s.medic.position.z);s.body.corpseTime=120;}
        }
      }
    }
    for(const s of this.services.filter(s=>s.state==='done'))this.scene.remove(s.mesh,s.medic);this.services=this.services.filter(s=>s.state!=='done');
    $('phone-clock').textContent=`${String(Math.floor(this.dayTime*24)).padStart(2,'0')}:${String(Math.floor((this.dayTime*24%1)*60)).padStart(2,'0')}`;
  }
  updateDogs(dt){for(const dog of this.dogs){const target=dog.owner.mesh.position,d=target.clone().sub(dog.mesh.position);d.y=0;const len=d.length();if(len>2&&dog.owner.alive){d.normalize();dog.mesh.position.addScaledVector(d,Math.min(len-1.5,dt*3));dog.mesh.rotation.y=Math.atan2(-d.x,-d.z);}}}
  spawnPolice(pos){const outside=this.exteriorPosition(pos,{bodyBus:this.lastPoliceBus})||pos;const spawn={x:outside.x>=400?clamp(Math.round((outside.x+rand(-45,45))/45)*45+3,408,543):clamp(Math.round((outside.x+rand(-45,45))/45)*45+3,-183,183),z:clamp(Math.round((outside.z+rand(-45,45))/45)*45+3,-183,183)};
    const mesh=makePerson(this.wanted>=5?0x18202b:0x273f6a,0x283a53),carMesh=makeCar(0xe7e8e7,true);carMesh.userData.driver.visible=true;mesh.position.set(spawn.x,0,spawn.z);carMesh.position.copy(mesh.position);mesh.visible=false;carMesh.visible=true;this.scene.add(mesh,carMesh);this.police.push({mesh,carMesh,alive:true,health:this.wanted>=5?240:140,driving:true,angle:0,speed:0,attackCooldown:rand(.5,2),searchSlot:this.police.length});}
  updatePolice(dt,t){
    this.crimeEscalationTimer=Math.max(0,this.crimeEscalationTimer-dt);
    if(this.alarm>0){this.alarm-=dt;if(this.alarm<=0){this.reportCrime(3,this.alarmLocation);this.alarmLocation=null;}}
    const actualTarget=this.car?.mesh.position||this.heli?.mesh.position||this.player.position;
    let seen=false;
    if(this.wanted>0){
      seen=this.police.some(p=>!p.knockdown&&this.policeSees(p,actualTarget));
      if(seen)this.rememberPoliceLocation(actualTarget,!!this.car);
      this.crimeTimer=stepSearchTimer(this.crimeTimer,dt,seen);
      this.dispatchDelay=Math.max(0,this.dispatchDelay-dt);this.policeTimer-=dt;
      if(this.crimeTimer<=0){this.wanted=0;this.lastPoliceSighting=null;this.lastPoliceBus=null;this.lastPoliceInCar=false;this.updateHud();toast('Розыск прекращён');}
      else{if(this.dispatchDelay===0&&this.policeTimer<=0&&this.police.filter(p=>p.alive).length<Math.min(this.wanted+1,5)){this.spawnPolice(this.lastPoliceSighting||actualTarget);this.policeTimer=8;}if(this.police.some(p=>p.alive))sound.siren(t);const seconds=Math.ceil(this.crimeTimer);ui['wanted-status'].textContent=seen?'ВАС ВИДЯТ':`ПОИСК · ${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;}
    }
    const target=this.lastPoliceSighting||actualTarget;
    if(!this.wanted&&this.police.length){for(const p of this.police.filter(p=>p.alive)){this.scene.remove(p.mesh,p.carMesh);}this.police=this.police.filter(p=>!p.alive);}
    let closeOfficer=false;for(const p of this.police){if(!p.alive){p.corpseTime=p.serviceAssigned?Math.max(120,p.corpseTime):p.corpseTime-dt;p.bodyAge=(p.bodyAge||0)+dt;this.updateRagdoll(p,dt);continue;}decayRecentImpact(p,dt);if(p.knockdown){this.updatePersonKnockdown(p,dt);continue;}p.knockdownCooldown=Math.max(0,(p.knockdownCooldown||0)-dt);this.updateHitReaction(p,dt);if(p.hitReaction>0&&!p.driving){animatePerson(p.mesh,0,0);continue;}
      if(p.driving){const roadTarget=this.exteriorPosition(target,{bodyBus:this.lastPoliceBus})||p.carMesh.position,len=distance(p.carMesh.position,roadTarget);if((!this.lastPoliceInCar&&len<12)||len<5){p.driving=false;p.carMesh.userData.driver.visible=false;p.mesh.visible=true;p.mesh.position.copy(p.carMesh.position);p.mesh.position.x+=2;continue;}
        p.driveNav||={mesh:p.carMesh,angle:p.angle,speed:p.speed};p.driveNav.mesh=p.carMesh;const moved=stepRoadVehicle(p.driveNav,roadTarget,dt,(x,z)=>blocked(this.obstacles,x,z,1.5)||isWater({x,z}),p.tireDamaged?6:12);p.angle=p.driveNav.angle;p.speed=p.driveNav.speed;p.stalled=moved?0:(p.stalled||0)+dt;if(p.stalled>4){p.abandonedCar=true;p.driving=false;p.carMesh.userData.driver.visible=false;p.mesh.visible=true;p.mesh.position.copy(p.carMesh.position);p.stalled=0;}else p.mesh.position.copy(p.carMesh.position);continue;}
      if(this.lastPoliceInCar&&!p.searching&&!p.carStolen&&!p.abandonedCar&&roomOf(p.mesh.position)==='outside'&&!isInside(target)&&distance(p.mesh.position,target)>8){const back=p.carMesh.position.clone().sub(p.mesh.position);back.y=0;if(back.length()<3){p.driving=true;p.carMesh.userData.driver.visible=true;p.mesh.visible=false;p.speed=0;p.driveNav=null;continue;}this.moveCop(p,back,dt,7);continue;}
      const officerRoom=roomOf(p.mesh.position),targetRoom=roomOf(target);let walkTarget=target;
      if(seen||!this.lastPoliceSighting||!p.searchOrigin||roomOf(p.searchOrigin)!==targetRoom||distance(p.searchOrigin,target)>3){
        if(p.searching)p.route=null;p.searching=false;p.searchOrigin={x:target.x,y:target.y??0,z:target.z};p.searchGoal=null;p.searchStep=0;p.searchWait=0;p.searchTravel=0;
      }
      if(!seen&&this.lastPoliceSighting&&officerRoom===targetRoom){
        if(!p.searching&&distance(p.mesh.position,target)<2.5){p.searching=true;p.searchWait=1.5;p.route=null;}
        if(p.searching){
          if(p.searchGoal&&(distance(p.mesh.position,p.searchGoal)<1.5||p.searchTravel>25)){p.searchGoal=null;p.searchWait=1.5;p.route=null;}
          if(!p.searchGoal){p.searchWait=Math.max(0,p.searchWait-dt);if(p.searchWait===0){p.searchGoal=searchWaypoint(p.searchOrigin,p.searchSlot||0,p.searchStep++,(q)=>roomOf(q)===targetRoom&&!this.pedestrianBlocked(p.mesh.position,q.x,q.z)&&!(targetRoom==='outside'&&isWater(q)));p.searchTravel=0;}}
          if(p.searchGoal){walkTarget=p.searchGoal;p.searchTravel+=dt;}else walkTarget=p.mesh.position;
        }
      }
      if(officerRoom!==targetRoom||(officerRoom==='bus'&&p.bus!==(this.lastPoliceSighting?this.lastPoliceBus:this.busRide))){const entering=officerRoom==='outside',room=entering?targetRoom:officerRoom;const bus=room==='bus'?(entering?(this.lastPoliceSighting?this.lastPoliceBus:this.busRide):p.bus):null;const portal=interiorPortal(room,bus?.mesh.position);if(!portal||(room==='bus'&&this.buses.includes(bus)&&!bus.motion.doorsOpen))continue;walkTarget=entering?portal.outside:portal.inside;if(distance(p.mesh.position,walkTarget)<2.8){const destination=entering?portal.inside:portal.outside;p.mesh.position.set(destination.x,0,destination.z);if(room==='bus')p.bus=entering?bus:null;p.route=null;p.routeGoal=null;continue;}}
      const d=new THREE.Vector3(walkTarget.x-p.mesh.position.x,0,walkTarget.z-p.mesh.position.z);const len=d.length(),actualDistance=distance(p.mesh.position,actualTarget),visible=this.policeSees(p,actualTarget);
      p.attackCooldown=Math.max(0,p.attackCooldown-dt);
      const covered=[...this.cars,...this.buses,...this.services,...this.police.filter(c=>c.carMesh.visible).map(c=>({mesh:c.carMesh}))].some(c=>c.mesh.visible&&segmentHitsCircle(p.mesh.position,actualTarget,c.mesh.position,c.rental?.6:1.6));
      if(!this.playerDown&&this.wanted>=3&&visible&&!covered&&actualDistance>4&&actualDistance<25&&p.attackCooldown<=0&&this.policeShotWait<=0){p.attackCooldown=rand(1.8,3);this.policeShotWait=.8;if(this.car)this.damageVehicle(this.car,this.wanted>=5?16:9,false);else this.damagePlayer(this.wanted>=5?11:6,p.mesh.position);sound.shot('pistol');}
      if(len>2.1){let speed=len>12?6:4;const room=roomOf(p.mesh.position);if(!visible||p.route?.length){const changed=!p.routeGoal||distance(p.routeGoal,walkTarget)>6;p.routeTimer=Math.max(0,(p.routeTimer||0)-dt);if(changed||(!p.route?.length&&p.routeTimer===0)){p.route=findFootRoute(p.mesh.position,walkTarget,(x,z)=>roomOf({x,z})!==room||blocked(this.obstacles,x,z,.6)||(room==='outside'&&isWater({x,z})),interiorGrid(room)||undefined);p.routeGoal={x:walkTarget.x,z:walkTarget.z};p.routeTimer=2;}while(p.route?.length&&distance(p.mesh.position,p.route[0])<.01)p.route.shift();if(p.route?.length){d.set(p.route[0].x-p.mesh.position.x,0,p.route[0].z-p.mesh.position.z);speed=Math.min(speed,d.length()/Math.max(dt,.001));}}const before=p.mesh.position.clone();this.moveCop(p,d,dt,speed);if(distance(before,p.mesh.position)<.002)p.footStall=(p.footStall||0)+dt;else{p.footStall=0;p.footRetries=0;}if(p.footStall>1.5){p.route=null;p.routeGoal=null;p.routeTimer=0;p.footStall=0;p.footRetries=(p.footRetries||0)+1;}if(p.footRetries>=8){this.scene.remove(p.mesh,p.carMesh);p.alive=false;p.corpseTime=0;this.policeTimer=0;}animatePerson(p.mesh,t*(len>12?11:7),len>12?1:.7);}
      else if(visible&&!this.car&&!this.heli&&actualDistance<=2.1)closeOfficer=true;
    }
    for(const p of this.police.filter(p=>!p.alive&&p.corpseTime<=0))this.scene.remove(p.mesh,p.carMesh);this.police=this.police.filter(p=>p.alive||p.corpseTime>0);
    if(closeOfficer&&!this.playerDown){const before=this.arrestTimer;this.arrestTimer+=dt;if(this.arrestTimer>1.5&&before<=1.5){this.cancelReload();this.updateAmmo();toast('Ты оглушён — полиция пытается задержать');}if(this.arrestTimer>=4){this.arrestTimer=0;this.respawn();toast('Задержан полицией');}}else this.arrestTimer=Math.max(0,this.arrestTimer-dt*2);
    if(this.wanted>=5){if(!this.helicopter){this.helicopter=new THREE.Group();box(this.helicopter,0,0,0,3,1.4,6,materials.dark);box(this.helicopter,0,.5,3.8,.4,.4,4,materials.dark);box(this.helicopter,0,1,0,11,.1,.2,materials.dark);this.scene.add(this.helicopter);}this.helicopter.position.lerp(new THREE.Vector3(target.x+8,32,target.z+8),Math.min(1,dt));this.helicopter.children[2].rotation.y+=dt*14;}
    else if(this.helicopter){this.scene.remove(this.helicopter);this.helicopter=null;}
  }
  pedestrianBlocked(position,x,z){const y=position.y||0;return this.blockedAtHeight(x,z,.45,y)||(y>3&&!isInside(position)&&roofHeight(this.obstacles,x,z)<y-.1);}
  moveCop(p,d,dt,speed){d.normalize();const pos=p.mesh.position,nx=pos.x+d.x*dt*speed,nz=pos.z+d.z*dt*speed;if(!this.pedestrianBlocked(pos,nx,nz)){pos.x=nx;pos.z=nz;}else if(!this.pedestrianBlocked(pos,nx,pos.z))pos.x=nx;else if(!this.pedestrianBlocked(pos,pos.x,nz))pos.z=nz;p.mesh.rotation.y=Math.atan2(-d.x,-d.z);}
  respawn(){this.cancelSocialActivity(false);this.robbery=null;this.vaultRobbery=null;this.galleryPanelAction=null;this.galleryPrepared=false;this.galleryVisitLoot=0;this.galleryAlarmStarted=false;this.galleryPanelLight.material.color.setHex(0xff644c);show(ui['robbery-progress'],false);this.clearPlayerDown();this.clearKeys();this.cancelReload();this.updateAmmo();if(this.story.state!=='idle'){this.story.cancel();this.finishCutscene();this.clearStoryDialogue();this.refreshStory();toast('Миссия провалена');}for(const witness of this.people)interruptWitnessCall(witness);this.health=100;this.stamina=100;this.playerHitReaction=0;this.player.userData.torso.rotation.z=0;this.money=Math.max(0,this.money-500);this.wanted=0;this.alarm=0;this.alarmLocation=null;this.lastPoliceSighting=null;this.lastPoliceBus=null;this.lastPoliceInCar=false;this.arrestTimer=0;if(this.car){this.releaseCompanion();this.car.speed=0;this.car.mesh.userData.driver.visible=false;this.car=null;show(ui['vehicle-info'],false);}this.busRide=null;this.busFare=null;this.setBusInteriorVisibility(null);this.seatChallenge=null;this.seated=false;this.playerBusSeat=null;show($('bus-status'),false);if(this.heli){this.heli.mesh.userData.pilot.visible=false;this.heli=null;show(ui['vehicle-info'],false);}this.player.visible=true;this.player.position.set(3,0,8);this.jumpY=0;this.groundY=0;this.fall=null;this.hiding=false;this.parachute.visible=false;this.snapCamera();for(const p of this.police)this.scene.remove(p.mesh,p.carMesh);this.police=[];this.updateHud();toast('Больница: восстановление, штраф до $500');}
  updateSeatChallenge(dt){const c=this.seatChallenge;ui['robbery-progress'].classList.toggle('seat',!!c);$('progress-title').textContent=c?'МЕСТО В АВТОБУСЕ':this.galleryPanelAction?'ПАНЕЛЬ ОХРАНЫ':'ОГРАБЛЕНИЕ';if(!c)return;if(!this.busRide||!c.passenger.alive||!c.passenger.sitting||distance(this.player.position,c.passenger.mesh.position)>3){this.seatChallenge=null;show(ui['robbery-progress'],false);return;}c.elapsed+=dt;if(c.elapsed>=c.duration){this.seatChallenge=null;show(ui['robbery-progress'],false);toast('Время вышло — место осталось занято');return;}show(ui['robbery-progress']);ui['robbery-text'].textContent='Нажми E, когда шкала между 36% и 64%';ui['robbery-bar'].style.width=`${seatChallengePhase(c)*100}%`;}
  updateVaultRobbery(dt){if(!this.vaultRobbery)return;const r=this.vaultRobbery,p=this.player.position;if(roomOf(p)!=='vault'||distance(p,VAULT_LOOT[r.index])>5){this.vaultRobbery=null;show(ui['robbery-progress'],false);toast('Сбор прерван');return;}r.time+=dt;show(ui['robbery-progress']);ui['robbery-text'].textContent=this.alarm>0?`Галерея · полиция через ${Math.ceil(this.alarm)} с`:'Галерея · полиция вызвана';ui['robbery-bar'].style.width=`${Math.min(100,r.time/5*100)}%`;if(r.time>=5){this.vaultCollected[r.index]=true;this.galleryVisitLoot++;this.vaultJewels[r.index].visible=false;if(this.vaultCollected.every(Boolean))this.vaultRestock=RESTOCK_SECONDS;this.money+=1200;this.updateHud();this.vaultRobbery=null;show(ui['robbery-progress'],false);toast('Драгоценность получена: +$1200');}}
  updateRobbery(dt){if(!this.robbery){if(!this.vaultRobbery)show(ui['robbery-progress'],false);return;}if(!isInside(this.player.position)||distance(this.player.position,JEWELS)>5){this.robbery=null;show(ui['robbery-progress'],false);toast('Ограбление прервано');return;}
    this.robbery.time+=dt;show(ui['robbery-progress']);const remaining=Math.max(0,this.alarm);ui['robbery-text'].textContent=remaining>0?`Полиция через ${Math.ceil(remaining)} сек · добыча $${this.robbery.loot}`:`Полиция вызвана · добыча $${this.robbery.loot}`;ui['robbery-bar'].style.width=`${(this.robbery.time%3)/3*100}%`;
    if(this.robbery.time>=3){this.robbery.time-=3;this.robbery.loot+=500;this.money+=500;this.storeLoot=Math.max(0,this.storeLoot-500);const taken=Math.floor((2500-this.storeLoot)/500)-1;if(this.jewels[taken])this.jewels[taken].visible=false;this.updateHud();sound.click();if(this.storeLoot<=0){this.storeRestock=RESTOCK_SECONDS;this.robbery=null;show(ui['robbery-progress'],false);toast('Витрина пуста. Пора уходить!');}}
  }
  updateGalleryPanel(dt){const action=this.galleryPanelAction;if(!action)return;const p=this.player.position;if(roomOf(p)!=='vault'||distance(p,GALLERY_PANEL)>3.5||this.wanted||this.alarm>0||this.vaultRobbery){this.galleryPanelAction=null;show(ui['robbery-progress'],false);toast('Подготовка панели прервана');return;}action.time+=dt;show(ui['robbery-progress']);ui['robbery-text'].textContent='Подготовка панели · не отходи';ui['robbery-bar'].style.width=`${Math.min(100,action.time/PANEL_SECONDS*100)}%`;if(action.time>=PANEL_SECONDS){this.galleryPanelAction=null;this.galleryPrepared=true;this.galleryPanelLight.material.color.setHex(0x62f1b0);show(ui['robbery-progress'],false);toast('Панель подготовлена: сигнал задержится на 30 секунд');}}
  updateRestocks(dt){const p=this.car?.mesh.position||this.heli?.mesh.position||this.player.position,eligible=!this.wanted&&this.alarm<=0&&this.story.state==='idle';if(this.storeRestock>0){this.storeRestock=advanceRestock(this.storeRestock,dt,eligible&&roomOf(p)!=='shop');if(this.storeRestock===0&&this.storeLoot<=0){this.storeLoot=2500;this.jewels.forEach(j=>j.visible=true);toast('Ювелирный магазин снова пополнил витрину');}}if(this.vaultRestock>0){this.vaultRestock=advanceRestock(this.vaultRestock,dt,eligible&&roomOf(p)!=='vault');if(this.vaultRestock===0&&this.vaultCollected.every(Boolean)){this.vaultCollected.fill(false);this.vaultJewels.forEach(j=>j.visible=true);toast('В галерее появились новые драгоценности');}}}
  updatePrompt(){if(this.playerDown){show(ui.prompt,false);return;}let text='';const p=this.player.position;if(!this.car&&!this.heli){if(this.socialActivity)text='ОТОЙДИ, ЧТОБЫ ПРЕРВАТЬ ЗАНЯТИЕ';else if(this.hiding)text='E — ВЫЙТИ ИЗ ШКАФА';else if(this.fall&&!this.fall.deployed)text='SPACE — РАСКРЫТЬ ПАРАШЮТ';else if(roomOf(p)==='apartment'&&distance(p,{x:1090,z:4})<4)text='E — СПРЯТАТЬСЯ В ШКАФ';else if(this.story.state==='active'&&this.story.goal?.kind==='action'&&!isInside(p)&&distance(p,this.story.goal.point)<4&&!lineBlocked(this.obstacles,p,this.story.goal.point))text=`E — ${this.story.goal.text.toUpperCase()}`;else if(this.story.state==='idle'&&this.story.mission&&distance(p,MISSION_START)<5)text='E — НАЧАТЬ СЮЖЕТНУЮ МИССИЮ';else if(this.canEnterHelicopter(p))text='E — СЕСТЬ В ВЕРТОЛЁТ';else if(!isInside(p)&&EXTRA_ROOMS.some(room=>distance(p,room.door)<5))text='E — ВОЙТИ В ЗДАНИЕ';else if(EXTRA_ROOMS.some(room=>room.id===roomOf(p)&&distance(p,{x:room.center,z:12})<4))text='E — ВЫЙТИ';else if(this.nearContact(p))text=`E — ПОГОВОРИТЬ: ${this.nearContact(p).contactName}`;else if(roomOf(p)==='armory'&&distance(p,{x:911,z:-9})<3)text='E — ПАТРОНЫ ВЫБРАННОГО ОРУЖИЯ · $80';else if(roomOf(p)==='armory'&&distance(p,{x:900,z:-5})<5)text='E — КОМПЛЕКТ БОЕПРИПАСОВ · $200';else if(roomOf(p)==='club'&&distance(p,{x:1010,z:5})<3)text='E — НАПИТОК · $20';else if(roomOf(p)==='apartment'&&distance(p,{x:1110,z:-8})<3)text='E — АПТЕЧКА · $100';else if(roomOf(p)==='apartment'&&distance(p,{x:1100,z:-6})<6)text='E — ОТДОХНУТЬ';else if(!isInside(p)&&distance(p,VAULT_DOOR)<5)text='E — ВОЙТИ В ГАЛЕРЕЮ';else if(roomOf(p)==='vault'&&distance(p,VAULT_EXIT)<4)text='E — ВЫЙТИ ИЗ ГАЛЕРЕИ';else if(roomOf(p)==='vault'&&distance(p,GALLERY_PANEL)<3)text=this.galleryPrepared?'ПАНЕЛЬ ПОДГОТОВЛЕНА':'E — ПОДГОТОВИТЬ ПАНЕЛЬ ОХРАНЫ';else if(roomOf(p)==='vault'&&VAULT_LOOT.some(v=>distance(p,v)<4)){const i=VAULT_LOOT.findIndex(v=>distance(p,v)<4);text=this.vaultCollected[i]?'ВИТРИНА ПУСТА':'E — СОБРАТЬ ДРАГОЦЕННОСТЬ';}else if(!isInside(p)&&distance(p,STORE_DOOR)<5)text='E — ВОЙТИ В ЮВЕЛИРНЫЙ';else if(isInside(p)&&distance(p,INSIDE_EXIT)<4)text='E — ВЫЙТИ ИЗ МАГАЗИНА';else if(isInside(p)&&distance(p,JEWELS)<5&&!this.robbery)text=this.storeLoot>0?'E — НАЧАТЬ ОГРАБЛЕНИЕ':'ВИТРИНА ПУСТА';else if(this.cars.some(c=>c.rental&&distance(c.mesh.position,p)<5))text=this.cars.find(c=>c.rental&&distance(c.mesh.position,p)<5).paid?'E — СЕСТЬ НА САМОКАТ':'E — АРЕНДА САМОКАТА · $100';else if(this.cars.some(c=>distance(c.mesh.position,p)<5&&Math.abs(c.speed)<7))text='E — СЕСТЬ В МАШИНУ';else if(this.seated)text='E — ВСТАТЬ';else if(this.seatChallenge)text='E — ПОПРОСИТЬ МЕСТО';else if(this.busRide&&roomOf(p)==='bus'&&distance(p,{x:1200,z:10})<4)text=this.busRide.motion.doorsOpen?'E — ВЫЙТИ ИЗ АВТОБУСА':'ДОЖДИСЬ ОСТАНОВКИ';else if(this.busRide&&roomOf(p)==='bus'&&distance(p,{x:1200,z:-9})<4)text='E — УГНАТЬ АВТОБУС';else if(this.busRide&&this.busFare&&!this.busFare.paid&&!this.busFare.reported&&this.people.some(q=>q.conductor&&q.ownerBus===this.busRide&&q.alive&&!q.knockdown&&q.panic<=0&&distance(q.mesh.position,p)<3))text='E — ОПЛАТИТЬ ПРОЕЗД · $10';else if(this.busRide&&this.people.some(q=>q.busPassenger&&q.ownerBus===this.busRide&&q.sitting&&q.alive&&distance(q.mesh.position,p)<2.6))text='E — ПОПРОСИТЬ МЕСТО';else if(this.busRide&&BUS_SEATS.some(([x,z],i)=>distance(p,{x,z})<2.6&&!this.busSeatTaken(this.busRide,i)))text='E — СЕСТЬ НА СВОБОДНОЕ МЕСТО';else if(this.buses.some(b=>b.motion.doorsOpen&&distance(b.mesh.position,p)<6))text='E — СЕСТЬ В АВТОБУС · $10';else if(isWater(p))text='ПЛЫВИ К БЕРЕГУ · W A S D';}if(!text&&document.pointerLockElement!==this.renderer.domElement&&ui.phone.classList.contains('hidden')&&ui['weapon-wheel'].classList.contains('hidden'))text='КЛИКНИ ПО ИГРЕ ДЛЯ УПРАВЛЕНИЯ МЫШЬЮ';ui.prompt.textContent=text;show(ui.prompt,!!text);}
  snapCamera(){this.camera.position.copy(this.car?.mesh.position||this.heli?.mesh.position||this.player.position);this.updateCamera(.8);}
  updateCombatAnimation(dt){this.weaponAction=Math.max(0,this.weaponAction-dt);this.muzzleFlash=Math.max(0,this.muzzleFlash-dt);const swing=this.meleeSwing,action=swing?meleeSwingPose(swing):Math.sin(Math.PI*this.weaponAction/.28),reload=this.reloading>0&&this.reloadIndex===this.weapon?Math.sin(Math.PI*(1-this.reloading/weapons[this.weapon].reload)):0;this.hands.position.set(0,-reload*.18,swing?-action*.3:action*.12);this.hands.rotation.set((swing?-action*.45:-action*.18)+reload*.3,0,reload*.12+(swing?.kind==='bat'?action*.35:0));for(const model of Object.values(this.heldModels))model.userData.flash.visible=model.visible&&this.muzzleFlash>0;if(!this.car&&!this.heli&&!this.hiding&&this.arrestTimer<1.5&&(swing||this.weaponAction>0)){if(swing)this.player.rotation.y=-swing.yaw;this.player.userData.arms[1].rotation.x+=action*(swing?.kind==='bat'?1.8:swing?1.3:.7);}}
  setPlayerCameraVisibility(firstPerson){const u=this.player.userData;u.torso.visible=!firstPerson;for(const part of [...u.arms,...u.legs])part.visible=!firstPerson;u.head.visible=!firstPerson;u.hair.visible=!firstPerson&&settings.appearance.hairStyle!=='bald';if(u.faceDetails)u.faceDetails.visible=!firstPerson;u.eyes.forEach(eye=>eye.visible=!firstPerson);u.glasses.visible=!firstPerson&&settings.appearance.glasses==='on';u.hat.visible=!firstPerson&&settings.appearance.hat==='on';}
  updateCamera(dt){const target=this.playerDown?.mesh||this.car?.mesh||this.heli?.mesh||this.player,pos=target.position,inside=isInside(pos),firstPerson=this.firstPerson&&!this.playerDown,eye=this.playerDown?.mesh?.5:this.car?1.5:(this.crouched?1.05:1.65);const direction=new THREE.Vector3(Math.sin(this.yaw)*Math.cos(this.pitch),Math.sin(this.pitch),-Math.cos(this.yaw)*Math.cos(this.pitch));
    this.setPlayerCameraVisibility(firstPerson);this.worldBat.visible=!firstPerson&&this.weapon===4&&!this.car&&!this.heli&&!this.hiding&&!this.playerDown;this.hands.visible=firstPerson&&!this.car&&!this.heli&&(this.mouse.right||this.weapon>0||this.weaponAction>0||!!this.meleeSwing||this.pitch<-.25);this.gun.visible=this.weapon>0;
    if(firstPerson){const desired=pos.clone().add(new THREE.Vector3(0,eye,0));this.camera.position.lerp(desired,Math.min(1,dt*18));this.camera.lookAt(this.camera.position.clone().add(direction));}
    else{const center=pos.clone().add(new THREE.Vector3(0,eye,0));const dist=this.mouse.right?5.5:this.heli?17:this.car?11:8;let desired=center.clone().addScaledVector(direction,-dist);desired.y+=this.car?2.5:1.4;
      // Bring the camera towards the player when a wall would obstruct the view.
      for(let i=8;i>=1;i--){const point=center.clone().lerp(desired,i/8);if(this.blockedAtHeight(point.x,point.z,.2,point.y)){desired=center.clone().lerp(desired,(i-1)/8);}}
      desired.y=Math.max(inside?1.1:.4,desired.y);if(inside)desired.y=Math.min(desired.y,7);this.camera.position.lerp(desired,1-Math.exp(-dt*8));this.camera.lookAt(center.clone().addScaledVector(direction,3));}
    const fov=cameraFov(settings.fieldOfView,this.mouse.right);if(Math.abs(this.camera.fov-fov)>.01){this.camera.fov=THREE.MathUtils.lerp(this.camera.fov,fov,Math.min(1,dt*10));this.camera.updateProjectionMatrix();}
  }
  mapScale(){return Math.min($('world-map').width,$('world-map').height)/450*this.mapZoom;}
  mapBase(ctx,w,h,center,scale){ctx.fillStyle='#1c343a';ctx.fillRect(0,0,w,h);ctx.save();ctx.translate(w/2,h/2);ctx.scale(scale,scale);ctx.translate(-center.x,-center.z);ctx.fillStyle='#374e4b';ctx.fillRect(-205,-205,410,410);ctx.fillStyle='#d6bc91';ctx.fillRect(205,-205,30,410);ctx.fillStyle='#448f96';ctx.fillRect(235,-205,165,410);ctx.fillStyle='#374e4b';ctx.fillRect(400,-150,160,300);ctx.fillStyle='#68727a';ctx.fillRect(225,-7,190,14);for(let x=405;x<=540;x+=45)ctx.fillRect(x-6.5,-140,13,280);for(let z=-90;z<=90;z+=45)ctx.fillRect(400,z-6.5,160,13);ctx.fillStyle='#68727a';for(let n=-180;n<=180;n+=45){ctx.fillRect(n-6.5,-200,13,400);ctx.fillRect(-200,n-6.5,400,13);}for(const o of this.obstacles){ctx.fillStyle='#a39791';ctx.fillRect(o.x-o.hw,o.z-o.hd,o.hw*2,o.hd*2);}const mark=this.story.state==='active'?this.story.goal.point:(this.waypoint||checkpoints[this.mission%checkpoints.length]);const routeColor=this.story.state==='active'?'#ffd35c':this.waypoint?'#ba87ff':'#77f6e2';const player=this.car?.mesh.position||this.heli?.mesh.position||this.player.position;if(!isInside(player)){ctx.strokeStyle=routeColor;ctx.lineWidth=2.5/scale;ctx.setLineDash([5/scale,4/scale]);ctx.beginPath();const route=streetRoute(player,mark);ctx.moveTo(route[0].x,route[0].z);for(const point of route.slice(1))ctx.lineTo(point.x,point.z);ctx.stroke();ctx.setLineDash([]);}ctx.fillStyle='#ff85ac';ctx.fillRect(STORE_DOOR.x-4,STORE_DOOR.z-4,8,8);ctx.fillRect(VAULT_DOOR.x-4,VAULT_DOOR.z-4,8,8);for(const room of EXTRA_ROOMS)ctx.fillRect(room.door.x-3,room.door.z-3,6,6);ctx.fillStyle='#ffffff';ctx.font='bold 9px sans-serif';ctx.fillText('H',this.playerHelicopter.mesh.position.x-3,this.playerHelicopter.mesh.position.z+3);ctx.fillStyle='#80ffe3';ctx.fillText('S',SCOOTER_RENTAL.x-3,SCOOTER_RENTAL.z+3);ctx.fillStyle=routeColor;ctx.beginPath();ctx.arc(mark.x,mark.z,5,0,Math.PI*2);ctx.fill();if(this.story.state==='idle'&&this.story.mission){ctx.fillStyle='#ffd35c';ctx.font='bold 10px sans-serif';ctx.fillText('M',MISSION_START.x-3,MISSION_START.z+3);}for(const p of this.police){if(p.alive){const loc=p.driving?p.carMesh.position:p.mesh.position;ctx.fillStyle='#ff6680';ctx.fillRect(loc.x-3,loc.z-3,6,6);}}ctx.restore();}
  drawMap(pos){const label=$('location-label'),name=locationName(pos);if(this.locationName!==name){this.locationName=name;label.textContent=`${name} / NEON COAST`;}const c=$('minimap'),ctx=c.getContext('2d'),center=this.busRide&&roomOf(pos)==='bus'?this.busRide.mesh.position:isInside(pos)?(EXTRA_ROOMS.find(r=>r.id===roomOf(pos))?.door||(roomOf(pos)==='vault'?VAULT_DOOR:STORE_DOOR)):pos;this.mapBase(ctx,c.width,c.height,center,1);networkWorld?.drawMap(ctx,center);ctx.save();ctx.translate(85,85);ctx.rotate(this.yaw);ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(-5,5);ctx.lineTo(0,3);ctx.lineTo(5,5);ctx.closePath();ctx.fill();ctx.restore();}
  drawWorldMap(){const canvas=$('world-map');if(!this.map3d)this.map3d=new WorldMap3D(canvas,this.obstacles);const pos=this.car?.mesh.position||this.heli?.mesh.position||this.player.position;const room=EXTRA_ROOMS.find(r=>r.id===roomOf(pos));const position=this.busRide&&roomOf(pos)==='bus'?this.busRide.mesh.position:isInside(pos)?(room?.door||(roomOf(pos)==='vault'?VAULT_DOOR:STORE_DOOR)):pos;const goal=this.story.state==='active'?this.story.goal.point:(this.waypoint||MISSION_START);$('map-status').textContent=this.story.state==='active'?'ПРИОРИТЕТ: МИССИЯ':this.waypoint?'МЕТКА УСТАНОВЛЕНА':'МЕТКИ НЕТ';this.map3d.render({position,goal,custom:!!this.waypoint&&this.story.state!=='active',zoom:this.mapZoom,helicopter:this.playerHelicopter.mesh.position,missionAvailable:this.story.state==='idle'&&!!this.story.mission});}
  animate(){requestAnimationFrame(()=>this.animate());const dt=Math.min(this.clock.getDelta(),.05);if(state==='playing')this.update(dt,performance.now()/1000);if(state==='playing'||state==='paused'){if(settings.quality==='low')this.renderer.render(this.scene,this.camera);else this.composer.render();}}
}
applySettings();
