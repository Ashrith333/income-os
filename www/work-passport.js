'use strict';
((root,factory)=>{const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.IncomePassport=api;})(globalThis,()=>{
 const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
 const FIELDS=['finance','evidence','skills','attendance','corrections'];
 const CORRECTIONS=['ledger-edit','ledger-remove','statement-unmatch','outcome-correction'];
 const cleanAudit=rows=>{const result=[],seen=new Set();for(const r of Array.isArray(rows)?rows.slice(-500):[]){if(!date(r?.date)||!CORRECTIONS.includes(r.kind)||!Number.isSafeInteger(r.count)||r.count<1||r.count>10000)continue;const key=r.date+'|'+r.kind;if(seen.has(key))continue;seen.add(key);result.push({date:r.date,kind:r.kind,count:r.count});}return result;};
 const correction=(rows,kind,day)=>{const out=cleanAudit(rows);if(!CORRECTIONS.includes(kind)||!date(day))return out;let r=out.find(x=>x.date===day&&x.kind===kind);if(r)r.count=Math.min(10000,r.count+1);else out.push({date:day,kind,count:1});return out.slice(-500);};
 function selection(raw,today){
  if(!date(raw?.from)||!date(raw?.to)||!date(today)||raw.from>raw.to||raw.to>today||(Date.parse(raw.to)-Date.parse(raw.from))/86400000>366)return null;
  if(!Array.isArray(raw.fields))return null;const fields=FIELDS.filter(k=>raw.fields.includes(k));if(!fields.length)return null;
  return {from:raw.from,to:raw.to,fields};
 }
 const amount=x=>Math.round(x.amount*100);
 const cleanLabel=value=>typeof value==='string'&&/^[a-zA-Z][a-zA-Z0-9 .()/+-]{0,68}$/.test(value)&&!/[0-9]{4}/.test(value)?value:'Other declared skill (label omitted)';
 function report(state,raw,today){
  const s=selection(raw,today);if(!s)return null;
  const rows=(Array.isArray(state.ledger)?state.ledger:[]).filter(x=>date(x.date)&&x.date>=s.from&&x.date<=s.to&&['Income','Expense'].includes(x.kind)&&Number.isFinite(x.amount)&&x.amount>=0);
  const income=rows.filter(x=>x.kind==='Income'),expenses=rows.filter(x=>x.kind==='Expense'),sum=xs=>xs.reduce((a,r)=>a+amount(r),0);
  const out={title:'Income OS private work passport',period:{from:s.from,to:s.to},selectedFields:s.fields,verification:'Self-reported / user-selected document supported only. No independent verification.'};
  if(s.fields.includes('finance'))out.finance={incomePaise:sum(income),expensePaise:sum(expenses),recordedNetPaise:sum(income)-sum(expenses),records:rows.length};
  if(s.fields.includes('evidence')){
   const matches=Array.isArray(state.statementMatches)?state.statementMatches:[];
   const supported=rows.filter(r=>matches.some(m=>m.ledgerId===r.id&&m.amountPaise===amount(r)&&m.date===r.date&&m.method===r.method&&(m.kind==='expense'?r.kind==='Expense':m.kind==='settlement'&&r.kind==='Income'))).length;
   out.evidence={documentSupported:supported,selfReported:rows.length-supported,independentlyVerified:0,totalRecords:rows.length};
  }
  if(s.fields.includes('skills'))out.skills=(state.workProfile?.skills??[]).slice(0,8).map(x=>({label:cleanLabel(x?.name),level:['learning','working','expert'].includes(x?.level)?x.level:'not stated',status:'self-reported, not certified'}));
  if(s.fields.includes('attendance')){
   const recap=Object.entries(state.recaps??{}).filter(([d])=>date(d)&&d>=s.from&&d<=s.to).map(([,r])=>({a:Date.parse(r.start+':00+05:30'),b:Date.parse(r.end+':00+05:30')})).filter(x=>Number.isFinite(x.a)&&Number.isFinite(x.b)&&x.b>x.a&&x.b-x.a<=86400000);
   out.attendance={reportedShifts:recap.length,elapsedMinutes:recap.reduce((a,r)=>a+Math.floor((r.b-r.a)/60000),0),status:'self-reported recap only; actual attendance unverified'};
  }
  if(s.fields.includes('corrections')){const audit=cleanAudit(state.workAudit).filter(r=>r.date>=s.from&&r.date<=s.to);out.corrections={counts:Object.fromEntries(CORRECTIONS.map(k=>[k,audit.filter(r=>r.kind===k).reduce((a,r)=>a+r.count,0)])),coverage:'Local correction counts since this feature was introduced; prior history unavailable.'};}
  return out;
 }
 const inr=n=>'INR '+(n/100).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
 function lines(r){
  if(!r)return [];
  const a=['Work period: '+r.period.from+' to '+r.period.to,'Private, worker-selected summary. No name, address, source, route, account or identity number.','Not a lender application, official income proof or independently verified credential.'];
  if(r.finance)a.push('FINANCIAL RECORDS (recorded, not verified)','Recorded earnings: '+inr(r.finance.incomePaise),'Recorded expenses: '+inr(r.finance.expensePaise),'Recorded net: '+inr(r.finance.recordedNetPaise),'Records: '+r.finance.records+'; unknown costs may be missing.');
  if(r.evidence)a.push('EVIDENCE COVERAGE','Document-supported records: '+r.evidence.documentSupported+' / '+r.evidence.totalRecords,'Self-reported records: '+r.evidence.selfReported+'; independently verified: 0','Selected CSV evidence is not independent verification.');
  if(r.skills){a.push('DECLARED SKILLS (self-reported)');if(!r.skills.length)a.push('No declared skills selected.');for(const x of r.skills)a.push(x.label+' | '+x.level+' | not certified');}
  if(r.attendance)a.push('ATTENDANCE (self-reported recap)','Shift recaps: '+r.attendance.reportedShifts+'; elapsed minutes: '+r.attendance.elapsedMinutes,'Actual attendance and breaks unverified; absence of recap is not absence of work.');
  if(r.corrections){a.push('LOCAL CORRECTION COUNTS');for(const [k,v] of Object.entries(r.corrections.counts))a.push(k+': '+v);a.push(r.corrections.coverage);}
  a.push('Exported only to your device at your request. Review before sharing.','Downloaded copies cannot be recalled. A separate recipient view can be revoked.');return a;
 }
 // Minimal static A4 PDF using built-in fonts, ASCII safe, xref byte offsets.
 function pdf(r){
  if(!r)return null;
  const esc=v=>String(v).replace(/[^\x20-\x7e]/g,'?').replace(/[\\()]/g,'\\$&');
  const wrapped=[];for(const line of lines(r)){const words=line.split(' ');let part='';for(const word of words){for(const w of word.match(/.{1,52}/g)??[]){if((part+' '+w).trim().length>52&&part){wrapped.push(part);part=w;}else part=(part+' '+w).trim();}}wrapped.push(part);}
  const chunks=[];for(let i=0;i<wrapped.length;i+=34)chunks.push(wrapped.slice(i,i+34));
  const objs=['<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'];
  const ids=[];
  for(let pi=0;pi<chunks.length;pi++){
   const pageId=objs.length+1,streamId=pageId+1;ids.push(pageId);
   const content=['0.02 0.16 0.31 rg 0 744 595 98 re f','1 1 1 rg BT /F2 24 Tf 40 790 Td (Income OS | Private work passport) Tj ET','BT /F1 11 Tf 40 765 Td (Worker-selected | Self-reported | No independent verification) Tj ET','0.02 0.16 0.31 rg'];
   let y=717;
   for(const line of chunks[pi]){const title=/^[A-Z][A-Z ()/-]{5,}$/.test(line);content.push('BT /'+(title?'F2':'F1')+' '+(title?12:10.5)+' Tf 40 '+y+' Td ('+esc(line)+') Tj ET');y-=title?22:18;}
   content.push('0.25 0.34 0.44 rg BT /F1 9 Tf 40 35 Td (Private copy | Page '+(pi+1)+' of '+chunks.length+') Tj ET');
   const stream=content.join('\n')+'\n';
   objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+streamId+' 0 R >>');
   objs.push('<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream');
  }
  objs[1]='<< /Type /Pages /Count '+ids.length+' /Kids ['+ids.map(x=>x+' 0 R').join(' ')+'] >>';
  let text='%PDF-1.4\n';const offsets=[0];for(let i=0;i<objs.length;i++){offsets.push(text.length);text+=(i+1)+' 0 obj\n'+objs[i]+'\nendobj\n';}
  const xref=text.length;text+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
  return new TextEncoder().encode(text);
 }
 return Object.freeze({FIELDS,cleanAudit,correction,selection,report,lines,pdf});
});
