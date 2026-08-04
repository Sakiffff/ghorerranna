import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BarChart3,
  Compass,
  ExternalLink,
  Eye,
  Loader2,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getChefAvatarUrl } from "@/lib/chef-photo";
import { FALLBACK_DISH_IMG } from "@/components/chef-profile";
import { supabase } from "@/integrations/supabase/client";
import { AdminBulkOnboard } from "@/components/admin-bulk-onboard";
import { getAvailability, availabilityLabel } from "@/lib/availability";
import { DISCOVER_STATUSES, type DiscoverOrderRow, type DiscoverStatus } from "@/lib/discover";
import { notifyCustomerDiscoverUpdate } from "@/lib/discover.functions";
import { DiscoverChefForm, type DiscoverChefRow } from "@/components/discover-chef-form";
import { DiscoverChefDishes } from "@/components/discover-chef-dishes";

type ClaimRow = {
  id: string;
  chef_id: string;
  name: string;
  phone: string;
  email: string;
  proof_url: string | null;
  proof_note: string | null;
  status: string;
  created_at: string;
};

export function AdminDiscover() {
  const [view, setView] = useState<{ mode: "list" } | { mode: "new" } | { mode: "manage"; chefId: string }>({ mode: "list" });

  if (view.mode === "new") {
    return (
      <div className="space-y-3">
        <Button variant="outline" size="sm" onClick={() => setView({ mode: "list" })}>
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Discover chefs
        </Button>
        <DiscoverChefForm onSaved={(chefId) => setView({ mode: "manage", chefId })} onCancel={() => setView({ mode: "list" })} />
      </div>
    );
  }
  if (view.mode === "manage") {
    return <DiscoverChefManage chefId={view.chefId} onBack={() => setView({ mode: "list" })} />;
  }
  return <DiscoverList onAdd={() => setView({ mode: "new" })} onOpen={(chefId) => setView({ mode: "manage", chefId })} />;
}

function DiscoverList({ onAdd, onOpen }: { onAdd: () => void; onOpen: (chefId: string) => void }) {
  const [chefs, setChefs] = useState<DiscoverChefRow[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "disabled">("all");

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("chefs")
      .select("*")
      .eq("chef_type", "discover")
      .order("created_at", { ascending: false });
    const rows = (data ?? []) as unknown as DiscoverChefRow[];
    setChefs(rows);
    if (rows.length > 0) {
      const { data: dishRows } = await supabase
        .from("dishes")
        .select("id, chef_id")
        .in("chef_id", rows.map((c) => c.id));
      const m: Record<string, number> = {};
      for (const d of ((dishRows ?? []) as Array<{ chef_id: string }>)) m[d.chef_id] = (m[d.chef_id] ?? 0) + 1;
      setCounts(m);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return chefs.filter((c) => {
      if (status === "active" && c.disabled) return false;
      if (status === "disabled" && !c.disabled) return false;
      if (!needle) return true;
      return `${c.name} ${c.area} ${c.address ?? ""} ${(c.categories ?? []).join(" ")}`.toLowerCase().includes(needle);
    });
  }, [chefs, q, status]);

  const toggleDisabled = async (c: DiscoverChefRow) => {
    const { error } = await supabase.from("chefs").update({ disabled: !c.disabled }).eq("id", c.id);
    if (error) return toast.error(error.message);
    toast.success(c.disabled ? "Kitchen enabled" : "Kitchen disabled");
    load();
  };

  const remove = async (c: DiscoverChefRow) => {
    if (!confirm(`Delete ${c.name} and all of its dishes?`)) return;
    await supabase.from("dishes").delete().eq("chef_id", c.id);
    const { error } = await supabase.from("chefs").delete().eq("id", c.id);
    if (error) return toast.error(error.message);
    toast.success("Kitchen deleted");
    load();
  };

  return (
    <Tabs defaultValue="kitchens">
      <TabsList>
        <TabsTrigger value="kitchens">Kitchens</TabsTrigger>
        <TabsTrigger value="requests">Requests</TabsTrigger>
        <TabsTrigger value="bulk">Bulk add</TabsTrigger>
        <TabsTrigger value="claims">Claims</TabsTrigger>
        <TabsTrigger value="analytics">Analytics</TabsTrigger>
      </TabsList>

      <TabsContent value="bulk" className="mt-3">
        <AdminBulkOnboard onDone={load} />
      </TabsContent>

      <TabsContent value="kitchens" className="mt-3 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-input bg-background px-3 h-10 flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search kitchens, areas, categories"
              className="flex-1 bg-transparent text-sm outline-none"
              aria-label="Search Discover kitchens"
            />
          </div>
          <select
            className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
            value={status}
            onChange={(e) => setStatus(e.target.value as typeof status)}
            aria-label="Filter by status"
          >
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
          </select>
          <Button onClick={onAdd} data-testid="add-discover-chef">
            <Plus className="w-4 h-4 mr-2" /> Add Discover Chef
          </Button>
        </div>

        {loading ? (
          <div className="py-10 grid place-items-center">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : shown.length === 0 ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">
            No Discover kitchens yet. Add one to list a neighbourhood cook.
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((c) => {
              const av = getAvailability(c);
              return (
                <Card key={c.id} className="p-4 space-y-3" data-testid={`discover-chef-card-${c.id}`}>
                  <div className="flex items-start gap-3">
                    <img src={getChefAvatarUrl(c.photo_url)} alt={c.name} className="w-12 h-12 rounded-xl object-cover" loading="lazy" />

                    <div className="min-w-0 flex-1">
                      <div className="font-semibold truncate">{c.name}</div>
                      <div className="text-xs text-muted-foreground truncate">{c.area}</div>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        <Badge variant="secondary" className="text-[10px]">Discover</Badge>
                        <Badge variant={av.state === "open" ? "default" : "outline"} className="text-[10px]">
                          {av.state === "unset" ? "Hours not set" : availabilityLabel(av)}
                        </Badge>
                        {c.disabled && <Badge variant="destructive" className="text-[10px]">Disabled</Badge>}
                      </div>
                    </div>
                  </div>
                  <div className="text-[11px] text-muted-foreground space-y-0.5">
                    <div>{counts[c.id] ?? 0} dishes</div>
                    <div>Created {c.created_at ? new Date(c.created_at).toLocaleDateString() : "—"}</div>
                    <div>Updated {c.updated_at ? new Date(c.updated_at).toLocaleDateString() : "—"}</div>
                  </div>
                  {(c.contact_phone || c.contact_facebook) && (
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      {c.contact_phone && (
                        <a href={`tel:${c.contact_phone}`} className="font-medium underline">
                          📞 {c.contact_phone}
                        </a>
                      )}
                      {c.contact_facebook && (
                        <a
                          href={c.contact_facebook}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium underline"
                        >
                          💬 Messenger
                        </a>
                      )}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => onOpen(c.id)}>Manage</Button>
                    <Button size="sm" variant="outline" onClick={() => toggleDisabled(c)}>
                      {c.disabled ? "Enable" : "Disable"}
                    </Button>
                    <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(c)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </TabsContent>

      <TabsContent value="requests" className="mt-3">
        <DiscoverRequestsTable />
      </TabsContent>
      <TabsContent value="claims" className="mt-3">
        <DiscoverClaims onChanged={load} />
      </TabsContent>
      <TabsContent value="analytics" className="mt-3">
        <DiscoverAnalytics />
      </TabsContent>
    </Tabs>
  );
}

export function DiscoverRequestsTable({ chefId }: { chefId?: string }) {
  const [rows, setRows] = useState<DiscoverOrderRow[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState<DiscoverOrderRow | null>(null);
  const [preview, setPreview] = useState<DiscoverOrderRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    let query = supabase.from("discover_orders").select("*").order("created_at", { ascending: false });
    if (chefId) query = query.eq("chef_id", chefId);
    const { data } = await query;
    const list = (data ?? []) as unknown as DiscoverOrderRow[];
    setRows(list);
    const ids = Array.from(new Set(list.map((r) => r.chef_id)));
    if (ids.length > 0) {
      const { data: chefRows } = await supabase.from("chefs").select("id, name").in("id", ids);
      const m: Record<string, string> = {};
      for (const c of ((chefRows ?? []) as Array<{ id: string; name: string }>)) m[c.id] = c.name;
      setNames(m);
    }
    setLoading(false);
  }, [chefId]);

  useEffect(() => {
    load();
    const ch = supabase
      .channel(`admin-discover-orders${chefId ?? ""}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "discover_orders" }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [load, chefId]);

  const setStatus = async (row: DiscoverOrderRow, status: DiscoverStatus) => {
    const patch: { status: DiscoverStatus; delivered_at?: string; cancelled_at?: string } = { status };
    if (status === "Delivered") patch.delivered_at = new Date().toISOString();
    if (status === "Cancelled") patch.cancelled_at = new Date().toISOString();
    const { error } = await supabase.from("discover_orders").update(patch).eq("id", row.id);
    if (error) return toast.error(error.message);
    notifyCustomerDiscoverUpdate({
      data: {
        requestId: row.id,
        title: status === "Cancelled" ? "Request cancelled" : `Order ${status.toLowerCase()}`,
        body:
          status === "Out for Delivery"
            ? "Your food is on the way!"
            : status === "Delivered"
              ? "Delivered — enjoy your meal!"
              : `Your Discover order is now ${status}.`,
      },
    }).catch(() => {});
    toast.success(`Marked ${status}`);
    load();
  };

  if (loading) {
    return (
      <div className="py-10 grid place-items-center">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (rows.length === 0) {
    return <Card className="p-8 text-center text-sm text-muted-foreground">No Discover requests yet.</Card>;
  }

  // Group requests submitted together from the cart so admin sees the full basket.
  const groups: Array<{ key: string; items: DiscoverOrderRow[] }> = [];
  for (const r of rows) {
    const key = r.request_group_id ?? `single-${r.id}`;
    const g = groups.find((x) => x.key === key);
    if (g) g.items.push(r);
    else groups.push({ key, items: [r] });
  }

  return (
    <div className="space-y-3">
      {groups.map((g) => (
        <div key={g.key} className="space-y-2" data-testid={`admin-discover-group-${g.key}`}>
          {g.items.length > 1 && (
            <Card className="p-3 border-primary/40">
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2">
                Cart request · {g.items.length} items · {g.items[0].customer_name} ·{" "}
                <a className="underline" href={`tel:${g.items[0].phone}`}>{g.items[0].phone}</a>
              </div>
              <div className="flex flex-wrap gap-2">
                {g.items.map((it) => (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => setPreview(it)}
                    data-testid={`request-item-thumb-${it.id}`}
                    className="w-24 text-left"
                  >
                    <img
                      src={it.photo_url || FALLBACK_DISH_IMG}
                      alt={it.dish_name}
                      className="w-24 h-24 rounded-xl object-cover border border-border"
                      loading="lazy"
                    />
                    <div className="text-[11px] font-semibold truncate mt-1">{it.dish_name}</div>
                    <div className="text-[10px] text-muted-foreground">× {it.qty}</div>
                  </button>
                ))}
              </div>
            </Card>
          )}
          {g.items.map((r) => (
        <Card key={r.id} className="p-4" data-testid={`admin-discover-request-${r.id}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                DSC-{r.id.slice(0, 6).toUpperCase()} · {new Date(r.created_at).toLocaleString()}
              </div>
              <div className="font-semibold">
                {r.dish_name} × {r.qty}
              </div>
              <div className="text-xs text-muted-foreground">
                Kitchen: {names[r.chef_id] ?? r.chef_id.slice(0, 8)}
              </div>
              <div className="text-xs mt-1">
                {r.customer_name} · <a className="underline" href={`tel:${r.phone}`}>{r.phone}</a>
              </div>
              <div className="text-xs text-muted-foreground">{r.address}</div>
              {r.preferred_time && <div className="text-xs text-muted-foreground">Preferred: {r.preferred_time}</div>}
              {r.notes && <div className="text-xs text-muted-foreground">Notes: {r.notes}</div>}
              {r.food_total != null && (
                <div className="text-xs mt-1 font-semibold">
                  Food ৳{r.food_total} + delivery ৳{r.delivery_charge ?? 0} = ৳{r.food_total + (r.delivery_charge ?? 0)}
                  {r.eta_text ? ` · ${r.eta_text}` : ""}
                </div>
              )}
            </div>
            <div className="flex flex-col items-end gap-2">
              <Badge variant={r.status === "Cancelled" ? "destructive" : "secondary"}>{r.status}</Badge>
              <div className="flex flex-wrap gap-1.5 justify-end">
                <Button size="sm" onClick={() => setConfirming(r)} data-testid={`confirm-discover-${r.id}`}>
                  {r.status === "Requested" ? "Confirm order" : "Edit pricing"}
                </Button>
                <select
                  className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                  value={r.status}
                  onChange={(e) => setStatus(r, e.target.value as DiscoverStatus)}
                  aria-label="Change status"
                  data-testid={`status-select-${r.id}`}
                >
                  {DISCOVER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </Card>
      ))}
          ))}
        </div>
      ))}
      <ConfirmDiscoverDialog row={confirming} onClose={() => setConfirming(null)} onSaved={load} />
      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-w-sm rounded-3xl">
          <DialogHeader>
            <DialogTitle>{preview?.dish_name}</DialogTitle>
          </DialogHeader>
          {preview && (
            <div className="space-y-2">
              <img
                src={preview.photo_url || FALLBACK_DISH_IMG}
                alt={preview.dish_name}
                className="w-full aspect-[4/3] object-cover rounded-2xl"
              />
              <div className="text-sm font-semibold">Qty × {preview.qty}</div>
              <div className="text-xs text-muted-foreground">
                Kitchen: {names[preview.chef_id] ?? preview.chef_id.slice(0, 8)}
              </div>
              {preview.unit_price != null && (
                <div className="text-xs text-muted-foreground">Listed price: ৳{preview.unit_price}</div>
              )}
              {preview.notes && <div className="text-xs text-muted-foreground">Notes: {preview.notes}</div>}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ConfirmDiscoverDialog({
  row,
  onClose,
  onSaved,
}: {
  row: DiscoverOrderRow | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [food, setFood] = useState("");
  const [delivery, setDelivery] = useState("");
  const [eta, setEta] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!row) return;
    setFood(row.food_total != null ? String(row.food_total) : String((row.unit_price ?? 0) * row.qty || ""));
    setDelivery(row.delivery_charge != null ? String(row.delivery_charge) : "");
    setEta(row.eta_text ?? "");
    setNote(row.admin_note ?? "");
  }, [row?.id]);

  const save = async () => {
    if (!row) return;
    const foodTotal = Number(food);
    const deliveryCharge = Number(delivery || 0);
    if (!Number.isFinite(foodTotal) || foodTotal <= 0) {
      toast.error("Enter a valid food total");
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from("discover_orders")
      .update({
        food_total: foodTotal,
        delivery_charge: deliveryCharge,
        eta_text: eta.trim() || null,
        admin_note: note.trim() || null,
        status: row.status === "Requested" ? "Confirmed" : row.status,
        confirmed_at: new Date().toISOString(),
      })
      .eq("id", row.id);
    setSaving(false);
    if (error) return toast.error(error.message);
    notifyCustomerDiscoverUpdate({
      data: {
        requestId: row.id,
        title: "Order confirmed ✅",
        body: `Food ৳${foodTotal} + delivery ৳${deliveryCharge} = ৳${foodTotal + deliveryCharge}${eta ? ` · ${eta}` : ""}`,
      },
    }).catch(() => {});
    toast.success("Order confirmed");
    onSaved();
    onClose();
  };

  return (
    <Dialog open={!!row} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Confirm Discover order</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor="cd-food">Food total (৳)</Label>
            <Input id="cd-food" type="number" value={food} onChange={(e) => setFood(e.target.value)} data-testid="cd-food" />
          </div>
          <div>
            <Label htmlFor="cd-delivery">Delivery charge (৳)</Label>
            <Input id="cd-delivery" type="number" value={delivery} onChange={(e) => setDelivery(e.target.value)} data-testid="cd-delivery" />
          </div>
          <div>
            <Label htmlFor="cd-eta">Estimated delivery time</Label>
            <Input id="cd-eta" value={eta} onChange={(e) => setEta(e.target.value)} placeholder="e.g. 45–60 minutes" />
          </div>
          <div>
            <Label htmlFor="cd-note">Note to customer (optional)</Label>
            <Textarea id="cd-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <Button onClick={save} disabled={saving} className="w-full" data-testid="cd-save">
            {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />} Confirm Order
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DiscoverClaims({ onChanged }: { onChanged: () => void }) {
  const [rows, setRows] = useState<ClaimRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("discover_claims").select("*").order("created_at", { ascending: false });
    setRows((data ?? []) as unknown as ClaimRow[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const decide = async (row: ClaimRow, approve: boolean) => {
    if (approve) {
      const { error: chefErr } = await supabase.from("chefs").update({ chef_type: "partner" }).eq("id", row.chef_id);
      if (chefErr) return toast.error(chefErr.message);
    }
    const { error } = await supabase
      .from("discover_claims")
      .update({ status: approve ? "approved" : "rejected" })
      .eq("id", row.id);
    if (error) return toast.error(error.message);
    toast.success(approve ? "Kitchen is now a Partner" : "Claim rejected");
    load();
    onChanged();
  };

  if (loading) {
    return (
      <div className="py-10 grid place-items-center">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (rows.length === 0) return <Card className="p-8 text-center text-sm text-muted-foreground">No claims yet.</Card>;

  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <Card key={r.id} className="p-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="font-semibold">{r.name}</div>
            <div className="text-xs text-muted-foreground">
              {r.phone} · {r.email}
            </div>
            {r.proof_note && <div className="text-xs mt-1">{r.proof_note}</div>}
            {r.proof_url && (
              <a href={r.proof_url} target="_blank" rel="noreferrer" className="text-xs underline inline-flex items-center gap-1 mt-1">
                <Eye className="w-3 h-3" /> View proof
              </a>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={r.status === "approved" ? "default" : r.status === "rejected" ? "destructive" : "secondary"}>
              {r.status}
            </Badge>
            {r.status === "pending" && (
              <>
                <Button size="sm" onClick={() => decide(r, true)}>
                  <ShieldCheck className="w-3.5 h-3.5 mr-1" /> Approve
                </Button>
                <Button size="sm" variant="outline" onClick={() => decide(r, false)}>
                  Reject
                </Button>
              </>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
}

function DiscoverAnalytics() {
  const [stats, setStats] = useState<{
    views: number;
    clicks: number;
    submitted: number;
    confirmed: number;
    cancelled: number;
    completed: number;
    topChefs: Array<{ name: string; views: number }>;
    topDishes: Array<{ name: string; count: number }>;
  } | null>(null);

  useEffect(() => {
    (async () => {
      const [{ data: events }, { data: orders }, { data: chefs }] = await Promise.all([
        supabase.from("discover_events").select("event, chef_id"),
        supabase.from("discover_orders").select("status, dish_name"),
        supabase.from("chefs").select("id, name").eq("chef_type", "discover"),
      ]);
      const ev = (events ?? []) as Array<{ event: string; chef_id: string | null }>;
      const ords = (orders ?? []) as Array<{ status: string; dish_name: string }>;
      const chefNames = new Map(((chefs ?? []) as Array<{ id: string; name: string }>).map((c) => [c.id, c.name]));

      const viewsByChef = new Map<string, number>();
      for (const e of ev) {
        if (e.event === "profile_view" && e.chef_id) viewsByChef.set(e.chef_id, (viewsByChef.get(e.chef_id) ?? 0) + 1);
      }
      const dishCount = new Map<string, number>();
      for (const o of ords) dishCount.set(o.dish_name, (dishCount.get(o.dish_name) ?? 0) + 1);

      setStats({
        views: ev.filter((e) => e.event === "profile_view").length,
        clicks: ev.filter((e) => e.event === "request_click").length,
        submitted: ords.length,
        confirmed: ords.filter((o) => o.status !== "Requested" && o.status !== "Cancelled").length,
        cancelled: ords.filter((o) => o.status === "Cancelled").length,
        completed: ords.filter((o) => o.status === "Delivered").length,
        topChefs: [...viewsByChef.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([id, views]) => ({ name: chefNames.get(id) ?? id.slice(0, 8), views })),
        topDishes: [...dishCount.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([name, count]) => ({ name, count })),
      });
    })();
  }, []);

  if (!stats) {
    return (
      <div className="py-10 grid place-items-center">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const conversion = stats.clicks > 0 ? Math.round((stats.submitted / stats.clicks) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Profile views", value: stats.views },
          { label: "Request clicks", value: stats.clicks },
          { label: "Requests submitted", value: stats.submitted },
          { label: "Confirmed", value: stats.confirmed },
          { label: "Cancelled", value: stats.cancelled },
          { label: "Completed orders", value: stats.completed },
          { label: "Conversion rate", value: `${conversion}%` },
        ].map((k) => (
          <Card key={k.label} className="p-4">
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{k.label}</div>
            <div className="text-2xl font-bold mt-1">{k.value}</div>
          </Card>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Card className="p-4">
          <div className="font-semibold text-sm mb-2 inline-flex items-center gap-2">
            <BarChart3 className="w-4 h-4" /> Most viewed kitchens
          </div>
          {stats.topChefs.length === 0 ? (
            <div className="text-xs text-muted-foreground">No views yet.</div>
          ) : (
            <ul className="text-sm space-y-1">
              {stats.topChefs.map((c) => (
                <li key={c.name} className="flex justify-between">
                  <span>{c.name}</span>
                  <span className="text-muted-foreground">{c.views}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-4">
          <div className="font-semibold text-sm mb-2">Most ordered dishes</div>
          {stats.topDishes.length === 0 ? (
            <div className="text-xs text-muted-foreground">No requests yet.</div>
          ) : (
            <ul className="text-sm space-y-1">
              {stats.topDishes.map((d) => (
                <li key={d.name} className="flex justify-between">
                  <span>{d.name}</span>
                  <span className="text-muted-foreground">{d.count}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function DiscoverChefManage({ chefId, onBack }: { chefId: string; onBack: () => void }) {
  const [chef, setChef] = useState<DiscoverChefRow | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("chefs").select("*").eq("id", chefId).maybeSingle();
    setChef((data ?? null) as unknown as DiscoverChefRow | null);
    setLoading(false);
  }, [chefId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="py-10 grid place-items-center">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!chef) return <Card className="p-8 text-center text-sm">Kitchen not found.</Card>;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="outline" size="sm" onClick={onBack}>
          <ArrowLeft className="w-4 h-4 mr-2" /> All Discover chefs
        </Button>
        <div className="flex items-center gap-2">
          <span className="font-semibold">{chef.name}</span>
          <Badge variant="secondary">Discover</Badge>
          <Link to="/chef" search={{ chef: chef.id }}>
            <Button size="sm" variant="outline" data-testid="view-chef-dashboard">
              <ExternalLink className="w-3.5 h-3.5 mr-1.5" /> View Chef Dashboard
            </Button>
          </Link>
        </div>
      </div>

      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="dishes">Dishes</TabsTrigger>
          <TabsTrigger value="requests">Requests</TabsTrigger>
        </TabsList>
        <TabsContent value="profile" className="mt-3">
          <DiscoverChefForm chef={chef} onSaved={load} />
        </TabsContent>
        <TabsContent value="dishes" className="mt-3">
          <DiscoverChefDishes chefId={chef.id} />
        </TabsContent>
        <TabsContent value="requests" className="mt-3">
          <DiscoverRequestsTable chefId={chef.id} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
