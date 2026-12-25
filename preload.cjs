'use strict'
const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('banboWindow',{
  fullscreen:()=>ipcRenderer.send('banbo:fullscreen'),
  minimize:()=>ipcRenderer.send('banbo:minimize'),
  maximize:()=>ipcRenderer.send('banbo:maximize'),
  close:()=>ipcRenderer.send('banbo:close'),
  check:()=>ipcRenderer.send('banbo:check'),
  releases:()=>ipcRenderer.send('banbo:releases'),
  proxy:()=>ipcRenderer.sendSync('banbo:proxy'),
  saveProxy:config=>ipcRenderer.invoke('banbo:proxy-save',config),
  testProxy:config=>ipcRenderer.invoke('banbo:proxy-test',config),
  state:()=>ipcRenderer.invoke('banbo:state'),
  onChange:callback=>ipcRenderer.on('banbo:change',(_,s)=>callback(s))
})

