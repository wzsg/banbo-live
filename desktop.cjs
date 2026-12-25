'use strict'
const {app,BrowserWindow,Menu,dialog,shell,session}=require('electron')
const path=require('node:path')
const smoke=process.argv.includes('--banbo-smoke')
let win
if(smoke)app.setPath('userData',require('node:fs').mkdtempSync(path.join(app.getPath('temp'),'banbo-smoke-')))
if(!app.requestSingleInstanceLock())app.quit()
else{
  app.on('second-instance',()=>{if(win){win.restore();win.focus()}})
  app.on('window-all-closed',()=>app.quit())
  app.whenReady().then(async()=>{
    process.env.BANBO_PORT=smoke?'32189':'32188'
    process.env.BANBO_FILE=path.join(app.getPath('userData'),'accounts.json')
    const {server,addr}=require('./server.cjs')
    await require('node:events').once(server,'listening')
    const home='http://'+addr+'/'
    session.defaultSession.setPermissionRequestHandler((_wc,_permission,done)=>done(false))
    win=new BrowserWindow({width:1440,height:920,minWidth:980,minHeight:680,show:false,
      webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true}})
    win.webContents.setWindowOpenHandler(({url})=>{
      if(/^https:\/\/www\.tiktok\.com\/@[a-z0-9_.]+\/live$/.test(url))shell.openExternal(url)
      return {action:'deny'}
    })
    win.webContents.on('will-navigate',(e,url)=>{if(url!==home)e.preventDefault()})
    let check, status='启动后自动检查'
    function menu(text){
      status=text
      Menu.setApplicationMenu(Menu.buildFromTemplate([
        {label:'窗口',submenu:[{role:'togglefullscreen',label:'全屏'},{role:'reload',label:'刷新'},{role:'quit',label:'退出伴播'}]},
        {label:'伴播 v'+app.getVersion(),submenu:[
          {label:'检查更新',enabled:!!check,click:()=>check()},
          {label:status,enabled:false},
          {label:'版本记录',click:()=>shell.openExternal('https://github.com/wzsg/banbo-live/releases')}
        ]}
      ]))
      win.setTitle('伴播 v'+app.getVersion()+' · '+text)
    }
    await win.loadURL(home)
    if(smoke){
      const ok=await win.webContents.executeJavaScript("fetch('/health').then(r=>r.json()).then(h=>h.version)")
      const config= require('node:fs').readFileSync(path.join(process.resourcesPath,'app-update.yml'),'utf8')
      app.exit(ok===app.getVersion()&&config.includes('banbo-live')?0:1)
      return
    }
    win.maximize();win.show()
    if(app.isPackaged){
      const {autoUpdater}=require('electron-updater')
      check=require('./updates.cjs').configureUpdates(autoUpdater,menu)
      menu(status)
      setTimeout(check,5000)
      setInterval(check,6*3600000)
    }else menu('开发模式')
  }).catch(err=>{
    if(!smoke)dialog.showErrorBox('伴播启动失败',err.message)
    console.error(err.message)
    app.exit(1)
  })
}
