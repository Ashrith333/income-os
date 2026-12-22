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
  const same=(a,b)=>a?.direction===b.direction&&Number(a?.amount_paise)===b.amount_paise&&a?.category===b.category&&Date.parse(a?.occurred_at)===Date.parse(b.occurred_at);
  function create(raw,origin,{fetcher=globalThis.fetch?.bind(globalThis),now=()=>Date.now(),cryptoObj=globalThis.crypto}={}){
    const cfg=config(raw,origin);let active=null,generation=0,controller=cfg?new AbortController():null;
    const clear=()=>{active=null;generation++;controller?.abort();controller=cfg?new AbortController():null;};
    const current=()=>{if(active&&now()>=active.expiresAt)clear();return active?{id:active.id,email:active.email,expiresAt:active.expiresAt}:null};
    function ensure(g){if(g!==generation||!current())throw Error('Session ended. Sign in again.');return active;}
    async function request(url,method,body,auth,gen=generation,prefer){
      if(!cfg||!fetcher||gen!==generation)throw Error('Local developer access unavailable.');
      const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(12000)]);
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
      active={id:data.user.id,email,token:data.access_token,expiresAt:now()+Math.min(data.expires_in,3600)*1000};return current();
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
      const result=await request(cfg.rest+'/ledger_entries?select=id,direction,amount_paise,category,occurred_at&order=occurred_at.desc','GET',null,s.token,g);
      ensure(g);
      if(!Array.isArray(result))throw Error('Invalid ledger response.');
      return result.filter(x=>uuid.test(x?.id??'')&&['income','expense'].includes(x.direction)&&Number.isSafeInteger(Number(x.amount_paise))&&Number(x.amount_paise)>0&&categories.includes(x.category)&&Number.isFinite(Date.parse(x.occurred_at))).map(x=>({
        id:x.id,kind:x.direction==='income'?'Income':'Expense',amount:Number(x.amount_paise)/100,source:x.category,date:new Date(Date.parse(x.occurred_at)+19800000).toISOString().slice(0,10)
      }));
    }
    async function importLedger(rows,approved){
      if(approved!==true)return {imported:0,existing:0,conflicts:0,declined:true};
      if(!cfg||!Array.isArray(rows)||rows.length>1000)throw Error('Invalid import preview.');
      const g=generation,s=ensure(g);
      // Reject tampered previews, keep coarse data only, and never transmit localIds.
      const ids=new Set();
      for(const r of rows){
        if(typeof r.localId!=='string'||!r.localId||r.localId.length>128||ids.has(r.localId)||!['income','expense'].includes(r.direction)||!Number.isSafeInteger(r.amount_paise)||r.amount_paise<1||r.amount_paise>100000000||!categories.includes(r.category)||!date(r.occurred_at?.slice(0,10))||!/^\d{4}-\d{2}-\d{2}T00:00:00\+05:30$/.test(r.occurred_at))throw Error('Invalid import item.');
        ids.add(r.localId);
      }
      if(!rows.length)return {imported:0,existing:0,conflicts:0};
      const consent=await deterministicUuid('income-pilot:sync-consent:v1:'+s.id+':'+JSON.stringify([...ids].sort()),cryptoObj);
      ensure(g);
      await request(cfg.rest+'/rpc/record_worker_consent','POST',{p_purpose:'sync',p_notice_version:1,p_decision:'grant',p_recipient:null,p_client_mutation_id:consent},s.token,g);
      let imported=0,existing=0,conflicts=0;
      for(const row of rows){
        const mutation=await deterministicUuid('income-pilot:ledger:v1:'+s.id+':'+row.localId,cryptoObj);
        ensure(g);
        const fetchRow=()=>request(cfg.rest+'/ledger_entries?client_mutation_id=eq.'+mutation+'&select=direction,amount_paise,category,occurred_at','GET',null,s.token,g);
        let old=await fetchRow();
        if(!Array.isArray(old)||old.length>1)throw Error('Unexpected import lookup.');
        const {localId,...payload}=row;
        if(old.length){if(same(old[0],payload))existing++;else conflicts++;continue;}
        await request(cfg.rest+'/ledger_entries?on_conflict=owner_id,client_mutation_id','POST',{id:mutation,client_mutation_id:mutation,...payload},s.token,g,'resolution=ignore-duplicates,return=minimal');
        old=await fetchRow();
        if(old.length!==1)throw Error('Import could not be confirmed. Retry explicitly.');
        if(same(old[0],payload))imported++;else conflicts++;
      }
      ensure(g);return {imported,existing,conflicts};
    }
    const PILOT_ACTIONS=new Set(['pilot_view','pilot_review_source','pilot_flag','pilot_submit_listing','pilot_moderate','pilot_report','pilot_block','pilot_appeal','pilot_support_request','pilot_review_appeal','pilot_review_support','pilot_referral_view','pilot_referral_event']);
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
    return Object.freeze({available:!!cfg,phoneOtpEnabled:false,current,signIn,recover,completeRecovery,signOut,listLedger,importLedger,pilotAction,interest,referral,referralEvent});
  }
  return Object.freeze({config,create,preview,deterministicUuid});
});
