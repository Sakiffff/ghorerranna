import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useIsAdmin } from "@/lib/data";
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
import { ShieldCheck, Loader2, ArrowLeft } from "lucide-react";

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
    return (
      <div className="min-h-screen grid place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen grid place-items-center p-6 text-center">
        <Card className="p-8 max-w-md">
          <h1 className="text-2xl font-bold mb-2">Sign in required</h1>
          <p className="text-muted-foreground mb-4">You must sign in to access the admin panel.</p>
          <Link to="/auth">
            <Button>Sign in</Button>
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
          <Link to="/">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" /> Back to app
            </Button>
          </Link>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4">
        <Tabs defaultValue="payouts">
          <TabsList className="grid grid-cols-5 w-full max-w-3xl">
            <TabsTrigger value="payouts">Payouts</TabsTrigger>
            <TabsTrigger value="chefs">Chefs</TabsTrigger>
            <TabsTrigger value="dishes">Dishes</TabsTrigger>
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="disputes">Disputes</TabsTrigger>
          </TabsList>

          <TabsContent value="payouts" className="mt-4">
            <PayoutsTab adminId={user.id} />
          </TabsContent>
          <TabsContent value="chefs" className="mt-4">
            <ChefsTab />
          </TabsContent>
          <TabsContent value="dishes" className="mt-4">
            <DishesTab />
          </TabsContent>
          <TabsContent value="users" className="mt-4">
            <UsersTab />
          </TabsContent>
          <TabsContent value="disputes" className="mt-4">
            <DisputesTab />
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
    <Card className="p-0 overflow-hidden">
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
      <Card className="p-0 overflow-hidden">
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
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");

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
      <Card className="p-0 overflow-hidden">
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
                    {isAdmin ? (
                      <Button size="sm" variant="outline" onClick={() => revokeAdmin(p.id)}>
                        Revoke admin
                      </Button>
                    ) : (
                      <Button size="sm" onClick={() => grantAdmin(p.id)}>
                        Make admin
                      </Button>
                    )}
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
