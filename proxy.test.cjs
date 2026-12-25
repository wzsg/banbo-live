'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const net=require('node:net')
const {once}=require('node:events')
const proxy=require('./proxy.cjs')

test('SOCKS5 parameters, disabled mode and Electron sessions',async()=>{
 const saved={enabled:true,host:'localhost',port:1080}
 assert.deepEqual(proxy.connectorOptions(proxy.defaults),{})
 for(const host of ['user:pass@host','host/path','127.1','a;direct://','host:81','*',''])
  assert.throws(()=>proxy.normalize({...saved,host}))
 for(const port of [0,1.2,65536,NaN])assert.throws(()=>proxy.normalize({...saved,port}))
 const calls=[]
 const target={setProxy:o=>calls.push(o)}
 const session={defaultSession:target,fromPartition:name=>{assert.equal(name,'electron-updater');return target}}
 await proxy.configureSessions(session,proxy.defaults)
 assert.equal(calls.length,0)
 await proxy.configureSessions(session,saved)
 assert.equal(calls.length,2)
 for(const opts of calls)assert.equal(opts.proxyRules,'socks5://localhost:1080')
})

test('SOCKS5 routes connector HTTP, signing, WebSocket and the connection test with remote DNS',async t=>{
 const destinations=[]
 const server=net.createServer(socket=>{
  socket.on('error',()=>{})
  socket.once('data',()=>{
   socket.write(Buffer.from([5,0]))
   socket.once('data',request=>{
    destinations.push(request.subarray(5,5+request[4]).toString())
    socket.end(Buffer.from([5,5,0,1,0,0,0,0,0,0]))
   })
  })
 })
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 t.after(()=>server.close())
 const config={enabled:true,host:'127.0.0.1',port:server.address().port}
 const network=proxy.connectorOptions(config)
 const {TikTokLiveConnection}=require('tiktok-live-connector')
 const c=new TikTokLiveConnection('demo',{webClientOptions:{agent:network.agent},wsClientOptions:network.wsClientOptions})
 await assert.rejects(c.webClient._gotInstance.get('https://room.invalid/',{retry:{limit:0}}))
 for(const client of Object.values(c.apiClients)){
  const opts=client.configuration.baseOptions
  assert.equal(opts.proxy,false)
  await assert.rejects(client.rooms.axios.get('https://sign.invalid/',opts))
 }
 const ws=c._wsClientProvider({baseUrl:'wss://stream.invalid/',wsHeaders:{},wsParams:{}})
 await once(ws,'error')
 assert.deepEqual(await proxy.testProxy(config),{status:0})
 assert.deepEqual(destinations,['room.invalid','sign.invalid','sign.invalid','stream.invalid','www.tiktok.com'])
})

test('saved credentials never reach the UI or a changed proxy endpoint',t=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'banbo-auth-'))
 const file=path.join(dir,'proxy.json')
 t.after(()=>{if(fs.existsSync(file))fs.unlinkSync(file);fs.rmdirSync(dir)})
 let stored
 const storage={
  isEncryptionAvailable:()=>true,
  encryptString:value=>{stored=value;return Buffer.from('opaque')},
  decryptString:value=>{assert.equal(value.toString(),'opaque');return stored}
 }
 const value={...proxy.defaults,enabled:true,username:'sample',password:'secret-example'}
 proxy.save(file,value,storage)
 const raw=fs.readFileSync(file,'utf8')
 assert.ok(!raw.includes(value.password)&&!raw.includes(value.username))
 const config=proxy.read(file,storage)
 assert.deepEqual(config,value)
 const ui=proxy.publicConfig(config)
 assert.equal(ui.hasPassword,true)
 assert.ok(!Object.hasOwn(ui,'password'))
 assert.deepEqual(proxy.resolve({...ui,password:''},config),value)
 assert.throws(()=>proxy.resolve({...ui,host:'elsewhere.invalid'},config))
 assert.throws(()=>proxy.resolve({...ui,port:9999},config))
 assert.throws(()=>proxy.resolve({...ui,username:'other'},config))
 assert.throws(()=>proxy.save(file,value,{isEncryptionAvailable:()=>false}))
})
