// Smoke-check the actual bundled renderer through Electron's file: protocol.
const {app,BrowserWindow}=require('electron');
const path=require('node:path');
let timer=setTimeout(()=>{console.error('Electron renderer smoke timed out');app.exit(1);},30000);
app.whenReady().then(async()=>{
  const win=new BrowserWindow({show:false,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true,preload:path.join(__dirname,'../electron/preload.cjs')}});
  const errors=[];win.webContents.on('render-process-gone',(_,d)=>errors.push(`renderer gone: ${d.reason}`));
  await win.loadFile(path.join(__dirname,'../dist/index.html'));
  const result=await win.webContents.executeJavaScript(`(async()=>{await document.fonts.ready;const play=document.querySelector('#play'),menu=document.querySelector('#menu');document.querySelector('#settings-open').click();document.querySelector('#coop-open').click();document.querySelector('#coop-connect').click();await new Promise(resolve=>{const start=Date.now();const check=()=>document.querySelector('#coop-error').textContent||Date.now()-start>5000?resolve():setTimeout(check,50);check();});return {coop:document.querySelector('#coop-error').textContent,ready:typeof play.onclick==='function',settings:!document.querySelector('#settings').classList.contains('hidden'),background:getComputedStyle(menu).backgroundImage,fonts:document.fonts.check('12px Manrope'),desktop:typeof window.desktop?.quit==='function'};})()`);
  if(!result.coop.includes('Windows')||!result.ready||!result.settings||!result.background.includes('vice-sunset.jpg')||!result.fonts||!result.desktop||errors.length)throw new Error(JSON.stringify({result,errors}));
  console.log('Electron file renderer smoke passed:',JSON.stringify(result));clearTimeout(timer);win.destroy();app.exit(0);
}).catch(error=>{console.error(error);clearTimeout(timer);app.exit(1);});
