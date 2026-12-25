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

test('Korean chrome and event labels keep creator text and gift names intact',()=>{
  const vm=require('node:vm'),fs=require('node:fs')
  const code=fs.readFileSync(require.resolve('./locale.js'),'utf8')
  function language(lang){
    return vm.runInNewContext(code+'\n;({tr,updateText,eventText})',{localStorage:{getItem:()=>lang}})
  }
  const ko=language('ko'),zh=language('zh-CN')
  assert.equal(ko.tr('添加主播'),'크리에이터 추가')
  assert.equal(ko.eventText(1,'关注了主播'),'팔로우했습니다')
  assert.equal(ko.eventText(0,'送出Rose × 3'),'Rose × 3 보냈습니다')
  assert.equal(zh.eventText(0,'送出Rose × 3'),'送出Rose × 3')
  assert.match(ko.updateText('正在下载 v1.4.0'),/^v1\.4\.0 /)
  assert.match(ko.updateText('v1.4.0 已就绪，退出时安装'),/종료 시 설치/)
  assert.equal(zh.tr('检查更新'),'检查更新')
})
