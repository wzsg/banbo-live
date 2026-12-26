'use strict'
;(()=>{
 const dialog=document.createElement('dialog')
 dialog.id='activation'
 const ko=()=>lang==='ko'
 dialog.innerHTML='<form><h2></h2><p></p><input type="password" autocomplete="off" maxlength="24" required style="width:100%;margin:14px 0"><div style="display:flex;gap:12px;justify-content:flex-end"><button type="button"></button><button type="submit" style="background:#5055dd;color:white"></button></div></form>'
 document.body.append(dialog)
 const [cancel,ok]=dialog.querySelectorAll('button'),input=dialog.querySelector('input'),info=dialog.querySelector('p')
 let dismissed=false
 dialog.onclose=()=>{dismissed=true;input.value=''}
 cancel.onclick=()=>dialog.close()
 async function check(){
  if(dismissed||dialog.open||window.location.port==='32189')return
  try{
   if((await (await fetch('/health')).json()).authorized)return
   dialog.querySelector('h2').textContent=ko()?'기기 활성화':'激活伴播设备'
   info.textContent=ko()?'관리자가 발급한 일회용 코드를 입력하세요.':'请输入管理员提供的一次性激活码。'
   input.setAttribute('aria-label',ko()?'활성화 코드':'激活码')
   cancel.textContent=ko()?'나중에':'稍后'
   ok.textContent=ko()?'활성화':'激活'
   dialog.showModal()
  }catch{}
 }
 dialog.querySelector('form').onsubmit=async e=>{
  e.preventDefault();ok.disabled=true
  try{
   const r=await fetch('/activate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:input.value.trim()})})
   if(r.ok){dialog.close();return}
   throw Error()
  }catch{info.textContent=ko()?'코드 또는 네트워크를 확인하세요.':'激活失败，请检查激活码和网络。'}
  finally{ok.disabled=false}
 }
 check();setInterval(check,15000)
})()
