'use strict';
((root, factory) => {
  const core = factory();
  if (typeof module === 'object' && module.exports) module.exports = core;
  else root.IncomeCore = core;
})(globalThis, () => {
  const ASSETS = ['None','Bicycle','Two-wheeler','Passenger auto','Cargo three-wheeler','Car','Laptop','Trade tools'];
  const FILTERS = ['All','Jobs','Gig platforms','Local services','Training','Saved'];
  const JOBS=['any','passenger','delivery','cargo','service'];
  const MODES=['available','paused','busy','rest','driving','ended'];
  const ENERGY=['unknown','fuel','electric','human'];
  const CATALOG_IDS = ['ncs','ride','delivery','service','training'];
  const DEFAULT_PROFILE = {name:'',city:'Bengaluru',skills:'',asset:'None',target:35000,days:26,hours:8};
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const number = (x,min,max,integer=false) =>
    (typeof x === 'number' || (typeof x === 'string' && x.trim().length > 0)) &&
    Number.isFinite(Number(x)) && Number(x)>=min && Number(x)<=max &&
    (!integer || Number.isInteger(Number(x))) ? Number(x) : null;
  const str = (v,max) => typeof v === 'string' && v.length <= max ? v : null;
  const required = (v,max) => str(v,max)?.trim() ? v : null;
  const date = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) &&
    !Number.isNaN(Date.parse(x+'T00:00:00Z')) && new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
  const same = (a,b) => {
    if (a===b) return true;
    if ((!object(a)||!object(b)) && !(Array.isArray(a)&&Array.isArray(b))) return false;
    const keys=Object.keys(a);
    return keys.length===Object.keys(b).length && keys.every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));
  };
  const offer = (r,id) => {
    const platform=required(r.platform,60), gross=number(r.gross,0,100000),
      cost=number(r.cost,0,100000), pickup=number(r.pickup,0,100000),
      duration=number(r.duration,1,100000), wait=number(r.wait,0,100000);
    const inputSource=['manual','paste','share'].includes(r.inputSource)?r.inputSource:null;
    if (!inputSource&&[platform,gross,cost,pickup,duration,wait].includes(null)) return null;
    const destination=required(r.destination,80),expiry=localTime(r.validUntil);
    const recordedAt=number(r.recordedAt,1,8640000000000000,true);
    const reviewedAt=number(r.reviewedAt,recordedAt??1,8640000000000000,true);
    const sourceDetail=object(r.details)?r.details:{};
    const detail={method:sourceDetail.method==='itemized'?'itemized':'total'};
    for(const field of ['pickupKm','workKm','repositionKm'])detail[field]=number(sourceDetail[field],0,10000);
    for(const field of ['deduction','tolls','travel','maintenance','other','assuredBonus'])
      detail[field]=number(sourceDetail[field],0,100000);
    const hasDetails=Object.hasOwn(r,'details');

    const category=JOBS.includes(r.category)&&r.category!=='any'?r.category:null;
    const onward=number(r.onward,0,1440,true);
    return {id,platform,gross,cost,pickup,duration,wait,demo:r.demo===true,
      ...(recordedAt?{recordedAt}:{}),...(reviewedAt?{reviewedAt}:{}),
      ...((r.validUntil&&!expiry)||r.invalidDeadline===true?{invalidDeadline:true}:{}),
      ...(category?{category}:{}),...(onward!==null?{onward}:{}),
      ...(inputSource?{inputSource,payBasis:['worker-payout','before-fees'].includes(r.payBasis)?r.payBasis:null,
        ...(destination?{destination}:{}),...(expiry?{validUntil:expiry}:{}),...(hasDetails?{details:detail}:{})}:{})};
  };
  const paymentMethods=['Cash','UPI','Bank','Pending','Unknown'];
  const entry = (r,id) => {
    const source=required(r.source,75), amount=number(r.amount,0.01,1000000);
    if(source===null||amount===null||Math.abs(amount*100-Math.round(amount*100))>1e-6||!date(r.date)||!['Income','Expense','Payout','Reversal'].includes(r.kind))return null;
    const method=paymentMethods.includes(r.method)?r.method:null;
    if(['Payout','Reversal'].includes(r.kind)&&(!['Cash','UPI','Bank'].includes(method)||!required(r.parent,128)))return null;
    return {id,kind:r.kind,amount,source,date:r.date,...(method?{method}:{}),...(['Payout','Reversal'].includes(r.kind)?{parent:r.parent}:{})};
  };
  const paise=r=>Math.round(r.amount*100);
  function ledgerSummary(rows,workDate){
    const dayRows=rows.filter(r=>r.date===workDate),settled=new Map(),payouts=new Map(),invalid=[];
    let incoming=0,cash=0,upi=0,bank=0,unknown=0,unpaid=0;
    function movement(method,amount){incoming+=amount;if(method==='Cash')cash+=amount;else if(method==='UPI')upi+=amount;else bank+=amount;}
    // Stable chronological order. Reversals reduce actual receipts on the
    // reversal date (not earnings), and may permit a later re-settlement.
    for(const r of rows.filter(r=>['Payout','Reversal'].includes(r.kind)).sort((a,b)=>a.date.localeCompare(b.date))){
      if(r.kind==='Payout'){
        const parent=rows.find(x=>x.id===r.parent&&x.kind==='Income'&&x.method==='Pending'),prior=settled.get(r.parent)||0;
        if(!parent||r.date<parent.date||prior+paise(r)>paise(parent)){invalid.push(r.id);continue;}
        settled.set(r.parent,prior+paise(r));payouts.set(r.id,{parent:r.parent,remaining:paise(r),method:r.method,date:r.date});
        if(r.date===workDate)movement(r.method,paise(r));
      }else{
        const p=payouts.get(r.parent);
        if(!p||p.method!==r.method||r.date<p.date||paise(r)>p.remaining){invalid.push(r.id);continue;}
        p.remaining-=paise(r);settled.set(p.parent,(settled.get(p.parent)||0)-paise(r));
        if(r.date===workDate)movement(r.method,-paise(r));
      }
    }
    for(const r of dayRows){
      if(['Payout','Reversal'].includes(r.kind))continue;
      const sign=r.kind==='Income'?1:-1;
      if(['Cash','UPI','Bank'].includes(r.method))movement(r.method,sign*paise(r));
      else if(r.method==='Pending'&&r.kind==='Expense')unpaid+=paise(r);
      else if(r.method!=='Pending')unknown++;
    }
    const pending=rows.filter(r=>r.kind==='Income'&&r.method==='Pending').map(r=>({...r,remainingPaise:paise(r)-(settled.get(r.id)||0)})).filter(r=>r.remainingPaise>0);
    const earned=dayRows.filter(r=>r.kind==='Income').reduce((a,r)=>a+paise(r),0);
    const expenses=dayRows.filter(r=>r.kind==='Expense').reduce((a,r)=>a+paise(r),0);
    return {earned,expenses,net:earned-expenses,incoming,cash,upi,bank,unknown,unpaid,invalid,pending,pendingPaise:pending.reduce((a,r)=>a+r.remainingPaise,0)};
  }
  // Inspect only bounded encoded headers, then sample decoded pixels locally.
  // These are conservative retake hints, never OCR or credential verification.
  function documentImageHeader(bytes){
    if(!bytes||bytes.length<24)return null;
    const be16=i=>bytes[i]*256+bytes[i+1],be32=i=>bytes[i]*16777216+bytes[i+1]*65536+bytes[i+2]*256+bytes[i+3];
    let w=0,h=0,type=null;
    if([137,80,78,71,13,10,26,10].every((x,i)=>bytes[i]===x)&&be32(8)===13&&String.fromCharCode(...bytes.slice(12,16))==='IHDR'){w=be32(16);h=be32(20);type='image/png';}
    else if(bytes[0]===255&&bytes[1]===216){
      let i=2;while(i+4<bytes.length){
        if(bytes[i++]!==255)return null;
        while(bytes[i]===255)i++;
        const marker=bytes[i++];if(marker===217||marker===218)break;
        if(marker===1||marker>=208&&marker<=215)continue;
        if(i+2>bytes.length)return null;const len=be16(i);
        if(len<2||i+len>bytes.length)return null;
        if([192,193,194].includes(marker)){if(len<8)return null;h=be16(i+3);w=be16(i+5);type='image/jpeg';break;}
        i+=len;
      }
    }
    if(!type||!w||!h||w>8192||h>8192||w*h>25000000)return null;
    return {width:w,height:h,type};
  }
  function documentQuality(header,pixels,width,height){
    if(!header||!pixels||!Number.isInteger(width)||!Number.isInteger(height)||width<2||height<2||width*height>65536||pixels.length!==4*width*height)return null;
    const flags=[],gray=new Float32Array(width*height);
    let sum=0,sum2=0,edge=0,count=0,transparent=0;
    for(let i=0;i<gray.length;i++){const a=pixels[i*4+3];if(a<250)transparent++;const v=.2126*pixels[i*4]+.7152*pixels[i*4+1]+.0722*pixels[i*4+2];gray[i]=v;sum+=v;sum2+=v*v;}
    const mean=sum/gray.length,contrast=Math.sqrt(Math.max(0,sum2/gray.length-mean*mean));
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=y*width+x;if(x){edge+=Math.abs(gray[i]-gray[i-1]);count++;}if(y){edge+=Math.abs(gray[i]-gray[i-width]);count++;}}
    if(Math.min(header.width,header.height)<480||Math.max(header.width,header.height)<640)flags.push('Small image; retake at higher resolution.');
    if(mean<40)flags.push('Very dark sample; retake with even lighting.');
    if(mean>235)flags.push('Very bright sample; check glare and overexposure.');
    if(contrast<12||edge/count<3)flags.push('Low contrast or detail; check focus and legibility.');
    if(transparent>gray.length*.05)flags.push('Transparent pixels; use an opaque image.');
    return {flags,status:flags.length?'retake-suggested':'basic-check-passed',verified:false};
  }
  function documentExpiry(value,today){
    if(value===''||value==null)return 'unknown';
    if(!date(value)||!date(today))return 'invalid';
    return value<today?'past':value===today?'today':'future';
  }
  const statementSources=['uber','ola','rapido','namma','swiggy','zomato','porter','other'];
  const statementKinds=['settlement','bank-credit','expense','reversal'];
  const digestText=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
  function statementCsv(raw){
    if(typeof raw!=='string'||raw.length>128000)return null;
    const rows=[];let row=[],cell='',quoted=false,closed=false;
    for(let i=0;i<=raw.length;i++){
      const ch=raw[i]??'\n';
      if(quoted){if(ch==='"'){if(raw[i+1]==='"'){cell+='"';i++;}else {quoted=false;closed=true;}}else cell+=ch;continue;}
      if(ch===','||ch==='\n'||ch==='\r'){
        if(ch==='\r'&&raw[i+1]==='\n')i++;
        row.push(cell.trim());cell='';closed=false;
        if(ch!==','){if(row.some(x=>x))rows.push(row);row=[];if(rows.length>101)return null;}
      }else if(ch==='"'&&!cell&&!closed){quoted=true;}
      else {if(closed||ch==='"'||cell.length>4096)return null;cell+=ch;}
    }
    if(quoted||!rows.length)return null;
    const header=rows.shift().map(x=>x.toLowerCase().replace(/^\uFEFF/,''));
    const requiredHeader=['event_id','job_ref','kind','date','amount','method','reverses_event_id'];
    if(new Set(header).size!==header.length||!requiredHeader.every(x=>header.includes(x)))return null;
    const out=[];
    for(const r of rows){
      if(r.length!==header.length)return null;
      const get=k=>r[header.indexOf(k)],ref=x=>/^[A-Za-z0-9_.:-]{1,120}$/.test(x),kind=get('kind'),method=get('method');
      if(!ref(get('event_id'))||!ref(get('job_ref'))||!statementKinds.includes(kind)||!date(get('date'))||!['Cash','UPI','Bank'].includes(method)||!/^\d{1,7}(?:\.\d{1,2})?$/.test(get('amount')))return null;
      const amount=number(get('amount'),0.01,1000000);
      if(amount===null||(kind==='reversal'?!ref(get('reverses_event_id')):get('reverses_event_id')!==''))return null;
      out.push({rawEvent:get('event_id'),rawJob:get('job_ref'),rawReverses:get('reverses_event_id')||null,kind,date:get('date'),amountPaise:Math.round(amount*100),method});
    }
    return out.length?out:null;
  }
  function statementItem(raw){
    if(!object(raw)||!statementSources.includes(raw.source)||!statementKinds.includes(raw.kind)||!digestText(raw.key)||!digestText(raw.jobKey)||!date(raw.date)||!['Cash','UPI','Bank'].includes(raw.method))return null;
    const amountPaise=number(raw.amountPaise,1,100000000,true);
    if(amountPaise===null||(raw.kind==='reversal'?!digestText(raw.reverses):raw.reverses!=null))return null;
    return {source:raw.source,kind:raw.kind,key:raw.key,jobKey:raw.jobKey,reverses:raw.reverses??null,date:raw.date,amountPaise,method:raw.method};
  }
  async function digestStatement(raw,source,cryptoObj=globalThis.crypto){
    const rows=statementCsv(raw);if(!rows||!statementSources.includes(source)||!cryptoObj?.subtle)return null;
    const digest=async(kind,value)=>[...new Uint8Array(await cryptoObj.subtle.digest('SHA-256',new TextEncoder().encode('income-local-statement-v1:'+source+':'+kind+':'+value)))].map(x=>x.toString(16).padStart(2,'0')).join('');
    return Promise.all(rows.map(async r=>statementItem({source,kind:r.kind,key:await digest('event',r.rawEvent),jobKey:await digest('job',r.rawJob),reverses:r.rawReverses?await digest('event',r.rawReverses):null,date:r.date,amountPaise:r.amountPaise,method:r.method})));
  }
  function cleanStatementMatches(raw){
    if(!Array.isArray(raw))return [];
    const result=[],seen=new Set();
    for(const r of raw.slice(-500)){const item=statementItem(r);if(!item||seen.has(item.key)||!required(r.ledgerId,128)||!required(r.parentId,128))continue;seen.add(item.key);result.push({...item,ledgerId:r.ledgerId,parentId:r.parentId,created:r.created===true});}
    return result;
  }
  function statementStatus(item,raw){
    const x=statementItem(item);if(!x)return 'invalid';
    const prior=cleanStatementMatches(raw).find(r=>r.key===x.key);
    if(!prior)return 'new';return same(x,statementItem(prior))?'duplicate':'conflict';
  }
  function reconcileStatement(raw,ledger,rawMatches,choice){
    const item=statementItem(raw),matches=cleanStatementMatches(rawMatches);
    const status=statementStatus(item,matches);
    if(status!=='new'||!choice?.confirmed||typeof choice.ledgerId!=='string')return {status:status==='new'?'declined':status};
    if(matches.length>=500)return {status:'limit'};
    if(choice.today&&(!date(choice.today)||item.date>choice.today))return {status:'future-date'};
    const target=ledger.find(r=>r.id===choice.ledgerId);if(!target)return {status:'missing-target'};
    if(ledgerSummary(ledger,item.date).invalid.includes(target.id))return {status:'invalid-local-record'};
    const binding=matches.find(m=>m.jobKey===item.jobKey);
    let row=null,parentId=target.kind==='Payout'?target.parent:target.kind==='Reversal'?null:target.id,ledgerId=target.id;
    const amount=item.amountPaise,exact=paise(target)===amount;
    if(item.kind==='reversal'){
      if(choice.mode!=='reverse')return {status:'invalid-choice'};
      const prior=matches.find(m=>m.key===item.reverses&&m.jobKey===item.jobKey&&m.kind==='settlement');
      if(!prior||prior.ledgerId!==target.id||target.kind!=='Payout'||item.method!==target.method||item.date<target.date)return {status:'missing-settlement'};
      parentId=target.parent;
      row=entry({kind:'Reversal',source:'Statement reversal',amount:amount/100,method:item.method,date:item.date,parent:target.id},choice.newId);
    }else if(choice.mode==='create-payout'&&item.kind==='settlement'){
      if(target.kind!=='Income'||target.method!=='Pending'||item.date<target.date)return {status:'not-pending'};
      if(ledger.some(x=>x.kind==='Payout'&&x.parent===target.id&&x.date===item.date&&x.method===item.method&&paise(x)===amount))return {status:'match-existing'};
      parentId=target.id;
      row=entry({kind:'Payout',source:'Statement settlement',amount:amount/100,method:item.method,date:item.date,parent:target.id},choice.newId);
    }else if(choice.mode==='match'){
      // Evidence-only match. A bank credit never creates a second payout.
      if(item.kind==='expense'){
        if(target.kind!=='Expense'||!exact||target.method!==item.method||target.date!==item.date)return {status:'mismatch'};
      }else if(item.kind==='bank-credit'){
        if(!binding||!['Payout','Income'].includes(target.kind)||!exact||item.date<target.date||target.method==='Pending'||target.method==='Unknown'||item.method!=='Bank')return {status:'mismatch'};
        if(!matches.some(m=>m.jobKey===item.jobKey&&m.kind==='settlement'&&m.ledgerId===target.id))return {status:'missing-settlement'};
      }else if(!['Income','Payout'].includes(target.kind)||target.method==='Pending'||target.method==='Unknown'||!exact||target.method!==item.method||target.date!==item.date)return {status:'mismatch'};
      if(matches.some(m=>m.ledgerId===target.id&&m.kind===item.kind))return {status:'already-matched'};
    }else return {status:'invalid-choice'};
    if(!parentId||binding&&binding.parentId!==parentId)return {status:'reference-conflict'};
    let updated=ledger;
    if(row){
      if(!required(row.id,128)||ledger.some(x=>x.id===row.id))return {status:'invalid-choice'};
      updated=[...ledger,row];ledgerId=row.id;
      const before=new Set(ledgerSummary(ledger,item.date).invalid),after=ledgerSummary(updated,item.date).invalid;
      if(after.some(x=>!before.has(x)))return {status:'overpayment-or-reversal'};
    }else if(choice.mode!=='match')return {status:'invalid-choice'};
    return {status:'matched',ledger:updated,matches:[...matches,{...item,ledgerId,parentId,created:!!row}]};
  }
  function unmatchStatement(key,ledger,rawMatches,confirmed){
    const matches=cleanStatementMatches(rawMatches),m=matches.find(x=>x.key===key);
    if(!confirmed||!m)return {status:'declined'};
    if(matches.some(x=>x.key!==key&&(x.reverses===key||x.ledgerId===m.ledgerId&&(m.created||m.kind==='settlement'&&x.kind==='bank-credit')))||m.created&&ledger.some(x=>x.parent===m.ledgerId))return {status:'dependent'};
    const updated=m.created?ledger.filter(x=>x.id!==m.ledgerId):ledger;
    const priorInvalid=new Set(ledgerSummary(ledger,m.date).invalid);if(ledgerSummary(updated,m.date).invalid.some(x=>!priorInvalid.has(x)))return {status:'dependent'};
    return {status:'unmatched',ledger:updated,matches:matches.filter(x=>x.key!==key)};
  }
  // A user's overlapping online intervals are elapsed once, not summed by app.
  // The actual recap uses a single elapsed shift; this helper supports audited
  // interval imports later without guessing missing start/end or crossing days.
  function unionOnlineMinutes(raw){
    if(!Array.isArray(raw)||!raw.length||raw.length>1000)return null;
    const spans=[];
    for(const x of raw){
      if(!Array.isArray(x)||x.length!==2)return null;
      const a=istMs(x[0]),b=istMs(x[1]);
      if(a===null||b===null||b<=a||(b-a)/60000>1440)return null;
      spans.push([a,b]);
    }
    spans.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    let total=0,start=spans[0][0],end=spans[0][1];
    for(const [a,b] of spans.slice(1)){
      if(a<=end)end=Math.max(end,b);
      else{total+=end-start;start=a;end=b;}
    }
    return (total+end-start)/60000;
  }
  function actualRecap(raw){
    const r=object(raw)?raw:{},start=localTime(r.start),end=localTime(r.end),duration=(istMs(end)-istMs(start))/60000;
    if(!start||!end||duration<=0||duration>1440)return null;
    const emptyKm=number(r.emptyKm,0,10000),waitMin=number(r.waitMin,0,duration,true);
    if((r.emptyKm!=null&&r.emptyKm!==''&&emptyKm===null)||(r.waitMin!=null&&r.waitMin!==''&&waitMin===null))return null;
    return {start,end,emptyKm,waitMin};
  }
  function cleanRecaps(raw){
    const results={};
    for(const [k,v] of Object.entries(object(raw)?raw:{})){
      const r=actualRecap(v);
      if(!date(k)||!r||r.start.slice(0,10)!==k||Object.values(results).some(q=>q.start<r.end&&r.start<q.end))continue;
      results[k]=r;
    }
    return results;
  }
  const list = (rows, parse, label) => {
    if (!Array.isArray(rows)) return [];
    const reserved=new Set(rows.filter(object).map(r=>required(r.id,128)).filter(Boolean));
    const used=new Set(),identical=new Set(), result=[];
    rows.forEach((r,i) => {
      if (!object(r)) return;
      const original=required(r.id,128);
      const value=parse(r,original);
      if (!value) return;
      if (original) {
        const signature=JSON.stringify(value);
        if (identical.has(signature)) return;
        identical.add(signature);
      }
      if (!original || used.has(original)) {
        let alternate='recovered-'+label+'-'+(i+1);
        while (used.has(alternate)||reserved.has(alternate)) alternate+='-';
        value.id=alternate;
      }
      used.add(value.id);result.push(value);
    });
    return result;
  };
  function normalizeReadiness(raw){
    const r=object(raw)?raw:{},documents={},registrations={},resources={};
    for(const item of ['Driving licence','Vehicle registration','Vehicle insurance','Vehicle permit','Government ID (Aadhaar or voter ID)','PAN','Bank details available','Provider KYC completed']){
      if(typeof r.documents?.[item]==='boolean')documents[item]=r.documents[item];
    }
    for(const item of ['uber-cab','uber-fleet','uc-ac','ncs','swiggy','porter','namma']){
      if(['approved','pending','none'].includes(r.registrations?.[item]))registrations[item]=r.registrations[item];
    }
    if(typeof r.resources?.['Rental bicycle arranged']==='boolean')resources['Rental bicycle arranged']=r.resources['Rental bicycle arranged'];
    return {asset:ASSETS.includes(r.asset)?r.asset:null,documents,registrations,...(Object.keys(resources).length?{resources}:{}),
      skills:Array.isArray(r.skills)?r.skills.filter(x=>x==='AC service training').slice(0,1):null,
      hours:number(r.hours,0,16),budget:number(r.budget,0,1000000),city:str(r.city,80)??''};
  }
  const WORK_LANGS=['en','kn','hi','te','ta'];
  const WORK_VEHICLES=['None','Bicycle','Two-wheeler','Passenger auto','Cargo three-wheeler','Car'];
  const WORK_LEVELS=['learning','working','expert'];
  const clockText=v=>typeof v==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v)?v:'';
  function normalizeWorkProfile(raw){
    const r=object(raw)?raw:{},vehicles=Array.isArray(r.vehicles)?[...new Set(r.vehicles.filter(v=>WORK_VEHICLES.includes(v)))]:[];
    const skills=Array.isArray(r.skills)?r.skills.filter(object).map(v=>({name:required(v.name,70),level:WORK_LEVELS.includes(v.level)?v.level:null,years:number(v.years,0,80),evidence:'self-declared'})).filter(v=>v.name).slice(0,8):[];
    return {lang:WORK_LANGS.includes(r.lang)?r.lang:'en',skills,vehicles:vehicles.includes('None')?['None']:vehicles,
      toolsStatus:['none','have'].includes(r.toolsStatus)?r.toolsStatus:null,
      tools:r.toolsStatus==='have'?str(r.tools,160)??'':'',
      experience:number(r.experience,0,80),from:clockText(r.from),until:clockText(r.until),radius:number(r.radius,0,200),
      area:str(r.area,80)??'',preferred:Array.isArray(r.preferred)?[...new Set(r.preferred.filter(v=>JOBS.slice(1).includes(v)))]:[],
      urgency:['today','week','explore'].includes(r.urgency)?r.urgency:null,goal:number(r.goal,1,10000000,true),
      registered:['yes','no'].includes(r.registered)?r.registered:null};
  }
  function normalizeDirectory(raw){
    const r=object(raw)?raw:{},answers={};
    const known=['Driving licence','Vehicle registration','Vehicle insurance','Licence class confirmed','Commercial use covered','Local permit confirmed','Provider role approved','Government ID (Aadhaar or voter ID)','PAN','Bank details available','Provider KYC completed','Rental vehicle commercially permitted','Rental vehicle arranged','Required training completed'];
    for(const k of known)if(['yes','no'].includes(r.answers?.[k]))answers[k]=r.answers[k];
    return {city:str(r.city,80)??'Bengaluru',vehicle:str(r.vehicle,80)??'',provider:str(r.provider,80)??'',role:str(r.role,80)??'',answers};
  }
  const REMINDER_KINDS=['search','checkin','pathway','document','callback','application'];
  const validReminderDateTime=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(v)&&Number.isFinite(Date.parse(v+':00+05:30'))&&new Date(Date.parse(v+':00+05:30')+19800000).toISOString().slice(0,16)===v;
  const validReminderClock=v=>typeof v==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v);
  const reminderKey=(kind,target)=>kind+':'+target.trim().toLowerCase().replace(/\s+/g,' ');
  const validReminderTime=n=>Number.isSafeInteger(n)&&n>0&&n<8640000000000000;
  function normalizeReminders(raw){
    const r=raw&&typeof raw==='object'?raw:{},map=new Map();
    for(const x of Array.isArray(r.rows)?r.rows.slice(0,100):[]){
      if(!x||!REMINDER_KINDS.includes(x.kind)||typeof x.target!=='string'||!x.target.trim()||x.target.length>80||!validReminderDateTime(x.at)||!validReminderTime(x.updatedAt)||typeof x.completed!=='boolean')continue;
      const key=reminderKey(x.kind,x.target);
      const old=map.get(key);
      if(old&&(old.updatedAt>x.updatedAt||old.updatedAt===x.updatedAt&&(old.completed||!x.completed)))continue;
      map.set(key,{key,kind:x.kind,target:x.target.trim(),at:x.at,updatedAt:x.updatedAt,completed:x.completed});
    }
    // First normalize then keep the most recent row per logical key, not a retry.
    return {quietFrom:validReminderClock(r.quietFrom)?r.quietFrom:'22:00',quietUntil:validReminderClock(r.quietUntil)?r.quietUntil:'08:00',rows:[...map.values()],
      reviewedDate:typeof r.reviewedDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.reviewedDate)?r.reviewedDate:'',reviewedKeys:Array.isArray(r.reviewedKeys)?[...new Set(r.reviewedKeys.filter(k=>typeof k==='string'&&k.length<=100))].slice(0,3):[]};
  }
  function normalizeTraining(raw){
    const r=object(raw)?raw:{},completed=Array.isArray(r.completed)?[...new Set(r.completed.filter(v=>typeof v==='string'&&/^[a-z0-9-]{1,48}$/.test(v)))].slice(0,100):[];
    return {completed,hideSponsored:r.hideSponsored!==false};
  }
  function normalizeDiscovery(raw){
    const r=object(raw)?raw:{},ids=x=>Array.isArray(x)?[...new Set(x.filter(v=>typeof v==='string'&&/^[a-z0-9-]{1,48}$/.test(v)))].slice(0,100):[];
    return {saved:ids(r.saved),registered:ids(r.registered),...(object(r.pathways)?{pathways:Object.fromEntries(Object.entries(r.pathways).filter(([k,v])=>/^[a-z0-9-]{1,48}$/.test(k)&&['check','missing','qualified','stale','outside','unavailable','unknown'].includes(v)).slice(0,100))}:{})};
  }
  function normalizeActivation(raw){
    const out={},statuses=['started','submitted','pending','rejected','corrected','approved','first_paid_job'],reasons=['licence','registration','insurance','permit','identity','vehicle','training','intake','fee','unknown'];
    for(const [id,r] of Object.entries(object(raw)?raw:{}).slice(0,100)){
      if(!/^[a-z0-9-]{1,48}$/.test(id)||!object(r)||!statuses.includes(r.status)||!Number.isSafeInteger(r.updatedAt)||r.updatedAt<=0||r.updatedAt>=8640000000000000)continue;
      out[id]={status:r.status,reason:reasons.includes(r.reason)?r.reason:null,updatedAt:r.updatedAt,remindOn:date(r.remindOn)?r.remindOn:'',...(Number.isInteger(r.evidenceIndex)&&r.evidenceIndex>=0&&r.evidenceIndex<32?{evidenceIndex:r.evidenceIndex}:{}),source:'self-reported'};
    }
    return out;
  }
  const normalizeProfile = raw => {
    const p=object(raw)?raw:{};
    return {
      name:str(p.name,60)??DEFAULT_PROFILE.name, city:required(p.city,80)??DEFAULT_PROFILE.city,
      skills:str(p.skills,200)??DEFAULT_PROFILE.skills, asset:ASSETS.includes(p.asset)?p.asset:DEFAULT_PROFILE.asset,
      target:number(p.target,1000,10000000,true)??DEFAULT_PROFILE.target,
      days:number(p.days,1,31,true)??DEFAULT_PROFILE.days,hours:number(p.hours,1,16,true)??DEFAULT_PROFILE.hours
    };
  };
  const localTime = v => typeof v==='string' && /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(v) && date(v.slice(0,10))
    ? v : '';
  const istMs = v => localTime(v) ? Date.parse(v+':00+05:30') : null;
  function offerPool(offer,now){
    if(offer.demo===true)return 'demo';
    const deadline=istMs(offer.validUntil);
    if(!Number.isFinite(now)||offer.invalidDeadline||(offer.validUntil&&deadline===null)||
        offer.recordedAt>now||offer.reviewedAt>now)return 'invalid';
    if(deadline!==null&&deadline<=now)return 'expired';
    // Unknown capture time on legacy data must survive as unknown, even after edits.
    return deadline!==null&&Number.isSafeInteger(offer.recordedAt)?'timed':'estimate';
  }
  const normalizeCost = raw => {
    const r=object(raw)?raw:{};
    return {energy:ENERGY.includes(r.energy)?r.energy:'unknown',
      energyPerKm:number(r.energyPerKm,0,1000),maintenancePerKm:number(r.maintenancePerKm,0,1000),
      rangeKm:number(r.rangeKm,0,2000)};
  };
  const normalizeShift = raw => {
    const r=object(raw)?raw:{};
    return {
      asset:ASSETS.includes(r.asset)?r.asset:'None',
      job:JOBS.includes(r.job)?r.job:'any',mode:MODES.includes(r.mode)?r.mode:Object.hasOwn(r,'mode')?'paused':'available',
      tools:str(r.tools,120)??'',area:str(r.area,80)??'',direction:str(r.direction,80)??'',
      minRate:number(r.minRate,0,100000,true),maxPickup:number(r.maxPickup,0,1440,true),
      end:localTime(r.end),appointment:localTime(r.appointment),buffer:number(r.buffer,0,180,true)??15,
      cost:normalizeCost(r.cost)
    };
  };
  // Strict, intentionally small typed / recognised grammar. Never persist raw
  // utterances or infer money, units, payment method, or an application event.
  function voiceDraft(raw){
    if(typeof raw!=='string'||raw.length>220)return null;
    const v=raw.trim().replace(/\s+/g,' '),lower=v.toLowerCase();
    if(/^(?:help apply|application help)$/.test(lower))return {kind:'help'};
    const clock=lower.match(/^available ([01]\d|2[0-3]):([0-5]\d) to ([01]\d|2[0-3]):([0-5]\d)$/);
    if(clock){const from=clock[1]+':'+clock[2],until=clock[3]+':'+clock[4];return from!==until?{kind:'availability',from,until}:null;}
    const field=v.match(/^(skill|city) ([\p{L}][\p{L}\p{M} .-]{0,58})$/iu);
    if(field)return {kind:field[1].toLowerCase(),value:field[2].trim()};
    const goal=lower.match(/^monthly goal (?:₹\s*|rs\.? ?|rupees )([0-9]{4,8})$/);
    if(goal){const amount=number(goal[1],1000,10000000,true);return amount===null?null:{kind:'goal',amount};}
    const items=v.split(/,|;| and /i).map(x=>x.trim());
    if(!items.length||items.length>5||items.some(x=>!x))return null;
    const entries=[];
    for(const x of items){
      const m=x.match(/^(?:₹\s*|rs\.?\s+|rupees\s+)([0-9]{1,7}(?:\.[0-9]{1,2})?)\s+(?:(cash|upi)\s+)?(cng|fuel|petrol|diesel|charging|toll|rental|ride|delivery)$/i)
        ??x.match(/^([0-9]{1,7}(?:\.[0-9]{1,2})?)\s+rupees\s+(?:(cash|upi)\s+)?(cng|fuel|petrol|diesel|charging|toll|rental|ride|delivery)$/i);
      if(!m)return null;
      const amount=number(m[1],0.01,1000000);
      if(amount===null||Math.abs(amount*100-Math.round(amount*100))>1e-6)return null;
      const source=m[3].toLowerCase(),kind=['ride','delivery'].includes(source)?'Income':'Expense';
      entries.push({kind,amount,source,method:m[2]?.toLowerCase()==='cash'?'Cash':m[2]?.toLowerCase()==='upi'?'UPI':'Unknown'});
    }
    return {kind:'ledger',entries};
  }
  function normalizeDayPlan(raw){
    if(!object(raw)||!date(raw.date))return null;
    const reviewedAt=number(raw.reviewedAt,1,8640000000000000,true);
    const minutes=number(raw.minutes,0,960,true),breakMin=number(raw.breakMin,0,960,true),commitMin=number(raw.commitMin,0,960,true);
    if(reviewedAt===null||minutes===null||breakMin===null||breakMin>minutes||commitMin!==null&&commitMin>minutes)return null;
    const stop=localTime(raw.stop);if(raw.stop&&!stop)return null;
    const dailyGoal=number(raw.dailyGoal,1,1000000),cashGoal=number(raw.cashGoal,1,1000000);
    if(raw.dailyGoal!=null&&raw.dailyGoal!==''&&dailyGoal===null||raw.cashGoal!=null&&raw.cashGoal!==''&&cashGoal===null)return null;
    return {date:raw.date,reviewedAt,minutes,breakMin,commitMin,stop,dailyGoal,cashGoal};
  }
  function dayTarget(profile,rows,shiftRaw,planRaw,now,workDate){
    const p=normalizeProfile(profile),shift=normalizeShift(shiftRaw),candidate=normalizeDayPlan(planRaw);
    const plan=candidate&&candidate.date===workDate&&candidate.reviewedAt<=now?candidate:null;
    const totals=ledgerSummary(rows,workDate),goalPaise=plan?.dailyGoal!=null?Math.round(plan.dailyGoal*100):Math.ceil(p.target*100/p.days);
    const gap=Math.max(0,goalPaise-totals.net),end=istMs(shift.end),appt=istMs(shift.appointment),stop=istMs(plan?.stop);
    const hardEnd=Math.min(...[end,stop,appt===null?null:appt-shift.buffer*60000].filter(x=>x!==null),Infinity);
    const capped=hardEnd===Infinity?Infinity:Math.max(0,Math.floor((hardEnd-now)/60000));
    let minutes=null;
    if(shift.mode==='ended'||capped===0)minutes=0;
    else if(plan&&Number.isFinite(now)&&(appt===null||plan.commitMin!==null)){
      const elapsed=Math.max(0,Math.ceil((now-plan.reviewedAt)/60000));
      const gross=Math.min(Math.max(0,Math.min(plan.minutes,p.hours*60)-elapsed),capped);
      minutes=Math.max(0,gross-plan.breakMin-(plan.commitMin??0));
    }
    const status=gap===0?'met':minutes===0?'no-time':shift.mode!=='available'?'paused':minutes===null?'unknown':'working';
    const cashGap=plan?.cashGoal!=null&&totals.unknown===0?Math.max(0,Math.round(plan.cashGoal*100)-totals.incoming):null;
    return {goalPaise,netPaise:totals.net,gapPaise:gap,minutes,status,
      requiredPaisePerHour:status==='working'?Math.ceil(gap*60/minutes):null,
      cashGoalPaise:plan?.cashGoal!=null?Math.round(plan.cashGoal*100):null,cashGapPaise:cashGap,knownCashMovementPaise:totals.incoming,cashIncomplete:totals.unknown>0,
      plan};
  }
  const DIRECT_SERVICES=['Cleaning','AC servicing','Electrical','Carpentry','Delivery','Repair','Other service'];
  function directJob(raw,id=raw?.id){
    if(!object(raw)||!required(id,100)||!DIRECT_SERVICES.includes(raw.service))return null;
    const start=localTime(raw.start),duration=number(raw.duration,1,720,true),quotePaise=number(raw.quotePaise,0,100000000,true);
    const alias=typeof raw.alias==='string'?raw.alias.trim():'';
    if(!start||duration===null||raw.quotePaise!=null&&raw.quotePaise!==''&&quotePaise===null||alias.length>40||alias&&(!/^[\p{L}\p{M}0-9 .-]+$/u.test(alias)||/\d{4}/.test(alias)))return null;
    if(!['once','weekly'].includes(raw.repeat)||!['scheduled','completed','cancelled'].includes(raw.status))return null;
    const seq=number(raw.seq,1,999999,true);
    if(seq===null)return null;
    const job={id,seq,service:raw.service,start,duration,quotePaise,alias,repeat:raw.repeat,status:raw.status};
    if(raw.status==='completed'){
      const completedAt=number(raw.completedAt,1,8640000000000000,true),incomeId=raw.incomeId===null?null:required(raw.incomeId,128),costId=raw.costId===null?null:required(raw.costId,128);
      if(completedAt===null||!date(raw.workDate)||!['zero','unknown','recorded'].includes(raw.costStatus)||!(incomeId||raw.grossZero===true)||raw.costStatus==='recorded'&&!costId)return null;
      Object.assign(job,{completedAt,workDate:raw.workDate,incomeId,costId,costStatus:raw.costStatus,grossZero:raw.grossZero===true});
    }
    return job;
  }
  function directJobs(raw){
    if(!Array.isArray(raw))return [];
    const result=[],ids=new Set(),seqs=new Set();
    for(const x of raw.slice(0,300)){const j=directJob(x);if(j&&!ids.has(j.id)&&!seqs.has(j.seq)){ids.add(j.id);seqs.add(j.seq);result.push(j);}}
    return result;
  }
  function directUpsert(raw,proposal,id){
    const jobs=directJobs(raw),prior=jobs.find(x=>x.id===id);
    if(prior&&prior.status!=='scheduled')return {status:'not-editable'};
    if(!prior&&jobs.length>=300)return {status:'limit'};
    const seq=prior?.seq??Math.max(0,...jobs.map(x=>x.seq))+1;
    const j=directJob({...proposal,seq,status:'scheduled'},id);if(!j)return {status:'invalid'};
    const from=istMs(j.start),to=from+j.duration*60000;
    if(jobs.some(x=>x.id!==id&&x.status==='scheduled'&&Math.max(from,istMs(x.start))<Math.min(to,istMs(x.start)+x.duration*60000)))return {status:'overlap'};
    return {status:'saved',jobs:prior?jobs.map(x=>x.id===id?j:x):[...jobs,j]};
  }
  function directNext(raw,id,newId){
    const jobs=directJobs(raw),j=jobs.find(x=>x.id===id);
    if(!j||j.repeat!=='weekly'||j.status==='cancelled')return {status:'not-recurring'};
    const start=new Date(istMs(j.start)+7*86400000+19800000).toISOString().slice(0,16);
    return directUpsert(jobs,{service:j.service,start,duration:j.duration,quotePaise:j.quotePaise,alias:'',repeat:'weekly'},newId);
  }
  function directConstraint(raw,now){
    const jobs=directJobs(raw).filter(x=>x.status==='scheduled').sort((a,b)=>istMs(a.start)-istMs(b.start));
    const current=jobs.find(x=>istMs(x.start)<=now&&now<istMs(x.start)+x.duration*60000);
    return {reserved:!!current,next:jobs.find(x=>istMs(x.start)>now)?.start??'',overdue:jobs.filter(x=>istMs(x.start)+x.duration*60000<=now).length};
  }
  function directComplete(raw,ledger,id,actual,now,today,confirmed){
    const jobs=directJobs(raw),j=jobs.find(x=>x.id===id);if(!confirmed||!j||j.status!=='scheduled')return {status:'not-pending'};
    if(!Number.isFinite(now)||istMs(j.start)>now||!date(today)||!date(actual?.workDate)||actual.workDate>today||actual.workDate<j.start.slice(0,10))return {status:'date'};
    const gross=number(actual.payPaise,0,100000000,true),cost=number(actual.costPaise,0,100000000,true);
    if(gross===null||actual.costPaise!=null&&actual.costPaise!==''&&cost===null||!paymentMethods.includes(actual.method))return {status:'invalid'};
    const source='Direct '+j.service,incomeId=gross>0?'direct-income:'+id:null,costId=cost>0?'direct-cost:'+id:null;
    if(ledger.some(x=>x.id===incomeId||x.id===costId))return {status:'ledger-conflict'};
    const add=[];
    if(incomeId)add.push(entry({kind:'Income',source,amount:gross/100,method:actual.method,date:actual.workDate},incomeId));
    if(costId)add.push(entry({kind:'Expense',source,amount:cost/100,method:actual.costMethod,date:actual.workDate},costId));
    if(add.some(x=>!x)||costId&&!paymentMethods.includes(actual.costMethod))return {status:'invalid'};
    const completed=directJob({...j,status:'completed',completedAt:now,workDate:actual.workDate,incomeId,costId,costStatus:cost===null?'unknown':cost===0?'zero':'recorded',grossZero:gross===0});
    if(!completed)return {status:'invalid'};
    return {status:'completed',jobs:jobs.map(x=>x.id===id?completed:x),ledger:[...ledger,...add]};
  }
  function directPayment(job,ledger,today){
    const j=directJob(job);if(j?.status!=='completed')return null;
    if(j.grossZero)return {status:'no-charge',earnedPaise:0,receivedPaise:0,duePaise:0};
    const earning=ledger.find(x=>x.id===j.incomeId&&x.kind==='Income');if(!earning)return {status:'record-missing',earnedPaise:null,receivedPaise:null,duePaise:null};
    const amount=paise(earning);
    if(earning.method==='Pending'){const pending=ledgerSummary(ledger,today).pending.find(x=>x.id===earning.id),due=pending?.remainingPaise??0;return {status:due?'payment-due':'paid-recorded',earnedPaise:amount,receivedPaise:amount-due,duePaise:due};}
    if(['Cash','UPI','Bank'].includes(earning.method))return {status:'paid-recorded',earnedPaise:amount,receivedPaise:amount,duePaise:0};
    return {status:'payment-unknown',earnedPaise:amount,receivedPaise:null,duePaise:null};
  }
  const assetFits = (asset,category) => {
    if (category==='cargo')return ['Cargo three-wheeler'].includes(asset);
    if (category==='passenger')return ['Passenger auto','Car'].includes(asset);
    return true; // Provider, licence and tool eligibility is not inferred from an asset.
  };
  function checkShift(raw,r,now){
    const shift=normalizeShift(raw);
    if(shift.mode!=='available')return {state:'paused',reason:shift.mode};
    if(shift.job!=='any'&&!r.category)return {state:'needs',reason:'Add a work type'};
    if(shift.job!=='any'&&r.category!==shift.job)return {state:'blocked',reason:'Outside selected work type'};
    if(r.category&&!assetFits(shift.asset,r.category))return {state:'blocked',reason:'Selected vehicle does not fit this work'};
    if(shift.maxPickup!==null && r.pickup>shift.maxPickup)return {state:'blocked',reason:'Pickup exceeds your limit'};
    const end=istMs(shift.end), appointment=istMs(shift.appointment);
    if(end!==null || appointment!==null){
      if(!Number.isFinite(now))return {state:'needs',reason:'Current time unavailable'};
      const onward=appointment===null?0:number(r.onward,0,1440,true);
      if(onward===null)return {state:'needs',reason:'Add travel time to the appointment'};
      const finish=now+(r.pickup+r.duration+onward)*60000;
      if(end!==null && finish>end)return {state:'blocked',reason:'Finishes after shift end'};
      if(appointment!==null){
        if(finish+shift.buffer*60000>appointment)return {state:'blocked',reason:'Conflicts with next appointment'};
      }
    }
    return {state:'fits',reason:''};
  }
  const routeCostPaise = (raw,km) => {
    const distance=number(km,0,10000),c=normalizeCost(raw);
    if(distance===null || c.energyPerKm===null || c.maintenancePerKm===null)return null;
    const paise=(c.energyPerKm+c.maintenancePerKm)*distance*100;
    return Math.round(paise);
  };
  const rideValue = r => {
    const pay=number(r.payPaise,0,1e9,true),cost=number(r.remainingCostPaise,0,1e9,true);
    const parts=[r.pickupMin,r.workMin,r.unpaidMin].map(v=>number(v,0,100000));
    const cycleMinutes=parts.includes(null)?null:parts.reduce((s,v)=>s+v,0);
    const netPaise=pay===null||cost===null?null:pay-cost;
    return {netPaise,cycleMinutes,ratePaisePerHour:netPaise===null||!cycleMinutes?null:netPaise*60/cycleMinutes};
  };
  function reviewQuote(raw){
    if(!object(raw))return null;
    const payPaise=number(raw.payPaise,0,100000000,true),costPaise=number(raw.costPaise,0,100000000,true),tripMin=number(raw.tripMin,0.01,1440),waitMin=number(raw.waitMin,0,1440);
    const basis=['worker-payout','before-fees'].includes(raw.basis)?raw.basis:null,waitBasis=['expected-wait','appointment-travel'].includes(raw.waitBasis)?raw.waitBasis:null;
    if(payPaise===null||costPaise===null||tripMin===null||!basis)return null;
    return {payPaise,costPaise,tripMin,waitMin,basis,waitBasis};
  }
  function reviewActual(raw){
    if(!object(raw))return null;
    const vals={payPaise:number(raw.payPaise,0,100000000,true),costPaise:number(raw.costPaise,0,100000000,true),
      tripMin:number(raw.tripMin,1,1440),emptyKm:number(raw.emptyKm,0,10000),waitMin:number(raw.waitMin,0,1440)};
    for(const k of Object.keys(vals))if(raw[k]!=null&&raw[k]!==''&&vals[k]===null)return null;
    if(Object.values(vals).every(v=>v===null))return null;
    return vals;
  }
  function reviewRecord(raw){
    if(!object(raw)||!required(raw.id,128)||!required(raw.source,60)||!date(raw.date))return null;
    const quote=reviewQuote(raw.quote),actual=reviewActual(raw.actual);
    const basis=['worker-payout','before-fees'].includes(raw.basis)?raw.basis:null;
    if(actual&&!basis)return null;
    return {id:raw.id,source:raw.source,date:raw.date,quote,actual,basis};
  }
  function reviewHistory(raw){
    if(!Array.isArray(raw))return [];
    const byId=new Map();for(const r of raw.slice(-200)){const cleaned=reviewRecord(r);if(cleaned&&!byId.has(cleaned.id))byId.set(cleaned.id,cleaned);}
    return [...byId.values()];
  }
  function outcomeDraft(active,drop){
    const c=commitment(active),d=lastDrop(drop);if(!c||d?.status!=='completed'||d.at<c.startedAt)return null;
    const workDate=new Date(c.startedAt+19800000).toISOString().slice(0,10);
    return reviewRecord({id:c.offerId,source:c.platform,date:workDate,quote:c.quote??null,actual:null,basis:null});
  }
  function outcomeComparison(raw){
    const r=reviewRecord(raw);if(!r?.actual)return null;
    const a=r.actual,q=r.quote,sameBasis=q&&r.basis===q.basis;
    const net=a.payPaise===null||a.costPaise===null?null:a.payPaise-a.costPaise;
    const totalMin=a.tripMin===null||a.waitMin===null?null:a.tripMin+a.waitMin;
    const delta=(x,y)=>x===null||y===null?null:x-y;
    return {netPaise:net,totalMin,ratePaise:net===null||totalMin===null?null:net*60/totalMin,
      payDelta:sameBasis?delta(a.payPaise,q.payPaise):null,costDelta:sameBasis?delta(a.costPaise,q.costPaise):null,
      tripDelta:q?delta(a.tripMin,q.tripMin):null,waitDelta:q?.waitBasis==='expected-wait'?delta(a.waitMin,q.waitMin):null,
      basisMatches:!!sameBasis};
  }
  function summarizeOutcomes(raw,date){
    const reviews=reviewHistory(raw).filter(r=>r.date===date),bySource=new Map();
    for(const r of reviews){
      if(!bySource.has(r.source))bySource.set(r.source,{source:r.source,completed:0,reviewed:0,netKnown:0,netPaise:0,missing:0,waitKnown:0,waitMin:0,emptyKnown:0,emptyKm:0});
      const s=bySource.get(r.source),a=r.actual,c=outcomeComparison(r);s.completed++;
      if(a){s.reviewed++;if(a.waitMin!==null){s.waitKnown++;s.waitMin+=a.waitMin;}if(a.emptyKm!==null){s.emptyKnown++;s.emptyKm+=a.emptyKm;}}
      if(c?.netPaise!=null){s.netKnown++;s.netPaise+=c.netPaise;}else s.missing++;
    }
    const totals=[...bySource.values()].reduce((v,r)=>{for(const k of ['completed','reviewed','netKnown','netPaise','missing','waitKnown','waitMin','emptyKnown','emptyKm'])v[k]+=r[k];return v;},{completed:0,reviewed:0,netKnown:0,netPaise:0,missing:0,waitKnown:0,waitMin:0,emptyKnown:0,emptyKm:0});
    return {reviews,bySource:[...bySource.values()],...totals};
  }
  function commitment(raw){
    const r=object(raw)?raw:{},offerId=required(r.offerId,128),platform=required(r.platform,60);
    const startedAt=number(r.startedAt,1,8e15,true),expectedEnd=number(r.expectedEnd,1,8e15,true);
    if(!offerId||!platform||startedAt===null||expectedEnd===null||expectedEnd<=startedAt)return null;
    const context=ASSETS.includes(r.vehicle)&&r.vehicle!=='None'&&JOBS.slice(1).includes(r.job)?{vehicle:r.vehicle,job:r.job}:{};
    return {offerId,platform,startedAt,expectedEnd,destination:str(r.destination,80)??'',...context,...(reviewQuote(r.quote)?{quote:reviewQuote(r.quote)}:{})};
  }
  function lastDrop(raw){
    const r=object(raw)?raw:{},at=number(r.at,1,8e15,true),area=required(r.area,80);
    return at&&area&&['completed','cancelled','recovered'].includes(r.status)?{at,area,status:r.status}:null;
  }
  function pendingDropWait(raw){
    const r=object(raw)?raw:{},area=required(r.area,48),when=number(r.when,1,8e15,true);
    return area&&when!==null&&ASSETS.includes(r.vehicle)&&r.vehicle!=='None'&&JOBS.slice(1).includes(r.job)
      ?{area,vehicle:r.vehicle,job:r.job,when}:null;
  }
  function waitFromDrop(active,drop){
    if(!active||drop?.status!=='completed')return null;
    return pendingDropWait({area:drop.area,vehicle:active.vehicle,job:active.job,when:drop.at});
  }
  function normalizeWaitHistory(raw){
    if(raw?.enabled!==true||raw.version!==1||!Array.isArray(raw.rows))return null;
    const rows=raw.rows.filter(v=>object(v)&&required(v.area,48)&&ASSETS.includes(v.vehicle)&&JOBS.slice(1).includes(v.job)&&
      Number.isSafeInteger(v.when)&&v.when>0&&v.when<8e15&&(v.minutes===null||Number.isInteger(v.minutes)&&v.minutes>=0&&v.minutes<=1440))
      .map(({area,job,vehicle,when,minutes})=>({area,job,vehicle,when,minutes}));
    const pending=pendingDropWait(raw.pending);
    return {enabled:true,version:1,rows,...(pending?{pending}:{})};
  }
  function afterDropFresh(o,proof){
    return !proof||o.demo===true||(Number.isSafeInteger(o.recordedAt)&&o.recordedAt>proof.at);
  }
  const clean = (raw, defaults, cleanOnboarding) => {
    let x=null,invalid=false;
    if (raw!=null) {
      try { x=JSON.parse(raw); invalid=!object(x); } catch { invalid=true; }
    }
    if (!object(x)) x={};
    const active=commitment(x.activeCommitment),drop=lastDrop(x.lastDrop);
    const state={
      ...(active?{activeCommitment:active}:{}),
      ...((Object.hasOwn(x,'activeCommitment')&&!active)||x.commitmentInvalid===true?{commitmentInvalid:true}:{}),
      ...(drop?{lastDrop:drop}:{}),
      ...(typeof x.tripOnly==='boolean'?{tripOnly:x.tripOnly}:{}),
      ...(normalizeWaitHistory(x.waitHistory)?{waitHistory:normalizeWaitHistory(x.waitHistory)}:{}),
      profile:normalizeProfile(x.profile),
      ...(normalizeDayPlan(x.dayPlan)?{dayPlan:normalizeDayPlan(x.dayPlan)}:{}),
      ...(Object.hasOwn(x,'readiness')?{readiness:normalizeReadiness(x.readiness)}:{}),
      ...(Object.hasOwn(x,'workProfile')?{workProfile:normalizeWorkProfile(x.workProfile)}:{}),
      ...(Object.hasOwn(x,'directoryProfile')?{directoryProfile:normalizeDirectory(x.directoryProfile)}:{}),
      ...(Object.hasOwn(x,'reminders')?{reminders:normalizeReminders(x.reminders)}:{}),
      ...(Object.hasOwn(x,'training')?{training:normalizeTraining(x.training)}:{}),
      ...(Object.hasOwn(x,'discovery')?{discovery:normalizeDiscovery(x.discovery)}:{}),
      ...(Object.hasOwn(x,'activationRecords')?{activationRecords:normalizeActivation(x.activationRecords)}:{}),
      ledger:list(x.ledger,entry,'transaction'),
      ...(Object.hasOwn(x,'recaps')?{recaps:cleanRecaps(x.recaps)}:{}),
      ...(Object.hasOwn(x,'offerReviews')?{offerReviews:reviewHistory(x.offerReviews)}:{}),
      ...(Object.hasOwn(x,'statementMatches')?{statementMatches:cleanStatementMatches(x.statementMatches)}:{}),
      ...(Object.hasOwn(x,'directJobs')?{directJobs:directJobs(x.directJobs)}:{}),
      ...(Array.isArray(x.workAudit)?{workAudit:x.workAudit.slice(-500).filter(r=>date(r?.date)&&['ledger-edit','ledger-remove','statement-unmatch','outcome-correction'].includes(r.kind)&&Number.isSafeInteger(r.count)&&r.count>0&&r.count<=10000).map(r=>({date:r.date,kind:r.kind,count:r.count}))}:{}),
      offers:list(x.offers,offer,'offer'),
      saved:Array.isArray(x.saved)?[...new Set(x.saved.filter(id=>CATALOG_IDS.includes(id)))]:[],
      filter:FILTERS.includes(x.filter)?x.filter:defaults.filter,
      onboarding:cleanOnboarding(x.onboarding),
      ...(Object.hasOwn(x,'shift')?{shift:normalizeShift(x.shift)}:{})
    };
    const repaired=raw!=null && (invalid || Object.entries(x).some(([k,v])=>!Object.hasOwn(state,k)||!same(v,state[k])));
    return {state,repaired};
  };
  const net = entries => entries.reduce((s,r)=>s+(r.kind==='Income'?paise(r):r.kind==='Expense'?-paise(r):0),0)/100;
  const score = r => (Number(r.gross)-Number(r.cost))*60/Math.max(1,Number(r.pickup)+Number(r.duration)+Number(r.wait));
  return Object.freeze({clean,offer,offerPool,entry,ledgerSummary,documentImageHeader,documentQuality,documentExpiry,statementCsv,digestStatement,statementStatus,cleanStatementMatches,reconcileStatement,unmatchStatement,DIRECT_SERVICES:Object.freeze(DIRECT_SERVICES),directJob,directJobs,directUpsert,directNext,directConstraint,directComplete,directPayment,voiceDraft,normalizeDayPlan,dayTarget,actualRecap,unionOnlineMinutes,cleanRecaps,reviewQuote,reviewActual,reviewRecord,reviewHistory,outcomeDraft,outcomeComparison,summarizeOutcomes,commitment,lastDrop,pendingDropWait,waitFromDrop,normalizeWaitHistory,afterDropFresh,normalizeWorkProfile,normalizeDirectory,normalizeReminders,normalizeTraining,normalizeDiscovery,normalizeActivation,normalizeReadiness,normalizeProfile,normalizeShift,normalizeCost,checkShift,istMs,routeCostPaise,rideValue,net,score,ASSETS:Object.freeze(ASSETS),JOBS:Object.freeze(JOBS),WORK_VEHICLES:Object.freeze(WORK_VEHICLES),WORK_LANGS:Object.freeze(WORK_LANGS),WORK_LEVELS:Object.freeze(WORK_LEVELS)});
});
