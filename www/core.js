'use strict';
((root, factory) => {
  const core = factory();
  if (typeof module === 'object' && module.exports) module.exports = core;
  else root.IncomeCore = core;
})(globalThis, () => {
  const ASSETS = ['None','Bicycle','Two-wheeler','Passenger auto','Cargo three-wheeler','Car','Laptop','Trade tools'];
  const FILTERS = ['All','Jobs','Gig platforms','Local services','Training','Saved'];
  const CATALOG_IDS = ['ncs','ride','delivery','service','training'];
  const DEFAULT_PROFILE = {name:'',city:'Bengaluru',skills:'',asset:'None',target:35000,days:26,hours:8};
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const number = (x,min,max,integer=false) =>
    (typeof x === 'number' || (typeof x === 'string' && x.trim().length > 0)) &&
    Number.isFinite(Number(x)) && Number(x)>=min && Number(x)<=max &&
    (!integer || Number.isInteger(Number(x))) ? Number(x) : null;
  const str = (v,max) => typeof v === 'string' && v.length <= max ? v : null;
  const required = (v,max) => str(v,max)?.trim() ? v : null;
  const date = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) &&
    !Number.isNaN(Date.parse(x+'T00:00:00Z')) && new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
  const same = (a,b) => {
    if (a===b) return true;
    if ((!object(a)||!object(b)) && !(Array.isArray(a)&&Array.isArray(b))) return false;
    const keys=Object.keys(a);
    return keys.length===Object.keys(b).length && keys.every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));
  };
  const offer = (r,id) => {
    const platform=required(r.platform,60), gross=number(r.gross,0,100000),
      cost=number(r.cost,0,100000), pickup=number(r.pickup,0,100000),
      duration=number(r.duration,1,100000), wait=number(r.wait,0,100000);
    if ([platform,gross,cost,pickup,duration,wait].includes(null)) return null;
    return {id,platform,gross,cost,pickup,duration,wait,demo:r.demo===true};
  };
  const entry = (r,id) => {
    const source=required(r.source,75), amount=number(r.amount,1,1000000);
    return source!==null && amount!==null && date(r.date) && ['Income','Expense'].includes(r.kind)
      ? {id,kind:r.kind,amount,source,date:r.date} : null;
  };
  const list = (rows, parse, label) => {
    if (!Array.isArray(rows)) return [];
    const reserved=new Set(rows.filter(object).map(r=>required(r.id,128)).filter(Boolean));
    const used=new Set(),identical=new Set(), result=[];
    rows.forEach((r,i) => {
      if (!object(r)) return;
      const original=required(r.id,128);
      const value=parse(r,original);
      if (!value) return;
      if (original) {
        const signature=JSON.stringify(value);
        if (identical.has(signature)) return;
        identical.add(signature);
      }
      if (!original || used.has(original)) {
        let alternate='recovered-'+label+'-'+(i+1);
        while (used.has(alternate)||reserved.has(alternate)) alternate+='-';
        value.id=alternate;
      }
      used.add(value.id);result.push(value);
    });
    return result;
  };
  const normalizeProfile = raw => {
    const p=object(raw)?raw:{};
    return {
      name:str(p.name,60)??DEFAULT_PROFILE.name, city:required(p.city,80)??DEFAULT_PROFILE.city,
      skills:str(p.skills,200)??DEFAULT_PROFILE.skills, asset:ASSETS.includes(p.asset)?p.asset:DEFAULT_PROFILE.asset,
      target:number(p.target,1000,10000000,true)??DEFAULT_PROFILE.target,
      days:number(p.days,1,31,true)??DEFAULT_PROFILE.days,hours:number(p.hours,1,16,true)??DEFAULT_PROFILE.hours
    };
  };
  const clean = (raw, defaults, cleanOnboarding) => {
    let x=null,invalid=false;
    if (raw!=null) {
      try { x=JSON.parse(raw); invalid=!object(x); } catch { invalid=true; }
    }
    if (!object(x)) x={};
    const state={
      profile:normalizeProfile(x.profile),
      ledger:list(x.ledger,entry,'transaction'),
      offers:list(x.offers,offer,'offer'),
      saved:Array.isArray(x.saved)?[...new Set(x.saved.filter(id=>CATALOG_IDS.includes(id)))]:[],
      filter:FILTERS.includes(x.filter)?x.filter:defaults.filter,
      onboarding:cleanOnboarding(x.onboarding)
    };
    const repaired=raw!=null && (invalid || Object.entries(x).some(([k,v])=>!Object.hasOwn(state,k)||!same(v,state[k])));
    return {state,repaired};
  };
  const net = entries => entries.reduce((s,r)=>s+(r.kind==='Income'?Number(r.amount):-Number(r.amount)),0);
  const score = r => (Number(r.gross)-Number(r.cost))*60/Math.max(1,Number(r.pickup)+Number(r.duration)+Number(r.wait));
  return Object.freeze({clean,offer,entry,normalizeProfile,net,score});
});
