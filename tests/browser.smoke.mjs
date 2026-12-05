// Run against `npm run dev` with CHROMIUM_PATH pointing to a local Chrome/Chromium.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

if (!process.env.CHROMIUM_PATH) throw new Error('Set CHROMIUM_PATH to a Chrome/Chromium executable.');
const browser = await puppeteer.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true,
  args: ['--no-sandbox','--disable-setuid-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
try {
  const page=await browser.newPage(); await page.setViewport({width:1280,height:800});
  const errors=[]; page.on('pageerror',e=>errors.push(e.message)); page.on('dialog',d=>{errors.push(d.message());d.dismiss();});
  await page.goto(process.env.GAME_URL||'http://localhost:5173/',{waitUntil:'networkidle2'});
  await page.click('#editor-open');await page.waitForSelector('#editor:not(.hidden)');assert.equal(await page.$eval('#appearance-options select',e=>e.options.length>1),true,'character editor');await page.click('#editor-done');
  await page.click('#settings-open'); assert.equal(await page.$eval('#settings',e=>!e.classList.contains('hidden')),true);
  await page.select('#skin','1');await page.select('#quality','low'); await page.click('#settings-done');
  await page.click('#play'); await page.waitForSelector('#hud:not(.hidden)',{timeout:30000}); await page.waitForFunction('window.__neonGame !== undefined');
  await page.click('#game canvas',{offset:{x:700,y:400}}); await page.waitForFunction('document.pointerLockElement !== null');
  await page.mouse.down();assert.equal(await page.evaluate(()=>window.__neonGame.mouse.left),true,'left mouse fires');await page.mouse.up();
  await page.mouse.down({button:'right'});assert.equal(await page.evaluate(()=>window.__neonGame.mouse.right),true,'right mouse aims');await page.mouse.up({button:'right'});
  await page.evaluate(()=>{window.__neonGame.yaw=0;window.dispatchEvent(new MouseEvent('mousemove',{movementX:30}));});assert.ok(await page.evaluate(()=>window.__neonGame.yaw)>0,'mouse turns camera right');await page.evaluate(()=>window.__neonGame.yaw=0);
  await page.evaluate(()=>window.__neonGame.player.position.set(7,0,4)); await page.keyboard.press('KeyE');
  assert.equal(await page.evaluate(()=>!!window.__neonGame.car),true,'enter car');
  await page.keyboard.down('KeyW'); await new Promise(r=>setTimeout(r,900)); await page.keyboard.up('KeyW');
  assert.ok(await page.evaluate(()=>window.__neonGame.car.speed)>0,'accelerate');
  await page.keyboard.down('KeyD'); await page.keyboard.down('KeyW'); await new Promise(r=>setTimeout(r,900)); await page.keyboard.up('KeyD'); await page.keyboard.up('KeyW');
  assert.ok(await page.evaluate(()=>window.__neonGame.car.angle)>0,'turn right');
  await page.keyboard.press('KeyE'); assert.equal(await page.evaluate(()=>!!window.__neonGame.car),false,'exit car');
  await page.keyboard.press('Space'); assert.ok(await page.evaluate(()=>window.__neonGame.jumpVelocity)>0,'jump begins');
  await page.keyboard.press('ControlLeft'); assert.equal(await page.evaluate(()=>window.__neonGame.crouched),true); await page.keyboard.press('ControlLeft');
  await page.keyboard.press('KeyV'); assert.equal(await page.evaluate(()=>window.__neonGame.firstPerson),true); await page.keyboard.press('KeyV');
  await page.mouse.wheel({deltaY:100}); assert.equal(await page.evaluate(()=>window.__neonGame.weapon),1,'weapon scroll');
  await page.keyboard.down('KeyQ'); assert.equal(await page.$eval('#weapon-wheel',e=>!e.classList.contains('hidden')),true);
  await page.hover('#weapon-options button:nth-child(3)'); await page.keyboard.up('KeyQ'); assert.equal(await page.evaluate(()=>window.__neonGame.weapon),2,'weapon wheel');
  await page.evaluate(()=>window.__neonGame.player.position.set(22.5,0,9.5)); await page.keyboard.press('KeyE');
  assert.ok(await page.evaluate(()=>window.__neonGame.player.position.x)>600,'enter store');
  assert.ok(await page.evaluate(()=>window.__neonGame.camera.position.x)>600,'camera teleports with player');
  if(process.env.SMOKE_SCREENSHOT){console.log('camera',await page.evaluate(()=>({player:window.__neonGame.player.position.toArray(),camera:window.__neonGame.camera.position.toArray(),yaw:window.__neonGame.yaw,pitch:window.__neonGame.pitch})));await page.screenshot({path:process.env.SMOKE_SCREENSHOT});}
  await page.evaluate(()=>window.__neonGame.player.position.set(700,0,-2.5)); await page.keyboard.press('KeyE');
  assert.ok(await page.evaluate(()=>!!window.__neonGame.robbery),'start robbery'); await page.evaluate(()=>window.__neonGame.updateRobbery(3.1));
  assert.ok(await page.evaluate(()=>window.__neonGame.money)>=500,'collect loot');assert.equal(await page.evaluate(()=>window.__neonGame.jewels[0].visible),false,'stolen jewel disappears');
  await page.keyboard.press('Escape'); assert.equal(await page.$eval('#pause',e=>!e.classList.contains('hidden')),true,'pause');
  await page.click('#world-map',{offset:{x:250,y:150}}); assert.ok(await page.evaluate(()=>!!window.__neonGame.waypoint),'map waypoint');
  await page.click('#resume'); await page.keyboard.press('ArrowUp'); await page.waitForSelector('#phone:not(.hidden)',{timeout:10000}); await page.waitForFunction('document.pointerLockElement === null'); await page.evaluate(()=>document.querySelector('#phone-close').click()); assert.equal(await page.$eval('#phone',e=>e.classList.contains('hidden')),true);
  const crime=await page.evaluate(()=>{
    const g=window.__neonGame;g.clearKeys();g.wanted=0;g.pendingCrime=0;g.shotCooldown=0;
    for(const p of g.people){p.mesh.position.set(700,0,0);p.call=0;}
    g.player.position.set(0,0,0);g.yaw=0;g.selectWeapon(1);
    g.camera.position.set(0,1.3,4);g.camera.lookAt(0,1.3,-10);g.camera.updateMatrixWorld(true);
    const victim=g.addPerson(0,-10,0xeeaa88);for(let i=0;i<4;i++){g.shotCooldown=0;g.shoot();g.updateEffects(.5);}const killed=!victim.alive, before=g.wanted;
    const witness=g.addPerson(3,0,0xeeaa88);g.updatePeople(.1,0);const calling=witness.call>0;
    g.updatePeople(6,1);const reported=g.wanted;g.updatePolice(6,2);const early=g.police.length;
    g.updatePolice(1.1,3);return {killed,before,calling,reported,early,arrived:g.police.length};
  });
  assert.equal(crime.killed,true,'aimed shot hits');assert.equal(crime.before,0,'no instant police without witnesses');
  assert.equal(crime.calling,true,'witness calls');assert.ok(crime.reported>0,'police notified');
  assert.equal(crime.early,0,'police arrival delayed');assert.ok(crime.arrived>0,'police arrive');
  const extra=await page.evaluate(()=>{
    const g=window.__neonGame;g.wanted=0;g.alarm=0;g.player.position.set(0,0,-45);g.interact();const intro=g.story.state==='intro';g.keys.Space=true;g.updateStory(5.1,0);const missionStarted=g.story.state==='active';g.story.cancel();g.finishCutscene();g.refreshStory();
    g.player.position.set(-135,0,-131);g.interact();const entered=!!g.heli;g.keys.Space=true;for(let i=0;i<20;i++)g.updateHelicopter(.05,3);const flew=g.heli.mesh.position.y>1;g.heli.mesh.position.y=0;g.keys.Space=false;g.interact();
    g.player.position.set(-67.5,0,-54);g.interact();const vault=g.player.position.x===800;g.player.position.set(807,0,10);g.interact();g.updateVaultRobbery(5.1);const collected=!g.vaultJewels[0].visible;
    const before=g.services.length;g.callService('police');const service=g.services.length===before+1&&g.services.at(-1).type==='police';return {intro,missionStarted,entered,flew,vault,collected,service};
  });
  assert.deepEqual(extra,{intro:true,missionStarted:true,entered:true,flew:true,vault:true,collected:true,service:true},'mission, helicopter, gallery and 911');
  const bus=await page.evaluate(()=>{const g=window.__neonGame;g.wanted=0;g.money=100;const b=g.buses[0];b.motion.doorsOpen=true;b.motion.dwell=20;g.player.position.set(b.mesh.position.x+3,0,b.mesh.position.z);g.interact();const boarded=g.busRide===b&&g.player.position.x===1200&&g.money===90;g.player.position.set(1200,0,10);g.interact();const exited=!g.busRide&&Math.abs(g.player.position.x-b.mesh.position.x)<6;g.player.position.set(b.mesh.position.x+3,0,b.mesh.position.z);g.interact();g.player.position.set(1200,0,-9);g.interact();return {boarded,exited,hijacked:!!g.car&&!g.buses.includes(b)};});assert.deepEqual(bus,{boarded:true,exited:true,hijacked:true},'bus boarding, exit and hijacking');
  const save=await page.evaluate(()=>{const g=window.__neonGame;g.car=null;g.player.visible=true;g.money=450;g.story.index=2;g.storeLoot=1500;g.vaultCollected=[true,false,true];g.saveProgress();g.money=0;g.story.index=0;g.storeLoot=2500;g.vaultCollected=[false,false,false];g.loadProgress();return {money:g.money,index:g.story.index,loot:g.storeLoot,visible:g.jewels.map(j=>j.visible),vault:g.vaultCollected,location:g.player.position.x};});assert.deepEqual(save,{money:450,index:2,loot:1500,visible:[false,false,true,true,true],vault:[true,false,true],location:1100},'apartment progress save and restore');
  const flightStart=await page.evaluate(()=>{const g=window.__neonGame;const roof=g.obstacles.find(o=>o.height>10&&o.x<100&&o.z<100);g.heli=g.playerHelicopter;g.heli.mesh.position.set(roof.x-4,roof.height+16,roof.z);g.heli.verticalSpeed=0;g.player.visible=false;g.interact();return {falling:!!g.fall,roof:roof.height+.85};});assert.equal(flightStart.falling,true,'helicopter exit starts free fall');
  if(await page.$eval('#pause',e=>!e.classList.contains('hidden')))await page.click('#resume');await page.keyboard.press('Space');assert.equal(await page.evaluate(()=>window.__neonGame.fall?.deployed&&window.__neonGame.parachute.visible),true,'deploy parachute');
  const flightEnd=await page.evaluate(()=>{const g=window.__neonGame;for(let i=0;i<600&&g.fall;i++)g.updatePlayer(.05,0);return {landed:!g.fall,y:g.player.position.y,canopy:g.parachute.visible,health:g.health};});assert.equal(flightEnd.landed,true,'parachute landing');assert.ok(Math.abs(flightEnd.y-flightStart.roof)<.02,'lands on roof');assert.equal(flightEnd.canopy,false);assert.ok(flightEnd.health>0);
  const scooter=await page.evaluate(()=>{const g=window.__neonGame;g.respawn();g.player.position.set(-30,0,9);g.money=99;g.interact();const rejected=!g.car&&g.money===99;g.money=100;g.interact();const rented=!!g.car?.rental&&g.money===0;g.keys.KeyW=true;for(let i=0;i<40;i++)g.updateCar(.05,1+i*.05);g.keys.KeyW=false;const moving=g.car.speed>0;g.interact();const exited=!g.car;return {rejected,rented,moving,exited};});assert.deepEqual(scooter,{rejected:true,rented:true,moving:true,exited:true},'scooter rental, ride and exit');
  const policing=await page.evaluate(()=>{const g=window.__neonGame;g.respawn();const oldObstacles=g.obstacles,oldCars=g.cars;g.obstacles=[];g.cars=[];g.wanted=3;g.crimeTimer=180;g.dispatchDelay=999;g.policeTimer=999;g.player.position.set(20,0,0);g.spawnPolice({x:0,z:0});const officer=g.police.at(-1);officer.driving=false;officer.mesh.visible=true;officer.mesh.position.set(0,0,0);officer.carMesh.visible=false;officer.attackCooldown=0;const cover=g.addCar(10,0,0,0xffffff);g.policeShotWait=0;g.updatePolice(.01,1);const blocked=g.health===100;cover.mesh.position.set(40,0,30);g.updatePolice(.01,2);const shot=g.health<100;g.scene.remove(cover.mesh);g.cars=oldCars;g.obstacles=oldObstacles;g.respawn();g.player.position.set(1090,0,4);g.wanted=3;g.crimeTimer=180;g.dispatchDelay=999;g.policeTimer=999;g.interact();const hidden=g.hiding&&!g.player.visible;g.updatePolice(180.1,3);const escaped=g.wanted===0;g.interact();return {blocked,shot,hidden,escaped,left:!g.hiding&&g.player.visible};});assert.deepEqual(policing,{blocked:true,shot:true,hidden:true,escaped:true,left:true},'cover and hiding from police');
  const seat=await page.evaluate(()=>{const g=window.__neonGame;g.reset();g.money=100;const bus=g.buses[0];g.player.position.set(bus.mesh.position.x+3,0,bus.mesh.position.z);g.interact();const passenger=g.people.find(p=>p.busPassenger&&p.sitting);g.player.position.set(passenger.mesh.position.x+2,0,passenger.mesh.position.z);g.interact();const started=!!g.seatChallenge;if(started){g.seatChallenge.elapsed=.75;g.updateSeatChallenge(.01);g.interact();}const won=g.seated&&!passenger.sitting;g.interact();return {started,won,stood:!g.seated};});assert.deepEqual(seat,{started:true,won:true,stood:true},'bus seat challenge');
  const copPath=await page.evaluate(()=>{const g=window.__neonGame;g.respawn();const oldObstacles=g.obstacles,oldCars=g.cars;g.obstacles=[{x:0,z:0,hw:10,hd:18,height:15}];g.cars=[];g.player.position.set(27,0,0);g.wanted=1;g.crimeTimer=180;g.dispatchDelay=999;g.policeTimer=999;g.spawnPolice({x:-27,z:0});const officer=g.police[0];officer.driving=false;officer.mesh.visible=true;officer.carMesh.visible=false;officer.mesh.position.set(-27,0,0);let min=999;for(let i=0;i<800;i++){g.updatePolice(.05,i*.05);min=Math.min(min,Math.hypot(officer.mesh.position.x-27,officer.mesh.position.z));if(min<6)break;}g.obstacles=oldObstacles;g.cars=oldCars;return min;});assert.ok(copPath<6,`police navigates around building, remaining distance ${copPath}`);
  const companion=await page.evaluate(()=>{const g=window.__neonGame;g.respawn();g.reset();const guest=g.clubGuest;g.player.position.set(guest.mesh.position.x+1,0,guest.mesh.position.z);g.interact();const met=g.companion===guest&&g.companionFollowing;g.player.position.set(1000,0,12);guest.mesh.position.set(1001,0,10);g.interact();const leftClub=guest.mesh.position.x<600&&g.player.position.x<600;g.player.position.set(-22.5,0,-9.5);guest.mesh.position.set(-21.5,0,-9.5);g.interact();const arrived=guest.mesh.position.x>1050&&g.player.position.x>1050;guest.mesh.position.set(1104,0,5);g.player.position.set(1103,0,5);g.interact();return {met,leftClub,arrived,invited:!g.companionFollowing};});assert.deepEqual(companion,{met:true,leftClub:true,arrived:true,invited:true},'meet a guest and invite her into the apartment');
  assert.deepEqual(errors,[],'no runtime errors'); console.log('Browser smoke test passed.');
} finally { await browser.close(); }
