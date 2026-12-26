'use strict'
Object.assign(korean,{
 '代理账号':'프록시 계정','代理密码':'프록시 비밀번호','可选':'선택 사항','已保存，留空保留':'저장됨 · 비워 두면 유지',
 '修改地址或账号后请重新输入密码。':'주소 또는 계정 변경 시 비밀번호를 다시 입력하세요.',
 '网络代理':'네트워크 프록시','启用 SOCKS5':'SOCKS5 사용','服务器地址':'서버 주소','端口':'포트',
 '测试连接':'연결 테스트','正在测试…':'테스트 중…','连接失败，请检查代理和网络。':'연결 실패. 프록시 및 네트워크를 확인하세요.',
 '请输入有效的主机名、IPv4 地址和端口。':'유효한 호스트 이름 또는 IPv4 주소와 포트를 입력하세요.',
 '代理已连通，伴播服务返回 HTTP ':'프록시 연결 성공. Banbo 서버 응답 HTTP ',
 '当前未启用':'현재 사용 안 함','当前代理':'현재 프록시','保存失败，请检查地址、端口和文件权限。':'저장 실패. 주소, 포트 및 파일 권한을 확인하세요.',
 '测试检查伴播服务连接。代理只影响本机网络。':'Banbo 서버 연결을 확인합니다. 프록시는 이 기기에만 적용됩니다.',
 '设置':'설정','常规':'일반','消息显示':'메시지 표시','互动提醒':'활동 알림','快捷键':'단축키','关于伴播':'Banbo 정보',
 '排版':'텍스트 스타일','消息字号':'글자 크기','行间距':'줄 간격','紧凑':'좁게','标准':'보통','宽松':'넓게',
 '显示时间戳':'시간 표시','消息类型':'메시지 유형','高亮最新消息':'최신 메시지 강조',
 '恢复默认':'기본값 복원','确定':'확인','当前主播时区':'현재 방송 시간대',
 '应用内提醒':'앱 내 알림','只提醒当前主播的新互动，不播放声音。':'현재 방송의 새 활동만 소리 없이 알려줍니다.',
 '至少选择一种消息类型':'메시지 유형을 하나 이상 선택하세요.',
 '打开设置':'설정 열기','暂停或继续滚动':'스크롤 일시정지 또는 재개','关闭对话框':'대화 상자 닫기',
 '仅在伴播窗口内生效。':'Banbo 창에서만 사용할 수 있습니다.','版本与更新':'버전 및 업데이트'
})
const settings=$('#settings')
const settingsWindow=!!desktop&&location.hash==='#preferences'
const context=settingsWindow?desktop.context():null
const hotkeys=['Ctrl+Comma','Ctrl+KeyN','Space','Ctrl+ArrowUp','Ctrl+ArrowDown','F11']
Object.assign(korean,{
 '应用设置':'앱 설정','账号设置':'계정 설정','直播偏好':'방송 환경','本机所有账号共用':'이 PC의 모든 계정에 적용',
 '仅对当前账号生效':'현재 계정에만 적용','跟随默认时区':'기본 시간대 사용','默认时区':'기본 시간대','时间格式':'시간 형식','24 小时制':'24시간제','12 小时制':'12시간제',
 '放弃未保存的修改？':'저장하지 않은 변경 사항을 버릴까요?',
 '代理凭据加密保存在本机，保存后重新连接。':'인증 정보는 이 PC에 암호화하여 저장하고 저장 후 다시 연결합니다.',
 '快捷键已被占用':'이미 사용 중인 단축키입니다','按下新快捷键':'새 단축키 입력',
 '伴播设置':'Banbo 설정'
})
function profileKey(key){
 const uid=window.accountUser?.uid
 return Number.isSafeInteger(uid)&&uid>0?'banbo.user.'+uid+'.'+key:null
}
function userGet(key){const k=profileKey(key);return k?localStorage.getItem(k):null}
function userSet(key,value){const k=profileKey(key);if(k)localStorage.setItem(k,value)}
function loadProfile(){
 preferences=readPreferences()
 sizes[0]=Math.max(18,Math.min(72,Number(userGet('size'))||22))
 selected=userGet('selected')||''
 applyDisplay()
}

const eventNames=['礼物','关注','分享','进场','评论']
const sections=['常规','消息显示','互动提醒','网络代理','快捷键','关于伴播','直播偏好']
Object.assign(paths,{
 network:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
 monitor:'M4 3h16q2 0 2 2v11H2V5q0-2 2-2M12 16v5m-5 0h10',
 bubble:'M5 4h14q3 0 3 3v9q0 2-3 2H8l-6 4V7q0-3 3-3M8 11h.1m4 0h.1m4 0h.1',
 bell:'M5 10a7 7 0 0 1 14 0v4l2 4H3l2-4Zm5 11h4',
 keys:'M2 5h20v14H2ZM6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M8 15h8',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10v.3'
})
function defaults(){
 return {keys:[...hotkeys],zone:'Asia/Seoul',hour12:false,spacing:'standard',timestamps:true,highlight:true,types:eventNames.map(()=>true),alerts:[false,false,false,false]}
}
function readPreferences(){
 const result=defaults()
 try{
  const stored=JSON.parse(userGet('display')||'{}')
  if(zones.some(([id])=>id===stored.zone))result.zone=stored.zone
  result.hour12=stored.hour12===true
  if(Array.isArray(stored.keys)&&stored.keys.length===hotkeys.length&&new Set(stored.keys).size===hotkeys.length&&stored.keys.every(k=>typeof k==='string'))result.keys=stored.keys
  if(['standard','compact','loose'].includes(stored.spacing))result.spacing=stored.spacing
  for(const key of ['timestamps','highlight'])if(typeof stored[key]==='boolean')result[key]=stored[key]
  for(const key of ['types','alerts']){
   const values=stored[key]
   if(Array.isArray(values)&&values.length===result[key].length&&values.every(v=>typeof v==='boolean'))result[key]=values
  }
  if(!result.types.some(Boolean))result.types=defaults().types
 }catch{}
 return result
}
let preferences=readPreferences()
function applyDisplay(){
 filters=preferences.types
 for(const mode of ['compact','loose'])app.classList.toggle(mode,preferences.spacing===mode)
 app.classList.toggle('noTime',!preferences.timestamps)
 app.classList.toggle('highlight',preferences.highlight)
}
applyDisplay()
let alertTimer
function hideAlert(){
 clearTimeout(alertTimer)
 $('#interactionAlert').hidden=true
}
function notifyEvents(p,previous){
 if(childOpen||settings.open||!preferences.alerts.some(Boolean))return
 const event=p.stream.findLast(([kind,,,,seq])=>seq>previous&&preferences.alerts[kind])
 if(!event)return
 const [kind,name,message]=event
 hideAlert()
 const box=$('#interactionAlert')
 box.textContent=(name||tr('观众'))+' · '+eventText(kind,message)
 box.hidden=false
 alertTimer=setTimeout(hideAlert,3000)
}

let page,childOpen=false
function reloadSettings(){
 const changed=lang!==localStorage.getItem('banbo.lang')
 lang=localStorage.getItem('banbo.lang')==='ko'?'ko':'zh-CN'
 paintChrome()
 if(!window.accountUser){if(changed)window.drawLogin?.();return}
 loadProfile()
 if(host())render();else empty()
}
function openSettings(index){
 if($('dialog[open]'))return
 hideAlert()
 if(desktop&&!settingsWindow){
  childOpen=true
  desktop.preferences({id:host()?.id,index})
  return
 }
 const signed=!!window.accountUser
 const person=settingsWindow?context.id:host()?.id
 const draft=structuredClone(preferences)
 const tabs=['monitor','bubble','bell','network','keys','info','clock']
 const globalTabs=desktop?[0,3,5]:[0,5],personal=signed?[6,1,2,4]:[]
 const visible=globalTabs.concat(personal)
 const select=(id,label,options,value)=>`
  <label class="field">${tr(label)}<select id="${id}">${options.map(([v,t])=>`
  <option value="${v}" ${value===v?'selected':''}>${tr(t)}</option>`).join('')}</select></label>`
 const toggle=(id,label,checked)=>`<label class="field">${tr(label)}
  <input type="checkbox" role="switch" id="${id}" ${checked?'checked':''}></label>`
 const shortcuts=['打开设置','添加主播','暂停或继续滚动','放大字号','缩小字号','切换全屏','关闭对话框']
 const pages=[
  select('prefLanguage','语言',[['zh-CN','简体中文'],['ko','한국어']],lang),
  `<div id="preview"><span>18:42　</span><b>小雨</b>　今天几点开播？<br><span>18:43　</span><b>민지</b>　안녕하세요!</div>
  <div class="field"><label for="sizeRange">${tr('消息字号')}</label><div class="row">
   <input id="sizeRange" type="range" min="18" max="72" value="${sizes[0]}">
   <input id="sizeNumber" aria-label="${tr('消息字号')}" type="number" min="18" max="72" value="${sizes[0]}">px
  </div></div>
  ${select('spacing','行间距',[['compact','紧凑'],['standard','标准'],['loose','宽松']],draft.spacing)}
  ${toggle('timestamps','显示时间戳',draft.timestamps)}
  <hr><h3>${tr('消息类型')}</h3>
  <div class="types">${[4,0,1,2,3].map(k=>`<label><input type="checkbox" id="type${k}" ${draft.types[k]?'checked':''}>${tr(eventNames[k])}</label>`).join('')}</div>
  ${toggle('highlight','高亮最新消息',draft.highlight)}`,
  `<h3>${tr('应用内提醒')}</h3><p>${tr('只提醒当前主播的新互动，不播放声音。')}</p>
   ${draft.alerts.map((v,k)=>toggle('alert'+k,eventNames[k],v)).join('')}`,
  `<small>${tr('仅在伴播窗口内生效。')}</small>${shortcuts.map((name,i)=>`<div class="field">${tr(name)}${i<hotkeys.length?'<button class="keybind outline" data-key="'+i+'"></button>':'<kbd>Esc</kbd>'}</div>`).join('')}`,
  `<h3>Banbo ${esc($('#appVersion').textContent)}</h3><p>TikTok LIVE · ${tr('直播仪表盘')}</p>
   ${desktop?`<button class="outline" id="aboutUpdates">${tr('版本与更新')}</button>`:''}`
 ]
 pages.splice(3,0,'')
 pages.push(select('defaultZone','默认时区',zones,draft.zone)+
  (person?select('prefZone','当前主播时区',[['','跟随默认时区'],...zones],userGet('zone.'+person)||''):'')+
  select('hourFormat','时间格式',[['24','24 小时制'],['12','12 小时制']],draft.hour12?'12':'24'))
 const network=desktop?.proxy()
 if(network){

  const {saved,active}=network
  pages[3]=`
   <small>${active.enabled?tr('当前代理')+' · '+esc(active.host)+':'+active.port:tr('当前未启用')}</small>
   ${toggle('useProxy','启用 SOCKS5',saved.enabled)}
   <label class="field">${tr('服务器地址')}<input id="proxyHost" type="text" maxlength="253" spellcheck="false" value="${esc(saved.host)}"></label>
   <label class="field">${tr('端口')}<input id="proxyPort" type="number" min="1" max="65535" value="${saved.port}"></label>
   <label class="field">${tr('代理账号')}<input id="proxyUser" autocomplete="off" placeholder="${tr('可选')}" value="${esc(saved.username)}"></label>
   <label class="field">${tr('代理密码')}<input id="proxyPassword" type="password" autocomplete="new-password" placeholder="${tr(saved.hasPassword?'已保存，留空保留':'可选')}"></label>
   <div class="row"><button class="outline" id="testProxy">${tr('测试连接')}</button><small role="status" id="proxyResult"></small></div>
   <p>${tr('代理凭据加密保存在本机，保存后重新连接。')}</p>
   `
 }
 const tab=i=>`<button role="tab" id="tab${i}" aria-controls="pane${i}">${icon(tabs[i])}${tr(sections[i])}</button>`
 settings.innerHTML=`
  <div class="heading">${$('.wordmark svg').outerHTML}<span id="settingsTitle">${tr('伴播设置')}</span><button id="dismissPrefs" aria-label="${tr('关闭')}">×</button></div>
  <div class="body"><nav role="tablist" aria-orientation="vertical" aria-label="${tr('设置')}">
  <strong>${tr('应用设置')}</strong>${globalTabs.map(tab).join('')}
  ${signed?`<hr><strong>${tr('账号设置')}<small>@${esc(window.accountUser.username)}</small></strong>${personal.map(tab).join('')}`:''}</nav>
  ${visible.map(i=>`<article role="tabpanel" aria-labelledby="tab${i}" id="pane${i}"><h2>${tr(sections[i])}</h2><small class="scope">${tr(globalTabs.includes(i)?'本机所有账号共用':'仅对当前账号生效')}</small>${pages[i]}</article>`).join('')}</div>
  <footer><button id="restorePrefs">${tr('恢复默认')}</button><div class="fill"></div>
  <button id="cancelPrefs">${tr('取消')}</button><button class="primary" id="savePrefs">${tr('确定')}</button></footer>`
 function show(i){
  page=i
  $('#restorePrefs').hidden=i===5
  visible.forEach(j=>{
   $('#pane'+j).hidden=i!==j
   $('#tab'+j).setAttribute('aria-selected',String(i===j))
   $('#tab'+j).tabIndex=i===j?0:-1
  })
  $('#tab'+i).focus()
 }
 visible.forEach(i=>$('#tab'+i).onclick=()=>show(i))
 $('#settings nav').onkeydown=e=>{
  const n=visible.length,pos=visible.indexOf(page)
  const next={ArrowUp:(pos+n-1)%n,ArrowDown:(pos+1)%n,Home:0,End:n-1}[e.key]
  if(next!==undefined){e.preventDefault();show(visible[next])}
 }
 const slider=$('#sizeRange'),number=$('#sizeNumber')
 function preview(){
  if(!signed)return
  const el=$('#preview')
  el.style.fontSize=slider.value+'px'
  el.style.lineHeight=({compact:1.2,standard:1.45,loose:1.7})[$('#spacing').value]
  for(const span of el.querySelectorAll('span'))span.hidden=!$('#timestamps').checked
 }
 function drawKeys(){
  for(const b of settings.querySelectorAll('.keybind')){
   const i=Number(b.dataset.key)
   b.textContent=draft.keys[i].replace('Key','').replace('Comma',',').replace('ArrowUp','↑').replace('ArrowDown','↓')
   b.onclick=()=>{b.dataset.listen='1';b.textContent=tr('按下新快捷键')}
   b.onblur=()=>{delete b.dataset.listen;drawKeys()}
   b.onkeydown=e=>{
    if(!b.dataset.listen)return
    e.preventDefault();e.stopPropagation()
    if(e.code==='Escape'){b.blur();return}
    if(e.altKey||e.metaKey||e.shiftKey||!(/^(Space|F([1-9]|1[0-2]))$/.test(e.code)||e.ctrlKey&&/^(Key[A-Z]|Comma|ArrowUp|ArrowDown|Digit[0-9])$/.test(e.code)&&e.code!=='KeyR'))return
    const key=(e.ctrlKey?'Ctrl+':'')+e.code
    if(draft.keys.some((v,j)=>j!==i&&v===key)){b.textContent=tr('快捷键已被占用');return}
    draft.keys[i]=key;b.blur()
   }
  }
 }
 if(signed){
  slider.oninput=()=>number.value=slider.value
  number.oninput=()=>slider.value=number.value
  number.onchange=()=>number.value=slider.value
  settings.oninput=preview
  preview();drawKeys()
 }
 function finish(saved=false){
  if(settingsWindow)desktop.finish(saved)
  else{settings.close();if(saved)reloadSettings()}
 }
 const snapshot=()=>JSON.stringify([draft.keys,...Array.from(settings.querySelectorAll('input,select'),el=>el.type==='checkbox'?el.checked:el.value)])
 const initial=snapshot()
 const dismiss=()=>{if(!settings.inert&&(snapshot()===initial||confirm(tr('放弃未保存的修改？'))))finish()}
 if(settingsWindow)desktop.onDismiss(dismiss)
 $('#dismissPrefs').onclick=dismiss
 $('#cancelPrefs').onclick=()=>finish()
 settings.oncancel=e=>{e.preventDefault();dismiss()}
 settings.onkeydown=e=>{
  if(e.isComposing)return
  if(e.key==='Escape'){e.preventDefault();finish()}
  else if(e.key==='Enter'&&!e.target.closest('button,select')){e.preventDefault();$('#savePrefs').click()}
 }
 const proxyInput=()=>({enabled:$('#useProxy').checked,host:$('#proxyHost').value.trim(),port:$('#proxyPort').valueAsNumber,username:$('#proxyUser').value,password:$('#proxyPassword').value})
 if(network){
  const result=$('#proxyResult'),test=$('#testProxy')
  settings.onclose=()=>{$('#proxyPassword').value=''}
  $('#proxyUser').oninput=$('#proxyPassword').oninput=$('#proxyHost').oninput=$('#proxyPort').oninput=()=>result.textContent=''
  test.onclick=async()=>{
   const value=proxyInput()
   test.disabled=true
   result.textContent=tr('正在测试…')
   try{
    const {status}=await desktop.testProxy(value)
    result.textContent=status?tr('代理已连通，伴播服务返回 HTTP ')+status:tr('连接失败，请检查代理和网络。')
   }catch{result.textContent=tr('请输入有效的主机名、IPv4 地址和端口。')}
   finally{
    if(JSON.stringify(value)!==JSON.stringify(proxyInput()))result.textContent=''
    test.disabled=false
   }
  }
 }
 if(desktop)$('#aboutUpdates').onclick=()=>$('#updates').showModal()
 $('#restorePrefs').onclick=()=>{
  if(page===3){
   $('#useProxy').checked=false
   $('#proxyHost').value='127.0.0.1'
   $('#proxyPort').value=1080
   $('#proxyUser').value=$('#proxyPassword').value=''
   $('#proxyResult').textContent=''
  }
  if(page===0)$('#prefLanguage').value='zh-CN'
  if(page===6){
   $('#defaultZone').value='Asia/Seoul'
   if(person)$('#prefZone').value=''
   $('#hourFormat').value='24'
  }
  if(page===1){
   slider.value=number.value=22
   $('#spacing').value='standard'
   $('#timestamps').checked=$('#highlight').checked=true
   eventNames.forEach((_,k)=>$('#type'+k).checked=true)
   preview()
  }
  if(page===2)draft.alerts.forEach((_,k)=>$('#alert'+k).checked=false)
  if(page===4){draft.keys=[...hotkeys];drawKeys()}
 }
 $('#savePrefs').onclick=async()=>{
  if(signed){
   draft.zone=$('#defaultZone').value
   draft.hour12=$('#hourFormat').value==='12'
   draft.types=eventNames.map((_,k)=>$('#type'+k).checked)
   if(!draft.types.some(Boolean)){
    show(1)
    const first=$('#type4')
    first.setCustomValidity(tr('至少选择一种消息类型'))
    first.reportValidity()
    first.setCustomValidity('')
    return
   }
   draft.alerts=draft.alerts.map((_,k)=>$('#alert'+k).checked)
   draft.spacing=$('#spacing').value
   draft.timestamps=$('#timestamps').checked
   draft.highlight=$('#highlight').checked
  }
  if(network){
   const value=proxyInput()
   const saved=network.saved
   if(value.username&&!value.password&&(!saved.hasPassword||value.username!==saved.username||value.host!==saved.host||value.port!==saved.port)){
    show(3)
    $('#proxyResult').textContent=tr('修改地址或账号后请重新输入密码。')
    $('#proxyPassword').focus()
    return
   }
   if(Object.keys(value).some(k=>value[k]!== (saved[k]??''))){
    settings.inert=true
    try{
     if(!await desktop.saveProxy(value))throw Error()
    }catch{
     show(3)
     $('#proxyResult').textContent=tr('保存失败，请检查地址、端口和文件权限。')
     return
    }finally{settings.inert=false}
   }
  }
  if(signed){
   userSet('display',JSON.stringify(draft))
   userSet('size',slider.value)
   if(person){
    const key='zone.'+person
    if($('#prefZone').value)userSet(key,$('#prefZone').value)
    else localStorage.removeItem(profileKey(key))
   }
  }
  localStorage.setItem('banbo.lang',$('#prefLanguage').value)
  finish(true)
 }
 if(settingsWindow){
  document.body.classList.add('preferencesWindow')
  document.title=tr('伴播设置')
  settings.show()
 }else settings.showModal()
 show(visible.includes(index)?index:signed?1:desktop?3:0)
}
if(settingsWindow){
 if(context){
  window.accountUser=context.user
  loadProfile()
  openSettings(context.index)
 }
}else{
 desktop?.onFinish(saved=>{childOpen=false;if(saved)reloadSettings()})
 $('#openSettings').onclick=()=>openSettings()
 document.addEventListener('keydown',e=>{
  if(e.isComposing||e.altKey||e.metaKey||e.shiftKey||$('dialog[open]')||childOpen)return
  if(e.key==='Escape'&&desktop&&windowInfo.fullscreen&&!e.repeat){e.preventDefault();desktop.fullscreen();return}
  const key=(e.ctrlKey?'Ctrl+':'')+e.code
  if(key==='Space'&&e.target.closest('button,input,select,a'))return
  const actions=[openSettings,add,pause,()=>zoom(2),()=>zoom(-2),full]
  const i=preferences.keys.indexOf(key)
  if(i<0||(!window.accountUser&&i!==0)||(i>=2&&i<=4&&!$('#feed')))return
  e.preventDefault()
  if(!e.repeat||i===3||i===4)actions[i]()
 })
}
