import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Trash2, Upload, ChefHat, ShoppingBag } from "lucide-react";

type Avatar = {
  id: string;
  image_url: string;
  label: string;
  min_orders: number;
  requires_chef: boolean;
  active: boolean;
};

export function AdminAvatars() {
  const { user } = useAuth();
  const [items, setItems] = useState<Avatar[]>([]);
  const [loading, setLoading] = useState(true);
  const [label, setLabel] = useState("");
  const [minOrders, setMinOrders] = useState(0);
  const [requiresChef, setRequiresChef] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("custom_avatars")
      .select("*")
      .order("created_at", { ascending: false });
    setItems((data as Avatar[]) ?? []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const onUpload = async () => {
    if (!file || !user) { toast.error("Pick an image first"); return; }
    if (!label.trim()) { toast.error("Add a label"); return; }
    setUploading(true);
    try {
      const ext = file.name.split(".").pop() || "png";
      const path = `custom-avatars/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("chef-photos").upload(path, file, { upsert: false, contentType: file.type });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from("chef-photos").getPublicUrl(path);
      const { error } = await supabase.from("custom_avatars").insert({
        image_url: pub.publicUrl,
        label: label.trim(),
        min_orders: Math.max(0, Math.floor(minOrders)),
        requires_chef: requiresChef,
        created_by: user.id,
      });
      if (error) throw error;
      toast.success("Avatar added");
      setFile(null); setLabel(""); setMinOrders(0); setRequiresChef(false);
      (document.getElementById("avatar-file-input") as HTMLInputElement | null)?.value && ((document.getElementById("avatar-file-input") as HTMLInputElement).value = "");
      await load();
    } catch (e: any) {
      toast.error(e?.message ?? "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const toggleActive = async (a: Avatar) => {
    const { error } = await supabase.from("custom_avatars").update({ active: !a.active }).eq("id", a.id);
    if (error) { toast.error(error.message); return; }
    load();
  };

  const remove = async (a: Avatar) => {
    if (!confirm(`Delete avatar "${a.label}"?`)) return;
    const { error } = await supabase.from("custom_avatars").delete().eq("id", a.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Deleted");
    load();
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border bg-card p-4 space-y-3">
        <h3 className="font-bold">Add new avatar</h3>
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="avatar-file-input">Image</Label>
            <Input id="avatar-file-input" type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="avatar-label">Label</Label>
            <Input id="avatar-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Gold Foodie" maxLength={40} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="avatar-min-orders">Orders required to unlock</Label>
            <Input id="avatar-min-orders" type="number" min={0} value={minOrders} onChange={(e) => setMinOrders(Number(e.target.value) || 0)} />
          </div>
          <div className="flex items-end gap-3 pb-1">
            <Switch id="avatar-chef" checked={requiresChef} onCheckedChange={setRequiresChef} />
            <Label htmlFor="avatar-chef" className="cursor-pointer">Only visible to chefs</Label>
          </div>
        </div>
        <Button onClick={onUpload} disabled={uploading || !file}>
          <Upload className="w-4 h-4 mr-2" /> {uploading ? "Uploading..." : "Add avatar"}
        </Button>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold">Existing avatars ({items.length})</h3>
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground">No custom avatars yet.</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {items.map((a) => (
              <div key={a.id} className={`rounded-xl border bg-card p-3 flex gap-3 ${a.active ? "" : "opacity-60"}`}>
                <img src={a.image_url} alt={a.label} className="w-16 h-16 rounded-full object-cover border" />
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm truncate">{a.label}</div>
                  <div className="flex flex-wrap gap-1.5 mt-1 text-[11px]">
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-muted">
                      <ShoppingBag className="w-3 h-3" /> {a.min_orders} orders
                    </span>
                    {a.requires_chef && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-mango/30 text-cocoa">
                        <ChefHat className="w-3 h-3" /> Chef only
                      </span>
                    )}
                    {!a.active && <span className="px-1.5 py-0.5 rounded bg-muted">Hidden</span>}
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <Switch checked={a.active} onCheckedChange={() => toggleActive(a)} />
                    <span className="text-[11px] text-muted-foreground">{a.active ? "Visible" : "Hidden"}</span>
                    <Button size="sm" variant="ghost" className="ml-auto h-7 px-2 text-destructive" onClick={() => remove(a)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
