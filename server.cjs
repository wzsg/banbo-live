'use strict'
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const {createRelay}=require('./relay.cjs')
const port=Number(process.env.BANBO_PORT||32178),addr='127.0.0.1:'+port
const file=process.env.BANBO_FILE||path.join(__dirname,'accounts.json')
function start(network={},trace,storage){
const relay=createRelay({network,trace,file:path.join(path.dirname(file),'device.bin'),storage})
const {rooms,register,stop,retry}=relay
const valid=id=>typeof id==='string'&&/^[a-z0-9_][a-z0-9_.]{0,23}$/.test(id)&&!id.endsWith('.')
const write=()=>{fs.writeFileSync(file+'.tmp',JSON.stringify([...rooms.keys()]));fs.renameSync(file+'.tmp',file)}
if(fs.existsSync(file))JSON.parse(fs.readFileSync(file,'utf8')).filter(valid).forEach((id,i)=>register(id,2000*i))

const server=http.createServer(async(req,res)=>{
 const send=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data))}
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','no-referrer')
 if(req.headers.host!==addr||req.headers.origin&&req.headers.origin!=='http://'+addr)return send(403,{})
 try{
 if(req.url==='/health')return send(200,{app:'banbo',authorized:relay.authorized(),version:require('./package.json').version})
 if(req.method==='GET'&&['/activate.js','/locale.js','/chrome.js','/settings.js','/settings.css'].includes(req.url)){
  res.setHeader('Content-Type',req.url.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8')
  return res.end(fs.readFileSync(path.join(__dirname,req.url.slice(1))))
 }
 if(req.url==='/'&&req.method==='GET'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(fs.readFileSync(path.join(__dirname,'index.html'),'utf8').replace('__VERSION__',require('./package.json').version))}
 if(req.method==='GET'&&req.url.startsWith('/state?')){
 const target=new URL(req.url,'http://'+addr).searchParams.get('id')||rooms.keys().next().value
 return send(200,[...rooms.values()].map(r=>{const p=r.p;return p.id===target?r.p:{id:p.id,name:p.name,avatar:p.avatar,status:p.status,note:p.note,checked:p.checked}}))
 }
 if(req.method!=='POST'||req.headers['content-type']!=='application/json')return send(404,{})
 let body='';for await(const chunk of req){body+=chunk;if(body.length>512)return send(413,{})}
 if(!process.versions.electron&&req.url==='/shutdown'&&req.headers['x-banbo']==='local'){
  send(200,{ok:true})
  for(const r of rooms.values())stop(r)
  setTimeout(()=>process.exit(0),200)
  return
 }
 if(req.url==='/activate')return send(await relay.activate(JSON.parse(body).code)?200:403,{})
 if(req.url==='/add'&&rooms.size>=20)return send(409,{error:'最多添加 20 位主播'})
 const {id}=JSON.parse(body);if(!valid(id))return send(400,{error:'请输入有效的 TikTok 用户名'})
 const r=rooms.get(id)
 if(req.url==='/add'&&!r){register(id);write()}
 else if(req.url==='/remove'&&r){rooms.delete(id);stop(r);write()}
 else if(req.url==='/retry'&&!retry(r))return send(409,{error:'冷却中或正在连接，请等待自动检测'})
 else if(req.url==='/retry'){}
 else return send(409,{error:'账号已存在或正在连接'})
 send(200,{ok:true})
 }catch(e){send(400,{error:'操作失败，请检查输入和文件权限'})}
}).listen(port,'127.0.0.1',()=>console.log('Banbo http://'+addr))



server.once('close',relay.close)
return {server,addr}
}
module.exports=process.versions.electron?{start}:start()
