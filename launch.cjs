const {spawn}=require('node:child_process')
const url='http://127.0.0.1:'+(process.env.BANBO_PORT||32178)
async function ready(){
 try{return (await (await fetch(url+'/health',{signal:AbortSignal.timeout(800)})).json()).app==='banbo'}catch{return false}
}
async function main(){
 if(!await ready()){
 require('./server.cjs')
 for(let i=0;i<25&&!await ready();i++)await new Promise(r=>setTimeout(r,200))
 console.log('Keep this window open. Press Ctrl+C to stop.')
 }
 if(await ready())spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true,stdio:'ignore'}).unref()
 else throw Error('Cannot open local dashboard')
}
main()
