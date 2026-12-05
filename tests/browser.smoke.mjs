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
  await page.click('#settings-open'); assert.equal(await page.$eval('#settings',e=>!e.classList.contains('hidden')),true);
  await page.select('#skin','1'); await page.click('#settings-done');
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
  await page.keyboard.press('KeyC'); assert.equal(await page.evaluate(()=>window.__neonGame.crouched),true); await page.keyboard.press('KeyC');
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
  assert.ok(await page.evaluate(()=>window.__neonGame.money)>=500,'collect loot');
  await page.keyboard.press('Escape'); assert.equal(await page.$eval('#pause',e=>!e.classList.contains('hidden')),true,'pause');
  await page.click('#world-map',{offset:{x:250,y:150}}); assert.ok(await page.evaluate(()=>!!window.__neonGame.waypoint),'map waypoint');
  await page.click('#resume'); await page.keyboard.press('ArrowUp'); await page.waitForSelector('#phone:not(.hidden)',{timeout:10000}); await page.waitForFunction('document.pointerLockElement === null'); await page.evaluate(()=>document.querySelector('#phone-close').click()); assert.equal(await page.$eval('#phone',e=>e.classList.contains('hidden')),true);
  const crime=await page.evaluate(()=>{
    const g=window.__neonGame;g.clearKeys();g.wanted=0;g.pendingCrime=0;g.shotCooldown=0;
    for(const p of g.people){p.mesh.position.set(700,0,0);p.call=0;}
    g.player.position.set(0,0,0);g.yaw=0;g.selectWeapon(1);
    g.camera.position.set(0,1.3,4);g.camera.lookAt(0,1.3,-10);g.camera.updateMatrixWorld(true);
    const victim=g.addPerson(0,-10,0xeeaa88);g.shoot();const killed=!victim.alive, before=g.wanted;
    const witness=g.addPerson(3,0,0xeeaa88);g.updatePeople(.1,0);const calling=witness.call>0;
    g.updatePeople(6,1);const reported=g.wanted;g.updatePolice(6,2);const early=g.police.length;
    g.updatePolice(1.1,3);return {killed,before,calling,reported,early,arrived:g.police.length};
  });
  assert.equal(crime.killed,true,'aimed shot hits');assert.equal(crime.before,0,'no instant police without witnesses');
  assert.equal(crime.calling,true,'witness calls');assert.ok(crime.reported>0,'police notified');
  assert.equal(crime.early,0,'police arrival delayed');assert.ok(crime.arrived>0,'police arrive');
  assert.deepEqual(errors,[],'no runtime errors'); console.log('Browser smoke test passed.');
} finally { await browser.close(); }
