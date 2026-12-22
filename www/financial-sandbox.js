'use strict';
((root,make)=>{const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else root.IncomeFinanceSandbox=api;})(globalThis,()=>{
 // All entities, terms, period and evidence here are invented. This module
 // deliberately has no network, persistence, identity/ledger access or live-mode switch.
 const RELEASE_ENABLED=false;
 const RECIPIENTS=Object.freeze([
  Object.freeze({id:'lender-a',kind:'credit',name:'Fictional Lender A',purpose:'Illustrate voluntary income-evidence review',fee:'Example upfront fee disclosed separately',terms:'Example fixed installment; annualized cost and total repayment must be disclosed',redress:'Example written correction and grievance route'}),
  Object.freeze({id:'lender-b',kind:'credit',name:'Fictional Lender B',purpose:'Illustrate voluntary income-evidence review',fee:'Example no upfront fee; other charges may exist',terms:'Example variable installment; total repayment and changes must be disclosed',redress:'Example written correction and grievance route'}),
  Object.freeze({id:'insurer-a',kind:'insurance',name:'Fictional Insurer A',purpose:'Illustrate voluntary request for information about cover',fee:'Example premium must be disclosed',terms:'Example exclusions, waiting period and claim terms require review',redress:'Example written correction and grievance route'}),
  Object.freeze({id:'insurer-b',kind:'insurance',name:'Fictional Insurer B',purpose:'Illustrate voluntary request for information about cover',fee:'Example premium and optional add-ons disclosed separately',terms:'Example coverage limits, exclusions and claim terms require review',redress:'Example written correction and grievance route'})
 ]);
 const GRIEVANCES=['wrong-evidence','unexpected-fee','consent-or-withdrawal','terms-unclear','other'];
 const SAMPLE=Object.freeze({period:'Fictional 30-day example',recordedNetPaise:1800000,recordCount:12,verification:'Fabricated example; not proof of income'});
 const SAMPLE_CORRECTED=Object.freeze({...SAMPLE,recordedNetPaise:1750000,recordCount:11});
 const recipient=id=>RECIPIENTS.find(x=>x.id===id)??null;
 const compare=kind=>RECIPIENTS.filter(x=>x.kind===kind).map(x=>({...x}));
 const fresh=()=>({enabled:false,kind:'credit',revision:0,draft:null,receipt:null,grievance:null,notice:''});
 const start=(state,confirmed)=>confirmed===true?{...fresh(),enabled:true}:fresh();
 const validTime=n=>Number.isSafeInteger(n)&&n>=0;
 function expire(state,now){
  if(!state?.enabled)return fresh();
  if(state.receipt&&(!validTime(now)||now<state.receipt.grantedAt||now>=state.receipt.expiresAt))return {...state,draft:null,receipt:null,notice:'Fictional consent expired. No recipient access.'};
  return state;
 }
 function draft(state,id,includeEvidence,hours,now){
  const s=expire(state,now),r=recipient(id);
  if(!s.enabled||s.receipt||!r||r.kind!==s.kind||typeof includeEvidence!=='boolean'||![1,6,24].includes(hours)||!validTime(now))return {...s,draft:null,notice:'Choose a valid fictional recipient and expiry.'};
  return {...s,notice:'Review only; nothing shared.',draft:{recipientId:r.id,purpose:r.purpose,revision:s.revision,includeEvidence,fields:includeEvidence?['period','recordedNetPaise','recordCount','verification']:[],hours,createdAt:now}};
 }
 function grant(state,confirmed,now){
  const s=expire(state,now),d=s.draft;
  if(!s.enabled||s.receipt||!d||confirmed!==true||d.revision!==s.revision||!validTime(now)||now<d.createdAt||now-d.createdAt>300000)return {...s,draft:null,notice:'No fictional consent granted.'};
  return {...s,draft:null,receipt:{recipientId:d.recipientId,purpose:d.purpose,includeEvidence:d.includeEvidence,fields:d.fields.slice(),revision:s.revision,grantedAt:now,expiresAt:now+d.hours*3600000},notice:'Fictional consent recorded in this screen only. No data sent.'};
 }
 function view(state,id,now){
  const s=expire(state,now),r=s.receipt;
  if(!r||r.recipientId!==id||r.revision!==s.revision)return null;
  return {recipient:recipient(id).name,purpose:r.purpose,expiresAt:r.expiresAt,evidence:r.includeEvidence?{...(s.revision?SAMPLE_CORRECTED:SAMPLE)}:null,fictional:true};
 }
 function withdraw(state,confirmed){
  return confirmed===true&&state.enabled?{...state,draft:null,receipt:null,notice:'Fictional consent withdrawn; recipient view cleared.'}:state;
 }
 function correct(state,confirmed){
  return confirmed===true&&state.enabled?{...state,revision:1,receipt:null,draft:null,notice:'Invented example corrected. Prior consent cleared; review again if desired.'}:state;
 }
 function grievance(state,reason,confirmed){
  return state.enabled&&GRIEVANCES.includes(reason)&&confirmed===true?{...state,grievance:{reason,status:'Local practice draft only; not sent'},notice:'Practice grievance created. No recipient contacted.'}:state;
 }
 function changeKind(state,kind){
  return state.enabled&&['credit','insurance'].includes(kind)&&state.kind!==kind?{...state,kind,draft:null,receipt:null,grievance:null,notice:'Previous fictional scope cleared.'}:state;
 }
 return Object.freeze({RELEASE_ENABLED,RECIPIENTS,GRIEVANCES,compare,fresh,start,expire,draft,grant,view,withdraw,correct,grievance,changeKind});
});
