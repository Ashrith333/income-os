'use strict';
((root,make)=>{const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else root.IncomeActivation=api;})(globalThis,()=>{
  const STATUSES=['started','submitted','pending','rejected','corrected','approved','first_paid_job'];
  const REASONS=['licence','registration','insurance','permit','identity','vehicle','training','intake','fee','unknown'];
  const NEXT={
    started:['submitted','pending','rejected','approved'],
    submitted:['pending','rejected','approved'],
    pending:['rejected','corrected','approved'],
    rejected:['corrected'],
    corrected:['submitted','pending','rejected','approved'],
    approved:['first_paid_job','rejected'],
    first_paid_job:['approved','rejected']
  };
  const validTime=n=>Number.isSafeInteger(n)&&n>0&&n<8640000000000000;
  function start(now){
    return validTime(now)?{status:'started',reason:null,updatedAt:now,remindOn:'',source:'self-reported'}:null;
  }
  function change(record,status,reason,now,received=false){
    if(!record||record.status===status||!NEXT[record.status]?.includes(status)||!validTime(now)||now<=record.updatedAt)return null;
    if(status==='first_paid_job'&&received!==true)return null;
    if(status==='rejected'&&!REASONS.includes(reason))return null;
    return {...record,status,reason:status==='rejected'?reason:record.reason??null,updatedAt:now,...(status==='first_paid_job'?{remindOn:''}:{}),source:'self-reported'};
  }
  function remind(record,date){
    if(!record||typeof date!=='string'||(date!==''&&(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(Date.parse(date)).toISOString().slice(0,10)!==date)))return null;
    return {...record,remindOn:date,source:'self-reported'};
  }
  const FIX={
    en:{
      title:'Track registration',select:'Provider and role',start:'Start my local tracker',steps:['Read the official guide and confirm city and work type.','Check required papers, correct vehicle use and fees. Do not rent or pay until gaps are resolved.','Use the provider’s own app or official site to submit your information.','Complete applicable training and check the actual response.','Update your local status yourself. Count first paid work only after receiving payment.'],
      status:['Started','Submitted','Pending','Rejected','Corrected','Approved','First paid job'],reasons:['Licence issue','Registration issue','Insurance issue','Permit issue','Identity mismatch','Vehicle not eligible','Training incomplete','Local intake unavailable','Fee or payment query','Reason unknown'],
      fixes:['Verify the licence class, expiry and actual vehicle with the transport authority and provider.','Check the vehicle registration and owner/authorized-use papers.','Ask the insurer whether the exact commercial use is covered; do not rely on rental alone.','Check the current permit and its conditions with the transport authority.','Correct name or document discrepancies only inside the official provider process.','Confirm category, age, permitted use and any rental restrictions before committing money.','Complete the required provider course or assessment; keep your own completion record.','Check whether that city and role have reopened; explore no-vehicle alternatives.','Check the fee breakdown and receipt in the official app; do not pay a third-party intermediary.','Read the exact rejection reason in the official app and obtain clarification there.'],
      update:'Update status',reason:'Rejection reason',self:'Self-reported only; not provider verified',paid:'I received payment for completed work',reminder:'Follow-up date (in-app only)',saveReminder:'Save follow-up',remove:'Remove tracker',due:'Follow-up due',empty:'Not started here',official:'Official information',notice:'This stays on your device. No password, OTP, document upload, automatic signup or external reminder.'
    },
    kn:{title:'ನೋಂದಣಿ ಸ್ಥಿತಿ',select:'ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ಮತ್ತು ಕೆಲಸ',start:'ಸ್ಥಳೀಯ ಟ್ರ್ಯಾಕರ್ ಆರಂಭಿಸಿ',steps:['ಅಧಿಕೃತ ಮಾರ್ಗದರ್ಶಿ ನೋಡಿ; ನಗರ ಮತ್ತು ಕೆಲಸದ ವಿಧ ಖಚಿತಪಡಿಸಿ.','ಅಗತ್ಯ ದಾಖಲೆ, ವಾಹನ ಬಳಕೆ, ಶುಲ್ಕ ಪರಿಶೀಲಿಸಿ; ಸಮಸ್ಯೆ ಬಗೆಹರಿಯುವವರೆಗೆ ಹಣ ಕೊಡಬೇಡಿ.','ಅಧಿಕೃತ ಆ್ಯಪ್ ಅಥವಾ ವೆಬ್‌ಸೈಟ್‌ನಲ್ಲಿ ಮಾಹಿತಿ ಸಲ್ಲಿಸಿ.','ಅಗತ್ಯ ತರಬೇತಿ ಪೂರ್ಣಗೊಳಿಸಿ ಮತ್ತು ಉತ್ತರ ಪರಿಶೀಲಿಸಿ.','ಸ್ಥಿತಿಯನ್ನು ನೀವೇ ನವೀಕರಿಸಿ. ಪಾವತಿ ಬಂದ ಬಳಿಕ ಮಾತ್ರ ಮೊದಲ ಆದಾಯ ಎಂದು ದಾಖಲಿಸಿ.'],status:['ಆರಂಭ','ಸಲ್ಲಿಸಲಾಗಿದೆ','ಬಾಕಿ','ತಿರಸ್ಕರಿಸಲಾಗಿದೆ','ಸರಿಪಡಿಸಲಾಗಿದೆ','ಅನುಮೋದಿತ','ಮೊದಲ ಪಾವತಿ ಕೆಲಸ'],reasons:['ಪರವಾನಗಿ ಸಮಸ್ಯೆ','ನೋಂದಣಿ ಸಮಸ್ಯೆ','ವಿಮೆ ಸಮಸ್ಯೆ','ಪರ್ಮಿಟ್ ಸಮಸ್ಯೆ','ಗುರುತಿನ ಮಾಹಿತಿ ಹೊಂದಿಕೆಯಾಗಿಲ್ಲ','ವಾಹನ ಅರ್ಹವಲ್ಲ','ತರಬೇತಿ ಅಪೂರ್ಣ','ಸ್ಥಳೀಯ ಪ್ರವೇಶವಿಲ್ಲ','ಶುಲ್ಕ ಪ್ರಶ್ನೆ','ಕಾರಣ ತಿಳಿದಿಲ್ಲ'],fixes:['ಸಾರಿಗೆ ಪ್ರಾಧಿಕಾರ ಮತ್ತು ಆ್ಯಪ್‌ನಲ್ಲಿ ಪರವಾನಗಿ ವರ್ಗ ಮತ್ತು ಮಾನ್ಯತೆ ಪರಿಶೀಲಿಸಿ.','ವಾಹನ ನೋಂದಣಿ ಹಾಗೂ ಬಳಕೆಯ ಅನುಮತಿ ಪರಿಶೀಲಿಸಿ.','ವಿಮೆ ವಾಣಿಜ್ಯ ಬಳಕೆಯನ್ನು ಒಳಗೊಂಡಿದೆಯೇ ಎಂದು ಖಚಿತಪಡಿಸಿ.','ಪರ್ಮಿಟ್ ಮತ್ತು ಸ್ಥಳೀಯ ಷರತ್ತುಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.','ಹೆಸರು ಅಥವಾ ದಾಖಲೆ ದೋಷವನ್ನು ಅಧಿಕೃತ ಪ್ರಕ್ರಿಯೆಯಲ್ಲೇ ಸರಿಪಡಿಸಿ.','ಹಣ ಕೊಡುವ ಮೊದಲು ವಾಹನ ವರ್ಗ ಮತ್ತು ಬಳಕೆಯನ್ನು ಖಚಿತಪಡಿಸಿ.','ಅಗತ್ಯ ತರಬೇತಿ ಪೂರ್ಣಗೊಳಿಸಿ.','ಸ್ಥಳೀಯ ನೋಂದಣಿ ಮತ್ತೆ ತೆರೆಯುವುದನ್ನು ಪರಿಶೀಲಿಸಿ.','ಅಧಿಕೃತ ಆ್ಯಪ್‌ನಲ್ಲಿ ಶುಲ್ಕ ಮತ್ತು ರಸೀದಿ ಪರಿಶೀಲಿಸಿ.','ಅಧಿಕೃತ ಆ್ಯಪ್‌ನಲ್ಲಿ ನಿರಾಕರಣೆಯ ಕಾರಣ ತಿಳಿಯಿರಿ.'],update:'ಸ್ಥಿತಿ ನವೀಕರಿಸಿ',reason:'ತಿರಸ್ಕಾರದ ಕಾರಣ',self:'ಸ್ವಯಂ ತಿಳಿಸಿದ ಮಾಹಿತಿ; ಪರಿಶೀಲಿಸಿಲ್ಲ',paid:'ಪೂರ್ಣಗೊಂಡ ಕೆಲಸಕ್ಕೆ ಪಾವತಿ ಬಂದಿದೆ',reminder:'ಮುಂದಿನ ಪರಿಶೀಲನೆ ದಿನ (ಆ್ಯಪ್‌ನಲ್ಲಿ ಮಾತ್ರ)',saveReminder:'ದಿನ ಉಳಿಸಿ',remove:'ಟ್ರ್ಯಾಕರ್ ಅಳಿಸಿ',due:'ಪರಿಶೀಲನೆ ಬಾಕಿ',empty:'ಇಲ್ಲಿ ಆರಂಭಿಸಿಲ್ಲ',official:'ಅಧಿಕೃತ ಮಾಹಿತಿ',notice:'ಇದು ಈ ಸಾಧನದಲ್ಲಿ ಮಾತ್ರ. ಪಾಸ್‌ವರ್ಡ್, OTP ಅಥವಾ ದಾಖಲೆ ಅಪ್‌ಲೋಡ್ ಇಲ್ಲ. ಕರಡು ಅನುವಾದ.'},
    hi:{title:'पंजीकरण ट्रैकर',select:'प्लेटफ़ॉर्म और काम',start:'स्थानीय ट्रैकर शुरू करें',steps:['आधिकारिक गाइड देखें; शहर और काम का प्रकार पुष्टि करें।','ज़रूरी दस्तावेज़, वाहन उपयोग और शुल्क जाँचें; कमी दूर होने से पहले पैसे न दें।','जानकारी केवल आधिकारिक ऐप या साइट में जमा करें।','आवश्यक प्रशिक्षण पूरा करके वास्तविक जवाब जाँचें।','स्थानीय स्थिति खुद अपडेट करें। भुगतान मिलने पर ही पहला भुगतान दर्ज करें।'],status:['शुरू','जमा किया','लंबित','अस्वीकृत','सुधारा','स्वीकृत','पहला भुगतान वाला काम'],reasons:['लाइसेंस की समस्या','पंजीकरण की समस्या','बीमा की समस्या','परमिट की समस्या','पहचान में अंतर','वाहन योग्य नहीं','प्रशिक्षण अधूरा','स्थानीय पंजीकरण बंद','शुल्क संबंधी प्रश्न','कारण अज्ञात'],fixes:['परिवहन प्राधिकरण और प्रदाता से लाइसेंस श्रेणी और अवधि जाँचें।','वाहन पंजीकरण और उपयोग की अनुमति जाँचें।','बीमा में सही व्यावसायिक उपयोग की पुष्टि करें।','स्थानीय परमिट और उसकी शर्तें जाँचें।','नाम/दस्तावेज़ में अंतर केवल आधिकारिक प्रक्रिया में सुधारें।','भुगतान से पहले वाहन की श्रेणी और उपयोग की पुष्टि करें।','आवश्यक प्रशिक्षण पूरा करें।','स्थानीय पंजीकरण फिर खुला है या नहीं, देखें।','आधिकारिक ऐप में शुल्क और रसीद जाँचें।','आधिकारिक ऐप में अस्वीकृति का वास्तविक कारण पूछें।'],update:'स्थिति अपडेट करें',reason:'अस्वीकृति का कारण',self:'स्वयं दी जानकारी; प्रदाता ने सत्यापित नहीं किया',paid:'पूरे किए काम का भुगतान मिल गया',reminder:'अगली जाँच की तारीख (केवल ऐप में)',saveReminder:'तारीख सहेजें',remove:'ट्रैकर हटाएँ',due:'अगली जाँच बाकी',empty:'यहाँ शुरू नहीं हुआ',official:'आधिकारिक जानकारी',notice:'डेटा केवल इस डिवाइस पर है। पासवर्ड, OTP या दस्तावेज़ अपलोड नहीं। प्रारूप अनुवाद।'},
    te:{title:'నమోదు స్థితి',select:'ప్లాట్‌ఫారమ్ మరియు పని',start:'స్థానిక ట్రాకర్ ప్రారంభించండి',steps:['అధికారిక గైడ్ చూసి నగరం, పని రకం నిర్ధారించండి.','అవసరమైన పత్రాలు, వాహన వినియోగం, రుసుము చూడండి; లోపాలు పరిష్కరించే వరకు చెల్లించవద్దు.','అధికారిక యాప్ లేదా సైట్‌లో మాత్రమే సమాచారం సమర్పించండి.','అవసరమైన శిక్షణ పూర్తి చేసి అసలు సమాధానం చూడండి.','స్థితిని మీరే నవీకరించండి. చెల్లింపు వచ్చిన తర్వాత మొదటి ఆదాయాన్ని నమోదు చేయండి.'],status:['ప్రారంభం','సమర్పించారు','పెండింగ్','తిరస్కరించారు','సరిచేశారు','ఆమోదం','మొదటి చెల్లింపు పని'],reasons:['లైసెన్స్ సమస్య','నమోదు సమస్య','బీమా సమస్య','పర్మిట్ సమస్య','గుర్తింపు సరిపోలలేదు','వాహనం అర్హత లేదు','శిక్షణ అసంపూర్ణం','స్థానిక నమోదు లేదు','రుసుము ప్రశ్న','కారణం తెలియదు'],fixes:['రవాణా అధికారితో లైసెన్స్ తరగతి మరియు గడువు తనిఖీ చేయండి.','వాహన నమోదు మరియు వినియోగ అనుమతి చూడండి.','బీమా వాణిజ్య వినియోగాన్ని కవర్ చేస్తుందో నిర్ధారించండి.','స్థానిక పర్మిట్ నిబంధనలను తనిఖీ చేయండి.','పేరు లేదా పత్రంలో తేడాను అధికారిక ప్రక్రియలో సరిచేయండి.','చెల్లించే ముందు వాహన తరగతి మరియు అనుమతి నిర్ధారించండి.','అవసరమైన శిక్షణ పూర్తి చేయండి.','స్థానిక నమోదు మళ్లీ తెరిచిందో చూడండి.','అధికారిక యాప్‌లో రుసుము, రసీదు చూడండి.','అధికారిక యాప్‌లో తిరస్కరణ కారణం తెలుసుకోండి.'],update:'స్థితి నవీకరించండి',reason:'తిరస్కరణ కారణం',self:'స్వయంగా తెలిపిన సమాచారం; నిర్ధారించలేదు',paid:'పూర్తయిన పనికి చెల్లింపు అందింది',reminder:'తదుపరి తనిఖీ తేదీ (యాప్‌లో మాత్రమే)',saveReminder:'తేదీ సేవ్ చేయండి',remove:'ట్రాకర్ తొలగించండి',due:'తదుపరి తనిఖీ బాకీ',empty:'ఇక్కడ ప్రారంభించలేదు',official:'అధికారిక సమాచారం',notice:'ఇది ఈ పరికరంలో మాత్రమే. పాస్‌వర్డ్, OTP లేదా పత్రాల అప్‌లోడ్ లేదు. ముసాయిదా అనువాదం.'}
  };
  const REMINDER_KINDS=['search','checkin','pathway','document','callback','application'];
  const validDateTime=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(v)&&Number.isFinite(Date.parse(v+':00+05:30'))&&new Date(Date.parse(v+':00+05:30')+19800000).toISOString().slice(0,16)===v;
  const validClock=v=>typeof v==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v);
  const clockMinute=v=>Number(v.slice(0,2))*60+Number(v.slice(3));
  const localDate=ms=>new Date(ms+19800000).toISOString().slice(0,10);
  const localClock=ms=>new Date(ms+19800000).toISOString().slice(11,16);
  const reminderKey=(kind,target)=>kind+':'+target.trim().toLowerCase().replace(/\s+/g,' ');
  function cleanReminders(raw){
    const r=raw&&typeof raw==='object'?raw:{},map=new Map();
    for(const x of Array.isArray(r.rows)?r.rows.slice(0,100):[]){
      if(!x||!REMINDER_KINDS.includes(x.kind)||typeof x.target!=='string'||!x.target.trim()||x.target.length>80||!validDateTime(x.at)||!validTime(x.updatedAt)||typeof x.completed!=='boolean')continue;
      const key=reminderKey(x.kind,x.target);
      const old=map.get(key);
      if(old&&(old.updatedAt>x.updatedAt||old.updatedAt===x.updatedAt&&(old.completed||!x.completed)))continue;
      map.set(key,{key,kind:x.kind,target:x.target.trim(),at:x.at,updatedAt:x.updatedAt,completed:x.completed});
    }
    // First normalize then keep the most recent row per logical key, not a retry.
    return {quietFrom:validClock(r.quietFrom)?r.quietFrom:'22:00',quietUntil:validClock(r.quietUntil)?r.quietUntil:'08:00',rows:[...map.values()],
      reviewedDate:typeof r.reviewedDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.reviewedDate)?r.reviewedDate:'',reviewedKeys:Array.isArray(r.reviewedKeys)?[...new Set(r.reviewedKeys.filter(k=>typeof k==='string'&&k.length<=100))].slice(0,3):[]};
  }
  function upsertReminder(raw,input,now){
    const r=cleanReminders(raw);
    if(!input||!REMINDER_KINDS.includes(input.kind)||typeof input.target!=='string'||!input.target.trim()||input.target.length>80||!validDateTime(input.at)||!validTime(now))return null;
    const key=reminderKey(input.kind,input.target),old=r.rows.find(x=>x.key===key);
    if(old&&now<=old.updatedAt)return null;
    if(!old&&r.rows.length>=100)return null;
    // Scheduling again is an explicit user action. Completion is otherwise sticky.
    const row={key,kind:input.kind,target:input.target.trim(),at:input.at,updatedAt:now,completed:false};
    r.rows=r.rows.filter(x=>x.key!==key).concat(row);return r;
  }
  function completeReminder(raw,key,now){
    const r=cleanReminders(raw),row=r.rows.find(x=>x.key===key);
    if(!row||row.completed||!validTime(now)||now<=row.updatedAt)return null;
    row.completed=true;row.updatedAt=now;return r;
  }
  function quiet(raw,from,until){
    if(!validClock(from)||!validClock(until))return null;
    return {...cleanReminders(raw),quietFrom:from,quietUntil:until};
  }
  function due(raw,now,context={}){
    const r=cleanReminders(raw);
    if(!validTime(now))return {rows:[],reason:'Clock unavailable'};
    if(context.working===true||context.activeCommitment===true)return {rows:[],reason:'Paused during work'};
    const minute=clockMinute(localClock(now)),from=clockMinute(r.quietFrom),until=clockMinute(r.quietUntil);
    if(from!==until&&(from<until?minute>=from&&minute<until:minute>=from||minute<until))return {rows:[],reason:'Quiet hours'};
    const date=localDate(now),seen=r.reviewedDate===date?r.reviewedKeys:[];
    const rows=r.rows.filter(x=>!x.completed&&!seen.includes(x.key)&&Date.parse(x.at+':00+05:30')<=now).sort((a,b)=>a.at.localeCompare(b.at)||a.key.localeCompare(b.key));
    return {rows:rows.slice(0,Math.max(0,3-seen.length)),reason:seen.length>=3?'Daily review limit':'',extra:Math.max(0,rows.length-Math.max(0,3-seen.length))};
  }
  function review(raw,key,now,context){
    const r=cleanReminders(raw);
    if(!due(r,now,context).rows.some(x=>x.key===key))return null;
    const date=localDate(now);
    return {...r,reviewedDate:date,reviewedKeys:(r.reviewedDate===date?r.reviewedKeys:[]).concat(key)};
  }
  function evidence(record,index,count,now){
    if(!record||!Number.isInteger(index)||index<0||index>=count||!validTime(now)||now<=record.updatedAt)return null;
    return {...record,evidenceIndex:index,updatedAt:now,source:'self-reported'};
  }
  return Object.freeze({reminderKinds:Object.freeze(REMINDER_KINDS),cleanReminders,upsertReminder,completeReminder,quiet,due,review,evidence,statuses:Object.freeze(STATUSES),reasons:Object.freeze(REASONS),next:r=>[...(NEXT[r?.status]??[])],start,change,remind,copy:lang=>FIX[lang]??FIX.en});
});
