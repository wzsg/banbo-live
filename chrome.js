'use strict'
const desktop=window.banboWindow
const control=id=>document.getElementById(id)
let windowInfo={status:'启动后自动检查'}
function caption(id,text){
 const el=control(id)
 el.title=tr(text);el.setAttribute('aria-label',el.title)
}
function paintChrome(info){
 if(info)windowInfo=info
 document.documentElement.lang=lang
 document.title=tr('伴播')+' · '+tr('直播仪表盘')
 control('brandName').textContent=tr('伴播')
 control('language').value=lang
 caption('language','语言')
 caption('openSettings','设置')
 if(!desktop)return
 const restored=windowInfo.maximized||windowInfo.fullscreen
 caption('maximizeWindow',restored?'还原':'最大化')
 caption('minimizeWindow','最小化')
 caption('closeWindow','关闭')
 caption('dismissUpdates','关闭')
 control('maximizeWindow').querySelector('path').setAttribute('d',restored?'M5 4V2H14V11H12 M2 5H11V14H2Z':'M3 3H13V13H3Z')
 control('updateState').textContent=updateText(windowInfo.status)
 control('checkUpdates').textContent=tr('检查更新')
 control('releaseNotes').textContent=tr('版本记录')
}
control('language').onchange=e=>{
 lang=e.target.value==='ko'?'ko':'zh-CN'
 localStorage.setItem('banbo.lang',lang)
 paintChrome()
 if(host())render();else empty()
}
if(desktop){
 control('closeWindow').onclick=()=>desktop.close()
 control('maximizeWindow').onclick=()=>desktop.maximize()
 control('minimizeWindow').onclick=()=>desktop.minimize()
 control('checkUpdates').onclick=()=>desktop.check()
 control('releaseNotes').onclick=()=>desktop.releases()
 control('version').onclick=()=>control('updates').showModal()
 desktop.onChange(paintChrome)
 desktop.state().then(paintChrome)
}else{
 control('windowActions').hidden=true
 control('version').disabled=true
}
paintChrome()
