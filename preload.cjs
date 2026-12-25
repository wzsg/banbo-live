'use strict'
const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('banboWindow',{
  fullscreen:()=>ipcRenderer.send('banbo:fullscreen'),
  minimize:()=>ipcRenderer.send('banbo:minimize'),
  maximize:()=>ipcRenderer.send('banbo:maximize'),
  close:()=>ipcRenderer.send('banbo:close'),
  check:()=>ipcRenderer.send('banbo:check'),
  releases:()=>ipcRenderer.send('banbo:releases'),
  state:()=>ipcRenderer.invoke('banbo:state'),
  onChange:callback=>ipcRenderer.on('banbo:change',(_,s)=>callback(s))
})

