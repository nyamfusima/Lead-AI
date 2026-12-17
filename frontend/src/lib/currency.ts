// Display currency for referral credits and affiliate commissions.
// Amounts are stored as plain numbers in Supabase (credit_amount, flat_bonus,
// commissions); this only controls how they are shown.
export const REWARD_CURRENCY = "USD";

const whole = new Intl.NumberFormat("en-US", { style: "currency", currency: REWARD_CURRENCY, maximumFractionDigits: 0 });
const cents = new Intl.NumberFormat("en-US", { style: "currency", currency: REWARD_CURRENCY, minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** $10 — for headline reward amounts. */
export const money = (amount: number | string | null | undefined) => whole.format(Number(amount ?? 0));

/** $10.00 — for balances and ledgers. */
export const moneyExact = (amount: number | string | null | undefined) => cents.format(Number(amount ?? 0));
