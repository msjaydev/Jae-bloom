const fs=require('node:fs');
const cfg=fs.readFileSync('config.js','utf8');
const base=cfg.match(/supabaseUrl:\s*"([^"]+)"/)[1];
const key=cfg.match(/supabaseAnonKey:\s*"([^"]+)"/)[1];
const username='jb'+Date.now().toString(36).slice(-10);
const password='TestPass!'+Math.random().toString(36).slice(2)+'Z9';
const nextPassword='ResetPass!'+Math.random().toString(36).slice(2)+'Y8';
const headers={apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'};
async function post(path,body,extra={}){const r=await fetch(base+path,{method:'POST',headers:{...headers,...extra},body:JSON.stringify(body)});const t=await r.text();let data={};try{data=JSON.parse(t)}catch{}return {status:r.status,data};}
(async()=>{
 let token=null;
 try{
  const breached=await post('/functions/v1/username-auth',{action:'signup',username,password:'Password123!'});
  console.log('known breached password rejected',breached.status===400 && /known data breaches/i.test(breached.data.error||''));
  if(breached.status!==400 || !/known data breaches/i.test(breached.data.error||''))throw Error('known breached password was not rejected');
  const signup=await post('/functions/v1/username-auth',{action:'signup',username,password});
  console.log('signup',signup.status,!!signup.data.recoveryCode,signup.data.error||'');
  if(signup.status!==201||!signup.data.recoveryCode)throw Error('signup failed');
  const code=signup.data.recoveryCode;
  const login=await post('/auth/v1/token?grant_type=password',{email:username+'@accounts.jaebloom.invalid',password});
  console.log('username login',login.status,!!login.data.access_token);
  if(login.status!==200||!login.data.access_token)throw Error('login failed');
  token=login.data.access_token;
  const rotate=await post('/functions/v1/username-auth',{action:'rotate-recovery-code'},{Authorization:'Bearer '+token});
  console.log('rotate recovery',rotate.status,!!rotate.data.recoveryCode);
  if(rotate.status!==200||!rotate.data.recoveryCode)throw Error('rotate failed');
  const oldCode=await post('/functions/v1/username-auth',{action:'recover',username,recoveryCode:code,newPassword:nextPassword});
  console.log('old recovery invalidated',oldCode.status===400);
  if(oldCode.status!==400)throw Error('old recovery code remained valid');
  const recovery=await post('/functions/v1/username-auth',{action:'recover',username,recoveryCode:rotate.data.recoveryCode,newPassword:nextPassword});
  console.log('recovery reset',recovery.status);
  if(recovery.status!==200)throw Error('recovery failed');
  const replay=await post('/functions/v1/username-auth',{action:'recover',username,recoveryCode:rotate.data.recoveryCode,newPassword:password});
  console.log('one-time recovery',replay.status===400);
  if(replay.status!==400)throw Error('recovery code reusable');
  const newLogin=await post('/auth/v1/token?grant_type=password',{email:username+'@accounts.jaebloom.invalid',password:nextPassword});
  console.log('new password login',newLogin.status,!!newLogin.data.access_token);
  if(newLogin.status!==200)throw Error('new password login failed');
  token=newLogin.data.access_token;
  const del=await fetch(base+'/functions/v1/delete-account',{method:'POST',headers:{...headers,Authorization:'Bearer '+token},body:'{}'});
  console.log('delete account',del.status);
  if(del.status!==200)throw Error('delete failed');
  token=null;
  console.log('AUTH FLOW TEST PASSED');
 }finally{
  if(token)await fetch(base+'/functions/v1/delete-account',{method:'POST',headers:{...headers,Authorization:'Bearer '+token},body:'{}'});
 }
})().catch(e=>{console.error(e.message);process.exitCode=1;});
