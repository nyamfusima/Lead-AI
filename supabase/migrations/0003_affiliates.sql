-- AutoReach — Affiliate program (external promoters), layered on top of the
-- referral system from 0002. Balance mode: commissions accrue in the DB.
--
-- Program (from intake):
--   Commission : 30% recurring (lifetime) + R50 flat bonus per conversion
--   Cookie     : 90-day, first-party + DB (see the frontend attribution module)
--   Attribution: affiliate and user-referral are tracked separately; if both
--                exist, FIRST TOUCH wins (a user is attributed to at most one).
--
-- Idempotent. Follows the 0001/0002 conventions.

-- ─────────────────────────────────────────────────────────────
-- 0. admin flag (for the approve/reject view). Set yourself admin with:
--    update public.profiles set is_admin = true where email = 'you@example.com';
-- ─────────────────────────────────────────────────────────────
alter table public.profiles add column if not exists is_admin boolean not null default false;

-- ─────────────────────────────────────────────────────────────
-- 1. affiliates — external promoters (NOT AutoReach users). They access a
--    private dashboard by a secret token rather than by logging in.
-- ─────────────────────────────────────────────────────────────
create table if not exists public.affiliates (
  id              uuid primary key default gen_random_uuid(),
  name            text,
  email           text not null unique,
  platform        text,          -- e.g. YouTube, Instagram, newsletter, blog
  audience_size   text,          -- free-text range, e.g. "10k–50k"
  promotion_plan  text,
  code            text not null unique,               -- powers /a/{code}
  dashboard_token uuid not null unique default gen_random_uuid(),  -- private dashboard key
  status          text not null default 'pending'
                    check (status in ('pending', 'approved', 'rejected')),
  commission_rate numeric(5,2) not null default 30,   -- percent, recurring lifetime
  flat_bonus      numeric(10,2) not null default 50,  -- R50 per conversion
  approved_at     timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

drop trigger if exists affiliates_set_updated_at on public.affiliates;
create trigger affiliates_set_updated_at
  before update on public.affiliates
  for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- 2. affiliate_clicks — anonymous click log (written via rpc only)
-- ─────────────────────────────────────────────────────────────
create table if not exists public.affiliate_clicks (
  id           uuid primary key default gen_random_uuid(),
  code         text not null,
  affiliate_id uuid references public.affiliates(id) on delete cascade,
  visitor_id   text,
  user_agent   text,
  referrer_url text,
  created_at   timestamptz not null default now()
);
create index if not exists affiliate_clicks_aff_idx on public.affiliate_clicks (affiliate_id);

-- ─────────────────────────────────────────────────────────────
-- 3. affiliate_referrals — one row per user attributed to an affiliate
-- ─────────────────────────────────────────────────────────────
create table if not exists public.affiliate_referrals (
  id               uuid primary key default gen_random_uuid(),
  affiliate_id     uuid not null references public.affiliates(id) on delete cascade,
  referred_user_id uuid not null references auth.users(id) on delete cascade,
  referred_email   text,
  code             text not null,
  status           text not null default 'signed_up'
                     check (status in ('signed_up', 'converted')),
  signed_up_at     timestamptz not null default now(),
  converted_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (referred_user_id)   -- first touch: a user belongs to one affiliate
);
create index if not exists affiliate_referrals_aff_idx on public.affiliate_referrals (affiliate_id);

drop trigger if exists affiliate_referrals_set_updated_at on public.affiliate_referrals;
create trigger affiliate_referrals_set_updated_at
  before update on public.affiliate_referrals
  for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- 4. affiliate_commissions — ledger. Accrued balance = sum(amount).
-- ─────────────────────────────────────────────────────────────
create table if not exists public.affiliate_commissions (
  id                    uuid primary key default gen_random_uuid(),
  affiliate_id          uuid not null references public.affiliates(id) on delete cascade,
  affiliate_referral_id uuid references public.affiliate_referrals(id) on delete set null,
  amount                numeric(10,2) not null,
  type                  text not null default 'recurring'
                          check (type in ('recurring', 'bonus')),
  reason                text,
  created_at            timestamptz not null default now()
);
create index if not exists affiliate_commissions_aff_idx on public.affiliate_commissions (affiliate_id);

-- ─────────────────────────────────────────────────────────────
-- 5. helpers
-- ─────────────────────────────────────────────────────────────
create or replace function public.generate_affiliate_code()
returns text language plpgsql set search_path = public as $$
declare
  chars  text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  result text;
  i      int;
begin
  loop
    result := '';
    for i in 1..8 loop
      result := result || substr(chars, 1 + floor(random() * length(chars))::int, 1);
    end loop;
    exit when not exists (select 1 from public.affiliates where code = result);
  end loop;
  return result;
end; $$;

-- Monthly plan price (ZAR) — used for the 30% recurring commission in balance
-- mode. Mirrors the pricing shown in the app (Starter/Pro/Agency).
create or replace function public.plan_monthly_price(p_plan text)
returns numeric language sql immutable set search_path = public as $$
  select case lower(coalesce(p_plan, ''))
    when 'starter' then 299
    when 'pro'     then 799
    when 'agency'  then 1499
    else 0
  end::numeric;
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

-- ─────────────────────────────────────────────────────────────
-- 6. signup handler — profile + referral code + EXCLUSIVE first-touch
--    attribution (referral OR affiliate), decided by the signup metadata
--    the frontend sets from the first-touch cookie. Replaces the 0002 version.
-- ─────────────────────────────────────────────────────────────
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_kind      text;
  v_code      text;
  v_referrer  uuid;
  v_affiliate uuid;
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (new.id, new.email,
          new.raw_user_meta_data->>'full_name',
          new.raw_user_meta_data->>'avatar_url')
  on conflict (id) do nothing;

  insert into public.referral_codes (user_id, code)
  values (new.id, public.generate_referral_code())
  on conflict (user_id) do nothing;

  v_kind := lower(nullif(trim(new.raw_user_meta_data->>'attribution_kind'), ''));
  v_code := upper(nullif(trim(new.raw_user_meta_data->>'attribution_code'), ''));

  -- legacy fallback: a bare referral_code means a referral touch
  if v_kind is null and nullif(trim(new.raw_user_meta_data->>'referral_code'), '') is not null then
    v_kind := 'referral';
    v_code := upper(trim(new.raw_user_meta_data->>'referral_code'));
  end if;

  if v_code is not null then
    if v_kind = 'referral' then
      select user_id into v_referrer from public.referral_codes where code = v_code;
      if v_referrer is not null and v_referrer <> new.id then
        insert into public.referrals (referrer_id, referred_user_id, referred_email, code, status)
        values (v_referrer, new.id, new.email, v_code, 'signed_up')
        on conflict (referred_user_id) do nothing;

        update public.profiles
          set referred_by = v_code, signup_discount_percent = 20, trial_extension_days = 14
          where id = new.id;
      end if;
    elsif v_kind = 'affiliate' then
      select id into v_affiliate from public.affiliates where code = v_code;
      if v_affiliate is not null then
        insert into public.affiliate_referrals (affiliate_id, referred_user_id, referred_email, code, status)
        values (v_affiliate, new.id, new.email, v_code, 'signed_up')
        on conflict (referred_user_id) do nothing;
      end if;
    end if;
  end if;

  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─────────────────────────────────────────────────────────────
-- 7. rpc: anonymous affiliate application. Returns the affiliate's link code
--    and their private dashboard token. Re-applying with the same email is a
--    no-op that returns the existing credentials.
-- ─────────────────────────────────────────────────────────────
create or replace function public.apply_affiliate(
  p_name           text,
  p_email          text,
  p_platform       text default null,
  p_audience_size  text default null,
  p_promotion_plan text default null
) returns json language plpgsql security definer set search_path = public as $$
declare
  v_id    uuid;
  v_code  text;
  v_token uuid;
begin
  if nullif(trim(p_email), '') is null then
    raise exception 'email is required';
  end if;

  select id, code, dashboard_token into v_id, v_code, v_token
    from public.affiliates where lower(email) = lower(trim(p_email));

  if v_id is not null then
    return json_build_object('code', v_code, 'dashboard_token', v_token, 'existing', true);
  end if;

  v_code := public.generate_affiliate_code();
  insert into public.affiliates (name, email, platform, audience_size, promotion_plan, code)
  values (nullif(trim(p_name), ''), lower(trim(p_email)),
          nullif(trim(p_platform), ''), nullif(trim(p_audience_size), ''),
          nullif(trim(p_promotion_plan), ''), v_code)
  returning code, dashboard_token into v_code, v_token;

  return json_build_object('code', v_code, 'dashboard_token', v_token, 'existing', false);
end; $$;

-- ─────────────────────────────────────────────────────────────
-- 8. rpc: track a click on /a/{code}  (anonymous)
-- ─────────────────────────────────────────────────────────────
create or replace function public.track_affiliate_click(
  p_code         text,
  p_visitor_id   text default null,
  p_user_agent   text default null,
  p_referrer_url text default null
) returns void language plpgsql security definer set search_path = public as $$
declare
  v_aff uuid;
begin
  select id into v_aff from public.affiliates where code = upper(p_code);
  if v_aff is null then return; end if;
  insert into public.affiliate_clicks (code, affiliate_id, visitor_id, user_agent, referrer_url)
  values (upper(p_code), v_aff, p_visitor_id, p_user_agent, p_referrer_url);
end; $$;

-- ─────────────────────────────────────────────────────────────
-- 9. rpc: attribute the current user to an affiliate (OAuth / fallback).
--    First-touch across BOTH programs: no-op if already attributed anywhere.
-- ─────────────────────────────────────────────────────────────
create or replace function public.attribute_affiliate(p_code text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid  uuid := auth.uid();
  v_code text := upper(nullif(trim(p_code), ''));
  v_aff  uuid;
begin
  if v_uid is null or v_code is null then return; end if;
  if exists (select 1 from public.referrals          where referred_user_id = v_uid) then return; end if;
  if exists (select 1 from public.affiliate_referrals where referred_user_id = v_uid) then return; end if;

  select id into v_aff from public.affiliates where code = v_code;
  if v_aff is null then return; end if;

  insert into public.affiliate_referrals (affiliate_id, referred_user_id, referred_email, code, status)
  values (v_aff, v_uid, (select email from public.profiles where id = v_uid), v_code, 'signed_up')
  on conflict (referred_user_id) do nothing;
end; $$;

-- ─────────────────────────────────────────────────────────────
-- 10. re-create attribute_referral to also respect the affiliate table
--     (cross-program first touch). Replaces the 0002 version.
-- ─────────────────────────────────────────────────────────────
create or replace function public.attribute_referral(p_code text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid      uuid := auth.uid();
  v_code     text := upper(nullif(trim(p_code), ''));
  v_referrer uuid;
begin
  if v_uid is null or v_code is null then return; end if;
  if exists (select 1 from public.referrals          where referred_user_id = v_uid) then return; end if;
  if exists (select 1 from public.affiliate_referrals where referred_user_id = v_uid) then return; end if;

  select user_id into v_referrer from public.referral_codes where code = v_code;
  if v_referrer is null or v_referrer = v_uid then return; end if;

  insert into public.referrals (referrer_id, referred_user_id, referred_email, code, status)
  values (v_referrer, v_uid, (select email from public.profiles where id = v_uid), v_code, 'signed_up')
  on conflict (referred_user_id) do nothing;

  update public.profiles
    set referred_by = v_code,
        signup_discount_percent = greatest(signup_discount_percent, 20),
        trial_extension_days    = greatest(trial_extension_days, 14)
    where id = v_uid and referred_by is null;
end; $$;

-- ─────────────────────────────────────────────────────────────
-- 11. conversion → commission. R50 bonus + first 30% recurring slice, but
--     only for APPROVED affiliates. Fired by the plan-change trigger.
-- ─────────────────────────────────────────────────────────────
create or replace function public.convert_affiliate_referral(p_referred_user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  ar          public.affiliate_referrals;
  aff         public.affiliates;
  v_price     numeric;
  v_recurring numeric;
begin
  select * into ar from public.affiliate_referrals
    where referred_user_id = p_referred_user_id and status = 'signed_up'
    for update;
  if not found then return; end if;

  select * into aff from public.affiliates where id = ar.affiliate_id;

  update public.affiliate_referrals
    set status = 'converted', converted_at = now() where id = ar.id;

  if aff.status = 'approved' then
    v_price     := public.plan_monthly_price((select plan from public.profiles where id = p_referred_user_id));
    v_recurring := round(coalesce(aff.commission_rate, 30) / 100.0 * coalesce(v_price, 0), 2);

    if v_recurring > 0 then
      insert into public.affiliate_commissions (affiliate_id, affiliate_referral_id, amount, type, reason)
      values (aff.id, ar.id, v_recurring, 'recurring', 'first_payment_commission');
    end if;

    insert into public.affiliate_commissions (affiliate_id, affiliate_referral_id, amount, type, reason)
    values (aff.id, ar.id, coalesce(aff.flat_bonus, 50), 'bonus', 'conversion_bonus');
  end if;
end; $$;

-- extend the plan-change trigger to fire BOTH conversions (only the one the
-- user is actually attributed to will act — attribution is exclusive).
create or replace function public.on_profile_plan_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.plan is distinct from old.plan
     and coalesce(old.plan, 'free') = 'free'
     and coalesce(new.plan, 'free') <> 'free' then
    perform public.convert_referral(new.id);
    perform public.convert_affiliate_referral(new.id);
  end if;
  return new;
end; $$;

drop trigger if exists profiles_plan_convert on public.profiles;
create trigger profiles_plan_convert
  after update of plan on public.profiles
  for each row execute function public.on_profile_plan_change();

-- ─────────────────────────────────────────────────────────────
-- 12. rpc: affiliate's own dashboard, keyed by their secret token (anonymous)
-- ─────────────────────────────────────────────────────────────
create or replace function public.affiliate_dashboard(p_token uuid)
returns json language plpgsql security definer set search_path = public stable as $$
declare
  aff public.affiliates;
begin
  select * into aff from public.affiliates where dashboard_token = p_token;
  if not found then return null; end if;

  return json_build_object(
    'name',            aff.name,
    'email',           aff.email,
    'status',          aff.status,
    'code',            aff.code,
    'commission_rate', aff.commission_rate,
    'flat_bonus',      aff.flat_bonus,
    'created_at',      aff.created_at,
    'clicks',      (select count(*) from public.affiliate_clicks    where affiliate_id = aff.id),
    'signups',     (select count(*) from public.affiliate_referrals where affiliate_id = aff.id),
    'conversions', (select count(*) from public.affiliate_referrals where affiliate_id = aff.id and status = 'converted'),
    'commissions', coalesce((select sum(amount) from public.affiliate_commissions where affiliate_id = aff.id), 0)
  );
end; $$;

-- ─────────────────────────────────────────────────────────────
-- 13. admin rpcs — list every affiliate with balances, and set status.
-- ─────────────────────────────────────────────────────────────
create or replace function public.admin_list_affiliates()
returns json language plpgsql security definer set search_path = public stable as $$
begin
  if not public.is_admin() then raise exception 'not authorized'; end if;
  return coalesce((
    select json_agg(a) from (
      select
        af.id, af.name, af.email, af.platform, af.audience_size, af.promotion_plan,
        af.status, af.code, af.commission_rate, af.flat_bonus, af.created_at,
        (select count(*) from public.affiliate_clicks    c where c.affiliate_id = af.id) as clicks,
        (select count(*) from public.affiliate_referrals r where r.affiliate_id = af.id) as signups,
        (select count(*) from public.affiliate_referrals r where r.affiliate_id = af.id and r.status = 'converted') as conversions,
        coalesce((select sum(amount) from public.affiliate_commissions m where m.affiliate_id = af.id), 0) as commissions
      from public.affiliates af
      order by af.created_at desc
    ) a
  ), '[]'::json);
end; $$;

create or replace function public.admin_set_affiliate_status(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not authorized'; end if;
  if p_status not in ('pending', 'approved', 'rejected') then
    raise exception 'invalid status';
  end if;
  update public.affiliates
    set status = p_status,
        approved_at = case when p_status = 'approved' then now() else approved_at end
    where id = p_id;
end; $$;

-- ─────────────────────────────────────────────────────────────
-- 14. RLS — affiliate tables are reached only through the SECURITY DEFINER
--     rpcs above, so enable RLS with no policies (denies all direct access).
-- ─────────────────────────────────────────────────────────────
alter table public.affiliates            enable row level security;
alter table public.affiliate_clicks      enable row level security;
alter table public.affiliate_referrals   enable row level security;
alter table public.affiliate_commissions enable row level security;

-- ─────────────────────────────────────────────────────────────
-- 15. Grants
-- ─────────────────────────────────────────────────────────────
-- The admin page reads its own profile row (is_admin) directly; RLS keeps it
-- to the current user. Affiliate tables are reached only via the RPCs below.
grant select on public.profiles to authenticated;

grant execute on function public.apply_affiliate(text, text, text, text, text)         to anon, authenticated;
grant execute on function public.track_affiliate_click(text, text, text, text)          to anon, authenticated;
grant execute on function public.affiliate_dashboard(uuid)                              to anon, authenticated;
grant execute on function public.attribute_affiliate(text)                              to authenticated;
grant execute on function public.attribute_referral(text)                               to authenticated;
grant execute on function public.is_admin()                                             to authenticated;
grant execute on function public.admin_list_affiliates()                                to authenticated;
grant execute on function public.admin_set_affiliate_status(uuid, text)                 to authenticated;
-- convert_affiliate_referral / convert_referral remain ungranted (internal only).
