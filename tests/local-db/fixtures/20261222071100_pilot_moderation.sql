begin;
-- Local-test moderation boundary. Server-only organization membership and flags.
-- No client table privileges; explicit RPCs validate caller and recipient.
create table public.pilot_orgs(
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(name) between 1 and 100),
 host text not null check(host ~ '^[a-z0-9.-]+[.]invalid$'),
 verified boolean not null default false
);
create table public.pilot_org_members(
 org_id uuid not null references public.pilot_orgs(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 primary key(org_id,user_id)
);
create table public.pilot_listings(
 id uuid primary key default gen_random_uuid(), org_id uuid not null references public.pilot_orgs(id),
 title text not null check(length(title) between 1 and 100),
 kind text not null check(kind in ('job','shift','training')),
 link text not null check(length(link) between 1 and 300),
 fee_paise integer not null check(fee_paise>=0),
 expires_at timestamptz not null, flagged boolean not null default false,
 status text not null check(status in ('submitted','quarantined','published','removed')),
 reason text not null default '',
 created_at timestamptz not null default now()
);
create table public.pilot_audit(
 id uuid primary key default gen_random_uuid(), listing_id uuid references public.pilot_listings(id),
 org_id uuid references public.pilot_orgs(id), actor uuid not null references auth.users(id),
 action text not null, reason text not null default '', happened_at timestamptz not null default now()
);
create table public.pilot_blocks(
 owner_id uuid not null references auth.users(id) on delete cascade,
 org_id uuid not null references public.pilot_orgs(id), primary key(owner_id,org_id)
);
create table public.pilot_reports(
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id) on delete cascade,
 listing_id uuid not null references public.pilot_listings(id), reason text not null check(reason in ('scam','fee','expired','misleading','other')),
 created_at timestamptz not null default now(), unique(owner_id,listing_id,reason)
);
create table public.pilot_appeals(
 listing_id uuid primary key references public.pilot_listings(id), org_id uuid not null references public.pilot_orgs(id),
 reason text not null check(reason in ('source-corrected','fee-corrected','expiry-corrected','review-requested')),
 status text not null default 'open' check(status in ('open','reviewed')),
 created_at timestamptz not null default now()
);
create table public.pilot_support(
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id) on delete cascade,
 reason text not null check(reason in ('access','listing','privacy','other')), status text not null default 'open' check(status in ('open','reviewed')), created_at timestamptz not null default now()
);
create table public.pilot_flags(
 code text primary key check(code in ('listing-submissions','application-interest')),
 enabled boolean not null default false
);
insert into public.pilot_flags values ('listing-submissions',false),('application-interest',false);
create table public.pilot_interests(
 id uuid primary key default gen_random_uuid(), worker_id uuid not null references auth.users(id) on delete cascade,
 org_id uuid not null references public.pilot_orgs(id), listing_id uuid not null references public.pilot_listings(id),
 consent_id uuid not null references public.consent_events(id), created_at timestamptz not null default now(),
 unique(worker_id,listing_id)
);
do $$ declare t text; begin
 foreach t in array array['pilot_orgs','pilot_org_members','pilot_listings','pilot_audit','pilot_blocks','pilot_reports','pilot_appeals','pilot_support','pilot_flags','pilot_interests'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on table public.%I from public, anon, authenticated',t);
 end loop;
end $$;

create function public.pilot_is_reviewer() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.role_memberships where owner_id=auth.uid() and role_code in ('reviewer','operator'))
$$;
create function public.pilot_is_employer(p_org uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.pilot_org_members where org_id=p_org and user_id=auth.uid())
$$;
create function public.pilot_link_ok(p_link text,p_host text) returns boolean language sql immutable set search_path='' as $$
 select split_part(p_link,'/',1)='https:' and split_part(p_link,'/',2)='' and split_part(p_link,'/',3)=p_host and p_link !~ '[[:space:][:cntrl:]]' and position('@' in p_link)=0
$$;
create function public.pilot_consent_current(p_worker uuid,p_org uuid,p_listing uuid,p_receipt uuid) returns boolean
 language sql stable security definer set search_path='' as $$
 select coalesce((select c.id=p_receipt and c.decision='grant' and c.notice_version=1 from public.consent_events c
 where c.owner_id=p_worker and c.purpose='share' and c.recipient=p_org::text||'_'||p_listing::text
 order by c.occurred_at desc, case when c.decision='revoke' then 1 else 0 end desc, c.id desc limit 1),false)
$$;
create function public.pilot_view() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); reviewer boolean:=public.pilot_is_reviewer(); employer boolean; begin
 if u is null then raise exception 'Sign in required' using errcode='42501'; end if;
 employer:=exists(select 1 from public.pilot_org_members where user_id=u);
 return jsonb_build_object(
 'reviewer',reviewer,'employer',employer,
 'orgs',coalesce((select jsonb_agg(jsonb_build_object('id',o.id,'name',o.name,'host',o.host,'verified',o.verified,'can_submit',public.pilot_is_employer(o.id))) from public.pilot_orgs o where reviewer or public.pilot_is_employer(o.id)),'[]'::jsonb),
 'listings',coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'org_id',l.org_id,'org_name',o.name,'title',l.title,'kind',l.kind,'link',l.link,'fee_paise',l.fee_paise,'expires_at',l.expires_at,'status',case when l.expires_at<=now() and l.status in ('published','submitted') then 'quarantined' else l.status end,'reason',case when l.expires_at<=now() and l.status in ('published','submitted') then 'expired' else l.reason end,'own_org',public.pilot_is_employer(l.org_id)))
 from public.pilot_listings l join public.pilot_orgs o on o.id=l.org_id where reviewer or public.pilot_is_employer(l.org_id) or (l.status='published' and l.expires_at>now() and o.verified and not exists(select 1 from public.pilot_blocks b where b.owner_id=u and b.org_id=l.org_id))),'[]'::jsonb),
 'interests',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'listing_id',i.listing_id,'org_id',i.org_id,'purpose','application-interest','own',i.worker_id=u))
 from public.pilot_interests i join public.pilot_listings l on l.id=i.listing_id where i.worker_id=u or (public.pilot_is_employer(i.org_id) and (select enabled from public.pilot_flags where code='application-interest') and public.pilot_consent_current(i.worker_id,i.org_id,i.listing_id,i.consent_id) and l.status='published' and l.expires_at>now() and exists(select 1 from public.pilot_orgs o where o.id=i.org_id and o.verified) and not exists(select 1 from public.pilot_blocks b where b.owner_id=i.worker_id and b.org_id=i.org_id))),'[]'::jsonb),
 'blocks',coalesce((select jsonb_agg(org_id) from public.pilot_blocks where owner_id=u),'[]'::jsonb),
 'reports',case when reviewer then coalesce((select jsonb_agg(jsonb_build_object('listing_id',listing_id,'reason',reason)) from public.pilot_reports),'[]'::jsonb) else '[]'::jsonb end,
 'appeals',coalesce((select jsonb_agg(jsonb_build_object('listing_id',listing_id,'reason',reason,'status',status)) from public.pilot_appeals where reviewer or public.pilot_is_employer(org_id)),'[]'::jsonb),
 'audit',case when reviewer then coalesce((select jsonb_agg(jsonb_build_object('listing_id',listing_id,'org_id',org_id,'action',action,'reason',reason,'happened_at',happened_at)) from public.pilot_audit),'[]'::jsonb) else '[]'::jsonb end,
 'support',case when reviewer then coalesce((select jsonb_agg(jsonb_build_object('id',id,'reason',reason,'status',status,'created_at',created_at)) from public.pilot_support),'[]'::jsonb) else '[]'::jsonb end,
 'flags',coalesce((select jsonb_object_agg(code,enabled) from public.pilot_flags),'{}'::jsonb));
end $$;
create function public.pilot_review_source(p_org uuid,p_verified boolean) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not public.pilot_is_reviewer() or public.pilot_is_employer(p_org) then raise exception 'Independent reviewer required' using errcode='42501'; end if;
 update public.pilot_orgs set verified=p_verified where id=p_org;
 if not found then raise exception 'Unknown source' using errcode='22023'; end if;
 insert into public.pilot_audit(org_id,actor,action,reason) values(p_org,auth.uid(),'source-review',case when p_verified then 'verified-synthetic-source' else 'revoked' end);
 if not p_verified then
  with removed as (update public.pilot_listings set status='quarantined',reason='source-revoked' where org_id=p_org and status='published' returning id)
  insert into public.pilot_audit(listing_id,org_id,actor,action,reason) select id,p_org,auth.uid(),'quarantine','source-revoked' from removed;
 end if;
 return true;
end $$;
create function public.pilot_flag(p_code text,p_enabled boolean) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not public.pilot_is_reviewer() then raise exception 'Reviewer required' using errcode='42501'; end if;
 update public.pilot_flags set enabled=p_enabled where code=p_code;
 if not found then raise exception 'Unknown flag' using errcode='22023'; end if;
 insert into public.pilot_audit(actor,action,reason) values(auth.uid(),'feature-flag',p_code);
 return true;
end $$;
create function public.pilot_submit_listing(p_org uuid,p_title text,p_kind text,p_link text,p_fee integer,p_expires timestamptz,p_flagged boolean) returns uuid language plpgsql security definer set search_path='' as $$
declare h text; why text:=''; v uuid; begin
 if not public.pilot_is_employer(p_org) then raise exception 'Employer membership required' using errcode='42501'; end if;
 if not (select enabled from public.pilot_flags where code='listing-submissions') then raise exception 'Submissions disabled' using errcode='42501'; end if;
 if p_title is null or length(trim(p_title)) not between 1 and 100 or p_kind not in ('job','shift','training') or p_link is null or length(p_link)>300 or p_fee is null or p_fee<0 or p_expires is null or p_flagged is null then raise exception 'Invalid listing' using errcode='22023'; end if;
 select host into h from public.pilot_orgs where id=p_org;
 -- Serialize submissions and approval by org, preventing concurrent duplicate publication.
 perform 1 from public.pilot_orgs where id=p_org for update;
 why:=case when p_flagged then 'scam-risk' when p_fee>0 then 'upfront-fee' when p_expires<=now() then 'expired' when not public.pilot_link_ok(p_link,h) then 'unverified-link' when exists(select 1 from public.pilot_listings where org_id=p_org and lower(title)=lower(trim(p_title)) and link=p_link and status in ('submitted','published')) then 'duplicate' else '' end;
 insert into public.pilot_listings(org_id,title,kind,link,fee_paise,expires_at,flagged,status,reason) values(p_org,trim(p_title),p_kind,p_link,p_fee,p_expires,p_flagged,case when why='' then 'submitted' else 'quarantined' end,why) returning id into v;
 insert into public.pilot_audit(listing_id,org_id,actor,action,reason) values(v,p_org,auth.uid(),'submission',why);
 return v;
end $$;
create function public.pilot_moderate(p_listing uuid,p_action text) returns boolean language plpgsql security definer set search_path='' as $$
declare l public.pilot_listings%rowtype; o public.pilot_orgs%rowtype; new_status text; why text; begin
 if not public.pilot_is_reviewer() then raise exception 'Reviewer required' using errcode='42501'; end if;
 select * into l from public.pilot_listings where id=p_listing;
 if not found then raise exception 'Unknown listing' using errcode='22023'; end if;
 if public.pilot_is_employer(l.org_id) then raise exception 'Independent reviewer required' using errcode='42501'; end if;
 select * into o from public.pilot_orgs where id=l.org_id for update;
 select * into l from public.pilot_listings where id=p_listing for update;
 if p_action='publish' then
  if l.status<>'submitted' or not o.verified or l.flagged or l.fee_paise>0 or l.expires_at<=now() or not public.pilot_link_ok(l.link,o.host) or exists(select 1 from public.pilot_listings p where p.org_id=l.org_id and p.id<>l.id and lower(p.title)=lower(l.title) and p.link=l.link and p.status='published') then raise exception 'Listing cannot publish' using errcode='22023'; end if;
  new_status:='published';why:='reviewed-synthetic';
 elsif p_action='quarantine' then new_status:='quarantined';why:=case when l.expires_at<=now() then 'expired' else 'reviewer-risk' end;
 elsif p_action='remove' then new_status:='removed';why:='reviewer-takedown';
 else raise exception 'Invalid review action' using errcode='22023'; end if;
 update public.pilot_listings set status=new_status,reason=why where id=l.id;
 insert into public.pilot_audit(listing_id,org_id,actor,action,reason) values(l.id,l.org_id,auth.uid(),p_action,why);
 return true;
end $$;
create function public.pilot_report(p_listing uuid,p_reason text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.pilot_listings l join public.pilot_orgs o on o.id=l.org_id where l.id=p_listing and l.status='published' and l.expires_at>now() and o.verified) then raise exception 'Visible listing required' using errcode='42501'; end if;
 insert into public.pilot_reports(owner_id,listing_id,reason) values(auth.uid(),p_listing,p_reason) on conflict do nothing; return true;
end $$;
create function public.pilot_block(p_org uuid,p_block boolean) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.pilot_orgs where id=p_org) then raise exception 'Source required' using errcode='42501'; end if;
 if p_block then insert into public.pilot_blocks(owner_id,org_id) values(auth.uid(),p_org) on conflict do nothing;
 else delete from public.pilot_blocks where owner_id=auth.uid() and org_id=p_org; end if; return true;
end $$;
create function public.pilot_appeal(p_listing uuid,p_reason text) returns boolean language plpgsql security definer set search_path='' as $$
declare o uuid; begin
 select org_id into o from public.pilot_listings where id=p_listing and status in ('quarantined','removed');
 if o is null or not public.pilot_is_employer(o) then raise exception 'Own removed listing required' using errcode='42501'; end if;
 insert into public.pilot_appeals(listing_id,org_id,reason) values(p_listing,o,p_reason) on conflict(listing_id) do update set reason=excluded.reason,status='open',created_at=now(); return true;
end $$;
create function public.pilot_support_request(p_reason text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
 insert into public.pilot_support(owner_id,reason) values(auth.uid(),p_reason); return true;
end $$;
create function public.pilot_review_appeal(p_listing uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare o uuid; begin
 select org_id into o from public.pilot_appeals where listing_id=p_listing;
 if o is null or not public.pilot_is_reviewer() or public.pilot_is_employer(o) then raise exception 'Independent reviewer required' using errcode='42501'; end if;
 update public.pilot_appeals set status='reviewed' where listing_id=p_listing;
 insert into public.pilot_audit(listing_id,org_id,actor,action,reason) values(p_listing,o,auth.uid(),'appeal-reviewed','no-automatic-publication');
 return true;
end $$;
create function public.pilot_review_support(p_id uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not public.pilot_is_reviewer() then raise exception 'Reviewer required' using errcode='42501'; end if;
 update public.pilot_support set status='reviewed' where id=p_id;
 if not found then raise exception 'Unknown support item' using errcode='22023'; end if;
 insert into public.pilot_audit(actor,action,reason) values(auth.uid(),'support-reviewed','synthetic-request');
 return true;
end $$;
create function public.pilot_share_interest(p_listing uuid,p_receipt uuid,p_confirmed boolean) returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); o uuid; v uuid; begin
 if u is null or p_confirmed is distinct from true or not (select enabled from public.pilot_flags where code='application-interest') then raise exception 'Explicit sharing disabled or declined' using errcode='42501'; end if;
 select l.org_id into o from public.pilot_listings l join public.pilot_orgs g on g.id=l.org_id where l.id=p_listing and l.status='published' and l.expires_at>now() and g.verified;
 if o is null or not public.pilot_consent_current(u,o,p_listing,p_receipt) or exists(select 1 from public.pilot_blocks b where b.owner_id=u and b.org_id=o) then raise exception 'Recipient consent or listing unavailable' using errcode='42501'; end if;
 insert into public.pilot_interests(worker_id,org_id,listing_id,consent_id) values(u,o,p_listing,p_receipt)
 on conflict(worker_id,listing_id) do update set consent_id=excluded.consent_id returning id into v; return v;
end $$;

-- All helper functions are private; only narrowly scoped RPCs are executable.
revoke all on function public.pilot_is_reviewer(),public.pilot_is_employer(uuid),public.pilot_link_ok(text,text),public.pilot_consent_current(uuid,uuid,uuid,uuid) from public,anon,authenticated;
revoke all on function public.pilot_view(),public.pilot_review_source(uuid,boolean),public.pilot_flag(text,boolean),public.pilot_submit_listing(uuid,text,text,text,integer,timestamptz,boolean),public.pilot_moderate(uuid,text),public.pilot_report(uuid,text),public.pilot_block(uuid,boolean),public.pilot_appeal(uuid,text),public.pilot_support_request(text),public.pilot_review_appeal(uuid),public.pilot_review_support(uuid),public.pilot_share_interest(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.pilot_view(),public.pilot_review_source(uuid,boolean),public.pilot_flag(text,boolean),public.pilot_submit_listing(uuid,text,text,text,integer,timestamptz,boolean),public.pilot_moderate(uuid,text),public.pilot_report(uuid,text),public.pilot_block(uuid,boolean),public.pilot_appeal(uuid,text),public.pilot_support_request(text),public.pilot_review_appeal(uuid),public.pilot_review_support(uuid),public.pilot_share_interest(uuid,uuid,boolean) to authenticated;
commit;
