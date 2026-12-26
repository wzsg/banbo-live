'use strict'
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const {createSession}=require('./session.cjs')
const port=Number(process.env.BANBO_PORT||32178),addr='127.0.0.1:'+port
const file=process.env.BANBO_FILE||path.join(__dirname,'accounts.json')
function start(network={},trace,storage){
const session=createSession({network,trace,file,storage})
const {rooms}=session
const server=http.createServer(async(req,res)=>{
 const send=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data))}
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','no-referrer')
 if(req.headers.host!==addr||req.headers.origin&&req.headers.origin!=='http://'+addr)return send(403,{})
 try{
 if(req.url==='/health')return send(200,{app:'banbo',authorized:session.authorized(),version:require('./package.json').version})
 if(req.method==='GET'&&['/account.css','/account.js','/locale.js','/chrome.js','/settings.js','/settings.css'].includes(req.url)){
  res.setHeader('Content-Type',req.url.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8')
  return res.end(fs.readFileSync(path.join(__dirname,req.url.slice(1))))
 }
 if(req.url==='/'&&req.method==='GET'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(fs.readFileSync(path.join(__dirname,'index.html'),'utf8').replace('__VERSION__',require('./package.json').version))}
 if(req.method==='GET'&&req.url.startsWith('/state?')){
 if(!session.authorized()||req.headers['x-banbo-session']!==session.sid())return send(401,{error:'AUTH'})
 const target=new URL(req.url,'http://'+addr).searchParams.get('id')||rooms.keys().next().value
 return send(200,[...rooms.values()].map(r=>{const p=r.p;return p.id===target?{...p,alias:r.alias}:{alias:r.alias,id:p.id,name:p.name,avatar:p.avatar,status:p.status,note:p.note,checked:p.checked}}))
 }
 if(req.method!=='POST'||req.headers['content-type']!=='application/json')return send(404,{})
 req.setEncoding('utf8');let body='';for await(const chunk of req){body+=chunk;if(body.length>4096)return send(413,{})}
 if(!process.versions.electron&&req.url==='/shutdown'&&req.headers['x-banbo']==='local'){
  send(200,{ok:true})
  session.close()
  setTimeout(()=>process.exit(0),200)
  return
 }
 const action=req.url.slice(1)
 if(!/^(info|login|register|restore|logout|password|sessions|revoke|migrate|edit|retry|remove|add)$/.test(action))return send(404,{})
 const data=await session.handle(action,JSON.parse(body))
 send(200,data)
 }catch(e){send(e.status||400,{error:e.status?e.code:'INVALID'})}
}).listen(port,'127.0.0.1',()=>console.log('Banbo http://'+addr))



server.once('close',session.close)
return {server,addr,session}
}
module.exports=process.versions.electron?{start}:start()
