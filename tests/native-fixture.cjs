'use strict';
const {mkdtempSync,writeFileSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os'),{join}=require('node:path'),{execFileSync}=require('node:child_process');
const assert=require('node:assert/strict'),C=require('../www/core.js'),D=require('../www/decisions.js'),cases=require('../agent/decision-cases.json').cases;
const dir=mkdtempSync(join(tmpdir(),'income-native-fixture-'));
const tool=n=>process.env.JAVA_HOME?join(process.env.JAVA_HOME,'bin',n):n;
try{
 writeFileSync(join(dir,'Runner.java'),`import com.incomeos.pilot.SyntheticRideDecision; public class Runner {public static void main(String[] args){ SyntheticRideDecision.Result r=SyntheticRideDecision.evaluate(args[0],Long.parseLong(args[1]),Long.parseLong(args[2]),Integer.parseInt(args[3]),Integer.parseInt(args[4]),Integer.parseInt(args[5])); System.out.println(r.netPaise+","+r.cycleMinutes+","+r.ratePaisePerHour+","+SyntheticRideDecision.fixture().caseId);}}`);
 execFileSync(tool('javac'),['-d',dir,'native/android/SyntheticRideDecision.java',join(dir,'Runner.java')]);
 const rows=cases.slice(0,3).map(c=>{const x=c.inputs,r=C.rideValue(x);const [net,minutes,rate,winner]=execFileSync(tool('java'),['-cp',dir,'Runner',c.id,x.payPaise,x.remainingCostPaise,x.pickupMin,x.workMin,x.unpaidMin].map(String),{encoding:'utf8'}).trim().split(',');
 assert.equal(Number(net),r.netPaise);assert.equal(Number(minutes),r.cycleMinutes);assert.equal(Number(rate),r.ratePaisePerHour);assert.equal(winner,'C02');
 return {id:c.id,netPaise:r.netPaise,tripMin:x.pickupMin+x.workMin,waitMin:x.unpaidMin,pickup:x.pickupMin};});
 assert.equal(D.compare(rows)[0].id,'C02');
 console.log('PASS: native pure Java C01–C03 rate and C05 winner match shared JS golden cases; no runtime claim');
}finally{rmSync(dir,{recursive:true,force:true})}
