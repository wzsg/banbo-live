'use strict'
const accountText=(zh,ko)=>lang==='ko'?ko:zh
const authRoot=$('#signin')
let registering=false,rememberMe=true,authBusy=false
const accountDialog=document.createElement('dialog')
accountDialog.id='accountDialog'
document.body.append(accountDialog)
function accountError(code){
 const t=accountText
 return ({
  USERNAME:t('用户名须为 3–32 位字母、数字或下划线','아이디는 영문, 숫자, 밑줄 3~32자입니다.'),
  PASSWORD:t('密码须为 12–128 个字符','비밀번호는 12~128자여야 합니다.'),
  MATCH:t('两次输入的密码不一致','비밀번호가 일치하지 않습니다.'),
  CURRENT:t('当前密码不正确','현재 비밀번호가 올바르지 않습니다.'),
  UNCHANGED:t('新密码不能与当前密码相同','새 비밀번호는 현재 비밀번호와 달라야 합니다.'),
  CREDENTIALS:t('用户名或密码不正确','아이디 또는 비밀번호를 확인하세요.'),
  TAKEN:t('该用户名已被注册','이미 사용 중인 아이디입니다.'),
  CLOSED:t('暂未开放注册','회원가입이 일시 중지되었습니다.'),
  PENDING:t('账号等待管理员审核','관리자 승인 대기 중입니다.'),
  REJECTED:t('注册申请未通过，请联系管理员','가입 신청이 거절되었습니다. 관리자에게 문의하세요.'),
  DISABLED:t('账号已停用，请联系管理员','계정이 비활성화되었습니다. 관리자에게 문의하세요.'),
  QUOTA:t('已超出主播数量上限，请先移除部分主播','크리에이터 한도를 초과했습니다.'),
  DUPLICATE:t('该主播已在列表中','이미 추가된 크리에이터입니다.'),
  INVALID:t('请检查输入内容','입력 내용을 확인하세요.'),
  STORAGE:t('无法加密保存，请取消自动登录后重试','암호화할 수 없습니다. 자동 로그인을 해제하세요.'),
  AUTH:t('登录已过期，请重新登录','세션이 만료되었습니다. 다시 로그인하세요.'),
  LIMIT:t('操作过于频繁，请稍后再试','요청이 너무 많습니다. 잠시 후 다시 시도하세요.'),
  NETWORK:t('连接失败，请检查网络或代理','네트워크 또는 프록시를 확인하세요.')
 })[code]||t('操作失败，请重试','다시 시도하세요.')
}
async function accountRequest(route,data={}){
 const owner=window.accountUser
 if(owner)data={...data,sidOwner:owner.sid}
 let response
 try{response=await fetch('/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})}
 catch{throw Error(accountError('NETWORK'))}
 const result=await response.json()
 if(owner!==window.accountUser)throw Error(accountError('AUTH'))
 if(!response.ok){
  if(result.error==='AUTH'&&window.accountUser)signOutView()
  throw Error(accountError(result.error))
 }
 return result
}
function passwordField(id,label,auto='new-password'){
 return `<label for="${id}">${label}</label><div class="pwd"><input id="${id}" type="password" required autocomplete="${auto}" placeholder="${accountText('12–128 个字符','12~128자')}"><button type="button" aria-label="${accountText('显示密码','비밀번호 표시')}" aria-pressed="false" onclick="toggleSecret(this)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M2 12Q12-3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></button></div>`
}
function toggleSecret(button){
 const input=button.previousElementSibling
 input.type=input.type==='password'?'text':'password'
 button.setAttribute('aria-pressed',String(input.type==='text'))
}
function drawLogin(message=''){
 const t=accountText,username=$('#loginName')?.value||''
 const title=registering?t('注册并登录','가입 후 로그인'):t('登录','로그인')
 authRoot.innerHTML=`<div class="authPanel"><div class="authBrand">${$('.wordmark svg').outerHTML}<div><strong>Banbo</strong><small>${t('伴播 · TikTok 直播助手','TikTok 라이브 도우미')}</small></div></div>
 <div class="authTabs"><button aria-pressed="${!registering}" type="button">${t('登录','로그인')}</button><button aria-pressed="${registering}" type="button">${t('注册','회원가입')}</button></div>
 <form id="loginForm"><label for="loginName">${t('用户名','아이디')}</label><input id="loginName" autocomplete="username" required maxlength="32" placeholder="${t('英文、数字、下划线','영문, 숫자, 밑줄')}" value="${esc(username)}">
 ${passwordField('loginPassword',t('密码','비밀번호'),registering?'new-password':'current-password')}
 ${registering?passwordField('confirmPassword',t('确认密码','비밀번호 확인')):''}
 ${desktop?'<label class="remember"><input type="checkbox" id="rememberMe" '+(rememberMe?'checked':'')+'>'+t('自动登录','자동 로그인')+'</label>':''}
 <div role="alert" class="authError">${esc(message)}</div>
 <button type="submit" class="authSubmit">${title}</button></form>
 <div class="authMeta">Banbo · ${esc($('#appVersion').textContent)}</div></div>`
 document.querySelectorAll('.authTabs button').forEach((btn,i)=>btn.onclick=()=>{
  if(!authBusy&&registering!==!!i){registering=!!i;drawLogin()}
 })
 if($('#rememberMe'))$('#rememberMe').onchange=e=>rememberMe=e.target.checked
 $('#loginForm').onsubmit=async e=>{
  e.preventDefault()
  if(authBusy)return
  const password=$('#loginPassword').value
  if(Array.from(password).length<12||Array.from(password).length>128){$('.authError').textContent=accountError('PASSWORD');return}
  if(registering&&password!==$('#confirmPassword').value){$('.authError').textContent=accountError('MATCH');return}
  authBusy=true
  const btn=$('.authSubmit')
  btn.disabled=true;btn.textContent=t('正在连接…','연결 중…');$('.authError').textContent=''
  try{
   const info=await accountRequest(registering?'register':'login',{username:$('#loginName').value.trim(),password,remember:rememberMe})
   enterDashboard(info)
  }catch(err){if($('.authError'))$('.authError').textContent=err.message}
  finally{authBusy=false;btn.disabled=false;btn.textContent=title}
 }
 $('#loginName').focus()
}
function signOutView(message){
 const previouslySigned=!!window.accountUser
 window.accountUser=null;people=[];current=0;selected='';rev++;signature=''
 points=[];range=30;timeFormat=null;loadProfile();$('#interactionAlert').textContent=''
 registering=false
 for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close()
 accountDialog.innerHTML='';modal.innerHTML='';app.innerHTML=''
 observations.clear();visibility?.disconnect();hideAlert()
 document.body.classList.add('signedOut')
 if(previouslySigned)desktop?.layout()
 drawLogin(message||'')
}
function enterDashboard(info){
 window.accountUser=info.user
 loadProfile()
 authRoot.innerHTML=''
 document.body.classList.remove('signedOut')
 desktop?.layout()
 rev++;signature='';refresh()
 if(info.legacy)askMigration(info.legacy)
}
function accountFooter(){
 const u=window.accountUser
 if(!u)return ''
 return `<button id="profile" onclick="accountMenu()" aria-haspopup="dialog"><i>${esc(u.username[0].toUpperCase())}</i><b>${esc(u.username)}</b><span>⌃</span></button>`
}
function box(title,html,menu=false){
 const d=accountDialog
 d.classList.toggle('profileMenu',menu)
 d.innerHTML=`<div class="boxHead"><h2>${esc(title)}</h2><button type="button" aria-label="${tr('关闭')}" onclick="accountDialog.close()">×</button></div>${html}<div role="alert" class="boxError"></div>`
 if(!d.open)d.showModal()
 d.querySelector('input,button:not(.boxHead button)')?.focus()
 return d
}
accountDialog.addEventListener('close',()=>{if(!accountDialog.open)accountDialog.innerHTML=''})
accountDialog.onclick=e=>{
 if(e.target!==accountDialog)return
 const r=accountDialog.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)accountDialog.close()
}
async function submitAccount(work){
 const d=accountDialog
 if(d.dataset.busy)return
 d.dataset.busy='yes'
 try{await work()}catch(e){if(d.open)d.querySelector('.boxError').textContent=e.message}
 finally{delete d.dataset.busy}
}
function askMigration(n){
 const t=accountText
 const d=box(t('导入旧版主播','기존 목록 가져오기'),`<p>${t('本机发现 '+n+' 位主播。将列表合并到 ','이 PC의 크리에이터 '+n+'명을 다음 계정에 추가합니다. ')}<b>${esc(window.accountUser.username)}</b></p>
 <p>${t('自动跳过重复账号，保留云端备注及本机原文件。','중복은 제외하고 기존 메모와 로컬 파일을 유지합니다.')}</p>
 <div class="boxFoot"><button id="skipImport">${t('不导入','가져오지 않기')}</button><button class="primary" id="doImport">${t('合并列表','가져오기')}</button></div>`)
 for(const id of ['skipImport','doImport'])d.querySelector('#'+id).onclick=()=>submitAccount(async()=>{
  await accountRequest('migrate',{import:id==='doImport'});d.close();refresh()
 })
}
function accountMenu(){
 const t=accountText,u=window.accountUser
 const d=box(u.username,`<small>${u.role==='admin'?t('管理员','관리자'):t('普通用户','일반 사용자')} · ${people.length} / ${u.quota}</small>
 <button onclick="profileInfo()">${t('账号信息','계정 정보')}</button>
 <button onclick="hostList()">${t('主播备注与排序','메모 및 순서')}</button>
 <button onclick="changePassword()">${t('修改密码','비밀번호 변경')}</button>
 <button onclick="sessionList()">${t('登录设备','로그인 기기')}</button>
 <button id="signOut">${t('退出登录','로그아웃')}</button>`,true)
 d.querySelector('#signOut').onclick=()=>submitAccount(async()=>{
  let msg=''
  try{await accountRequest('logout')}catch{msg=t('本机已退出，未能确认远端会话撤销','로컬 로그아웃 완료. 서버 연결을 확인하세요.')}
  signOutView(msg)
 })
}
function profileInfo(){
 const t=accountText,u=window.accountUser
 box(t('账号信息','계정 정보'),`<h3>${esc(u.username)}</h3><p>${t('注册时间','가입일')} · ${new Date(u.created).toLocaleDateString(lang)}</p><p>${t('主播数量','크리에이터')} · ${people.length} / ${u.quota}</p>`)
}
function hostList(){
 const t=accountText
 box(t('主播备注与排序','메모 및 순서'),people.map((p,i)=>`<button class="hostEdit" onclick="editHost(${i})"><b>${esc(p.alias||p.name)}</b> @${esc(p.id)} ›</button>`).join('')||t('暂无主播','크리에이터가 없습니다.'))
}
function editHost(i){
 const t=accountText,p=people[i]
 if(!p)return
 const d=box('@'+p.id,`<form><label>${t('备注','메모')}<input id="aliasInput" maxlength="60" value="${esc(p.alias)}"></label>
 <label>${t('列表位置','목록 순서')}<input id="hostPosition" type="number" required min="1" max="${people.length}" value="${i+1}"></label>
 <div class="boxFoot"><button class="primary">${t('保存','저장')}</button></div></form>`)
 d.querySelector('form').onsubmit=e=>{e.preventDefault();submitAccount(async()=>{
  await accountRequest('edit',{id:p.id,note:$('#aliasInput').value,position:Number($('#hostPosition').value)-1})
  d.close();signature='';refresh()
 })}
}
function changePassword(){
 const t=accountText
 const d=box(t('修改密码','비밀번호 변경'),`<form>${passwordField('oldPwd',t('当前密码','현재 비밀번호'),'current-password')}${passwordField('newPwd',t('新密码','새 비밀번호'))}${passwordField('repeatPwd',t('确认密码','비밀번호 확인'))}
 <p>${t('保存后将退出其他设备。','저장하면 다른 기기에서 로그아웃됩니다.')}</p>
 <div class="boxFoot"><button class="primary">${t('保存','저장')}</button></div></form>`)
 d.querySelector('form').onsubmit=e=>{e.preventDefault();submitAccount(async()=>{
  if($('#newPwd').value!==$('#repeatPwd').value)throw Error(accountError('MATCH'))
  await accountRequest('password',{current:$('#oldPwd').value,password:$('#newPwd').value})
  box(t('密码已更新','비밀번호 변경 완료'),'<p>'+t('其他设备已退出。','다른 기기에서 로그아웃되었습니다.')+'</p>')
 })}
}
async function sessionList(){
 const t=accountText
 const d=box(t('登录设备','로그인 기기'),'<div id="devices">…</div>')
 const target=$('#devices')
 try{
  const {sessions}=await accountRequest('sessions')
  target.innerHTML=sessions.map(s=>`<div class="deviceRow"><div><b>${esc(s.device)}</b><small>${new Date(s.seen).toLocaleString(lang)}</small></div>${s.sid===window.accountUser.sid?t('当前设备','현재 기기'):'<button data-sid="'+esc(s.sid)+'">'+t('退出','로그아웃')+'</button>'}</div>`).join('')
  for(const b of target.querySelectorAll('button'))b.onclick=()=>submitAccount(async()=>{
   await accountRequest('revoke',{sid:b.dataset.sid});await sessionList()
  })
 }catch(e){if(d.open)target.textContent=e.message}
}
if(!settingsWindow){
document.body.classList.add('signedOut')
authRoot.textContent=accountText('正在连接…','연결 중…')
accountRequest('restore').then(info=>info.user?enterDashboard(info):signOutView()).catch(e=>signOutView(e.message))
setInterval(refresh,750)

}
