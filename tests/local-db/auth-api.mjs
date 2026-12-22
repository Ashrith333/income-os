// Local service integration. No URL, token, credential file or linked CLI project is accepted.
import {execFileSync,spawn} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,isAbsolute} from 'node:path';
import {once} from 'node:events';
import {createServer} from 'node:net';
import {randomBytes,randomUUID} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';
import pg from 'pg';
import {startSink} from './smtp-sink.mjs';
const {PILOT_PG_BIN:bin,PILOT_AUTH_BIN:authBin,PILOT_REST_BIN:restBin}=process.env;
for(const b of [bin,authBin,restBin])assert.ok(b&&isAbsolute(b),'Set absolute paths to local test executables');
const host='127.0.0.1';
const env={PATH:'/usr/bin:/bin',LANG:'C',TZ:'UTC'};
const scratch=mkdtempSync(join(tmpdir(),'income-db-'));
const data=join(scratch,'pg'),children=[];
const secret=()=>randomBytes(42).toString('hex');
const password=secret(),authPW=secret(),apiPW=secret(),jwt=secret();
const fixtures=name=>readFileSync(new URL('fixtures/'+name,import.meta.url),'utf8');
const ports=new Set();
async function port(){
  const s=createServer();s.listen(0,host);await once(s,'listening');
  const n=s.address().port;s.close();await once(s,'close');
  if(ports.has(n))return port();ports.add(n);return n;
}
const cli=(cmd,args,options={})=>execFileSync(join(bin,cmd),args,{cwd:scratch,env,stdio:'pipe',...options});
let db,up=false,smtp;
async function start(label,command,config,url){
  const p=spawn(command,[],{env:{...env,...config},cwd:scratch,stdio:['ignore','pipe','pipe']});
  children.push(p);
  let last='';
  const capture=chunk=>{last=(last+chunk.toString()).slice(-1500)};
  p.stderr.on('data',capture);p.stdout.on('data',capture);
  p.on('error',()=>{last='Unable to launch '+label});
  for(let i=0;i<100&&p.exitCode===null;i++){
    try{if((await fetch(url,{redirect:'error',signal:AbortSignal.timeout(1000)})).ok)return}catch{}
    await sleep(150);
  }
  throw Error(label+' startup failed '+last.replace(/postgres(?:ql)?:[^ "]+|[a-f0-9]{32,}/gi,'[redacted]'));
}
try{
  smtp=await startSink();
  const pgPort=await port(),authPort=await port(),restPort=await port();
  const auth='http://'+host+':'+authPort,rest='http://'+host+':'+restPort;
  const pgUrl=(user,pw)=>'postgres://'+user+':'+pw+'@'+host+':'+pgPort+'/postgres?sslmode=disable';
  const pwfile=join(scratch,'init');
  writeFileSync(pwfile,password,{mode:0o600});
  cli('initdb',['-D',data,'-U','postgres','--pwfile',pwfile,'--auth=scram-sha-256','--no-locale','-E','UTF8']);
  rmSync(pwfile);
  try{cli('pg_ctl',['-D',data,'-l',join(scratch,'local.log'),'-o','-h '+host+' -p '+pgPort+' -c unix_socket_directories=','-w','start'])}catch{throw Error(readFileSync(join(scratch,'local.log'),'utf8'))}
  up=true;
  db=new pg.Client({host,port:pgPort,user:'postgres',password,database:'postgres',ssl:false});
  await db.connect();
  await db.query(`create role anon; create role authenticated;
    create role authenticator noinherit login password '${apiPW}';
    grant anon, authenticated to authenticator;
    create role supabase_auth_admin login password '${authPW}';
    create schema auth authorization supabase_auth_admin;
    grant usage on schema auth to anon,authenticated;
    create extension if not exists pgcrypto;
    alter role supabase_auth_admin set search_path to auth, public;`);
  await start('Supabase Auth',authBin,{
    API_EXTERNAL_URL:auth,GOTRUE_API_HOST:host,GOTRUE_API_PORT:String(authPort),GOTRUE_SITE_URL:auth,
    GOTRUE_DB_DRIVER:'postgres',GOTRUE_DB_NAMESPACE:'auth',GOTRUE_DB_DATABASE_URL:pgUrl('supabase_auth_admin',authPW),
    GOTRUE_JWT_SECRET:jwt,GOTRUE_JWT_AUD:'authenticated',GOTRUE_JWT_DEFAULT_GROUP_NAME:'authenticated',
    GOTRUE_MAILER_AUTOCONFIRM:'true',GOTRUE_EXTERNAL_EMAIL_ENABLED:'true',GOTRUE_SMTP_HOST:host,GOTRUE_SMTP_PORT:String(smtp.port),GOTRUE_SMTP_ADMIN_EMAIL:'local@example.invalid',GOTRUE_SMTP_SENDER_NAME:'Disposable test only',GOTRUE_SMTP_MAX_FREQUENCY:'1s'
  },auth+'/health');
  console.log('Local Auth started');
  await db.query(fixtures('20261221183000_worker_foundation.sql'));
  await db.query(fixtures('20261222071100_pilot_moderation.sql'));
  await db.query(fixtures('20261222072200_fixture_import_receipts.sql'));
  await db.query(fixtures('20261222091500_sandbox_referrals.sql'));
  await db.query(fixtures('seed.sql'));
  await db.query(fixtures('worker_foundation.sql'));
  console.log('PostgreSQL migration, seed and role assertions passed');
  await start('PostgREST',restBin,{
    PGRST_DB_URI:pgUrl('authenticator',apiPW),PGRST_SERVER_HOST:host,PGRST_SERVER_PORT:String(restPort),
    PGRST_DB_SCHEMAS:'public',PGRST_DB_ANON_ROLE:'anon',PGRST_JWT_SECRET:jwt,PGRST_DB_POOL:'3'
  },rest+'/');
  const request=async(url,method,body,token)=>{
    const res=await fetch(url,{method,redirect:'error',signal:AbortSignal.timeout(12000),
      headers:{'Content-Type':'application/json',Prefer:'return=representation',...(token?{Authorization:'Bearer '+token}:{})},
      body:body?JSON.stringify(body):undefined});
    const text=await res.text();
    return {status:res.status,data:text?JSON.parse(text):null};
  };
  async function account(){
    const payload={email:randomUUID()+'@example.invalid',password:secret().slice(0,48)};
    const signup=await request(auth+'/signup','POST',payload);
    assert.equal(signup.status,200,'synthetic signup '+(signup.data?.error_code??signup.status));
    const signIn=await request(auth+'/token?grant_type=password','POST',payload);
    assert.equal(signIn.status,200,'password sign-in');
    assert.ok(signIn.data.access_token);assert.equal(signIn.data.user.role,'authenticated');
    return {id:signIn.data.user.id,access:signIn.data.access_token,...payload};
  }
  const a=await account(),b=await account();
  assert.notEqual(a.id,b.id);
  console.log('Two ordinary local sign-ins passed');
  const api=(user,table,method='GET',body)=>request(rest+'/'+table,method,body,user?.access);
  const expect=async(p,status)=>{
    const r=await p;
    assert.ok([status].flat().includes(r.status),'expected '+status+', got '+r.status+' '+(r.data?.code??''));return r.data;
  };
  const create=async(user,t,row)=>{
    const [item]=await expect(api(user,t,'POST',row),201);
    assert.equal(item.owner_id,user.id);return item;
  };
  for(const [me,other] of [[a,b],[b,a]]){
    const profile={display_name:'Synthetic',city:'Bengaluru'};
    const registration={platform_code:'fictional',work_role:'auto',city:'Bengaluru',self_reported_status:'approved'};
    const vehicle={label:'Synthetic',vehicle_class:'auto',cost_paise_per_km:125};
    await create(me,'profiles',profile);await create(me,'user_platforms',registration);
    const v=await create(me,'vehicles',vehicle);
    const shift={vehicle_id:v.id,starts_at:'2026-12-21T10:00:00Z'};
    const s=await create(me,'shifts',shift);
    const entry={shift_id:s.id,client_mutation_id:randomUUID(),direction:'income',amount_paise:50000,category:'ride',occurred_at:shift.starts_at};
    await create(me,'ledger_entries',entry);
    await expect(api(other,'shifts','POST',shift),[403,409]);
    await expect(api(other,'ledger_entries','POST',{...entry,client_mutation_id:randomUUID()}),[403,409]);
    for(const [t,row,delta] of [['profiles',profile,{city:'Edited'}],['user_platforms',registration,{self_reported_status:'pending'}],
      ['vehicles',vehicle,{label:'Changed'}],['shifts',shift,{ends_at:'2026-12-21T11:30:00Z'}],['ledger_entries',entry,{amount_paise:40000}]]){
      const filter=t+'?owner_id=eq.'+me.id;
      assert.deepEqual(await expect(api(other,filter),200),[]);
      assert.deepEqual(await expect(api(other,filter,'PATCH',delta),200),[]);
      assert.deepEqual(await expect(api(other,filter,'DELETE'),200),[]);
      await expect(api(other,t,'POST',{...row,owner_id:me.id}),403);
      await expect(api(me,filter,'PATCH',{owner_id:other.id}),403);
      const own=await expect(api(me,filter,'PATCH',delta),200);
      assert.equal(own.length,1);assert.equal(own[0].version,2);
      await expect(api(null,t),[401,403]);
    }
    const receipt={p_purpose:'sync',p_notice_version:1,p_decision:'grant',p_recipient:null,p_client_mutation_id:randomUUID()};
    const rpc='rpc/record_worker_consent';
    const id=await expect(api(me,rpc,'POST',receipt),200);
    assert.equal(await expect(api(me,rpc,'POST',receipt),200),id);
    await expect(api(me,rpc,'POST',{...receipt,p_decision:'revoke'}),400);
    assert.deepEqual(await expect(api(other,'consent_events?owner_id=eq.'+me.id),200),[]);
    await expect(api(me,'consent_events','DELETE'),403);
    await expect(api(me,'role_memberships','POST',{owner_id:me.id,role_code:'operator'}),403);
  }
  for(const t of ['ledger_entries','shifts','vehicles','user_platforms','profiles']){
    for(const u of [a,b])assert.equal((await expect(api(u,t+'?owner_id=eq.'+u.id,'DELETE'),200)).length,1);
  }
  console.log('PASS: 2 real local sessions, owner CRUD, foreign keys, cross-account and anonymous denials, role and consent restrictions');
  const {runModeration}=await import('./moderation-api.mjs');
  const moderation=await runModeration({db,account,api,expect});
  const {runReferrals}=await import('./referral-api.mjs');
  await runReferrals({db,api,expect,moderation});
  await db.query(fixtures('20261222092100_consent_ledger_sync.sql'));
  await db.query("notify pgrst, 'reload schema'");
  await sleep(1000);
  const {runSync}=await import('./sync-api.mjs');
  await runSync({account,api,expect,auth,request});
  await db.query(fixtures('20261222101900_sandbox_passport.sql'));
  await db.query("notify pgrst, 'reload schema'");await sleep(1000);
  const {runPassport}=await import('./passport-api.mjs');await runPassport({db,account,api,expect,moderation});
  {
    await db.query(fixtures('20261222102600_sandbox_attribution.sql'));
    await db.query("notify pgrst, 'reload schema'");await sleep(1000);
    const {runAttribution}=await import('./attribution-api.mjs');
    await runAttribution({db,account,api,expect,moderation});
  }
  if(process.env.PILOT_ACCOUNT_BROWSER==='1'){
    const {runAccountBrowser}=await import('./account-browser.mjs');
    const c=await account(),d=await account();
    await runAccountBrowser({auth,rest,a:c,b:d,request,smtp,moderation});
  }
}finally{
  if(db)await db.end().catch(()=>{});
  if(smtp)await smtp.close();
  for(const p of children)if(p.exitCode===null)p.kill();
  if(up)cli('pg_ctl',['-D',data,'-m','fast','-w','stop']);
  rmSync(scratch,{recursive:true,force:true});
}
