'use strict'
const fs=require('node:fs')
const path=require('node:path')

// Only the desktop main process owns the files. One active file and two archives.
function createCommentLog(dir,{limit=2*1024*1024,now=Date.now}={}){
 const file=n=>path.join(dir,n?'comments.'+n+'.jsonl':'comments.jsonl')
 const day=()=>new Date(now()).toISOString().slice(0,10)
 let queue='',bytes=0,lastDay='',lost=0
 function prune(){
  const cutoff=now()-72*3600000
  for(let n=0;n<=2;n++){
   const stat=fs.statSync(file(n),{throwIfNoEntry:false})
   if(stat&&stat.mtimeMs<cutoff)fs.unlinkSync(file(n))
  }
  lastDay=day()
 }
 function flush(){
  try{
   if(lastDay!==day())prune()
   if(!queue)return
   fs.mkdirSync(dir,{recursive:true})
   const active=fs.statSync(file(0),{throwIfNoEntry:false})
   if(active&&(active.size+bytes>limit||active.mtime.toISOString().slice(0,10)!==day())){
    if(fs.existsSync(file(2)))fs.unlinkSync(file(2))
    for(let n=1;n>=0;n--)if(fs.existsSync(file(n)))fs.renameSync(file(n),file(n+1))
   }
   fs.appendFileSync(file(0),queue,{mode:0o600})
   queue='';bytes=0
  }catch{
   // Never interrupt the live feed if the log directory becomes unavailable.
   lastDay=day()
  }
 }
 function write(row){
  const line=JSON.stringify({time:now(),...row,...(lost?{lostLogEntries:lost}:{})})+'\n'
  const size=Buffer.byteLength(line)
  if(size>limit){lost++;return}
  if(bytes+size>Math.min(limit,131072))flush()
  if(bytes+size>limit){lost++;return}
  queue+=line;bytes+=size;lost=0
 }
 function display(session,stage,seq){
  if(typeof session!=='string'||!/^[-0-9a-f]{36}$/.test(session))return
  if(!['received','filtered','paused','listed','visible'].includes(stage))return
  if(!Array.isArray(seq)||!seq.length||seq.length>500||!seq.every(n=>Number.isSafeInteger(n)&&n>0))return
  write({session,stage,seq})
 }
 flush()
 const timer=setInterval(flush,2000)
 timer.unref()
 return {write,display,close(){clearInterval(timer);flush()}}
}
module.exports={createCommentLog}
