// This test runs only inside the disposable local Auth/PostgREST orchestrator.
// The proxy routes only exact app endpoints. No hosted URLs, assets or credentials.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFileSync,existsSync} from 'node:fs';
import {join,resolve,extname} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.webmanifest':'application/manifest+json'};
const allowedAuth=new Set(['/auth/token','/auth/recover','/auth/logout','/auth/verify','/auth/user']);
const allowedRest=new Set(['/rest/ledger_entries','/rest/rpc/record_worker_consent',...['pilot_view','pilot_review_source','pilot_flag','pilot_submit_listing','pilot_moderate','pilot_report','pilot_block','pilot_appeal','pilot_support_request','pilot_review_appeal','pilot_review_support','pilot_share_interest','pilot_referral_view','pilot_referral_event','pilot_referral_start','worker_sync_status','worker_sync_control','worker_sync_put','worker_sync_delete','pilot_passport_list','pilot_passport_create','pilot_passport_get','pilot_passport_revoke','pilot_attribution_view','pilot_attribution_create','pilot_attribution_action'].map(n=>'/rest/rpc/'+n)]);
export async function runAccountBrowser({auth,rest,a,b,request,smtp,moderation}){
  const {chromium}=require('playwright');
  const files=resolve('www');let failNextInsert=false,proxyWrites=0,holdNextInsert=false,heldInsert=null,releaseInsert=null;
  const server=createServer(async(req,res)=>{
    try{
      const u=new URL(req.url,'http://127.0.0.1');
      const authPath=allowedAuth.has(u.pathname),restPath=allowedRest.has(u.pathname);
      if(authPath||restPath){
        if(!['GET','POST','PUT'].includes(req.method)){res.writeHead(405).end();return;}
        const chunks=[];let bytes=0;
        for await(const chunk of req){bytes+=chunk.length;if(bytes>500000){res.writeHead(413).end();return;}chunks.push(chunk);}
        const body=Buffer.concat(chunks);
        const upstream=(authPath?auth:rest)+u.pathname.replace(/^\/(auth|rest)/,'')+u.search;
        const headers={'Content-Type':'application/json'};
        if(req.headers.authorization)headers.Authorization=req.headers.authorization;
        if(req.headers.prefer)headers.Prefer=req.headers.prefer;
        const r=await fetch(upstream,{method:req.method,redirect:'error',headers,body:['POST','PUT'].includes(req.method)?body:undefined,signal:AbortSignal.timeout(15000)});
        const payload=await r.text();
        if(req.method==='POST'&&u.pathname==='/rest/rpc/worker_sync_put'&&r.ok&&payload==='"inserted"'){
          proxyWrites++;
          if(holdNextInsert){holdNextInsert=false;heldInsert();await new Promise(resolve=>{releaseInsert=resolve;setTimeout(resolve,5000);});}
          if(failNextInsert){failNextInsert=false;res.writeHead(502,{'Cache-Control':'no-store'}).end('Simulated lost response after actual insert');return;}
        }
        res.writeHead(r.status,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(payload);
        return;
      }
      const name=u.pathname==='/'?'index.html':u.pathname.slice(1);
      if(!/^[A-Za-z0-9_.-]+$/.test(name)||!Object.hasOwn(MIME,extname(name))||!existsSync(join(files,name))){res.writeHead(404).end();return;}
      res.writeHead(200,{'Content-Type':MIME[extname(name)]}).end(readFileSync(join(files,name)));
    }catch{res.writeHead(500,{'Cache-Control':'no-store'}).end('Local proxy error');}
  });
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const origin='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
  try{
    const p=await browser.newPage({viewport:{width:390,height:844}});
    const errors=[],external=[];
    p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(origin+'/'))external.push(r.url());});
    await p.addInitScript(()=>{window.__INCOME_DEV_CONFIG__={mode:'disposable-local',authPath:'/auth',restPath:'/rest'}});
    await p.clock.install({time:new Date()});await p.goto(origin+'/');
    const guestKey='income-os-v0.1';
    await p.click('#mobileNav [data-nav=earn]');
    await p.fill('#amount','500');await p.fill('#source','ride synthetic');await p.click('#ledgerForm .action');
    await p.selectOption('#kind','Expense');await p.fill('#amount','100');await p.fill('#source','fuel synthetic');await p.click('#ledgerForm .action');
    const guest=await p.evaluate(k=>localStorage.getItem(k),guestKey);
    async function openAccount(){await p.click('#mobileNav [data-nav=profile]');await p.click('[data-nav=account]');}
    async function login(u){
      await p.fill('#devEmail',u.email);await p.fill('#devPassword',u.password);await p.click('#devSignInForm .action');
      await p.locator('#previewGuestLedger').waitFor({timeout:15000});
    }
    async function remoteRows(u){const result=await request(rest+'/ledger_entries','GET',null,u.access);assert.equal(result.status,200);return result.data;}
    await openAccount();await login(a);
    await p.click('#previewGuestLedger');await p.click('#declineGuestImport');
    assert.equal((await remoteRows(a)).length,0);assert.equal(proxyWrites,0);
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),guestKey),guest);
    p.once('dialog',x=>x.accept());await p.click('[data-sync-action=enable]');await p.getByText('Privacy action confirmed by local server.',{exact:true}).waitFor();
    await p.click('#previewGuestLedger');await p.locator('[data-sync-select="1"]').uncheck();await p.getByText('1 of 2 actual income/expense entries selected.',{exact:false}).waitFor();failNextInsert=true;await p.click('#confirmGuestImport');
    await p.getByText('Import not fully confirmed.',{exact:false}).waitFor({timeout:15000});
    assert.equal((await remoteRows(a)).length,1);
    await p.click('#confirmGuestImport');await p.getByText('Imported 0, already present 1, conflicts skipped 0, previously deleted 0.',{exact:false}).waitFor({timeout:15000});
    assert.equal((await remoteRows(a)).length,1);
    await p.click('#previewGuestLedger');await p.locator('[data-sync-select="0"]').uncheck();await p.click('#confirmGuestImport');await p.getByText('Imported 1, already present 0, conflicts skipped 0, previously deleted 0.',{exact:false}).waitFor({timeout:15000});
    assert.equal((await remoteRows(a)).length,2);
    await p.click('#previewGuestLedger');await p.click('#confirmGuestImport');
    await p.getByText('Imported 0, already present 2, conflicts skipped 0, previously deleted 0.',{exact:false}).waitFor({timeout:15000});
    assert.equal((await remoteRows(a)).length,2);assert.equal(proxyWrites,2);
    await p.click('#mobileNav [data-nav=earn]');assert.match(await p.innerText('#content'),/₹400/);assert.equal(await p.locator('#ledgerForm').count(),0);
    await p.click('#mobileNav [data-nav=compare]');
    for(const [k,v] of Object.entries({platform:'Account A synthetic estimate',gross:'120',cost:'10',pickup:'5',duration:'20',wait:'0'}))await p.fill('#'+k,v);
    await p.click('#offerForm [type=submit]');assert.match(await p.innerText('#content'),/Account A synthetic estimate/);
    await p.click('#mobileNav [data-nav=discover]');await p.click('[data-nav=training]');await p.click('[data-training-complete=nqr-electrician]');
    assert.match(await p.locator('[data-training-id=nqr-electrician]').innerText(),/Completed \(self-reported\)/);
    await p.click('#mobileNav [data-nav=profile]');await p.click('[data-nav=account]');await p.click('#devSignOut');await p.locator('#devEmail').waitFor();
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),guestKey),guest);
    await login(b);await p.click('#mobileNav [data-nav=earn]');assert.match(await p.innerText('#content'),/No records imported yet/);assert.equal((await remoteRows(b)).length,0);
    await p.click('#mobileNav [data-nav=compare]');assert.doesNotMatch(await p.innerText('#content'),/Account A synthetic estimate/);
    await p.click('#mobileNav [data-nav=discover]');await p.click('[data-nav=training]');
    assert.match(await p.locator('[data-training-id=nqr-electrician]').innerText(),/Record completion/);
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),guestKey),guest);
    await p.clock.fastForward(3605000);
    await p.locator('#devEmail').waitFor({timeout:15000});
    assert.match(await p.innerText('#content'),/Session expired/);
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),guestKey),guest);
    await p.fill('#devEmail',b.email);await p.click('#devRecovery');
    await p.getByText('Local recovery request accepted',{exact:false}).waitFor({timeout:15000});
    let recoveryToken=null;
    for(let i=0;i<30&&!recoveryToken;i++){recoveryToken=smtp.tokenFor(b.email);if(!recoveryToken)await new Promise(r=>setTimeout(r,200));}
    assert.ok(recoveryToken,'Disposable local recovery token arrived');
    await p.getByText('Complete local recovery',{exact:true}).click();
    const newPassword='SyntheticNewLocalPassword_123!';
    await p.fill('#recoverEmail',b.email);await p.fill('#recoverToken',recoveryToken);await p.fill('#recoverPassword',newPassword);await p.click('#devRecoverForm button[type=submit]');
    await p.getByText('Local test password reset.',{exact:false}).waitFor({timeout:15000});
    const old=await request(auth+'/token?grant_type=password','POST',{email:b.email,password:b.password});
    assert.ok(old.status>=400,'old password rejected');
    await login({...b,password:newPassword});
    await p.click('#devSignOut');await p.locator('#devEmail').waitFor();
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),guestKey),guest);
    if(moderation){
      const openConsole=async()=>{await p.click('[data-nav=console]');await p.getByRole('heading',{name:'Listings',exact:true}).waitFor({timeout:15000});};
      const signOut=async()=>{await openAccount();await p.click('#devSignOut');await p.locator('#devEmail').waitFor();};
      await login(moderation.employer);await openConsole();
      await p.fill('#pilotTitle','Browser fictional listing');await p.fill('#pilotLink','https://a.example.invalid/browser-fixture');
      await p.fill('#pilotExpires',new Date(Date.now()+19800000+2*86400000).toISOString().slice(0,16));await p.click('#pilotListingForm .action');
      const card=()=>p.locator('[data-pilot-listing]').filter({hasText:'Browser fictional listing'});
      await card().waitFor({timeout:15000});assert.match(await card().innerText(),/submitted/);
      assert.equal(await card().locator('[data-pilot-action=publish]').count(),0);
      await signOut();await login(moderation.worker);await openConsole();assert.equal(await card().count(),0);
      await signOut();await login(moderation.reviewer);await openConsole();await card().locator('[data-pilot-action=publish]').click();
      await card().getByText('published',{exact:false}).waitFor({timeout:15000});
      await p.locator('[data-pilot-action=flag-on][data-pilot-id=sandbox-attribution]').click();await p.getByText('Local test action recorded.',{exact:true}).waitFor();

      await signOut();await login(moderation.worker);await openConsole();
      await p.locator('[data-pilot-listing]').filter({hasText:'Browser fictional listing'}).waitFor();
      p.once('dialog',x=>x.accept());await card().locator('[data-pilot-action=interest]').click();
      await p.locator('[data-pilot-interest]').filter({has:p.locator('[data-pilot-action=withdraw]')}).last().waitFor({timeout:15000});
      const listingId=await card().getAttribute('data-pilot-listing');
      await signOut();await login(moderation.other);await openConsole();assert.equal(await p.locator('[data-pilot-interest]').filter({hasText:listingId}).count(),0);
      await signOut();await login(moderation.employer);await openConsole();await p.locator('[data-pilot-interest]').filter({hasText:listingId}).waitFor({timeout:15000});
      await signOut();await login(moderation.worker);await openConsole();
      p.once('dialog',x=>x.accept());await p.locator('[data-pilot-interest]').filter({hasText:listingId}).locator('[data-pilot-action=withdraw]').click();
      await p.getByText('Local test action recorded.',{exact:true}).waitFor({timeout:15000});
      await signOut();await login(moderation.employer);await openConsole();assert.equal(await p.locator('[data-pilot-interest]').filter({hasText:listingId}).count(),0);
      await signOut();await login(moderation.worker);await openConsole();
      p.once('dialog',x=>x.dismiss());await card().locator('[data-pilot-action=referral-start]').click();
      assert.equal(await p.locator('[data-pilot-referral]').filter({hasText:listingId}).count(),0);
      p.once('dialog',x=>x.accept());await card().locator('[data-pilot-action=referral-start]').click();
      const ref=()=>p.locator('[data-pilot-referral]').filter({hasText:listingId});
      await ref().waitFor({timeout:15000});assert.match(await ref().innerText(),/lead/);
      await signOut();await login(moderation.other);await openConsole();assert.equal(await ref().count(),0);
      await signOut();await login(moderation.employer);await openConsole();await ref().waitFor({timeout:15000});
      for(const [kind,label] of [['accepted','accepted'],['booking','booking'],['handover','handover']]){
        p.once('dialog',x=>x.accept());await ref().locator('[data-pilot-action=referral-'+kind+']').click();await ref().getByText(label,{exact:true}).waitFor({timeout:15000});
      }
      await signOut();await login(moderation.worker);await openConsole();
      p.once('dialog',x=>x.accept());await ref().locator('[data-pilot-action=referral-first-paid]').click();await ref().getByText('first-paid',{exact:true}).waitFor({timeout:15000});
      // Sponsor attribution is separate from interest and first-paid. Decline no record.
      const rid=await ref().getAttribute('data-pilot-referral');
      const attrButton=()=>ref().locator('[data-pilot-action=attribution-start]');
      await attrButton().waitFor();
      const beforeCount=await p.locator('[data-pilot-attribution]').count();
      p.once('dialog',x=>x.dismiss());await attrButton().click();assert.equal(await p.locator('[data-pilot-attribution]').count(),beforeCount);
      p.once('dialog',x=>x.accept());await attrButton().click();
      const attribution=p.locator('[data-pilot-attribution]').filter({has:p.locator('[data-pilot-action=attribution-revoke]')});
      await attribution.waitFor();const aid=await attribution.getAttribute('data-pilot-attribution');
      const attr=()=>p.locator('[data-pilot-attribution="'+aid+'"]');
      assert.match(await attr().innerText(),/submitted/);
      await signOut();await login(moderation.other);await openConsole();assert.equal(await attr().count(),0);
      await signOut();await login(moderation.reviewer);await openConsole();
      p.once('dialog',x=>x.accept());await attr().locator('[data-pilot-action=attribution-approve]').click();await attr().getByText('approved',{exact:true}).waitFor();
      p.once('dialog',x=>x.accept());await attr().locator('[data-pilot-action=attribution-settle]').click();await attr().getByText('settled',{exact:true}).waitFor();
      await signOut();await login(moderation.employer);await openConsole();await attr().waitFor();assert.equal(await attr().locator('button').count(),0);
      await signOut();await login(moderation.worker);await openConsole();
      p.once('dialog',x=>x.accept());await attr().locator('[data-pilot-action=attribution-dispute]').click();await attr().getByText('disputed',{exact:true}).waitFor();
      p.once('dialog',x=>x.accept());await attr().locator('[data-pilot-action=attribution-revoke]').click();await attr().getByText('Expired or revoked; recipient access off',{exact:true}).waitFor();
      await signOut();await login(moderation.employer);await openConsole();assert.equal(await attr().count(),0);
      await signOut();await login(moderation.reviewer);await openConsole();
      p.once('dialog',x=>x.accept());await attr().locator('[data-pilot-action=attribution-resolve-reject]').click();await attr().getByText('reversed',{exact:true}).waitFor();
      await signOut();await login(moderation.worker);await openConsole();await ref().waitFor();
      assert.equal(await ref().getAttribute('data-pilot-referral'),rid);
      console.log('PASS actual mobile browser optional sponsor attribution decline, independent approve, credit, dispute, revoke, reversal and unrelated partner isolation');
      p.once('dialog',x=>x.accept());await ref().locator('[data-pilot-action=referral-revoke]').click();
      await ref().getByText('Expired or revoked; recipient access off',{exact:true}).waitFor({timeout:15000});
      await signOut();await login(moderation.employer);await openConsole();assert.equal(await ref().count(),0);
      console.log('PASS actual browser fictional referral decline, status, organization isolation, explicit revoke');
      await signOut();await login(moderation.reviewer);await openConsole();
      await p.locator('[data-pilot-action=flag-on][data-pilot-id=passport-sharing]').click();await p.getByText('Local test action recorded.',{exact:true}).waitFor();
      await signOut();await login(moderation.worker);
      p.once('dialog',x=>x.accept());await p.click('[data-sync-action=enable]');await p.getByText('Privacy action confirmed by local server.',{exact:true}).waitFor();
      await p.click('#previewGuestLedger');await p.click('#confirmGuestImport');await p.getByText('Imported 2, already present 0, conflicts skipped 0, previously deleted 0.',{exact:false}).waitFor();
      const openPassport=async()=>{await p.click('#mobileNav [data-nav=profile]');await p.click('[data-nav=passport]');await p.getByRole('heading',{name:'Fictional local recipient view'}).waitFor();};
      await openPassport();await p.locator('#passportShareForm').waitFor();
      await p.selectOption('#passportOrg',moderation.org);await p.check('#passportShareForm input[name=finance]');await p.check('#passportShareForm input[name=evidence]');
      p.once('dialog',x=>x.accept());await p.click('#passportShareForm .action');await p.getByText('Fictional scoped view created.',{exact:true}).waitFor();
      const viewId=await p.locator('[data-passport-view]').first().getAttribute('data-passport-view');
      await signOut();await login(moderation.other);await openPassport();await p.getByText('Sharing flag: Enabled in local sandbox',{exact:false}).waitFor();assert.equal(await p.locator('[data-passport-view="'+viewId+'"]').count(),0);
      await signOut();await login(moderation.employer);await openPassport();await p.locator('[data-passport-view="'+viewId+'"]').waitFor();await p.locator('[data-passport-open="'+viewId+'"]').click();
      await p.locator('#passportScopedResult').waitFor();assert.match(await p.locator('#passportScopedResult').innerText(),/40000/);
      await signOut();await login(moderation.worker);await openPassport();p.once('dialog',x=>x.accept());await p.locator('[data-passport-revoke="'+viewId+'"]').click();await p.getByText('View revoked. Future lookup denied.',{exact:true}).waitFor();
      await signOut();await login(moderation.employer);await openPassport();await p.getByText('Sharing flag: Enabled in local sandbox',{exact:false}).waitFor();assert.equal(await p.locator('[data-passport-view="'+viewId+'"]').count(),0);
      console.log('PASS actual mobile scoped fictional passport create, recipient isolation, aggregate view and revoke');


      await signOut();
      assert.equal(await p.evaluate(k=>localStorage.getItem(k),guestKey),guest);
      console.log('PASS local mobile moderation console: employer submit, reviewer publish, worker opt-in and revoke, unrelated applicant isolated, no guest writes');
    }
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
    assert.equal((await remoteRows(a)).length,2);assert.equal((await remoteRows(b)).length,0);
    console.log('PASS real loopback Auth + PostgREST mobile browser: decline no writes, import/lost response/retry exactly two entries, account isolation, no guest persistence change, expiry, sign-out and disposable SMTP recovery');
    // Independent second browser/device reuses this user's fictional local record IDs.
    const p2=await browser.newPage({viewport:{width:360,height:780}});
    const changed=JSON.parse(guest);changed.ledger[0].amount+=20;
    await p2.addInitScript(({guestKey,changed})=>{window.__INCOME_DEV_CONFIG__={mode:'disposable-local',authPath:'/auth',restPath:'/rest'};if(!localStorage.getItem(guestKey))localStorage.setItem(guestKey,JSON.stringify(changed));},{guestKey,changed});
    p2.on('pageerror',e=>errors.push(e.message));p2.on('request',r=>{if(!r.url().startsWith(origin+'/'))external.push(r.url());});
    await p2.goto(origin+'/');
    await p2.click('#mobileNav [data-nav=profile]');await p2.click('[data-nav=account]');
    async function loginSecond(){await p2.fill('#devEmail',a.email);await p2.fill('#devPassword',a.password);await p2.click('#devSignInForm .action');await p2.locator('#previewGuestLedger').waitFor({timeout:15000});}
    await login(a);await loginSecond();
    await p2.click('#previewGuestLedger');await p2.click('#confirmGuestImport');
    await p2.getByText('Conflict: server copy retained; local copy unchanged',{exact:false}).waitFor();
    assert.equal((await remoteRows(a)).length,2);assert.equal(await p2.locator('#confirmGuestImport').isDisabled(),true);
    await p2.click('#declineGuestImport');await p2.click('#previewGuestLedger');
    await p.context().setOffline(true);
    p.once('dialog',x=>x.accept());await p.click('[data-sync-action=pause]');
    await p.getByText('Privacy action not confirmed by server.',{exact:false}).waitFor();
    assert.match(await p.locator('#syncPending').innerText(),/pause pending server confirmation/);
    await p.click('#previewGuestLedger');assert.equal(await p.locator('#confirmGuestImport').isDisabled(),true);
    await p.context().setOffline(false);
    await p.reload();await openAccount();await login(a);
    assert.match(await p.locator('#syncPending').innerText(),/pause pending server confirmation/);
    p.once('dialog',x=>x.accept());await p.click('[data-sync-action=retry]');await p.getByText('Privacy action confirmed by local server.',{exact:true}).waitFor();
    assert.match(await p.locator('#syncStatus').innerText(),/paused/);
    await p2.click('#confirmGuestImport');await p2.getByText('Import not fully confirmed.',{exact:false}).waitFor();assert.equal(await p2.locator('#confirmGuestImport').isDisabled(),true);
    assert.equal((await remoteRows(a)).length,2);
    p.once('dialog',x=>x.accept());await p.click('[data-sync-action=enable]');await p.getByText('Privacy action confirmed by local server.',{exact:true}).waitFor();
    await p2.click('#refreshSync');await p2.getByText('Server status refreshed.',{exact:true}).waitFor();
    await p2.click('#mobileNav [data-nav=earn]');
    const download=p2.waitForEvent('download');await p2.click('#exportLedger');assert.equal((await download).suggestedFilename(),'income-os-ledger.csv');
    assert.match(await p2.locator('[data-sync-delete]').first().getAttribute('data-sync-delete'),/^[0-9a-f-]{36}$/);
    const deletionResponse=p2.waitForResponse(r=>r.url().includes('/rpc/worker_sync_delete'),{timeout:10000});
    p2.once('dialog',x=>x.accept());await p2.locator('[data-sync-delete]').first().click();
    const deleteRes=await deletionResponse;assert.equal(deleteRes.status(),200,'delete server response');
    await p2.waitForFunction(()=>document.querySelectorAll('[data-sync-delete]').length===1,{},{timeout:10000});
    await p.click('#previewGuestLedger');await p.click('#confirmGuestImport');await p.getByText('previously deleted 1.',{exact:false}).waitFor();
    assert.equal((await remoteRows(a)).length,1);
    await p.context().setOffline(true);
    p.once('dialog',x=>x.accept());await p.click('[data-sync-action=delete-history]');
    await p.getByText('Privacy action not confirmed by server.',{exact:false}).waitFor();
    assert.match(await p.locator('#syncPending').innerText(),/Local account ledger cleared; remote deletion is not confirmed/);
    await p.click('#mobileNav [data-nav=earn]');assert.match(await p.innerText('#content'),/No records imported yet/);
    assert.equal((await remoteRows(a)).length,1);
    await p.context().setOffline(false);await openAccount();
    await p.click('#refreshSync');await p.getByText('Server status refreshed.',{exact:true}).waitFor();
    assert.match(await p.locator('#syncPending').innerText(),/remote deletion is not confirmed/);
    p.once('dialog',x=>x.accept());await p.click('[data-sync-action=retry]');await p.getByText('Privacy action confirmed by local server.',{exact:true}).waitFor();
    assert.equal((await remoteRows(a)).length,0);assert.equal(await p.locator('#syncPending').count(),0);
    p.once('dialog',x=>x.accept());await p.click('[data-sync-action=enable]');await p.getByText('Privacy action confirmed by local server.',{exact:true}).waitFor();
    await p.click('#previewGuestLedger');await p.click('#confirmGuestImport');await p.getByText('previously deleted 2.',{exact:false}).waitFor();
    p.once('dialog',x=>x.accept());await p.click('[data-sync-action=revoke]');await p.getByText('Privacy action confirmed by local server.',{exact:true}).waitFor();
    assert.match(await p.locator('#syncStatus').innerText(),/revoked/);
    p.once('dialog',x=>x.accept());await p.click('[data-sync-action=request-account-deletion]');await p.getByText('Account deletion requested, not completed.',{exact:false}).waitFor();
    assert.equal((await remoteRows(a)).length,0);assert.equal((await remoteRows(b)).length,0);
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),guestKey),guest);
    await p2.close();
    // Stop an actual active import after the first server insert but before its reply.
    await p.click('#devSignOut');await p.locator('#devEmail').waitFor();
    await login({...b,password:newPassword});
    p.once('dialog',x=>x.accept());await p.click('[data-sync-action=enable]');await p.getByText('Privacy action confirmed by local server.',{exact:true}).waitFor();
    await p.click('#previewGuestLedger');holdNextInsert=true;const arrived=new Promise(resolve=>heldInsert=resolve);
    await p.click('#confirmGuestImport');await Promise.race([arrived,new Promise((_,reject)=>setTimeout(()=>reject(Error('No first insert')),10000))]);
    p.once('dialog',x=>x.accept());await p.click('[data-sync-action=pause]');
    await p.getByText('Privacy action confirmed by local server.',{exact:true}).waitFor();releaseInsert?.();
    assert.equal((await remoteRows(b)).length,1,'only in-flight record persisted; remaining local writes cancelled');
    assert.match(await p.locator('#syncStatus').innerText(),/paused/);
    p.once('dialog',x=>x.accept());await p.click('[data-sync-action=delete-history]');await p.getByText('Privacy action confirmed by local server.',{exact:true}).waitFor();
    assert.equal((await remoteRows(b)).length,0);
    console.log('PASS actual in-flight import cancellation: first accepted request retained, remaining writes cancelled, history deleted');
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
    console.log('PASS actual two-mobile-browser sync: selection, conflict retained, offline pause persisted/retry, stale device blocked, account export, deletion tombstone, offline history erase vs confirmed server, revoke, account request status and local guest preservation');

  }finally{await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
}
