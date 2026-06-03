import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useIsAdmin, adminReassignJob, broadcastJobToRiders } from "@/lib/data";
import { BrandedLoader } from "@/components/branded-loader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { ShieldCheck, Loader2, ArrowLeft, Send, Trash2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { adminDeleteUser } from "@/lib/admin.functions";
import { adminDeleteOrderGroupFn } from "@/lib/admin-delete-delivery.functions";
import { sendPushToUsers } from "@/lib/push.functions";
import { notifyChefPayoutPaid } from "@/lib/notify.functions";
import { LiveRiderMap } from "@/components/live-rider-map";
import { RiderPayoutsCard } from "@/components/rider-payouts-card";
import { ChefPayoutsCard } from "@/components/chef-payouts-card";
import { DemandHeatmap } from "@/components/demand-heatmap";
import { NotificationsBell } from "@/components/notifications-bell";
import { AdminShiftsCard } from "@/components/admin-shifts-card";
import { AdminDeliveryPricing } from "@/components/admin-delivery-pricing";
import { AdminFinanceDashboard } from "@/components/admin-finance";

export const Route = createFileRoute("/admin")({
  component: AdminPage,
});

type ChefAdmin = {
  id: string;
  user_id: string;
  name: string;
  area: string;
  bkash_number: string;
  verified: boolean;
  disabled: boolean;
  rating: number;
  rating_count: number;
  created_at: string;
};

type DishAdmin = {
  id: string;
  chef_id: string;
  name: string;
  price: number;
  is_available: boolean;
  cuisine: string | null;
  dietary_tags: string[];
  created_at: string;
  chef?: { name: string } | null;
};

type DisputeRow = {
  id: string;
  order_id: string;
  customer_id: string;
  subject: string;
  description: string;
  status: string;
  admin_notes: string | null;
  created_at: string;
};

type ProfileRow = {
  id: string;
  display_name: string | null;
  phone: string | null;
  created_at: string;
};

type RoleRow = { user_id: string; role: string };

function AdminPage() {
  const { user, loading: authLoading } = useAuth();
  const { isAdmin, loading: adminLoading } = useIsAdmin();

  if (authLoading || adminLoading) {
    return <BrandedLoader label="Checking your access…" />;
  }

  if (!user) {
    return (
      <div className="min-h-screen grid place-items-center p-6 text-center">
        <Card className="p-8 max-w-md">
          <h1 className="text-2xl font-bold mb-2">Log in required</h1>
          <p className="text-muted-foreground mb-4">You must log in to access the admin panel.</p>
          <Link to="/auth">
            <Button>Log in</Button>
          </Link>
        </Card>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen grid place-items-center p-6 text-center">
        <Card className="p-8 max-w-md">
          <h1 className="text-2xl font-bold mb-2">Not authorized</h1>
          <p className="text-muted-foreground mb-4">
            Your account isn't an admin. Contact a platform owner to grant access.
          </p>
          <p className="text-xs text-muted-foreground mb-4 break-all">Your user id: {user.id}</p>
          <Link to="/">
            <Button variant="outline">
              <ArrowLeft className="h-4 w-4 mr-2" /> Back to app
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-6 w-6 text-primary" />
            <div>
              <h1 className="text-xl font-bold">Admin panel</h1>
              <p className="text-xs text-muted-foreground">Ghorer Ranna platform controls</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <NotificationsBell />
            <Link to="/">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-4 w-4 mr-2" /> Back to app
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4">
        <Tabs defaultValue="finance">
          <div className="-mx-1 overflow-x-auto fancy-scroll pb-1">
            <TabsList className="inline-flex w-max sm:grid sm:grid-cols-11 sm:w-full sm:max-w-6xl">
              <TabsTrigger value="finance">Finance</TabsTrigger>
              <TabsTrigger value="payouts">Payouts</TabsTrigger>
              <TabsTrigger value="chefs">Chefs</TabsTrigger>
              <TabsTrigger value="dishes">Dishes</TabsTrigger>
              <TabsTrigger value="riders">Riders</TabsTrigger>
              <TabsTrigger value="shifts">Shifts</TabsTrigger>
              <TabsTrigger value="demand">Demand</TabsTrigger>
              <TabsTrigger value="users">Users</TabsTrigger>
              <TabsTrigger value="disputes">Disputes</TabsTrigger>
              <TabsTrigger value="broadcast">Broadcast</TabsTrigger>
              <TabsTrigger value="pricing">Pricing</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="finance" className="mt-4">
            <AdminFinanceDashboard />
          </TabsContent>
          <TabsContent value="payouts" className="mt-4">
            <PayoutsTab adminId={user.id} />
          </TabsContent>
          <TabsContent value="chefs" className="mt-4">
            <ChefsTab />
          </TabsContent>
          <TabsContent value="dishes" className="mt-4">
            <DishesTab />
          </TabsContent>
          <TabsContent value="riders" className="mt-4">
            <RidersTab />
          </TabsContent>
          <TabsContent value="shifts" className="mt-4">
            <AdminShiftsCard />
          </TabsContent>
          <TabsContent value="demand" className="mt-4">
            <DemandHeatmap />
          </TabsContent>
          <TabsContent value="users" className="mt-4">
            <UsersTab />
          </TabsContent>
          <TabsContent value="disputes" className="mt-4">
            <DisputesTab />
          </TabsContent>
          <TabsContent value="broadcast" className="mt-4">
            <BroadcastTab />
          </TabsContent>
          <TabsContent value="pricing" className="mt-4">
            <AdminDeliveryPricing />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

/* ---------------- Chefs ---------------- */
function ChefsTab() {
  const [chefs, setChefs] = useState<ChefAdmin[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("chefs")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    else setChefs((data ?? []) as ChefAdmin[]);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const setVerified = async (id: string, verified: boolean) => {
    const { error } = await supabase.from("chefs").update({ verified }).eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success(verified ? "Chef approved" : "Approval revoked");
      load();
    }
  };

  const setDisabled = async (id: string, disabled: boolean) => {
    const { error } = await supabase.from("chefs").update({ disabled }).eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success(disabled ? "Chef disabled" : "Chef re-enabled");
      load();
    }
  };

  if (loading) return <Loading />;

  return (
    <Card className="p-0 overflow-hidden overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Kitchen</TableHead>
            <TableHead>Area</TableHead>
            <TableHead>bKash</TableHead>
            <TableHead>Rating</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {chefs.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                No chefs yet.
              </TableCell>
            </TableRow>
          )}
          {chefs.map((c) => (
            <TableRow key={c.id}>
              <TableCell className="font-medium">{c.name}</TableCell>
              <TableCell>{c.area}</TableCell>
              <TableCell className="font-mono text-xs">{c.bkash_number}</TableCell>
              <TableCell>
                {c.rating.toFixed(1)} ({c.rating_count})
              </TableCell>
              <TableCell>
                <div className="flex flex-col gap-1">
                  {c.verified ? (
                    <Badge>Approved</Badge>
                  ) : (
                    <Badge variant="secondary">Pending</Badge>
                  )}
                  {c.disabled && <Badge variant="destructive">Disabled</Badge>}
                </div>
              </TableCell>
              <TableCell className="text-right space-x-2">
                <Button
                  size="sm"
                  variant={c.verified ? "outline" : "default"}
                  onClick={() => setVerified(c.id, !c.verified)}
                >
                  {c.verified ? "Revoke" : "Approve"}
                </Button>
                <Button
                  size="sm"
                  variant={c.disabled ? "outline" : "destructive"}
                  onClick={() => setDisabled(c.id, !c.disabled)}
                >
                  {c.disabled ? "Enable" : "Disable"}
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

/* ---------------- Dishes ---------------- */
function DishesTab() {
  const [dishes, setDishes] = useState<DishAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("dishes")
      .select("*, chef:chefs(name)")
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    else setDishes((data ?? []) as unknown as DishAdmin[]);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const toggleAvailable = async (id: string, value: boolean) => {
    const { error } = await supabase.from("dishes").update({ is_available: value }).eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success(value ? "Dish published" : "Dish hidden");
      load();
    }
  };

  const removeDish = async (id: string) => {
    if (!confirm("Permanently delete this dish?")) return;
    const { error } = await supabase.from("dishes").delete().eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Dish deleted");
      load();
    }
  };

  if (loading) return <Loading />;

  const filtered = dishes.filter(
    (d) =>
      !filter ||
      d.name.toLowerCase().includes(filter.toLowerCase()) ||
      d.chef?.name.toLowerCase().includes(filter.toLowerCase()),
  );

  return (
    <div className="space-y-3">
      <Input
        placeholder="Search by dish or chef name…"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        className="max-w-sm"
      />
      <Card className="p-0 overflow-hidden overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Dish</TableHead>
              <TableHead>Chef</TableHead>
              <TableHead>Cuisine</TableHead>
              <TableHead>Price</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                  No dishes.
                </TableCell>
              </TableRow>
            )}
            {filtered.map((d) => (
              <TableRow key={d.id}>
                <TableCell className="font-medium">{d.name}</TableCell>
                <TableCell>{d.chef?.name ?? "—"}</TableCell>
                <TableCell className="text-xs">{d.cuisine ?? "—"}</TableCell>
                <TableCell>৳{d.price}</TableCell>
                <TableCell>
                  {d.is_available ? <Badge>Live</Badge> : <Badge variant="secondary">Hidden</Badge>}
                </TableCell>
                <TableCell className="text-right space-x-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => toggleAvailable(d.id, !d.is_available)}
                  >
                    {d.is_available ? "Hide" : "Publish"}
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => removeDish(d.id)}>
                    Delete
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

/* ---------------- Users ---------------- */
function UsersTab() {
  const { user } = useAuth();
  const deleteUserFn = useServerFn(adminDeleteUser);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const [p, r] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("user_id, role"),
    ]);
    if (p.error) toast.error(p.error.message);
    else setProfiles((p.data ?? []) as ProfileRow[]);
    if (r.error) toast.error(r.error.message);
    else setRoles((r.data ?? []) as RoleRow[]);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const rolesByUser = new Map<string, string[]>();
  for (const r of roles) {
    const arr = rolesByUser.get(r.user_id) ?? [];
    arr.push(r.role);
    rolesByUser.set(r.user_id, arr);
  }

  const grantAdmin = async (userId: string) => {
    const { error } = await supabase.from("user_roles").insert({ user_id: userId, role: "admin" });
    if (error) toast.error(error.message);
    else {
      toast.success("Admin role granted");
      load();
    }
  };

  const revokeAdmin = async (userId: string) => {
    const { error } = await supabase
      .from("user_roles")
      .delete()
      .eq("user_id", userId)
      .eq("role", "admin");
    if (error) toast.error(error.message);
    else {
      toast.success("Admin role revoked");
      load();
    }
  };

  const deleteUser = async (userId: string, name: string) => {
    const confirmed = window.confirm(
      `Permanently delete ${name || userId.slice(0, 8)}?\n\nThis wipes their profile, orders, kitchen, dishes, rider profile, reviews and everything else. They will need to sign up again to use the app. This cannot be undone.`,
    );
    if (!confirmed) return;
    setDeletingId(userId);
    try {
      await deleteUserFn({ data: { userId } });
      toast.success("User deleted");
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to delete user");
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) return <Loading />;

  const filtered = profiles.filter(
    (p) =>
      !filter ||
      (p.display_name ?? "").toLowerCase().includes(filter.toLowerCase()) ||
      p.id.includes(filter),
  );

  return (
    <div className="space-y-3">
      <Input
        placeholder="Search by name or user id…"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        className="max-w-sm"
      />
      <Card className="p-0 overflow-hidden overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Roles</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                  No users.
                </TableCell>
              </TableRow>
            )}
            {filtered.map((p) => {
              const userRoles = rolesByUser.get(p.id) ?? [];
              const isAdmin = userRoles.includes("admin");
              return (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">
                    {p.display_name ?? "—"}
                    <div className="text-xs text-muted-foreground font-mono">
                      {p.id.slice(0, 8)}…
                    </div>
                  </TableCell>
                  <TableCell>{p.phone ?? "—"}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {userRoles.length === 0 && (
                        <Badge variant="secondary">customer</Badge>
                      )}
                      {userRoles.map((r) => (
                        <Badge key={r} variant={r === "admin" ? "default" : "secondary"}>
                          {r}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {new Date(p.created_at).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      {isAdmin ? (
                        <Button size="sm" variant="outline" onClick={() => revokeAdmin(p.id)}>
                          Revoke admin
                        </Button>
                      ) : (
                        <Button size="sm" onClick={() => grantAdmin(p.id)}>
                          Make admin
                        </Button>
                      )}
                      {user?.id !== p.id && (
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={deletingId === p.id}
                          onClick={() => deleteUser(p.id, p.display_name ?? "")}
                        >
                          {deletingId === p.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <>
                              <Trash2 className="w-3.5 h-3.5 mr-1" />
                              Delete user
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

/* ---------------- Disputes ---------------- */
function DisputesTab() {
  const [disputes, setDisputes] = useState<DisputeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Record<string, string>>({});

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("disputes")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    else setDisputes((data ?? []) as DisputeRow[]);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const updateDispute = async (id: string, patch: Partial<DisputeRow>) => {
    const { error } = await supabase.from("disputes").update(patch).eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Dispute updated");
      load();
    }
  };

  if (loading) return <Loading />;

  if (disputes.length === 0) {
    return (
      <Card className="p-12 text-center text-muted-foreground">
        No disputes filed. 🎉
      </Card>
    );
  }

  const statusColor: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
    open: "destructive",
    in_review: "default",
    resolved: "secondary",
    rejected: "outline",
  };

  return (
    <div className="space-y-3">
      {disputes.map((d) => (
        <Card key={d.id} className="p-4">
          <div className="flex items-start justify-between gap-4 mb-2">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h3 className="font-semibold">{d.subject}</h3>
                <Badge variant={statusColor[d.status] ?? "secondary"}>
                  {d.status.replace("_", " ")}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground font-mono">
                Order {d.order_id.slice(0, 8)}… • {new Date(d.created_at).toLocaleString()}
              </p>
            </div>
            <div className="flex gap-1">
              {["open", "in_review", "resolved", "rejected"].map((s) => (
                <Button
                  key={s}
                  size="sm"
                  variant={d.status === s ? "default" : "outline"}
                  onClick={() => updateDispute(d.id, { status: s })}
                >
                  {s.replace("_", " ")}
                </Button>
              ))}
            </div>
          </div>
          <p className="text-sm mb-3">{d.description}</p>
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">Admin notes</label>
            <Textarea
              defaultValue={d.admin_notes ?? ""}
              placeholder="Internal notes about resolution…"
              onChange={(e) => setEditing((p) => ({ ...p, [d.id]: e.target.value }))}
              rows={2}
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() => updateDispute(d.id, { admin_notes: editing[d.id] ?? d.admin_notes })}
            >
              Save notes
            </Button>
          </div>
        </Card>
      ))}
    </div>
  );
}

function Loading() {
  return (
    <div className="py-12 grid place-items-center">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );
}

/* ---------------- Payouts ---------------- */
// We do not take a commission from chefs. Chefs receive 100% of their subtotal.
const PLATFORM_FEE_PCT = 0;

type DeliveredGroup = {
  id: string;
  chef_id: string;
  subtotal: number;
  delivered_at: string | null;
  updated_at: string;
  order_id: string;
  chef: { name: string; bkash_number: string; user_id: string } | null;
  order: { id: string; customer_name: string; phone: string | null } | null;
};

type PayoutRow = {
  id: string;
  chef_id: string;
  group_id: string;
  gross_amount: number;
  platform_fee: number;
  net_amount: number;
  paid_at: string;
  bkash_trx_id: string | null;
  notes: string | null;
};

function PayoutsTab({ adminId }: { adminId: string }) {
  const [delivered, setDelivered] = useState<DeliveredGroup[]>([]);
  const [payouts, setPayouts] = useState<PayoutRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [trxInput, setTrxInput] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const [g, p] = await Promise.all([
      supabase
        .from("order_groups")
        .select(
          "id, chef_id, subtotal, delivered_at, updated_at, order_id, chef:chefs(name, bkash_number, user_id), order:orders(id, customer_name, phone)",
        )
        .eq("status", "Delivered")
        .order("delivered_at", { ascending: false }),
      supabase.from("chef_payouts").select("*").order("paid_at", { ascending: false }),
    ]);
    if (g.error) toast.error(g.error.message);
    else setDelivered((g.data ?? []) as unknown as DeliveredGroup[]);
    if (p.error) toast.error(p.error.message);
    else setPayouts((p.data ?? []) as PayoutRow[]);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const paidGroupIds = new Set(payouts.map((p) => p.group_id));
  const unpaid = delivered.filter((d) => !paidGroupIds.has(d.id));

  // Aggregate owed per chef
  const owedByChef = new Map<
    string,
    { chefName: string; bkash: string; gross: number; fee: number; net: number; count: number }
  >();
  for (const g of unpaid) {
    const fee = Math.round((g.subtotal * PLATFORM_FEE_PCT) / 100);
    const net = g.subtotal - fee;
    const cur = owedByChef.get(g.chef_id) ?? {
      chefName: g.chef?.name ?? "—",
      bkash: g.chef?.bkash_number ?? "—",
      gross: 0,
      fee: 0,
      net: 0,
      count: 0,
    };
    cur.gross += g.subtotal;
    cur.fee += fee;
    cur.net += net;
    cur.count += 1;
    owedByChef.set(g.chef_id, cur);
  }

  const markPaid = async (g: DeliveredGroup) => {
    const fee = Math.round((g.subtotal * PLATFORM_FEE_PCT) / 100);
    const net = g.subtotal - fee;
    setBusy(g.id);
    const { error } = await supabase.from("chef_payouts").insert({
      chef_id: g.chef_id,
      group_id: g.id,
      gross_amount: g.subtotal,
      platform_fee: fee,
      net_amount: net,
      paid_by: adminId,
      bkash_trx_id: trxInput[g.id]?.trim() || null,
    });
    setBusy(null);
    if (error) toast.error(error.message);
    else {
      toast.success(`Marked paid: ৳${net} → ${g.chef?.name}`);
      if (g.chef?.user_id) {
        notifyChefPayoutPaid({
          data: { chef_user_ids: [g.chef.user_id], net_amount: net, order_count: 1 },
        }).catch(() => {});
      }
      load();
    }
  };

  const markAllForChef = async (chefId: string) => {
    const groups = unpaid.filter((g) => g.chef_id === chefId);
    if (groups.length === 0) return;
    if (!confirm(`Mark all ${groups.length} delivered orders for this chef as paid?`)) return;
    setBusy(`chef-${chefId}`);
    const rows = groups.map((g) => {
      const fee = Math.round((g.subtotal * PLATFORM_FEE_PCT) / 100);
      return {
        chef_id: g.chef_id,
        group_id: g.id,
        gross_amount: g.subtotal,
        platform_fee: fee,
        net_amount: g.subtotal - fee,
        paid_by: adminId,
      };
    });
    const { error } = await supabase.from("chef_payouts").insert(rows);
    setBusy(null);
    if (error) toast.error(error.message);
    else {
      toast.success(`Paid ${groups.length} orders`);
      const userId = groups[0]?.chef?.user_id;
      const totalNet = rows.reduce((s, r) => s + r.net_amount, 0);
      if (userId) {
        notifyChefPayoutPaid({
          data: { chef_user_ids: [userId], net_amount: totalNet, order_count: groups.length },
        }).catch(() => {});
      }
      load();
    }
  };

  if (loading) return <Loading />;

  const totalOwed = Array.from(owedByChef.values()).reduce((s, v) => s + v.net, 0);
  const totalPaidLifetime = payouts.reduce((s, p) => s + p.net_amount, 0);

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">Owed to chefs</div>
          <div className="text-2xl font-bold">৳{totalOwed}</div>
          <div className="text-xs text-muted-foreground mt-1">{unpaid.length} unpaid orders</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">Paid out (all time)</div>
          <div className="text-2xl font-bold">৳{totalPaidLifetime}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">Commission from chefs</div>
          <div className="text-2xl font-bold text-primary">৳0</div>
          <div className="text-xs text-muted-foreground mt-1">We don't charge chefs.</div>
        </Card>
      </div>

      {/* Owed per chef */}
      <Card className="p-0 overflow-hidden overflow-x-auto">
        <div className="p-4 border-b">
          <h3 className="font-semibold">Owed to each chef (per delivered order)</h3>
          <p className="text-xs text-muted-foreground">
            Customers pay you directly via bKash. Use this table to track per-order payouts you push to chefs.
            Most chefs will use the "Withdraw" button on their dashboard — see requests below.
          </p>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Chef</TableHead>
              <TableHead>bKash</TableHead>
              <TableHead>Orders</TableHead>
              <TableHead>Net to send</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {owedByChef.size === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                  Nothing owed right now. 🎉
                </TableCell>
              </TableRow>
            )}
            {Array.from(owedByChef.entries()).map(([chefId, v]) => (
              <TableRow key={chefId}>
                <TableCell className="font-medium">{v.chefName}</TableCell>
                <TableCell className="font-mono text-xs">{v.bkash}</TableCell>
                <TableCell>{v.count}</TableCell>
                <TableCell className="font-bold">৳{v.net}</TableCell>
                <TableCell className="text-right">
                  <Button
                    size="sm"
                    onClick={() => markAllForChef(chefId)}
                    disabled={busy === `chef-${chefId}`}
                  >
                    Mark all paid
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      {/* Unpaid order detail */}
      <Card className="p-0 overflow-hidden overflow-x-auto">
        <div className="p-4 border-b">
          <h3 className="font-semibold">Unpaid delivered orders ({unpaid.length})</h3>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Delivered</TableHead>
              <TableHead>Chef</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Net to chef</TableHead>
              <TableHead>bKash TrxID (optional)</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {unpaid.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                  All caught up.
                </TableCell>
              </TableRow>
            )}
            {unpaid.map((g) => {
              const fee = Math.round((g.subtotal * PLATFORM_FEE_PCT) / 100);
              const net = g.subtotal - fee;
              return (
                <TableRow key={g.id}>
                  <TableCell className="text-xs">
                    {g.delivered_at ? new Date(g.delivered_at).toLocaleString() : "—"}
                  </TableCell>
                  <TableCell>{g.chef?.name ?? "—"}</TableCell>
                  <TableCell className="text-xs">
                    {g.order?.customer_name ?? "—"}
                    {g.order?.phone && (
                      <div className="text-muted-foreground font-mono">{g.order.phone}</div>
                    )}
                  </TableCell>
                  <TableCell className="font-bold">৳{net}</TableCell>
                  <TableCell>
                    <Input
                      placeholder="TXN12ABC…"
                      value={trxInput[g.id] ?? ""}
                      onChange={(e) =>
                        setTrxInput((p) => ({ ...p, [g.id]: e.target.value }))
                      }
                      className="h-8 text-xs"
                    />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" onClick={() => markPaid(g)} disabled={busy === g.id}>
                      Mark paid
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>

      {/* Payout history */}
      <Card className="p-0 overflow-hidden overflow-x-auto">
        <div className="p-4 border-b">
          <h3 className="font-semibold">Recent payouts</h3>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Paid at</TableHead>
              <TableHead>Net</TableHead>
              <TableHead>TrxID</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payouts.slice(0, 20).map((p) => (
              <TableRow key={p.id}>
                <TableCell className="text-xs">{new Date(p.paid_at).toLocaleString()}</TableCell>
                <TableCell className="font-bold">৳{p.net_amount}</TableCell>
                <TableCell className="font-mono text-xs">{p.bkash_trx_id ?? "—"}</TableCell>
              </TableRow>
            ))}
            {payouts.length === 0 && (
              <TableRow>
                <TableCell colSpan={3} className="text-center text-muted-foreground py-6">
                  No payouts recorded yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      <ChefPayoutsCard adminId={adminId} />
    </div>
  );
}

/* ---------------- Riders ---------------- */
type RiderAdmin = {
  id: string;
  user_id: string;
  name: string;
  phone: string;
  vehicle: string;
  bike_type: string | null;
  nid_number: string | null;
  zone: string | null;
  is_online: boolean;
  rating: number;
  deliveries_done: number;
  gear_fund_collected: number;
  gear_unlocked: boolean;
  tier: string | null;
  verified: boolean;
  nid_front_url: string | null;
  nid_back_url: string | null;
  selfie_url: string | null;
  created_at: string;
};

function RidersTab() {
  const { user } = useAuth();
  const [riders, setRiders] = useState<RiderAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("");
  const [docs, setDocs] = useState<RiderAdmin | null>(null);

  const verify = async (id: string, verified: boolean) => {
    const { error } = await supabase
      .from("riders")
      .update({ verified, verified_at: verified ? new Date().toISOString() : null })
      .eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success(verified ? "Rider verified" : "Verification revoked");
      load();
    }
  };

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("riders")
      .select("*")
      .order("is_online", { ascending: false })
      .order("deliveries_done", { ascending: false });
    setRiders((data ?? []) as RiderAdmin[]);
    setLoading(false);
  };

  useEffect(() => {
    load();
    const ch = supabase
      .channel("admin-riders")
      .on("postgres_changes", { event: "*", schema: "public", table: "riders" }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, []);

  if (loading) return <div className="text-center text-muted-foreground py-10">Loading riders…</div>;

  const zones = Array.from(new Set(riders.map((r) => r.zone).filter(Boolean))) as string[];
  const visible = filter ? riders.filter((r) => r.zone === filter) : riders;
  const onlineCount = visible.filter((r) => r.is_online).length;

  return (
    <div className="space-y-4">
      <LiveRiderMap />
      {user && <RiderPayoutsCard adminId={user.id} />}
      <UnassignedJobsCard />
      <ActiveDeliveriesCard />

      <div className="flex items-center gap-2 flex-wrap">
        <button
          onClick={() => setFilter("")}
          className={`text-xs font-bold px-3 py-1.5 rounded-full border ${filter === "" ? "bg-cocoa text-cream border-cocoa" : "bg-background border-border"}`}
        >
          All ({riders.length})
        </button>
        {zones.map((z) => (
          <button
            key={z}
            onClick={() => setFilter(z)}
            className={`text-xs font-bold px-3 py-1.5 rounded-full border ${filter === z ? "bg-cocoa text-cream border-cocoa" : "bg-background border-border"}`}
          >
            {z} ({riders.filter((r) => r.zone === z).length})
          </button>
        ))}
        <span className="ml-auto text-xs text-muted-foreground">
          <span className="inline-block w-2 h-2 rounded-full bg-leaf mr-1.5 align-middle" />
          {onlineCount} online now
        </span>
      </div>

      <Card className="p-0 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Rider</TableHead>
              <TableHead>Zone</TableHead>
              <TableHead>Tier</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Drops</TableHead>
              <TableHead className="text-right">Rating</TableHead>
              <TableHead>Gear</TableHead>
              <TableHead>NID</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((r) => (
              <TableRow key={r.id}>
                <TableCell>
                  <div className="font-bold text-cocoa">{r.name}</div>
                  <div className="text-xs text-muted-foreground">{r.phone} · {r.bike_type ?? r.vehicle}</div>
                </TableCell>
                <TableCell className="text-xs font-semibold">{r.zone ?? "—"}</TableCell>
                <TableCell>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cream border border-border">
                    {r.tier ?? "Bronze"}
                  </span>
                </TableCell>
                <TableCell>
                  <Badge variant={r.is_online ? "default" : "outline"} className={r.is_online ? "bg-leaf text-cream" : ""}>
                    {r.is_online ? "Online" : "Offline"}
                  </Badge>
                </TableCell>
                <TableCell className="text-right font-bold">{r.deliveries_done}</TableCell>
                <TableCell className="text-right">{Number(r.rating).toFixed(1)}★</TableCell>
                <TableCell className="text-xs">
                  {r.gear_unlocked ? (
                    <span className="text-leaf font-bold">Unlocked</span>
                  ) : (
                    <span className="text-muted-foreground">৳{r.gear_fund_collected}/300</span>
                  )}
                </TableCell>
                <TableCell className="font-mono text-[10px]">
                  <div>{r.nid_number ?? "—"}</div>
                  {r.verified ? (
                    <span className="text-[9px] font-bold text-leaf">VERIFIED</span>
                  ) : r.nid_front_url || r.nid_back_url || r.selfie_url ? (
                    <button
                      onClick={() => setDocs(r)}
                      className="text-[9px] font-bold text-mango underline"
                    >
                      Review docs
                    </button>
                  ) : (
                    <span className="text-[9px] text-muted-foreground">No docs</span>
                  )}
                </TableCell>
                <TableCell className="space-x-1 whitespace-nowrap">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      await supabase.from("riders").update({ is_online: !r.is_online }).eq("id", r.id);
                      load();
                    }}
                  >
                    {r.is_online ? "Offline" : "Online"}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {visible.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="text-center text-muted-foreground py-8">
                  No riders yet in this zone.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      {docs && (
        <RiderDocsModal docs={docs} onClose={() => setDocs(null)} onVerify={verify} />
      )}
    </div>
  );
}

type UnassignedRow = {
  id: string;
  status: string;
  offer_round: number;
  offer_expires_at: string | null;
  offered_to: string[];
  chef: { name: string; area: string | null } | null;
  order: { customer_name: string; address_area: string | null } | null;
};

function UnassignedJobsCard() {
  const [jobs, setJobs] = useState<UnassignedRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const { data } = await supabase
      .from("order_groups")
      .select("id, status, offer_round, offer_expires_at, offered_to, chef:chefs(name, area), order:orders(customer_name, address_area)")
      .is("rider_id", null)
      .eq("status", "Cooking")
      .order("offer_round", { ascending: false });
    setJobs((data ?? []) as unknown as UnassignedRow[]);
    setLoading(false);
  };

  useEffect(() => {
    load();
    const ch = supabase
      .channel("admin-unassigned")
      .on("postgres_changes", { event: "*", schema: "public", table: "order_groups" }, () => load())
      .subscribe();
    const t = setInterval(load, 15_000);
    return () => {
      supabase.removeChannel(ch);
      clearInterval(t);
    };
  }, []);

  if (loading) return null;

  const stuck = jobs.filter((j) => j.offer_round >= 99 || (j.offer_expires_at && new Date(j.offer_expires_at) < new Date()));
  const active = jobs.filter((j) => !stuck.includes(j));

  return (
    <Card className={`p-4 ${stuck.length > 0 ? "border-destructive bg-destructive/5" : ""}`}>
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold text-cocoa">
          {stuck.length > 0 ? `🚨 ${stuck.length} job${stuck.length > 1 ? "s" : ""} need attention` : "Live job assignment"}
        </h3>
        <span className="text-xs text-muted-foreground">{jobs.length} total awaiting rider</span>
      </div>
      {jobs.length === 0 ? (
        <div className="text-xs text-muted-foreground">All cooking jobs are claimed by riders. ✓</div>
      ) : (
        <div className="space-y-2">
          {[...stuck, ...active].map((j) => (
            <div key={j.id} className="flex items-center gap-2 text-xs bg-background border border-border rounded-lg px-3 py-2">
              <div className="flex-1 min-w-0">
                <div className="font-bold text-cocoa truncate">
                  {j.chef?.name ?? "?"} → {j.order?.customer_name ?? "?"}
                </div>
                <div className="text-muted-foreground truncate">
                  {j.chef?.area ?? "?"} → {j.order?.address_area ?? "?"} · Round {j.offer_round} · Offered to {j.offered_to.length}
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  try {
                    await adminReassignJob(j.id);
                    toast.success("Re-broadcasting to riders");
                  } catch (e) {
                    toast.error((e as Error).message);
                  }
                }}
              >
                Reassign
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={async () => {
                  try {
                    await broadcastJobToRiders(j.id, 3);
                    toast.success("Opened to all riders");
                  } catch (e) {
                    toast.error((e as Error).message);
                  }
                }}
              >
                Open globally
              </Button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}


/* ---------------- Active Deliveries (admin) ---------------- */
type ActiveDeliveryRow = {
  id: string;
  status: string;
  picked_up_at: string | null;
  created_at?: string;
  updated_at: string;
  chef: { name: string | null; area: string | null } | null;
  order: { customer_name: string | null; address_area: string | null } | null;
  rider: { name: string | null; phone: string | null } | null;
};

function ActiveDeliveriesCard() {
  const [rows, setRows] = useState<ActiveDeliveryRow[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const deleteDelivery = useServerFn(adminDeleteOrderGroupFn);

  const load = async () => {
    const { data } = await supabase
      .from("order_groups")
      .select(
        "id, status, picked_up_at, updated_at, chef:chefs(name, area), order:orders(customer_name, address_area), rider:riders(name, phone)",
      )
      .in("status", ["Placed", "Cooking", "On the way"])
      .order("updated_at", { ascending: false })
      .limit(50);
    setRows((data ?? []) as unknown as ActiveDeliveryRow[]);
  };

  useEffect(() => {
    load();
    const ch = supabase
      .channel("admin-active-deliveries")
      .on("postgres_changes", { event: "*", schema: "public", table: "order_groups" }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, []);

  const onDelete = async (id: string) => {
    if (!window.confirm("Permanently delete this delivery and all its data? This cannot be undone.")) return;
    setBusy(id);
    try {
      await deleteDelivery({ data: { groupId: id } });
      toast.success("Delivery wiped");
      setRows((prev) => prev.filter((r) => r.id !== id));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold text-cocoa">Active deliveries ({rows.length})</h3>
        <span className="text-xs text-muted-foreground">Placed / Cooking / On the way</span>
      </div>
      {rows.length === 0 ? (
        <div className="text-xs text-muted-foreground">No active deliveries right now.</div>
      ) : (
        <div className="space-y-2">
          {rows.map((r) => (
            <div key={r.id} className="flex items-center gap-2 text-xs bg-background border border-border rounded-lg px-3 py-2">
              <Badge
                variant="outline"
                className={
                  r.status === "On the way"
                    ? "bg-leaf/10 text-leaf border-leaf/30"
                    : r.status === "Cooking"
                    ? "bg-mango/10 text-mango border-mango/30"
                    : ""
                }
              >
                {r.status}
              </Badge>
              <div className="flex-1 min-w-0">
                <div className="font-bold text-cocoa truncate">
                  {r.chef?.name ?? "?"} → {r.order?.customer_name ?? "?"}
                </div>
                <div className="text-muted-foreground truncate">
                  {r.chef?.area ?? "?"} → {r.order?.address_area ?? "?"} · Rider: {r.rider?.name ?? "unassigned"}
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="text-destructive border-destructive/40 hover:bg-destructive/10"
                disabled={busy === r.id}
                onClick={() => onDelete(r.id)}
              >
                <Trash2 className="w-3.5 h-3.5 mr-1" />
                {busy === r.id ? "…" : "Delete"}
              </Button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}


/* ---------------- Broadcast ---------------- */
function BroadcastTab() {
  const [title, setTitle] = useState("Are you hungry for some GhorerKhabar?");
  const [body, setBody] = useState("Tap to explore today's home-cooked meals 🍛");
  const [url, setUrl] = useState("/");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{
    sent: number;
    failed: number;
    saved?: number;
    subscribers?: number;
  } | null>(null);
  const [subCount, setSubCount] = useState<number | null>(null);
  const [subscribers, setSubscribers] = useState<
    { user_id: string; display_name: string | null; phone: string | null; devices: number }[]
  >([]);
  const [showList, setShowList] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, count } = await supabase
        .from("push_subscriptions")
        .select("user_id", { count: "exact" });
      if (cancelled) return;
      setSubCount(count ?? 0);

      const counts = new Map<string, number>();
      for (const r of (data ?? []) as { user_id: string }[]) {
        if (!r.user_id) continue;
        counts.set(r.user_id, (counts.get(r.user_id) ?? 0) + 1);
      }
      const ids = Array.from(counts.keys());
      if (ids.length === 0) {
        setSubscribers([]);
        return;
      }
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, display_name, phone")
        .in("id", ids);
      if (cancelled) return;
      const profMap = new Map<string, { display_name: string | null; phone: string | null }>();
      for (const p of (profs ?? []) as { id: string; display_name: string | null; phone: string | null }[]) {
        profMap.set(p.id, { display_name: p.display_name, phone: p.phone });
      }
      const list = ids.map((uid) => ({
        user_id: uid,
        display_name: profMap.get(uid)?.display_name ?? null,
        phone: profMap.get(uid)?.phone ?? null,
        devices: counts.get(uid) ?? 0,
      }));
      list.sort((a, b) =>
        (a.display_name ?? "zzz").localeCompare(b.display_name ?? "zzz", undefined, { sensitivity: "base" }),
      );
      setSubscribers(list);
    })();
    return () => {
      cancelled = true;
    };
  }, [result]);

  const send = async () => {
    if (!title.trim()) return toast.error("Title is required");
    setSending(true);
    setResult(null);
    try {
      const res = await sendPushToUsers({
        data: { to_all: true, title, body, url, also_save: true },
      });
      setResult(res);
      toast.success(
        `Saved for ${res.saved ?? 0} user${res.saved === 1 ? "" : "s"}; sent to ${res.sent} device${res.sent === 1 ? "" : "s"}`,
      );
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to send broadcast");
    } finally {
      setSending(false);
    }
  };

  return (
    <Card className="p-5 max-w-2xl">
      <div className="flex items-center gap-2 mb-4">
        <Send className="w-5 h-5 text-primary" />
        <h2 className="font-bold text-lg">Broadcast push notification</h2>
      </div>
      <p className="text-sm text-muted-foreground mb-2">
        Sends a push to every user who has enabled notifications, and also saves it as an in-app notification.
      </p>
      <div className="mb-4 flex items-center gap-2 flex-wrap">
        <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold ${
          subCount === 0 ? "bg-destructive/10 text-destructive" : "bg-leaf/10 text-leaf"
        }`}>
          {subCount === null ? "Loading subscribers…" : `${subCount} device${subCount === 1 ? "" : "s"} subscribed`}
        </div>
        {subscribers.length > 0 && (
          <button
            type="button"
            onClick={() => setShowList((v) => !v)}
            className="text-xs font-semibold text-primary underline-offset-2 hover:underline"
          >
            {showList ? "Hide" : `View ${subscribers.length} user${subscribers.length === 1 ? "" : "s"}`}
          </button>
        )}
      </div>
      {showList && subscribers.length > 0 && (
        <div className="mb-4 border border-border rounded-xl overflow-hidden bg-background/60">
          <div className="max-h-64 overflow-y-auto divide-y divide-border">
            {subscribers.map((s) => (
              <div key={s.user_id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <div className="min-w-0">
                  <div className="font-semibold text-foreground truncate">
                    {s.display_name || <span className="italic text-muted-foreground">No name</span>}
                  </div>
                  {s.phone && <div className="text-xs text-muted-foreground truncate">{s.phone}</div>}
                </div>
                <div className="text-xs text-muted-foreground shrink-0">
                  {s.devices} device{s.devices === 1 ? "" : "s"}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {subCount === 0 && (
        <p className="text-xs text-muted-foreground mb-4">
          No users have enabled push notifications yet. Ask them to tap "Yes, notify me" on the prompt or use the bell icon in the account menu, then try again.
        </p>
      )}
      <div className="space-y-3">
        <div>
          <label className="text-xs font-semibold text-muted-foreground">Title</label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
        </div>
        <div>
          <label className="text-xs font-semibold text-muted-foreground">Body</label>
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={400} rows={3} />
        </div>
        <div>
          <label className="text-xs font-semibold text-muted-foreground">Open URL on tap</label>
          <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="/" />
        </div>
        <Button onClick={send} disabled={sending} className="w-full sm:w-auto">
          {sending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
          Send to all users
        </Button>
        {result && (
          <p className="text-sm text-muted-foreground">
            Saved to {result.saved ?? 0} notification inbox(es). Delivered to {result.sent} of{" "}
            {result.subscribers ?? subCount ?? 0} subscribed device(s); {result.failed} failed.
          </p>
        )}
      </div>
    </Card>
  );
}

function RiderDocsModal({
  docs,
  onClose,
  onVerify,
}: {
  docs: RiderAdmin;
  onClose: () => void;
  onVerify: (id: string, verified: boolean) => void;
}) {
  const [urls, setUrls] = useState<{ label: string; url: string | null }[]>([
    { label: "NID front", url: null },
    { label: "NID back", url: null },
    { label: "Selfie", url: null },
  ]);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const items = [
        { label: "NID front", path: docs.nid_front_url },
        { label: "NID back", path: docs.nid_back_url },
        { label: "Selfie", path: docs.selfie_url },
      ];
      const resolved = await Promise.all(
        items.map(async (it) => {
          if (!it.path) return { label: it.label, url: null };
          const { data } = await supabase.storage.from("rider-docs").createSignedUrl(it.path, 600);
          return { label: it.label, url: data?.signedUrl ?? null };
        }),
      );
      if (!cancelled) setUrls(resolved);
    })();
    return () => { cancelled = true; };
  }, [docs]);
  return (
    <div className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-4" onClick={onClose}>
      <Card className="max-w-2xl w-full p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="font-bold text-lg">{docs.name} · documents</h3>
            <p className="text-xs text-muted-foreground">NID: {docs.nid_number ?? "—"}</p>
          </div>
          <Button size="sm" variant="outline" onClick={onClose}>Close</Button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {urls.map((d) => (
            <div key={d.label}>
              <div className="text-xs font-bold mb-1">{d.label}</div>
              {d.url ? (
                <a href={d.url} target="_blank" rel="noreferrer">
                  <img src={d.url} alt={d.label} className="w-full h-40 object-cover rounded-lg border" />
                </a>
              ) : (
                <div className="h-40 grid place-items-center rounded-lg border border-dashed text-xs text-muted-foreground">
                  Not uploaded
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="flex gap-2 justify-end mt-4">
          {docs.verified ? (
            <Button variant="outline" onClick={() => { onVerify(docs.id, false); onClose(); }}>
              Revoke verification
            </Button>
          ) : (
            <Button onClick={() => { onVerify(docs.id, true); onClose(); }}>
              Approve & verify
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
