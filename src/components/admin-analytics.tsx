import { useCallback, useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getAdminAnalyticsFn } from "@/lib/analytics.functions";
import type { AnalyticsPayload } from "@/lib/analytics.server";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Loader2, RefreshCw, TrendingUp, Users, UtensilsCrossed, ShoppingBag, Wallet, ChefHat, Bike, MapPin, Star, Ticket, LifeBuoy, HeartPulse, Sparkles, AlertTriangle, CheckCircle2 } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Kpi, Panel, DataTable, tk, EmptyNote, HealthBadge, MetricHint, DeltaPill } from "@/components/analytics/analytics-ui";

type PresetKey = "today" | "yesterday" | "7d" | "30d" | "90d" | "month" | "lastMonth" | "custom";

const PRESETS: { key: PresetKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "7d", label: "Last 7 days" },
  { key: "30d", label: "Last 30 days" },
  { key: "90d", label: "Last 90 days" },
  { key: "month", label: "This month" },
  { key: "lastMonth", label: "Last month" },
  { key: "custom", label: "Custom" },
];

function rangeFor(preset: PresetKey): { from: string; to: string } {
  const now = new Date();
  const end = new Date(now);
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  switch (preset) {
    case "today":
      break;
    case "yesterday":
      start.setDate(start.getDate() - 1);
      end.setTime(start.getTime() + 86399000);
      break;
    case "7d":
      start.setDate(start.getDate() - 6);
      break;
    case "30d":
      start.setDate(start.getDate() - 29);
      break;
    case "90d":
      start.setDate(start.getDate() - 89);
      break;
    case "month":
      start.setDate(1);
      break;
    case "lastMonth": {
      start.setDate(1);
      start.setMonth(start.getMonth() - 1);
      const e = new Date(start);
      e.setMonth(e.getMonth() + 1);
      e.setDate(0);
      e.setHours(23, 59, 59, 999);
      return { from: start.toISOString(), to: e.toISOString() };
    }
    default:
      start.setDate(start.getDate() - 29);
  }
  return { from: start.toISOString(), to: end.toISOString() };
}

const SECTIONS = [
  { key: "overview", label: "Dashboard", icon: TrendingUp },
  { key: "users", label: "Users", icon: Users },
  { key: "foods", label: "Foods", icon: UtensilsCrossed },
  { key: "orders", label: "Orders", icon: ShoppingBag },
  { key: "revenue", label: "Revenue", icon: Wallet },
  { key: "chefs", label: "Home chefs", icon: ChefHat },
  { key: "delivery", label: "Delivery", icon: Bike },
  { key: "geo", label: "Geography", icon: MapPin },
  { key: "feedback", label: "Feedback", icon: Star },
  { key: "offers", label: "Offers", icon: Ticket },
  { key: "support", label: "Support", icon: LifeBuoy },
  { key: "health", label: "Business health", icon: HeartPulse },
  { key: "insights", label: "Insights", icon: Sparkles },
] as const;

type SectionKey = (typeof SECTIONS)[number]["key"];

const AXIS = { fontSize: 11, stroke: "hsl(var(--muted-foreground))" } as const;
const chartTooltip = {
  contentStyle: {
    borderRadius: 12,
    border: "1px solid hsl(var(--border))",
    background: "hsl(var(--card))",
    fontSize: 12,
  },
} as const;

function shortDate(d: string) {
  return new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

export function AdminAnalytics() {
  const run = useServerFn(getAdminAnalyticsFn);
  const [preset, setPreset] = useState<PresetKey>("30d");
  const [custom, setCustom] = useState(() => {
    const r = rangeFor("30d");
    return { from: r.from.slice(0, 10), to: r.to.slice(0, 10) };
  });
  const [section, setSection] = useState<SectionKey>("overview");
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const range = useMemo(() => {
    if (preset !== "custom") return rangeFor(preset);
    return {
      from: new Date(`${custom.from}T00:00:00`).toISOString(),
      to: new Date(`${custom.to}T23:59:59`).toISOString(),
    };
  }, [preset, custom]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await run({ data: { from: range.from, to: range.to } });
      setData(res as AnalyticsPayload);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load analytics");
    } finally {
      setLoading(false);
    }
  }, [run, range.from, range.to]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-4">
      {/* filter bar */}
      <Card className="p-3 space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {PRESETS.map((p) => (
            <Button
              key={p.key}
              size="sm"
              variant={preset === p.key ? "default" : "outline"}
              className="h-8 text-xs"
              onClick={() => setPreset(p.key)}
            >
              {p.label}
            </Button>
          ))}
          <Button size="sm" variant="ghost" className="h-8 ml-auto" onClick={load} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
        {preset === "custom" && (
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="date"
              className="h-9 w-auto"
              value={custom.from}
              onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))}
            />
            <span className="text-muted-foreground text-sm">to</span>
            <Input
              type="date"
              className="h-9 w-auto"
              value={custom.to}
              onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))}
            />
          </div>
        )}
        <p className="text-[11px] text-muted-foreground">
          Showing {shortDate(range.from)} – {shortDate(range.to)}, compared with the previous period of the same length.
        </p>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[200px_minmax(0,1fr)]">
        {/* sidebar */}
        <nav className="lg:sticky lg:top-[120px] lg:self-start">
          <div className="flex lg:flex-col gap-1 overflow-x-auto fancy-scroll pb-1 lg:pb-0">
            {SECTIONS.map((s) => {
              const Icon = s.icon;
              const active = section === s.key;
              return (
                <button
                  key={s.key}
                  onClick={() => setSection(s.key)}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold whitespace-nowrap transition-colors ${
                    active ? "bg-primary/12 text-primary" : "text-muted-foreground hover:bg-muted"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {s.label}
                </button>
              );
            })}
          </div>
        </nav>

        <div className="min-w-0">
          {loading && !data ? (
            <Card className="p-12 grid place-items-center">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </Card>
          ) : error ? (
            <Card className="p-8 text-center text-sm text-destructive">{error}</Card>
          ) : data ? (
            <SectionView section={section} d={data} go={setSection} />
          ) : null}
        </div>
      </div>
    </div>
  );
}

function SectionView({ section, d, go }: { section: SectionKey; d: AnalyticsPayload; go: (s: SectionKey) => void }) {
  switch (section) {
    case "overview":
      return <Overview d={d} go={go} />;
    case "users":
      return <UsersSection d={d} />;
    case "foods":
      return <FoodsSection d={d} />;
    case "orders":
      return <OrdersSection d={d} />;
    case "revenue":
      return <RevenueSection d={d} />;
    case "chefs":
      return <ChefsSection d={d} />;
    case "delivery":
      return <DeliverySection d={d} />;
    case "geo":
      return <GeoSection d={d} />;
    case "feedback":
      return <FeedbackSection d={d} />;
    case "offers":
      return <OffersSection d={d} />;
    case "support":
      return <SupportSection d={d} />;
    case "health":
      return <HealthSection d={d} />;
    case "insights":
      return <InsightsSection d={d} />;
  }
}

/* ------------------------------- Dashboard ------------------------------- */

function Overview({ d, go }: { d: AnalyticsPayload; go: (s: SectionKey) => void }) {
  const o = d.overview;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
        <Kpi label="Total revenue" value={tk(o.revenue.value)} delta={o.revenue} hint="Everything customers paid for orders placed in this period." onClick={() => go("revenue")} />
        <Kpi label="Total orders" value={String(o.orders.value)} delta={o.orders} hint="Orders placed in this period, any status." onClick={() => go("orders")} />
        <Kpi label="Completed" value={String(o.completed.value)} delta={o.completed} hint="Orders that reached Delivered." onClick={() => go("orders")} />
        <Kpi label="Cancelled" value={String(o.cancelled.value)} delta={o.cancelled} invert hint="Orders where every kitchen cancelled." onClick={() => go("orders")} />
        <Kpi label="New users" value={String(o.newUsers.value)} delta={o.newUsers} hint="Accounts created in this period." onClick={() => go("users")} />
        <Kpi label="Active users" value={String(o.activeUsers.value)} delta={o.activeUsers} hint="Unique customers who ordered in this period." onClick={() => go("users")} />
        <Kpi label="Repeat customers" value={String(o.repeatCustomers.value)} delta={o.repeatCustomers} hint="Customers of this period who have ordered more than once ever." onClick={() => go("users")} />
        <Kpi label="Avg order value" value={tk(o.aov.value)} delta={o.aov} hint="Total revenue divided by number of orders." onClick={() => go("revenue")} />
        <Kpi label="Platform revenue" value={tk(o.platformRevenue.value)} delta={o.platformRevenue} hint="Platform fees plus commission kept from chefs." onClick={() => go("revenue")} />
        <Kpi label="Satisfaction" value={o.satisfaction.value ? `${o.satisfaction.value}★` : "—"} delta={o.satisfaction} hint="Average star rating of reviews left in this period." onClick={() => go("feedback")} />
        <Kpi label="Avg delivery" value={o.avgDeliveryMin.value ? `${o.avgDeliveryMin.value} min` : "—"} delta={o.avgDeliveryMin} invert hint="Order placed to delivered, averaged." onClick={() => go("delivery")} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Revenue trend" description="Daily customer spend across the selected period.">
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={d.trend}>
              <defs>
                <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" opacity={0.25} vertical={false} />
              <XAxis dataKey="date" tickFormatter={shortDate} tick={AXIS} tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} width={45} />
              <RTooltip {...chartTooltip} labelFormatter={shortDate} formatter={(v: number) => tk(v)} />
              <Area type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" fill="url(#rev)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Orders trend" description="How many orders came in each day.">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={d.trend}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.25} vertical={false} />
              <XAxis dataKey="date" tickFormatter={shortDate} tick={AXIS} tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} width={30} allowDecimals={false} />
              <RTooltip {...chartTooltip} labelFormatter={shortDate} />
              <Bar dataKey="orders" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Top selling foods" description="Ranked by plates sold." action={<Button size="sm" variant="ghost" onClick={() => go("foods")}>All foods</Button>}>
          {d.foods.length ? (
            <ul className="space-y-2">
              {d.foods.slice(0, 6).map((f, i) => (
                <li key={f.id} className="flex items-center gap-3">
                  <span className="w-5 text-xs font-black text-muted-foreground">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate">{f.name}</p>
                    <p className="text-[11px] text-muted-foreground truncate">{f.chef}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold tabular-nums">{f.qty}</p>
                    <p className="text-[11px] text-muted-foreground tabular-nums">{tk(f.revenue)}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyNote>No sales in this period.</EmptyNote>
          )}
        </Panel>

        <Panel title="Top performing chefs" description="Ranked by revenue earned." action={<Button size="sm" variant="ghost" onClick={() => go("chefs")}>All chefs</Button>}>
          {d.chefs.some((c) => c.orders > 0) ? (
            <ul className="space-y-2">
              {[...d.chefs].sort((a, b) => b.revenue - a.revenue).filter((c) => c.orders > 0).slice(0, 6).map((c, i) => (
                <li key={c.id} className="flex items-center gap-3">
                  <span className="w-5 text-xs font-black text-muted-foreground">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate">{c.name}</p>
                    <p className="text-[11px] text-muted-foreground truncate">{c.area} · {c.rating.toFixed(1)}★</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold tabular-nums">{tk(c.revenue)}</p>
                    <p className="text-[11px] text-muted-foreground tabular-nums">{c.orders} orders</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyNote>No chef activity in this period.</EmptyNote>
          )}
        </Panel>
      </div>

      <Panel title="Latest orders" description="The most recent orders placed in this period.">
        <DataTable
          rows={d.latestOrders}
          filename="latest-orders"
          searchKeys={["customer", "area", "status"]}
          columns={[
            { key: "created_at", label: "When", render: (r) => new Date(r.created_at).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) },
            { key: "customer", label: "Customer" },
            { key: "area", label: "Area" },
            { key: "status", label: "Status", render: (r) => <Badge variant="outline">{r.status}</Badge> },
            { key: "payment", label: "Payment" },
            { key: "total", label: "Total", numeric: true, render: (r) => tk(r.total) },
          ]}
        />
      </Panel>

      <Panel title="Recent customer reviews" description="What people said about their food.">
        {d.feedbackSection.recent.length ? (
          <ul className="space-y-3">
            {d.feedbackSection.recent.slice(0, 6).map((r) => (
              <li key={r.id} className="border-b last:border-0 pb-3 last:pb-0">
                <div className="flex items-center gap-2">
                  <span className="text-mango font-bold text-sm">{"★".repeat(r.rating)}</span>
                  <span className="text-xs font-semibold truncate">{r.chef}</span>
                  <span className="text-[11px] text-muted-foreground ml-auto">{shortDate(r.created_at)}</span>
                </div>
                {r.comment && <p className="text-sm text-muted-foreground mt-1">{r.comment}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyNote>No reviews in this period.</EmptyNote>
        )}
      </Panel>
    </div>
  );
}

/* --------------------------------- Users --------------------------------- */

function UsersSection({ d }: { d: AnalyticsPayload }) {
  const u = d.usersSection;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
        <Kpi label="Total users" value={String(u.totalUsers)} hint="Every account ever created." />
        <Kpi label="New users" value={String(u.newUsers)} delta={d.overview.newUsers} hint="Accounts created in this period." />
        <Kpi label="Returning users" value={String(u.returningUsers)} hint="Customers who ordered in this period and had ordered before it." />
        <Kpi label="Avg orders / customer" value={String(u.avgOrdersPerCustomer)} hint="Lifetime orders divided by number of customers." />
        <Kpi label="DAU" value={String(u.dau)} hint="Unique customers who ordered in the last 24 hours." />
        <Kpi label="WAU" value={String(u.wau)} hint="Unique customers who ordered in the last 7 days." />
        <Kpi label="MAU" value={String(u.mau)} hint="Unique customers who ordered in the last 30 days." />
        <Kpi label="Repeat purchase rate" value={`${u.repeatPurchaseRate}%`} hint="Share of all customers who have ordered more than once." />
      </div>

      <Panel title="User growth" description="New signups and active customers day by day.">
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={u.growth}>
            <CartesianGrid strokeDasharray="3 3" opacity={0.25} vertical={false} />
            <XAxis dataKey="date" tickFormatter={shortDate} tick={AXIS} tickLine={false} axisLine={false} minTickGap={24} />
            <YAxis tick={AXIS} tickLine={false} axisLine={false} width={30} allowDecimals={false} />
            <RTooltip {...chartTooltip} labelFormatter={shortDate} />
            <Line type="monotone" dataKey="newUsers" name="New users" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="activeUsers" name="Active users" stroke="hsl(var(--muted-foreground))" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="New vs returning" description="Who placed the orders in this period.">
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={u.newVsReturning} dataKey="value" nameKey="label" innerRadius={50} outerRadius={80} paddingAngle={3}>
                {u.newVsReturning.map((_, i) => (
                  <Cell key={i} fill={i === 0 ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))"} />
                ))}
              </Pie>
              <RTooltip {...chartTooltip} />
            </PieChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Retention" description="How many new signups placed their first order within X days.">
          <div className="space-y-4">
            {[
              { label: "Day 1 retention", value: u.day1, hint: "Signed up and ordered within 24 hours." },
              { label: "Day 7 retention", value: u.day7, hint: "Ordered within a week of signing up." },
              { label: "Day 30 retention", value: u.day30, hint: "Ordered within a month of signing up." },
              { label: "Repeat purchase rate", value: u.repeatPurchaseRate, hint: "Customers with more than one order." },
            ].map((row) => (
              <div key={row.label}>
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="text-xs font-semibold">{row.label}</span>
                  <MetricHint hint={row.hint} />
                  <span className="ml-auto text-sm font-black tabular-nums">{row.value}%</span>
                </div>
                <Progress value={row.value} className="h-2" />
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}

/* --------------------------------- Foods --------------------------------- */

function FoodsSection({ d }: { d: AnalyticsPayload }) {
  const highReorder = d.foods.filter((f) => f.repeatRate >= 30 && f.purchases >= 3);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
        <Kpi label="Foods sold" value={String(d.foods.length)} hint="Distinct dishes bought at least once in this period." />
        <Kpi label="Plates sold" value={String(d.foods.reduce((s, f) => s + f.qty, 0))} hint="Total quantity across all dishes." />
        <Kpi label="Food revenue" value={tk(d.foods.reduce((s, f) => s + f.revenue, 0))} hint="Money spent on food items only, excluding delivery and fees." />
        <Kpi label="High reorder dishes" value={String(highReorder.length)} hint="Dishes where the same customers keep coming back." />
      </div>

      <Panel title="Food performance" description="Sort any column. Export to CSV for deeper analysis.">
        <DataTable
          rows={d.foods}
          filename="food-performance"
          initialSort={{ key: "qty", dir: "desc" }}
          searchKeys={["name", "chef"]}
          columns={[
            {
              key: "name",
              label: "Dish",
              render: (f) => (
                <div className="flex items-center gap-2 min-w-0">
                  {f.photo_url ? <img src={f.photo_url} alt={f.name} className="h-8 w-8 rounded-md object-cover shrink-0" loading="lazy" /> : null}
                  <span className="truncate font-medium">{f.name}</span>
                </div>
              ),
            },
            { key: "chef", label: "Chef" },
            { key: "qty", label: "Plates", numeric: true },
            { key: "purchases", label: "Purchases", numeric: true },
            { key: "uniqueCustomers", label: "Customers", numeric: true },
            { key: "repeatRate", label: "Reorder %", numeric: true, render: (f) => `${f.repeatRate}%` },
            { key: "revenue", label: "Revenue", numeric: true, render: (f) => tk(f.revenue) },
          ]}
        />
      </Panel>

      {highReorder.length > 0 && (
        <Panel title="Loyalty winners" description="Dishes with the strongest reorder behaviour — worth promoting.">
          <div className="flex flex-wrap gap-2">
            {highReorder.slice(0, 12).map((f) => (
              <Badge key={f.id} variant="outline" className="bg-emerald-500/10 border-emerald-500/30 text-emerald-700">
                {f.name} · {f.repeatRate}%
              </Badge>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}

/* --------------------------------- Orders -------------------------------- */

function OrdersSection({ d }: { d: AnalyticsPayload }) {
  const s = d.ordersSection;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
        <Kpi label="Orders" value={String(d.overview.orders.value)} delta={d.overview.orders} hint="Orders placed in this period." />
        <Kpi label="Completion rate" value={`${s.completionRate}%`} hint="Share of orders that reached Delivered." />
        <Kpi label="Cancellation rate" value={`${s.cancellationRate}%`} invert hint="Share of orders cancelled by chefs or admin." />
        <Kpi label="Refund rate" value={`${s.refundRate}%`} invert hint="Share of orders whose payment was rejected/refunded." />
        <Kpi label="Peak hour" value={`${s.peakHour?.hour ?? 0}:00`} hint="Hour of day with the most orders." />
        <Kpi label="Avg prep time" value={s.avgPrepMin ? `${s.avgPrepMin} min` : "—"} hint="Order placed until the rider picked it up." />
        <Kpi label="Avg delivery time" value={s.avgDeliveryMin ? `${s.avgDeliveryMin} min` : "—"} hint="Order placed until delivered." />
        <Kpi label="Avg order value" value={tk(d.overview.aov.value)} delta={d.overview.aov} hint="Revenue divided by order count." />
      </div>

      <Panel title="Orders per day" description="Spot which days pull the most demand.">
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={d.trend}>
            <CartesianGrid strokeDasharray="3 3" opacity={0.25} vertical={false} />
            <XAxis dataKey="date" tickFormatter={shortDate} tick={AXIS} tickLine={false} axisLine={false} minTickGap={24} />
            <YAxis tick={AXIS} tickLine={false} axisLine={false} width={30} allowDecimals={false} />
            <RTooltip {...chartTooltip} labelFormatter={shortDate} />
            <Bar dataKey="orders" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Orders by hour" description="When hunger peaks during the day.">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={s.byHour}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.25} vertical={false} />
              <XAxis dataKey="hour" tick={AXIS} tickLine={false} axisLine={false} interval={2} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} width={30} allowDecimals={false} />
              <RTooltip {...chartTooltip} labelFormatter={(h) => `${h}:00`} />
              <Bar dataKey="orders" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Orders by weekday" description="Which days of the week perform best.">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={s.byWeekday}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.25} vertical={false} />
              <XAxis dataKey="day" tick={AXIS} tickLine={false} axisLine={false} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} width={30} allowDecimals={false} />
              <RTooltip {...chartTooltip} />
              <Bar dataKey="orders" fill="hsl(var(--mango, var(--primary)))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>
      </div>
    </div>
  );
}

/* -------------------------------- Revenue -------------------------------- */

function RevenueSection({ d }: { d: AnalyticsPayload }) {
  const r = d.revenueSection;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
        <Kpi label="GMV" value={tk(r.gmv)} delta={d.overview.revenue} hint="Gross merchandise value — everything customers paid." />
        <Kpi label="Platform revenue" value={tk(r.platformRevenue)} delta={d.overview.platformRevenue} hint="Platform fees plus commission kept from chefs." />
        <Kpi label="Commission earned" value={tk(r.commissionEarned)} hint="Commission kept from chef subtotals (0% for founding chefs)." />
        <Kpi label="Platform fees" value={tk(r.platformFees)} hint="Flat per-order fee collected." />
        <Kpi label="Delivery revenue" value={tk(r.deliveryRevenue)} hint="Delivery charges collected from customers." />
        <Kpi label="Refunds" value={tk(r.refundAmount)} invert hint="Value of orders whose payment was rejected." />
        <Kpi label="Net revenue" value={tk(r.netRevenue)} hint="Platform revenue minus refunds." />
        <Kpi label="Avg order value" value={tk(r.aov)} delta={d.overview.aov} hint="GMV divided by orders." />
        <Kpi label="Meal plan revenue" value={tk(r.planRevenue)} hint="Daily meal plan subscriptions started in this period." />
        <Kpi label="Discover revenue" value={tk(r.discoverRevenue)} hint="Manually fulfilled Discover kitchen orders." />
      </div>

      <Panel title="Daily revenue" description="Customer spend and platform take, side by side.">
        <ResponsiveContainer width="100%" height={240}>
          <AreaChart data={d.trend}>
            <CartesianGrid strokeDasharray="3 3" opacity={0.25} vertical={false} />
            <XAxis dataKey="date" tickFormatter={shortDate} tick={AXIS} tickLine={false} axisLine={false} minTickGap={24} />
            <YAxis tick={AXIS} tickLine={false} axisLine={false} width={45} />
            <RTooltip {...chartTooltip} labelFormatter={shortDate} formatter={(v: number) => tk(v)} />
            <Area type="monotone" dataKey="revenue" name="GMV" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.15} strokeWidth={2} />
            <Area type="monotone" dataKey="platform" name="Platform" stroke="hsl(var(--muted-foreground))" fill="hsl(var(--muted-foreground))" fillOpacity={0.1} strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Weekly revenue" description="Rolled up per calendar week.">
          {r.weekly.length ? (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={r.weekly}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.25} vertical={false} />
                <XAxis dataKey="week" tickFormatter={shortDate} tick={AXIS} tickLine={false} axisLine={false} />
                <YAxis tick={AXIS} tickLine={false} axisLine={false} width={45} />
                <RTooltip {...chartTooltip} formatter={(v: number) => tk(v)} />
                <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyNote>No revenue yet.</EmptyNote>
          )}
        </Panel>
        <Panel title="Monthly revenue" description="Rolled up per calendar month.">
          {r.monthly.length ? (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={r.monthly}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.25} vertical={false} />
                <XAxis dataKey="month" tick={AXIS} tickLine={false} axisLine={false} />
                <YAxis tick={AXIS} tickLine={false} axisLine={false} width={45} />
                <RTooltip {...chartTooltip} formatter={(v: number) => tk(v)} />
                <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyNote>No revenue yet.</EmptyNote>
          )}
        </Panel>
      </div>
    </div>
  );
}

/* --------------------------------- Chefs --------------------------------- */

function ChefsSection({ d }: { d: AnalyticsPayload }) {
  const active = d.chefs.filter((c) => c.orders > 0);
  const inactive = d.chefs.filter((c) => c.orders === 0 && !c.disabled);
  const attention = d.chefs.filter((c) => c.orders >= 3 && (c.rating < 4 || c.cancelRate > 20));
  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
        <Kpi label="Active chefs" value={String(active.length)} hint="Kitchens with at least one order this period." />
        <Kpi label="Inactive chefs" value={String(inactive.length)} invert hint="Enabled kitchens with zero orders this period." />
        <Kpi label="Needs attention" value={String(attention.length)} invert hint="Rating below 4★ or more than 20% cancellations." />
        <Kpi label="Avg chef rating" value={active.length ? `${(active.reduce((s, c) => s + c.rating, 0) / active.length).toFixed(1)}★` : "—"} hint="Average rating across active kitchens." />
      </div>

      <Panel title="Chef performance" description="Every kitchen with its orders, money and service quality.">
        <DataTable
          rows={d.chefs}
          filename="chef-performance"
          initialSort={{ key: "revenue", dir: "desc" }}
          searchKeys={["name", "area"]}
          columns={[
            {
              key: "name",
              label: "Chef",
              render: (c) => (
                <div className="min-w-0">
                  <p className="font-medium truncate">{c.name}</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {c.area}
                    {c.founding ? " · founding" : ""}
                    {c.disabled ? " · disabled" : ""}
                  </p>
                </div>
              ),
            },
            { key: "orders", label: "Orders", numeric: true },
            { key: "revenue", label: "Revenue", numeric: true, render: (c) => tk(c.revenue) },
            { key: "rating", label: "Rating", numeric: true, render: (c) => (c.ratingCount ? `${c.rating.toFixed(1)}★` : "—") },
            { key: "acceptanceRate", label: "Accept %", numeric: true, render: (c) => (c.orders ? `${c.acceptanceRate}%` : "—") },
            { key: "cancelRate", label: "Cancel %", numeric: true, render: (c) => (c.orders ? `${c.cancelRate}%` : "—") },
            { key: "avgPrepMin", label: "Prep min", numeric: true, render: (c) => (c.avgPrepMin ? `${c.avgPrepMin}` : "—") },
            { key: "repeatCustomers", label: "Repeat", numeric: true },
          ]}
        />
      </Panel>

      {attention.length > 0 && (
        <Panel title="Chefs needing attention" description="Low ratings or high cancellations in this period.">
          <ul className="space-y-2">
            {attention.map((c) => (
              <li key={c.id} className="flex items-center gap-2 text-sm">
                <AlertTriangle className="h-4 w-4 text-destructive shrink-0" />
                <span className="font-semibold truncate">{c.name}</span>
                <span className="text-muted-foreground text-xs ml-auto whitespace-nowrap">
                  {c.rating.toFixed(1)}★ · {c.cancelRate}% cancelled
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}

/* -------------------------------- Delivery -------------------------------- */

function DeliverySection({ d }: { d: AnalyticsPayload }) {
  const s = d.deliverySection;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
        <Kpi label="Avg delivery time" value={s.avgDeliveryMin ? `${s.avgDeliveryMin} min` : "—"} delta={d.overview.avgDeliveryMin} invert hint="Order placed until delivered." />
        <Kpi label="Delayed deliveries" value={String(s.delayed)} invert hint="Deliveries that took more than 60 minutes." />
        <Kpi label="Successful deliveries" value={String(s.successful)} hint="Order handoffs marked Delivered." />
        <Kpi label="Cancelled deliveries" value={String(s.cancelled)} invert hint="Deliveries cancelled before completion." />
        <Kpi label="Avg distance" value={s.avgDistanceKm ? `${s.avgDistanceKm} km` : "—"} hint="Estimated distance from kitchen to customer." />
      </div>

      <Panel title="Delivery performance trend" description="Average minutes per day — lower is better.">
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={s.trend}>
            <CartesianGrid strokeDasharray="3 3" opacity={0.25} vertical={false} />
            <XAxis dataKey="date" tickFormatter={shortDate} tick={AXIS} tickLine={false} axisLine={false} minTickGap={24} />
            <YAxis tick={AXIS} tickLine={false} axisLine={false} width={35} />
            <RTooltip {...chartTooltip} labelFormatter={shortDate} formatter={(v: number) => `${v} min`} />
            <Line type="monotone" dataKey="minutes" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </Panel>
    </div>
  );
}

/* ------------------------------- Geography -------------------------------- */

function GeoSection({ d }: { d: AnalyticsPayload }) {
  const gaps = d.areas.filter((a) => !a.hasChef && a.orders > 0);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
        <Kpi label="Areas served" value={String(d.areas.length)} hint="Distinct delivery areas with at least one order." />
        <Kpi label="Top area" value={d.areas[0]?.area ?? "—"} hint="Area with the most orders this period." />
        <Kpi label="Areas without a chef" value={String(gaps.length)} invert hint="Demand exists there but no active kitchen is listed." />
      </div>

      <Panel title="Orders by area" description="Where the demand is concentrated.">
        {d.areas.length ? (
          <ResponsiveContainer width="100%" height={Math.min(400, 60 + d.areas.length * 28)}>
            <BarChart data={d.areas.slice(0, 12)} layout="vertical" margin={{ left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.25} horizontal={false} />
              <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
              <YAxis type="category" dataKey="area" tick={AXIS} tickLine={false} axisLine={false} width={110} />
              <RTooltip {...chartTooltip} />
              <Bar dataKey="orders" fill="hsl(var(--primary))" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <EmptyNote>No orders with an area recorded.</EmptyNote>
        )}
      </Panel>

      <Panel title="Area breakdown" description="Orders, customers and revenue per neighbourhood.">
        <DataTable
          rows={d.areas.map((a, i) => ({ id: `${a.area}-${i}`, ...a }))}
          filename="area-breakdown"
          initialSort={{ key: "orders", dir: "desc" }}
          searchKeys={["area"]}
          columns={[
            { key: "area", label: "Area" },
            { key: "orders", label: "Orders", numeric: true },
            { key: "customers", label: "Customers", numeric: true },
            { key: "revenue", label: "Revenue", numeric: true, render: (a) => tk(a.revenue) },
            {
              key: "hasChef",
              label: "Chef coverage",
              value: (a) => (a.hasChef ? "Covered" : "No chef"),
              render: (a) =>
                a.hasChef ? (
                  <Badge variant="outline" className="bg-emerald-500/10 border-emerald-500/30 text-emerald-700">Covered</Badge>
                ) : (
                  <Badge variant="outline" className="bg-destructive/10 border-destructive/30 text-destructive">No chef</Badge>
                ),
            },
          ]}
        />
      </Panel>
    </div>
  );
}

/* -------------------------------- Feedback -------------------------------- */

function FeedbackSection({ d }: { d: AnalyticsPayload }) {
  const f = d.feedbackSection;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
        <Kpi label="Average rating" value={f.avgRating ? `${f.avgRating}★` : "—"} delta={d.overview.satisfaction} hint="Average stars across reviews in this period." />
        <Kpi label="Satisfaction score" value={`${f.satisfactionScore}%`} hint="Share of reviews rated 4★ or 5★." />
        <Kpi label="Reviews received" value={String(f.total)} hint="Number of reviews left in this period." />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Rating distribution" description="How the stars are spread.">
          <div className="space-y-2">
            {f.distribution.map((row) => (
              <div key={row.star} className="flex items-center gap-3">
                <span className="w-8 text-xs font-bold">{row.star}★</span>
                <Progress value={f.total ? (row.count / f.total) * 100 : 0} className="h-2 flex-1" />
                <span className="w-8 text-right text-xs tabular-nums text-muted-foreground">{row.count}</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Rating trend" description="Daily average rating over the period.">
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={f.trend.filter((t) => t.rating > 0)}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.25} vertical={false} />
              <XAxis dataKey="date" tickFormatter={shortDate} tick={AXIS} tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis domain={[0, 5]} tick={AXIS} tickLine={false} axisLine={false} width={25} />
              <RTooltip {...chartTooltip} labelFormatter={shortDate} />
              <Line type="monotone" dataKey="rating" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="What people love" description="Most common positive words in reviews.">
          {f.positives.length ? (
            <div className="flex flex-wrap gap-2">
              {f.positives.map((p) => (
                <Badge key={p.label} variant="outline" className="bg-emerald-500/10 border-emerald-500/30 text-emerald-700 capitalize">
                  {p.label} · {p.count}
                </Badge>
              ))}
            </div>
          ) : (
            <EmptyNote>No review text yet.</EmptyNote>
          )}
        </Panel>
        <Panel title="Most common complaints" description="Recurring problems mentioned in reviews.">
          {f.complaints.length ? (
            <div className="flex flex-wrap gap-2">
              {f.complaints.map((p) => (
                <Badge key={p.label} variant="outline" className="bg-destructive/10 border-destructive/30 text-destructive">
                  {p.label} · {p.count}
                </Badge>
              ))}
            </div>
          ) : (
            <EmptyNote>No complaints detected. Nice.</EmptyNote>
          )}
        </Panel>
      </div>

      <Panel title="Recent reviews" description="Latest customer feedback with ratings.">
        <DataTable
          rows={f.recent}
          filename="recent-reviews"
          searchKeys={["chef", "comment"]}
          columns={[
            { key: "created_at", label: "When", render: (r) => shortDate(r.created_at) },
            { key: "chef", label: "Chef" },
            { key: "rating", label: "Rating", numeric: true, render: (r) => `${r.rating}★` },
            { key: "comment", label: "Comment", render: (r) => r.comment || "—" },
          ]}
        />
      </Panel>
    </div>
  );
}

/* --------------------------------- Offers --------------------------------- */

function OffersSection({ d }: { d: AnalyticsPayload }) {
  const o = d.offersSection;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
        <Kpi label="Coupon uses" value={String(o.couponUsage)} hint="Promo codes redeemed in this period." />
        <Kpi label="Orders with coupon" value={String(o.ordersWithCoupon)} hint="Orders that had a promo code applied." />
        <Kpi label="Share of orders" value={`${o.shareOfOrders}%`} hint="Percentage of all orders that used a coupon." />
        <Kpi label="Discount given" value={tk(o.discountGiven)} invert hint="Total value discounted from customer bills." />
        <Kpi label="Revenue from coupons" value={tk(o.revenueFromCoupons)} hint="Money collected on orders that used a coupon." />
      </div>

      <Panel title="Coupon performance" description="Which codes actually drive orders.">
        {o.byCode.length ? (
          <DataTable
            rows={o.byCode.map((c) => ({ id: c.code, ...c }))}
            filename="coupon-performance"
            initialSort={{ key: "uses", dir: "desc" }}
            searchKeys={["code"]}
            columns={[
              { key: "code", label: "Code" },
              { key: "uses", label: "Uses", numeric: true },
              { key: "discount", label: "Discount given", numeric: true, render: (c) => tk(c.discount) },
              { key: "revenue", label: "Revenue", numeric: true, render: (c) => tk(c.revenue) },
            ]}
          />
        ) : (
          <EmptyNote>No coupons were used in this period.</EmptyNote>
        )}
      </Panel>
    </div>
  );
}

/* -------------------------------- Support --------------------------------- */

function SupportSection({ d }: { d: AnalyticsPayload }) {
  const s = d.supportSection;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
        <Kpi label="Total tickets" value={String(s.tickets)} hint="Messages and disputes raised in this period." />
        <Kpi label="Still open" value={String(s.open)} invert hint="Tickets that have not been resolved or closed." />
        <Kpi label="Refund requests" value={String(s.refundRequests)} invert hint="Tickets mentioning a refund." />
        <Kpi label="Avg resolution" value={s.avgResolutionHours ? `${s.avgResolutionHours} h` : "—"} invert hint="Average hours until an admin replied." />
      </div>

      <Panel title="Most common issues" description="Grouped by the subject customers chose.">
        {s.commonIssues.length ? (
          <div className="space-y-2">
            {s.commonIssues.map((i) => (
              <div key={i.label} className="flex items-center gap-3">
                <span className="text-sm truncate flex-1">{i.label}</span>
                <Progress value={s.tickets ? (i.count / s.tickets) * 100 : 0} className="h-2 w-32" />
                <span className="w-6 text-right text-xs tabular-nums text-muted-foreground">{i.count}</span>
              </div>
            ))}
          </div>
        ) : (
          <EmptyNote>No support tickets in this period.</EmptyNote>
        )}
      </Panel>
    </div>
  );
}

/* ----------------------------- Business health ---------------------------- */

function HealthSection({ d }: { d: AnalyticsPayload }) {
  const h = d.healthSection;
  const rows: { label: string; value: string; status: "good" | "warn" | "bad"; hint: string }[] = [
    { label: "Customer lifetime value", value: tk(h.ltv), status: h.ltv >= 1000 ? "good" : h.ltv >= 400 ? "warn" : "bad", hint: "Total money each customer has spent on average, all time." },
    { label: "Repeat purchase rate", value: `${h.repeatPurchaseRate}%`, status: h.repeatPurchaseRate >= 30 ? "good" : h.repeatPurchaseRate >= 15 ? "warn" : "bad", hint: "Share of customers who came back for a second order." },
    { label: "Retention rate (30d)", value: `${h.retentionRate}%`, status: h.retentionRate >= 30 ? "good" : h.retentionRate >= 15 ? "warn" : "bad", hint: "New signups who ordered within 30 days." },
    { label: "Churn rate", value: `${h.churnRate}%`, status: h.churnRate <= 60 ? "good" : h.churnRate <= 80 ? "warn" : "bad", hint: "Customers who never came back for a second order." },
    { label: "Average order value", value: tk(h.aov), status: h.aov >= 400 ? "good" : h.aov >= 250 ? "warn" : "bad", hint: "How much a typical order is worth." },
    { label: "Net revenue", value: tk(h.netRevenue), status: h.netRevenue > 0 ? "good" : "bad", hint: "Platform revenue minus refunds for this period." },
    { label: "Growth vs last period", value: h.growthPct === null ? "—" : `${h.growthPct}%`, status: (h.growthPct ?? 0) > 0 ? "good" : (h.growthPct ?? 0) === 0 ? "warn" : "bad", hint: "Revenue change against the previous period." },
    { label: "Active kitchens", value: `${h.activeChefs} / ${h.totalChefs}`, status: h.totalChefs && h.activeChefs / h.totalChefs >= 0.5 ? "good" : h.activeChefs ? "warn" : "bad", hint: "Kitchens that received at least one order." },
  ];
  return (
    <div className="space-y-4">
      <Panel title="Startup health" description="Green is healthy, yellow needs watching, red needs action.">
        <div className="grid gap-3 sm:grid-cols-2">
          {rows.map((r) => (
            <Card key={r.label} className="p-4 flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-muted-foreground truncate">{r.label}</span>
                  <MetricHint hint={r.hint} />
                </div>
                <p className="text-xl font-black tabular-nums mt-0.5">{r.value}</p>
              </div>
              <HealthBadge status={r.status}>
                {r.status === "good" ? "Healthy" : r.status === "warn" ? "Watch" : "Act"}
              </HealthBadge>
            </Card>
          ))}
        </div>
      </Panel>

      <Panel title="Revenue momentum" description="Daily platform revenue for the selected period.">
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={d.trend}>
            <CartesianGrid strokeDasharray="3 3" opacity={0.25} vertical={false} />
            <XAxis dataKey="date" tickFormatter={shortDate} tick={AXIS} tickLine={false} axisLine={false} minTickGap={24} />
            <YAxis tick={AXIS} tickLine={false} axisLine={false} width={45} />
            <RTooltip {...chartTooltip} labelFormatter={shortDate} formatter={(v: number) => tk(v)} />
            <Area type="monotone" dataKey="platform" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.15} strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </Panel>
    </div>
  );
}

/* -------------------------------- Insights -------------------------------- */

function InsightsSection({ d }: { d: AnalyticsPayload }) {
  return (
    <div className="space-y-4">
      <Panel title="What matters right now" description="Automatically surfaced from this period's data.">
        {d.insights.length ? (
          <ul className="space-y-2">
            {d.insights.map((i, idx) => (
              <li
                key={idx}
                className={`flex items-start gap-3 rounded-xl border p-3 ${
                  i.tone === "good"
                    ? "border-emerald-500/25 bg-emerald-500/5"
                    : i.tone === "warn"
                      ? "border-mango/40 bg-mango/10"
                      : "border-destructive/25 bg-destructive/5"
                }`}
              >
                {i.tone === "good" ? (
                  <CheckCircle2 className="h-4 w-4 mt-0.5 text-emerald-600 shrink-0" />
                ) : (
                  <AlertTriangle className={`h-4 w-4 mt-0.5 shrink-0 ${i.tone === "warn" ? "text-cocoa" : "text-destructive"}`} />
                )}
                <p className="text-sm leading-snug">{i.text}</p>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyNote>Not enough activity in this period to draw conclusions.</EmptyNote>
        )}
      </Panel>

      <Panel title="Quick numbers" description="The headline figures behind these insights.">
        <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
          <Kpi label="Revenue" value={tk(d.overview.revenue.value)} delta={d.overview.revenue} hint="Customer spend this period." />
          <Kpi label="Orders" value={String(d.overview.orders.value)} delta={d.overview.orders} hint="Orders placed this period." />
          <Kpi label="Satisfaction" value={d.overview.satisfaction.value ? `${d.overview.satisfaction.value}★` : "—"} delta={d.overview.satisfaction} hint="Average review rating." />
          <Kpi label="Avg delivery" value={d.overview.avgDeliveryMin.value ? `${d.overview.avgDeliveryMin.value} min` : "—"} delta={d.overview.avgDeliveryMin} invert hint="Placed to delivered." />
        </div>
      </Panel>
    </div>
  );
}

export default AdminAnalytics;
