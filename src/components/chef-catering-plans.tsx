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
import { normalizePlanItems, type PlanItem } from "@/lib/meal-plan-items";


export type SideItem = { id: string; name: string; price: number };
type CateringItem = {
  id: string; chef_id: string; title: string; description: string | null; active: boolean;
  dish_id: string | null; price_per_person: number | null; min_people: number; min_days_notice: number;
  side_items: SideItem[];
  dish?: { id: string; name: string; photo_url: string | null; price: number } | null;
};
type MealPlan = { id: string; chef_id: string; title: string; description: string; price_total: number; duration_days: number; active: boolean; photo_url: string | null; cuisine: string | null; items: PlanItem[] };
type ChefDish = { id: string; name: string; description: string | null; photo_url: string | null; cuisine: string | null; price: number };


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
      if (active) { setPlans(((data ?? []) as unknown[]).map((r) => ({ ...(r as MealPlan), items: normalizePlanItems((r as MealPlan).items) }))); setLoading(false); }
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
  const [cuisine, setCuisine] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [items, setItems] = useState<PlanItem[]>([]);
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(initial?.title ?? "");
    setPrice(initial ? String(initial.price_total) : "");
    setDesc(initial?.description ?? "");
    setCuisine(initial?.cuisine ?? "");
    setPhotoUrl(initial?.photo_url ?? null);
    setItems(normalizePlanItems(initial?.items));
    setActive(initial?.active ?? true);
  }, [open, initial]);

  async function onPickFile(file: File | null) {
    if (!file) return;
    setUploading(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id;
      if (!uid) throw new Error("Please sign in again to upload");
      const url = await uploadImage("dish-photos", uid, file);
      setPhotoUrl(url);
    } catch (e) {
      toast.error((e as Error).message || "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function onPickItemFile(itemId: string, file: File | null) {
    if (!file) return;
    try {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id;
      if (!uid) throw new Error("Please sign in again to upload");
      const url = await uploadImage("dish-photos", uid, file);
      updateItem(itemId, { photo_url: url });
    } catch (e) {
      toast.error((e as Error).message || "Upload failed");
    }
  }

  function newId() {
    return globalThis.crypto?.randomUUID?.() ?? `it_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
  }

  function addBlankItem() {
    setItems(prev => [...prev, { id: newId(), name: "", description: "" }]);
  }

  function updateItem(id: string, patch: Partial<PlanItem>) {
    setItems(prev => prev.map(it => it.id === id ? { ...it, ...patch } : it));
  }

  function removeItem(id: string) {
    setItems(prev => prev.filter(it => it.id !== id));
  }

  function addFromDish(d: ChefDish) {
    setItems(prev => prev.some(it => it.source_dish_id === d.id)
      ? prev
      : [...prev, { id: newId(), name: d.name, description: d.description ?? "", photo_url: d.photo_url, source_dish_id: d.id }]);
  }

  async function save() {
    if (!title.trim()) { toast.error("Title required"); return; }
    if (!desc.trim()) { toast.error("Description required"); return; }
    const n = Number(price);
    if (!Number.isFinite(n) || n <= 0) { toast.error("Set a valid total price"); return; }
    const cleanItems = items
      .map(it => ({ ...it, name: it.name?.trim(), description: it.description?.toString().trim() || null }))
      .filter(it => it.name && it.name.length > 0);
    setSaving(true);
    const payload = {
      title: title.trim(),
      description: desc.trim(),
      price_total: n,
      active,
      cuisine: cuisine.trim() || null,
      photo_url: photoUrl,
      items: cleanItems,
    };
    if (initial) {
      const { error } = await supabase.from("chef_meal_plans").update(payload).eq("id", initial.id);
      setSaving(false);
      if (error) { toast.error(error.message); return; }
    } else {
      const { error } = await supabase.from("chef_meal_plans").insert({ chef_id: chefId, duration_days: 30, ...payload });
      setSaving(false);
      if (error) { toast.error(error.message); return; }
    }
    toast.success("Saved");
    onSaved();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{initial ? "Edit Plan" : "Add 30 Day Plan"}</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          {/* Photo */}
          <div>
            <Label className="text-xs">Cover photo (optional)</Label>
            <div className="mt-1 flex items-center gap-3">
              {photoUrl ? (
                <div className="relative w-24 h-24 rounded-lg overflow-hidden bg-cocoa/5">
                  <img src={photoUrl} alt="" className="w-full h-full object-cover" />
                  <button type="button" onClick={() => setPhotoUrl(null)} className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-0.5">
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <label className="w-24 h-24 rounded-lg border-2 border-dashed border-cocoa/20 grid place-items-center cursor-pointer text-cocoa/40 hover:border-turmeric">
                  {uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ImagePlus className="w-6 h-6" />}
                  <input type="file" accept="image/*" className="hidden" onChange={e => onPickFile(e.target.files?.[0] ?? null)} />
                </label>
              )}
              <p className="text-[11px] text-cocoa/60 flex-1">A nice food photo helps customers pick your plan.</p>
            </div>
          </div>

          <div>
            <Label className="text-xs">Plan name</Label>
            <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Everyday Breakfast" />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Total price for 30 days (৳)</Label>
              <Input type="number" inputMode="numeric" value={price} onChange={e => setPrice(e.target.value)} placeholder="5000" />
            </div>
            <div>
              <Label className="text-xs">Cuisine</Label>
              <Input value={cuisine} onChange={e => setCuisine(e.target.value)} placeholder="Bangladeshi" />
            </div>
          </div>

          <div>
            <Label className="text-xs">Short description</Label>
            <Textarea
              rows={3}
              value={desc}
              onChange={e => setDesc(e.target.value)}
              placeholder="A quick summary of this plan — schedule, portion size, what to expect."
            />
          </div>

          {/* Items */}
          <div>
            <div className="flex items-center justify-between">
              <Label className="text-xs">What it includes</Label>
              <div className="flex gap-1">
                <Button type="button" size="sm" variant="outline" onClick={() => setPickerOpen(true)} className="h-7 text-[11px]">
                  Add from existing items
                </Button>
                <Button type="button" size="sm" onClick={addBlankItem} className="h-7 text-[11px] bg-cocoa text-cream hover:bg-cocoa/90">
                  <Plus className="w-3 h-3 mr-1" /> Add item
                </Button>
              </div>
            </div>
            {items.length === 0 ? (
              <p className="text-[11px] text-cocoa/50 mt-2">No items yet. Add what's served on this plan.</p>
            ) : (
              <div className="mt-2 grid gap-2">
                {items.map(it => (
                  <div key={it.id} className="rounded-lg border border-cocoa/10 p-2 flex gap-2">
                    {it.photo_url ? (
                      <div className="relative w-12 h-12 shrink-0">
                        <img src={it.photo_url} alt="" className="w-12 h-12 rounded object-cover" />
                        <button type="button" onClick={() => updateItem(it.id, { photo_url: null })} className="absolute -top-1 -right-1 bg-black/70 text-white rounded-full p-0.5">
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    ) : (
                      <label className="w-12 h-12 rounded border-2 border-dashed border-cocoa/20 grid place-items-center cursor-pointer text-cocoa/40 hover:border-turmeric shrink-0" title="Add photo">
                        <ImagePlus className="w-4 h-4" />
                        <input type="file" accept="image/*" className="hidden" onChange={e => onPickItemFile(it.id, e.target.files?.[0] ?? null)} />
                      </label>
                    )}
                    <div className="flex-1 min-w-0 grid gap-1">
                      <Input value={it.name} onChange={e => updateItem(it.id, { name: e.target.value })} placeholder="Item name" className="h-8 text-sm" />
                      <Input value={it.description ?? ""} onChange={e => updateItem(it.id, { description: e.target.value })} placeholder="Short description (optional)" className="h-8 text-xs" />
                    </div>
                    <button type="button" onClick={() => removeItem(it.id)} className="p-1 text-cocoa/50 hover:text-red-600 self-start">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between rounded-md border border-cocoa/10 p-3">
            <span className="text-sm font-semibold">Visible to customers</span>
            <Switch checked={active} onCheckedChange={setActive} />
          </div>

          <Button disabled={saving} onClick={save} className="bg-cocoa text-cream hover:bg-cocoa/90">
            {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}{initial ? "Save" : "Add Plan"}
          </Button>
        </div>

        <DishPickerDialog
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          chefId={chefId}
          alreadyAdded={items.map(i => i.source_dish_id).filter(Boolean) as string[]}
          onPick={(d) => { addFromDish(d); setPickerOpen(false); }}
        />
      </DialogContent>
    </Dialog>
  );
}

function DishPickerDialog({ open, onOpenChange, chefId, alreadyAdded, onPick }: {
  open: boolean; onOpenChange: (v: boolean) => void; chefId: string; alreadyAdded: string[]; onPick: (d: ChefDish) => void;
}) {
  const [dishes, setDishes] = useState<ChefDish[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!open) return;
    setLoading(true);
    (async () => {
      const { data } = await supabase.from("dishes").select("id,name,description,photo_url,cuisine").eq("chef_id", chefId).order("name");
      setDishes((data ?? []) as ChefDish[]);
      setLoading(false);
    })();
  }, [open, chefId]);
  const added = useMemo(() => new Set(alreadyAdded), [alreadyAdded]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Add from existing items</DialogTitle></DialogHeader>
        {loading ? (
          <div className="p-4"><Loader2 className="w-5 h-5 animate-spin" /></div>
        ) : dishes.length === 0 ? (
          <p className="text-sm text-cocoa/60 p-3">You have no instant delivery items yet.</p>
        ) : (
          <div className="grid gap-2">
            {dishes.map(d => {
              const isAdded = added.has(d.id);
              return (
                <button key={d.id} type="button" disabled={isAdded} onClick={() => onPick(d)}
                  className={`flex gap-3 items-center rounded-lg border p-2 text-left transition ${isAdded ? "opacity-50 border-cocoa/10" : "border-cocoa/10 hover:border-turmeric hover:bg-turmeric/5"}`}>
                  {d.photo_url ? <img src={d.photo_url} alt="" className="w-12 h-12 rounded object-cover" /> : <div className="w-12 h-12 rounded bg-cocoa/10" />}
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm text-cocoa truncate">{d.name}</div>
                    {d.description && <div className="text-[11px] text-cocoa/60 line-clamp-1">{d.description}</div>}
                  </div>
                  {isAdded && <span className="text-[10px] uppercase font-bold text-cocoa/50">Added</span>}
                </button>
              );
            })}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

