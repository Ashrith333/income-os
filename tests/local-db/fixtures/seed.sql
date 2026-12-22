-- Synthetic local CLI seed only. No credentials or real worker data.
insert into auth.users(id,aud,role,email,created_at,updated_at) values
 ('00000000-0000-4000-8000-000000000001','authenticated','authenticated','worker-a@example.invalid',now(),now()),
 ('00000000-0000-4000-8000-000000000002','authenticated','authenticated','worker-b@example.invalid',now(),now());
insert into public.profiles(owner_id,display_name,city) values
 ('00000000-0000-4000-8000-000000000001','Fictional Worker A','Bengaluru'),
 ('00000000-0000-4000-8000-000000000002','Fictional Worker B','Bengaluru');
insert into public.user_platforms(owner_id,platform_code,work_role,city,self_reported_status) values
 ('00000000-0000-4000-8000-000000000001','fictional-one','auto','Bengaluru','approved'),
 ('00000000-0000-4000-8000-000000000002','fictional-one','auto','Bengaluru','pending');
insert into public.vehicles(id,owner_id,label,vehicle_class,cost_paise_per_km) values
 ('00000000-0000-4000-8001-000000000001','00000000-0000-4000-8000-000000000001','Fixture A','auto',400),
 ('00000000-0000-4000-8001-000000000002','00000000-0000-4000-8000-000000000002','Fixture B','auto',500);
insert into public.shifts(id,owner_id,vehicle_id,starts_at) values
 ('00000000-0000-4000-8002-000000000001','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8001-000000000001','2026-01-01T08:00:00Z'),
 ('00000000-0000-4000-8002-000000000002','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8001-000000000002','2026-01-01T08:00:00Z');
insert into public.ledger_entries(owner_id,shift_id,client_mutation_id,direction,amount_paise,category,occurred_at) values
 ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8002-000000000001','00000000-0000-4000-8003-000000000001','income',18000,'ride','2026-01-01T08:15:00Z'),
 ('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8002-000000000002','00000000-0000-4000-8003-000000000002','income',17000,'ride','2026-01-01T08:15:00Z');
insert into public.consent_events(owner_id,purpose,notice_version,decision,client_mutation_id) values
 ('00000000-0000-4000-8000-000000000001','sync',1,'grant','00000000-0000-4000-8004-000000000001'),
 ('00000000-0000-4000-8000-000000000002','sync',1,'revoke','00000000-0000-4000-8004-000000000001');
