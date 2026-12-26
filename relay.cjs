'use strict'
const WS=require('ws'),https=require('node:https'),crypto=require('node:crypto'),fs=require('node:fs')
const origin='https://api.banbo.xyz'
function applyState(r,m){
 const old=r.p
 const reset=m.reset||old.auditSession!==m.session
 const stream=reset?[]:old.stream
 for(const row of m.rows)if(!stream.length||stream.at(-1)[4]<row[4])stream.push(row)
 const history=m.first?m.history:old.history
 if(!m.first)for(const sample of m.history){
  if(history.at(-1)?.[0]===sample[0])history[history.length-1]=sample
  else if(!history.length||history.at(-1)[0]<sample[0])history.push(sample)
 }
 const recent=stream.slice(-250)
 const keep=stream.filter(row=>row[0]===4).slice(-250).filter(row=>row[4]<recent[0]?.[4])
 r.p={...m.p,auditSession:m.session,stream:keep.concat(recent),history:history.slice(-12000)}
}
function createRelay({network={},trace=()=>{},file,storage}){
 const rooms=new Map(),agent=network.wsClientOptions?.agent
 let key='',socket,timer,watch,attempt=0,closed=false
 if(storage&&fs.existsSync(file)){try{key=storage.decryptString(fs.readFileSync(file))}catch{}}
 else if(!storage)key=process.env.BANBO_DEVICE_TOKEN||''
 const send=o=>{if(socket?.readyState===1){socket.send(JSON.stringify(o));return true}return false}
 function sync(){
  send({type:'subscribe',rooms:[...rooms.values()].map(({p})=>({id:p.id,session:p.auditSession,seq:p.seq}))})
 }
 function register(id){
  rooms.set(id,{p:{id,name:id,status:'check',note:'正在检测',seq:0,stream:[],history:[],checked:0}})
  sync()
 }
 function connect(){
  if(closed||!key||socket)return
  const ws=socket=new WS('wss://api.banbo.xyz/v1/ws',{agent,headers:{Authorization:'Bearer '+key},handshakeTimeout:12000,maxPayload:16000000})
  const beat=()=>{clearTimeout(watch);watch=setTimeout(()=>ws.terminate(),50000)}
  ws.on('open',()=>{beat();sync();trace({stage:'relayConnected'})})
  ws.on('ping',beat)
  ws.on('message',raw=>{
   try{
    const m=JSON.parse(raw)
    if(m.type==='busy'){setTimeout(sync,65000).unref();const r=rooms.get(m.id);if(r)Object.assign(r.p,{status:'error',note:'请求频率受限'});return}
    const r=rooms.get(m.p?.id)
    if(!r||m.type!=='state')return
    attempt=0
    applyState(r,m)
    if(m.rows.length)send({type:'ack',id:m.p.id,seq:m.p.seq})
    if(m.rows.length||m.gap)trace({stage:'relay',session:m.session,seq:m.p.seq,count:m.rows.length,gap:m.gap})
   }catch{ws.terminate()}
  })
  ws.on('unexpected-response',(_req,res)=>{if(res.statusCode===401)key='';res.destroy();ws.terminate()})
  ws.on('error',e=>trace({stage:'relayError',code:e.code}))
  ws.on('close',()=>{
   clearTimeout(watch);socket=null
   if(closed)return
   for(const {p} of rooms.values())Object.assign(p,{status:'error',connected:false,note:'网络或服务异常'})
   timer=setTimeout(connect,Math.min(30000,1000*2**Math.min(attempt++,5))+Math.random()*500)
  })
 }
 async function activate(code){
  if(key||(storage&&!storage.isEncryptionAvailable())||!/^[-\w]{24}$/.test(code))return false
  const token=crypto.randomBytes(32).toString('hex')
  const encrypted=storage?.encryptString(token)
  const ok=await new Promise(resolve=>{
   const req=https.request(origin+'/v1/activate',{method:'POST',agent,headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(15000)},res=>{res.resume();resolve(res.statusCode===200)})
   req.on('error',()=>resolve(false))
   req.end(JSON.stringify({key:token,code}))
  })
  if(!ok)return false
  if(storage)fs.writeFileSync(file,encrypted,{mode:0o600})
  key=token;connect();return true
 }
 connect()
 return {rooms,register,activate,authorized:()=>!!key,stop:sync,retry:r=>!!r&&send({type:'retry',id:r.p.id}),close(){closed=true;clearTimeout(timer);clearTimeout(watch);socket?.terminate()}}
}
module.exports={createRelay,applyState}
