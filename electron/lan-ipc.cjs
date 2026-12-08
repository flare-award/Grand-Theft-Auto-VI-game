const {ipcMain, clipboard} = require('electron');
const {createLanHost} = require('./lan-host.cjs');
function registerLanIpc(isAllowed, options) {
  const host=createLanHost(options);
  const permitted = (event) => { if (!isAllowed(event.sender)) throw new Error('Access denied'); };
  ipcMain.handle('lan-start',event=>{permitted(event);return host.start();});
  ipcMain.handle('lan-info',event=>{permitted(event);return host.info();});
  ipcMain.handle('lan-stop',event=>{permitted(event);return host.stop();});
  ipcMain.handle('lan-copy',(event,text)=>{permitted(event);if(typeof text!=='string'||text.length>300)throw new Error('Invalid text');clipboard.writeText(text);});
  return host;
}
module.exports={registerLanIpc};
