-- AutoReach — Referral program (in-app, user-to-user).
-- Balance mode: credits & discounts accrue in the database and are applied
-- when Stripe connects later. Nothing here charges or pays anyone.
--
-- Program (from intake):
--   Referrer reward : R10 account credit per CONVERTED referral (no cap)
--   Referred reward : 20% off first payment + 14-day extended trial
--   Attribution     : first touch wins (a user can only be referred once)
--
-- Safe to run multiple times (idempotent). Follows the 0001 conventions:
-- public.* tables, RLS with auth.uid() policies, set_updated_at() triggers.

-- ─────────────────────────────────────────────────────────────
-- 0. profiles: store the referred user's pending reward (balance mode)
-- ─────────────────────────────────────────────────────────────
alter table public.profiles add column if not exists referred_by             text;
alter table public.profiles add column if not exists signup_discount_percent int  not null default 0;
alter table public.profiles add column if not exists trial_extension_days    int  not null default 0;

-- ─────────────────────────────────────────────────────────────
-- 1. referral_codes — one unique 6-char code per user
-- ─────────────────────────────────────────────────────────────
create table if not exists public.referral_codes (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  code       text not null unique,
  created_at timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────
-- 2. referral_clicks — anonymous click log (attribution + analytics)
--    Written only via the SECURITY DEFINER rpc below; never read by clients
--    directly (RLS on, no select policy => denied). Stats come via rpc.
-- ─────────────────────────────────────────────────────────────
create table if not exists public.referral_clicks (
  id           uuid primary key default gen_random_uuid(),
  code         text not null,
  referrer_id  uuid references auth.users(id) on delete cascade,
  visitor_id   text,
  user_agent   text,
  referrer_url text,
  created_at   timestamptz not null default now()
);
create index if not exists referral_clicks_code_idx     on public.referral_clicks (code);
create index if not exists referral_clicks_referrer_idx on public.referral_clicks (referrer_id);

-- ─────────────────────────────────────────────────────────────
-- 3. referrals — one row per referred user (funnel: signed_up → converted)
--    Click stage lives in referral_clicks; a row appears here once the
--    referred person actually signs up and is attributed.
-- ─────────────────────────────────────────────────────────────
create table if not exists public.referrals (
  id                   uuid primary key default gen_random_uuid(),
  referrer_id          uuid not null references auth.users(id) on delete cascade,
  referred_user_id     uuid not null references auth.users(id) on delete cascade,
  referred_email       text,
  code                 text not null,
  status               text not null default 'signed_up'
                         check (status in ('signed_up', 'converted')),
  credit_amount        numeric(10,2) not null default 0,   -- R10 written on conversion
  discount_percent     int not null default 20,            -- referred reward snapshot
  trial_extension_days int not null default 14,            -- referred reward snapshot
  signed_up_at         timestamptz not null default now(),
  converted_at         timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (referred_user_id)   -- first touch wins: a user is referred at most once
);
create index if not exists referrals_referrer_idx on public.referrals (referrer_id);

drop trigger if exists referrals_set_updated_at on public.referrals;
create trigger referrals_set_updated_at
  before update on public.referrals
  for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- 4. referral_credits — ledger. Account credit balance = sum(amount).
-- ─────────────────────────────────────────────────────────────
create table if not exists public.referral_credits (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  referral_id uuid references public.referrals(id) on delete set null,
  amount      numeric(10,2) not null,
  reason      text not null default 'referral_conversion',
  created_at  timestamptz not null default now()
);
create index if not exists referral_credits_user_idx on public.referral_credits (user_id);

-- ─────────────────────────────────────────────────────────────
-- 5. unique 6-char code generator (unambiguous charset: no 0/O/1/I/L)
-- ─────────────────────────────────────────────────────────────
create or replace function public.generate_referral_code()
returns text language plpgsql
set search_path = public as $$
declare
  chars  text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  result text;
  i      int;
begin
  loop
    result := '';
    for i in 1..6 loop
      result := result || substr(chars, 1 + floor(random() * length(chars))::int, 1);
    end loop;
    exit when not exists (select 1 from public.referral_codes where code = result);
  end loop;
  return result;
end; $$;

-- ─────────────────────────────────────────────────────────────
-- 6. on signup: create profile (existing), issue a referral code, and
--    attribute the referral if a code was carried in via signup metadata.
--    Extends the 0001 handle_new_user() — keeps the original profile insert.
-- ─────────────────────────────────────────────────────────────
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_ref_code text;
  v_referrer uuid;
begin
  -- profile (unchanged from 0001)
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;

  -- issue this user's own referral code
  insert into public.referral_codes (user_id, code)
  values (new.id, public.generate_referral_code())
  on conflict (user_id) do nothing;

  -- attribute referral carried in from the signup form (?ref / cookie → metadata)
  v_ref_code := upper(nullif(trim(new.raw_user_meta_data->>'referral_code'), ''));
  if v_ref_code is not null then
    select user_id into v_referrer from public.referral_codes where code = v_ref_code;
    if v_referrer is not null and v_referrer <> new.id then
      insert into public.referrals (referrer_id, referred_user_id, referred_email, code, status)
      values (v_referrer, new.id, new.email, v_ref_code, 'signed_up')
      on conflict (referred_user_id) do nothing;

      update public.profiles
        set referred_by             = v_ref_code,
            signup_discount_percent = 20,
            trial_extension_days    = 14
        where id = new.id;
    end if;
  end if;

  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─────────────────────────────────────────────────────────────
-- 7. rpc: track a click on /ref/{code}  (callable by anonymous visitors)
-- ─────────────────────────────────────────────────────────────
create or replace function public.track_referral_click(
  p_code         text,
  p_visitor_id   text default null,
  p_user_agent   text default null,
  p_referrer_url text default null
) returns void language plpgsql security definer set search_path = public as $$
declare
  v_referrer uuid;
begin
  select user_id into v_referrer from public.referral_codes where code = upper(p_code);
  if v_referrer is null then
    return;  -- unknown code: silently ignore
  end if;
  insert into public.referral_clicks (code, referrer_id, visitor_id, user_agent, referrer_url)
  values (upper(p_code), v_referrer, p_visitor_id, p_user_agent, p_referrer_url);
end; $$;

-- ─────────────────────────────────────────────────────────────
-- 8. rpc: attribute a referral for the current user from a cookie code.
--    Fallback for OAuth signups (no signup metadata). Idempotent,
--    first-touch: no-op if the user is already referred.
-- ─────────────────────────────────────────────────────────────
create or replace function public.attribute_referral(p_code text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid      uuid := auth.uid();
  v_code     text := upper(nullif(trim(p_code), ''));
  v_referrer uuid;
begin
  if v_uid is null or v_code is null then return; end if;
  if exists (select 1 from public.referrals where referred_user_id = v_uid) then return; end if;

  select user_id into v_referrer from public.referral_codes where code = v_code;
  if v_referrer is null or v_referrer = v_uid then return; end if;

  insert into public.referrals (referrer_id, referred_user_id, referred_email, code, status)
  values (v_referrer, v_uid, (select email from public.profiles where id = v_uid), v_code, 'signed_up')
  on conflict (referred_user_id) do nothing;

  update public.profiles
    set referred_by             = v_code,
        signup_discount_percent = greatest(signup_discount_percent, 20),
        trial_extension_days    = greatest(trial_extension_days, 14)
    where id = v_uid and referred_by is null;
end; $$;

-- ─────────────────────────────────────────────────────────────
-- 9. conversion → reward. Credits R10 to the referrer and stamps the row.
--    NOT granted to end users (would let anyone farm credits with no
--    payment). Fired by the plan-change trigger below, or run by an admin
--    / service role. Idempotent: only acts on a still-'signed_up' referral.
-- ─────────────────────────────────────────────────────────────
create or replace function public.convert_referral(p_referred_user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  r public.referrals;
begin
  select * into r from public.referrals
    where referred_user_id = p_referred_user_id and status = 'signed_up'
    for update;
  if not found then return; end if;

  update public.referrals
    set status = 'converted', converted_at = now(), credit_amount = 10.00
    where id = r.id;

  insert into public.referral_credits (user_id, referral_id, amount, reason)
  values (r.referrer_id, r.id, 10.00, 'referral_conversion');
end; $$;

-- auto-convert when a referred user moves off the free plan (balance-mode
-- stand-in for "first payment" until Stripe is wired up).
create or replace function public.on_profile_plan_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.plan is distinct from old.plan
     and coalesce(old.plan, 'free') = 'free'
     and coalesce(new.plan, 'free') <> 'free' then
    perform public.convert_referral(new.id);
  end if;
  return new;
end; $$;

drop trigger if exists profiles_plan_convert on public.profiles;
create trigger profiles_plan_convert
  after update of plan on public.profiles
  for each row execute function public.on_profile_plan_change();

-- ─────────────────────────────────────────────────────────────
-- 10. rpc: this user's referral stats (single round trip for the dashboard)
-- ─────────────────────────────────────────────────────────────
create or replace function public.get_referral_stats()
returns json language plpgsql security definer set search_path = public stable as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return json_build_object('code', null, 'total', 0, 'pending', 0,
                             'converted', 0, 'clicks', 0, 'credits', 0);
  end if;
  return json_build_object(
    'code',      (select code from public.referral_codes where user_id = v_uid),
    'total',     (select count(*)  from public.referrals       where referrer_id = v_uid),
    'pending',   (select count(*)  from public.referrals       where referrer_id = v_uid and status = 'signed_up'),
    'converted', (select count(*)  from public.referrals       where referrer_id = v_uid and status = 'converted'),
    'clicks',    (select count(*)  from public.referral_clicks where referrer_id = v_uid),
    'credits',   coalesce((select sum(amount) from public.referral_credits where user_id = v_uid), 0)
  );
end; $$;

-- ─────────────────────────────────────────────────────────────
-- 11. backfill: issue codes to any pre-existing users (row-by-row so each
--     generated code sees the ones inserted before it).
-- ─────────────────────────────────────────────────────────────
do $$
declare u record;
begin
  for u in
    select id from auth.users
    where id not in (select user_id from public.referral_codes)
  loop
    insert into public.referral_codes (user_id, code)
    values (u.id, public.generate_referral_code());
  end loop;
end $$;

-- ─────────────────────────────────────────────────────────────
-- 12. Row Level Security
-- ─────────────────────────────────────────────────────────────
alter table public.referral_codes   enable row level security;
alter table public.referrals         enable row level security;
alter table public.referral_credits  enable row level security;
alter table public.referral_clicks   enable row level security;  -- no policy => no direct client access

-- referral_codes: a user can read only their own code
drop policy if exists referral_codes_select_own on public.referral_codes;
create policy referral_codes_select_own on public.referral_codes
  for select using (auth.uid() = user_id);

-- referrals: the referrer sees the people they referred; a referred user
-- can see their own attribution row. No client writes (done via definer fns).
drop policy if exists referrals_select_own on public.referrals;
create policy referrals_select_own on public.referrals
  for select using (auth.uid() = referrer_id or auth.uid() = referred_user_id);

-- referral_credits: a user reads only their own ledger
drop policy if exists referral_credits_select_own on public.referral_credits;
create policy referral_credits_select_own on public.referral_credits
  for select using (auth.uid() = user_id);

-- ─────────────────────────────────────────────────────────────
-- 13. Grants
-- ─────────────────────────────────────────────────────────────
-- Table privileges for the rows the client reads directly. RLS still limits
-- them to the owner's own rows; all writes go through SECURITY DEFINER fns.
grant select on public.referral_codes   to authenticated;
grant select on public.referrals        to authenticated;
grant select on public.referral_credits to authenticated;

-- Safe RPCs only.
grant execute on function public.track_referral_click(text, text, text, text) to anon, authenticated;
grant execute on function public.attribute_referral(text)                     to authenticated;
grant execute on function public.get_referral_stats()                         to authenticated;
-- convert_referral is intentionally NOT granted to anon/authenticated.
