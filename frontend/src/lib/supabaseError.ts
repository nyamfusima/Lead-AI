// Turn a Supabase/PostgREST error into a helpful, user-facing message.
// The most common cause during setup is that the referral/affiliate migrations
// haven't been applied yet, so the RPC or table doesn't exist.
export function describeSupabaseError(err: unknown, fallback: string): string {
  const e = err as { code?: string; message?: string } | null;
  const code = e?.code ?? "";
  const msg = e?.message ?? "";

  const notSetUp =
    code === "PGRST202" || // RPC not found in schema cache
    code === "PGRST205" || // table not found in schema cache
    code === "42P01" || //    undefined_table
    code === "42883" || //    undefined_function
    /could not find the (function|table)|does not exist|schema cache/i.test(msg);

  if (notSetUp) {
    return "This feature isn't set up in Supabase yet. Apply migrations 0002_referrals.sql and 0003_affiliates.sql to your project, then reload.";
  }
  return msg || fallback;
}
