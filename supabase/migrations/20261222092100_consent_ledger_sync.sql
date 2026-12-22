begin;
-- Consent-gated local-first sync RPCs. No production activation. Server epoch
-- rejects retries queued before pause/revocation/deletion; tombstones reject
-- recreation of previously deleted deterministic record IDs.
create table public.worker_sync_state(
 owner_id uuid primary key references auth.users(id) on delete cascade,
 epoch bigint not null default 0 check(epoch>=0),
 status text not null default 'paused' check(status in ('enabled','paused','revoked','history-deleted','account-deletion-requested')),
 consent_id uuid references public.consent_events(id),
 updated_at timestamptz not null default now()
);
create table public.worker_sync_tombstones(
 owner_id uuid not null references auth.users(id) on delete cascade,
 client_mutation_id uuid not null,
 deleted_at timestamptz not null default now(),primary key(owner_id,client_mutation_id)
);
create table public.worker_sync_control_receipts(
 owner_id uuid not null references auth.users(id) on delete cascade,
 request_id uuid not null, action text not null, consent_id uuid,
 created_at timestamptz not null default now(),primary key(owner_id,request_id)
);
alter table public.worker_sync_state enable row level security;
alter table public.worker_sync_tombstones enable row level security;
alter table public.worker_sync_control_receipts enable row level security;
revoke all on table public.worker_sync_state,public.worker_sync_tombstones,public.worker_sync_control_receipts from public,anon,authenticated;
-- R24 disposable CRUD was a development foundation, not a production sync pathway.
-- All post-migration ledger mutations must use the consent/epoch checked RPCs.
-- PostgreSQL column-level grants need explicit revocation as well.
revoke insert,update,delete on public.ledger_entries from public,anon,authenticated;
revoke insert(id,shift_id,client_mutation_id,direction,amount_paise,category,occurred_at),
 update(shift_id,direction,amount_paise,category,occurred_at) on public.ledger_entries from authenticated;

create function public.worker_sync_consent(p_owner uuid,p_receipt uuid,p_decision text) returns boolean
 language sql stable security definer set search_path='' as $$
 select coalesce((select c.id=p_receipt and c.notice_version=2 and c.decision=p_decision
 from public.consent_events c where c.owner_id=p_owner and c.purpose='sync' and c.recipient is null
 order by c.occurred_at desc,case when c.decision='revoke' then 1 else 0 end desc,c.id desc limit 1),false)
$$;
create function public.worker_sync_status() returns jsonb language plpgsql stable security definer set search_path='' as $$
 declare u uuid:=auth.uid(); s public.worker_sync_state%rowtype; begin
 if u is null then raise exception 'Sign in required' using errcode='42501'; end if;
 select * into s from public.worker_sync_state where owner_id=u;
 return jsonb_build_object('epoch',coalesce(s.epoch,0),'status',coalesce(s.status,'paused'),
  'receipt_current',case when s.status='enabled' then public.worker_sync_consent(u,s.consent_id,'grant') else false end,
  'record_count',(select count(*) from public.ledger_entries where owner_id=u),
  'account_deletion',case when s.status='account-deletion-requested' then 'requested-not-confirmed' else 'not-requested' end);
end $$;
create function public.worker_sync_control(p_action text,p_receipt uuid,p_request uuid,p_confirmed boolean) returns jsonb
 language plpgsql security definer set search_path='' as $$
 declare u uuid:=auth.uid(); s public.worker_sync_state%rowtype; prior public.worker_sync_control_receipts%rowtype; next_status text; begin
 if u is null or p_confirmed is distinct from true then raise exception 'Explicit worker confirmation required' using errcode='42501'; end if;
 if p_request is null or p_action is null or p_action not in ('enable','pause','revoke','delete-history','request-account-deletion') then raise exception 'Invalid action' using errcode='22023'; end if;
 insert into public.worker_sync_state(owner_id) values(u) on conflict(owner_id) do nothing;
 select * into s from public.worker_sync_state where owner_id=u for update;
 select * into prior from public.worker_sync_control_receipts where owner_id=u and request_id=p_request;
 if found then
  if row(prior.action,prior.consent_id) is distinct from row(p_action,p_receipt) then raise exception 'Control ID reused' using errcode='22023'; end if;
  -- A replay cannot roll epoch back or resurrect a retired grant.
  return public.worker_sync_status();
 end if;
 if s.status='account-deletion-requested' and p_action<>'request-account-deletion' then raise exception 'Account deletion pending' using errcode='42501'; end if;
 if p_action='enable' then
  if not public.worker_sync_consent(u,p_receipt,'grant') then raise exception 'Current sync consent required' using errcode='42501'; end if;
  -- A prior grant cannot be silently reused after a stop, even if latest consent
  -- still says grant after explicit pause/history deletion.
  if s.status<>'enabled' and s.consent_id=p_receipt then raise exception 'New consent required after stopping sync' using errcode='42501'; end if;
  next_status:='enabled';
 elsif p_action='revoke' then
  if not public.worker_sync_consent(u,p_receipt,'revoke') then raise exception 'Current revoke receipt required' using errcode='42501'; end if;
  next_status:='revoked';
 elsif p_action='pause' then
  if p_receipt is not null then raise exception 'Unexpected receipt' using errcode='22023'; end if;
  next_status:='paused';
 else
  if p_receipt is not null then raise exception 'Unexpected receipt' using errcode='22023'; end if;
  insert into public.worker_sync_tombstones(owner_id,client_mutation_id)
   select u,client_mutation_id from public.ledger_entries where owner_id=u on conflict do nothing;
  delete from public.ledger_entries where owner_id=u;
  next_status:=case when p_action='request-account-deletion' then 'account-deletion-requested' else 'history-deleted' end;
 end if;
 if s.status<>next_status or (p_action in ('enable','revoke') and s.consent_id is distinct from p_receipt) then
  update public.worker_sync_state set epoch=epoch+1,status=next_status,
    consent_id=case when p_action in ('enable','revoke') then p_receipt else consent_id end,updated_at=now() where owner_id=u;
 end if;
 insert into public.worker_sync_control_receipts(owner_id,request_id,action,consent_id) values(u,p_request,p_action,p_receipt);
 return public.worker_sync_status();
end $$;
create function public.worker_sync_put(p_epoch bigint,p_mutation uuid,p_direction text,p_amount integer,p_category text,p_at timestamptz)
 returns text language plpgsql security definer set search_path='' as $$
 declare u uuid:=auth.uid(); s public.worker_sync_state%rowtype; old public.ledger_entries%rowtype; begin
 if u is null then raise exception 'Sign in required' using errcode='42501'; end if;
 select * into s from public.worker_sync_state where owner_id=u for update;
 if not found or s.status<>'enabled' or s.epoch is distinct from p_epoch or not public.worker_sync_consent(u,s.consent_id,'grant')
   then raise exception 'Sync paused, expired, revoked or stale epoch' using errcode='42501'; end if;
 if p_mutation is null or p_direction is null or p_direction not in ('income','expense') or p_amount is null or not p_amount between 1 and 100000000
   or p_category is null or p_category not in ('ride','delivery','fuel','rental','charging','other') or p_at is null
   then raise exception 'Invalid coarse record' using errcode='22023'; end if;
 if exists(select 1 from public.worker_sync_tombstones where owner_id=u and client_mutation_id=p_mutation) then return 'deleted'; end if;
 select * into old from public.ledger_entries where owner_id=u and client_mutation_id=p_mutation;
 if found then
  if row(old.direction,old.amount_paise,old.category,old.occurred_at) is distinct from row(p_direction,p_amount,p_category,p_at) then return 'conflict';end if;
  return 'existing';
 end if;
 insert into public.ledger_entries(owner_id,client_mutation_id,direction,amount_paise,category,occurred_at)
 values(u,p_mutation,p_direction,p_amount,p_category,p_at);
 return 'inserted';
end $$;
create function public.worker_sync_delete(p_epoch bigint,p_mutation uuid,p_confirmed boolean) returns text
 language plpgsql security definer set search_path='' as $$
 declare u uuid:=auth.uid(); s public.worker_sync_state%rowtype; begin
 if u is null or p_confirmed is distinct from true then raise exception 'Explicit deletion required' using errcode='42501'; end if;
 if p_mutation is null then raise exception 'Record ID required' using errcode='22023'; end if;
 insert into public.worker_sync_state(owner_id) values(u) on conflict(owner_id) do nothing;
 select * into s from public.worker_sync_state where owner_id=u for update;
 if s.epoch is distinct from p_epoch then raise exception 'Refresh deletion state' using errcode='42501'; end if;
 insert into public.worker_sync_tombstones(owner_id,client_mutation_id) values(u,p_mutation) on conflict do nothing;
 delete from public.ledger_entries where owner_id=u and client_mutation_id=p_mutation;
 return 'deleted';
end $$;
revoke all on function public.worker_sync_consent(uuid,uuid,text) from public,anon,authenticated;
revoke all on function public.worker_sync_status(),public.worker_sync_control(text,uuid,uuid,boolean),public.worker_sync_put(bigint,uuid,text,integer,text,timestamptz),public.worker_sync_delete(bigint,uuid,boolean) from public,anon,authenticated;
grant execute on function public.worker_sync_status(),public.worker_sync_control(text,uuid,uuid,boolean),public.worker_sync_put(bigint,uuid,text,integer,text,timestamptz),public.worker_sync_delete(bigint,uuid,boolean) to authenticated;
commit;
