'use strict';
((root, build)=>{
  const engine=build();
  if(typeof module==='object'&&module.exports)module.exports=engine;
  else root.IncomeRideEconomics=engine;
})(globalThis,()=>{
  const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max?v:null;
  const amount=v=>integer(v,0,1e9);
  const distances=['pickupMeters','workMeters','repositionMeters'];
  function value(input){
    const r=input??{},quoted=amount(r.quotedPaise),knownCosts=Object.create(null),unknown=[];
    const path=distances.map(k=>integer(r[k],0,10000000));
    const totalMeters=path.includes(null)?null:path.reduce((a,b)=>a+b,0);
    const estimated=(unit)=>totalMeters===null||amount(unit)===null?null:Math.round(unit*totalMeters/1000);
    const beforeFees=r.payBasis==='before-fees',workerPayout=r.payBasis==='worker-payout';
    if(!beforeFees&&!workerPayout)unknown.push('pay basis');
    // In payout mode the field names deliberately exclude any already deducted fee.
    knownCosts.platform=amount(beforeFees?r.totalDeductionPaise:r.additionalDeductionPaise);
    knownCosts.tolls=amount(r.tollsPaise);
    knownCosts.travel=r.travelPaise==null?estimated(r.energyPaisePerKm):amount(r.travelPaise);
    knownCosts.maintenance=r.maintenancePaise==null?estimated(r.maintenancePaisePerKm):amount(r.maintenancePaise);
    knownCosts.job=amount(r.otherJobCostPaise);
    for(const [name, cost] of Object.entries(knownCosts))if(cost===null)unknown.push(name);
    if(quoted===null)unknown.push('quoted pay');
    // Only an explicitly assured, not-already-included amount can raise the quote.
    const bonus=r.bonusStatus==='assured-extra'?amount(r.bonusPaise):0;
    if(bonus===null)unknown.push('assured bonus amount');
    const netPaise=unknown.length?null:quoted+bonus-Object.values(knownCosts).reduce((a,b)=>a+b,0);
    const onward=r.knownCommitment===true?'commitmentTravelMin':'expectedWaitMin';
    const timeKeys=['pickupMin','workMin','repositionMin',onward];
    const time=timeKeys.map(k=>integer(r[k],0,100000));
    const cycleMinutes=time.includes(null)?null:time.reduce((a,b)=>a+b,0);
    const perHour=netPaise===null||!cycleMinutes?null:netPaise*60/cycleMinutes;
    const target=amount(r.targetPaise),earned=integer(r.earnedPaise,-1e9,1e9);
    const remainingTarget=target===null||earned===null?null:Math.max(0,target-earned);
    const hours=typeof r.remainingHours==='number'&&Number.isFinite(r.remainingHours)&&r.remainingHours>0?r.remainingHours:null;
    return {
      netPaise,paisePerHour:perHour,paisePerKm:netPaise===null||!totalMeters?null:netPaise*1000/totalMeters,
      cycleMinutes,totalMeters,unpaidPickupMin:time[0],remainingTargetPaise:remainingTarget,
      requiredPaisePerHour:remainingTarget===null||hours===null?null:remainingTarget/hours,
      assumedBonusPaise:bonus,knownCosts:{...knownCosts},unknown:[...unknown,...timeKeys.filter((_,i)=>time[i]===null)]
    };
  }
  function shiftTotals(input){
    const r=input??{},earned=amount(r.earnedPaise),workCosts=amount(r.workExpensesPaise),
      fixed=amount(r.fixedShiftCostPaise),receipts=amount(r.cashReceiptsPaise),paid=amount(r.cashOutflowsPaise);
    return {
      operatingNetPaise:[earned,workCosts,fixed].includes(null)?null:earned-workCosts-fixed,
      cashNetPaise:[receipts,paid].includes(null)?null:receipts-paid
    };
  }
  return Object.freeze({value,shiftTotals});
});
