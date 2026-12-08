// Exercise the file: renderer and the embedded LAN host (also from an installed app.asar).
const {app,BrowserWindow}=require('electron');
const path=require('node:path');
const WebSocket=require('ws');
const root=process.env.NEON_PACKAGED_ASAR || path.join(__dirname,'..');
const {registerLanIpc}=require(path.join(root,'electron/lan-ipc.cjs'));
const windows=new Set();const lan=registerLanIpc(sender=>[...windows].some(w=>w.webContents===sender),{root});
let timer=setTimeout(()=>{console.error('Electron LAN smoke timed out');app.exit(1);},240000);
const fail=(message)=>{throw new Error(message);};
async function wait(win,expression,timeout=90000){const until=Date.now()+timeout;while(Date.now()<until){const result=await win.webContents.executeJavaScript(expression);if(result)return result;await new Promise(r=>setTimeout(r,200));}throw new Error(`Timed out: ${expression}`);}
function makeWindow(){const win=new BrowserWindow({show:false,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true,preload:path.join(root,'electron/preload.cjs')}});windows.add(win);return win;}
app.whenReady().then(async()=>{
  const host=makeWindow(),errors=[];host.webContents.on('render-process-gone',(_,d)=>errors.push(`renderer gone: ${d.reason}`));
  await host.loadFile(path.join(root,'dist/index.html'));
  const result=await host.webContents.executeJavaScript(`(async()=>{await document.fonts.ready;const menu=document.querySelector('#menu');document.querySelector('#settings-open').click();return {ready:typeof document.querySelector('#play').onclick==='function',settings:!document.querySelector('#settings').classList.contains('hidden'),background:getComputedStyle(menu).backgroundImage,fonts:document.fonts.check('12px Manrope'),desktop:typeof window.desktop?.startLan==='function'};})()`);
  if(!result.ready||!result.settings||!result.background.includes('vice-sunset.jpg')||!result.fonts||!result.desktop)fail(JSON.stringify(result));
  await host.webContents.executeJavaScript(`const quality=document.querySelector('#quality');quality.value='low';quality.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#settings-close').click();document.querySelector('#coop-open').click();document.querySelector('#coop-host').click();`);
  await wait(host,`!document.querySelector('#network-panel').classList.contains('hidden') || document.querySelector('#coop-error').textContent`);
  let data=await host.webContents.executeJavaScript(`(async()=>({error:document.querySelector('#coop-error').textContent, code:document.querySelector('#network-code').textContent.split(': ')[1], share:!document.querySelector('#coop-share').classList.contains('hidden'),info:await window.desktop.lanInfo()}))()`);
  if(data.error||!data.code||!data.share||!data.info.port)fail('Host failed: '+JSON.stringify(data));
  const guest=makeWindow();guest.webContents.on('render-process-gone',(_,d)=>errors.push(`guest gone: ${d.reason}`));await guest.loadFile(path.join(root,'dist/index.html'));
  await guest.webContents.executeJavaScript(`document.querySelector('#coop-open').click();document.querySelector('#coop-url').value=${JSON.stringify('127.0.0.1:'+data.info.port)};document.querySelector('#coop-code').value=${JSON.stringify(data.code)};document.querySelector('#coop-name').value='Друг';document.querySelector('#coop-connect').click();`);
  await wait(guest,`!document.querySelector('#network-panel').classList.contains('hidden') || document.querySelector('#coop-error').textContent`);
  const guestError=await guest.webContents.executeJavaScript(`document.querySelector('#coop-error').textContent`);if(guestError)fail('Guest failed: '+guestError);
  await wait(host,`document.querySelector('#network-players').textContent.includes('Друг')`);
  const probe=new WebSocket(`ws://127.0.0.1:${data.info.port}/coop-ws`);await new Promise((resolve,reject)=>{probe.on('error',reject);probe.on('open',()=>probe.send(JSON.stringify({type:'join',name:'probe',code:data.code})));probe.on('message',raw=>{if(JSON.parse(raw).type==='joined')resolve();});});probe.send(JSON.stringify({type:'world-position',x:0,y:0,z:-90,yaw:0,vehicle:'foot'}));probe.send(JSON.stringify({type:'start'}));await wait(guest,`document.querySelector('#coop-stage').textContent==='ОГРАБЛЕНИЕ'`);probe.close();
  await host.webContents.executeJavaScript(`document.querySelector('#coop-exit').click()`);
  await wait(guest,`document.querySelector('#coop-error').textContent.length > 0`);
  if((await lan.info()).port!==null||errors.length)fail(JSON.stringify(errors));
  console.log('Electron LAN host, guest, start and shutdown passed:',JSON.stringify({port:data.info.port,root}));
  clearTimeout(timer);host.destroy();guest.destroy();await lan.stop();app.exit(0);
}).catch(async error=>{console.error(error);clearTimeout(timer);await lan.stop();app.exit(1);});
