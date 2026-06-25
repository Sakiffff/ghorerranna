import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Loader2, Plus, Pencil, Trash2, ImagePlus, X } from "lucide-react";
import { uploadImage } from "@/lib/data";


type CateringItem = { id: string; chef_id: string; title: string; description: string | null; active: boolean };
export type PlanItem = { id: string; name: string; description?: string | null; photo_url?: string | null; source_dish_id?: string | null };
type MealPlan = { id: string; chef_id: string; title: string; description: string; price_total: number; duration_days: number; active: boolean; photo_url: string | null; cuisine: string | null; items: PlanItem[] };
type ChefDish = { id: string; name: string; description: string | null; photo_url: string | null; cuisine: string | null };


export function ChefCateringPlans({ chefId }: { chefId: string }) {
  const [tab, setTab] = useState<"catering" | "plans">("catering");
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 bg-cocoa/5 rounded-full p-1">
        <button
          onClick={() => setTab("catering")}
          className={`text-xs font-semibold py-2 rounded-full transition ${tab === "catering" ? "bg-turmeric text-cocoa shadow" : "text-cocoa/60"}`}
        >
          Catering & Bulk
        </button>
        <button
          onClick={() => setTab("plans")}
          className={`text-xs font-semibold py-2 rounded-full transition ${tab === "plans" ? "bg-turmeric text-cocoa shadow" : "text-cocoa/60"}`}
        >
          30 Day Planner
        </button>
      </div>
      {tab === "catering" ? <CateringItems chefId={chefId} /> : <MealPlans chefId={chefId} />}
    </div>
  );
}

/* ============== Catering items ============== */

function CateringItems({ chefId }: { chefId: string }) {
  const [items, setItems] = useState<CateringItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<CateringItem | null>(null);
  const [open, setOpen] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data } = await supabase.from("chef_catering_items").select("*").eq("chef_id", chefId).order("created_at", { ascending: false });
      if (active) { setItems((data ?? []) as CateringItem[]); setLoading(false); }
    })();
    return () => { active = false; };
  }, [chefId, reload]);

  function openNew() { setEditing(null); setOpen(true); }
  function openEdit(i: CateringItem) { setEditing(i); setOpen(true); }

  async function remove(id: string) {
    if (!confirm("Remove this item?")) return;
    const { error } = await supabase.from("chef_catering_items").delete().eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Removed"); setReload(x => x + 1); }
  }

  if (loading) return <div className="p-4"><Loader2 className="w-5 h-5 animate-spin" /></div>;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">Items you can prepare in bulk for events, offices, parties.</p>
        <Button size="sm" onClick={openNew} className="bg-cocoa text-cream hover:bg-cocoa/90">
          <Plus className="w-3 h-3 mr-1" /> Add Item
        </Button>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground p-4 text-center bg-cocoa/5 rounded-lg">No catering items yet. Add one to start.</p>
      ) : (
        <div className="grid gap-2">
          {items.map(i => (
            <article key={i.id} className="rounded-xl border border-cocoa/10 bg-card p-3 flex gap-3">
              <div className="flex-1 min-w-0">
                <h4 className="font-bold text-cocoa truncate">{i.title}</h4>
                {i.description && <p className="text-xs text-cocoa/70 mt-0.5 line-clamp-2">{i.description}</p>}
                {!i.active && <span className="text-[10px] uppercase font-bold text-cocoa/50 mt-1 inline-block">Hidden</span>}
              </div>
              <div className="flex flex-col gap-1">
                <button onClick={() => openEdit(i)} className="p-1.5 text-cocoa/60 hover:text-cocoa"><Pencil className="w-4 h-4" /></button>
                <button onClick={() => remove(i.id)} className="p-1.5 text-cocoa/60 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
              </div>
            </article>
          ))}
        </div>
      )}
      <CateringItemDialog open={open} onOpenChange={setOpen} chefId={chefId} initial={editing} onSaved={() => { setOpen(false); setReload(x => x + 1); }} />
    </div>
  );
}

function CateringItemDialog({ open, onOpenChange, chefId, initial, onSaved }: {
  open: boolean; onOpenChange: (v: boolean) => void; chefId: string; initial: CateringItem | null; onSaved: () => void;
}) {
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(initial?.title ?? "");
    setDesc(initial?.description ?? "");
    setActive(initial?.active ?? true);
  }, [open, initial]);

  async function save() {
    if (!title.trim()) { toast.error("Title required"); return; }
    setSaving(true);
    if (initial) {
      const { error } = await supabase.from("chef_catering_items").update({ title: title.trim(), description: desc.trim() || null, active }).eq("id", initial.id);
      setSaving(false);
      if (error) { toast.error(error.message); return; }
    } else {
      const { error } = await supabase.from("chef_catering_items").insert({ chef_id: chefId, title: title.trim(), description: desc.trim() || null, active });
      setSaving(false);
      if (error) { toast.error(error.message); return; }
    }
    toast.success("Saved");
    onSaved();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>{initial ? "Edit Item" : "Add Catering Item"}</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div>
            <Label className="text-xs">Item title</Label>
            <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Chicken Biryani" />
          </div>
          <div>
            <Label className="text-xs">Description (optional)</Label>
            <Textarea rows={3} value={desc} onChange={e => setDesc(e.target.value)} placeholder="What's included, portion details, etc." />
          </div>
          <div className="flex items-center justify-between rounded-md border border-cocoa/10 p-3">
            <span className="text-sm font-semibold">Visible to customers</span>
            <Switch checked={active} onCheckedChange={setActive} />
          </div>
          <Button disabled={saving} onClick={save} className="bg-cocoa text-cream hover:bg-cocoa/90">
            {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}{initial ? "Save" : "Add Item"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ============== 30 Day Meal Plans ============== */

function MealPlans({ chefId }: { chefId: string }) {
  const [plans, setPlans] = useState<MealPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<MealPlan | null>(null);
  const [open, setOpen] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data } = await supabase.from("chef_meal_plans").select("*").eq("chef_id", chefId).order("created_at", { ascending: false });
      if (active) { setPlans(((data ?? []) as unknown[]).map((r) => ({ ...(r as MealPlan), items: Array.isArray((r as MealPlan).items) ? (r as MealPlan).items : [] }))); setLoading(false); }
    })();
    return () => { active = false; };
  }, [chefId, reload]);

  function openNew() { setEditing(null); setOpen(true); }
  function openEdit(p: MealPlan) { setEditing(p); setOpen(true); }

  async function remove(id: string) {
    if (!confirm("Remove this plan?")) return;
    const { error } = await supabase.from("chef_meal_plans").delete().eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Removed"); setReload(x => x + 1); }
  }

  if (loading) return <div className="p-4"><Loader2 className="w-5 h-5 animate-spin" /></div>;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">30 day meal plans you offer. Set one price for 30 days and describe what's included.</p>
        <Button size="sm" onClick={openNew} className="bg-cocoa text-cream hover:bg-cocoa/90">
          <Plus className="w-3 h-3 mr-1" /> Add Plan
        </Button>
      </div>
      {plans.length === 0 ? (
        <p className="text-sm text-muted-foreground p-4 text-center bg-cocoa/5 rounded-lg">No plans yet. Create your first 30 day plan.</p>
      ) : (
        <div className="grid gap-2">
          {plans.map(p => (
            <article key={p.id} className="rounded-xl border border-cocoa/10 bg-card p-3 flex gap-3">
              {p.photo_url && (
                <img src={p.photo_url} alt="" className="w-16 h-16 rounded-lg object-cover shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <div className="flex justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="font-bold text-cocoa truncate">{p.title}</h4>
                    <p className="text-xs text-cocoa/60">৳{p.price_total.toLocaleString()} · {p.duration_days} days{p.cuisine ? ` · ${p.cuisine}` : ""}</p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button onClick={() => openEdit(p)} className="p-1.5 text-cocoa/60 hover:text-cocoa"><Pencil className="w-4 h-4" /></button>
                    <button onClick={() => remove(p.id)} className="p-1.5 text-cocoa/60 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>
                {p.items?.length > 0 && (
                  <p className="text-[11px] text-cocoa/60 mt-1">{p.items.length} item{p.items.length === 1 ? "" : "s"} included</p>
                )}
                {!p.active && <span className="text-[10px] uppercase font-bold text-cocoa/50 mt-1 inline-block">Hidden</span>}
              </div>
            </article>
          ))}
        </div>
      )}

      <MealPlanDialog open={open} onOpenChange={setOpen} chefId={chefId} initial={editing} onSaved={() => { setOpen(false); setReload(x => x + 1); }} />
    </div>
  );
}

function MealPlanDialog({ open, onOpenChange, chefId, initial, onSaved }: {
  open: boolean; onOpenChange: (v: boolean) => void; chefId: string; initial: MealPlan | null; onSaved: () => void;
}) {
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState<string>("");
  const [desc, setDesc] = useState("");
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(initial?.title ?? "");
    setPrice(initial ? String(initial.price_total) : "");
    setDesc(initial?.description ?? "");
    setActive(initial?.active ?? true);
  }, [open, initial]);

  async function save() {
    if (!title.trim()) { toast.error("Title required"); return; }
    if (!desc.trim()) { toast.error("Description required"); return; }
    const n = Number(price);
    if (!Number.isFinite(n) || n <= 0) { toast.error("Set a valid total price"); return; }
    setSaving(true);
    if (initial) {
      const { error } = await supabase.from("chef_meal_plans").update({ title: title.trim(), description: desc.trim(), price_total: n, active }).eq("id", initial.id);
      setSaving(false);
      if (error) { toast.error(error.message); return; }
    } else {
      const { error } = await supabase.from("chef_meal_plans").insert({ chef_id: chefId, title: title.trim(), description: desc.trim(), price_total: n, active, duration_days: 30 });
      setSaving(false);
      if (error) { toast.error(error.message); return; }
    }
    toast.success("Saved");
    onSaved();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>{initial ? "Edit Plan" : "Add 30 Day Plan"}</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div>
            <Label className="text-xs">Title</Label>
            <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Breakfast Plan" />
          </div>
          <div>
            <Label className="text-xs">Total price for 30 days (৳)</Label>
            <Input type="number" inputMode="numeric" value={price} onChange={e => setPrice(e.target.value)} placeholder="5000" />
          </div>
          <div>
            <Label className="text-xs">Description</Label>
            <Textarea
              rows={6}
              value={desc}
              onChange={e => setDesc(e.target.value)}
              placeholder="Every day I will send porota and one of the following:&#10;- Bhaji&#10;- Alu Bhaji&#10;- Vegetable Bhaji&#10;- Pyaj Bhaji"
            />
          </div>
          <div className="flex items-center justify-between rounded-md border border-cocoa/10 p-3">
            <span className="text-sm font-semibold">Visible to customers</span>
            <Switch checked={active} onCheckedChange={setActive} />
          </div>
          <Button disabled={saving} onClick={save} className="bg-cocoa text-cream hover:bg-cocoa/90">
            {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}{initial ? "Save" : "Add Plan"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
