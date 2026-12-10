const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', { quit: () => ipcRenderer.send('quit-app'), startLan: () => ipcRenderer.invoke('lan-start'), lanInfo: () => ipcRenderer.invoke('lan-info'), stopLan: () => ipcRenderer.invoke('lan-stop'), copyLan: text => ipcRenderer.invoke('lan-copy', text) });
