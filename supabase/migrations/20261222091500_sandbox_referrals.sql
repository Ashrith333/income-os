begin;
-- Fictional .invalid organization/listing referral lifecycle only.
-- No name, email, phone, location, income, documents, or external delivery.
create table public.pilot_referrals(
 id uuid primary key default gen_random_uuid(),
 worker_id uuid not null references auth.users(id) on delete cascade,
 org_id uuid not null references public.pilot_orgs(id),
 listing_id uuid not null references public.pilot_listings(id),
 consent_id uuid not null references public.consent_events(id),
 expires_at timestamptz not null,
 status text not null default 'lead' check(status in ('lead','accepted','booking','handover','first-paid','cancelled')),
 created_at timestamptz not null default now(),
 unique(worker_id,listing_id,consent_id)
);
create table public.pilot_referral_events(
 id uuid primary key,
 referral_id uuid not null references public.pilot_referrals(id) on delete cascade,
 actor_id uuid not null references auth.users(id) on delete cascade,
 kind text not null check(kind in ('lead','accepted','booking','handover','first-paid','cancelled')),
 created_at timestamptz not null default now()
);
alter table public.pilot_referrals enable row level security;
alter table public.pilot_referral_events enable row level security;
revoke all on table public.pilot_referrals,public.pilot_referral_events from public,anon,authenticated;
create function public.pilot_referral_current(p_worker uuid,p_org uuid,p_listing uuid,p_receipt uuid) returns boolean
 language sql stable security definer set search_path='' as $$
 select coalesce((select c.id=p_receipt and c.decision='grant' and c.notice_version=2 and c.occurred_at+interval '24 hours'>now()
   from public.consent_events c where c.owner_id=p_worker and c.purpose='share' and c.recipient=p_org::text||'_'||p_listing::text||'_r'
   order by c.occurred_at desc,case when c.decision='revoke' then 1 else 0 end desc,c.id desc limit 1),false)
 and (select enabled from public.pilot_flags where code='application-interest')
 and exists(select 1 from public.pilot_listings l join public.pilot_orgs o on o.id=l.org_id
   where l.id=p_listing and l.org_id=p_org and l.status='published' and l.expires_at>now() and o.verified)
 and not exists(select 1 from public.pilot_blocks b where b.owner_id=p_worker and b.org_id=p_org)
$$;
create function public.pilot_referral_start(p_listing uuid,p_receipt uuid,p_confirmed boolean,p_event uuid) returns uuid
 language plpgsql security definer set search_path='' as $$
 declare u uuid:=auth.uid(); o uuid; deadline timestamptz; v uuid; prior public.pilot_referral_events%rowtype; begin
 if u is null or p_confirmed is distinct from true then raise exception 'Explicit referral confirmation required' using errcode='42501'; end if;
 if p_event is null then raise exception 'Event ID required' using errcode='22023'; end if;
 select l.org_id,least(l.expires_at,c.occurred_at+interval '24 hours') into o,deadline from public.pilot_listings l
 join public.consent_events c on c.id=p_receipt where l.id=p_listing;
 if o is null or deadline<=now() or not public.pilot_referral_current(u,o,p_listing,p_receipt)
   then raise exception 'Current recipient-specific referral consent required' using errcode='42501'; end if;
 select * into prior from public.pilot_referral_events e where e.id=p_event;
 if found then
   if prior.actor_id<>u or prior.kind<>'lead' or not exists(select 1 from public.pilot_referrals r where r.id=prior.referral_id and r.worker_id=u and r.listing_id=p_listing and r.consent_id=p_receipt)
     then raise exception 'Event ID was reused for different input' using errcode='22023'; end if;
   return prior.referral_id;
 end if;
 insert into public.pilot_referrals(worker_id,org_id,listing_id,consent_id,expires_at)
 values(u,o,p_listing,p_receipt,deadline) on conflict(worker_id,listing_id,consent_id) do nothing returning id into v;
 if v is null then
   select id into v from public.pilot_referrals where worker_id=u and listing_id=p_listing and consent_id=p_receipt;
   return v;
 end if;
 insert into public.pilot_referral_events(id,referral_id,actor_id,kind) values(p_event,v,u,'lead');
 return v;
end $$;
create function public.pilot_referral_event(p_referral uuid,p_kind text,p_event uuid,p_confirmed boolean) returns text
 language plpgsql security definer set search_path='' as $$
 declare u uuid:=auth.uid(); r public.pilot_referrals%rowtype; old public.pilot_referral_events%rowtype; worker boolean; partner boolean; valid boolean; begin
 if u is null or p_confirmed is distinct from true then raise exception 'Explicit confirmation required' using errcode='42501'; end if;
 if p_event is null or p_kind is null or p_kind not in ('accepted','booking','handover','first-paid','cancelled') then raise exception 'Invalid event' using errcode='22023'; end if;
 select * into r from public.pilot_referrals where id=p_referral for update;
 if not found then raise exception 'Referral unavailable' using errcode='42501'; end if;
 worker:=u=r.worker_id; partner:=public.pilot_is_employer(r.org_id);
 valid:=r.expires_at>now() and public.pilot_referral_current(r.worker_id,r.org_id,r.listing_id,r.consent_id);
 if not worker and (not partner or not valid) then raise exception 'Referral unavailable' using errcode='42501'; end if;
 if not valid and not (worker and p_kind='cancelled') then raise exception 'Referral expired or revoked' using errcode='42501'; end if;
 select * into old from public.pilot_referral_events where id=p_event;
 if found then
  if old.referral_id<>r.id or old.kind<>p_kind or old.actor_id<>u then raise exception 'Event ID reused for different input' using errcode='22023'; end if;
  return old.kind;
 end if;
 if p_kind='cancelled' then
   if r.status in ('first-paid','cancelled') then raise exception 'Terminal referral' using errcode='22023'; end if;
 elsif p_kind='first-paid' then
   if not worker or r.status<>'handover' then raise exception 'Only worker may confirm after handover' using errcode='42501'; end if;
 else
   if not partner or worker then raise exception 'Recipient approval required' using errcode='42501'; end if;
   if (r.status,p_kind) not in (('lead','accepted'),('accepted','booking'),('booking','handover'))
     then raise exception 'Invalid referral transition' using errcode='22023'; end if;
 end if;
 insert into public.pilot_referral_events(id,referral_id,actor_id,kind) values(p_event,r.id,u,p_kind);
 update public.pilot_referrals set status=p_kind where id=r.id;
 return p_kind;
end $$;
create function public.pilot_referral_view() returns jsonb
 language plpgsql stable security definer set search_path='' as $$
 declare u uuid:=auth.uid(); begin
 if u is null then raise exception 'Sign in required' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object(
   'id',r.id,'listing_id',r.listing_id,'org_id',r.org_id,'purpose','fictional-contact-interest',
   'own',r.worker_id=u,'status',r.status,'expires_at',r.expires_at,
   'active',r.expires_at>now() and public.pilot_referral_current(r.worker_id,r.org_id,r.listing_id,r.consent_id)))
 from public.pilot_referrals r where r.worker_id=u or
    (public.pilot_is_employer(r.org_id) and r.expires_at>now() and r.status<>'cancelled' and public.pilot_referral_current(r.worker_id,r.org_id,r.listing_id,r.consent_id))),'[]'::jsonb);
end $$;
revoke all on function public.pilot_referral_current(uuid,uuid,uuid,uuid) from public,anon,authenticated;
revoke all on function public.pilot_referral_start(uuid,uuid,boolean,uuid),public.pilot_referral_event(uuid,text,uuid,boolean),public.pilot_referral_view() from public,anon,authenticated;
grant execute on function public.pilot_referral_start(uuid,uuid,boolean,uuid),public.pilot_referral_event(uuid,text,uuid,boolean),public.pilot_referral_view() to authenticated;
commit;
