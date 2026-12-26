const {test}=require('node:test'),assert=require('node:assert/strict')
const {applyState}=require('./relay.cjs')
test('replay keeps earlier comments during bursts, replaces history on reconnect and drops stale sessions',()=>{
 const r={p:{}}
 const rows=Array.from({length:800},(_,i)=>[i<400?4:3,'','',0,i+1])
 const m={p:{seq:800},session:'a',first:true,history:[[1,10]],rows}
 applyState(r,m)
 assert.equal(r.p.stream.length,500)
 assert.equal(r.p.stream[0][4],151)
 applyState(r,{...m,first:false,rows:rows.slice(-5),history:[[1,20],[2,15]]})
 assert.deepEqual(r.p.history,[[1,20],[2,15]])
 assert.equal(new Set(r.p.stream.map(v=>v[4])).size,500)
 applyState(r,{...m,session:'b',rows:[]})
 assert.equal(r.p.stream.length,0)
})
