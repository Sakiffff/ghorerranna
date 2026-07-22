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
export type ChefDish = { id: string; name: string; description: string | null; photo_url: string | null; cuisine: string | null; price: number };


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
      const { data } = await supabase
        .from("chef_catering_items")
        .select("*, dish:dishes(id,name,photo_url,price)")
        .eq("chef_id", chefId)
        .order("created_at", { ascending: false });
      if (active) {
        const rows = (data ?? []).map((r) => {
          const rec = r as unknown as Record<string, unknown>;
          const raw = rec.side_items;
          const sides = Array.isArray(raw) ? (raw as SideItem[]) : [];
          return { ...(rec as unknown as CateringItem), side_items: sides };
        }) as CateringItem[];
        setItems(rows);
        setLoading(false);
      }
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
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">Pick from your instant-delivery dishes and set bulk rules.</p>
        <Button size="sm" onClick={openNew} className="bg-cocoa text-cream hover:bg-cocoa/90 shrink-0">
          <Plus className="w-3 h-3 mr-1" /> Add Item
        </Button>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground p-4 text-center bg-cocoa/5 rounded-lg">No catering items yet. Add one from your existing dishes.</p>
      ) : (
        <div className="grid gap-2">
          {items.map(i => (
            <article key={i.id} className="rounded-xl border border-cocoa/10 bg-card p-3 flex gap-3">
              {i.dish?.photo_url
                ? <img src={i.dish.photo_url} alt="" className="w-14 h-14 rounded-lg object-cover shrink-0" />
                : <div className="w-14 h-14 rounded-lg bg-turmeric/20 shrink-0" />}
              <div className="flex-1 min-w-0">
                <h4 className="font-bold text-cocoa truncate">{i.title}</h4>
                <p className="text-[11px] text-cocoa/60 mt-0.5">
                  ৳{(i.price_per_person ?? 0).toLocaleString()}/person · min {i.min_people} ppl · {i.min_days_notice}d notice
                  {i.side_items.length > 0 ? ` · ${i.side_items.length} side${i.side_items.length === 1 ? "" : "s"}` : ""}
                </p>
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

export function CateringItemDialog({ open, onOpenChange, chefId, initial, onSaved, preselectedDish }: {
  open: boolean; onOpenChange: (v: boolean) => void; chefId: string; initial: CateringItem | null; onSaved: () => void; preselectedDish?: ChefDish | null;
}) {
  const [dishId, setDishId] = useState<string | null>(null);
  const [dishName, setDishName] = useState<string>("");
  const [dishPhoto, setDishPhoto] = useState<string | null>(null);
  const [desc, setDesc] = useState("");
  const [pricePer, setPricePer] = useState<string>("");
  const [minPeople, setMinPeople] = useState<string>("5");
  const [minDays, setMinDays] = useState<string>("1");
  const [sides, setSides] = useState<SideItem[]>([]);
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setDishId(initial.dish_id ?? null);
      setDishName(initial.title ?? initial.dish?.name ?? "");
      setDishPhoto(initial.dish?.photo_url ?? null);
      setDesc(initial.description ?? "");
      setPricePer(initial.price_per_person != null ? String(initial.price_per_person) : "");
      setMinPeople(String(initial.min_people ?? 5));
      setMinDays(String(initial.min_days_notice ?? 1));
      setSides(Array.isArray(initial.side_items) ? initial.side_items : []);
      setActive(initial.active ?? true);
    } else if (preselectedDish) {
      setDishId(preselectedDish.id);
      setDishName(preselectedDish.name);
      setDishPhoto(preselectedDish.photo_url);
      setDesc(preselectedDish.description ?? "");
      setPricePer(String(preselectedDish.price));
      setMinPeople("5");
      setMinDays("1");
      setSides([]);
      setActive(true);
    } else {
      setDishId(null); setDishName(""); setDishPhoto(null); setDesc("");
      setPricePer(""); setMinPeople("5"); setMinDays("1"); setSides([]); setActive(true);
    }
  }, [open, initial, preselectedDish]);

  function newId() { return globalThis.crypto?.randomUUID?.() ?? `s_${Date.now()}_${Math.random().toString(36).slice(2,6)}`; }
  function addSide() { setSides(p => [...p, { id: newId(), name: "", price: 0 }]); }
  function updateSide(id: string, patch: Partial<SideItem>) { setSides(p => p.map(s => s.id === id ? { ...s, ...patch } : s)); }
  function removeSide(id: string) { setSides(p => p.filter(s => s.id !== id)); }

  async function save() {
    if (!dishId) { toast.error("Pick an existing dish first"); return; }
    const pp = Number(pricePer); const mp = Number(minPeople); const md = Number(minDays);
    if (!Number.isFinite(pp) || pp <= 0) { toast.error("Set a valid per-person price"); return; }
    if (!Number.isFinite(mp) || mp < 1) { toast.error("Set minimum people"); return; }
    if (!Number.isFinite(md) || md < 0) { toast.error("Set days notice"); return; }
    const cleanSides = sides
      .map(s => ({ ...s, name: s.name.trim(), price: Number(s.price) || 0 }))
      .filter(s => s.name.length > 0);
    setSaving(true);
    const payload = {
      title: dishName.trim() || "Bulk item",
      description: desc.trim() || null,
      active,
      dish_id: dishId,
      price_per_person: Math.round(pp),
      min_people: Math.round(mp),
      min_days_notice: Math.round(md),
      side_items: cleanSides,
    };
    if (initial) {
      const { error } = await supabase.from("chef_catering_items").update(payload).eq("id", initial.id);
      setSaving(false);
      if (error) { toast.error(error.message); return; }
    } else {
      const { error } = await supabase.from("chef_catering_items").insert({ chef_id: chefId, ...payload });
      setSaving(false);
      if (error) { toast.error(error.message); return; }
    }
    toast.success("Saved");
    onSaved();
  }

  function pickDish(d: ChefDish) {
    setDishId(d.id);
    setDishName(d.name);
    setDishPhoto(d.photo_url);
    if (!pricePer) setPricePer(String(d.price));
    setPickerOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{initial ? "Edit Bulk Item" : "Add Bulk Item"}</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div>
            <Label className="text-xs">Main dish (from your instant delivery items)</Label>
            {dishId ? (
              <div className="mt-1 flex items-center gap-3 rounded-lg border border-cocoa/10 p-2">
                {dishPhoto
                  ? <img src={dishPhoto} alt="" className="w-12 h-12 rounded object-cover" />
                  : <div className="w-12 h-12 rounded bg-turmeric/20" />}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm text-cocoa truncate">{dishName}</p>
                  <button type="button" onClick={() => setPickerOpen(true)} className="text-[11px] text-cocoa/60 underline">Change dish</button>
                </div>
              </div>
            ) : (
              <Button type="button" variant="outline" onClick={() => setPickerOpen(true)} className="mt-1 w-full">
                <Plus className="w-3 h-3 mr-1" /> Pick from your dishes
              </Button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <Label className="text-xs">৳/person</Label>
              <Input type="number" inputMode="numeric" value={pricePer} onChange={e => setPricePer(e.target.value)} placeholder="350" />
            </div>
            <div>
              <Label className="text-xs">Min people</Label>
              <Input type="number" inputMode="numeric" value={minPeople} onChange={e => setMinPeople(e.target.value)} placeholder="10" />
            </div>
            <div>
              <Label className="text-xs">Days notice</Label>
              <Input type="number" inputMode="numeric" value={minDays} onChange={e => setMinDays(e.target.value)} placeholder="2" />
            </div>
          </div>

          <div>
            <Label className="text-xs">Bulk notes (optional)</Label>
            <Textarea rows={2} value={desc} onChange={e => setDesc(e.target.value)} placeholder="Serving style, packaging, anything special for bulk." />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <Label className="text-xs">Side items (optional)</Label>
              <Button type="button" size="sm" onClick={addSide} className="h-7 text-[11px] bg-cocoa text-cream hover:bg-cocoa/90">
                <Plus className="w-3 h-3 mr-1" /> Add side
              </Button>
            </div>
            {sides.length === 0 ? (
              <p className="text-[11px] text-cocoa/50 mt-2">e.g. Coke, salad, dessert. These don&apos;t need to be listed dishes.</p>
            ) : (
              <div className="mt-2 grid gap-2">
                {sides.map(s => (
                  <div key={s.id} className="rounded-lg border border-cocoa/10 p-2 flex gap-2 items-center">
                    <Input value={s.name} onChange={e => updateSide(s.id, { name: e.target.value })} placeholder="Side name (Coke)" className="h-8 text-sm flex-1" />
                    <Input type="number" inputMode="numeric" value={s.price || ""} onChange={e => updateSide(s.id, { price: Number(e.target.value) || 0 })} placeholder="৳" className="h-8 text-sm w-20" />
                    <button type="button" onClick={() => removeSide(s.id)} className="p-1 text-cocoa/50 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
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
            {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}{initial ? "Save" : "Add Item"}
          </Button>
        </div>

        <DishPickerDialog
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          chefId={chefId}
          alreadyAdded={[]}
          onPick={pickDish}
        />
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

export function MealPlanDialog({ open, onOpenChange, chefId, initial, onSaved, preselectedDish }: {
  open: boolean; onOpenChange: (v: boolean) => void; chefId: string; initial: MealPlan | null; onSaved: () => void; preselectedDish?: ChefDish | null;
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
    setCuisine(initial?.cuisine ?? (preselectedDish?.cuisine ?? ""));
    setPhotoUrl(initial?.photo_url ?? (preselectedDish?.photo_url ?? null));
    if (initial) {
      setItems(normalizePlanItems(initial.items));
    } else if (preselectedDish) {
      setItems([{
        id: globalThis.crypto?.randomUUID?.() ?? `it_${Date.now()}`,
        name: preselectedDish.name,
        description: preselectedDish.description ?? "",
        photo_url: preselectedDish.photo_url,
        source_dish_id: preselectedDish.id,
      }]);
    } else {
      setItems([]);
    }
    setActive(initial?.active ?? true);
  }, [open, initial, preselectedDish]);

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
      const { data } = await supabase.from("dishes").select("id,name,description,photo_url,cuisine,price").eq("chef_id", chefId).order("name");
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

