'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});try{
 for(const width of [320,360,390,430,1024]){
  const p=await browser.newPage({viewport:{width,height:800}}),errors=[],external=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(process.env.TEST_URL))external.push(r.url());});
  await p.goto(process.env.TEST_URL);
  const nav=width<=600?'#mobileNav':'#nav';
  async function contained(label){const w=await p.evaluate(()=>({view:innerWidth,scroll:document.scrollingElement.scrollWidth}));assert.ok(w.scroll<=w.view+1,label+' '+width+'px '+JSON.stringify(w));}
  async function equalFields(a,b){const [x,y]=await Promise.all([p.locator(a).boundingBox(),p.locator(b).boundingBox()]);assert.ok(x&&y);assert.ok(Math.abs(x.width-y.width)<=2&&Math.abs(x.y+x.height-y.y-y.height)<=2,JSON.stringify({width,a,b,x,y}));}
  await contained('Today');assert.equal(await p.locator('#todayPlan details').getAttribute('open'),null);
  await p.locator('#todayPlan summary').click();await equalFields('#day-minutes','#day-breakMin');await contained('Today plan');
  await p.click(nav+' [data-nav=compare]');await equalFields('#gross','#cost');await equalFields('#pickup','#duration');await contained('Compare form');
  await p.click('#demoOffers');await p.locator('.offer.best').waitFor();await contained('Compare cards');
  assert.match(await p.locator('.offer.best').innerText(),/₹300/);
  await p.click(nav+' [data-nav=profile]');await contained('Profile');
  await p.click(nav+' [data-nav=discover]');await contained('Discover');
  if(width<=600){const buttons=await p.locator(nav+' button').evaluateAll(bs=>bs.map(b=>({left:b.getBoundingClientRect().left,right:b.getBoundingClientRect().right,height:b.getBoundingClientRect().height})));assert.ok(buttons.every(b=>b.left>=0&&b.right<=width+1&&b.height>=44));}
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await p.close();
 }
 console.log('PASS India mobile layout 320/360/390/430 and desktop, equal controls, collapsed day plan, tappable nav, actual ranked ₹300 and no overflow/network');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
