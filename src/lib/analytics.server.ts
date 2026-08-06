// Admin analytics aggregation. Server-only: computes every metric we can derive
// from real order/review/chef data. Metrics with no data source (page views,
// search terms, notification opens, ad spend) are intentionally not produced.

type Row = Record<string, any>;

export type Delta = { value: number; prev: number; pct: number | null };

const DAY = 86400000;

function delta(value: number, prev: number): Delta {
  const pct = prev === 0 ? (value === 0 ? 0 : null) : ((value - prev) / prev) * 100;
  return { value, prev, pct };
}

function dayKey(iso: string) {
  return new Date(iso).toISOString().slice(0, 10);
}

function avg(nums: number[]) {
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
}

const POSITIVE_WORDS = ["delicious", "tasty", "great", "good", "amazing", "fresh", "hot", "fast", "polite", "love", "best", "perfect", "yummy"];
const COMPLAINT_WORDS: Record<string, string[]> = {
  "Late delivery": ["late", "delay", "slow", "waiting"],
  "Cold food": ["cold", "not hot"],
  "Small portion": ["small", "portion", "less", "quantity"],
  "Too spicy": ["spicy", "hot spice", "jhal"],
  "Too oily": ["oily", "grease"],
  "Wrong item": ["wrong", "missing"],
  "Packaging": ["packaging", "spilled", "leak"],
  "Price": ["expensive", "costly", "price"],
};

function countKeywords(comments: string[]) {
  const positives: Record<string, number> = {};
  const complaints: Record<string, number> = {};
  for (const raw of comments) {
    const c = raw.toLowerCase();
    for (const w of POSITIVE_WORDS) if (c.includes(w)) positives[w] = (positives[w] ?? 0) + 1;
    for (const [label, words] of Object.entries(COMPLAINT_WORDS)) {
      if (words.some((w) => c.includes(w))) complaints[label] = (complaints[label] ?? 0) + 1;
    }
  }
  const sort = (o: Record<string, number>) =>
    Object.entries(o)
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  return { positives: sort(positives), complaints: sort(complaints) };
}

export async function computeAnalytics(from: string, to: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const fromMs = new Date(from).getTime();
  const toMs = new Date(to).getTime();
  const span = Math.max(DAY, toMs - fromMs);
  const prevFrom = new Date(fromMs - span).toISOString();
  const prevTo = from;

  const [
    ordersRes,
    groupsRes,
    itemsRes,
    chefsRes,
    dishesRes,
    reviewsRes,
    profilesRes,
    disputesRes,
    planRes,
    discoverRes,
    promosRes,
  ] = await Promise.all([
    supabaseAdmin
      .from("orders")
      .select(
        "id, created_at, total, delivery_fee, platform_fee, discount, payment_status, address_area, location, customer_id, customer_name, expected_duration_min, expected_distance_km, promo_code",
      )
      .gte("created_at", prevFrom)
      .lte("created_at", to)
      .order("created_at", { ascending: false }),
    supabaseAdmin
      .from("order_groups")
      .select(
        "id, order_id, chef_id, subtotal, status, chef_earning, rider_earning, rider_id, created_at:updated_at, picked_up_at, delivered_at, cancelled_at, cancellation_reason",
      )
      .limit(20000),
    supabaseAdmin.from("order_items").select("group_id, dish_id, dish_name, price, qty").limit(40000),
    supabaseAdmin
      .from("chefs")
      .select("id, name, area, rating, rating_count, verified, disabled, founding_unlocked, created_at, photo_url"),
    supabaseAdmin.from("dishes").select("id, name, chef_id, price, photo_url, cuisine"),
    supabaseAdmin
      .from("reviews")
      .select("id, chef_id, rating, comment, created_at")
      .gte("created_at", prevFrom)
      .order("created_at", { ascending: false })
      .limit(3000),
    supabaseAdmin.from("profiles").select("id, display_name, created_at").limit(20000),
    supabaseAdmin.from("disputes").select("id, subject, status, created_at, admin_replied_at, updated_at").limit(5000),
    supabaseAdmin
      .from("daily_meal_orders")
      .select("id, created_at, price_total, status, payment_status, chef_id, plan_title, customer_id")
      .gte("created_at", prevFrom),
    supabaseAdmin
      .from("discover_orders")
      .select("id, created_at, status, food_total, delivery_charge, chef_id, dish_name, customer_id")
      .gte("created_at", prevFrom),
    supabaseAdmin.from("customer_promos").select("code, used_at, used_order_id").limit(5000),
  ]);

  const allOrders: Row[] = ordersRes.data ?? [];
  const groups: Row[] = groupsRes.data ?? [];
  const items: Row[] = itemsRes.data ?? [];
  const chefs: Row[] = chefsRes.data ?? [];
  const dishes: Row[] = dishesRes.data ?? [];
  const reviews: Row[] = reviewsRes.data ?? [];
  const profiles: Row[] = profilesRes.data ?? [];
  const disputes: Row[] = disputesRes.data ?? [];
  const plans: Row[] = planRes.data ?? [];
  const discover: Row[] = discoverRes.data ?? [];
  const promoUses: Row[] = promosRes.data ?? [];

  const inRange = (iso?: string | null) => !!iso && iso >= from && iso <= to;
  const inPrev = (iso?: string | null) => !!iso && iso >= prevFrom && iso < prevTo;

  const orders = allOrders.filter((o) => inRange(o.created_at));
  const prevOrders = allOrders.filter((o) => inPrev(o.created_at));

  const orderById = new Map(allOrders.map((o) => [o.id, o]));
  const groupsByOrder = new Map<string, Row[]>();
  for (const g of groups) {
    const arr = groupsByOrder.get(g.order_id) ?? [];
    arr.push(g);
    groupsByOrder.set(g.order_id, arr);
  }
  const itemsByGroup = new Map<string, Row[]>();
  for (const it of items) {
    const arr = itemsByGroup.get(it.group_id) ?? [];
    arr.push(it);
    itemsByGroup.set(it.group_id, arr);
  }
  const chefById = new Map(chefs.map((c) => [c.id, c]));

  // groups tied to orders inside the window
  const rangeGroups: Row[] = orders.flatMap((o) =>
    (groupsByOrder.get(o.id) ?? []).map((g) => ({ ...g, order: o }) as Row),
  );

  const gmv = (list: Row[]) => list.reduce((s, o) => s + (o.total ?? 0), 0);
  const platformRev = (list: Row[]) =>
    list.reduce((s, o) => {
      const gs = groupsByOrder.get(o.id) ?? [];
      const commission = gs.reduce((x, g) => x + Math.max(0, (g.subtotal ?? 0) - (g.chef_earning ?? 0)), 0);
      return s + (o.platform_fee ?? 0) + commission;
    }, 0);

  const completed = (list: Row[]) =>
    list.filter((o) => (groupsByOrder.get(o.id) ?? []).some((g) => g.status === "Delivered")).length;
  const cancelled = (list: Row[]) =>
    list.filter((o) => {
      const gs = groupsByOrder.get(o.id) ?? [];
      return gs.length > 0 && gs.every((g) => g.status === "Cancelled");
    }).length;

  const customersIn = (list: Row[]) => new Set(list.map((o) => o.customer_id));
  const newUsersIn = (a: string, b: string) => profiles.filter((p) => p.created_at >= a && p.created_at < b).length;

  const ordersPerCustomer = new Map<string, number>();
  for (const o of allOrders) ordersPerCustomer.set(o.customer_id, (ordersPerCustomer.get(o.customer_id) ?? 0) + 1);

  const repeatCustomers = [...customersIn(orders)].filter((c) => (ordersPerCustomer.get(c) ?? 0) > 1).length;
  const prevRepeat = [...customersIn(prevOrders)].filter((c) => (ordersPerCustomer.get(c) ?? 0) > 1).length;

  const deliveryMinutes = (list: Row[]) =>
    list
      .flatMap((o) => groupsByOrder.get(o.id) ?? [])
      .filter((g) => g.delivered_at)
      .map((g) => {
        const o = orderById.get(g.order_id);
        if (!o) return null;
        return (new Date(g.delivered_at).getTime() - new Date(o.created_at).getTime()) / 60000;
      })
      .filter((n): n is number => typeof n === "number" && n > 0 && n < 600);

  const prepMinutes = (list: Row[]) =>
    list
      .flatMap((o) => groupsByOrder.get(o.id) ?? [])
      .filter((g) => g.picked_up_at)
      .map((g) => {
        const o = orderById.get(g.order_id);
        if (!o) return null;
        return (new Date(g.picked_up_at).getTime() - new Date(o.created_at).getTime()) / 60000;
      })
      .filter((n): n is number => typeof n === "number" && n > 0 && n < 600);

  const rangeReviews = reviews.filter((r) => inRange(r.created_at));
  const prevReviews = reviews.filter((r) => inPrev(r.created_at));

  const refundAmount = orders.filter((o) => o.payment_status === "rejected").reduce((s, o) => s + (o.total ?? 0), 0);
  const deliveryRevenue = orders.reduce((s, o) => s + (o.delivery_fee ?? 0), 0);
  const commissionEarned = rangeGroups.reduce((s, g) => s + Math.max(0, (g.subtotal ?? 0) - (g.chef_earning ?? 0)), 0);
  const platformFees = orders.reduce((s, o) => s + (o.platform_fee ?? 0), 0);

  const overview = {
    revenue: delta(gmv(orders), gmv(prevOrders)),
    orders: delta(orders.length, prevOrders.length),
    completed: delta(completed(orders), completed(prevOrders)),
    cancelled: delta(cancelled(orders), cancelled(prevOrders)),
    newUsers: delta(newUsersIn(from, to), newUsersIn(prevFrom, prevTo)),
    activeUsers: delta(customersIn(orders).size, customersIn(prevOrders).size),
    repeatCustomers: delta(repeatCustomers, prevRepeat),
    aov: delta(orders.length ? Math.round(gmv(orders) / orders.length) : 0, prevOrders.length ? Math.round(gmv(prevOrders) / prevOrders.length) : 0),
    platformRevenue: delta(platformRev(orders), platformRev(prevOrders)),
    satisfaction: delta(
      Number(avg(rangeReviews.map((r) => r.rating)).toFixed(2)),
      Number(avg(prevReviews.map((r) => r.rating)).toFixed(2)),
    ),
    avgDeliveryMin: delta(Math.round(avg(deliveryMinutes(orders))), Math.round(avg(deliveryMinutes(prevOrders)))),
  };

  // ---- trends -------------------------------------------------------------
  const days: string[] = [];
  for (let t = fromMs; t <= toMs; t += DAY) days.push(new Date(t).toISOString().slice(0, 10));
  const trend = days.map((d) => {
    const dayOrders = orders.filter((o) => dayKey(o.created_at) === d);
    return {
      date: d,
      revenue: gmv(dayOrders),
      orders: dayOrders.length,
      platform: platformRev(dayOrders),
      newUsers: profiles.filter((p) => dayKey(p.created_at) === d).length,
      activeUsers: new Set(dayOrders.map((o) => o.customer_id)).size,
    };
  });

  // ---- foods --------------------------------------------------------------
  const foodMap = new Map<string, Row>();
  for (const g of rangeGroups) {
    for (const it of itemsByGroup.get(g.id) ?? []) {
      const key = it.dish_id ?? it.dish_name;
      const dish = it.dish_id ? dishes.find((d) => d.id === it.dish_id) : undefined;
      const cur =
        foodMap.get(key) ??
        ({
          id: key,
          name: it.dish_name,
          photo_url: dish?.photo_url ?? null,
          chef: chefById.get(g.chef_id)?.name ?? "—",
          qty: 0,
          purchases: 0,
          revenue: 0,
          customers: new Set<string>(),
        } as Row);
      cur.qty += it.qty ?? 0;
      cur.purchases += 1;
      cur.revenue += (it.price ?? 0) * (it.qty ?? 0);
      cur.customers.add(g.order.customer_id);
      foodMap.set(key, cur);
    }
  }
  const foods = [...foodMap.values()]
    .map((f) => ({
      id: f.id,
      name: f.name,
      photo_url: f.photo_url,
      chef: f.chef,
      qty: f.qty,
      purchases: f.purchases,
      revenue: f.revenue,
      uniqueCustomers: f.customers.size,
      repeatRate: f.customers.size ? Math.round(((f.purchases - f.customers.size) / f.purchases) * 100) : 0,
    }))
    .sort((a, b) => b.qty - a.qty);

  // ---- chefs --------------------------------------------------------------
  const chefStats = chefs.map((c) => {
    const gs = rangeGroups.filter((g) => g.chef_id === c.id);
    const delivered = gs.filter((g) => g.status === "Delivered").length;
    const cancels = gs.filter((g) => g.status === "Cancelled").length;
    const custs = new Set(gs.map((g) => g.order.customer_id));
    const prep = gs
      .filter((g) => g.picked_up_at)
      .map((g) => (new Date(g.picked_up_at).getTime() - new Date(g.order.created_at).getTime()) / 60000)
      .filter((n) => n > 0 && n < 600);
    const repeat = [...custs].filter((cu) => (ordersPerCustomer.get(cu) ?? 0) > 1).length;
    return {
      id: c.id,
      name: c.name,
      area: c.area,
      photo_url: c.photo_url,
      verified: !!c.verified,
      disabled: !!c.disabled,
      founding: !!c.founding_unlocked,
      rating: Number(c.rating ?? 0),
      ratingCount: c.rating_count ?? 0,
      orders: gs.length,
      revenue: gs.reduce((s, g) => s + (g.subtotal ?? 0), 0),
      delivered,
      cancelled: cancels,
      cancelRate: gs.length ? Math.round((cancels / gs.length) * 100) : 0,
      acceptanceRate: gs.length ? Math.round(((gs.length - cancels) / gs.length) * 100) : 0,
      repeatCustomers: repeat,
      avgPrepMin: Math.round(avg(prep)),
    };
  });

  // ---- orders section -----------------------------------------------------
  const byHour = Array.from({ length: 24 }, (_, h) => ({
    hour: h,
    orders: orders.filter((o) => new Date(o.created_at).getHours() === h).length,
  }));
  const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const byWeekday = weekdayNames.map((name, i) => ({
    day: name,
    orders: orders.filter((o) => new Date(o.created_at).getDay() === i).length,
  }));
  const peakHour = byHour.reduce((best, cur) => (cur.orders > best.orders ? cur : best), byHour[0]);

  const ordersSection = {
    byHour,
    byWeekday,
    peakHour,
    avgPrepMin: Math.round(avg(prepMinutes(orders))),
    avgDeliveryMin: Math.round(avg(deliveryMinutes(orders))),
    completionRate: orders.length ? Math.round((completed(orders) / orders.length) * 100) : 0,
    cancellationRate: orders.length ? Math.round((cancelled(orders) / orders.length) * 100) : 0,
    refundRate: orders.length
      ? Math.round((orders.filter((o) => o.payment_status === "rejected").length / orders.length) * 100)
      : 0,
  };

  // ---- revenue ------------------------------------------------------------
  const planRevenue = plans.filter((p) => inRange(p.created_at)).reduce((s, p) => s + (p.price_total ?? 0), 0);
  const discoverRevenue = discover
    .filter((d) => inRange(d.created_at))
    .reduce((s, d) => s + (d.food_total ?? 0), 0);
  const monthly = new Map<string, number>();
  for (const o of orders) {
    const k = o.created_at.slice(0, 7);
    monthly.set(k, (monthly.get(k) ?? 0) + (o.total ?? 0));
  }
  const weekly = new Map<string, number>();
  for (const o of orders) {
    const d = new Date(o.created_at);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    const k = d.toISOString().slice(0, 10);
    weekly.set(k, (weekly.get(k) ?? 0) + (o.total ?? 0));
  }
  const revenueSection = {
    gmv: gmv(orders),
    platformRevenue: platformRev(orders),
    platformFees,
    commissionEarned,
    deliveryRevenue,
    refundAmount,
    netRevenue: platformRev(orders) - refundAmount,
    aov: orders.length ? Math.round(gmv(orders) / orders.length) : 0,
    planRevenue,
    discoverRevenue,
    weekly: [...weekly.entries()].map(([week, revenue]) => ({ week, revenue })).sort((a, b) => a.week.localeCompare(b.week)),
    monthly: [...monthly.entries()].map(([month, revenue]) => ({ month, revenue })).sort((a, b) => a.month.localeCompare(b.month)),
  };

  // ---- users --------------------------------------------------------------
  const firstOrderByCustomer = new Map<string, string>();
  for (const o of [...allOrders].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    if (!firstOrderByCustomer.has(o.customer_id)) firstOrderByCustomer.set(o.customer_id, o.created_at);
  }
  const newSignups = profiles.filter((p) => p.created_at >= from && p.created_at <= to);
  const retentionWithin = (windowDays: number) => {
    if (!newSignups.length) return 0;
    const hit = newSignups.filter((p) => {
      const first = firstOrderByCustomer.get(p.id);
      if (!first) return false;
      return new Date(first).getTime() - new Date(p.created_at).getTime() <= windowDays * DAY;
    }).length;
    return Math.round((hit / newSignups.length) * 100);
  };
  const nowMs = Date.now();
  const activeSince = (d: number) =>
    new Set(allOrders.filter((o) => nowMs - new Date(o.created_at).getTime() <= d * DAY).map((o) => o.customer_id)).size;

  const returningInRange = [...customersIn(orders)].filter((c) => {
    const first = firstOrderByCustomer.get(c);
    return !!first && first < from;
  }).length;

  const usersSection = {
    totalUsers: profiles.length,
    newUsers: newSignups.length,
    returningUsers: returningInRange,
    dau: activeSince(1),
    wau: activeSince(7),
    mau: activeSince(30),
    day1: retentionWithin(1),
    day7: retentionWithin(7),
    day30: retentionWithin(30),
    repeatPurchaseRate: ordersPerCustomer.size
      ? Math.round(([...ordersPerCustomer.values()].filter((n) => n > 1).length / ordersPerCustomer.size) * 100)
      : 0,
    avgOrdersPerCustomer: ordersPerCustomer.size
      ? Number((allOrders.length / ordersPerCustomer.size).toFixed(2))
      : 0,
    growth: trend.map((t) => ({ date: t.date, newUsers: t.newUsers, activeUsers: t.activeUsers })),
    newVsReturning: [
      { label: "New", value: newSignups.length },
      { label: "Returning", value: returningInRange },
    ],
  };

  // ---- delivery -----------------------------------------------------------
  const dm = deliveryMinutes(orders);
  const deliverySection = {
    avgDeliveryMin: Math.round(avg(dm)),
    delayed: dm.filter((m) => m > 60).length,
    successful: rangeGroups.filter((g) => g.status === "Delivered").length,
    cancelled: rangeGroups.filter((g) => g.status === "Cancelled").length,
    avgDistanceKm: Number(avg(orders.map((o) => Number(o.expected_distance_km ?? 0)).filter((n) => n > 0)).toFixed(2)),
    trend: days.map((d) => {
      const mins = deliveryMinutes(orders.filter((o) => dayKey(o.created_at) === d));
      return { date: d, minutes: Math.round(avg(mins)) };
    }),
  };

  // ---- geography ----------------------------------------------------------
  const areaKey = (o: Row) => (o.address_area || o.location || "Unknown").trim();
  const areaMap = new Map<string, { area: string; orders: number; revenue: number; customers: Set<string> }>();
  for (const o of orders) {
    const k = areaKey(o);
    const cur = areaMap.get(k) ?? { area: k, orders: 0, revenue: 0, customers: new Set<string>() };
    cur.orders += 1;
    cur.revenue += o.total ?? 0;
    cur.customers.add(o.customer_id);
    areaMap.set(k, cur);
  }
  const chefAreas = new Set(chefs.filter((c) => !c.disabled).map((c) => (c.area ?? "").trim().toLowerCase()));
  const areas = [...areaMap.values()]
    .map((a) => ({
      area: a.area,
      orders: a.orders,
      revenue: a.revenue,
      customers: a.customers.size,
      hasChef: chefAreas.has(a.area.toLowerCase()),
    }))
    .sort((a, b) => b.orders - a.orders);

  // ---- feedback -----------------------------------------------------------
  const kw = countKeywords(rangeReviews.map((r) => r.comment ?? "").filter(Boolean));
  const feedbackSection = {
    avgRating: Number(avg(rangeReviews.map((r) => r.rating)).toFixed(2)),
    satisfactionScore: rangeReviews.length
      ? Math.round((rangeReviews.filter((r) => r.rating >= 4).length / rangeReviews.length) * 100)
      : 0,
    total: rangeReviews.length,
    distribution: [5, 4, 3, 2, 1].map((star) => ({
      star,
      count: rangeReviews.filter((r) => r.rating === star).length,
    })),
    recent: rangeReviews.slice(0, 20).map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      created_at: r.created_at,
      chef: chefById.get(r.chef_id)?.name ?? "—",
    })),
    positives: kw.positives,
    complaints: kw.complaints,
    trend: days.map((d) => ({
      date: d,
      rating: Number(avg(rangeReviews.filter((r) => dayKey(r.created_at) === d).map((r) => r.rating)).toFixed(2)),
    })),
  };

  // ---- support ------------------------------------------------------------
  const rangeDisputes = disputes.filter((d) => inRange(d.created_at));
  const resolutionHours = rangeDisputes
    .filter((d) => d.admin_replied_at)
    .map((d) => (new Date(d.admin_replied_at).getTime() - new Date(d.created_at).getTime()) / 3600000)
    .filter((n) => n >= 0);
  const issueMap = new Map<string, number>();
  for (const d of rangeDisputes) {
    const k = (d.subject ?? "Other").trim();
    issueMap.set(k, (issueMap.get(k) ?? 0) + 1);
  }
  const supportSection = {
    tickets: rangeDisputes.length,
    open: rangeDisputes.filter((d) => d.status !== "resolved" && d.status !== "closed").length,
    refundRequests: rangeDisputes.filter((d) => /refund|money back/i.test(`${d.subject}`)).length,
    avgResolutionHours: Number(avg(resolutionHours).toFixed(1)),
    commonIssues: [...issueMap.entries()]
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
  };

  // ---- offers -------------------------------------------------------------
  const promoOrders = orders.filter((o) => o.promo_code);
  const usedPromos = promoUses.filter((p) => p.used_at && inRange(p.used_at));
  const offersSection = {
    couponUsage: usedPromos.length,
    discountGiven: promoOrders.reduce((s, o) => s + (o.discount ?? 0), 0),
    revenueFromCoupons: promoOrders.reduce((s, o) => s + (o.total ?? 0), 0),
    ordersWithCoupon: promoOrders.length,
    shareOfOrders: orders.length ? Math.round((promoOrders.length / orders.length) * 100) : 0,
    byCode: [...promoOrders.reduce((m, o) => {
      const k = o.promo_code as string;
      const cur = m.get(k) ?? { code: k, uses: 0, revenue: 0, discount: 0 };
      cur.uses += 1;
      cur.revenue += o.total ?? 0;
      cur.discount += o.discount ?? 0;
      m.set(k, cur);
      return m;
    }, new Map<string, { code: string; uses: number; revenue: number; discount: number }>()).values()].sort(
      (a, b) => b.uses - a.uses,
    ),
  };

  // ---- business health ----------------------------------------------------
  const customersCount = ordersPerCustomer.size || 1;
  const ltv = Math.round(gmv(allOrders) / customersCount);
  const thisMonthRev = gmv(orders);
  const prevMonthRev = gmv(prevOrders);
  const healthSection = {
    ltv,
    repeatPurchaseRate: usersSection.repeatPurchaseRate,
    retentionRate: usersSection.day30,
    churnRate: Math.max(0, 100 - usersSection.repeatPurchaseRate),
    aov: revenueSection.aov,
    netRevenue: revenueSection.netRevenue,
    growthPct: prevMonthRev ? Math.round(((thisMonthRev - prevMonthRev) / prevMonthRev) * 100) : null,
    activeChefs: chefStats.filter((c) => c.orders > 0).length,
    totalChefs: chefs.length,
  };

  // ---- insights (rule based) ---------------------------------------------
  const insights: { tone: "good" | "warn" | "bad"; text: string }[] = [];
  if (overview.revenue.pct !== null && Math.abs(overview.revenue.pct) >= 5) {
    insights.push({
      tone: overview.revenue.pct > 0 ? "good" : "bad",
      text: `Revenue ${overview.revenue.pct > 0 ? "increased" : "dropped"} ${Math.abs(Math.round(overview.revenue.pct))}% versus the previous period.`,
    });
  }
  if (ordersSection.cancellationRate >= 15)
    insights.push({ tone: "bad", text: `${ordersSection.cancellationRate}% of orders were cancelled — check chef availability and cut-off times.` });
  if (deliverySection.avgDeliveryMin && overview.avgDeliveryMin.prev)
    insights.push({
      tone: deliverySection.avgDeliveryMin <= overview.avgDeliveryMin.prev ? "good" : "warn",
      text: `Average delivery time is ${deliverySection.avgDeliveryMin} min versus ${overview.avgDeliveryMin.prev} min last period.`,
    });
  const bestFood = foods[0];
  if (bestFood) insights.push({ tone: "good", text: `${bestFood.name} is your top seller with ${bestFood.qty} plates and ৳${bestFood.revenue} revenue.` });
  const bestChef = [...chefStats].sort((a, b) => b.revenue - a.revenue)[0];
  if (bestChef && bestChef.orders > 0)
    insights.push({ tone: "good", text: `${bestChef.name} leads on revenue (৳${bestChef.revenue}) with a ${bestChef.rating.toFixed(1)}★ rating.` });
  const weakChef = chefStats.filter((c) => c.orders >= 3 && (c.rating < 4 || c.cancelRate > 20))[0];
  if (weakChef)
    insights.push({ tone: "warn", text: `${weakChef.name} needs attention: ${weakChef.rating.toFixed(1)}★ rating and ${weakChef.cancelRate}% cancellations.` });
  const demandNoChef = areas.filter((a) => !a.hasChef && a.orders >= 2)[0];
  if (demandNoChef)
    insights.push({ tone: "warn", text: `${demandNoChef.area} placed ${demandNoChef.orders} orders but has no active home chef nearby.` });
  if (feedbackSection.complaints[0])
    insights.push({ tone: "warn", text: `Most common complaint this period: ${feedbackSection.complaints[0].label} (${feedbackSection.complaints[0].count} mentions).` });
  if (ordersSection.peakHour && ordersSection.peakHour.orders > 0)
    insights.push({ tone: "good", text: `Peak ordering hour is ${ordersSection.peakHour.hour}:00 — send offers about an hour earlier.` });
  const inactiveChefs = chefStats.filter((c) => !c.disabled && c.orders === 0).length;
  if (inactiveChefs > 0)
    insights.push({ tone: "warn", text: `${inactiveChefs} active kitchens received zero orders this period.` });

  const latestOrders = orders.slice(0, 12).map((o) => {
    const gs = groupsByOrder.get(o.id) ?? [];
    return {
      id: o.id,
      customer: o.customer_name,
      total: o.total,
      created_at: o.created_at,
      status: gs[0]?.status ?? "Placed",
      payment: o.payment_status,
      area: areaKey(o),
    };
  });

  return {
    range: { from, to, prevFrom, prevTo },
    overview,
    trend,
    foods,
    chefs: chefStats,
    latestOrders,
    ordersSection,
    revenueSection,
    usersSection,
    deliverySection,
    areas,
    feedbackSection,
    supportSection,
    offersSection,
    healthSection,
    insights,
  };
}

export type AnalyticsPayload = Awaited<ReturnType<typeof computeAnalytics>>;
