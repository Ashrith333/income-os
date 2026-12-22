begin;
-- Fixed fictional credits, no payment provider, invoice, outreach, or actual commission.
alter table public.pilot_flags drop constraint pilot_flags_code_check;
alter table public.pilot_flags add constraint pilot_flags_code_check check(code in ('listing-submissions','application-interest','passport-sharing','sandbox-attribution'));
insert into public.pilot_flags values('sandbox-attribution',false);
create table public.pilot_attributions(
 id uuid primary key default gen_random_uuid(),referral_id uuid not null unique references public.pilot_referrals(id) on delete cascade,
 worker_id uuid not null references auth.users(id) on delete cascade,org_id uuid not null references public.pilot_orgs(id),
 consent_id uuid not null references public.consent_events(id),request_id uuid not null unique,evidence_id uuid not null unique references public.pilot_referral_events(id),
 expires_at timestamptz not null,window_end timestamptz not null,created_at timestamptz not null default now(),
 status text not null default 'submitted' check(status in ('submitted','approved','rejected','disputed','settled','reversed')),
 sponsor_disclosed boolean not null check(sponsor_disclosed),credit_paise integer not null default 5000 check(credit_paise=5000)
);
create table public.pilot_attribution_events(
 id uuid primary key, attribution_id uuid not null references public.pilot_attributions(id) on delete cascade,actor uuid not null references auth.users(id),
 action text not null check(action in ('approve','reject','settle','dispute','resolve-approve','resolve-reject')),created_at timestamptz not null default now()
);
create table public.pilot_attribution_journal(
 attribution_id uuid not null references public.pilot_attributions(id) on delete cascade,
 kind text not null check(kind in ('fictional-credit','fictional-reversal')),amount_paise integer not null,
 event_id uuid not null unique references public.pilot_attribution_events(id),primary key(attribution_id,kind),
 check((kind='fictional-credit' and amount_paise=5000) or (kind='fictional-reversal' and amount_paise=-5000))
);
alter table public.pilot_attributions enable row level security;
alter table public.pilot_attribution_events enable row level security;
alter table public.pilot_attribution_journal enable row level security;
revoke all on table public.pilot_attributions,public.pilot_attribution_events,public.pilot_attribution_journal from public,anon,authenticated;
create function public.pilot_attribution_consent(p_worker uuid,p_org uuid,p_ref uuid,p_receipt uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce((select c.id=p_receipt and c.decision='grant' and c.notice_version=2 and c.occurred_at+interval '24 hours'>now()
 from public.consent_events c where c.owner_id=p_worker and c.purpose='share' and c.recipient=p_org::text||'_'||p_ref::text||'_a'
 order by c.occurred_at desc,case when c.decision='revoke' then 1 else 0 end desc,c.id desc limit 1),false)
 and coalesce((select enabled from public.pilot_flags where code='sandbox-attribution'),false)
 and exists(select 1 from public.pilot_orgs o where o.id=p_org and o.verified and o.host ~ '[.]invalid$')
 and not exists(select 1 from public.pilot_blocks b where b.owner_id=p_worker and b.org_id=p_org)
$$;
create function public.pilot_attribution_active(p public.pilot_attributions) returns boolean
language sql stable security definer set search_path='' as $$
 select p.expires_at>now() and p.window_end>now() and public.pilot_attribution_consent(p.worker_id,p.org_id,p.referral_id,p.consent_id)
$$;
create function public.pilot_attribution_create(p_ref uuid,p_receipt uuid,p_request uuid,p_disclosed boolean,p_confirmed boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();r public.pilot_referrals%rowtype; e public.pilot_referral_events%rowtype; prior public.pilot_attributions%rowtype; v uuid; deadline timestamptz;begin
 if u is null or p_confirmed is distinct from true or p_disclosed is distinct from true or p_request is null then raise exception 'Confirmation and fictional sponsor disclosure required' using errcode='42501';end if;
 select * into r from public.pilot_referrals where id=p_ref and worker_id=u and status='first-paid' for update;
 if not found then raise exception 'Click or lead is not verified fictional activation' using errcode='42501';end if;
 select * into e from public.pilot_referral_events where referral_id=r.id and kind='first-paid' and actor_id=u;
 if not found or e.created_at>r.expires_at or e.created_at+interval '7 days'<=now() then raise exception 'Missing or expired fictional completion event' using errcode='42501';end if;
 if not public.pilot_attribution_consent(u,r.org_id,r.id,p_receipt) then raise exception 'Current separate attribution consent required' using errcode='42501';end if;
 select * into prior from public.pilot_attributions where referral_id=r.id;
 if found then
  if prior.request_id<>p_request or prior.consent_id<>p_receipt then raise exception 'Referral already attributed' using errcode='22023';end if;
  return prior.id;
 end if;
 select least(c.occurred_at+interval '24 hours',e.created_at+interval '7 days') into deadline from public.consent_events c where c.id=p_receipt;
 insert into public.pilot_attributions(referral_id,worker_id,org_id,consent_id,request_id,evidence_id,expires_at,window_end,sponsor_disclosed)
 values(r.id,u,r.org_id,p_receipt,p_request,e.id,deadline,e.created_at+interval '7 days',true) returning id into v;
 return v;
end $$;
create function public.pilot_attribution_action(p_id uuid,p_action text,p_event uuid,p_confirmed boolean) returns text
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();r public.pilot_attributions%rowtype;old public.pilot_attribution_events%rowtype; next_status text; credited boolean;begin
 if u is null or p_confirmed is distinct from true or p_event is null or p_action not in ('approve','reject','settle','dispute','resolve-approve','resolve-reject') then raise exception 'Confirmed operation required' using errcode='42501';end if;
 select * into r from public.pilot_attributions where id=p_id for update;
 if not found then raise exception 'Attribution unavailable' using errcode='42501';end if;
 if p_action='dispute' then
  if u<>r.worker_id then raise exception 'Only worker may dispute' using errcode='42501';end if;
 else
  if not public.pilot_is_reviewer() or public.pilot_is_employer(r.org_id) or u=r.worker_id then raise exception 'Independent reviewer required' using errcode='42501';end if;
 end if;
 select * into old from public.pilot_attribution_events where id=p_event;
 if found then if row(old.attribution_id,old.actor,old.action) is distinct from row(r.id,u,p_action) then raise exception 'Event reused' using errcode='22023';end if;return r.status;end if;
 credited:=exists(select 1 from public.pilot_attribution_journal j where j.attribution_id=r.id and j.kind='fictional-credit');
 if p_action in ('approve','settle','resolve-approve') and not public.pilot_attribution_active(r) then raise exception 'Inactive recipient consent' using errcode='42501';end if;
 if p_action='approve' and r.status='submitted' then next_status:='approved';
 elsif p_action='reject' and r.status='submitted' then next_status:='rejected';
 elsif p_action='settle' and r.status='approved' and not credited then next_status:='settled';
 elsif p_action='dispute' and r.status in ('submitted','approved','settled') then next_status:='disputed';
 elsif p_action='resolve-approve' and r.status='disputed' then next_status:=case when credited then 'settled' else 'approved' end;
 elsif p_action='resolve-reject' and r.status='disputed' then next_status:=case when credited then 'reversed' else 'rejected' end;
 else raise exception 'Invalid attribution transition' using errcode='22023';end if;
 insert into public.pilot_attribution_events(id,attribution_id,actor,action) values(p_event,r.id,u,p_action);
 if p_action='settle' then insert into public.pilot_attribution_journal values(r.id,'fictional-credit',5000,p_event);
 elsif next_status='reversed' then insert into public.pilot_attribution_journal values(r.id,'fictional-reversal',-5000,p_event);end if;
 update public.pilot_attributions set status=next_status where id=r.id;return next_status;
end $$;
create function public.pilot_attribution_view() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();begin
 if u is null then raise exception 'Sign in required' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'org_id',r.org_id,'own',r.worker_id=u,'status',r.status,'active',public.pilot_attribution_active(r),
 'sponsor_disclosure','Fictional sponsor credit, never charged to worker or paid; ranking unaffected',
 'fictional_credit_paise',r.credit_paise,'fictional_net_journal_paise',coalesce((select sum(j.amount_paise) from public.pilot_attribution_journal j where j.attribution_id=r.id),0),'expires_at',r.expires_at) || case when r.worker_id=u then jsonb_build_object('own_referral_id',r.referral_id) else '{}'::jsonb end)
 from public.pilot_attributions r where r.worker_id=u or public.pilot_is_reviewer() or (public.pilot_is_employer(r.org_id) and public.pilot_attribution_active(r))),'[]'::jsonb);
end $$;
-- Disabled attribution cannot silently reappear on a later enable. Retain only
-- the fictional journal and worker/reviewer dispute record; no partner view.
create function public.pilot_attribution_flag_expire() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.code='sandbox-attribution' and old.enabled and not new.enabled then
  update public.pilot_attributions set expires_at=least(expires_at,now());
 end if;
 return new;
end $$;
create trigger pilot_attribution_flag_expiry after update on public.pilot_flags
for each row execute function public.pilot_attribution_flag_expire();
revoke all on function public.pilot_attribution_flag_expire() from public,anon,authenticated;
revoke all on function public.pilot_attribution_consent(uuid,uuid,uuid,uuid),public.pilot_attribution_active(public.pilot_attributions),public.pilot_attribution_create(uuid,uuid,uuid,boolean,boolean),public.pilot_attribution_action(uuid,text,uuid,boolean),public.pilot_attribution_view() from public,anon,authenticated;
grant execute on function public.pilot_attribution_create(uuid,uuid,uuid,boolean,boolean),public.pilot_attribution_action(uuid,text,uuid,boolean),public.pilot_attribution_view() to authenticated;
commit;
