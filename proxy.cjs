'use strict'
const fs=require('node:fs')
const net=require('node:net')
const https=require('node:https')
const {SocksProxyAgent}=require('socks-proxy-agent')
const defaults={enabled:false,host:'127.0.0.1',port:1080}

function normalize(value){
 const host=typeof value?.host==='string'?value.host.trim().toLowerCase():''
 const port=value?.port
 const domain=host.length<=253 && host.split('.').every(label=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))
 if(typeof value?.enabled!=='boolean'||!Number.isInteger(port)||port<1||port>65535||
    (!net.isIPv4(host)&&(!domain||/^[0-9.]+$/.test(host)))||new URL('http://'+host).hostname!==host)
  throw Error('Invalid SOCKS5 endpoint')
 return {enabled:value.enabled,host,port}
}
function publicConfig(config){
 return {...normalize(config),username:config.username||'',hasPassword:!!config.password}
}
function resolve(input,previous={}){
 const config=normalize(input)
 const username=input.username||''
 if(!username&&!input.password)return config
 let password=input.password
 if(!password&&username===previous.username&&config.host===previous.host&&config.port===previous.port)
  password=previous.password
 if([username,password].some(s=>typeof s!=='string'||!s.length||Buffer.byteLength(s)>255))
  throw Error('SOCKS5 credentials required')
 return {...config,username,password}
}
function read(file,storage){
 if(!fs.existsSync(file))return {...defaults}
 const raw=JSON.parse(fs.readFileSync(file,'utf8'))
 const config=normalize(raw)
 if(!raw.encrypted)return config
 const saved=JSON.parse(storage.decryptString(Buffer.from(raw.encrypted,'base64')))
 if(saved.host!==config.host||saved.port!==config.port)throw Error('Proxy endpoint changed')
 return resolve({...saved,enabled:config.enabled})
}
function save(file,input,storage,previous){
 const value=resolve(input,previous)
 const raw=normalize(value)
 if(value.username){
  if(!storage.isEncryptionAvailable())throw Error('Secure storage unavailable')
  raw.encrypted=storage.encryptString(JSON.stringify(value)).toString('base64')
 }
 fs.writeFileSync(file+'.tmp',JSON.stringify(raw),{mode:0o600})
 fs.renameSync(file+'.tmp',file)
 return value
}
function proxyURL(config){
 const {host,port,username,password}=resolve(config)
 const url=new URL('socks5h://'+host+':'+port)
 if(username){
  url.username=encodeURIComponent(username)
  url.password=encodeURIComponent(password)
 }
 return url
}
function agentFor(config){
 return new SocksProxyAgent(proxyURL(config))
}
function connectorOptions(config){
 if(!config?.enabled)return {}
 const agent=agentFor(config)
 // Euler's two Axios clients are cached by the connector on first use.
 const {SignConfig}=require('tiktok-live-connector')
 if(SignConfig.cachedInstances)throw Error('Configure proxy before initializing TikTok')
 Object.assign(SignConfig.baseOptions,{proxy:false,httpAgent:agent,httpsAgent:agent})
 return {agent:{http:agent,https:agent},wsClientOptions:{agent}}
}
async function configureSessions(session,config){
 if(!config.enabled)return
 const {host,port}=normalize(config)
 let proxyRules='socks5://'+host+':'+port
 let bridge
 if(config.username){
  // Chromium does not negotiate SOCKS credentials. Limit the loopback bridge
  // to the HTTPS services used by the dashboard and the updater.
  const {Server}=require('proxy-chain')
  const upstreamProxyUrl=proxyURL(config).href
  bridge=new Server({host:'127.0.0.1',port:0,prepareRequestFunction:({hostname,port,isHttp})=>{
   const allowed=/(^|\.)(github\.com|githubusercontent\.com|tiktok\.com|tiktokcdn(?:-us|-eu)?\.com|tiktokv\.com|byteoversea\.com|ibytedtos\.com|muscdn\.com)$/i
   if(isHttp||port!==443||!allowed.test(hostname))return {requestAuthentication:true}
   return {upstreamProxyUrl}
  }})
  await bridge.listen()
  proxyRules='http://127.0.0.1:'+bridge.port
 }
 const options={mode:'fixed_servers',proxyRules,proxyBypassRules:'localhost,127.0.0.1,[::1]'}
 await Promise.all([session.defaultSession,session.fromPartition('electron-updater',{cache:false})].map(s=>s.setProxy(options)))
 return bridge
}
async function testProxy(input){
 const agent=agentFor(input)
 try{
  return await new Promise(resolve=>{
   const req=https.request('https://www.tiktok.com/',{agent,method:'HEAD',signal:AbortSignal.timeout(10000)},res=>{
    res.resume()
    resolve({status:res.statusCode})
   })
   req.once('error',()=>resolve({status:0}))
   req.end()
  })
 }finally{agent.destroy()}
}
module.exports={publicConfig,resolve,defaults,normalize,read,save,connectorOptions,configureSessions,testProxy}
