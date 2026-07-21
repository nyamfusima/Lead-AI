-- ============================================================================
-- Referral + Affiliate — database logic tests (self-checking).
--
-- Covers the parts that live in Postgres and can't be tested from JS:
--   code-generation uniqueness, click attribution, signup attribution,
--   conversion crediting (R10 referral; 30% + R50 affiliate), approval gating,
--   first-touch priority across both programs, stats, and the admin gate.
--
-- HOW TO RUN
--   • Supabase SQL editor: paste the whole file and Run, OR
--   • psql:  psql "$DATABASE_URL" -f supabase/tests/referral_affiliate_test.sql
--
-- The whole thing runs in ONE transaction and ends with ROLLBACK, so it leaves
-- no data behind — safe to run against production. Apply 0002 + 0003 first.
-- Any failed check aborts with an assertion error; success prints ✓ lines.
-- ============================================================================

begin;

do $$
declare
  u_referrer  uuid := gen_random_uuid();
  u_ref1      uuid := gen_random_uuid();
  u_aff1      uuid := gen_random_uuid();
  u_aff2      uuid := gen_random_uuid();
  u_ft_aff    uuid := gen_random_uuid();  -- touches affiliate first
  u_ft_ref    uuid := gen_random_uuid();  -- touches referral first
  v_code      text;
  v_aff_code  text;
  v_aff2_code text;
  v_apply     json;
  v_cnt       bigint;
  v_distinct  bigint;
  v_amt       numeric;
  v_status    text;
  v_disc      int;
  v_trial     int;
  v_stats     json;
begin
  -- helper: create an auth user (fires handle_new_user). raw_user_meta_data
  -- carries the first-touch attribution the frontend would set at signup.

  -- 1 ── code generation on signup ------------------------------------------
  insert into auth.users (id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
    values (u_referrer, 'authenticated', 'authenticated', 'referrer@test.local', '{}'::jsonb, '{}'::jsonb, now(), now());
  select code into v_code from public.referral_codes where user_id = u_referrer;
  assert v_code is not null, 'referrer should be issued a referral code';
  assert length(v_code) = 6, 'referral code should be 6 characters';
  raise notice '✓ code generation — referrer code = %', v_code;

  -- 2 ── code uniqueness ----------------------------------------------------
  insert into auth.users (id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
    (gen_random_uuid(), 'authenticated', 'authenticated', 'u_a@test.local', '{}'::jsonb, '{}'::jsonb, now(), now()),
    (gen_random_uuid(), 'authenticated', 'authenticated', 'u_b@test.local', '{}'::jsonb, '{}'::jsonb, now(), now()),
    (gen_random_uuid(), 'authenticated', 'authenticated', 'u_c@test.local', '{}'::jsonb, '{}'::jsonb, now(), now());
  select count(*), count(distinct code) into v_cnt, v_distinct from public.referral_codes;
  assert v_cnt = v_distinct, 'every referral code must be unique';
  raise notice '✓ code uniqueness — % codes, all distinct', v_cnt;

  -- 3 ── referral signup attribution + referred reward ----------------------
  insert into auth.users (id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
    values (u_ref1, 'authenticated', 'authenticated', 'ref1@test.local',
            json_build_object('attribution_kind', 'referral', 'attribution_code', v_code)::jsonb,
            '{}'::jsonb, now(), now());
  select count(*) into v_cnt from public.referrals
    where referrer_id = u_referrer and referred_user_id = u_ref1 and status = 'signed_up';
  assert v_cnt = 1, 'referral signup should create exactly one signed_up row';
  select signup_discount_percent, trial_extension_days into v_disc, v_trial from public.profiles where id = u_ref1;
  assert v_disc = 20, 'referred user should get 20% off';
  assert v_trial = 14, 'referred user should get a 14-day extended trial';
  raise notice '✓ referral signup attribution + referred reward (20%% / 14 days)';

  -- 4 ── referral conversion credits R10 ------------------------------------
  update public.profiles set plan = 'pro' where id = u_ref1;   -- free → paid
  select status into v_status from public.referrals where referred_user_id = u_ref1;
  assert v_status = 'converted', 'referral should convert when the user upgrades';
  select coalesce(sum(amount), 0) into v_amt from public.referral_credits where user_id = u_referrer;
  assert v_amt = 10, format('referrer should earn exactly R10 (got R%s)', v_amt);
  raise notice '✓ referral conversion — referrer credited R10';

  -- 5 ── affiliate application ----------------------------------------------
  select public.apply_affiliate('Aff One', 'aff1@test.local', 'YouTube', '10k', 'reviews') into v_apply;
  v_aff_code := v_apply->>'code';
  assert v_aff_code is not null and length(v_aff_code) = 8, 'affiliate code should be 8 characters';
  select status into v_status from public.affiliates where code = v_aff_code;
  assert v_status = 'pending', 'a new affiliate should start pending';
  raise notice '✓ affiliate application — code % (pending)', v_aff_code;

  -- 6 ── affiliate click tracking -------------------------------------------
  perform public.track_affiliate_click(v_aff_code, 'visitor-1', 'ua', null);
  perform public.track_affiliate_click(lower(v_aff_code), 'visitor-1', 'ua', null);  -- case-insensitive
  perform public.track_affiliate_click('NOSUCH', 'visitor-1', 'ua', null);           -- unknown → ignored
  select count(*) into v_cnt from public.affiliate_clicks where code = v_aff_code;
  assert v_cnt = 2, format('two valid clicks should be logged (got %s)', v_cnt);
  raise notice '✓ affiliate click tracking — % clicks (unknown code ignored)', v_cnt;

  -- 7 ── affiliate signup attribution ---------------------------------------
  insert into auth.users (id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
    values (u_aff1, 'authenticated', 'authenticated', 'affsignup@test.local',
            json_build_object('attribution_kind', 'affiliate', 'attribution_code', v_aff_code)::jsonb,
            '{}'::jsonb, now(), now());
  select count(*) into v_cnt from public.affiliate_referrals
    where code = v_aff_code and referred_user_id = u_aff1 and status = 'signed_up';
  assert v_cnt = 1, 'affiliate signup should create exactly one signed_up row';
  raise notice '✓ affiliate signup attribution';

  -- 8 ── approved affiliate conversion → 30% of plan + R50 bonus -------------
  update public.affiliates set status = 'approved' where code = v_aff_code;
  update public.profiles set plan = 'agency' where id = u_aff1;   -- agency = R1499
  select status into v_status from public.affiliate_referrals where referred_user_id = u_aff1;
  assert v_status = 'converted', 'affiliate referral should convert on upgrade';
  select coalesce(sum(amount), 0) into v_amt from public.affiliate_commissions
    where affiliate_id = (select id from public.affiliates where code = v_aff_code);
  -- 30% of 1499 = 449.70, plus R50 bonus = 499.70
  assert v_amt = 499.70, format('approved affiliate should accrue R499.70 (got R%s)', v_amt);
  select count(*) into v_cnt from public.affiliate_commissions
    where affiliate_id = (select id from public.affiliates where code = v_aff_code)
      and type = 'bonus' and amount = 50;
  assert v_cnt = 1, 'there should be exactly one R50 bonus row';
  raise notice '✓ approved affiliate conversion — 30%% (R449.70) + R50 bonus = R499.70';

  -- 9 ── pending affiliate earns NO commission ------------------------------
  select public.apply_affiliate('Aff Two', 'aff2@test.local', null, null, null) into v_apply;
  v_aff2_code := v_apply->>'code';
  insert into auth.users (id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
    values (u_aff2, 'authenticated', 'authenticated', 'aff2signup@test.local',
            json_build_object('attribution_kind', 'affiliate', 'attribution_code', v_aff2_code)::jsonb,
            '{}'::jsonb, now(), now());
  update public.profiles set plan = 'pro' where id = u_aff2;   -- affiliate still pending
  select status into v_status from public.affiliate_referrals where referred_user_id = u_aff2;
  assert v_status = 'converted', 'the referral is still marked converted';
  select coalesce(sum(amount), 0) into v_amt from public.affiliate_commissions
    where affiliate_id = (select id from public.affiliates where code = v_aff2_code);
  assert v_amt = 0, format('a pending affiliate should earn nothing (got R%s)', v_amt);
  raise notice '✓ approval gating — pending affiliate earns no commission';

  -- 10 ── first touch: affiliate wins over a later referral RPC -------------
  insert into auth.users (id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
    values (u_ft_aff, 'authenticated', 'authenticated', 'ftaff@test.local',
            json_build_object('attribution_kind', 'affiliate', 'attribution_code', v_aff_code)::jsonb,
            '{}'::jsonb, now(), now());
  perform set_config('request.jwt.claims', json_build_object('sub', u_ft_aff::text)::text, true);
  perform public.attribute_referral(v_code);   -- must be a no-op
  select count(*) into v_cnt from public.referrals where referred_user_id = u_ft_aff;
  assert v_cnt = 0, 'affiliate-first user must NOT gain a referral attribution';
  raise notice '✓ first-touch priority — affiliate wins over later referral';

  -- 11 ── first touch: referral wins over a later affiliate RPC -------------
  insert into auth.users (id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
    values (u_ft_ref, 'authenticated', 'authenticated', 'ftref@test.local',
            json_build_object('attribution_kind', 'referral', 'attribution_code', v_code)::jsonb,
            '{}'::jsonb, now(), now());
  perform set_config('request.jwt.claims', json_build_object('sub', u_ft_ref::text)::text, true);
  perform public.attribute_affiliate(v_aff_code);   -- must be a no-op
  select count(*) into v_cnt from public.affiliate_referrals where referred_user_id = u_ft_ref;
  assert v_cnt = 0, 'referral-first user must NOT gain an affiliate attribution';
  raise notice '✓ first-touch priority — referral wins over later affiliate';

  -- 12 ── referral stats RPC ------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', u_referrer::text)::text, true);
  select public.get_referral_stats() into v_stats;
  assert (v_stats->>'converted')::int >= 1, 'stats should report >= 1 conversion';
  assert (v_stats->>'credits')::numeric = 10, 'stats should report R10 in credits';
  raise notice '✓ referral stats — total=%, converted=%, credits=R%',
    v_stats->>'total', v_stats->>'converted', v_stats->>'credits';

  -- 13 ── admin gate --------------------------------------------------------
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', u_ref1::text)::text, true);  -- not admin
    perform public.admin_list_affiliates();
    raise exception 'admin_list_affiliates should have rejected a non-admin';
  exception when others then
    if sqlerrm not like '%not authorized%' then raise; end if;
    raise notice '✓ admin gate — non-admin is rejected';
  end;

  update public.profiles set is_admin = true where id = u_ref1;
  perform set_config('request.jwt.claims', json_build_object('sub', u_ref1::text)::text, true);
  select json_array_length(public.admin_list_affiliates()) into v_cnt;
  assert v_cnt >= 2, 'an admin should see every affiliate';
  raise notice '✓ admin gate — admin lists all affiliates (% found)', v_cnt;

  raise notice '';
  raise notice '=================================================';
  raise notice '  ALL REFERRAL + AFFILIATE DATABASE TESTS PASSED';
  raise notice '=================================================';
end $$;

rollback;
