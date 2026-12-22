'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{let b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
try {let p=await b.newPage({viewport:{width:1280,height:900}}),errs=[];p.on('pageerror',e=>{console.error(e);errs.push(e.message)});
await p.setContent(require('./build.cjs')());await p.waitForSelector('#screen .hero',{timeout:5000});
let nav=async n=>p.locator('nav [data-do='+n+']').click();
for(let w of [390,320,430]){await p.setViewportSize({width:w,height:844});for(let l of ['en','kn','te','hi']){
await p.selectOption('#lang',l);
for(let a of ['home','next','recap','access','skills','detail']){
 if(a==='detail')await p.locator('[data-do=skill0]').click();else await nav(a);
 if(a==='next'){assert(await p.getByText('10:38',{exact:true}).count());await p.locator('[data-do=traffic]').click();assert(await p.getByText('10:50',{exact:true}).count());assert.equal(await p.locator('#screen').getByText('₹280',{exact:true}).count(),0);await p.locator('[data-do=traffic]').click()}
 if(a==='detail'){await p.check('#lowRate');assert((await p.locator('#screen').innerText()).includes('−₹15'));await p.uncheck('#lowRate')}
 let data=await p.evaluate(()=>[...document.querySelectorAll('#phone,#screen,nav,.hero,.card,nav button,header')].filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>[x.className,x.id,x.scrollWidth,x.clientWidth]));
 assert.deepEqual(data,[],JSON.stringify([w,l,a,data]));
}}}await p.selectOption('#lang','en');await nav('access');await p.click('[data-do=preview]');assert((await p.innerText('#screen')).includes('₹300'));await p.click('[data-os=iPhone]');assert(!(await p.innerText('#screen')).includes('Android can expose'));for(let a of ['Ola','Rapido','Uber','Swiggy'])await p.locator('[data-app='+a+']').click();
await nav('home');assert((await p.innerText('#screen')).includes('No comparable offers'));assert(!errs.length);console.log('PASS full responsive, four locales, traffic, break-even, access and no apps');
}finally{await b.close()}})()
