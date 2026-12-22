begin;
-- Local fictional recipient view only. Offline PDF requires no account.
alter table public.pilot_flags drop constraint pilot_flags_code_check;
alter table public.pilot_flags add constraint pilot_flags_code_check check(code in ('listing-submissions','application-interest','passport-sharing'));
insert into public.pilot_flags(code,enabled) values('passport-sharing',false);
create table public.pilot_passports(
 id uuid primary key default gen_random_uuid(),
 worker_id uuid not null references auth.users(id) on delete cascade,
 org_id uuid not null references public.pilot_orgs(id) on delete cascade,
 consent_id uuid not null references public.consent_events(id),
 request_id uuid not null,
 sync_epoch bigint not null,
 from_date date not null,to_date date not null,
 fields text[] not null,
 summary jsonb not null,
 expires_at timestamptz not null,
 revoked_at timestamptz,
 created_at timestamptz not null default now(),
 unique(worker_id,request_id),unique(worker_id,consent_id)
);
alter table public.pilot_passports enable row level security;
revoke all on table public.pilot_passports from public,anon,authenticated;
create function public.pilot_passport_consent(p_worker uuid,p_org uuid,p_receipt uuid) returns boolean
 language sql stable security definer set search_path='' as $$
 select coalesce((select c.id=p_receipt and c.decision='grant' and c.notice_version=2 and c.occurred_at+interval '24 hours'>now()
 from public.consent_events c where c.owner_id=p_worker and c.purpose='share' and c.recipient=p_org::text||'_passport'
 order by c.occurred_at desc,case when c.decision='revoke' then 1 else 0 end desc,c.id desc limit 1),false)
 and coalesce((select enabled from public.pilot_flags where code='passport-sharing'),false)
 and exists(select 1 from public.pilot_orgs o where o.id=p_org and o.verified and o.host ~ '[.]invalid$')
 and not exists(select 1 from public.pilot_blocks b where b.owner_id=p_worker and b.org_id=p_org)
$$;
create function public.pilot_passport_active(p public.pilot_passports) returns boolean
 language sql stable security definer set search_path='' as $$
 select p.revoked_at is null and p.expires_at>now() and public.pilot_passport_consent(p.worker_id,p.org_id,p.consent_id)
 and exists(select 1 from public.worker_sync_state s where s.owner_id=p.worker_id and s.epoch=p.sync_epoch and s.status='enabled'
 and public.worker_sync_consent(p.worker_id,s.consent_id,'grant'))
$$;
create function public.pilot_passport_create(p_org uuid,p_from date,p_to date,p_fields text[],p_expires timestamptz,p_receipt uuid,p_request uuid,p_confirmed boolean) returns uuid
 language plpgsql security definer set search_path='' as $$
 declare u uuid:=auth.uid();s public.worker_sync_state%rowtype;prior public.pilot_passports%rowtype;x uuid;j jsonb; total bigint;inc bigint;exp bigint;deadline timestamptz; chosen text[]; begin
 if u is null or p_confirmed is distinct from true then raise exception 'Explicit fictional recipient confirmation required' using errcode='42501';end if;
 if p_from is null or p_to is null or p_from>p_to or p_to-p_from>366 or p_to>(now() at time zone 'Asia/Kolkata')::date or p_request is null or p_expires is null or p_expires<=now() or p_fields is null or cardinality(p_fields)<1 or cardinality(p_fields)>2
 or exists(select 1 from unnest(p_fields) f where f is null or f not in ('finance','evidence')) then raise exception 'Invalid selected scope' using errcode='22023';end if;
 select array_agg(distinct field order by field) into chosen from unnest(p_fields) field;
 if cardinality(chosen)<>cardinality(p_fields) then raise exception 'Repeated field' using errcode='22023';end if;
 select * into s from public.worker_sync_state where owner_id=u for update;
 if not found or s.status<>'enabled' or not public.worker_sync_consent(u,s.consent_id,'grant') or not public.pilot_passport_consent(u,p_org,p_receipt) then raise exception 'Current sync and recipient consent required' using errcode='42501';end if;
 select least(p_expires,c.occurred_at+interval '24 hours') into deadline from public.consent_events c where c.id=p_receipt;
 if deadline is null or deadline<=now() or p_expires>now()+interval '24 hours' then raise exception 'Invalid expiry' using errcode='22023';end if;
 select * into prior from public.pilot_passports where worker_id=u and request_id=p_request;
 if found then
  if row(prior.org_id,prior.from_date,prior.to_date,prior.fields,prior.consent_id,prior.expires_at) is distinct from row(p_org,p_from,p_to,chosen,p_receipt,deadline) then raise exception 'Request reused for different scope' using errcode='22023';end if;
  if not public.pilot_passport_active(prior) then raise exception 'Passport inactive' using errcode='42501';end if;
  return prior.id;
 end if;
 select count(*),coalesce(sum(amount_paise) filter(where direction='income'),0),coalesce(sum(amount_paise) filter(where direction='expense'),0)
 into total,inc,exp from public.ledger_entries where owner_id=u and (occurred_at at time zone 'Asia/Kolkata')::date between p_from and p_to;
 j:=jsonb_build_object('label','fictional local selected ledger snapshot; self-reported only','period_from',p_from,'period_to',p_to);
 if 'finance'=any(chosen) then j:=j||jsonb_build_object('income_paise',inc,'expense_paise',exp,'net_paise',inc-exp);end if;
 if 'evidence'=any(chosen) then j:=j||jsonb_build_object('self_reported_records',total,'independently_verified_records',0,'document_coverage','not synced');end if;
 insert into public.pilot_passports(worker_id,org_id,consent_id,request_id,sync_epoch,from_date,to_date,fields,summary,expires_at)
 values(u,p_org,p_receipt,p_request,s.epoch,p_from,p_to,chosen,j,deadline) returning id into x;
 return x;
end $$;
create function public.pilot_passport_get(p_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
 declare u uuid:=auth.uid();p public.pilot_passports%rowtype;begin
 select * into p from public.pilot_passports where id=p_id;
 if u is null or not found or (p.worker_id<>u and not public.pilot_is_employer(p.org_id)) or not public.pilot_passport_active(p) then raise exception 'Passport unavailable' using errcode='42501';end if;
 return p.summary||jsonb_build_object('expires_at',p.expires_at);
end $$;
create function public.pilot_passport_revoke(p_id uuid,p_confirmed boolean) returns boolean language plpgsql security definer set search_path='' as $$
 begin
 if auth.uid() is null or p_confirmed is distinct from true then raise exception 'Explicit owner confirmation required' using errcode='42501';end if;
 update public.pilot_passports set revoked_at=coalesce(revoked_at,now()),summary='{}'::jsonb where id=p_id and worker_id=auth.uid();
 if not found then raise exception 'Passport unavailable' using errcode='42501';end if;
 return true;
end $$;
create function public.pilot_passport_purge_epoch() returns trigger language plpgsql security definer set search_path='' as $$
 begin
 if new.epoch<>old.epoch or new.status<>old.status then
  update public.pilot_passports set revoked_at=coalesce(revoked_at,now()),summary='{}'::jsonb where worker_id=new.owner_id and (sync_epoch<>new.epoch or new.status<>'enabled');
 end if;
 return new;
end $$;
create trigger pilot_passport_epoch_purge after update on public.worker_sync_state for each row execute function public.pilot_passport_purge_epoch();
revoke all on function public.pilot_passport_purge_epoch() from public,anon,authenticated;
create function public.pilot_passport_purge_flag() returns trigger language plpgsql security definer set search_path='' as $$
 begin
 if new.code='passport-sharing' and old.enabled and not new.enabled then
  update public.pilot_passports set revoked_at=coalesce(revoked_at,now()),summary='{}'::jsonb where revoked_at is null;
 end if;
 return new;
end $$;
create trigger pilot_passport_flag_purge after update on public.pilot_flags for each row execute function public.pilot_passport_purge_flag();
revoke all on function public.pilot_passport_purge_flag() from public,anon,authenticated;
create function public.pilot_passport_list() returns jsonb language plpgsql security definer set search_path='' as $$
 declare u uuid:=auth.uid();begin
 if u is null then raise exception 'Sign in required' using errcode='42501';end if;
 update public.pilot_passports p set summary='{}'::jsonb,revoked_at=coalesce(revoked_at,now()) where p.summary<>'{}'::jsonb and not public.pilot_passport_active(p);
 return jsonb_build_object('enabled',coalesce((select enabled from public.pilot_flags where code='passport-sharing'),false),
 'recipients',coalesce((select jsonb_agg(jsonb_build_object('id',o.id,'name',o.name)) from public.pilot_orgs o where o.verified and not exists(select 1 from public.pilot_blocks b where b.owner_id=u and b.org_id=o.id)),'[]'::jsonb),
 'views',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'org_id',p.org_id,'own',p.worker_id=u,'active',public.pilot_passport_active(p),'fields',p.fields,'expires_at',p.expires_at))
 from public.pilot_passports p where p.worker_id=u or (public.pilot_is_employer(p.org_id) and public.pilot_passport_active(p))),'[]'::jsonb));
end $$;
revoke all on function public.pilot_passport_consent(uuid,uuid,uuid),public.pilot_passport_active(public.pilot_passports), public.pilot_passport_create(uuid,date,date,text[],timestamptz,uuid,uuid,boolean),public.pilot_passport_get(uuid),public.pilot_passport_revoke(uuid,boolean),public.pilot_passport_list() from public,anon,authenticated;
grant execute on function public.pilot_passport_create(uuid,date,date,text[],timestamptz,uuid,uuid,boolean),public.pilot_passport_get(uuid),public.pilot_passport_revoke(uuid,boolean),public.pilot_passport_list() to authenticated;
commit;
