'use strict'
const {createAudit,observeComments}=require('./comments.cjs')
const {TikTokLiveConnection}=require('tiktok-live-connector')
function classify(e) {
 const all=[e,e?.cause,...(Array.isArray(e?.errors)?e.errors:[])].filter(Boolean)
 const text=all.map(x=>[x.message,x.code,x.response?.statusCode,x.statusCode].join(' ')).join(' ')
 if(/DEVICE_BLOCKED/i.test(text))return 'DEVICE_BLOCKED'
 if(/\b429\b|rate limit/i.test(text))return 'RATE_LIMIT'
 if(/\b403\b|forbidden/i.test(text))return 'FORBIDDEN'
 if(/timeout|timed out/i.test(text))return 'TIMEOUT'
 if(/UserOfflineError/.test(e?.name))return 'OFFLINE'
 return 'NETWORK'
}
function createMonitor({network={},make=id=>new TikTokLiveConnection(id,{
 processInitialData:true,fetchRoomInfoOnConnect:false,authenticateWs:false,
 wsConfigOverrides:{DEFAULT_WS_INACTIVITY_TIMEOUT:35000},
 webClientOptions:{timeout:{request:12000},...(network.agent?{agent:network.agent}:{})},
 ...(network.wsClientOptions?{wsClientOptions:network.wsClientOptions}:{}),
 ...(process.env.EULER_API_KEY?{apiKey:process.env.EULER_API_KEY}:{})
}),now=Date.now,log=()=>{},trace=()=>{},random=Math.random}={}){
const number=v=>v!=null&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null
function sample(p,v){
 v=number(v);if(v===null)return
 p.viewers=v
 const t=now();p.sampled=t;const last=p.history.at(-1)
 if(last&&t-last[0]<5000)last[1]=v
 else p.history.push([t,v])
 if(p.history.length>12000)p.history.splice(0,1)
}
function meta(p,raw){
 const d=raw?.data||raw
 if(!d||!d.owner)return
 const rid=String(d.id_str||d.id||'')
 if(rid&&p.rid!==rid){Object.assign(p,{rid,connected:false,stream:[],history:[],likes:null,viewers:null,follow:0,gifts:0,start:0})}
 p.name=d.owner.nickname||p.id
 const img=d.owner.avatar_thumb?.url_list?.[0]
 p.avatar=img?.startsWith('https://')?img:''
 let start=Number(d.start_time||d.create_time)*1000
 if(start>0&&start<=now())p.start=start
 sample(p,d.user_count)
 if(d.like_count>0)p.likes=Number(d.like_count)
}
 const rooms=new Map()
 let gate=0,nextSlot=0
 function register(id,delay=0){
 const p={id,name:id,status:'check',note:'正在检测',seq:0,stream:[],history:[],checked:0,attempts:0,drops:0,frames:0,diagnostics:[]}
 rooms.set(id,{p,audit:createAudit(trace),next:now()+delay,busy:false,conn:null,fail:0,block:0,seen:new Set()})
 }
 function record(r,code){
 const p=r.p,entry={time:now(),phase:r.phase,code}
 p.diagnostics.push(entry);if(p.diagnostics.length>30)p.diagnostics.shift()
 trace({session:r.audit.session,stage:'connection',...entry})
 log({id:p.id,...entry})
 }
 function stop(r){
 const c=r.conn;r.conn=null
 if(c)Promise.resolve().then(()=>c.disconnect()).catch(()=>{})
 }
 function offline(r){
 stop(r);r.fail=0;r.block=0;r.next=now()+90000
 Object.assign(r.p,{status:'offline',note:'未开播',checked:now(),until:0,connected:false,since:0})
 }
 function fail(r,code,live){
 const p=r.p,t=now()
 if(code==='OFFLINE'){offline(r);return}
 if(p.status==='live'){p.drops++;p.down=t}
 stop(r)
 const restricted=['DEVICE_BLOCKED','RATE_LIMIT','FORBIDDEN'].includes(code)
 const sec=restricted?Math.min(3600,600*2**Math.min(3,r.block++)):Math.min(120,5*2**Math.min(5,r.fail++))
 r.next=t+Math.ceil(sec*1000*(1+random()*.15))
 if(restricted)gate=Math.max(gate,r.next)
 const reason={DEVICE_BLOCKED:'握手被拒绝',RATE_LIMIT:'请求频率受限',FORBIDDEN:'访问被拒绝',TIMEOUT:'连接超时',SILENT:'传输中断',CLOSED:'连接断开',NETWORK:'网络或服务异常'}[code]
 Object.assign(p,{status:live?(restricted?'limited':'retry'):'error',note:reason,until:r.next,since:0,issue:code})
 record(r,code)
 }
 function bind(r,c){
 const p=r.p,on=(name,fn)=>c.on(name,d=>{if(r.conn===c)fn(d)})
 on('websocketData',()=>{p.lastFrame=now();p.frames++})
 on('streamEnd',()=>{record(r,'END');offline(r)})
 on('disconnected',d=>{
 if(r.busy){r.closed=true;return}
 fail(r,'CLOSED',true)
 })
 function post(k,d,m){
 const id=String(d.common?.msgId||'')
 if(k!==4&&id&&id!=='0'){
 const key=k+':'+id
 if(r.seen.has(key))return false
 r.seen.add(key);if(r.seen.size>2000)r.seen.delete(r.seen.values().next().value)
 }
 const name=String(d.user?.nickname||d.user?.uniqueId||'').slice(0,100)
 p.stream.push([k,name,String(m).slice(0,1500),now(),++p.seq])
 if(p.stream.length>250)p.stream.shift()
 return true
 }
 observeComments(r,c,now,post)
 on('member',d=>post(3,d,'进入了直播间'))
 on('follow',d=>{if(post(1,d,'关注了主播'))p.follow++})
 on('share',d=>post(2,d,'分享了直播间'))
 on('gift',d=>{
 if((d.gift?.type===1||d.giftType===1)&&!d.repeatEnd)return
 const n=number(d.repeatCount)||1
 if(post(0,d,'送出'+(d.gift?.name||d.giftName||'礼物')+' × '+n))p.gifts+=n
 })
 on('roomUser',d=>sample(p,d.viewerCount??d.total))
 on('like',d=>{const n=number(d.totalLikeCount??d.total);if(n!==null)p.likes=n})
 }
 async function check(r){
 const p=r.p
 r.busy=true;r.closed=false;r.phase='status';p.until=0
 let live=false,c,timer
 const current=()=>rooms.get(p.id)===r&&r.conn===c
 async function work(){
 c=make(p.id);r.conn=c
 c.on('error',e=>{if(current()&&p.status==='live'&&now()-(r.lastError||0)>30000){r.lastError=now();record(r,classify(e))}})
 live=await c.fetchIsLive()
 if(!current())return
 p.checked=now()
 if(!live){offline(r);return}
 r.phase='room';p.status='joining';p.note='正在连接互动'
 let room
 try{room=await c.fetchRoomInfo()}catch(e){if(classify(e)!=='NETWORK')throw e}
 if(!current())return
 if(room?.data?.status===4){offline(r);return}
 const rid=String(room?.data?.id_str||room?.id_str||c.roomId||room?.data?.id||room?.id||'')
 if(rid&&p.rid!==rid){
 r.seen.clear();r.audit=createAudit(trace)
 Object.assign(p,{rid,connected:false,stream:[],history:[],likes:null,viewers:null,follow:0,gifts:0,start:0,drops:0,frames:0,lastFrame:0,down:0,lastGap:0})
 }
 if(room)meta(p,room)
 if(!current())return
 r.phase='connect';p.attempts++;bind(r,c)
 await c.connect(c.roomId)
 if(!current())return
 if(r.closed||c.isConnected===false)throw Error('closed')
 r.phase='stream'
 if(p.down){p.lastGap=now()-p.down;p.down=0}
 Object.assign(p,{connected:true,status:'live',note:'互动已连接',since:now(),issue:'',lastFrame:0})
 record(r,'CONNECTED')
 }
 try{
 await Promise.race([work(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),55000)})])
 }catch(e){if(rooms.get(p.id)===r&&(current()||!c)){
 if(r.phase==='connect'&&/SignAPIError|fetchSignedWebSocket|sign server/i.test([e.name,e.message].join(' ')))r.phase='sign'
 fail(r,classify(e),live)
 }}
 finally{clearTimeout(timer);r.busy=false}
 }
 function step(){
 const t=now(),list=[...rooms.values()]
 for(const r of list){
 const p=r.p
 if(p.status==='live'&&r.conn&&!r.busy){
 if(t-(p.lastFrame||p.since)>55000){fail(r,'SILENT',true);continue}
 if(t-p.since>=120000){r.fail=0;r.block=0}
 }
 if(!r.conn&&!r.busy&&gate>t&&r.next<gate){r.next=gate;p.until=gate;if(p.status==='check')p.note='上游限制中，等待自动检测'}
 }
 if(t<gate||t<nextSlot||list.some(r=>r.busy))return
 const r=list.filter(r=>!r.conn&&r.next<=t).sort((a,b)=>a.next-b.next)[0]
 if(r){nextSlot=t+4000;return check(r)}
 }
 function retry(r){
 if(!r||r.busy||r.conn||now()<gate||now()<(r.p.until||0))return false
 r.next=0;r.p.status='check';r.p.note='正在检测';return true
 }
 return {rooms,register,stop,step,retry}
}
module.exports={createMonitor,classify}
