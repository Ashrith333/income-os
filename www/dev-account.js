'use strict';
((root,make)=>{const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else root.IncomeDevAccount=api;})(globalThis,()=>{
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString().slice(0,10)===x;
  function config(raw,origin){
    try{
      const u=new URL(origin);
      if(raw?.mode!=='disposable-local'||u.protocol!=='http:'||!['127.0.0.1','localhost'].includes(u.hostname)||!u.port||u.username||u.password)return null;
      // Only a test server's SAME-origin fixed proxy routes, never arbitrary user-entered URLs.
      if(raw.authPath!=='/auth'||raw.restPath!=='/rest')return null;
      return {auth:u.origin+'/auth',rest:u.origin+'/rest'};
    }catch{return null;}
  }
  const categories=['ride','delivery','fuel','rental','charging','other'];
  function category(raw){
    const text=typeof raw==='string'?raw.toLowerCase():'';
    return categories.slice(0,-1).find(k=>new RegExp('\\b'+k+'\\b','i').test(text))??'other';
  }
  function preview(rows){
    const valid=[],seen=new Set();
    for(const x of Array.isArray(rows)?rows:[]){
      if(typeof x?.id!=='string'||!x.id||x.id.length>128||seen.has(x.id)||!['Income','Expense'].includes(x.kind)||!date(x.date)||!Number.isFinite(x.amount)||x.amount<0.01||x.amount>1000000)continue;
      const amount=Math.round(x.amount*100);
      if(!Number.isSafeInteger(amount)||Math.abs(x.amount*100-amount)>1e-6)continue;
      seen.add(x.id);valid.push({localId:x.id,direction:x.kind==='Income'?'income':'expense',amount_paise:amount,category:category(x.source),occurred_at:x.date+'T00:00:00+05:30'});
    }
    return valid;
  }
  async function deterministicUuid(str,cryptoObj=globalThis.crypto){
    const bytes=new Uint8Array(await cryptoObj.subtle.digest('SHA-256',new TextEncoder().encode(str)));
    bytes[6]=(bytes[6]&0x0f)|0x80;bytes[8]=(bytes[8]&0x3f)|0x80;
    const h=[...bytes.slice(0,16)].map(x=>x.toString(16).padStart(2,'0')).join('');
    return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20,32)].join('-');
  }
  function create(raw,origin,{fetcher=globalThis.fetch?.bind(globalThis),now=()=>Date.now(),cryptoObj=globalThis.crypto,storage=globalThis.localStorage}={}){
    const cfg=config(raw,origin);let active=null,generation=0,controller=cfg?new AbortController():null;
    let statusGeneration=0,writeGeneration=0,writeController=cfg?new AbortController():null,syncState=null,privacyBusy=false,localPending=null,storageFailed=false;
    function stopWrites(){writeGeneration++;statusGeneration++;writeController?.abort();writeController=cfg?new AbortController():null;}
    const pendingKey=()=>active?'income-os-sync-intent:'+active.id:null;
    function loadPending(){localPending=null;storageFailed=false;try{const raw=storage?.getItem(pendingKey());if(raw){const v=JSON.parse(raw);if(!['pause','revoke','delete-history','request-account-deletion'].includes(v.action)||!uuid.test(v.request)||!uuid.test(v.consent))throw Error();localPending=v;}}catch{storageFailed=true;}}
    function savePending(value){localPending=value;try{if(!storage)throw Error();if(value)storage.setItem(pendingKey(),JSON.stringify(value));else storage.removeItem(pendingKey());storageFailed=false;}catch{storageFailed=true;}}
    function privacyState(){return {server:syncState,pending:localPending?.action??null,storageFailed,busy:privacyBusy};}
    function canImport(){return !privacyBusy&&!localPending&&!storageFailed&&syncState?.status==='enabled'&&syncState.receipt_current===true;}

    const clear=()=>{active=null;syncState=null;localPending=null;storageFailed=false;privacyBusy=false;stopWrites();generation++;controller?.abort();controller=cfg?new AbortController():null;};
    const current=()=>{if(active&&now()>=active.expiresAt)clear();return active?{id:active.id,email:active.email,expiresAt:active.expiresAt}:null};
    function ensure(g){if(g!==generation||!current())throw Error('Session ended. Sign in again.');return active;}
    async function request(url,method,body,auth,gen=generation,prefer,writeSignal){
      if(!cfg||!fetcher||gen!==generation)throw Error('Local developer access unavailable.');
      const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(12000),...(writeSignal?[writeSignal]:[])]);
      let res;
      try{res=await fetcher(url,{method,redirect:'error',cache:'no-store',credentials:'omit',signal,
        headers:{'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+auth}:{}),...(prefer?{Prefer:prefer}:{})},body:body==null?undefined:JSON.stringify(body)});}
      catch{throw Error('Local service unavailable. Retry explicitly.');}
      if(gen!==generation)throw Error('Session changed.');
      if(res.status===401&&auth){clear();throw Error('Session ended. Sign in again.');}
      if(!res.ok)throw Error('Local service rejected this request.');
      const text=await res.text();
      if(gen!==generation)throw Error('Session changed.');
      try{return text?JSON.parse(text):null;}catch{throw Error('Invalid local service response.');}
    }
    const safeEmail=email=>typeof email==='string'&&/^[a-z0-9._-]{1,100}@[a-z0-9.-]{1,100}\.invalid$/i.test(email);
    async function signIn(email,password){
      if(!cfg||!safeEmail(email)||typeof password!=='string'||password.length<6||password.length>128)throw Error('Use a synthetic .invalid test account only.');
      clear();const g=generation,data=await request(cfg.auth+'/token?grant_type=password','POST',{email,password},null,g);
      if(!uuid.test(data?.user?.id??'')||data.user.role!=='authenticated'||data.user.email!==email||typeof data.access_token!=='string'||data.access_token.length<20||data.access_token.length>8192||!Number.isFinite(data.expires_in)||data.expires_in<=0||g!==generation)throw Error('Invalid local session.');
      active={id:data.user.id,email,token:data.access_token,expiresAt:now()+Math.min(data.expires_in,3600)*1000};loadPending();return current();
    }
    async function recover(email){
      if(!cfg||!safeEmail(email))throw Error('Use a synthetic .invalid test address only.');
      await request(cfg.auth+'/recover','POST',{email},null);
      return true;
    }
    async function completeRecovery(email,tokenHash,password){
      if(!cfg||current()||!safeEmail(email)||typeof tokenHash!=='string'||!/^[A-Za-z0-9_-]{16,256}$/.test(tokenHash)||typeof password!=='string'||password.length<8||password.length>128)throw Error('Use the disposable local recovery process.');
      clear();const g=generation;
      const verified=await request(cfg.auth+'/verify','POST',{token_hash:tokenHash,type:'recovery'},null,g);
      const token=verified?.access_token;
      if(verified?.user?.email!==email||verified.user.role!=='authenticated'||!uuid.test(verified.user.id)||typeof token!=='string'||token.length<20||token.length>8192)throw Error('Recovery account mismatch.');
      // Recovery authorization is transient; never becomes the app session.
      try{await request(cfg.auth+'/user','PUT',{password},token,g);}
      finally{
        if(g===generation){clear();fetcher(cfg.auth+'/logout',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000),headers:{Authorization:'Bearer '+token}}).catch(()=>{});}
      }
      return true;
    }
    function signOut(){
      // No remembered tokens, no queued writes. Invalidate in-flight requests before rendering guest.
      const token=active?.token;clear();
      if(token&&cfg&&fetcher)fetcher(cfg.auth+'/logout',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000),headers:{Authorization:'Bearer '+token}}).catch(()=>{});
    }
    async function listLedger(){
      const g=generation,s=ensure(g);
      const result=await request(cfg.rest+'/ledger_entries?select=id,client_mutation_id,direction,amount_paise,category,occurred_at&order=occurred_at.desc','GET',null,s.token,g);
      ensure(g);
      if(!Array.isArray(result))throw Error('Invalid ledger response.');
      return result.filter(x=>uuid.test(x?.id??'')&&['income','expense'].includes(x.direction)&&Number.isSafeInteger(Number(x.amount_paise))&&Number(x.amount_paise)>0&&categories.includes(x.category)&&Number.isFinite(Date.parse(x.occurred_at))).map(x=>({
        id:x.id,mutation:x.client_mutation_id,kind:x.direction==='income'?'Income':'Expense',amount:Number(x.amount_paise)/100,source:x.category,date:new Date(Date.parse(x.occurred_at)+19800000).toISOString().slice(0,10)
      }));
    }
    async function syncStatus(){
      const g=generation,s=ensure(g),sg=++statusGeneration;
      const v=await request(cfg.rest+'/rpc/worker_sync_status','POST',{},s.token,g);
      ensure(g);if(sg!==statusGeneration)throw Error('Newer sync state requested.');
      if(!Number.isSafeInteger(v?.epoch)||v.epoch<0||!['enabled','paused','revoked','history-deleted','account-deletion-requested'].includes(v.status)||typeof v.receipt_current!=='boolean'||!Number.isSafeInteger(v.record_count)||v.record_count<0)throw Error('Invalid sync state.');
      syncState=v;return privacyState();
    }
    async function syncControl(action,approved){
      if(approved!==true)return privacyState();
      if(!['enable','pause','revoke','delete-history','request-account-deletion','retry'].includes(action)||privacyBusy)throw Error('Invalid privacy action.');
      const g=generation,s=ensure(g);
      if(action==='enable'&&(localPending||storageFailed))throw Error('Confirm pending privacy action first.');
      if(action==='retry'){if(!localPending)throw Error('No pending action.');action=localPending.action;}
      else if(localPending&&action!==localPending.action)throw Error('Confirm pending privacy action first.');
      const intended=localPending??{action,request:cryptoObj.randomUUID(),consent:cryptoObj.randomUUID()};
      // No background retries: stop local writes before touching the network.
      stopWrites();syncState=null;privacyBusy=true;
      if(action!=='enable')savePending(intended);
      try{
        let receipt=null;
        if(['enable','revoke'].includes(action)){
          receipt=await request(cfg.rest+'/rpc/record_worker_consent','POST',{p_purpose:'sync',p_notice_version:2,p_decision:action==='enable'?'grant':'revoke',p_recipient:null,p_client_mutation_id:intended.consent},s.token,g);
          if(!uuid.test(receipt??''))throw Error('Invalid consent receipt.');
        }
        await request(cfg.rest+'/rpc/worker_sync_control','POST',{p_action:action,p_receipt:receipt,p_request:intended.request,p_confirmed:true},s.token,g);
        await syncStatus();ensure(g);
        const target={enable:'enabled',pause:'paused',revoke:'revoked','delete-history':'history-deleted','request-account-deletion':'account-deletion-requested'}[action];
        if(syncState.status!==target||(action==='enable'&&!syncState.receipt_current)||(['delete-history','request-account-deletion'].includes(action)&&syncState.record_count!==0)){
          // A successful replay can report a newer action from another device.
          // Do not clear the local stop or pretend the requested state is current.
          if(action!=='enable')savePending({action,request:cryptoObj.randomUUID(),consent:cryptoObj.randomUUID()});
          syncState=null;throw Error('Server state changed; explicitly retry the pending privacy action.');
        }
        if(action!=='enable')savePending(null);
        return privacyState();
      }finally{if(g===generation)privacyBusy=false;}
    }
    async function importLedger(rows,approved){
      if(approved!==true)return {imported:0,existing:0,conflicts:0,deleted:0,declined:true};
      if(!cfg||!Array.isArray(rows)||rows.length>1000)throw Error('Invalid import preview.');
      const g=generation,s=ensure(g),wg=writeGeneration,signal=writeController?.signal;
      // Reject tampered previews, keep coarse data only, and never transmit localIds.
      const ids=new Set();
      for(const r of rows){
        if(typeof r.localId!=='string'||!r.localId||r.localId.length>128||ids.has(r.localId)||!['income','expense'].includes(r.direction)||!Number.isSafeInteger(r.amount_paise)||r.amount_paise<1||r.amount_paise>100000000||!categories.includes(r.category)||!date(r.occurred_at?.slice(0,10))||!/^\d{4}-\d{2}-\d{2}T00:00:00\+05:30$/.test(r.occurred_at))throw Error('Invalid import item.');
        ids.add(r.localId);
      }
      if(!canImport())throw Error('Enable sync explicitly first.');
      const epoch=syncState.epoch;
      const counts={imported:0,existing:0,conflicts:0,deleted:0,conflicting:[]};
      for(const row of rows){
        const mutation=await deterministicUuid('income-pilot:ledger:v1:'+s.id+':'+row.localId,cryptoObj);
        ensure(g);
        if(wg!==writeGeneration||!canImport()||epoch!==syncState.epoch)throw Error('Local transfer stopped.');
        const result=await request(cfg.rest+'/rpc/worker_sync_put','POST',{p_epoch:epoch,p_mutation:mutation,p_direction:row.direction,p_amount:row.amount_paise,p_category:row.category,p_at:row.occurred_at},s.token,g,undefined,signal);
        if(result==='inserted')counts.imported++;
        else if(result==='existing')counts.existing++;
        else if(result==='conflict'){counts.conflicts++;counts.conflicting.push(row.localId);}
        else if(result==='deleted')counts.deleted++;
        else throw Error('Unknown sync receipt.');
      }
      ensure(g);if(wg!==writeGeneration)throw Error('Local transfer stopped.');
      return counts;
    }
    async function deleteSynced(mutation,approved){
      if(approved!==true)return false;
      if(!uuid.test(mutation??'')||privacyBusy||localPending||storageFailed)throw Error('Pending privacy action or invalid record.');
      const g=generation,s=ensure(g);stopWrites();
      if(!syncState)throw Error('Refresh server state first.');
      const result=await request(cfg.rest+'/rpc/worker_sync_delete','POST',{p_epoch:syncState.epoch,p_mutation:mutation,p_confirmed:true},s.token,g);
      if(result!=='deleted')throw Error('Deletion not confirmed.');return true;
    }
    const PILOT_ACTIONS=new Set(['pilot_view','pilot_review_source','pilot_flag','pilot_submit_listing','pilot_moderate','pilot_report','pilot_block','pilot_appeal','pilot_support_request','pilot_review_appeal','pilot_review_support','pilot_referral_view','pilot_referral_event','pilot_passport_list','pilot_passport_get','pilot_passport_revoke','pilot_attribution_view','pilot_attribution_action']);
    async function pilotAction(action,args={}){
      if(!PILOT_ACTIONS.has(action))throw Error('Unknown local console action.');
      const g=generation,s=ensure(g);
      const result=await request(cfg.rest+'/rpc/'+action,'POST',args,s.token,g);ensure(g);return result;
    }
    async function interest(listing,confirmed,withdraw=false){
      if(confirmed!==true)return false;
      if(!uuid.test(listing?.id??'')||!uuid.test(listing?.org_id??''))throw Error('Invalid synthetic listing or recipient.');
      const g=generation,s=ensure(g),recipient=listing.org_id+'_'+listing.id;
      const receipt=await request(cfg.rest+'/rpc/record_worker_consent','POST',{p_purpose:'share',p_notice_version:1,p_decision:withdraw?'revoke':'grant',p_recipient:recipient,p_client_mutation_id:cryptoObj.randomUUID()},s.token,g);
      ensure(g);
      if(withdraw)return true;
      return await request(cfg.rest+'/rpc/pilot_share_interest','POST',{p_listing:listing.id,p_receipt:receipt,p_confirmed:true},s.token,g);
    }
    async function referral(listing,confirmed,withdraw=false){
      if(confirmed!==true)return false;
      if(!uuid.test(listing?.id??'')||!uuid.test(listing?.org_id??''))throw Error('Invalid fictional recipient.');
      const g=generation,s=ensure(g),recipient=listing.org_id+'_'+listing.id+'_r';
      const receipt=await request(cfg.rest+'/rpc/record_worker_consent','POST',{p_purpose:'share',p_notice_version:2,p_decision:withdraw?'revoke':'grant',p_recipient:recipient,p_client_mutation_id:cryptoObj.randomUUID()},s.token,g);
      ensure(g);if(withdraw)return true;
      const result=await request(cfg.rest+'/rpc/pilot_referral_start','POST',{p_listing:listing.id,p_receipt:receipt,p_confirmed:true,p_event:cryptoObj.randomUUID()},s.token,g);
      ensure(g);return result;
    }
    async function referralEvent(id,kind,confirmed){
      if(confirmed!==true)return false;
      if(!uuid.test(id??'')||!['accepted','booking','handover','first-paid','cancelled'].includes(kind))throw Error('Invalid fictional event.');
      return pilotAction('pilot_referral_event',{p_referral:id,p_kind:kind,p_event:cryptoObj.randomUUID(),p_confirmed:true});
    }
    async function attribution(referral,confirmed,withdraw=false){
      if(confirmed!==true)return false;
      if(!uuid.test(referral?.id??'')||!uuid.test(referral?.org_id??''))throw Error('Invalid fictional attribution recipient.');
      const g=generation,s=ensure(g),recipient=referral.org_id+'_'+referral.id+'_a';
      const receipt=await request(cfg.rest+'/rpc/record_worker_consent','POST',{p_purpose:'share',p_notice_version:2,p_decision:withdraw?'revoke':'grant',p_recipient:recipient,p_client_mutation_id:cryptoObj.randomUUID()},s.token,g);
      ensure(g);if(withdraw)return true;
      const result=await request(cfg.rest+'/rpc/pilot_attribution_create','POST',{p_ref:referral.id,p_receipt:receipt,p_request:cryptoObj.randomUUID(),p_disclosed:true,p_confirmed:true},s.token,g);
      ensure(g);return result;
    }
    async function attributionEvent(id,kind,confirmed){
      if(confirmed!==true)return false;
      if(!uuid.test(id??'')||!['approve','reject','settle','dispute','resolve-approve','resolve-reject'].includes(kind))throw Error('Invalid fictional attribution action.');
      return pilotAction('pilot_attribution_action',{p_id:id,p_action:kind,p_event:cryptoObj.randomUUID(),p_confirmed:true});
    }
    async function passportShare(org,from,to,fields,hours,confirmed){
      if(confirmed!==true)return false;
      if(!uuid.test(org??'')||!Array.isArray(fields)||!fields.length||fields.some(x=>!['finance','evidence'].includes(x))||!Number.isInteger(hours)||hours<1||hours>24)throw Error('Invalid fictional passport scope.');
      const g=generation,s=ensure(g),recipient=org+'_passport';
      const receipt=await request(cfg.rest+'/rpc/record_worker_consent','POST',{p_purpose:'share',p_notice_version:2,p_decision:'grant',p_recipient:recipient,p_client_mutation_id:cryptoObj.randomUUID()},s.token,g);
      ensure(g);return request(cfg.rest+'/rpc/pilot_passport_create','POST',{p_org:org,p_from:from,p_to:to,p_fields:fields,p_expires:new Date(now()+hours*3600000).toISOString(),p_receipt:receipt,p_request:cryptoObj.randomUUID(),p_confirmed:true},s.token,g);
    }
    return Object.freeze({available:!!cfg,phoneOtpEnabled:false,current,signIn,recover,completeRecovery,signOut,listLedger,importLedger,syncStatus,syncControl,privacyState,canImport,deleteSynced,pilotAction,interest,referral,referralEvent,passportShare,attribution,attributionEvent});
  }
  return Object.freeze({config,create,preview,deterministicUuid});
});
