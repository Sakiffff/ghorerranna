import { describe, expect, it, vi } from "vitest";
import { deleteUserAsAdmin } from "../admin.server";

function createClients({
  roleRow = { role: "admin" },
  roleError = null,
  rpcError = null,
  authError = null,
}: {
  roleRow?: { role: string } | null;
  roleError?: { message: string } | null;
  rpcError?: { message: string } | null;
  authError?: { message: string } | null;
} = {}) {
  const roleQuery = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: roleRow, error: roleError }),
  };
  const adminSupabase = {
    from: vi.fn(() => roleQuery),
    auth: { admin: { deleteUser: vi.fn().mockResolvedValue({ error: authError }) } },
  };
  const userSupabase = {
    rpc: vi.fn().mockResolvedValue({ error: rpcError }),
  };

  return { adminSupabase, userSupabase, roleQuery };
}

describe("deleteUserAsAdmin", () => {
  it("wipes user data through the signed-in admin session before deleting the auth user", async () => {
    const { adminSupabase, userSupabase } = createClients();

    await expect(
      deleteUserAsAdmin({
        targetUserId: "22222222-2222-4222-8222-222222222222",
        callerId: "11111111-1111-4111-8111-111111111111",
        userSupabase: userSupabase as never,
        adminSupabase: adminSupabase as never,
      }),
    ).resolves.toEqual({ ok: true });

    expect(userSupabase.rpc).toHaveBeenCalledWith("admin_delete_user", {
      _user_id: "22222222-2222-4222-8222-222222222222",
    });
    expect(adminSupabase.auth.admin.deleteUser).toHaveBeenCalledWith(
      "22222222-2222-4222-8222-222222222222",
    );
  });

  it("blocks non-admin callers before any deletion happens", async () => {
    const { adminSupabase, userSupabase } = createClients({ roleRow: null });

    await expect(
      deleteUserAsAdmin({
        targetUserId: "22222222-2222-4222-8222-222222222222",
        callerId: "11111111-1111-4111-8111-111111111111",
        userSupabase: userSupabase as never,
        adminSupabase: adminSupabase as never,
      }),
    ).rejects.toThrow("Not authorized");

    expect(userSupabase.rpc).not.toHaveBeenCalled();
    expect(adminSupabase.auth.admin.deleteUser).not.toHaveBeenCalled();
  });

  it("prevents admins from deleting their own account", async () => {
    const { adminSupabase, userSupabase } = createClients();

    await expect(
      deleteUserAsAdmin({
        targetUserId: "11111111-1111-4111-8111-111111111111",
        callerId: "11111111-1111-4111-8111-111111111111",
        userSupabase: userSupabase as never,
        adminSupabase: adminSupabase as never,
      }),
    ).rejects.toThrow("Admins cannot delete themselves");

    expect(userSupabase.rpc).not.toHaveBeenCalled();
    expect(adminSupabase.auth.admin.deleteUser).not.toHaveBeenCalled();
  });
});