const assert=require('node:assert/strict'),{test}=require('node:test'),{EventEmitter}=require('node:events')
const {createMonitor,classify}=require('./monitor.cjs')
function fixture(){
 let t=1700000000000,err=null,open=0,peak=0
 class Client extends EventEmitter{
 constructor(id){super();this.id=id}
 async fetchIsLive(){return true}
 async fetchRoomInfo(){return {data:{owner:{nickname:'demo'},id_str:'456',create_time:1699999999,user_count:12}}}
 async connect(){if(err)throw new Error(err);open++;peak=Math.max(peak,open);this.isConnected=true}
 async disconnect(){if(this.isConnected)open--;this.isConnected=false}
 }
 const m=createMonitor({make:id=>new Client(id),now:()=>t,random:()=>0})
 m.register('one')
 return {...m,pass:async n=>{t+=n;await m.step()},fail:e=>err=e,peak:()=>peak,r:m.rooms.get('one')}
}
test('4 hours of accelerated events, deduplication, quiet room, outages, bounded buffers',async()=>{
 const f=fixture(),{r}=f;await f.pass(0)
 let sent=0
 for(let i=0;i<14400;i++){
 if(i===3000||i===8000||i===12500)r.conn.emit('disconnected',{code:1006})
 if(r.conn){
 if(i%10===0)r.conn.emit('websocketData',Buffer.alloc(1))
 if(i%5===0)r.conn.emit('roomUser',{total:i+1})
 if(i>=600){
 const data={common:{msgId:String(i)},content:'x'}
 r.conn.emit('chat',data);r.conn.emit('chat',data);sent++
 }
 }
 await f.pass(1000)
 }
 assert.equal(r.p.drops,3);assert.equal(r.p.lastGap,5000);assert.equal(r.p.seq,sent)
 assert.equal(f.peak(),1);assert.equal(r.p.stream.length,250);assert.ok(r.seen.size<=2000)
 assert.equal(r.p.status,'live');assert.equal(r.p.attempts,4)
 console.log({sent,received:r.p.seq,history:r.p.history.length})
})
test('silent connection, stale callbacks, stream end',async()=>{
 const f=fixture(),{r}=f;await f.pass(0);const stale=r.conn
 await f.pass(56000);assert.equal(r.p.issue,'SILENT')
 await f.pass(5000);assert.equal(r.p.status,'live')
 stale.emit('streamEnd');assert.equal(r.p.status,'live')
 r.conn.emit('streamEnd');await f.pass(1000);assert.equal(r.p.status,'offline')
})
test('refusal cools down new attempts, leaves healthy stream connected',async()=>{
 const f=fixture();await f.pass(0);f.register('two');f.fail('DEVICE_BLOCKED')
 await f.pass(5000);const second=f.rooms.get('two')
 assert.equal(second.p.issue,'DEVICE_BLOCKED');assert.equal(f.retry(second),false)
 for(let i=0;i<59;i++){f.r.conn.emit('websocketData');await f.pass(10000)}
 assert.equal(second.p.attempts,1);assert.equal(f.r.p.attempts,1)
 f.fail(null);await f.pass(10000);assert.equal(second.p.status,'live')
})
test('failures are classified separately',()=>{
 assert.equal(classify(new Error('Error connecting to WebSocket with message: DEVICE_BLOCKED')),'DEVICE_BLOCKED')
 assert.equal(classify({errors:[{response:{statusCode:429}}]}),'RATE_LIMIT')
 assert.equal(classify(Error('socket timeout')),'TIMEOUT')
 assert.equal(classify(Error('403')),'FORBIDDEN')
})

test('real connector dispatch: initial comments, same text, IDs, replay, decoding and fallback',async()=>{
 const {TikTokLiveConnection,WebcastChatMessage,BaseProtoMessage,ProtoMessageFetchResult,deserializeMessage}=require('tiktok-live-connector')
 const {createAudit,observeComments,report}=require('./comments.cjs')
 const c=new TikTokLiveConnection('fixture')
 const rows=[]
 const r={conn:c,audit:createAudit(row=>rows.push(row)),p:{stream:[]}}
 let seq=0,gifts=0
 c.on('gift',()=>gifts++)
 observeComments(r,c,Date.now,(k,d,m)=>r.p.stream.push([k,'',m,0,++seq]))
 const envelope=(id,content)=>{
  const data={...WebcastChatMessage.decode(Buffer.alloc(0)),content}
  return {...BaseProtoMessage.decode(Buffer.alloc(0)),method:'WebcastChatMessage',msgId:id,payload:WebcastChatMessage.encode(data).finish()}
 }
 const raw={...ProtoMessageFetchResult.decode(Buffer.alloc(0)),messages:[envelope('9007199254740993','안녕'),envelope('9007199254740994','안녕')]}
 const batch=deserializeMessage('ProtoMessageFetchResult',Buffer.from(ProtoMessageFetchResult.encode(raw).finish()))
 batch.messages.push({method:'WebcastGiftMessage',decodedData:{type:'WebcastGiftMessage',data:{}}})
 await c.processProtoMessageFetchResult(batch)
 assert.equal(gifts,0)
 c.emit('websocketData',Buffer.alloc(1))
 await c.processProtoMessageFetchResult({messages:[batch.messages[0],envelope('9007199254740994','新评论'),envelope('0',' '),{method:'WebcastChatMessage',payload:Buffer.from([255])},{method:'Mystery'}]})
 c.processDecodedData=async()=>{}
 await c.processProtoMessageFetchResult({messages:[batch.messages[1],{method:'WebcastChatMessage',msgId:'42',decodedData:{type:'WebcastChatMessage',data:{content:'callback missing'}}}]})
 const a=report(r)
 assert.equal(a.raw,8);assert.equal(a.decoded,7);assert.equal(a.initial,2)
 assert.equal(a.duplicates,2);assert.equal(a.invalid,1);assert.equal(a.empty,1)
 assert.equal(a.recovered,2);assert.equal(a.accepted,4);assert.equal(a.unknown.Mystery,1)
 const logged=rows.filter(row=>row.stage==='accepted')
 assert.equal(logged.length,2)
 assert.notEqual(logged[0].message,logged[1].message)
 assert.equal(logged[0].textHash,logged[1].textHash)
 assert.doesNotMatch(JSON.stringify(rows),/안녕|新评论|9007199254740993|callback missing/)
})
test('entry burst does not evict comments from the display snapshot and diagnostics stay bounded',async()=>{
 const {snapshot,report}=require('./comments.cjs')
 const f=fixture();await f.pass(0)
 const c=f.r.conn
 for(let i=0;i<600;i++)c.emit('chat',{content:'same',common:{msgId:String(i+1)}})
 for(let i=0;i<400;i++)c.emit('member',{})
 const data=snapshot(f.r)
 assert.equal(data.stream.filter(row=>row[0]===4).length,250)
 assert.equal(new Set(data.stream.map(row=>row[4])).size,500)
 assert.equal(f.r.audit.recent.length,250)
 assert.equal(report(f.r).accepted,600)
})

test('background logs rotate, expire, validate UI events and tolerate unavailable storage',t=>{
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
 const {createCommentLog}=require('./comment-log.cjs')
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'banbo-comment-test-'))
 const files=()=>fs.readdirSync(dir).map(name=>path.join(dir,name))
 t.after(()=>{for(const file of files())fs.unlinkSync(file);fs.rmdirSync(dir)})
 const session=require('node:crypto').randomUUID()
 const log=createCommentLog(dir,{limit:300})
 for(let n=1;n<20;n++)log.display(session,'listed',[n])
 log.display(session,'arbitrary text',[1])
 log.display(session,'listed',['private'])
 log.close()
 assert.equal(files().length,3)
 for(const file of files()){
  assert.ok(fs.statSync(file).size<=300)
  const lines=fs.readFileSync(file,'utf8').trim().split('\n')
  for(const row of lines)assert.equal(JSON.parse(row).stage,'listed')
  fs.utimesSync(file,new Date(0),new Date(0))
 }
 createCommentLog(dir).close()
 assert.equal(files().length,0)
 const blocked=path.join(dir,'blocked')
 fs.writeFileSync(blocked,'')
 const broken=createCommentLog(blocked)
 broken.display(session,'visible',[1])
 broken.close()
})
