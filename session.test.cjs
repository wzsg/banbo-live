'use strict'
const {test}=require('node:test'),assert=require('node:assert/strict')
const {createSession}=require('./session.cjs')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
function fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'banbo-test-'))
 const file=path.join(dir,'accounts.json')
 fs.writeFileSync(file,'["old","old","new"]')
 const storage={isEncryptionAvailable:()=>true,encryptString:str=>Buffer.from(str.split('').reverse().join('')),decryptString:b=>b.toString().split('').reverse().join('')}
 let hosts=[{id:'old',note:'x'}],valid='refreshToken',key,session,auth
 const makeRelay=opts=>{
  auth=opts
  return {rooms:new Map(),setHosts(rows){this.rooms=new Map(rows.map(r=>[r.id,r]))},setKey(token){key=token},close(){}}
 }
 const request=async(method,url,data)=>{
  if(url==='/v1/auth/refresh'&&data.refresh!==valid)throw Object.assign(Error(),{status:401})
  if(url==='/v1/hosts'&&method==='POST')for(const id of data.ids)if(!hosts.some(h=>h.id===id))hosts.push({id})
  if(url==='/v1/auth/logout')valid=''
  if(url==='/v1/auth/refresh')valid+='b'
  return {user:{username:'test'},access:'accessToken',refresh:valid,hosts}
 }
 const start=()=>session=createSession({storage,file,request,makeRelay})
 t.after(()=>{session?.close();fs.rmSync(dir,{recursive:true,force:true})})
 return {start,file,token:path.join(dir,'session.bin'),key:()=>key,expire:()=>{valid='';auth.onUnauthorized()}}
}
test('credentials stay out of UI, migration preserves originals and remembered login survives restart',async t=>{
 const f=fixture(t)
 let s=f.start()
 const view=await s.handle('register',{username:'test',password:'temporary password',remember:true})
 assert.equal(view.legacy,2)
 assert.equal(f.key(),'accessToken')
 assert.ok(!JSON.stringify(view).includes('Token'))
 const str=fs.readFileSync(f.token,'utf8')
 assert.doesNotMatch(str,/refreshToken|temporary password/)
 assert.equal((await s.handle('migrate',{import:true})).legacy,0)
 assert.equal(fs.readFileSync(f.file,'utf8'),'["old","old","new"]')
 s.close();s=f.start()
 assert.equal((await s.handle('restore')).user.username,'test')
 assert.notEqual(fs.readFileSync(f.token,'utf8'),str)
 await s.handle('logout')
 assert.ok(!s.info().user&&!fs.existsSync(f.token)&&!f.key())
})
test('opt out of automatic login, rejected refresh clears local identity',async t=>{
 const f=fixture(t),s=f.start()
 await s.handle('login',{remember:false})
 assert.ok(!fs.existsSync(f.token))
 f.expire()
 await new Promise(r=>setTimeout(r,40))
 assert.equal(s.info().user,null)
 await assert.rejects(s.handle('add',{id:'a'}),{status:401})
})
