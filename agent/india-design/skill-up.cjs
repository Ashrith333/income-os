'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
try{let p=await b.newPage({viewport:{width:320,height:800}}),errs=[],external=[];p.on('pageerror',e=>errs.push(e.message));p.on('request',r=>{if(r.url().startsWith('http'))external.push(r.url())});
await p.setContent(require('./build.cjs')());
let nav=async n=>p.locator('nav [data-do='+n+']').click(), val=()=>p.innerText('#calcResult');
for(let l of ['en','kn','te','hi']){
 await p.selectOption('#lang',l);await nav('skills');
 for(let i of [1,2,3,0]){
 await p.locator('[data-do=skill'+i+']').click();
 assert.ok((await p.locator('.check').count())>=3);
 await p.check('[data-item="'+i+'-0"]');assert(await p.isChecked('[data-item="'+i+'-0"]'));
 await p.uncheck('[data-item="'+i+'-0"]');
 if(i!==0)await nav('skills')
 }
 await p.click('#editCosts summary');assert.match(await val(),/100/);
 await p.fill('#lost','2');assert.match(await val(),/106/);assert.match(await val(),/₹6,360/);
 await p.fill('#newRate',({en:'250',kn:'೨೫೦',hi:'२५०',te:'౨౫౦'})[l]);assert.match(await val(),/91/);
 await p.fill('#newRate','180');assert.doesNotMatch(await val(),/÷/);
 await p.fill('#newRate','170');assert.match(await val(),/−₹10/);assert.doesNotMatch(await val(),/÷/);
 for(const x of ['', '1.2', '4e2','999999','-10']){await p.fill('#newRate',x);assert.doesNotMatch(await val(),/₹|÷/)}
 await p.fill('#newRate','240'); await p.fill('#feeKit','0');await p.fill('#lost','0'); assert.doesNotMatch(await val(),/÷/);
 await p.fill('#feeKit','500001');assert.doesNotMatch(await val(),/₹|÷/);
 let wide=await p.evaluate(()=>[...document.querySelectorAll('body,nav,#phone,#screen,.card,details,.metric,header,.amend,.amend input')].filter(x=>x.scrollWidth>x.clientWidth+2).map(x=>[x.className,x.scrollWidth,x.clientWidth]));assert.deepEqual(wide,[]);
 await p.click('[data-do=resetPlan]');assert.match(await val(),/100/);
}
await p.selectOption('#lang','en');await nav('access');await p.locator('[data-app=Ola]').click();await nav('home');assert.doesNotMatch(await p.innerText('#screen'),/Highest net rate/);
assert.deepEqual(errs,[]);assert.deepEqual(external,[]);console.log('PASS four scripts, 4×4 role paths, editable time and cost, invalid/zero/negative cases, one eligible offer, no remote requests');
}finally{await b.close()}})()
