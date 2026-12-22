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
  const paymentMethods=['Cash','UPI','Pending','Unknown'];
  const entry = (r,id) => {
    const source=required(r.source,75), amount=number(r.amount,0.01,1000000);
    if(source===null||amount===null||Math.abs(amount*100-Math.round(amount*100))>1e-6||!date(r.date)||!['Income','Expense','Payout'].includes(r.kind))return null;
    const method=paymentMethods.includes(r.method)?r.method:null;
    if(r.kind==='Payout'&&(!['Cash','UPI'].includes(method)||!required(r.parent,128)))return null;
    return {id,kind:r.kind,amount,source,date:r.date,...(method?{method}:{}),...(r.kind==='Payout'?{parent:r.parent}:{})};
  };
  const paise=r=>Math.round(r.amount*100);
  function ledgerSummary(rows,workDate){
    const dayRows=rows.filter(r=>r.date===workDate),settled=new Map(),invalid=[];
    let incoming=0,cash=0,upi=0,unknown=0,unpaid=0;
    for(const r of rows.filter(r=>r.kind==='Payout')){
      const parent=rows.find(x=>x.id===r.parent&&x.kind==='Income'&&x.method==='Pending');
      const prior=settled.get(r.parent)||0;
      if(!parent||r.date<parent.date||prior+paise(r)>paise(parent)){invalid.push(r.id);continue;}
      settled.set(r.parent,prior+paise(r));
      if(r.date===workDate){incoming+=paise(r);if(r.method==='Cash')cash+=paise(r);else upi+=paise(r);}
    }
    for(const r of dayRows){
      if(r.kind==='Payout')continue;
      const sign=r.kind==='Income'?1:-1;
      if(r.method==='Cash'){cash+=sign*paise(r);incoming+=sign*paise(r);}
      else if(r.method==='UPI'){upi+=sign*paise(r);incoming+=sign*paise(r);}
      else if(r.method==='Pending'&&r.kind==='Expense')unpaid+=paise(r);
      else if(r.method!=='Pending')unknown++;
    }
    const pending=rows.filter(r=>r.kind==='Income'&&r.method==='Pending').map(r=>({...r,remainingPaise:paise(r)-(settled.get(r.id)||0)})).filter(r=>r.remainingPaise>0);
    const earned=dayRows.filter(r=>r.kind==='Income').reduce((a,r)=>a+paise(r),0);
    const expenses=dayRows.filter(r=>r.kind==='Expense').reduce((a,r)=>a+paise(r),0);
    return {earned,expenses,net:earned-expenses,incoming,cash,upi,unknown,unpaid,invalid,pending,pendingPaise:pending.reduce((a,r)=>a+r.remainingPaise,0)};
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
  return Object.freeze({clean,offer,offerPool,entry,ledgerSummary,voiceDraft,normalizeDayPlan,dayTarget,actualRecap,unionOnlineMinutes,cleanRecaps,reviewQuote,reviewActual,reviewRecord,reviewHistory,outcomeDraft,outcomeComparison,summarizeOutcomes,commitment,lastDrop,pendingDropWait,waitFromDrop,normalizeWaitHistory,afterDropFresh,normalizeWorkProfile,normalizeDirectory,normalizeReminders,normalizeTraining,normalizeDiscovery,normalizeActivation,normalizeReadiness,normalizeProfile,normalizeShift,normalizeCost,checkShift,istMs,routeCostPaise,rideValue,net,score,ASSETS:Object.freeze(ASSETS),JOBS:Object.freeze(JOBS),WORK_VEHICLES:Object.freeze(WORK_VEHICLES),WORK_LANGS:Object.freeze(WORK_LANGS),WORK_LEVELS:Object.freeze(WORK_LEVELS)});
});
