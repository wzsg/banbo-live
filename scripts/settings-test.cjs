'use strict'
// Offline integration check: electron scripts/settings-test.cjs
const {app,BrowserWindow}=require('electron')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const assert=require('node:assert/strict')
const session=require('../session.cjs'), original=session.createSession
const {createRelay}=require('../relay.cjs')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'banbo-settings-'))
app.setPath('userData',dir)
const lists={alpha:['first','shared'],beta:['shared','other']}
session.createSession=options=>original({...options,makeRelay(opts){
 const relay=createRelay(opts)
 return {...relay,setKey(key){if(!key)relay.setKey('')}}
},async request(method,url,data,token){
 if(url==='/v1/auth/logout')return {}
 const name=data?.username||token
 const user={username:name,uid:name==='alpha'?1:2,sid:name}
 return {access:name,user,hosts:lists[name].map(id=>({id,note:name+id}))}
}})
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function until(fn){
 for(let i=0;i<120;i++){if(await fn())return;await delay(50)}
 throw Error('Timeout: '+fn)
}
const run=(w,js)=>w.webContents.executeJavaScript(js)
app.on('web-contents-created',(_,wc)=>wc.on('console-message',d=>{if(d.level==='error')console.error(d.message)}))
require('../desktop.cjs')
async function verify(){
 await until(()=>BrowserWindow.getAllWindows().length)
 const main=BrowserWindow.getAllWindows()[0],home=js=>run(main,js)
 await until(()=>home("!!document.querySelector('#loginName')"))
 async function open(){
  await home("$('#openSettings').click()")
  await until(()=>main.getChildWindows().length)
  const w=main.getChildWindows()[0]
  await until(()=>run(w,"!!document.querySelector('#savePrefs')"))
  assert.ok(!w.isResizable()&&!w.isMaximizable()&&!w.isMinimizable())
  const child=js=>run(w,js)
  const overflow=await child(`Array.from(document.querySelectorAll('#settings nav button'),b=>{
   b.click();const p=document.querySelector('#settings article:not([hidden])')
   return [p.id,p.scrollWidth-p.clientWidth,p.scrollHeight-p.clientHeight]
  })`)
  console.log(overflow)
  assert.ok(overflow.every(([,x,y])=>!x&&(w.getContentSize()[1]<560||!y)))
  if(process.env.BANBO_QA_DIR&&!fs.existsSync(path.join(process.env.BANBO_QA_DIR,'prefs-'+overflow.length+'.png'))){
   await child("$('#tab1')?$('#tab1').click():$('#tab3').click()")
   await delay(180)
   fs.writeFileSync(path.join(process.env.BANBO_QA_DIR,'prefs-'+overflow.length+'.png'),(await w.webContents.capturePage()).toPNG())
  }
  return child
 }
 async function close(child){
  await child("$('#savePrefs').click()")
  await until(()=>home('!childOpen'))
 }
 async function login(name){
  await home(`accountRequest('login',{username:'${name}',remember:false}).then(enterDashboard)`)
  await until(()=>home("!!document.querySelector('.person.active')"))
  assert.deepEqual(await home('people.map(p=>p.id)'),lists[name])
  assert.ok(await home('people.every(p=>p.alias.startsWith(window.accountUser.username))'))
 }
 async function logout(){
  await home("accountRequest('logout').then(()=>signOutView())")
  assert.ok(await home("!people.length&&!selected&&!$('#app').textContent"))
 }
 let child=await open()
 assert.equal(await child("document.querySelectorAll('#settings nav button').length"),3)
 await child("$('#tab0').click();$('#prefLanguage').value='ko'")
 await close(child)
 await login('alpha')
 await home('selectHost(1)')
 await until(()=>home("host()?.id==='shared'"))
 child=await open()
 await child(`$('#tab4').click();const b=$('.keybind');b.focus();b.click();b.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyJ',ctrlKey:true,bubbles:true}))
 $('#tab1').click();$('#sizeRange').value='32';$('#sizeRange').dispatchEvent(new Event('input',{bubbles:true}));$('#type0').click();$('#tab6').click();$('#prefZone').value='Asia/Tokyo';$('#tab2').click();$('#restorePrefs').click();$('#tab1').click()`)
 assert.equal(await child("$('#preview').style.fontSize"),'32px')
 await close(child)
 assert.equal(await home('preferences.keys[0]'),'Ctrl+KeyJ')
 child=await open()
 await child("$('#tab1').click();$('#restorePrefs').click();$('#cancelPrefs').click()")
 await until(()=>home('!childOpen'))
 assert.equal(await home('sizes[0]'),32)
 await logout()
 await login('beta')
 assert.equal(await home('preferences.keys[0]'),'Ctrl+Comma')
 assert.equal(await home("fetch('/state?id=shared',{headers:{'X-Banbo-Session':'alpha'}}).then(r=>r.status)"),401)
 assert.deepEqual(await home('[sizes[0],preferences.types[0],host().zone,lang]'),[22,true,'Asia/Seoul','ko'])
 await logout()
 await login('alpha')
 assert.deepEqual(await home('[sizes[0],preferences.types[0],host().id,host().zone]'),[32,false,'shared','Asia/Tokyo'])
 await logout()
 child=await open()
 await child("$('#tab3').click();$('#useProxy').checked=true")
 await close(child)
 child=await open()
 assert.equal(await child("$('#useProxy').checked"),true)
 await child("$('#tab3').click();$('#restorePrefs').click()")
 await close(child)
 assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'proxy.json'))).enabled,false)
 console.log('PASS A -> B -> A, cancel, hotkeys, stale session and proxy reset')
}
verify().then(()=>app.exit(0)).catch(e=>{console.error(e);app.exit(1)})
