-- Run in a fresh seeded local database. Assertions fail the process; all test writes roll back.
begin;
select '1..1' as tap;
set local role authenticated;
set local "request.jwt.claim.sub" = '00000000-0000-4000-8000-000000000001';
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
declare
  a constant uuid := '00000000-0000-4000-8000-000000000001';
  b constant uuid := '00000000-0000-4000-8000-000000000002';
  t text;
  n bigint;
  sql text;
  consent1 uuid;
  consent2 uuid;
begin
  foreach t in array array['profiles','user_platforms','vehicles','shifts','ledger_entries','consent_events'] loop
    execute format('select count(*) from public.%I', t) into n;
    if n <> 1 then raise exception 'Expected exactly one own row on %, got %',t,n; end if;
    execute format('select count(*) from public.%I where owner_id = $1', t) into n using b;
    if n <> 0 then raise exception 'Cross-user read leak on %',t; end if;
  end loop;
  foreach t in array array['profiles','user_platforms','vehicles','shifts','ledger_entries'] loop
    execute format('delete from public.%I where owner_id = $1', t) using b;
    get diagnostics n = row_count;
    if n <> 0 then raise exception 'Cross-user deletion on %',t; end if;
  end loop;
  foreach sql in array array[
    'update public.profiles set city = ''Other'' where owner_id = $1',
    'update public.user_platforms set self_reported_status = ''pending'' where owner_id = $1',
    'update public.vehicles set label = ''Other'' where owner_id = $1',
    'update public.shifts set ends_at = starts_at where owner_id = $1',
    'update public.ledger_entries set amount_paise = 123 where owner_id = $1'
  ] loop
    execute sql using b;
    get diagnostics n = row_count;
    if n <> 0 then raise exception 'Cross-user update: %',sql; end if;
  end loop;
  foreach t in array array['profiles','user_platforms','vehicles','shifts','ledger_entries'] loop
    begin
      execute format('insert into public.%I (owner_id) values ($1)', t) using b;
      raise exception 'Forged insert not denied on %',t;
    exception when insufficient_privilege then null;
    end;
    begin
      execute format('update public.%I set owner_id = $1 where owner_id = $2', t) using b,a;
      raise exception 'Forged transfer not denied on %',t;
    exception when insufficient_privilege then null;
    end;
  end loop;
  foreach sql in array array[
    'insert into public.role_memberships(owner_id,role_code) values (auth.uid(),''operator'')',
    'select * from public.role_memberships',
    'delete from public.consent_events where owner_id = auth.uid()',
    'update public.consent_events set decision = ''revoke'' where owner_id = auth.uid()',
    'insert into public.consent_events(owner_id) values (auth.uid())'
  ] loop
    begin
      execute sql;
      raise exception 'Protected command succeeded: %',sql;
    exception when insufficient_privilege then null;
    end;
  end loop;
  begin
    insert into public.shifts(vehicle_id,starts_at) values ('00000000-0000-4000-8001-000000000002',now());
    raise exception 'Cross-owner vehicle accepted';
  exception when foreign_key_violation then null;
  end;
  begin
    insert into public.ledger_entries(shift_id,client_mutation_id,direction,amount_paise,category,occurred_at)
      values ('00000000-0000-4000-8002-000000000002',gen_random_uuid(),'income',12000,'ride',now());
    raise exception 'Cross-owner shift accepted';
  exception when foreign_key_violation then null;
  end;
  begin
    insert into public.ledger_entries(client_mutation_id,direction,amount_paise,category,occurred_at)
      values (gen_random_uuid(),'income',0,'ride',now());
    raise exception 'Zero amount accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.ledger_entries(client_mutation_id,direction,amount_paise,category,occurred_at)
      values ('00000000-0000-4000-8003-000000000001','income',12000,'ride',now());
    raise exception 'Duplicate mutation accepted';
  exception when unique_violation then null;
  end;
  update public.profiles set display_name = 'Fixture A edited' where owner_id = a;
  if (select version from public.profiles where owner_id = a) <> 2 then
    raise exception 'Version not advanced';
  end if;
  insert into public.vehicles(id,label,vehicle_class,cost_paise_per_km)
    values ('00000000-0000-4000-8011-000000000001','Temporary','bicycle',0);
  if not exists (select from public.vehicles where id='00000000-0000-4000-8011-000000000001' and owner_id=a) then
    raise exception 'Own insert failed';
  end if;
  delete from public.vehicles where id='00000000-0000-4000-8011-000000000001';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'Own delete failed'; end if;
  consent1 := public.record_worker_consent('sync',1,'revoke',null,'00000000-0000-4000-8004-000000000011');
  consent2 := public.record_worker_consent('sync',1,'revoke',null,'00000000-0000-4000-8004-000000000011');
  if consent1 is distinct from consent2 or (select count(*) from public.consent_events) <> 2 then
    raise exception 'Consent replay created a duplicate';
  end if;
  begin
    perform public.record_worker_consent('sync',1,'grant',null,'00000000-0000-4000-8004-000000000011');
    raise exception 'Conflicting mutation reused';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.record_worker_consent('share',1,'grant',null,gen_random_uuid());
    raise exception 'Share consent without recipient accepted';
  exception when check_violation then null;
  end;
end
$$;

set local "request.jwt.claim.sub" = '00000000-0000-4000-8000-000000000002';
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';
do $$
begin
  if (select count(*) from public.consent_events) <> 1 or (select count(*) from public.profiles) <> 1 then
    raise exception 'Role switch exposed prior worker data';
  end if;
  perform public.record_worker_consent('sync',1,'grant',null,'00000000-0000-4000-8004-000000000011');
  if (select count(*) from public.consent_events) <> 2 then
    raise exception 'Worker mutation IDs did not isolate';
  end if;
end
$$;

set local role anon;
set local "request.jwt.claim.sub" = '';
set local "request.jwt.claims" = '{"role":"anon"}';
do $$
declare t text;
begin
  foreach t in array array['profiles','user_platforms','vehicles','shifts','ledger_entries','consent_events','role_memberships'] loop
    begin
      execute format('select * from public.%I', t);
      raise exception 'Anonymous read on %',t;
    exception when insufficient_privilege then null;
    end;
  end loop;
  begin
    perform public.record_worker_consent('sync',1,'grant',null,gen_random_uuid());
    raise exception 'Anonymous consent allowed';
  exception when insufficient_privilege then null;
  end;
end
$$;
reset role;
do $$
declare
  a constant uuid := '00000000-0000-4000-8000-000000000001';
  b constant uuid := '00000000-0000-4000-8000-000000000002';
  t text;
  n bigint;
begin
  delete from public.shifts where owner_id = a;
  if not exists (select from public.ledger_entries where owner_id = a and shift_id is null) then
    raise exception 'Deleting a shift removed its earnings history';
  end if;
  delete from auth.users where id = a;
  foreach t in array array['profiles','user_platforms','vehicles','shifts','ledger_entries','consent_events','role_memberships'] loop
    execute format('select count(*) from public.%I where owner_id = $1',t) into n using a;
    if n <> 0 then raise exception 'Account deletion retained rows on %',t; end if;
  end loop;
  if not exists (select from public.profiles where owner_id = b) then
    raise exception 'Account deletion removed another worker';
  end if;
end
$$;
select 'ok 1 - worker foundation ownership, constraints and consent' as tap;
rollback;
