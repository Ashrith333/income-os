'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:360,height:800}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.clock.install({time:Date.parse('2026-12-22T10:00:00+05:30')});
 await page.goto(process.env.TEST_URL);await page.click('#mobileNav [data-nav=earn]');
 await page.fill('#recapDate','2026-12-20');await page.locator('#recapDate').dispatchEvent('change');
 const fill=async (data)=>{for(const [k,v] of Object.entries(data))await page.fill('#'+k,v)};
 const add=async (kind,method,amount,source)=>{await page.selectOption('#kind',kind);await page.selectOption('#method',method);await fill({amount,source});await page.click('#ledgerForm .action')};
 await add('Income','Pending','500','Completed ride');await add('Expense','Cash','100','Fuel');
 assert.match(await page.innerText('.cards3'),/₹400/);assert.match(await page.innerText('#content'),/Pending payouts across all dates: ₹500/);
 await fill({actualStart:'2026-12-20T23:00',actualEnd:'2026-12-21T01:00',emptyKm:'3',actualWait:'30'});await page.click('#recapForm .action');
 assert.match(await page.innerText('#content'),/Net per actual hour: ₹200/);
 await fill({payoutAmount:'500',payoutDate:'2026-12-21'});await page.click('#payoutForm .action');
 assert.equal(await page.locator('#payoutForm').count(),0);assert.match(await page.innerText('.cards3'),/₹400/);
 await page.fill('#recapDate','2026-12-21');await page.locator('#recapDate').dispatchEvent('change');
 assert.match(await page.innerText('#content'),/UPI movement: ₹500/);assert.match(await page.innerText('.cards3'),/₹0/);
 await page.reload();await page.click('#mobileNav [data-nav=earn]');
 await page.fill('#recapDate','2026-12-20');await page.locator('#recapDate').dispatchEvent('change');
 assert.match(await page.innerText('#content'),/Net per actual hour: ₹200/);
 const id=await page.evaluate(()=>JSON.parse(localStorage.getItem('income-os-v0.1')).ledger.find(x=>x.kind==='Expense').id);
 await page.click('[data-edit-entry="'+id+'"]');await page.fill('#amount','150');await page.click('#ledgerForm .action');
 assert.match(await page.innerText('.cards3'),/₹350/);
 assert.match(await page.innerText('#content'),/Net per actual hour: ₹175/);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.deepEqual(errors,[]);
 console.log('PASS: 360px actual earnings and correction, overnight recap, payout on later date without double counting, reload');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
