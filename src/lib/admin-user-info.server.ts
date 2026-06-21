import { supabaseAdmin } from "@/integrations/supabase/client.server";

export async function getUserInfoAsAdmin({
  targetUserId,
  callerId,
}: {
  targetUserId: string;
  callerId: string;
}) {
  const { data: isAdminRow, error: roleErr } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", callerId)
    .eq("role", "admin")
    .maybeSingle();
  if (roleErr) throw new Error(roleErr.message);
  if (!isAdminRow) throw new Error("Not authorized");

  const { data: authData, error: authErr } =
    await supabaseAdmin.auth.admin.getUserById(targetUserId);
  if (authErr) throw new Error(authErr.message);

  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("display_name, phone, avatar_url, created_at, referral_code")
    .eq("id", targetUserId)
    .maybeSingle();

  const { data: roles } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", targetUserId);

  const { count: orderCount } = await supabaseAdmin
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("customer_id", targetUserId);

  return {
    email: authData.user?.email ?? null,
    phone_auth: authData.user?.phone ?? null,
    auth_created_at: authData.user?.created_at ?? null,
    last_sign_in_at: authData.user?.last_sign_in_at ?? null,
    profile: profile ?? null,
    roles: (roles ?? []).map((r) => r.role as string),
    order_count: orderCount ?? 0,
  };
}
