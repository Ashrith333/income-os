'use strict';
const vm = require('node:vm');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const origin = 'https://example.test/income/';
const grouped = new Map();
const ownPrefix = 'income-os-public-shell:' + origin + ':';
const handlers = new Map();
const fetches = [];
let forbidIndex = false;
const headers = (v={}) => ({get:k=>v[k],has:k=>Object.hasOwn(v,k)});
const caches = {
  async open(key) {
    if (!grouped.has(key)) grouped.set(key,new Map());
    const map=grouped.get(key);
    return {put:async (k,v)=>map.set(k,v),match:async k=>map.get(k)};
  },
  keys:async()=>[...grouped.keys()],
  delete:async k=>grouped.delete(k)
};
const self={registration:{scope:origin},clients:{claim:async()=>{}},addEventListener:(k,v)=>handlers.set(k,v)};
const fetch=async (url, options)=>{
  fetches.push({url,options});
  return {ok:true,redirected:false,url,headers:headers(forbidIndex && url.endsWith('/index.html') ? {'cache-control':'private, no-store'} : {})};
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../www/sw.js'),'utf8'),{self,caches,fetch,URL});
const wait = async event => {let done;handlers.get(event)({waitUntil:x=>done=x});return done;};
const req = (suffix,opts={})=>{
  let handled;
  const {method='GET',...h}=opts;
  handlers.get('fetch')({request:{method,url:new URL(suffix,origin).href,headers:headers(h)},respondWith:x=>handled=x});
  return handled;
};
(async()=>{
  forbidIndex=true;
  await assert.rejects(wait('install'),/not cacheable/);
  assert.equal(grouped.size,0);
  forbidIndex=false;
  await wait('install');
  const mark=fetches.length;
  assert.ok(fetches.every(x=>x.options.credentials==='omit' && x.options.redirect==='error'));
  assert.equal(grouped.get(ownPrefix+'50').size,17);
  assert.equal((await req('index.html')).url,origin+'index.html');
  for (const [name, opts] of [['account',{}],['api/me',{}],['icon-192.png?token=example',{}],['index.html',{authorization:'synthetic'}],['index.html',{range:'bytes=0-5'}],['index.html',{method:'POST'}],['/other/index.html',{}]]) {
    assert.equal(req(name,opts),undefined,name);
  }
  assert.equal(fetches.length,mark);
  for (const k of ['unrelated','income-os-shell-v2',ownPrefix+'2',ownPrefix+'30',ownPrefix+'31',ownPrefix+'32',ownPrefix+'33',ownPrefix+'34',ownPrefix+'35','income-os-public-shell:https://example.test/other/:3']) await caches.open(k);
  await wait('activate');
  assert.deepEqual([...grouped.keys()], [ownPrefix+'50','unrelated','income-os-public-shell:https://example.test/other/:3']);
  console.log('PASS: exact public asset cache, private/signed requests bypass, unrelated caches preserved');
})().catch(e=>{console.error(e);process.exitCode=1;});
