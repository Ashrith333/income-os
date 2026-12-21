#!/usr/bin/env node
// Local, dependency-free work tracker. No connections, credentials, timers or scheduling.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
const filename = name => path.join(dir,name);
const read = name => JSON.parse(fs.readFileSync(filename(name),'utf8'));
const [cmd='next',id,...rest]=process.argv.slice(2);
function demand(ok, msg) { if (!ok) throw Error(msg); }
function validateNote(str) {
  demand(typeof str==='string' && str.trim().length>=8 && str.length<=1200, 'Add a short public-safe explanation or test reference (8–1200 characters).');
  demand(!/(gh[pousr]_|github_pat_|sb_secret_|sbp_|sk_live_|sk-proj-|eyJ[A-Za-z0-9_-]{12}|Bearer\s+[a-z0-9]|postgres(ql)?:\/\/|[?&](token|key|signature)=|password\s*[:=])/i.test(str),'Possible credential detected. Never put secrets in the tracker.');
}
try {
  const {items,version}=read('backlog.json');
  const statePath=filename('progress.json');
  const progress=fs.existsSync(statePath)?read('progress.json'):{version,work:{}};
  const work=progress.work;
  const statuses=['ready','running','blocked','done'];
  const byId=new Map();
  demand(version===1&&progress.version===version&&work&&Array.isArray(items)&&items.length>0,'Invalid file format.');
  for (const [i,t] of items.entries()) {
    demand(/^R\d{2}$/.test(t.id)&&!byId.has(t.id)&&t.id==='R'+String(i+1).padStart(2,'0'),'Missing, duplicate or unordered requirement.');
    demand(/^P[0-3]$/.test(t.priority)&&t.title&&t.build&&t.accept&&Array.isArray(t.dependsOn),'Incomplete record '+t.id);
    demand(t.dependsOn.every(x=>byId.has(x)&&byId.get(x).priority<=t.priority),'Unknown, circular or later dependency for '+t.id);
    byId.set(t.id,t);
  }
  const status = key=>work[key]?.status||'ready';
  const missing = t=>t.dependsOn.filter(x=>status(x)!=='done');
  const ready = ()=>items.filter(t=>status(t.id)==='ready'&&!missing(t).length);
  const line = t=>t.id+' '+t.priority+' · '+t.title;
  for (const [key,p] of Object.entries(work)) {
    demand(byId.has(key)&&statuses.includes(p.status),'Unknown progress row '+key);
    if (p.status==='done'||p.status==='running') demand(!missing(byId.get(key)).length,'Incomplete dependency for '+key);
    if (p.status==='done'||p.status==='blocked') validateNote(p.note);
  }
  if (cmd==='check') {
    console.log('OK.',items.length,'requirements. Dependencies resolve in priority order.');
    for (const priority of ['P0','P1','P2','P3']) {
      const subset=items.filter(t=>t.priority===priority);
      console.log(priority,subset.filter(t=>status(t.id)==='done').length+'/'+subset.length,'done');
    }
  } else if (cmd==='next') {
    for (const t of items.filter(t=>status(t.id)==='running')) console.log('Resume',line(t),work[t.id].note);
    const next=ready();
    if(next.length) console.log('First unclaimed task',line(next[0]),'\n'+next[0].build+'\nTest: '+next[0].accept);
    else console.log('No unclaimed runnable tasks. Review running, blocked and completed entries.');
    console.log('All ready',next.map(t=>t.id).join(', ')||'none');
    for(const t of items.filter(t=>status(t.id)==='blocked')) console.log('Blocked',t.id,work[t.id].note);
  } else if (cmd==='list') {
    for(const t of items) console.log(line(t),status(t.id)==='ready'&&missing(t).length?'waiting for '+missing(t).join(','):status(t.id));
  } else if(cmd==='show') {
    demand(byId.has(id),'Choose a valid requirement ID.');
    console.log(JSON.stringify({...byId.get(id),missing:missing(byId.get(id)),record:work[id]||null},null,2));
  } else {
    demand(['start','note','done','block','unblock','reopen'].includes(cmd),'Commands: check, list, next, show ID, start ID, note ID text, done ID evidence, block ID reason, unblock ID reason, reopen ID reason');
    demand(byId.has(id),'Choose a valid requirement ID.');
    const t=byId.get(id),last=status(id),note=rest.join(' ').trim();
    if(cmd!=='start'||note) validateNote(note);
    let now;
    if(cmd==='start'){demand(last==='ready'&&!missing(t).length,'Task already claimed, finished, blocked, or has incomplete dependencies.');now='running';}
    if(cmd==='note'||cmd==='done'){demand(last==='running','Start the task before adding evidence.');now=cmd==='done'?'done':'running';}
    if(cmd==='block'){demand(['running','ready'].includes(last),'Choose an open task.');now='blocked';}
    if(cmd==='unblock'){demand(last==='blocked','Task is not blocked.');now='ready';}
    if(cmd==='reopen'){
      demand(last==='done','Only completed tasks can be reopened.');
      const active=items.filter(x=>x.dependsOn.includes(id)&&['running','done'].includes(status(x.id)));
      demand(!active.length,'Handle dependent tasks first: '+active.map(x=>x.id).join(', '));
      now='ready';
    }
    work[id]={status:now,note:note||'Implementation in progress',updated:new Date().toISOString()};
    const temp=statePath+'.'+process.pid+'.tmp';
    fs.writeFileSync(temp,JSON.stringify(progress,null,2)+'\n',{mode:0o600,flag:'wx'});
    fs.renameSync(temp,statePath);
    console.log(id,now,'· saved locally. Commit progress.json with your checkpoint.');
  }
} catch(e) { console.error(e.message); process.exitCode=1; }
