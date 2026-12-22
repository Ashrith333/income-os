-- Local pilot foundation. All client-visible records are scoped to auth.uid().
-- Data belongs to fictional test workers until a separate deployment gate passes.
begin;

create table public.profiles (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  city text not null check (char_length(btrim(city)) between 1 and 80),
  locale text not null default 'en-IN' check (locale in ('en-IN','kn-IN','hi-IN','te-IN','ta-IN')),
  version bigint not null default 1 check (version > 0),
  created_at timestamptz not null default now()
);

create table public.user_platforms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  platform_code text not null check (platform_code ~ '^[a-z][a-z0-9_-]{0,39}$'),
  work_role text not null check (work_role in ('auto','cab','courier','other')),
  city text not null check (char_length(btrim(city)) between 1 and 80),
  self_reported_status text not null check (self_reported_status in ('approved','pending','not_registered')),
  version bigint not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  unique (owner_id, platform_code, work_role, city)
);

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 80),
  vehicle_class text not null check (vehicle_class in ('auto','cab','two_wheeler','bicycle','other')),
  cost_paise_per_km integer not null check (cost_paise_per_km between 0 and 100000),
  version bigint not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  unique (owner_id,id)
);

create table public.shifts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  vehicle_id uuid,
  starts_at timestamptz not null,
  ends_at timestamptz check (ends_at >= starts_at),
  version bigint not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  unique (owner_id,id),
  foreign key (owner_id,vehicle_id) references public.vehicles(owner_id,id) on delete set null (vehicle_id)
);
create index shifts_owner_start_idx on public.shifts(owner_id, starts_at desc);

create table public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  shift_id uuid,
  client_mutation_id uuid not null,
  direction text not null check (direction in ('income','expense')),
  amount_paise bigint not null check (amount_paise between 1 and 100000000000),
  category text not null check (category in ('ride','delivery','fuel','rental','charging','other')),
  occurred_at timestamptz not null,
  version bigint not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  unique (owner_id,client_mutation_id),
  foreign key (owner_id,shift_id) references public.shifts(owner_id,id) on delete set null (shift_id)
);
create index ledger_owner_time_idx on public.ledger_entries(owner_id, occurred_at desc);
create index ledger_owner_shift_idx on public.ledger_entries(owner_id, shift_id);
create index shifts_owner_vehicle_idx on public.shifts(owner_id, vehicle_id);

create table public.consent_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  purpose text not null check (purpose in ('sync','demand','share')),
  notice_version integer not null check (notice_version > 0),
  decision text not null check (decision in ('grant','revoke')),
  recipient text check (recipient ~ '^[a-zA-Z0-9_-]{1,80}$'),
  occurred_at timestamptz not null default now(),
  client_mutation_id uuid not null,
  check ((purpose = 'share') = (recipient is not null)),
  unique (owner_id,client_mutation_id)
);
create index consent_owner_time_idx on public.consent_events(owner_id, occurred_at desc);

-- Reserved for server assignment. No client grant or mutation policy.
create table public.role_memberships (
  owner_id uuid not null references auth.users(id) on delete cascade,
  role_code text not null check (role_code in ('reviewer','operator')),
  primary key (owner_id,role_code)
);

create function public.worker_foundation_bump_version()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.version := old.version + 1;
  return new;
end;
$$;
revoke all on function public.worker_foundation_bump_version() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['profiles','user_platforms','vehicles','shifts','ledger_entries','consent_events','role_memberships'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
  end loop;
  foreach t in array array['profiles','user_platforms','vehicles','shifts','ledger_entries'] loop
    execute format('grant select, delete on table public.%I to authenticated', t);
    execute format('create policy owner_select on public.%I for select to authenticated using (owner_id = (select auth.uid()))', t);
    execute format('create policy owner_insert on public.%I for insert to authenticated with check (owner_id = (select auth.uid()))', t);
    execute format('create policy owner_update on public.%I for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', t);
    execute format('create policy owner_delete on public.%I for delete to authenticated using (owner_id = (select auth.uid()))', t);
    execute format('create trigger bump_version before update on public.%I for each row execute function public.worker_foundation_bump_version()', t);
  end loop;
end;
$$;

-- IDs may be chosen offline for new records; identity, version and creation time are not editable.
grant insert (display_name,city,locale), update (display_name,city,locale) on public.profiles to authenticated;
grant insert (id,platform_code,work_role,city,self_reported_status), update (self_reported_status) on public.user_platforms to authenticated;
grant insert (id,label,vehicle_class,cost_paise_per_km), update (label,vehicle_class,cost_paise_per_km) on public.vehicles to authenticated;
grant insert (id,vehicle_id,starts_at,ends_at), update (vehicle_id,starts_at,ends_at) on public.shifts to authenticated;
grant insert (id,shift_id,client_mutation_id,direction,amount_paise,category,occurred_at),
  update (shift_id,direction,amount_paise,category,occurred_at) on public.ledger_entries to authenticated;

grant select on public.consent_events to authenticated;
create policy owner_select on public.consent_events for select to authenticated
  using (owner_id = (select auth.uid()));

-- An append-only caller-scoped journal. Does not activate sharing or authorize another feature.
create function public.record_worker_consent(
  p_purpose text, p_notice_version integer, p_decision text,
  p_recipient text, p_client_mutation_id uuid
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_owner uuid := auth.uid();
  v_existing public.consent_events%rowtype;
  v_id uuid;
begin
  if v_owner is null then
    raise exception 'Authenticated worker required.' using errcode = '42501';
  end if;
  insert into public.consent_events(owner_id,purpose,notice_version,decision,recipient,client_mutation_id)
    values(v_owner,p_purpose,p_notice_version,p_decision,p_recipient,p_client_mutation_id)
    on conflict (owner_id,client_mutation_id) do nothing
    returning id into v_id;
  if v_id is not null then
    return v_id;
  end if;
  select * into strict v_existing from public.consent_events
    where owner_id = v_owner and client_mutation_id = p_client_mutation_id;
  if row(v_existing.purpose,v_existing.notice_version,v_existing.decision,v_existing.recipient)
     is distinct from row(p_purpose,p_notice_version,p_decision,p_recipient) then
    raise exception 'Consent mutation payload changed.' using errcode = '22023';
  end if;
  return v_existing.id;
end;
$$;
revoke all on function public.record_worker_consent(text,integer,text,text,uuid) from public, anon, authenticated;
grant execute on function public.record_worker_consent(text,integer,text,text,uuid) to authenticated;

commit;
