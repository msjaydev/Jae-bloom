const fs=require('node:fs');
const cfg=fs.readFileSync('config.js','utf8');
const base=cfg.match(/supabaseUrl:\s*"([^"]+)"/)[1], key=cfg.match(/supabaseAnonKey:\s*"([^"]+)"/)[1];
const stamp=Date.now().toString(36).slice(-7), users=['sync'+stamp,'isolate'+stamp], pass='SyncTest!'+Math.random().toString(36).slice(2)+'A9';
const headers={apikey:key,'Content-Type':'application/json'};
async function call(path,method='POST',body=null,token=key){
 const h={...headers,Authorization:'Bearer '+token,Prefer:'return=representation'};
 const r=await fetch(base+path,{method,headers:h,body:body===null?undefined:JSON.stringify(body)});
 const raw=await r.text();let data;try{data=JSON.parse(raw)}catch{data=raw}
 return {status:r.status,data};
}
(async()=>{
 const tokens=[];
 try {
  const a=await call('/functions/v1/username-auth','POST',{action:'signup',username:users[0],password:pass});
  if(a.status!==201)throw Error('first signup '+a.status+' '+JSON.stringify(a.data));
  const b=await call('/functions/v1/username-auth','POST',{action:'signup',username:users[1],password:pass});
  if(b.status!==201)throw Error('second signup '+b.status);
  const login=async u=>call('/auth/v1/token?grant_type=password','POST',{email:u+'@accounts.jaebloom.invalid',password:pass});
  const a1=await login(users[0]), a2=await login(users[0]), b1=await login(users[1]);
  for(const x of [a1,a2,b1]){if(x.status!==200)throw Error('login '+x.status);tokens.push(x.data.access_token)}
  const uid=a1.data.user.id;
  const ins=await call('/rest/v1/cycle_logs','POST',{user_id:uid,start_date:'2026-01-03',end_date:'2026-01-07',notes:'temporary sync test'},tokens[0]);
  if(ins.status!==201)throw Error('insert '+ins.status+' '+JSON.stringify(ins.data));
  const id=ins.data[0].id;
  const read2=await call('/rest/v1/cycle_logs?select=id,start_date,notes&id=eq.'+id,'GET',null,tokens[1]);
  if(read2.status!==200||read2.data.length!==1)throw Error('second-device read failed '+read2.status+' '+JSON.stringify(read2.data));
  console.log('same account second session sees same saved record: PASS');
  const other=await call('/rest/v1/cycle_logs?select=id&id=eq.'+id,'GET',null,tokens[2]);
  if(other.status!==200||other.data.length!==0)throw Error('cross-account read isolation failed');
  console.log('different account cannot read record: PASS');
  const forged=await call('/rest/v1/cycle_logs','POST',{user_id:uid,start_date:'2026-01-04',notes:'forgery test'},tokens[2]);
  if(![401,403].includes(forged.status))throw Error('cross-account insert not blocked '+forged.status);
  console.log('different account cannot write as owner: PASS');
  const cleanup=await call('/functions/v1/delete-account','POST',{},tokens[0]);
  const cleanup2=await call('/functions/v1/delete-account','POST',{},tokens[2]);
  console.log('cleanup responses:',cleanup.status,cleanup2.status);
  if(cleanup.status!==200||cleanup2.status!==200)throw Error('cleanup did not complete');
  tokens.length=0;
  console.log('CROSS-DEVICE SYNC + RLS ISOLATION TEST PASSED');
 } finally {
  for(const t of tokens)await fetch(base+'/functions/v1/delete-account',{method:'POST',headers:{...headers,Authorization:'Bearer '+t},body:'{}'});
 }
})().catch(e=>{console.error(e.message);process.exitCode=1;});