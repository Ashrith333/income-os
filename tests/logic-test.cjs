const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../www/index.html'),'utf8');
const code=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const elems={},listeners={},storage=new Map();
const element=id=>elems[id] ||= {innerHTML:'',textContent:'',classList:{add(){},remove(){}}};
const ctx=vm.createContext({console,structuredClone,Intl,Date,Math,crypto:globalThis.crypto,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},window:{scrollTo(){},addEventListener(){}},document:{getElementById:element,addEventListener:(k,v)=>listeners[k]=v},navigator:{},location:{protocol:'file:'},setTimeout:()=>0,clearTimeout(){},FormData:class {constructor(form){this.data=form.data} [Symbol.iterator](){return Object.entries(this.data)[Symbol.iterator]()} }});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../www/core.js'),'utf8'),ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../www/offer-events.js'),'utf8'),ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../www/ride-economics.js'),'utf8'),ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../www/decisions.js'),'utf8'),ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../www/work-readiness.js'),'utf8'),ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../www/eligibility-directory.js'),'utf8'),ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../www/activation.js'),'utf8'),ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../www/dev-account.js'),'utf8'),ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../www/pilot-measurement.js'),'utf8'),ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../www/income-growth.js'),'utf8'),ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../www/work-passport.js'),'utf8'),ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../www/financial-sandbox.js'),'utf8'),ctx);
vm.runInContext(code,ctx);
const evaluate=s=>vm.runInContext(s,ctx);
assert.match(element('content').innerHTML,/Make every hour count/);
assert.equal(evaluate('score(demo[1])'),300);
assert.equal(Math.round(evaluate('score(demo[0])')),163);
assert.equal(evaluate('score({gross:0,cost:50,pickup:0,duration:30,wait:0})'),-100);
const form=(id,data)=>listeners.submit({target:{id,data},preventDefault(){}});
form('profileForm',{name:'Ravi',city:'Bengaluru',skills:'AC repair, driving',asset:'Passenger auto',target:'39000',days:'26',hours:'8'});
evaluate("go('today')");assert.match(element('content').innerHTML,/Hello, Ravi/);assert.match(element('content').innerHTML,/1,500/);
evaluate("go('discover');state.filter='Gig platforms';render()");assert.match(element('content').innerHTML,/Ride-hailing platforms/);assert.doesNotMatch(element('content').innerHTML,/National Career Service/);
evaluate("go('compare');state.offers=demo.map(x=>({...x,id:id(),demo:true}));render()");assert.match(element('content').innerHTML,/Highest estimated net\/hour[\s\S]*?Example B[\s\S]*?₹300/);assert.match(element('content').innerHTML,/30 min total/);
form('offerForm',{platform:'Manual service',gross:'500',cost:'100',pickup:'5',duration:'30',wait:'5'});assert.match(element('content').innerHTML,/Highest estimated net\/hour[\s\S]*?Manual service[\s\S]*?₹600/);
evaluate("go('earn')");
form('ledgerForm',{kind:'Income',amount:'500',source:'Repair',date:evaluate('day()')});form('ledgerForm',{kind:'Expense',amount:'100',source:'Fuel',date:evaluate('day()')});assert.equal(evaluate('net(state.ledger)'),400);assert.match(element('content').innerHTML,/₹400/);
assert.equal(JSON.parse(storage.get('income-os-v0.1')).ledger.length,2);
evaluate("go('agent')");assert.match(element('content').innerHTML,/Browser \/ iOS mode/);assert.doesNotMatch(element('content').innerHTML,/id="openSettings"/);
assert.equal(evaluate('esc("<x>")'),'&lt;x&gt;');
console.log('PASS: profile and target, discovery filters, synthetic and manual ranking, ledger, local persistence, web fallback, HTML escaping');
(async()=>{
  const requests=[];
  ctx.window.Capacitor={
    isNativePlatform:()=>true,getPlatform:()=>'android',
    Plugins:{IncomeAgent:{
      setEnabled:async input=>requests.push(JSON.parse(JSON.stringify(input))),
      getStatus:async()=>({enabled:false,granted:false,count:0,requiredConsentVersion:2})
    }}
  };
  await listeners.change({target:{id:'agentConsent',checked:true}});
  await listeners.change({target:{id:'agentConsent',checked:false}});
  assert.deepEqual(requests,[{enabled:true,consentVersion:2},{enabled:false,consentVersion:2}]);
  console.log('PASS: synthetic native bridge sends explicit consent version on opt-in and opt-out');
})().catch(e=>{console.error(e);process.exitCode=1});
