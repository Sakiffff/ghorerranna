import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * End-to-end logic tests for the meal-reminders cron endpoint.
 *
 * Covers:
 *  - Single reminder fires AT the configured time (no lead by default)
 *  - All three meals fire on the same day
 *  - Timezone correctness (Asia/Dhaka vs America/New_York)
 *  - Idempotency across "browser refresh" (multiple cron ticks same minute) —
 *    once last_sent_date is today, no duplicate push goes out
 *  - When the user has no push subscription, the in-app row is still saved
 *    (so the bell shows the reminder) but no push is attempted
 *  - When permission is "denied" the user has no subscription row and no push
 *    is sent — but the in-app notification still lands
 */

type Row = {
  user_id: string;
  enabled: boolean;
  timezone: string;
  breakfast_start: string | null;
  breakfast_end: string | null;
  lunch_start: string | null;
  lunch_end: string | null;
  dinner_start: string | null;
  dinner_end: string | null;
  breakfast_lead_minutes?: number | null;
  lunch_lead_minutes?: number | null;
  dinner_lead_minutes?: number | null;
  breakfast_last_sent_date?: string | null;
  lunch_last_sent_date?: string | null;
  dinner_last_sent_date?: string | null;
};

type Sub = { user_id: string; endpoint: string; p256dh: string; auth: string };

const state: {
  prefs: Row[];
  subs: Sub[];
  notifications: Array<{ user_id: string; title: string; body: string | null }>;
  pushes: Array<{ endpoint: string; payload: string }>;
} = { prefs: [], subs: [], notifications: [], pushes: [] };

vi.mock("@/integrations/supabase/client.server", () => {
  const tableHandlers: Record<string, any> = {
    meal_preferences: () => {
      const builder: any = {
        _filter: (_r: Row) => true,
        select: () => builder,
        eq: (col: string, val: any) => {
          const prev = builder._filter;
          builder._filter = (r: Row) => prev(r) && (r as any)[col] === val;
          return builder;
        },
        update: (patch: Partial<Row>) => ({
          eq: async (col: string, val: any) => {
            state.prefs = state.prefs.map((r) =>
              (r as any)[col] === val ? { ...r, ...patch } : r,
            );
            return { error: null };
          },
        }),
        then: (resolve: any) =>
          resolve({ data: state.prefs.filter(builder._filter), error: null }),
      };
      return builder;
    },
    push_subscriptions: () => {
      const builder: any = {
        _filter: (_s: Sub) => true,
        select: () => builder,
        eq: (col: string, val: any) => {
          const prev = builder._filter;
          builder._filter = (s: Sub) => prev(s) && (s as any)[col] === val;
          return builder;
        },
        delete: () => ({
          in: async (col: string, vals: any[]) => {
            state.subs = state.subs.filter(
              (s) => !vals.includes((s as any)[col]),
            );
            return { error: null };
          },
        }),
        then: (resolve: any) =>
          resolve({ data: state.subs.filter(builder._filter), error: null }),
      };
      return builder;
    },
    notifications: () => ({
      insert: async (row: any) => {
        state.notifications.push(row);
        return { error: null };
      },
    }),
  };
  return {
    supabaseAdmin: {
      from: (name: string) => tableHandlers[name](),
    },
  };
});

vi.mock("web-push", () => {
  const sendNotification = vi.fn(async (sub: any, payload: string) => {
    state.pushes.push({ endpoint: sub.endpoint, payload });
  });
  return {
    default: { setVapidDetails: vi.fn(), sendNotification },
    setVapidDetails: vi.fn(),
    sendNotification,
  };
});

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (config: unknown) => config,
}));

const ANON = "anon-key";

async function loadPOST() {
  vi.resetModules();
  process.env.SUPABASE_PUBLISHABLE_KEY = ANON;
  process.env.VAPID_PRIVATE_KEY = "x";
  process.env.VAPID_SUBJECT = "mailto:t@t.t";
  const mod = await import("@/routes/api/public/hooks/meal-reminders");
  return (mod.Route as any).server.handlers.POST;
}

function call() {
  return new Request("http://test/api/public/hooks/meal-reminders", {
    method: "POST",
    headers: { apikey: ANON, "content-type": "application/json" },
    body: "{}",
  });
}

/**
 * Build a Date that, when interpreted in `tz`, lands at HH:MM.
 * We do that by constructing the time as if it were UTC, then offsetting.
 * Simpler approach: pick a known instant and assert behaviour against the
 * wall-clock time the route computes.
 */
function instantAt(tz: string, hh: number, mm: number): Date {
  // Find a UTC instant whose zoned wall clock equals hh:mm today in tz.
  // Use Intl to compute the offset, then adjust.
  const probe = new Date(Date.UTC(2030, 0, 15, hh, mm, 0));
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(probe);
  const get = (t: string) => parseInt(parts.find((p) => p.type === t)!.value, 10);
  const observedMin = get("hour") * 60 + get("minute");
  const wantedMin = hh * 60 + mm;
  const delta = wantedMin - observedMin;
  return new Date(probe.getTime() + delta * 60_000);
}

function reset() {
  state.prefs = [];
  state.subs = [];
  state.notifications = [];
  state.pushes = [];
  vi.useRealTimers();
}

function baseRow(over: Partial<Row> = {}): Row {
  return {
    user_id: "u1",
    enabled: true,
    timezone: "Asia/Dhaka",
    breakfast_start: null,
    breakfast_end: null,
    lunch_start: null,
    lunch_end: null,
    dinner_start: null,
    dinner_end: null,
    breakfast_lead_minutes: 0,
    lunch_lead_minutes: 0,
    dinner_lead_minutes: 0,
    breakfast_last_sent_date: null,
    lunch_last_sent_date: null,
    dinner_last_sent_date: null,
    ...over,
  };
}

describe("meal reminders delivery", () => {
  beforeEach(reset);

  it("fires a single reminder AT the configured time", async () => {
    state.prefs = [baseRow({ breakfast_start: "08:00:00" })];
    state.subs = [
      { user_id: "u1", endpoint: "https://push/u1", p256dh: "p", auth: "a" },
    ];
    vi.useFakeTimers().setSystemTime(instantAt("Asia/Dhaka", 8, 0));
    const POST = await loadPOST();
    const res = await POST({ request: call() });
    expect(res.status).toBe(200);
    expect(state.pushes).toHaveLength(1);
    expect(state.notifications).toHaveLength(1);
    expect(state.notifications[0].title).toMatch(/Breakfast/i);
  });

  it("fires all three meals across the day", async () => {
    state.prefs = [
      baseRow({
        breakfast_start: "08:00:00",
        lunch_start: "13:00:00",
        dinner_start: "20:00:00",
      }),
    ];
    state.subs = [
      { user_id: "u1", endpoint: "https://push/u1", p256dh: "p", auth: "a" },
    ];
    for (const [h, m] of [
      [8, 0],
      [13, 0],
      [20, 0],
    ] as const) {
      vi.useFakeTimers().setSystemTime(instantAt("Asia/Dhaka", h, m));
      const POST = await loadPOST();
      await POST({ request: call() });
    }
    expect(state.pushes).toHaveLength(3);
    const titles = state.notifications.map((n) => n.title).join("|");
    expect(titles).toMatch(/Breakfast/i);
    expect(titles).toMatch(/Lunch/i);
    expect(titles).toMatch(/Dinner/i);
  });

  it("respects the user's timezone", async () => {
    state.prefs = [
      baseRow({ user_id: "ny", timezone: "America/New_York", lunch_start: "13:00:00" }),
    ];
    state.subs = [
      { user_id: "ny", endpoint: "https://push/ny", p256dh: "p", auth: "a" },
    ];
    // 13:00 in Dhaka is NOT 13:00 in NY → must NOT fire
    vi.useFakeTimers().setSystemTime(instantAt("Asia/Dhaka", 13, 0));
    let POST = await loadPOST();
    await POST({ request: call() });
    expect(state.pushes).toHaveLength(0);

    // 13:00 in NY → must fire
    vi.useFakeTimers().setSystemTime(instantAt("America/New_York", 13, 0));
    POST = await loadPOST();
    await POST({ request: call() });
    expect(state.pushes).toHaveLength(1);
  });

  it("is idempotent across repeated cron ticks (refresh-safe)", async () => {
    state.prefs = [baseRow({ breakfast_start: "08:00:00" })];
    state.subs = [
      { user_id: "u1", endpoint: "https://push/u1", p256dh: "p", auth: "a" },
    ];
    vi.useFakeTimers().setSystemTime(instantAt("Asia/Dhaka", 8, 0));
    const POST = await loadPOST();
    await POST({ request: call() });
    await POST({ request: call() });
    await POST({ request: call() });
    expect(state.pushes).toHaveLength(1);
  });

  it("permission denied / no subscription: still saves in-app notif, no push", async () => {
    state.prefs = [baseRow({ breakfast_start: "08:00:00" })];
    state.subs = []; // user denied / never subscribed
    vi.useFakeTimers().setSystemTime(instantAt("Asia/Dhaka", 8, 0));
    const POST = await loadPOST();
    await POST({ request: call() });
    expect(state.pushes).toHaveLength(0);
    expect(state.notifications).toHaveLength(1);
  });

  it("permission granted with subscription: push is delivered", async () => {
    state.prefs = [baseRow({ dinner_start: "20:00:00" })];
    state.subs = [
      { user_id: "u1", endpoint: "https://push/u1", p256dh: "p", auth: "a" },
    ];
    vi.useFakeTimers().setSystemTime(instantAt("Asia/Dhaka", 20, 0));
    const POST = await loadPOST();
    await POST({ request: call() });
    expect(state.pushes).toHaveLength(1);
    expect(state.pushes[0].payload).toContain("Dinner");
  });

  it("does NOT fire outside the 5-minute window", async () => {
    state.prefs = [baseRow({ lunch_start: "13:00:00" })];
    state.subs = [
      { user_id: "u1", endpoint: "https://push/u1", p256dh: "p", auth: "a" },
    ];
    vi.useFakeTimers().setSystemTime(instantAt("Asia/Dhaka", 12, 50));
    const POST = await loadPOST();
    await POST({ request: call() });
    expect(state.pushes).toHaveLength(0);
  });
});
