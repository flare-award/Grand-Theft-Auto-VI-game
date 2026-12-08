import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,protocolTimeout:300000,args:['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const url=process.env.GAME_URL||'http://localhost:5195/';
try{
 const pages=[],errors=[];let code;
 for(let i=0;i<2;i++){
  const p=await browser.newPage();p.on('pageerror',e=>errors.push(e.stack));await p.setViewport({width:640,height:480});await p.evaluateOnNewDocument(()=>localStorage.setItem('neon-settings',JSON.stringify({quality:'low'})));await p.goto(url,{waitUntil:'networkidle2',timeout:90000});await p.click('#coop-open');await p.$eval('#coop-name',(e,i)=>e.value=`Друг ${i}`,i);if(code)await p.$eval('#coop-code',(e,v)=>e.value=v,code);await p.click(code?'#coop-connect':'#coop-host');
  await p.waitForFunction("!document.querySelector('#network-panel').classList.contains('hidden') || document.querySelector('#coop-error').textContent",{timeout:120000});const error=await p.$eval('#coop-error',e=>e.textContent);assert.equal(error,'');if(!code)code=(await p.$eval('#network-code',e=>e.textContent)).split(': ')[1];pages.push(p);console.log('world joined',i,code);
 }
 await pages[0].waitForFunction("document.querySelector('#network-players').textContent.includes('Друг 1') && window.__neonGame.network.players.size===1",{timeout:120000});
 const before=await pages[0].evaluate(()=>[...window.__neonGame.network.players.values()].find(p=>p.name==='Друг 1').target.z);
 await pages[1].bringToFront();await pages[1].keyboard.down('KeyW');await new Promise(r=>setTimeout(r,1500));await pages[1].keyboard.up('KeyW');await pages[0].waitForFunction((z)=>Math.abs([...window.__neonGame.network.players.values()].find(p=>p.name==='Друг 1').target.z-z)>.2,{timeout:120000},before);const mapName=await pages[0].evaluate(()=>{const g=window.__neonGame,ctx=document.querySelector('#minimap').getContext('2d'),original=ctx.fillText,names=[];ctx.fillText=function(text,...args){names.push(text);return original.call(this,text,...args);};g.drawMap(g.player.position);ctx.fillText=original;return names.includes('Друг 1');});assert.equal(mapName,true,'remote nickname is drawn on minimap');console.log('movement and minimap names synchronized');
 await pages[0].bringToFront();await pages[0].evaluate(()=>{const g=window.__neonGame;g.player.position.set(0,0,-90);g.snapCamera();});await new Promise(r=>setTimeout(r,1000));await pages[0].keyboard.press('KeyE');for(const p of pages)await p.waitForFunction("document.querySelector('#coop-stage').textContent==='ОГРАБЛЕНИЕ' && !document.querySelector('#coop-game').classList.contains('hidden')",{timeout:120000});console.log('mission launched from world for both players');
 assert.deepEqual(errors,[]);console.log('browser world test passed');
}finally{await browser.close();}
