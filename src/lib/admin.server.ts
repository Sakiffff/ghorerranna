import { supabaseAdmin } from "@/integrations/supabase/client.server";

type AdminClient = {
  from: typeof supabaseAdmin.from;
  auth: typeof supabaseAdmin.auth;
};

type UserScopedClient = {
  rpc: typeof supabaseAdmin.rpc;
};

export async function deleteUserAsAdmin({
  targetUserId,
  callerId,
  userSupabase,
  adminSupabase = supabaseAdmin,
}: {
  targetUserId: string;
  callerId: string;
  userSupabase: UserScopedClient;
  adminSupabase?: AdminClient;
}) {
  const { data: isAdminRow, error: roleErr } = await adminSupabase
    .from("user_roles")
    .select("role")
    .eq("user_id", callerId)
    .eq("role", "admin")
    .maybeSingle();

  if (roleErr) throw new Error(roleErr.message);
  if (!isAdminRow) throw new Error("Not authorized");
  if (targetUserId === callerId) throw new Error("Admins cannot delete themselves");

  // Run the wipe as the signed-in admin, not the service role, so the
  // database function's auth.uid() check sees the real admin user.
  const { error: rpcErr } = await userSupabase.rpc("admin_delete_user", {
    _user_id: targetUserId,
  });
  if (rpcErr) throw new Error(rpcErr.message);

  const { error: authErr } = await adminSupabase.auth.admin.deleteUser(targetUserId);
  if (authErr && !/not.?found/i.test(authErr.message)) {
    throw new Error(authErr.message);
  }

  return { ok: true };
}