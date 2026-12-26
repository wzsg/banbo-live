'use strict'
const WS=require('ws')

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
function createRelay({network={},trace=()=>{},onHosts,onUnauthorized}){
 const rooms=new Map()
 let agent=network.wsClientOptions?.agent
 let key='',socket,timer,watch,attempt=0,closed=false
 const send=o=>{if(socket?.readyState===1){socket.send(JSON.stringify(o));return true}return false}
 function sync(){
  send({type:'subscribe',rooms:[...rooms.values()].map(({p})=>({id:p.id,session:p.auditSession,seq:p.seq}))})
 }
 function setHosts(list){
  const previous=new Map(rooms)
  rooms.clear()
  for(const {id,note} of list){
   const r=previous.get(id)||{p:{id,name:id,status:'check',note:'正在检测',seq:0,stream:[],history:[],checked:0}}
   r.alias=note;rooms.set(id,r)
  }
  if([...previous.keys()].join()!==[...rooms.keys()].join())sync()
 }
 function connect(){
  if(closed||!key||socket)return
  const ws=socket=new WS('wss://api.banbo.xyz/v1/ws',{agent,headers:{Authorization:'Bearer '+key},handshakeTimeout:12000,maxPayload:16000000})
  const beat=()=>{clearTimeout(watch);watch=setTimeout(()=>ws.terminate(),50000)}
  ws.on('open',()=>{if(socket!==ws)return;beat();sync();onHosts();trace({stage:'relayConnected'})})
  ws.on('ping',()=>{if(socket===ws)beat()})
  ws.on('message',raw=>{
   try{
    if(socket!==ws)return
    const m=JSON.parse(raw)
    if(m.type==='hostsChanged'){onHosts();return}
    if(m.type==='busy'){setTimeout(sync,65000).unref();const r=rooms.get(m.id);if(r)Object.assign(r.p,{status:'error',note:'请求频率受限'});return}
    const r=rooms.get(m.p?.id)
    if(!r||m.type!=='state')return
    attempt=0
    const previous=r.p.status
    applyState(r,m)
    if(previous!==r.p.status){
     const {status,issue,lastFrame,frames,drops,lastGap,sampled}=r.p
     trace({stage:'connection',session:m.session,status,issue,lastFrame,frames,drops,lastGap,sampled})
    }
    if(m.rows.length)send({type:'ack',id:m.p.id,seq:m.p.seq})
    if(m.rows.length||m.gap)trace({stage:'relay',session:m.session,seq:m.p.seq,count:m.rows.length,gap:m.gap})
   }catch{ws.terminate()}
  })
  ws.on('unexpected-response',(_req,res)=>{if(socket===ws&&res.statusCode===401){key='';onUnauthorized()}res.destroy();ws.terminate()})
  ws.on('error',e=>trace({stage:'relayError',code:e.code}))
  ws.on('close',code=>{
   if(socket!==ws)return
   if(code===4001){key='';onUnauthorized()}
   clearTimeout(watch);socket=null
   if(closed)return
   for(const {p} of rooms.values()){
    trace({stage:'relayClosed',session:p.auditSession,code,lastFrame:p.lastFrame,frames:p.frames})
    Object.assign(p,{status:'error',connected:false,note:'连接中断，正在自动重连…'})
   }
   timer=setTimeout(connect,Math.min(30000,1000*2**Math.min(attempt++,5))+Math.random()*500)
  })
 }
 function setKey(value){
  clearTimeout(timer);clearTimeout(watch)
  const prev=socket;socket=null
  prev?.terminate()
  key=value;attempt=0
  if(key)connect();else rooms.clear()
 }
 return {rooms,setKey,setHosts,reconnect(options){agent=options.wsClientOptions?.agent;setKey(key)},retry:r=>!!r&&send({type:'retry',id:r.p.id}),close(){closed=true;setKey('')}}
}
module.exports={createRelay,applyState}
