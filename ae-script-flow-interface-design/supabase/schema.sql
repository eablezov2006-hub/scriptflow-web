-- ============================================================================
-- AE ScriptFlow — Anti-Incognito 5 Free Generations & Pro Subscription Schema
-- Run this SQL in your Supabase Project → SQL Editor
-- ============================================================================

-- 1. Anonymous/device usage tracked by HMAC-SHA256(client_ip + user_agent)
create table if not exists public.guest_usage (
  fingerprint_hash text primary key,
  generations_used integer not null default 0 check (generations_used >= 0),
  last_used_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 2. Global daily free generation counter (API cost protection hard-cap)
create table if not exists public.daily_global_usage (
  usage_date date primary key,
  free_generations_count integer not null default 0 check (free_generations_count >= 0),
  updated_at timestamptz not null default now()
);

-- 3. Per-IP per-minute rate-limit buckets (works across serverless instances)
create table if not exists public.rate_limit_buckets (
  bucket_key text primary key,
  request_count integer not null default 0 check (request_count >= 0),
  expires_at timestamptz not null
);

create index if not exists idx_rate_limit_buckets_expires_at
  on public.rate_limit_buckets (expires_at);

-- 4. Optional Pro subscription records (for Lemon Squeezy webhook sync)
create table if not exists public.user_profiles (
  user_id uuid primary key,
  email text,
  free_generations_used integer not null default 0 check (free_generations_used >= 0),
  initial_guest_used integer not null default 0 check (initial_guest_used >= 0),
  is_pro boolean not null default false,
  pro_source text check (pro_source in ('gumroad_code', 'lemon_squeezy', 'manual')),
  lemon_squeezy_customer_id text,
  lemon_squeezy_subscription_id text,
  pro_activated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_profiles_email_lower
  on public.user_profiles (lower(email));

-- ============================================================================
-- Row Level Security (RLS)
-- All counter mutations happen strictly on the server via service_role RPCs.
-- ============================================================================

alter table public.guest_usage enable row level security;
alter table public.daily_global_usage enable row level security;
alter table public.rate_limit_buckets enable row level security;
alter table public.user_profiles enable row level security;

-- No public/anon/authenticated mutation policies on any table.
-- Only service_role (server API routes) can read/mutate usage and Pro status.

-- ============================================================================
-- Atomic Server-Side RPCs (service_role only)
-- ============================================================================

-- A) Atomic fixed-window rate limiter
create or replace function public.sf_check_rate_limit(
  p_bucket_key text,
  p_max_requests integer,
  p_window_seconds integer default 60
)
returns table (
  allowed boolean,
  current_count integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
  v_now timestamptz := now();
begin
  -- Opportunistic cleanup of stale buckets
  delete from public.rate_limit_buckets
  where expires_at < v_now - interval '5 minutes';

  insert into public.rate_limit_buckets (bucket_key, request_count, expires_at)
  values (p_bucket_key, 1, v_now + make_interval(secs => p_window_seconds))
  on conflict (bucket_key) do update
    set request_count = case
          when public.rate_limit_buckets.expires_at <= v_now then 1
          else public.rate_limit_buckets.request_count + 1
        end,
        expires_at = case
          when public.rate_limit_buckets.expires_at <= v_now then v_now + make_interval(secs => p_window_seconds)
          else public.rate_limit_buckets.expires_at
        end
  returning request_count into v_count;

  return query select (v_count <= p_max_requests), v_count;
end;
$$;

-- B) Atomic free generation consumption (temporarily raised from 5 to 1000)
create or replace function public.sf_consume_guest_generation(
  p_fingerprint_hash text,
  p_guest_limit integer default 1000,
  p_daily_cap integer default 10000
)
returns table (
  status text,
  guest_used integer,
  daily_count integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'utc')::date;
  v_guest_used integer := 0;
  v_daily_count integer := 0;
begin
  -- Lock/ensure daily global counter row
  insert into public.daily_global_usage (usage_date, free_generations_count)
  values (v_today, 0)
  on conflict (usage_date) do nothing;

  select d.free_generations_count
    into v_daily_count
  from public.daily_global_usage d
  where d.usage_date = v_today
  for update;

  -- Lock/ensure device usage row
  insert into public.guest_usage (fingerprint_hash, generations_used)
  values (p_fingerprint_hash, 0)
  on conflict (fingerprint_hash) do nothing;

  select g.generations_used
    into v_guest_used
  from public.guest_usage g
  where g.fingerprint_hash = p_fingerprint_hash
  for update;

  if v_guest_used >= p_guest_limit then
    return query select 'free_limit_reached'::text, v_guest_used, v_daily_count;
    return;
  end if;

  if p_daily_cap > 0 and v_daily_count >= p_daily_cap then
    return query select 'daily_cap_reached'::text, v_guest_used, v_daily_count;
    return;
  end if;

  update public.guest_usage
     set generations_used = generations_used + 1,
         last_used_at = now()
   where fingerprint_hash = p_fingerprint_hash
  returning generations_used into v_guest_used;

  update public.daily_global_usage
     set free_generations_count = free_generations_count + 1,
         updated_at = now()
   where usage_date = v_today
  returning free_generations_count into v_daily_count;

  return query select 'ok'::text, v_guest_used, v_daily_count;
end;
$$;

-- Restrict RPC execution strictly to service_role
revoke all on function public.sf_check_rate_limit(text, integer, integer) from public, anon, authenticated;
revoke all on function public.sf_consume_guest_generation(text, integer, integer) from public, anon, authenticated;

grant execute on function public.sf_check_rate_limit(text, integer, integer) to service_role;
grant execute on function public.sf_consume_guest_generation(text, integer, integer) to service_role;
