'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
try{
 const p=await b.newPage({viewport:{width:360,height:800}}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(process.env.TEST_URL);
 await p.click('#mobileNav [data-nav=profile]');await p.click('[data-nav=workProfile]');await p.click('#addSkill');await p.fill('#skillName0','Driving');await p.selectOption('#skillLevel0','expert');await p.fill('#skillYears0','6');
 await p.click('#addSkill');await p.fill('#skillName1','AC servicing');await p.check('[name=workVehicle][value=Car]');await p.check('[name=workVehicle][value="Two-wheeler"]');await p.selectOption('#toolsStatus','have');await p.fill('#workTools','Toolkit');await p.selectOption('#workRegistered','yes');await p.fill('#workFrom','22:00');await p.fill('#workUntil','02:00');await p.fill('#workGoal','35000');await p.check('[name=preferred][value=passenger]');await p.check('[name=preferred][value=service]');
 for(const lang of ['hi','te','kn','en']){
  await p.selectOption('#workLang',lang);
  assert.equal(await p.inputValue('#skillName1'),'AC servicing');assert.equal(await p.inputValue('#workGoal'),'35000');assert.equal(await p.isChecked('[name=workVehicle][value=Car]'),true);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,lang);
 }
 await p.selectOption('#workLang','te');await p.click('#workProfileForm .action');
 const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('income-os-v0.1')).workProfile);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 let s=await saved();assert.equal(s.skills.length,2);assert.equal(s.lang,'te');assert.equal(s.registered,'yes');assert.equal(s.skills[1].evidence,'self-declared');assert.equal(s.until,'02:00');
 await p.reload();await p.click('#mobileNav [data-nav=profile]');await p.click('[data-nav=workProfile]');assert.equal(await p.inputValue('#skillName1'),'AC servicing');assert.equal(await p.inputValue('#workLang'),'te');
 await p.click('[data-remove-skill="0"]');await p.uncheck('[name=workVehicle][value=Car]');await p.uncheck('[name=workVehicle][value="Two-wheeler"]');await p.check('[name=workVehicle][value=None]');await p.selectOption('#toolsStatus','none');await p.fill('#workGoal','');await p.click('#workProfileForm .action');
 s=await saved();assert.deepEqual(s.vehicles,['None']);assert.equal(s.skills[0].name,'AC servicing');assert.equal(s.tools,'');assert.equal(s.goal,null);
 await p.click('#forgetWorkProfile');assert.equal(await saved(),undefined);
 await p.click('#addSkill');await p.fill('#skillName0','Unsaved draft');await p.click('#workProfileForm [data-nav=profile]');assert.equal(await saved(),undefined);
 await p.click('[data-nav=workProfile]');await p.click('#addSkill');await p.fill('#skillName0','Cleaning');await p.check('[name=workVehicle][value=None]');await p.selectOption('#toolsStatus','none');await p.click('#workProfileForm .action');
 s=await saved();assert.equal(s.skills[0].name,'Cleaning');assert.equal(s.toolsStatus,'none');assert.deepEqual(s.vehicles,['None']);await p.click('#forgetWorkProfile');assert.equal(await saved(),undefined);
 assert.deepEqual(errors,[]);console.log('PASS: multilingual draft retention and narrow screens, independent skills, no asset/tools, save, correction and deletion');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
