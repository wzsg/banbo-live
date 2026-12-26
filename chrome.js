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
 if(!window.accountUser){window.drawLogin?.();return}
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

// Local delivery telemetry. Only a session token, stage and sequence numbers leave the renderer.
const observations=new Map()
let visibility
function noteStage(view,stage,seq){
 if(seq.length)desktop?.commentStage?.(view.session,stage,seq)
}
function trackComments(p){
 if(!desktop?.commentStage)return
 let view=observations.get(p.id)
 if(view?.session!==p.auditSession){
  view={session:p.auditSession,states:new Map()}
  observations.set(p.id,view)
 }
 for(const id of observations.keys())if(id!==p.id&&!people.some(x=>x.id===id))observations.delete(id)
 const received=[]
 for(const [kind,,,,seq] of p.stream){
  if(kind!==4||view.states.has(seq))continue
  view.states.set(seq,'pending')
  received.push(seq)
  while(view.states.size>1200)view.states.delete(view.states.keys().next().value)
 }
 noteStage(view,'received',received)
 if(!filters[4])noteStage(view,'filtered',received)
 if(p.paused)noteStage(view,'paused',received)
 p.view=view
}
function markRendered(p,feed){
 visibility?.disconnect()
 const view=p.view
 if(!view)return
 visibility=new IntersectionObserver(entries=>{
  const visible=[]
  for(const entry of entries){
   if(document.hidden||!entry.isIntersecting||!entry.target.isConnected||entry.intersectionRect.height<1)continue
   const seq=Number(entry.target.dataset.seq)
   if(view.states.get(seq)==='listed'){view.states.set(seq,'visible');visible.push(seq)}
  }
  noteStage(view,'visible',visible)
 },{root:feed})
 const listed=[]
 for(const node of feed.querySelectorAll('[data-seq]')){
  const seq=Number(node.dataset.seq)
  if(view.states.get(seq)==='pending'){view.states.set(seq,'listed');listed.push(seq)}
  if(view.states.get(seq)==='listed')visibility.observe(node)
 }
 noteStage(view,'listed',listed)
}
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&host()?.view&&$('#feed'))markRendered(host(),$('#feed'))
})
