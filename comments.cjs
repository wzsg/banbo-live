'use strict'
const {WebcastEventMap,WebcastChatMessage}=require('tiktok-live-connector')
const crypto=require('node:crypto')
const method='WebcastChatMessage'
function createAudit(trace=()=>{}){
 return {session:crypto.randomUUID(),frames:0,batches:0,messages:0,raw:0,decoded:0,callbacks:0,
  initial:0,accepted:0,duplicates:0,collisions:0,empty:0,invalid:0,frameErrors:0,recovered:0,
  unknown:Object.create(null),trace,recent:[],seen:new Map(),ids:new Map()}
}
function remember(a,row){
 const {time,initial,seq,result,id,text}=row
 const digest=value=>crypto.createHash('sha256').update(value).digest('hex').slice(0,24)
 a.trace({time,session:a.session,stage:result,initial,seq,
  message:id?digest(id):undefined,textHash:text?digest(text.normalize('NFC')):undefined})
}
function snapshot(r){
 const audit=r.audit
 if(!audit)return r.p
 const first=r.p.stream[0]?.[4]??Infinity
 const older=audit.recent.filter(row=>row[4]<first)
 return {...r.p,auditSession:audit.session,stream:older.concat(r.p.stream)}
}
function report(r){
 const {seen,ids,recent,trace,nextSummary,...result}=r.audit
 return result
}
function observeComments(r,c,now,post){
 const a=r.audit
 const metadata=new WeakMap()
 let streaming=false
 const current=()=>r.conn===c&&r.audit===a
 c.on('websocketData',()=>{if(current()){streaming=true;a.frames++}})
 c.on('error',e=>{if(current()&&/websocket message decoding failed/i.test(e?.info)){a.frameErrors++;a.trace({session:a.session,stage:'frameError'})}})
 function accept(d,info={},fallback=false){
  if(!current())return
  info.handled=true
  const initial=!!info.initial
  const text=String(d.content||d.comment||'').slice(0,1500)
  const name=String(d.user?.nickname||d.user?.uniqueId||'').slice(0,100)
  const id=[d.common?.msgId,info.id].find(v=>v!=null&&String(v)!==''&&String(v)!=='0'&&
   (typeof v!=='number'||Number.isSafeInteger(v)))
  const row={time:now(),text,initial,id:id==null?'':String(id).slice(0,80)}
  if(!text.trim()){
   a.empty++;remember(a,{...row,result:'empty'});return
  }
  if(row.id){
   const fingerprint=crypto.createHash('sha256').update(JSON.stringify([d.user?.id||d.user?.uniqueId||name,text])).digest('base64')
   const key=row.id+':'+fingerprint
   if(a.seen.has(key)){
    a.duplicates++;remember(a,{...row,result:'duplicate'});return
   }
   const count=a.ids.get(row.id)||0
   if(count)a.collisions++
   a.ids.set(row.id,count+1)
   a.seen.set(key,row.id)
   if(a.seen.size>2000){
    const [first,id]=a.seen.entries().next().value
    a.seen.delete(first)
    const remaining=a.ids.get(id)-1
    if(remaining)a.ids.set(id,remaining)
    else a.ids.delete(id)
   }
  }
  post(4,d,text)
  const item=r.p.stream.at(-1)
  a.recent.push(item)
  if(a.recent.length>250)a.recent.shift()
  a.accepted++
  if(fallback||info.recovered)a.recovered++
  remember(a,{...row,seq:item[4],result:fallback||info.recovered?'recovered':'accepted'})
 }
 c.on('chat',data=>{
  if(!current()||!data)return
  a.callbacks++
  accept(data,metadata.get(data))
 })
 // Connector 2.6 skips undecoded envelopes before emitting decodedData.
 // Observe the batch before that skip, without storing binary payloads.
 const dispatch=c.processProtoMessageFetchResult
 if(typeof dispatch!=='function')return
 c.processProtoMessageFetchResult=async function(batch){
  if(!current())return
  const initial=!streaming
  const pending=[],messages=[]
  a.batches++
  if(!a.nextSummary||now()>=a.nextSummary){
   a.nextSummary=now()+30000
   a.trace({...report(r),stage:'summary'})
  }
  for(const msg of batch.messages||[]){
   a.messages++
   if(msg.method!==method){
    if(!initial)messages.push(msg)
    const type=String(msg.method||'?').slice(0,90)
    if(!Object.hasOwn(WebcastEventMap||{},type)){
     const key=Object.hasOwn(a.unknown,type)||Object.keys(a.unknown).length<40?type:'…'
     a.unknown[key]=(a.unknown[key]||0)+1
    }
    continue
   }
   a.raw++
   if(initial)a.initial++
   const info={initial,id:msg.msgId}
   let data=msg.decodedData?.data
   if(!data&&msg.payload?.length){
    try{data=WebcastChatMessage.decode(msg.payload);info.recovered=true}catch{}
   }
   if(!data){
    a.invalid++
    remember(a,{time:now(),initial,result:'invalid',id:String(msg.msgId||'').slice(0,80)})
    continue
   }
   a.decoded++
   metadata.set(data,info)
   pending.push({data,info})
   messages.push(info.recovered?{...msg,decodedData:{type:method,data}}:msg)
  }
  try{await dispatch.call(this,{...batch,messages})}
  finally{
   for(const {data,info} of pending)if(!info.handled)accept(data,info,true)
  }
 }
}
module.exports={createAudit,observeComments,snapshot,report}
