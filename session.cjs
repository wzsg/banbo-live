'use strict'
const fs=require('node:fs'),https=require('node:https'),os=require('node:os'),path=require('node:path')
const {createRelay}=require('./relay.cjs')
function error(code,status=400){return Object.assign(Error(code),{code,status})}
function transport(agent){
 return (method,url,data,access)=>new Promise((resolve,reject)=>{
  const headers={'Content-Type':'application/json'}
  if(access)headers.Authorization='Bearer '+access
  const req=https.request('https://api.banbo.xyz'+url,{agent,method,headers,signal:AbortSignal.timeout(15000)},res=>{
   let raw=''
   res.setEncoding('utf8')
   res.on('data',chunk=>raw+=chunk)
   res.on('error',()=>reject(error('NETWORK',503)))
   res.on('end',()=>{
    try{
     const value=JSON.parse(raw)
     if(res.statusCode===200)resolve(value)
     else reject(error(value.error||'NETWORK',res.statusCode))
    }catch{reject(error('NETWORK',503))}
   })
  })
  req.on('error',()=>reject(error('NETWORK',503)))
  req.end(data?JSON.stringify(data):undefined)
 })
}
function createSession({network={},file,storage,trace,request=transport(network.wsClientOptions?.agent),makeRelay=createRelay}){
 const dir=path.dirname(file),tokenFile=path.join(dir,'session.bin'),marker=path.join(dir,'hosts-migrated.json')
 let current,remember=false,timer,syncTimer,stopped=false,tail=Promise.resolve()
 const run=fn=>{
  const job=tail.then(fn)
  tail=job.catch(()=>{})
  return job
 }
 const relay=makeRelay({network,trace,onHosts:()=>syncSoon(),onUnauthorized:()=>renewSoon(0)})
 function clear(){
  current=null
  clearTimeout(syncTimer);clearTimeout(timer)
  relay.setKey('')
  if(storage)fs.rmSync(tokenFile,{force:true})
 }
 function renewSoon(delay){
  clearTimeout(timer)
  if(!stopped&&current)timer=setTimeout(()=>run(()=>renew()).catch(()=>renewSoon(15000)),delay)
 }
 function syncSoon(delay=150){
  clearTimeout(syncTimer)
  if(!stopped&&current)syncTimer=setTimeout(()=>run(async()=>{
   if(current)relay.setHosts((await api('GET','/v1/hosts')).hosts)
  }).catch(()=>syncSoon(15000)),delay)
 }
 function accept(result){
  if(stopped)return
  if(storage){
   if(remember){
    try{
     if(!storage.isEncryptionAvailable())throw Error()
     fs.writeFileSync(tokenFile+'.tmp',storage.encryptString(result.refresh),{mode:0o600})
     fs.renameSync(tokenFile+'.tmp',tokenFile)
    }catch{clear();throw error('STORAGE')}
   }else fs.rmSync(tokenFile,{force:true})
  }
  current=result
  relay.setHosts(result.hosts)
  relay.setKey(result.access)
  renewSoon(13*60000)
  syncSoon(3000)
 }
 async function renew(refresh=current?.refresh){
  if(!refresh)throw error('AUTH',401)
  try{accept(await request('POST','/v1/auth/refresh',{refresh}))}
  catch(e){if(e.status===401)clear();throw e}
 }
 async function api(method,url,data){
  if(!current)throw error('AUTH',401)
  try{return await request(method,url,data,current.access)}
  catch(e){
   if(e.status!==401)throw e
   await renew()
   return request(method,url,data,current.access)
  }
 }
 const legacy=()=>{
  if(!current||fs.existsSync(marker)||!fs.existsSync(file))return []
  try{return [...new Set(JSON.parse(fs.readFileSync(file,'utf8')).filter(id=>typeof id==='string'&&/^[a-z0-9_][a-z0-9_.]{0,23}$/.test(id)&&!id.endsWith('.')))]}catch{return []}
 }
 const info=()=>({user:current?.user||null,legacy:legacy().length,desktop:!!storage})
 async function handle(action,b={}){
  if(b.sidOwner&&b.sidOwner!==current?.user.sid)throw error('AUTH',401)
  if(action==='info')return info()
  if(action==='restore'){
   if(!current&&storage&&fs.existsSync(tokenFile)){
    let value
    try{value=storage.decryptString(fs.readFileSync(tokenFile))}catch{clear();return info()}
    remember=true
    try{await renew(value)}catch(e){if(e.status!==401)throw e}
   }
   return info()
  }
  if(action==='login'||action==='register'){
   if(current)throw error('SESSION')
   remember=!!b.remember&&!!storage
   if(remember&&!storage.isEncryptionAvailable())throw error('STORAGE')
   accept(await request('POST','/v1/auth/'+action,{username:b.username,password:b.password,device:os.hostname()}))
   return info()
  }
  if(!current)throw error('AUTH',401)
  if(action==='logout'){
   try{await api('POST','/v1/auth/logout',{})}finally{clear()}
   return info()
  }
  if(action==='password'){
   accept(await api('PUT','/v1/account/password',{current:b.current,password:b.password}))
   return info()
  }
  if(action==='sessions')return api('GET','/v1/account/sessions')
  if(action==='revoke'&&/^[0-9a-f-]{36}$/.test(b.sid))return api('DELETE','/v1/account/sessions/'+b.sid)
  if(action==='migrate'){
   const ids=legacy()
   if(b.import&&ids.length)relay.setHosts((await api('POST','/v1/hosts',{ids})).hosts)
   fs.writeFileSync(marker,JSON.stringify({imported:!!b.import}))
   return info()
  }
  const id=b.id
  if(typeof id!=='string'||!/^[a-z0-9_][a-z0-9_.]{0,23}$/.test(id)||id.endsWith('.'))throw error('INVALID')
  if(action==='retry'){
   if(!relay.retry(relay.rooms.get(id)))throw error('NETWORK')
   return {}
  }
  const method={add:'POST',remove:'DELETE',edit:'PATCH'}[action]
  if(!method||typeof method!=='string')throw error('INVALID')
  const result=await api(method,'/v1/hosts'+(action==='add'?'':'/'+id),{id,note:b.note,position:b.position})
  relay.setHosts(result.hosts)
  return {}
 }
 function changeNetwork(options){
  request=transport(options.wsClientOptions?.agent)
  relay.reconnect(options)
 }
 return {sid:()=>current?.user.sid,changeNetwork,rooms:relay.rooms,authorized:()=>!!current,info,handle:(...args)=>run(()=>handle(...args)),close(){stopped=true;clearTimeout(timer);clearTimeout(syncTimer);relay.close()}}
}
module.exports={createSession}
