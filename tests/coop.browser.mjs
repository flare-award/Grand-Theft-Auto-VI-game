import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,protocolTimeout:180000,args:['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const url=process.env.GAME_URL||'http://localhost:3030/';
try{
 const pages=[],errors=[];let code;
 for(let i=0;i<4;i++){
  const p=await browser.newPage();p.on('pageerror',e=>errors.push(e.stack));await p.setViewport({width:800,height:600});await p.goto(url,{waitUntil:'networkidle2',timeout:60000});await p.click('#coop-open');await p.$eval('#coop-name',(e,i)=>e.value=`Друг ${i}`,i);if(code)await p.$eval('#coop-code',(e,v)=>e.value=v,code);await p.click(code?'#coop-connect':'#coop-host');
  try{await p.waitForSelector('#coop-game:not(.hidden)',{timeout:60000});}catch(e){console.log('join failure',i,await p.$eval('#coop-error',e=>e.textContent));throw e;}
  if(!code)code=(await p.$eval('#coop-code-display',e=>e.textContent)).split(': ')[1];pages.push(p);console.log('joined',i,code);
 }
 await pages[0].waitForFunction("document.querySelector('#coop-players').textContent.includes('Друг 3')",{timeout:60000});console.log('players',await pages[0].$eval('#coop-players',e=>e.textContent));
 await pages[0].click('#coop-start');await pages[3].waitForFunction("document.querySelector('#coop-stage').textContent==='ОГРАБЛЕНИЕ'",{timeout:60000});console.log('all started');
 const fifth=await browser.newPage();await fifth.goto(url,{waitUntil:'networkidle2',timeout:60000});await fifth.click('#coop-open');await fifth.$eval('#coop-code',(e,v)=>e.value=v,code);await fifth.click('#coop-connect');await fifth.waitForFunction("document.querySelector('#coop-error').textContent.length>0",{timeout:60000});assert.match(await fifth.$eval('#coop-error',e=>e.textContent),/заполнена|началась/);
 await pages[0].click('#coop-exit');await pages[1].waitForFunction("!document.querySelector('#coop-players').textContent.includes('Друг 0')",{timeout:60000});assert.deepEqual(errors,[]);console.log('limit and disconnect passed');
}finally{await browser.close();}
