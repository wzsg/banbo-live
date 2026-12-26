'use strict'
const {app,BrowserWindow,Menu,dialog,shell,session,ipcMain,safeStorage}=require('electron')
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
    const proxy=require('./proxy.cjs')
    const proxyFile=path.join(app.getPath('userData'),'proxy.json')
    const activeProxy=proxy.read(proxyFile,safeStorage)
    let savedProxy=activeProxy
    const bridge=await proxy.configureSessions(session,activeProxy)
    if(bridge)app.once('will-quit',()=>bridge.close(true).catch(()=>{}))
    const commentLog=require('./comment-log.cjs').createCommentLog(path.join(app.getPath('userData'),'logs'))
    app.once('will-quit',commentLog.close)
    const {server,addr,session:account}=require('./server.cjs').start(proxy.connectorOptions(activeProxy),commentLog.write,safeStorage)
    await require('node:events').once(server,'listening')
    const home='http://'+addr+'/'
    session.defaultSession.setPermissionRequestHandler((_wc,_permission,done)=>done(false))
    Menu.setApplicationMenu(null)
    win=new BrowserWindow({frame:false,backgroundColor:"#171a31",width:420,height:600,minWidth:380,minHeight:480,resizable:false,show:false,
      webPreferences:{preload:path.join(__dirname,"preload.cjs"),nodeIntegration:false,contextIsolation:true,sandbox:true}})
    win.webContents.setWindowOpenHandler(({url})=>{
      if(/^https:\/\/www\.tiktok\.com\/@[a-z0-9_.]+\/live$/.test(url))shell.openExternal(url)
      return {action:'deny'}
    })
    win.webContents.on('will-navigate',(e,url)=>{if(url!==home)e.preventDefault()})
    let check, status='启动后自动检查'

    const current=()=>({maximized:win.isMaximized(),fullscreen:win.isFullScreen(),status,version:app.getVersion()})
    function sendState(){
      if(!win.isDestroyed())win.webContents.send('banbo:change',current())
    }
    function updateStatus(text){status=text;sendState()}
    function trusted(e){return !win.isDestroyed()&&e.sender===win.webContents&&e.senderFrame===win.webContents.mainFrame&&e.senderFrame.url===home}
    ipcMain.on('banbo:layout',e=>{
      if(!trusted(e))return
      const signed=account.authorized()
      if(signed){
        win.setResizable(true);win.setMinimumSize(980,680);win.setSize(1440,920);win.center();win.maximize()
      }else{
        win.setFullScreen(false);win.unmaximize();win.setMinimumSize(380,480)
        win.setSize(420,600);win.center();win.setResizable(false)
      }
    })
    ipcMain.on('banbo:comment-stage',(e,...args)=>{if(trusted(e))commentLog.display(...args)})
    ipcMain.on('banbo:proxy',e=>{
      e.returnValue=trusted(e)?{active:proxy.publicConfig(activeProxy),saved:proxy.publicConfig(savedProxy)}:null
    })
    ipcMain.handle('banbo:proxy-save',(e,config)=>{
      if(!trusted(e))return false
      savedProxy=proxy.save(proxyFile,config,safeStorage,savedProxy)
      return true
    })
    ipcMain.handle('banbo:proxy-test',(e,config)=>trusted(e)?proxy.testProxy(proxy.resolve(config,savedProxy)):null)
    ipcMain.handle('banbo:state',e=>trusted(e)?current():null)
    for(const [key,fn] of Object.entries({
      fullscreen:()=>win.setFullScreen(!win.isFullScreen()),
      minimize:()=>win.minimize(),
      maximize:()=>win.isFullScreen()?win.setFullScreen(false):win.isMaximized()?win.unmaximize():win.maximize(),
      close:()=>win.close(),
      check:()=>check?.(),
      releases:()=>shell.openExternal('https://github.com/wzsg/banbo-live/releases')
    }))ipcMain.on('banbo:'+key,e=>{if(trusted(e))fn()})
    for(const event of ['maximize','unmaximize','enter-full-screen','leave-full-screen','restore'])win.on(event,sendState)
    win.webContents.on('before-input-event', (event,input)=>{
      if(input.type!=='keyDown'||input.isAutoRepeat)return
      if(input.key==='F11'&&account.authorized()){
        event.preventDefault();win.setFullScreen(!win.isFullScreen())
      }
      if(input.control&&input.key.toLowerCase()==='r'){event.preventDefault();win.reload()}
    })
    await win.loadURL(home)
    if(smoke){
      const ok=await win.webContents.executeJavaScript("fetch('/health').then(r=>r.json()).then(h=>h.version)")
      const config=app.isPackaged?require('node:fs').readFileSync(path.join(process.resourcesPath,'app-update.yml'),'utf8'):require('./package.json').repository
      const login=await win.webContents.executeJavaScript("(async()=>{for(let i=0;i<80&&!document.querySelector('#loginName');i++)await new Promise(r=>setTimeout(r,50));return !!document.querySelector('#loginPassword')&&!!document.querySelector('#rememberMe')})()")
      const ui=await win.webContents.executeJavaScript("(async()=>{const s=await window.banboWindow.state();document.querySelector('#language').value='ko';document.querySelector('#language').dispatchEvent(new Event('change'));const gear=document.querySelector('#openSettings');if(document.querySelector('.authSubmit').textContent!=='로그인')return false;document.querySelector('.authTabs button:last-child').click();if(!document.querySelector('#confirmPassword')||document.querySelector('#loginForm').getBoundingClientRect().bottom>innerHeight)return false;gear.click();const ok=document.querySelector('#settings').open && document.querySelector('#tab1').textContent==='메시지 표시';document.querySelector('#cancelPrefs').click();return ok && s?.version===document.querySelector('#appVersion').textContent.slice(1)&&document.documentElement.lang==='ko'&&document.querySelector('#closeWindow').title==='닫기'})()")
      app.exit(login&&ui&&ok===app.getVersion()&&config.includes('banbo-live')?0:1)
      return
    }
    win.show()
    if(app.isPackaged){
      const {autoUpdater}=require('electron-updater')
      check=require('./updates.cjs').configureUpdates(autoUpdater,updateStatus)
      sendState()
      setTimeout(check,5000)
      setInterval(check,6*3600000)
    }else updateStatus('开发模式')
  }).catch(err=>{
    if(!smoke)dialog.showErrorBox('伴播启动失败',err.message)
    console.error(err.message)
    app.exit(1)
  })
}

