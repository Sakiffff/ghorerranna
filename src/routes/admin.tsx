import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useIsAdmin } from "@/lib/data";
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
import { adminGetUserInfo } from "@/lib/admin-user-info.functions";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { adminDeleteOrderGroupFn } from "@/lib/admin-delete-delivery.functions";
import { AdminNotify } from "@/components/admin-notify";
import { AdminCatering } from "@/components/admin-catering";
import { notifyChefPayoutPaid } from "@/lib/notify.functions";
import { ChefPayoutsCard } from "@/components/chef-payouts-card";
import { NotificationsBell } from "@/components/notifications-bell";
import { AdminDeliveryPricing } from "@/components/admin-delivery-pricing";
import { AdminFinanceDashboard } from "@/components/admin-finance";
import { AdminReferrals } from "@/components/admin-referrals";
import { AdminAvatars } from "@/components/admin-avatars";
import { AdminDiscover } from "@/components/admin-discover";
import { AdminAnalytics } from "@/components/admin-analytics";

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
  order_id: string | null;
  customer_id: string;
  subject: string;
  description: string;
  status: string;
  admin_notes: string | null;
  admin_reply: string | null;
  admin_replied_at: string | null;
  contact_phone: string | null;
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

  const [cateringPending, setCateringPending] = useState(0);
  useEffect(() => {
    if (!isAdmin) return;
    let alive = true;
    async function load() {
      const { count } = await supabase
        .from("daily_meal_orders")
        .select("id", { count: "exact", head: true })
        .eq("payment_status", "submitted");
      if (alive) setCateringPending(count ?? 0);
    }
    load();
    const ch = supabase
      .channel("admin-catering-pending")
      .on("postgres_changes", { event: "*", schema: "public", table: "daily_meal_orders" }, load)
      .subscribe();
    return () => { alive = false; supabase.removeChannel(ch); };
  }, [isAdmin]);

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




  const tabs: { value: string; label: string; badge?: number }[] = [
    { value: "analytics", label: "Analytics" },
    { value: "finance", label: "Finance" },
    { value: "payouts", label: "Payouts" },
    { value: "chefs", label: "Chefs" },
    { value: "dishes", label: "Dishes" },
    { value: "users", label: "Users" },
    { value: "disputes", label: "Disputes" },
    { value: "pricing", label: "Pricing" },
    { value: "referrals", label: "Referrals" },
    { value: "notify", label: "Notify" },
    { value: "catering", label: "Catering", badge: cateringPending },
    { value: "discover", label: "Discover Chefs" },
    { value: "avatars", label: "Avatars" },
  ];

  return (
    <div className="min-h-screen bg-muted/30 admin-shell">
      <header className="sticky top-0 z-30 border-b bg-card/85 backdrop-blur supports-[backdrop-filter]:bg-card/70">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-primary/10 grid place-items-center">
              <ShieldCheck className="h-5 w-5 text-primary" />
            </div>
            <div className="leading-tight">
              <h1 className="text-lg font-bold">Admin</h1>
              <p className="text-[11px] text-muted-foreground">Ghorer Ranna controls</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <NotificationsBell />
            <Link to="/">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-4 w-4 mr-2" /> App
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4">
        <Tabs defaultValue="analytics">
          <div className="sticky top-[57px] z-20 -mx-4 px-4 py-2 bg-muted/40 backdrop-blur border-b mb-4">
            <div className="-mx-1 overflow-x-auto fancy-scroll pb-1">
              <TabsList className="inline-flex w-max sm:grid sm:grid-cols-12 sm:w-full sm:max-w-5xl h-10">
                {tabs.map((t) => (
                  <TabsTrigger key={t.value} value={t.value} className="text-sm font-medium relative">
                    {t.label}
                    {t.badge && t.badge > 0 ? (
                      <span className="ml-1.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-mango text-cocoa text-[10px] font-black">{t.badge}</span>
                    ) : null}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
          </div>

          <TabsContent value="analytics" className="mt-2">
            <SectionHeader title="Analytics" subtitle="Growth, money and service quality at a glance" />
            <AdminAnalytics />
          </TabsContent>
          <TabsContent value="finance" className="mt-2">
            <SectionHeader title="Finance" subtitle="Verify payments and review earnings" />
            <AdminFinanceDashboard />
          </TabsContent>
          <TabsContent value="payouts" className="mt-2">
            <SectionHeader title="Payouts" subtitle="Money owed and sent to chefs" />
            <PayoutsTab adminId={user.id} />
          </TabsContent>
          <TabsContent value="chefs" className="mt-2">
            <SectionHeader title="Chefs" subtitle="Approve, disable, and audit kitchens" />
            <ChefsTab />
          </TabsContent>
          <TabsContent value="dishes" className="mt-2">
            <SectionHeader title="Dishes" subtitle="Publish or hide dishes across the platform" />
            <DishesTab />
          </TabsContent>
          <TabsContent value="users" className="mt-2">
            <SectionHeader title="Users" subtitle="Roles and account management" />
            <UsersTab />
          </TabsContent>
          <TabsContent value="disputes" className="mt-2">
            <SectionHeader title="Disputes" subtitle="Customer complaints needing review" />
            <DisputesTab />
          </TabsContent>
          <TabsContent value="pricing" className="mt-2">
            <SectionHeader title="Delivery pricing" subtitle="Rider fares and bonuses" />
            <AdminDeliveryPricing />
          </TabsContent>
          <TabsContent value="referrals" className="mt-2">
            <SectionHeader title="Referrals" subtitle="Invite codes and rewards" />
            <AdminReferrals />
          </TabsContent>
          <TabsContent value="notify" className="mt-2">
            <SectionHeader title="Notifications" subtitle="Broadcast a push to users" />
            <AdminNotify />
          </TabsContent>
          <TabsContent value="catering" className="mt-2">
            <SectionHeader title="Catering & Meal Plans" subtitle="Review requests and active subscriptions" />
            <AdminCatering />
          </TabsContent>
          <TabsContent value="discover" className="mt-2">
            <SectionHeader title="Discover Chefs" subtitle="List neighbourhood kitchens and fulfil their orders manually" />
            <AdminDiscover />
          </TabsContent>
          <TabsContent value="avatars" className="mt-2">
            <SectionHeader title="Avatars" subtitle="Upload profile pictures and set unlock rules" />
            <AdminAvatars />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-4">
      <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
      {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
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
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [profileUserId, setProfileUserId] = useState<string | null>(null);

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

  const sendReply = async (id: string, current: string | null) => {
    const text = (replies[id] ?? current ?? "").trim();
    if (!text) return toast.error("Reply can't be empty");
    await updateDispute(id, {
      admin_reply: text,
      admin_replied_at: new Date().toISOString(),
      status: "in_review",
    });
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
                {d.order_id ? `Order ${d.order_id.slice(0, 8)}…` : "Contact message"} • {new Date(d.created_at).toLocaleString()}
              </p>
              <div className="mt-1 flex items-center gap-2 flex-wrap text-xs">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-6 px-2 text-[11px]"
                  onClick={() => setProfileUserId(d.customer_id)}
                >
                  View profile
                </Button>
                {d.contact_phone && (
                  <a
                    href={`tel:${d.contact_phone}`}
                    className="text-[11px] font-medium text-leaf underline"
                  >
                    📞 {d.contact_phone}
                  </a>
                )}
              </div>
            </div>
            <div className="flex gap-1 flex-wrap justify-end">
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
          <p className="text-sm mb-3 whitespace-pre-wrap">{d.description}</p>

          <div className="space-y-2 mb-3">
            <label className="text-xs font-medium text-muted-foreground">
              Reply to user {d.admin_replied_at ? `(last sent ${new Date(d.admin_replied_at).toLocaleString()})` : ""}
            </label>
            <Textarea
              defaultValue={d.admin_reply ?? ""}
              placeholder="Type a reply the user will see in their Contact us tab…"
              onChange={(e) => setReplies((p) => ({ ...p, [d.id]: e.target.value }))}
              rows={3}
            />
            <Button size="sm" onClick={() => sendReply(d.id, d.admin_reply)}>
              <Send className="w-3.5 h-3.5 mr-1" /> Send reply
            </Button>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">Internal notes</label>
            <Textarea
              defaultValue={d.admin_notes ?? ""}
              placeholder="Private notes (not shown to user)…"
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
      <UserProfileDialog userId={profileUserId} onClose={() => setProfileUserId(null)} />
    </div>
  );
}

function UserProfileDialog({ userId, onClose }: { userId: string | null; onClose: () => void }) {
  const [info, setInfo] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const getInfo = useServerFn(adminGetUserInfo);

  useEffect(() => {
    if (!userId) { setInfo(null); return; }
    setLoading(true);
    getInfo({ data: { userId } })
      .then((r: any) => setInfo(r))
      .catch((e: any) => toast.error(e?.message || "Could not load user"))
      .finally(() => setLoading(false));
  }, [userId, getInfo]);

  return (
    <Dialog open={!!userId} onOpenChange={(o: boolean) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>User profile</DialogTitle>
        </DialogHeader>
        {loading || !info ? (
          <div className="py-6 grid place-items-center"><Loader2 className="w-5 h-5 animate-spin" /></div>
        ) : (
          <div className="space-y-2 text-sm">
            <Row k="Name" v={info.profile?.display_name ?? "—"} />
            <Row k="Email" v={info.email ?? "—"} />
            <Row k="Phone (contact)" v={info.profile?.phone ?? info.phone_auth ?? "—"} />
            <Row k="Roles" v={(info.roles ?? []).join(", ") || "customer"} />
            <Row k="Joined" v={info.auth_created_at ? new Date(info.auth_created_at).toLocaleString() : "—"} />
            <Row k="Last sign-in" v={info.last_sign_in_at ? new Date(info.last_sign_in_at).toLocaleString() : "—"} />
            <Row k="Orders placed" v={String(info.order_count ?? 0)} />
            <Row k="Referral code" v={info.profile?.referral_code ?? "—"} />
            <Row k="User ID" v={userId!} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-border/60 pb-1.5">
      <span className="text-xs text-muted-foreground">{k}</span>
      <span className="text-xs font-medium text-cocoa text-right break-all">{v}</span>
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
// Commission: founding chefs always pay 0%. Everyone else uses admin_finance_config.commission_pct (default 15).
export function chefCommissionPct(
  chef: { founding_unlocked?: boolean | null } | null | undefined,
  defaultPct: number,
): number {
  if (chef?.founding_unlocked) return 0;
  return defaultPct;
}

export function splitForChef(subtotal: number, pct: number): { fee: number; net: number } {
  const fee = Math.round((subtotal * pct) / 100);
  return { fee, net: subtotal - fee };
}

type DeliveredGroup = {
  id: string;
  chef_id: string;
  subtotal: number;
  delivered_at: string | null;
  updated_at: string;
  order_id: string;
  chef: { name: string; bkash_number: string; user_id: string; founding_unlocked: boolean | null } | null;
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

type ChefLite = { id: string; name: string; founding_unlocked: boolean | null };

function PayoutsTab({ adminId }: { adminId: string }) {
  const [delivered, setDelivered] = useState<DeliveredGroup[]>([]);
  const [payouts, setPayouts] = useState<PayoutRow[]>([]);
  const [chefs, setChefs] = useState<ChefLite[]>([]);
  const [defaultPct, setDefaultPct] = useState<number>(15);
  const [loading, setLoading] = useState(true);
  const [trxInput, setTrxInput] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const [g, p, c, cfg] = await Promise.all([
      supabase
        .from("order_groups")
        .select(
          "id, chef_id, subtotal, delivered_at, updated_at, order_id, chef:chefs(name, bkash_number, user_id, founding_unlocked), order:orders(id, customer_name, phone)",
        )
        .eq("status", "Delivered")
        .order("delivered_at", { ascending: false }),
      supabase.from("chef_payouts").select("*").order("paid_at", { ascending: false }),
      supabase.from("chefs").select("id, name, founding_unlocked"),
      supabase.from("admin_finance_config").select("commission_pct").maybeSingle(),
    ]);
    if (g.error) toast.error(g.error.message);
    else setDelivered((g.data ?? []) as unknown as DeliveredGroup[]);
    if (p.error) toast.error(p.error.message);
    else setPayouts((p.data ?? []) as PayoutRow[]);
    if (!c.error) setChefs((c.data ?? []) as ChefLite[]);
    if (cfg.data?.commission_pct != null) setDefaultPct(Number(cfg.data.commission_pct));
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const paidGroupIds = new Set(payouts.map((p) => p.group_id));
  const unpaid = delivered.filter((d) => !paidGroupIds.has(d.id));
  const chefById = new Map(chefs.map((c) => [c.id, c]));

  // Aggregate owed per chef
  const owedByChef = new Map<
    string,
    { chefName: string; bkash: string; gross: number; fee: number; net: number; pct: number; count: number }
  >();
  for (const g of unpaid) {
    const pct = chefCommissionPct(g.chef ?? chefById.get(g.chef_id) ?? null, defaultPct);
    const { fee, net } = splitForChef(g.subtotal, pct);
    const cur = owedByChef.get(g.chef_id) ?? {
      chefName: g.chef?.name ?? "—",
      bkash: g.chef?.bkash_number ?? "—",
      gross: 0,
      fee: 0,
      net: 0,
      pct,
      count: 0,
    };
    cur.gross += g.subtotal;
    cur.fee += fee;
    cur.net += net;
    cur.count += 1;
    owedByChef.set(g.chef_id, cur);
  }

  // All-time earnings per chef (paid + unpaid delivered orders) — includes 0% commission chefs.
  const earningsByChef = new Map<
    string,
    {
      chefName: string;
      pct: number;
      gross: number;
      commissionKept: number;
      netToChef: number;
      paidNet: number;
      pendingNet: number;
      orders: number;
    }
  >();
  // Seed with every chef so 0-commission/no-pending chefs still appear
  for (const c of chefs) {
    earningsByChef.set(c.id, {
      chefName: c.name,
      pct: chefCommissionPct(c, defaultPct),
      gross: 0,
      commissionKept: 0,
      netToChef: 0,
      paidNet: 0,
      pendingNet: 0,
      orders: 0,
    });
  }
  for (const g of delivered) {
    const chefMeta = g.chef ?? chefById.get(g.chef_id) ?? null;
    const pct = chefCommissionPct(chefMeta, defaultPct);
    const { fee, net } = splitForChef(g.subtotal, pct);
    const row = earningsByChef.get(g.chef_id) ?? {
      chefName: g.chef?.name ?? "—",
      pct,
      gross: 0,
      commissionKept: 0,
      netToChef: 0,
      paidNet: 0,
      pendingNet: 0,
      orders: 0,
    };
    row.gross += g.subtotal;
    row.commissionKept += fee;
    row.netToChef += net;
    row.orders += 1;
    if (paidGroupIds.has(g.id)) row.paidNet += net;
    else row.pendingNet += net;
    earningsByChef.set(g.chef_id, row);
  }

  const markPaid = async (g: DeliveredGroup) => {
    const pct = chefCommissionPct(g.chef ?? chefById.get(g.chef_id) ?? null, defaultPct);
    const { fee, net } = splitForChef(g.subtotal, pct);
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
      const pct = chefCommissionPct(g.chef ?? chefById.get(g.chef_id) ?? null, defaultPct);
      const { fee, net } = splitForChef(g.subtotal, pct);
      return {
        chef_id: g.chef_id,
        group_id: g.id,
        gross_amount: g.subtotal,
        platform_fee: fee,
        net_amount: net,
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
  const totalCommissionLifetime = payouts.reduce((s, p) => s + (p.platform_fee ?? 0), 0)
    + Array.from(owedByChef.values()).reduce((s, v) => s + v.fee, 0);

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">Owed to chefs (pending)</div>
          <div className="text-2xl font-bold">৳{totalOwed}</div>
          <div className="text-xs text-muted-foreground mt-1">{unpaid.length} unpaid orders</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">Paid out (all time)</div>
          <div className="text-2xl font-bold">৳{totalPaidLifetime}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">Commission kept (all time)</div>
          <div className="text-2xl font-bold text-primary">৳{totalCommissionLifetime}</div>
          <div className="text-xs text-muted-foreground mt-1">Across paid + pending</div>
        </Card>
      </div>

      {/* Owed per chef */}
      <Card className="p-0 overflow-hidden overflow-x-auto">
        <div className="p-4 border-b">
          <h3 className="font-semibold">Pending payouts (per chef)</h3>
          <p className="text-xs text-muted-foreground">
            Gross is what customers paid for the food. We keep the commission %; send the chef the net via bKash.
          </p>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Chef</TableHead>
              <TableHead>bKash</TableHead>
              <TableHead>Orders</TableHead>
              <TableHead>Gross</TableHead>
              <TableHead>Commission %</TableHead>
              <TableHead>We keep</TableHead>
              <TableHead>Net to send</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {owedByChef.size === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                  Nothing owed right now. 🎉
                </TableCell>
              </TableRow>
            )}
            {Array.from(owedByChef.entries()).map(([chefId, v]) => (
              <TableRow key={chefId}>
                <TableCell className="font-medium">{v.chefName}</TableCell>
                <TableCell className="font-mono text-xs">{v.bkash}</TableCell>
                <TableCell>{v.count}</TableCell>
                <TableCell>৳{v.gross}</TableCell>
                <TableCell>{v.pct}%</TableCell>
                <TableCell className="text-primary font-semibold">৳{v.fee}</TableCell>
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

      {/* All-time earnings per chef */}
      <Card className="p-0 overflow-hidden overflow-x-auto">
        <div className="p-4 border-b">
          <h3 className="font-semibold">Earnings — all time (per chef)</h3>
          <p className="text-xs text-muted-foreground">
            Lifetime totals across every delivered order. Includes chefs on 0% commission.
          </p>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Chef</TableHead>
              <TableHead>Orders</TableHead>
              <TableHead>Gross</TableHead>
              <TableHead>Commission %</TableHead>
              <TableHead>We kept</TableHead>
              <TableHead>Paid to chef</TableHead>
              <TableHead>Still pending</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from(earningsByChef.entries())
              .sort((a, b) => b[1].gross - a[1].gross || a[1].chefName.localeCompare(b[1].chefName))
              .map(([chefId, v]) => (
                <TableRow key={chefId}>
                  <TableCell className="font-medium">{v.chefName}</TableCell>
                  <TableCell>{v.orders}</TableCell>
                  <TableCell>৳{v.gross}</TableCell>
                  <TableCell>{v.pct}%</TableCell>
                  <TableCell className="text-primary font-semibold">৳{v.commissionKept}</TableCell>
                  <TableCell className="font-bold">৳{v.paidNet}</TableCell>
                  <TableCell>৳{v.pendingNet}</TableCell>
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
              <TableHead>Gross</TableHead>
              <TableHead>%</TableHead>
              <TableHead>We keep</TableHead>
              <TableHead>Net to chef</TableHead>
              <TableHead>bKash TrxID (optional)</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {unpaid.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="text-center text-muted-foreground py-8">
                  All caught up.
                </TableCell>
              </TableRow>
            )}
            {unpaid.map((g) => {
              const pct = chefCommissionPct(g.chef ?? chefById.get(g.chef_id) ?? null, defaultPct);
              const { fee, net } = splitForChef(g.subtotal, pct);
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
                  <TableCell>৳{g.subtotal}</TableCell>
                  <TableCell>{pct}%</TableCell>
                  <TableCell className="text-primary font-semibold">৳{fee}</TableCell>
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
              <TableHead>Gross</TableHead>
              <TableHead>We kept</TableHead>
              <TableHead>Net</TableHead>
              <TableHead>TrxID</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payouts.slice(0, 20).map((p) => (
              <TableRow key={p.id}>
                <TableCell className="text-xs">{new Date(p.paid_at).toLocaleString()}</TableCell>
                <TableCell>৳{p.gross_amount}</TableCell>
                <TableCell className="text-primary font-semibold">৳{p.platform_fee}</TableCell>
                <TableCell className="font-bold">৳{p.net_amount}</TableCell>
                <TableCell className="font-mono text-xs">{p.bkash_trx_id ?? "—"}</TableCell>
              </TableRow>
            ))}
            {payouts.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground py-6">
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

