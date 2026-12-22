// Disposable loopback-only SMTP receiver. No forwarding and no real email addresses.
// Recovery messages live in memory and are never printed or saved.
import {createServer} from 'node:net';
import {once} from 'node:events';
export async function startSink(){
 const messages=[],sockets=new Set();
 const server=createServer(socket=>{
  sockets.add(socket);socket.on('close',()=>sockets.delete(socket));socket.on('error',()=>{});
  let buffer='',data=false,body='',recipient='';
  const reply=line=>socket.write(line+'\r\n');
  reply('220 income.local SMTP');
  socket.on('data',chunk=>{
    buffer+=chunk.toString('utf8');if(buffer.length+body.length>250000){socket.destroy();return;}
    let i;while((i=buffer.indexOf('\n'))>=0){
      const line=buffer.slice(0,i).replace(/\r$/,'');buffer=buffer.slice(i+1);
      if(data){
        if(line==='.'){messages.push({recipient,body});if(messages.length>20)messages.shift();data=false;body='';reply('250 accepted locally');}
        else body+=(line.startsWith('..')?line.slice(1):line)+'\n';
        continue;
      }
      if(/^EHLO\b/i.test(line)||/^HELO\b/i.test(line)){reply('250 income.local');continue;}
      if(/^MAIL FROM:/i.test(line)){recipient='';reply('250 ok');continue;}
      if(/^RCPT TO:/i.test(line)){
        const m=line.match(/^RCPT TO:\s*<([a-z0-9._-]+@[a-z0-9.-]+\.invalid)>/i);
        if(!m){reply('550 only .invalid synthetic addresses');continue;}recipient=m[1].toLowerCase();reply('250 ok');continue;
      }
      if(/^DATA$/i.test(line)&&recipient){data=true;body='';reply('354 end with dot');continue;}
      if(/^QUIT$/i.test(line)){reply('221 bye');socket.end();continue;}
      if(/^RSET$/i.test(line)){recipient='';data=false;body='';reply('250 ok');continue;}
      if(/^NOOP$/i.test(line)){reply('250 ok');continue;}
      reply('502 unsupported');
    }
  });
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');
 function tokenFor(email){
  const m=[...messages].reverse().find(x=>x.recipient===email.toLowerCase());
  if(!m)return null;
  const decoded=m.body.replace(/=\r?\n/g,'').replace(/=([0-9a-f]{2})/gi,(_,h)=>String.fromCharCode(parseInt(h,16))).replace(/&amp;/g,'&');
  // Default recovery link contains token=... or token_hash=...; only return to test.
  const a=decoded.match(/[?&]token(?:_hash)?=([A-Za-z0-9_-]{16,256})/);
  if(a)return a[1];
  return null;
 }
 return {port:server.address().port,tokenFor,close:async()=>{for(const s of sockets)s.destroy();await new Promise(resolve=>server.close(resolve));}};
}
