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
