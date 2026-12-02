-- BranchLab optional hosted gateway (03 §5, 07 §4 V7). One transaction.
--
-- * All five relations live in the non-exposed schema `branchlab`, owned by the NOLOGIN role
--   `branchlab_owner`. RLS is enabled and FORCED on every table.
-- * PUBLIC, anon, authenticated and service_role get no schema, table, sequence or function
--   privilege, including default privileges. No policy names them.
-- * Fixed SECURITY DEFINER routines in schema `branchlab_api` run as `branchlab_gateway`
--   (NOLOGIN, not superuser, not BYPASSRLS, not the table owner) with a fixed search path and
--   schema-qualified objects. RLS policies and SQL grants give that role exactly the operations
--   listed in 03 §5. Maintenance runs as `branchlab_maintenance` (NOLOGIN).
-- * Edge logins `branchlab_edge_share`, `branchlab_edge_benchmark` and `branchlab_edge_verify`
--   can EXECUTE only their own routines. Passwords are set at provisioning from deployment
--   secrets, never here.
-- * Server time (now()) sets every timestamp and expiry.

begin;

do $roles$
begin
  if not exists (select 1 from pg_roles where rolname = 'branchlab_owner') then
    create role branchlab_owner nologin nosuperuser nocreatedb nocreaterole noinherit nobypassrls;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'branchlab_gateway') then
    create role branchlab_gateway nologin nosuperuser nocreatedb nocreaterole noinherit nobypassrls;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'branchlab_maintenance') then
    create role branchlab_maintenance nologin nosuperuser nocreatedb nocreaterole noinherit nobypassrls;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'branchlab_edge_share') then
    create role branchlab_edge_share login nosuperuser nocreatedb nocreaterole noinherit nobypassrls;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'branchlab_edge_benchmark') then
    create role branchlab_edge_benchmark login nosuperuser nocreatedb nocreaterole noinherit nobypassrls;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'branchlab_edge_verify') then
    create role branchlab_edge_verify login nosuperuser nocreatedb nocreaterole noinherit nobypassrls;
  end if;
end
$roles$;

create schema branchlab authorization branchlab_owner;
create schema branchlab_api authorization branchlab_owner;

revoke all on schema branchlab from public;
revoke all on schema branchlab_api from public;
revoke execute on all functions in schema branchlab_api from public;
alter default privileges in schema branchlab revoke all on tables from public;
alter default privileges in schema branchlab revoke all on sequences from public;
alter default privileges in schema branchlab_api revoke execute on functions from public;
alter default privileges for role branchlab_owner revoke execute on functions from public;
alter default privileges for role branchlab_gateway revoke execute on functions from public;
alter default privileges for role branchlab_maintenance revoke execute on functions from public;

do $supabase$
declare r text;
begin
  -- Supabase's built-in API roles: explicitly no access, including defaults.
  foreach r in array array['anon', 'authenticated', 'service_role'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on schema branchlab from %I', r);
      execute format('revoke all on schema branchlab_api from %I', r);
      execute format('alter default privileges in schema branchlab revoke all on tables from %I', r);
      execute format('alter default privileges in schema branchlab_api revoke execute on functions from %I', r);
    end if;
  end loop;
end
$supabase$;

set local role branchlab_owner;

create domain branchlab.digest as bytea check (octet_length(value) = 32);
create domain branchlab.short_text as text check (octet_length(value) between 1 and 96);
create type branchlab.share_kind as enum ('original', 'return');
create type branchlab.seat as enum ('ops', 'talk');
create type branchlab.profile as enum ('standard');
create type branchlab.difficulty as enum ('standard');
create type branchlab.outcome as enum ('restored', 'contained', 'verified-close', 'responsible-handoff', 'unresolved', 'in-progress');
create type branchlab.rate_scope as enum (
  'guest-publish', 'guest-read', 'guest-verify',
  'net-publish', 'net-read', 'net-verify',
  'global-publish', 'global-verify', 'global-request', 'global-bytes'
);
create type branchlab.resource as enum ('share-count', 'share-bytes', 'attempt-count', 'cohort-count', 'rate-rows', 'db-bytes');
create type branchlab.metric as enum ('ttr', 'first-update');

create table branchlab.shares (
  id uuid primary key,
  read_hash branchlab.digest not null,
  owner_tag branchlab.digest not null,
  publish_id uuid not null,
  kind branchlab.share_kind not null,
  parent_id uuid references branchlab.shares (id) on delete set null,
  root_id uuid not null,
  boundary_digest branchlab.digest not null,
  edition_id branchlab.digest not null,
  payload bytea not null check (octet_length(payload) between 1 and 65536),
  capsule jsonb not null check (octet_length(capsule::text) <= 4096),
  spoiler bytea check (spoiler is null or octet_length(spoiler) <= 65536),
  content_hash branchlab.digest not null,
  created_at timestamptz not null,
  expires_at timestamptz not null,
  check (expires_at > created_at and expires_at <= created_at + interval '30 days'),
  check (octet_length(payload) + octet_length(capsule::text) + coalesce(octet_length(spoiler), 0) <= 65536),
  check (kind = 'return' or parent_id is null)
);
create unique index shares_read_hash on branchlab.shares (read_hash);
create unique index shares_owner_publish on branchlab.shares (owner_tag, publish_id);
create index shares_parent on branchlab.shares (parent_id);
create index shares_expires on branchlab.shares (expires_at);

create table branchlab.cohorts (
  id branchlab.digest primary key,
  challenge_date date not null,
  daily_edition branchlab.digest not null,
  scenario_id branchlab.short_text not null,
  scenario_version branchlab.short_text not null,
  content_hash branchlab.digest not null,
  engine_version branchlab.short_text not null,
  generator_version branchlab.short_text not null,
  rubric_version branchlab.short_text not null,
  seed branchlab.short_text not null,
  seat branchlab.seat not null,
  entry_profile branchlab.profile not null,
  difficulty branchlab.difficulty not null,
  created_at timestamptz not null
);
create unique index cohorts_tuple on branchlab.cohorts (challenge_date, daily_edition, scenario_id, scenario_version, content_hash, engine_version, generator_version, rubric_version, seed, seat, entry_profile, difficulty);
create unique index cohorts_day_seat on branchlab.cohorts (id, challenge_date, seat);
create index cohorts_date on branchlab.cohorts (challenge_date);

create table branchlab.attempts (
  id uuid primary key,
  cohort_id branchlab.digest not null,
  day date not null,
  seat branchlab.seat not null,
  guest_day_tag branchlab.digest not null,
  request_id uuid not null,
  replay_digest branchlab.digest not null,
  outcome branchlab.outcome not null,
  ttr_ms bigint check (ttr_ms is null or ttr_ms between 0 and 7200000),
  first_update_ms bigint check (first_update_ms is null or first_update_ms between 0 and 7200000),
  failed_orders int not null check (failed_orders between 0 and 100000000),
  feature_loss_ms bigint not null check (feature_loss_ms between 0 and 7200000),
  kept int not null check (kept between 0 and 4096),
  missed int not null check (missed between 0 and 4096),
  verified_at timestamptz not null,
  foreign key (cohort_id, day, seat) references branchlab.cohorts (id, challenge_date, seat) on delete cascade,
  check ((outcome = 'restored') = (ttr_ms is not null))
);
create unique index attempts_once on branchlab.attempts (day, seat, guest_day_tag);
create unique index attempts_request on branchlab.attempts (guest_day_tag, request_id);
create index attempts_outcome on branchlab.attempts (cohort_id, outcome);
create index attempts_ttr on branchlab.attempts (cohort_id, ttr_ms) where ttr_ms is not null;
create index attempts_first_update on branchlab.attempts (cohort_id, first_update_ms) where first_update_ms is not null;

create table branchlab.rate_buckets (
  scope branchlab.rate_scope not null,
  subject_hash branchlab.digest not null,
  bucket_start timestamptz not null,
  used int not null check (used >= 0),
  expires_at timestamptz not null,
  primary key (scope, subject_hash, bucket_start)
);
create index rate_buckets_expires on branchlab.rate_buckets (expires_at);

create table branchlab.capacity (
  resource branchlab.resource primary key,
  used bigint not null check (used >= 0),
  ceiling bigint not null check (ceiling > 0 and ceiling < 9007199254740992),
  checked_at timestamptz not null,
  check (used <= ceiling or resource = 'db-bytes')
);

insert into branchlab.capacity (resource, used, ceiling, checked_at) values
  ('share-count', 0, 1000, now()),
  ('share-bytes', 0, 48 * 1024 * 1024, now()),
  ('attempt-count', 0, 20000, now()),
  ('cohort-count', 0, 1000, now()),
  ('rate-rows', 0, 12000, now()),
  ('db-bytes', 0, 160 * 1024 * 1024, now());

alter table branchlab.shares enable row level security;
alter table branchlab.shares force row level security;
alter table branchlab.cohorts enable row level security;
alter table branchlab.cohorts force row level security;
alter table branchlab.attempts enable row level security;
alter table branchlab.attempts force row level security;
alter table branchlab.rate_buckets enable row level security;
alter table branchlab.rate_buckets force row level security;
alter table branchlab.capacity enable row level security;
alter table branchlab.capacity force row level security;

revoke all on all tables in schema branchlab from public;

-- Gateway routine owner: exactly the operations of 03 §5.
grant usage on schema branchlab to branchlab_gateway, branchlab_maintenance;
grant select, insert on branchlab.shares to branchlab_gateway;
grant select, insert on branchlab.cohorts to branchlab_gateway;
grant select, insert on branchlab.attempts to branchlab_gateway;
grant select, insert, update on branchlab.rate_buckets to branchlab_gateway;
grant select, update on branchlab.capacity to branchlab_gateway;

create policy gateway_share_read on branchlab.shares for select to branchlab_gateway using (expires_at > now());
create policy gateway_share_insert on branchlab.shares for insert to branchlab_gateway
  with check (created_at <= now() and expires_at > now() and expires_at <= created_at + interval '30 days');
create policy gateway_cohort_read on branchlab.cohorts for select to branchlab_gateway using (true);
create policy gateway_cohort_insert on branchlab.cohorts for insert to branchlab_gateway
  with check (challenge_date between (now() at time zone 'utc')::date - 1 and (now() at time zone 'utc')::date);
create policy gateway_attempt_read on branchlab.attempts for select to branchlab_gateway using (true);
create policy gateway_attempt_insert on branchlab.attempts for insert to branchlab_gateway
  with check (day between (now() at time zone 'utc')::date - 1 and (now() at time zone 'utc')::date and verified_at <= now());
create policy gateway_rate_read on branchlab.rate_buckets for select to branchlab_gateway using (true);
create policy gateway_rate_insert on branchlab.rate_buckets for insert to branchlab_gateway with check (used >= 0 and expires_at > now());
create policy gateway_rate_update on branchlab.rate_buckets for update to branchlab_gateway using (expires_at > now()) with check (used >= 0);
create policy gateway_capacity_read on branchlab.capacity for select to branchlab_gateway using (true);
create policy gateway_capacity_update on branchlab.capacity for update to branchlab_gateway using (true) with check (used >= 0);

-- Maintenance role: expired shares/buckets, aged cohorts/attempts, counter reconciliation.
grant select, delete on branchlab.shares, branchlab.rate_buckets, branchlab.cohorts, branchlab.attempts to branchlab_maintenance;
grant select, update on branchlab.capacity to branchlab_maintenance;
create policy maintenance_share_select on branchlab.shares for select to branchlab_maintenance using (true);
create policy maintenance_share_delete on branchlab.shares for delete to branchlab_maintenance using (expires_at <= now());
create policy maintenance_bucket_select on branchlab.rate_buckets for select to branchlab_maintenance using (true);
create policy maintenance_bucket_delete on branchlab.rate_buckets for delete to branchlab_maintenance using (expires_at <= now());
create policy maintenance_cohort_select on branchlab.cohorts for select to branchlab_maintenance using (true);
create policy maintenance_cohort_delete on branchlab.cohorts for delete to branchlab_maintenance using (challenge_date < (now() at time zone 'utc')::date - 90);
create policy maintenance_attempt_select on branchlab.attempts for select to branchlab_maintenance using (true);
create policy maintenance_attempt_delete on branchlab.attempts for delete to branchlab_maintenance using (day < (now() at time zone 'utc')::date - 90);
create policy maintenance_capacity_select on branchlab.capacity for select to branchlab_maintenance using (true);
create policy maintenance_capacity_update on branchlab.capacity for update to branchlab_maintenance using (true) with check (used >= 0);

reset role;

-- ------------------------------------------------------------------ internal helpers (gateway)

create function branchlab_api.refuse(code text, detail text) returns void
  language plpgsql volatile security definer set search_path = pg_catalog, pg_temp as $$
begin
  raise exception using errcode = 'P0001', message = code, detail = detail;
end
$$;

-- Atomic bucket increment with a ceiling. Raises "limit" (with the window end) when it would exceed.
create function branchlab_api.take(p_scope branchlab.rate_scope, p_subject bytea, p_window interval, p_amount int, p_ceiling int) returns void
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare
  v_seconds double precision := extract(epoch from p_window);
  v_start timestamptz := to_timestamp(floor(extract(epoch from now()) / v_seconds) * v_seconds);
  v_used int;
begin
  if p_amount < 0 or p_amount > p_ceiling then
    perform branchlab_api.refuse('limit', (v_start + p_window)::text);
  end if;
  update branchlab.rate_buckets set used = used + p_amount
    where scope = p_scope and subject_hash = p_subject::branchlab.digest and bucket_start = v_start
    returning used into v_used;
  if v_used is null then
    perform branchlab_api.reserve('rate-rows', 1);
    insert into branchlab.rate_buckets (scope, subject_hash, bucket_start, used, expires_at)
      values (p_scope, p_subject::branchlab.digest, v_start, p_amount, v_start + p_window + interval '1 day')
      on conflict (scope, subject_hash, bucket_start) do update set used = branchlab.rate_buckets.used + excluded.used
      returning used into v_used;
  end if;
  if v_used > p_ceiling then
    perform branchlab_api.refuse('limit', (v_start + p_window)::text);
  end if;
end
$$;

-- Reserve capacity on a fixed resource; refuses on a full budget.
create function branchlab_api.reserve(p_resource branchlab.resource, p_amount bigint) returns void
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare v_used bigint; v_ceiling bigint;
begin
  select used, ceiling into v_used, v_ceiling from branchlab.capacity where resource = p_resource for update;
  if v_used + p_amount > v_ceiling then
    perform branchlab_api.refuse('capacity', p_resource::text);
  end if;
  update branchlab.capacity set used = used + p_amount, checked_at = now() where resource = p_resource;
end
$$;

-- Refuse writes at 160 MiB total database size or when the footprint sample is stale and cannot be refreshed.
create function branchlab_api.footprint_ok() returns void
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare v_size bigint; v_ceiling bigint; v_checked timestamptz;
begin
  select ceiling, checked_at into v_ceiling, v_checked from branchlab.capacity where resource = 'db-bytes' for update;
  if v_checked < now() - interval '1 hour' then
    v_size := pg_catalog.pg_database_size(pg_catalog.current_database());
    if v_size is null then
      perform branchlab_api.refuse('capacity', 'db-bytes stale');
    end if;
    update branchlab.capacity set used = v_size, checked_at = now() where resource = 'db-bytes';
  else
    select used into v_size from branchlab.capacity where resource = 'db-bytes';
  end if;
  if v_size >= v_ceiling then
    perform branchlab_api.refuse('capacity', 'db-bytes');
  end if;
end
$$;

-- Global request budget plus the per-guest and per-network budgets of one capability.
create function branchlab_api.budget(p_capability text, p_guest bytea, p_network bytea, p_bytes int) returns void
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare
  v_global bytea := '\x0000000000000000000000000000000000000000000000000000000000000000'::bytea;
begin
  perform branchlab_api.take('global-request', v_global, interval '1 day', 1, 3000);
  perform branchlab_api.take('global-bytes', v_global, interval '30 days', p_bytes, 256 * 1024 * 1024);
  case p_capability
    when 'publish' then
      perform branchlab_api.take('guest-publish', p_guest, interval '1 hour', 1, 5);
      if p_network is not null then perform branchlab_api.take('net-publish', p_network, interval '1 hour', 1, 30); end if;
      perform branchlab_api.take('global-publish', v_global, interval '1 day', 1, 250);
    when 'read' then
      perform branchlab_api.take('guest-read', p_guest, interval '1 hour', 1, 60);
      if p_network is not null then perform branchlab_api.take('net-read', p_network, interval '1 hour', 1, 300); end if;
    when 'verify' then
      perform branchlab_api.take('guest-verify', p_guest, interval '1 day', 1, 3);
      if p_network is not null then perform branchlab_api.take('net-verify', p_network, interval '1 day', 1, 30); end if;
      perform branchlab_api.take('global-verify', v_global, interval '1 day', 1, 200);
    else
      perform branchlab_api.refuse('malformed', 'unknown capability');
  end case;
end
$$;

-- ------------------------------------------------------------------ share routines

-- Publish an original or a return. A matching retry by the same owner returns the existing receipt;
-- conflicting reuse fails. A return names the parent's read hash; the Edge gateway has already
-- checked the common prefix against the parent payload it read through share_read.
create function branchlab_api.share_create(
  p_guest bytea, p_network bytea, p_read_hash bytea, p_owner_tag bytea, p_publish_id uuid, p_kind text,
  p_parent_read_hash bytea, p_root_id uuid, p_boundary bytea, p_edition bytea, p_content_hash bytea,
  p_payload bytea, p_capsule jsonb
) returns table (share_id uuid, expires_at timestamptz, replayed boolean)
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare
  v_existing branchlab.shares%rowtype;
  v_parent uuid;
  v_id uuid := gen_random_uuid();
  v_bytes int := octet_length(p_payload) + octet_length(p_capsule::text);
begin
  select * into v_existing from branchlab.shares s where s.owner_tag = p_owner_tag::branchlab.digest and s.publish_id = p_publish_id;
  if found then
    if v_existing.read_hash = p_read_hash and v_existing.content_hash = p_content_hash and v_existing.kind::text = p_kind then
      return query select v_existing.id, v_existing.expires_at, true;
      return;
    end if;
    perform branchlab_api.refuse('conflict', 'this publication ID was used for different content');
  end if;
  perform branchlab_api.budget('publish', p_guest, p_network, v_bytes);
  perform branchlab_api.footprint_ok();
  if p_kind = 'return' then
    select s.id into v_parent from branchlab.shares s where s.read_hash = p_parent_read_hash::branchlab.digest;
    if v_parent is null then
      perform branchlab_api.refuse('parent-missing', 'the parent link is missing or expired; return by file instead');
    end if;
  elsif p_kind <> 'original' then
    perform branchlab_api.refuse('malformed', 'kind');
  end if;
  perform branchlab_api.reserve('share-count', 1);
  perform branchlab_api.reserve('share-bytes', v_bytes);
  insert into branchlab.shares (id, read_hash, owner_tag, publish_id, kind, parent_id, root_id, boundary_digest, edition_id, payload, capsule, content_hash, created_at, expires_at)
    values (v_id, p_read_hash::branchlab.digest, p_owner_tag::branchlab.digest, p_publish_id, p_kind::branchlab.share_kind, v_parent, p_root_id,
            p_boundary::branchlab.digest, p_edition::branchlab.digest, p_payload, p_capsule, p_content_hash::branchlab.digest, now(), now() + interval '30 days');
  return query select v_id, now() + interval '30 days', false;
exception
  when unique_violation then
    select * into v_existing from branchlab.shares s where s.owner_tag = p_owner_tag::branchlab.digest and s.publish_id = p_publish_id;
    if found and v_existing.read_hash = p_read_hash and v_existing.content_hash = p_content_hash and v_existing.kind::text = p_kind then
      return query select v_existing.id, v_existing.expires_at, true;
      return;
    end if;
    perform branchlab_api.refuse('conflict', 'this read capability or publication ID is already in use');
end
$$;

-- Read one live share by the digest of its 256-bit read capability.
create function branchlab_api.share_read(p_guest bytea, p_network bytea, p_read_hash bytea)
  returns table (kind text, root_id uuid, payload bytea, capsule jsonb, created_at timestamptz, expires_at timestamptz, has_parent boolean)
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare v_row branchlab.shares%rowtype;
begin
  perform branchlab_api.budget('read', p_guest, p_network, 0);
  select * into v_row from branchlab.shares s where s.read_hash = p_read_hash::branchlab.digest;
  if not found then
    perform branchlab_api.refuse('missing', 'link missing or expired');
  end if;
  perform branchlab_api.take('global-bytes', '\x0000000000000000000000000000000000000000000000000000000000000000'::bytea, interval '30 days', octet_length(v_row.payload), 256 * 1024 * 1024);
  return query select v_row.kind::text, v_row.root_id, v_row.payload, v_row.capsule, v_row.created_at, v_row.expires_at, v_row.parent_id is not null;
end
$$;

-- ------------------------------------------------------------------ benchmark routines

-- Insert one verified attempt per guest/day/seat across cohorts. Only the verifier login can call it.
create function branchlab_api.attempt_commit(
  p_guest bytea, p_network bytea, p_guest_day_tag bytea, p_request_id uuid, p_cohort bytea,
  p_day date, p_edition bytea, p_scenario_id text, p_scenario_version text, p_content_hash bytea,
  p_engine_version text, p_generator_version text, p_rubric_version text, p_seed text, p_seat text, p_profile text, p_difficulty text,
  p_replay_digest bytea, p_outcome text, p_ttr_ms bigint, p_first_update_ms bigint, p_failed_orders int, p_feature_loss_ms bigint, p_kept int, p_missed int
) returns table (attempt_id uuid, cohort_id bytea, replayed boolean, verified_at timestamptz)
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare
  -- The cohort ID is SHA-256 of the canonical (JCS) cohort tuple, derived by the verifier from the pinned edition.
  v_cohort bytea := p_cohort;
  v_prior branchlab.attempts%rowtype;
  v_id uuid := gen_random_uuid();
begin
  select * into v_prior from branchlab.attempts a where a.guest_day_tag = p_guest_day_tag::branchlab.digest and a.request_id = p_request_id;
  if found then
    if v_prior.replay_digest = p_replay_digest then
      return query select v_prior.id, v_prior.cohort_id::bytea, true, v_prior.verified_at;
      return;
    end if;
    perform branchlab_api.refuse('conflict', 'this request ID was used for a different attempt');
  end if;
  if exists (select 1 from branchlab.attempts a where a.day = p_day and a.seat = p_seat::branchlab.seat and a.guest_day_tag = p_guest_day_tag::branchlab.digest) then
    perform branchlab_api.refuse('duplicate', 'already submitted for this UTC day and seat');
  end if;
  perform branchlab_api.footprint_ok();
  if not exists (select 1 from branchlab.cohorts c where c.id = v_cohort::branchlab.digest) then
    perform branchlab_api.reserve('cohort-count', 1);
    insert into branchlab.cohorts (id, challenge_date, daily_edition, scenario_id, scenario_version, content_hash, engine_version, generator_version, rubric_version, seed, seat, entry_profile, difficulty, created_at)
      values (v_cohort::branchlab.digest, p_day, p_edition::branchlab.digest, p_scenario_id, p_scenario_version, p_content_hash::branchlab.digest, p_engine_version,
              p_generator_version, p_rubric_version, p_seed, p_seat::branchlab.seat, p_profile::branchlab.profile, p_difficulty::branchlab.difficulty, now())
      on conflict do nothing;
  end if;
  perform branchlab_api.reserve('attempt-count', 1);
  insert into branchlab.attempts (id, cohort_id, day, seat, guest_day_tag, request_id, replay_digest, outcome, ttr_ms, first_update_ms, failed_orders, feature_loss_ms, kept, missed, verified_at)
    values (v_id, v_cohort::branchlab.digest, p_day, p_seat::branchlab.seat, p_guest_day_tag::branchlab.digest, p_request_id, p_replay_digest::branchlab.digest,
            p_outcome::branchlab.outcome, p_ttr_ms, p_first_update_ms, p_failed_orders, p_feature_loss_ms, p_kept, p_missed, now());
  return query select v_id, v_cohort, false, now();
exception
  when unique_violation then
    select * into v_prior from branchlab.attempts a where a.guest_day_tag = p_guest_day_tag::branchlab.digest and a.request_id = p_request_id;
    if found and v_prior.replay_digest = p_replay_digest then
      return query select v_prior.id, v_prior.cohort_id::bytea, true, v_prior.verified_at;
      return;
    end if;
    perform branchlab_api.refuse('duplicate', 'already submitted for this UTC day and seat');
end
$$;

-- Verifier budget is charged before the expensive replay, including for rejected submissions.
create function branchlab_api.verify_budget(p_guest bytea, p_network bytea, p_bytes int) returns void
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
begin
  perform branchlab_api.budget('verify', p_guest, p_network, p_bytes);
end
$$;

-- Aggregate-only read for one exact cohort, one allowed metric, in one consistent snapshot.
-- Below 30 non-null metric values: count and the insufficient flag only.
create function branchlab_api.aggregate_read(p_guest bytea, p_network bytea, p_cohort bytea, p_metric text, p_own_guest_day_tag bytea)
  returns jsonb
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare
  v_metric branchlab.metric := p_metric::branchlab.metric;
  v_out jsonb;
begin
  perform branchlab_api.budget('read', p_guest, p_network, 0);
  -- One statement, so every count, median and percentile reads the same snapshot.
  with cohort as (
    select c.* from branchlab.cohorts c where c.id = p_cohort::branchlab.digest
  ), rows_all as (
    select a.* from branchlab.attempts a join cohort c on a.cohort_id = c.id
  ), samples as (
    select case when v_metric = 'ttr' then r.ttr_ms else r.first_update_ms end as value, r.failed_orders, r.feature_loss_ms, r.kept, r.missed, r.guest_day_tag
    from rows_all r
    where (case when v_metric = 'ttr' then r.ttr_ms else r.first_update_ms end) is not null
  ), own as (
    select s.value from samples s where p_own_guest_day_tag is not null and s.guest_day_tag = p_own_guest_day_tag::branchlab.digest
  ), stats as (
    select
      (select count(*) from samples) as n,
      (select count(*) from rows_all) as total,
      (select count(*) from rows_all where outcome = 'unresolved') as unresolved,
      (select percentile_cont(0.5) within group (order by value) from samples) as median,
      (select percentile_cont(0.5) within group (order by failed_orders) from samples) as failed,
      (select percentile_cont(0.5) within group (order by feature_loss_ms) from samples) as feature,
      (select percentile_cont(0.5) within group (order by kept) from samples) as kept,
      (select percentile_cont(0.5) within group (order by missed) from samples) as missed,
      (select value from own) as own_value,
      (select count(*) from samples where value >= (select value from own)) as at_least
  )
  select case
    when not exists (select 1 from cohort) then jsonb_build_object('count', 0, 'sufficient', false, 'metric', p_metric, 'unresolved', 0, 'attempts', 0, 'known', false)
    when (v_metric = 'ttr') <> ((select seat from cohort) = 'ops') then null
    when st.n < 30 then jsonb_build_object('count', st.n, 'sufficient', false, 'metric', p_metric, 'unresolved', st.unresolved, 'attempts', st.total,
      'window', (select challenge_date from cohort)::text, 'seat', (select seat from cohort)::text, 'unit', 'ms', 'known', true)
    else jsonb_build_object(
      'count', st.n, 'sufficient', true, 'metric', p_metric, 'unit', 'ms', 'window', (select challenge_date from cohort)::text, 'seat', (select seat from cohort)::text,
      'unresolved', st.unresolved, 'attempts', st.total, 'median', st.median, 'known', true,
      'companions', case when (select seat from cohort) = 'ops' then jsonb_build_object('failedOrders', st.failed, 'featureLossMs', st.feature) else jsonb_build_object('kept', st.kept, 'missed', st.missed) end,
      'own', case when st.own_value is null then null else jsonb_build_object('value', st.own_value, 'atLeast', st.at_least) end)
  end into v_out
  from stats st;
  if v_out is null then
    perform branchlab_api.refuse('malformed', 'metric not allowed for this seat');
  end if;
  return v_out;
end
$$;

-- ------------------------------------------------------------------ maintenance

create function branchlab_api.maintenance_run(p_batch int) returns jsonb
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare v_shares int; v_buckets int; v_cohorts int; v_attempts int;
begin
  with gone as (
    delete from branchlab.shares where id in (select id from branchlab.shares where expires_at <= now() order by expires_at limit p_batch) returning 1
  ) select count(*) into v_shares from gone;
  with gone as (
    delete from branchlab.rate_buckets where (scope, subject_hash, bucket_start) in (
      select scope, subject_hash, bucket_start from branchlab.rate_buckets where expires_at <= now() order by expires_at limit p_batch) returning 1
  ) select count(*) into v_buckets from gone;
  with gone as (
    delete from branchlab.attempts where id in (select id from branchlab.attempts where day < (now() at time zone 'utc')::date - 90 limit p_batch) returning 1
  ) select count(*) into v_attempts from gone;
  with gone as (
    delete from branchlab.cohorts where id in (select id from branchlab.cohorts where challenge_date < (now() at time zone 'utc')::date - 90 limit p_batch) returning 1
  ) select count(*) into v_cohorts from gone;
  update branchlab.capacity set used = (select count(*) from branchlab.shares), checked_at = now() where resource = 'share-count';
  update branchlab.capacity set used = (select coalesce(sum(octet_length(payload) + octet_length(capsule::text)), 0) from branchlab.shares), checked_at = now() where resource = 'share-bytes';
  update branchlab.capacity set used = (select count(*) from branchlab.attempts), checked_at = now() where resource = 'attempt-count';
  update branchlab.capacity set used = (select count(*) from branchlab.cohorts), checked_at = now() where resource = 'cohort-count';
  update branchlab.capacity set used = (select count(*) from branchlab.rate_buckets), checked_at = now() where resource = 'rate-rows';
  update branchlab.capacity set used = pg_catalog.pg_database_size(pg_catalog.current_database()), checked_at = now() where resource = 'db-bytes';
  return jsonb_build_object('shares', v_shares, 'buckets', v_buckets, 'attempts', v_attempts, 'cohorts', v_cohorts);
end
$$;

-- Routine ownership: gateway routines run as branchlab_gateway, maintenance as branchlab_maintenance.
alter function branchlab_api.refuse(text, text) owner to branchlab_gateway;
alter function branchlab_api.take(branchlab.rate_scope, bytea, interval, int, int) owner to branchlab_gateway;
alter function branchlab_api.reserve(branchlab.resource, bigint) owner to branchlab_gateway;
alter function branchlab_api.footprint_ok() owner to branchlab_gateway;
alter function branchlab_api.budget(text, bytea, bytea, int) owner to branchlab_gateway;
alter function branchlab_api.share_create(bytea, bytea, bytea, bytea, uuid, text, bytea, uuid, bytea, bytea, bytea, bytea, jsonb) owner to branchlab_gateway;
alter function branchlab_api.share_read(bytea, bytea, bytea) owner to branchlab_gateway;
alter function branchlab_api.attempt_commit(bytea, bytea, bytea, uuid, bytea, date, bytea, text, text, bytea, text, text, text, text, text, text, text, bytea, text, bigint, bigint, int, bigint, int, int) owner to branchlab_gateway;
alter function branchlab_api.verify_budget(bytea, bytea, int) owner to branchlab_gateway;
alter function branchlab_api.aggregate_read(bytea, bytea, bytea, text, bytea) owner to branchlab_gateway;
alter function branchlab_api.maintenance_run(int) owner to branchlab_maintenance;

grant usage on schema branchlab_api to branchlab_gateway, branchlab_maintenance, branchlab_edge_share, branchlab_edge_benchmark, branchlab_edge_verify;
revoke execute on all functions in schema branchlab_api from public;
grant execute on function branchlab_api.refuse(text, text), branchlab_api.take(branchlab.rate_scope, bytea, interval, int, int),
  branchlab_api.reserve(branchlab.resource, bigint), branchlab_api.footprint_ok(), branchlab_api.budget(text, bytea, bytea, int) to branchlab_gateway;
grant execute on function branchlab_api.refuse(text, text) to branchlab_maintenance;
-- Edge logins: separate EXECUTE allowlists. No maintenance grant to any login.
grant execute on function branchlab_api.share_create(bytea, bytea, bytea, bytea, uuid, text, bytea, uuid, bytea, bytea, bytea, bytea, jsonb) to branchlab_edge_share;
grant execute on function branchlab_api.share_read(bytea, bytea, bytea) to branchlab_edge_share;
grant execute on function branchlab_api.aggregate_read(bytea, bytea, bytea, text, bytea) to branchlab_edge_benchmark;
grant execute on function branchlab_api.verify_budget(bytea, bytea, int) to branchlab_edge_verify;
grant execute on function branchlab_api.attempt_commit(bytea, bytea, bytea, uuid, bytea, date, bytea, text, text, bytea, text, text, text, text, text, text, text, bytea, text, bigint, bigint, int, bigint, int, int) to branchlab_edge_verify;
grant execute on function branchlab_api.aggregate_read(bytea, bytea, bytea, text, bytea) to branchlab_edge_verify;

-- Realtime must never publish these relations.
do $realtime$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['shares', 'cohorts', 'attempts', 'rate_buckets', 'capacity'] loop
      if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'branchlab' and tablename = t) then
        execute format('alter publication supabase_realtime drop table branchlab.%I', t);
      end if;
    end loop;
  end if;
end
$realtime$;

commit;
