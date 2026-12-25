'use strict'
Object.assign(korean,{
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
const eventNames=['礼物','关注','分享','进场','评论']
const sections=['常规','消息显示','互动提醒','快捷键','关于伴播']
Object.assign(paths,{
 monitor:'M4 3h16q2 0 2 2v11H2V5q0-2 2-2M12 16v5m-5 0h10',
 bubble:'M5 4h14q3 0 3 3v9q0 2-3 2H8l-6 4V7q0-3 3-3M8 11h.1m4 0h.1m4 0h.1',
 bell:'M5 10a7 7 0 0 1 14 0v4l2 4H3l2-4Zm5 11h4',
 keys:'M2 5h20v14H2ZM6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M8 15h8',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10v.3'
})
function defaults(){
 return {spacing:'standard',timestamps:true,highlight:true,types:eventNames.map(()=>true),alerts:[false,false,false,false]}
}
function readPreferences(){
 const result=defaults()
 try{
  const stored=JSON.parse(localStorage.getItem('banbo.display')||'{}')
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
 if(settings.open||!preferences.alerts.some(Boolean))return
 const event=p.stream.findLast(([kind,,,,seq])=>seq>previous&&preferences.alerts[kind])
 if(!event)return
 const [kind,name,message]=event
 hideAlert()
 const box=$('#interactionAlert')
 box.textContent=(name||tr('观众'))+' · '+eventText(kind,message)
 box.hidden=false
 alertTimer=setTimeout(hideAlert,3000)
}

let page=1
function openSettings(index=page){
 if($('dialog[open]'))return
 hideAlert()
 const person=host()
 const draft=structuredClone(preferences)
 const tabs=['monitor','bubble','bell','keys','info']
 const select=(id,label,options,value)=>`
  <label class="field">${tr(label)}<select id="${id}">${options.map(([v,t])=>`
  <option value="${v}" ${value===v?'selected':''}>${tr(t)}</option>`).join('')}</select></label>`
 const toggle=(id,label,checked)=>`<label class="field">${tr(label)}
  <input type="checkbox" role="switch" id="${id}" ${checked?'checked':''}></label>`
 const shortcuts=[['打开设置','Ctrl + ,'],['添加主播','Ctrl + N'],['暂停或继续滚动','Space'],['放大字号','Ctrl + ↑'],['缩小字号','Ctrl + ↓'],['切换全屏','F11'],['关闭对话框','Esc']]
 const pages=[
  select('prefLanguage','语言',[['zh-CN','简体中文'],['ko','한국어']],lang)+
  (person?select('prefZone','当前主播时区',zones,person.zone):''),
  `<h3>${tr('排版')}</h3>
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
  `<small>${tr('仅在伴播窗口内生效。')}</small>${shortcuts.map(([name,key])=>`<div class="field">${tr(name)}<kbd>${key}</kbd></div>`).join('')}`,
  `<h3>Banbo ${esc($('#appVersion').textContent)}</h3><p>TikTok LIVE · ${tr('直播仪表盘')}</p>
   ${desktop?`<button class="outline" id="aboutUpdates">${tr('版本与更新')}</button>`:''}`
 ]
 settings.innerHTML=`
  <div class="heading">${$('#openSettings').innerHTML}<span id="settingsTitle">${tr('设置')}</span><button id="dismissPrefs" aria-label="${tr('关闭')}">×</button></div>
  <div class="body"><nav role="tablist" aria-orientation="vertical" aria-label="${tr('设置')}">
  ${sections.map((t,i)=>`<button role="tab" id="tab${i}" aria-controls="pane${i}">${icon(tabs[i])}${tr(t)}</button>`).join('')}</nav>
  ${pages.map((html,i)=>`<article role="tabpanel" aria-labelledby="tab${i}" id="pane${i}"><h2>${tr(sections[i])}</h2>${html}</article>`).join('')}</div>
  <footer><button id="restorePrefs">${tr('恢复默认')}</button><div class="fill"></div>
  <button id="cancelPrefs">${tr('取消')}</button><button class="primary" id="savePrefs">${tr('确定')}</button></footer>`
 function show(i){
  page=i
  sections.forEach((_,j)=>{
   $('#pane'+j).hidden=i!==j
   $('#tab'+j).setAttribute('aria-selected',String(i===j))
   $('#tab'+j).tabIndex=i===j?0:-1
  })
  $('#tab'+i).focus()
 }
 sections.forEach((_,i)=>$('#tab'+i).onclick=()=>show(i))
 $('#settings nav').onkeydown=e=>{
  const next={ArrowUp:(page+4)%5,ArrowDown:(page+1)%5,Home:0,End:4}[e.key]
  if(next!==undefined){e.preventDefault();show(next)}
 }
 const slider=$('#sizeRange'),number=$('#sizeNumber')
 slider.oninput=()=>number.value=slider.value
 number.oninput=()=>slider.value=number.value
 number.onchange=()=>number.value=slider.value
 $('#dismissPrefs').onclick=$('#cancelPrefs').onclick=()=>settings.close()
 if(desktop)$('#aboutUpdates').onclick=()=>$('#updates').showModal()
 $('#restorePrefs').onclick=()=>{
  const values=defaults()
  slider.value=number.value=22
  $('#spacing').value=values.spacing
  $('#timestamps').checked=$('#highlight').checked=true
  values.types.forEach((v,k)=>$('#type'+k).checked=v)
  values.alerts.forEach((v,k)=>$('#alert'+k).checked=v)
  $('#prefLanguage').value='zh-CN'
  if(person)$('#prefZone').value='Asia/Seoul'
 }
 $('#savePrefs').onclick=()=>{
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
  preferences=draft
  localStorage.setItem('banbo.display',JSON.stringify(draft))
  sizes[0]=Number(slider.value)
  localStorage.setItem('banbo.size',sizes[0])
  lang=$('#prefLanguage').value
  localStorage.setItem('banbo.lang',lang)
  if(person){
   localStorage.setItem('banbo.zone.'+person.id,$('#prefZone').value)
   if(host()?.id===person.id)host().zone=$('#prefZone').value
  }
  settings.close()
  applyDisplay()
  paintChrome()
  if(host())render();else empty()
 }
 settings.showModal()
 show(index)
}
$('#openSettings').onclick=()=>openSettings()
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.altKey||e.metaKey||e.shiftKey||$('dialog[open]'))return
 if(e.key==='Escape'&&desktop&&windowInfo.fullscreen&&!e.repeat){
  e.preventDefault()
  desktop.fullscreen()
  return
 }
 const key=(e.ctrlKey?'Ctrl+':'')+e.code
 if(key==='Space'&&e.target.closest('button,input,select,a'))return
 const actions={'Ctrl+Comma':openSettings,'Ctrl+KeyN':add,F11:full}
 if($('#feed'))Object.assign(actions,{Space:pause,'Ctrl+ArrowUp':()=>zoom(2),'Ctrl+ArrowDown':()=>zoom(-2)})
 if(actions[key]){
  e.preventDefault()
  if(!e.repeat||e.code.startsWith('Arrow'))actions[key]()
 }
})
