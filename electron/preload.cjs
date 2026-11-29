const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ajandaAPI', {
  isDesktop: true,
  loadData: () => ipcRenderer.invoke('agenda:load'),
  saveData: (payload) => ipcRenderer.invoke('agenda:save', payload),
  openDataFolder: () => ipcRenderer.invoke('agenda:openDataFolder'),
  minimize: () => ipcRenderer.invoke('window:minimize'),
  toggleMaximize: () => ipcRenderer.invoke('window:toggleMaximize'),
  close: () => ipcRenderer.invoke('window:close'),
  getAlwaysOnTop: () => ipcRenderer.invoke('window:getAlwaysOnTop'),
  setAlwaysOnTop: (val) => ipcRenderer.invoke('window:setAlwaysOnTop', val),
  getCompactMode: () => ipcRenderer.invoke('window:getCompactMode'),
  setCompactMode: (val) => ipcRenderer.invoke('window:setCompactMode', val),
});
