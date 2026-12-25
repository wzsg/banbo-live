const {test}=require('node:test')
const assert=require('node:assert/strict')
const {EventEmitter}=require('node:events')
const {configureUpdates}=require('./updates.cjs')
test('automatic download, no interruption on update, install only on normal exit',async()=>{
  const u=new EventEmitter()
  let calls=0,status=''
  u.checkForUpdates=async()=>{calls++;u.emit('update-available',{version:'2.0.0'});return {}}
  const check=configureUpdates(u,s=>status=s)
  await check();await check()
  assert.equal(calls,1)
  assert.equal(u.autoDownload,true)
  assert.equal(u.autoInstallOnAppQuit,true)
  assert.equal(u.allowDowngrade,false)
  assert.equal(u.allowPrerelease,false)
  u.emit('update-downloaded',{version:'2.0.0'})
  await check()
  assert.match(status,/退出时安装/)
  assert.equal(calls,1)
})
test('network errors do not prevent later checks',async()=>{
  const u=new EventEmitter()
  let status=''
  const check=configureUpdates(u,s=>status=s)
  u.checkForUpdates=async()=>{throw Error('offline')}
  await check()
  assert.match(status,/失败/)
  u.checkForUpdates=async()=>{u.emit('update-not-available');return {}}
  await check()
  assert.match(status,/最新/)
})
