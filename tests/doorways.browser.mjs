import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,protocolTimeout:180000,args:['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const contexts=[await browser.createBrowserContext(),await browser.createBrowserContext()],pages=[],errors=[];let code;
 for(let i=0;i<2;i++){
  const page=await contexts[i].newPage();pages.push(page);page.on('pageerror',e=>errors.push(e.stack));await page.setViewport({width:640,height:480});
  await page.evaluateOnNewDocument(i=>{localStorage.setItem('neon-settings',JSON.stringify({quality:'low'}));if(i)localStorage.setItem('neon-garage-car',JSON.stringify({x:67.5,z:-22.5,angle:0,kind:'sport',color:0xff7700,health:150,personal:true,punctures:['front-left']}));},i);
  await page.goto(process.env.GAME_URL||'http://localhost:5196/',{waitUntil:'networkidle2',timeout:90000});await page.click('#coop-open');await page.$eval('#coop-name',(el,i)=>el.value=i?'Друг':'Хозяин',i);if(code)await page.$eval('#coop-code',(el,value)=>el.value=value,code);await page.click(code?'#coop-connect':'#coop-host');await page.waitForSelector('#network-panel:not(.hidden)',{timeout:120000});if(!code)code=(await page.$eval('#network-code',el=>el.textContent)).split(': ')[1];
 }
 const [host,guest]=pages;for(const page of pages)await page.waitForFunction('window.__neonGame.network.roster.length===2',{timeout:120000});
 const starts=await Promise.all(pages.map(p=>p.evaluate(()=>{const g=window.__neonGame;return {x:g.player.position.x,z:g.player.position.z,blocked:g.pedestrianBlocked(g.player.position,g.player.position.x,g.player.position.z),markers:g.doorMarkers.markers.length};})));
 assert.ok(starts.every(s=>s.x>1050&&s.x<1150&&!s.blocked&&s.markers===13),JSON.stringify(starts));assert.notEqual(starts[0].x,starts[1].x);
 await guest.waitForFunction('!!window.__neonGame.network.ownedVehicle()?.mesh',{timeout:120000});const own=await guest.evaluate(()=>{const g=window.__neonGame,v=g.network.ownedVehicle();return {x:v.mesh.position.x,z:v.mesh.position.z,id:v.networkId,owner:g.network.vehicleProperties.get(v.networkId),myId:g.network.myId};});assert.equal(own.owner,own.myId);assert.ok(Math.abs(own.x-67.5)<2);await host.waitForFunction(id=>window.__neonGame.network.vehicleProperties.has(id),{timeout:120000},own.id);
 await guest.bringToFront();await guest.evaluate(()=>{const g=window.__neonGame;g.player.position.set(1100,0,12);g.snapCamera();g.interact();});const fade=await guest.evaluate(()=>({active:document.querySelector('#door-fade').classList.contains('active'),position:window.__neonGame.player.position.x}));assert.equal(fade.active,true);assert.ok(fade.position>1050);
 await guest.waitForFunction('window.__neonGame.player.position.x<600',{timeout:10000});await guest.waitForFunction('!window.__neonGame.doorTransition',{timeout:10000});await host.waitForFunction('Array.from(window.__neonGame.network.players.values()).some(p=>p.root.position.x<600)',{timeout:120000});
 await guest.evaluate(()=>{const g=window.__neonGame;g.player.position.set(-22.5,0,-9.5);g.interact();});await guest.waitForFunction('window.__neonGame.player.position.x>1050',{timeout:10000});await guest.waitForFunction('!window.__neonGame.doorTransition',{timeout:10000});assert.deepEqual(errors,[]);console.log('Apartment spawn, visible portal markers, brief transitions, guest vehicle restore and remote teleport passed:',starts);
}finally{await browser.close();}
