begin;
-- Synthetic import receipt only. No network listener, real provider credentials,
-- or automatic publication. The local adapter validates signed fixture events.
create table public.pilot_import_receipts(
 org_id uuid not null references public.pilot_orgs(id),
 source_code text not null check(source_code ~ '^[a-zA-Z0-9_-]{1,80}$'),
 external_id text not null check(external_id ~ '^[a-zA-Z0-9_-]{1,80}$'),
 listing_id uuid not null references public.pilot_listings(id),
 payload jsonb not null,
 imported_at timestamptz not null default now(),
 primary key(org_id,source_code,external_id)
);
alter table public.pilot_import_receipts enable row level security;
revoke all on table public.pilot_import_receipts from public,anon,authenticated;
create function public.pilot_import_fixture_listing(
 p_org uuid,p_source text,p_external text,p_provenance text,p_title text,p_kind text,p_link text,p_expires timestamptz,p_pay integer,p_pay_unit text,p_fee integer
) returns uuid language plpgsql security definer set search_path='' as $$
declare receipt public.pilot_import_receipts%rowtype; payload jsonb; v uuid; begin
 if not public.pilot_is_employer(p_org) then raise exception 'Employer membership required' using errcode='42501'; end if;
 if p_source is null or p_source !~ '^[a-zA-Z0-9_-]{1,80}$' or p_external is null or p_external !~ '^[a-zA-Z0-9_-]{1,80}$' or p_provenance is null or p_provenance !~ '^[a-zA-Z0-9_-]{1,80}$' or p_kind not in ('job','shift','training') or (p_pay is not null and (p_pay<0 or p_pay>100000000)) or p_pay_unit not in ('unknown','hour','shift','month','task') or p_fee is null or p_fee<0 or p_fee>100000000 then
 raise exception 'Invalid synthetic import' using errcode='22023'; end if;
 perform 1 from public.pilot_orgs where id=p_org for update;
 payload:=jsonb_build_object('provenance',p_provenance,'title',p_title,'kind',p_kind,'link',p_link,'expires_at',p_expires,'pay_paise',p_pay,'pay_unit',p_pay_unit,'upfront_fee_paise',p_fee);
 select * into receipt from public.pilot_import_receipts r where r.org_id=p_org and r.source_code=p_source and r.external_id=p_external;
 if found then
   if receipt.payload is distinct from payload then raise exception 'Conflicting imported record; submit explicit reviewed correction' using errcode='22023'; end if;
   return receipt.listing_id;
 end if;
 v:=public.pilot_submit_listing(p_org,p_title,p_kind,p_link,p_fee,p_expires,false);
 insert into public.pilot_import_receipts(org_id,source_code,external_id,listing_id,payload) values(p_org,p_source,p_external,v,payload);
 return v;
end $$;
revoke all on function public.pilot_import_fixture_listing(uuid,text,text,text,text,text,text,timestamptz,integer,text,integer) from public,anon,authenticated;
grant execute on function public.pilot_import_fixture_listing(uuid,text,text,text,text,text,text,timestamptz,integer,text,integer) to authenticated;
commit;
