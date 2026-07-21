# Referral + Affiliate — Manual QA Checklist

Click through this in a browser before deploying. Assumes:

- Migrations **0002** then **0003** applied to Supabase.
- You've made yourself admin:
  `update public.profiles set is_admin = true where email = 'nyamfusima@gmail.com';`
- Dev server running: `npm run dev` (open the printed local URL, e.g. `http://localhost:8080`).
- Two browsers (or one normal + one incognito) so you can act as **referrer** and **new user** separately.

> 💡 Payment isn't live, so "conversion" = a user moving off the free plan. To simulate it, run in the
> Supabase SQL editor: `update public.profiles set plan = 'pro' where email = '<the-new-user-email>';`

---

## A. Referral — get your link
- [ ] Sign in, open **Referrals** (sidebar "Referrals" link, or the "Invite & earn R10" widget).
- [ ] Page loads: 4 stat cards (Total / Pending / Converted / Credit), your link, share buttons, empty referral table.
- [ ] Your code shows as a 6-character badge; the link is `…/ref/<CODE>`.
- [ ] **Copy link** copies it (toast confirms). WhatsApp / Email / X buttons open with the link pre-filled.

## B. Referral — landing → signup attribution
- [ ] In the **second browser**, open the `…/ref/<CODE>` link.
- [ ] Landing shows "20% off + 14-day extended trial" and a "Claim your offer" button.
- [ ] Click it → lands on `/login?ref=<CODE>`, **sign-up mode**, with the blue "You're getting 20% off…" banner.
- [ ] Create a new account. (If email confirmation is on, confirm via the email link.)
- [ ] Back in the **first browser**, refresh `/referrals` → **Total = 1**, one **Pending** row (referred email masked).

## C. Referral — conversion credits R10
- [ ] Run the SQL to set the new user's plan to `pro` (see note above).
- [ ] Refresh `/referrals` → the row flips to **Converted**, **Credit = R10**, Converted stat = 1.

## D. Referral — success-moment toast (24h cooldown)
- [ ] As a signed-in user, run a **lead search** (Dashboard → Search). After results, a dismissable
      "Invite & earn R10" toast appears with an **Invite** action.
- [ ] Do another success action (export CSV, or generate a script/WhatsApp) → **no second toast** (24h cooldown).
- [ ] (Optional) Clear it: in DevTools console `localStorage.removeItem('ar_referral_toast_at')`, repeat a search → toast returns.
- [ ] Clicking **Invite** on the toast opens `/referrals`.

## E. Affiliate — application
- [ ] Open `/affiliates` (also linked in the landing "Refer & earn" section + footer).
- [ ] Fill name, email, platform, audience, plan → **Apply to join**.
- [ ] Success screen shows your **affiliate link** (`…/a/<CODE>`, 8 chars) and a **private dashboard link**.
- [ ] Copy buttons work; **Open my dashboard** goes to `/affiliates/dashboard/<token>`.
- [ ] Re-submitting the **same email** returns the **same** code/token ("Welcome back").

## F. Affiliate — landing, click tracking & dashboard
- [ ] Open the affiliate link `…/a/<CODE>` (second browser / incognito) → promo landing renders.
- [ ] Open your **dashboard link** → status **Pending review**, stats show **Clicks ≥ 1**.
- [ ] From the affiliate landing, click **Get started free** → `/login?aff=<CODE>` → create a new account.
- [ ] Refresh the affiliate dashboard → **Signups = 1**.

## G. Affiliate — admin approve + commission
- [ ] As the admin user, open `/admin/affiliates`.
- [ ] The affiliate appears with funnel counts. Non-admins visiting this page see an "Admins only" card.
- [ ] Click **Approve** → status badge turns green (toast confirms).
- [ ] Set that affiliate-referred user's plan to a paid tier (e.g. `agency`) via SQL.
- [ ] Refresh the affiliate dashboard → **Conversions = 1**, **Commission = R499.70** (30% of R1499 + R50).
      (For `pro` it's R289.70; for `starter` R139.70.)
- [ ] Admin page "Commissions" total reflects it.

## H. First-touch priority (referral vs affiliate)
- [ ] Fresh incognito: open an **affiliate** link `…/a/<CODE>` first, then a **referral** link `…/ref/<CODE>`, then sign up.
- [ ] Result: the **affiliate** gets the signup (affiliate dashboard Signups +1); the referrer's `/referrals` does **not**.
- [ ] Repeat with the order reversed (referral link first) → the **referrer** gets it, the affiliate does not.

## I. Landing page + states
- [ ] Home page shows the **"Refer & earn"** section (referral card + affiliate card) with correct amounts (R10; 30% + R50).
- [ ] Footer has "Refer & earn" and "Affiliates" links.
- [ ] `/affiliates/dashboard/<garbage-token>` → "Dashboard not found" card.
- [ ] `/affiliates/dashboard` (no token) → prompt to open your access link / apply.
- [ ] `/referrals` and `/admin/affiliates` while signed **out** → redirected to `/login`.
- [ ] Everything is legible and usable at mobile width (tables collapse to cards).
```
