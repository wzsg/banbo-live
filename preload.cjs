'use strict'
const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('banboWindow',{
  preferences:data=>ipcRenderer.send('banbo:preferences',data),
  context:()=>ipcRenderer.sendSync('banbo:context'),
  finish:saved=>ipcRenderer.send('banbo:finish',saved),
  onDismiss:callback=>ipcRenderer.on('banbo:dismiss',()=>callback()),
  onFinish:callback=>ipcRenderer.on('banbo:finished',(_,saved)=>callback(saved)),
  layout:()=>ipcRenderer.send('banbo:layout'),
  fullscreen:()=>ipcRenderer.send('banbo:fullscreen'),
  minimize:()=>ipcRenderer.send('banbo:minimize'),
  maximize:()=>ipcRenderer.send('banbo:maximize'),
  close:()=>ipcRenderer.send('banbo:close'),
  check:()=>ipcRenderer.send('banbo:check'),
  releases:()=>ipcRenderer.send('banbo:releases'),
  proxy:()=>ipcRenderer.sendSync('banbo:proxy'),
  saveProxy:config=>ipcRenderer.invoke('banbo:proxy-save',config),
  testProxy:config=>ipcRenderer.invoke('banbo:proxy-test',config),
  commentStage:(session,stage,seq)=>ipcRenderer.send('banbo:comment-stage',session,stage,seq),
  state:()=>ipcRenderer.invoke('banbo:state'),
  onChange:callback=>ipcRenderer.on('banbo:change',(_,s)=>callback(s))
})

