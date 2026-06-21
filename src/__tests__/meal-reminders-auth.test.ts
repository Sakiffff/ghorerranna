import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Verifies the meal-reminders public hook accepts the canonical pg_cron
 * `apikey` header (the Supabase publishable key) AND the dedicated
 * MEAL_REMINDER_SECRET, and rejects everything else.
 *
 * Root cause of "users not getting reminders": the cron job hit the
 * endpoint without an apikey header so every minute returned 401 and
 * no push notifications ever went out.
 */

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => ({
      select: () => ({ eq: async () => ({ data: [], error: null }) }),
      delete: () => ({ in: async () => ({ error: null }) }),
      insert: async () => ({ error: null }),
    }),
  },
}));

vi.mock("web-push", () => ({
  default: { setVapidDetails: vi.fn(), sendNotification: vi.fn() },
  setVapidDetails: vi.fn(),
  sendNotification: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (config: unknown) => config,
}));

const ANON = "anon-key-xyz";
const SECRET = "meal-secret-abc";

async function loadRoute() {
  vi.resetModules();
  process.env.SUPABASE_PUBLISHABLE_KEY = ANON;
  process.env.MEAL_REMINDER_SECRET = SECRET;
  process.env.VAPID_PRIVATE_KEY = "x";
  process.env.VAPID_SUBJECT = "mailto:t@t.t";
  const mod = await import("@/routes/api/public/hooks/meal-reminders");
  return (mod.Route as any).server.handlers.POST;
}

function req(headers: Record<string, string> = {}) {
  return new Request("http://test/api/public/hooks/meal-reminders", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: "{}",
  });
}

describe("meal-reminders auth", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects with no apikey", async () => {
    const POST = await loadRoute();
    const res: Response = await POST({ request: req() });
    expect(res.status).toBe(401);
  });

  it("accepts the Supabase anon/publishable key (the cron pattern)", async () => {
    const POST = await loadRoute();
    const res: Response = await POST({ request: req({ apikey: ANON }) });
    expect(res.status).toBe(200);
  });

  it("accepts MEAL_REMINDER_SECRET", async () => {
    const POST = await loadRoute();
    const res: Response = await POST({ request: req({ apikey: SECRET }) });
    expect(res.status).toBe(200);
  });

  it("rejects a bogus key", async () => {
    const POST = await loadRoute();
    const res: Response = await POST({ request: req({ apikey: "nope" }) });
    expect(res.status).toBe(401);
  });
});
