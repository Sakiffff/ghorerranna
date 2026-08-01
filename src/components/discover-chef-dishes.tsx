import { useCallback, useEffect, useState } from "react";
import { Loader2, Plus, Save, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { uploadImage } from "@/lib/data";
import { useAuth } from "@/lib/auth";
import { CUISINES } from "@/lib/types";
import type { DishRow } from "@/lib/types";

/** Dish CRUD for a Discover kitchen — same shape a chef manages themselves. */
export function DiscoverChefDishes({ chefId }: { chefId: string }) {
  const { user } = useAuth();
  const [dishes, setDishes] = useState<DishRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<{ name: string; description: string; price: string; cuisine: string; photo_url: string | null }>({
    name: "",
    description: "",
    price: "",
    cuisine: "",
    photo_url: null,
  });
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("dishes")
      .select("*")
      .eq("chef_id", chefId)
      .order("created_at", { ascending: false });
    setDishes((data ?? []) as unknown as DishRow[]);
    setLoading(false);
  }, [chefId]);

  useEffect(() => {
    load();
  }, [load]);

  const upload = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImage("dish-photos", user?.id ?? "admin", file);
      setDraft((d) => ({ ...d, photo_url: url }));
    } catch {
      toast.error("Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const addDish = async () => {
    const price = Number(draft.price);
    if (!draft.name.trim() || !Number.isFinite(price) || price <= 0) {
      toast.error("Dish name and a valid price are required");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("dishes").insert({
      chef_id: chefId,
      name: draft.name.trim(),
      description: draft.description.trim() || null,
      price,
      cuisine: draft.cuisine || null,
      photo_url: draft.photo_url,
      is_available: true,
    });
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setDraft({ name: "", description: "", price: "", cuisine: "", photo_url: null });
    toast.success("Dish added");
    load();
  };

  const patchDish = async (id: string, patch: Partial<DishRow>) => {
    const { error } = await supabase.from("dishes").update(patch).eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    load();
  };

  const removeDish = async (id: string) => {
    const { error } = await supabase.from("dishes").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Dish removed");
    load();
  };

  return (
    <div className="space-y-4">
      <Card className="p-4 space-y-3">
        <div className="font-semibold text-sm">Add a dish</div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <Label htmlFor="dd-name">Name</Label>
            <Input id="dd-name" value={draft.name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} data-testid="dd-name" />
          </div>
          <div>
            <Label htmlFor="dd-price">Price (৳)</Label>
            <Input id="dd-price" type="number" value={draft.price} onChange={(e) => setDraft((d) => ({ ...d, price: e.target.value }))} data-testid="dd-price" />
          </div>
          <div>
            <Label htmlFor="dd-cuisine">Category</Label>
            <select
              id="dd-cuisine"
              className="w-full h-10 rounded-xl border border-input bg-background px-3 text-sm"
              value={draft.cuisine}
              onChange={(e) => setDraft((d) => ({ ...d, cuisine: e.target.value }))}
            >
              <option value="">—</option>
              {CUISINES.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <Label>Description</Label>
          <Textarea rows={2} value={draft.description} onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))} />
        </div>
        <div>
          <Label>Dish image</Label>
          <div className="mt-1 flex items-center gap-3 rounded-xl border px-3 py-2">
            {draft.photo_url ? (
              <img src={draft.photo_url} alt="" className="w-12 h-12 rounded-lg object-cover" />
            ) : (
              <div className="w-12 h-12 rounded-lg bg-muted grid place-items-center">
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4 text-muted-foreground" />}
              </div>
            )}
            <div className="flex-1 space-y-1">
              <Input
                value={draft.photo_url ?? ""}
                placeholder="Paste image URL or press Ctrl+V here"
                onChange={(e) => setDraft((d) => ({ ...d, photo_url: e.target.value.trim() || null }))}
                onPaste={(e) => {
                  const file = Array.from(e.clipboardData.files)[0];
                  if (file && file.type.startsWith("image/")) {
                    e.preventDefault();
                    upload(file);
                  }
                }}
                data-testid="dd-photo-url"
              />
              <label className="text-xs text-primary font-semibold cursor-pointer inline-block">
                or choose a file
                <input type="file" accept="image/*" className="hidden" onChange={(e) => upload(e.target.files?.[0] ?? null)} />
              </label>
            </div>
          </div>
        </div>

        <Button onClick={addDish} disabled={saving} data-testid="dd-add">
          {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />} Add dish
        </Button>
      </Card>

      {loading ? (
        <div className="py-8 grid place-items-center text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin" />
        </div>
      ) : dishes.length === 0 ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">No dishes yet.</Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {dishes.map((d) => (
            <DishEditor key={d.id} dish={d} onPatch={patchDish} onRemove={removeDish} />
          ))}
        </div>
      )}
    </div>
  );
}

function DishEditor({
  dish,
  onPatch,
  onRemove,
}: {
  dish: DishRow;
  onPatch: (id: string, patch: Partial<DishRow>) => void;
  onRemove: (id: string) => void;
}) {
  const { user } = useAuth();
  const [name, setName] = useState(dish.name);
  const [price, setPrice] = useState(String(dish.price));
  const [busy, setBusy] = useState(false);

  const replacePhoto = async (file: File | null) => {
    if (!file) return;
    setBusy(true);
    try {
      const url = await uploadImage("dish-photos", user?.id ?? "admin", file);
      onPatch(dish.id, { photo_url: url });
    } catch {
      toast.error("Upload failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-3 space-y-2">
      <div className="flex items-start gap-3">
        <label className="cursor-pointer shrink-0">
          {dish.photo_url ? (
            <img src={dish.photo_url} alt={dish.name} className="w-16 h-16 rounded-xl object-cover" loading="lazy" />
          ) : (
            <div className="w-16 h-16 rounded-xl bg-muted grid place-items-center">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4 text-muted-foreground" />}
            </div>
          )}
          <input type="file" accept="image/*" className="hidden" onChange={(e) => replacePhoto(e.target.files?.[0] ?? null)} />
        </label>
        <div className="flex-1 space-y-2 min-w-0">
          <Input value={name} onChange={(e) => setName(e.target.value)} className="h-9" />
          <div className="flex gap-2">
            <Input value={price} onChange={(e) => setPrice(e.target.value)} type="number" className="h-9" />
            <Button
              size="sm"
              variant="outline"
              onClick={() => onPatch(dish.id, { name: name.trim(), price: Number(price) || dish.price })}
            >
              <Save className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between">
        <button
          onClick={() => onPatch(dish.id, { is_available: !dish.is_available })}
          className="text-xs font-semibold"
        >
          <Input
            value={dish.photo_url ?? ""}
            placeholder="Paste image URL or press Ctrl+V here"
            className="h-9"
            onChange={(e) => onPatch(dish.id, { photo_url: e.target.value.trim() || null })}
            onPaste={(e) => {
              const file = Array.from(e.clipboardData.files)[0];
              if (file && file.type.startsWith("image/")) {
                e.preventDefault();
                replacePhoto(file);
              }
            }}
          />
        </div>
      </div>
      <div className="flex items-center justify-between">
        <button
          onClick={() => onPatch(dish.id, { is_available: !dish.is_available })}
          className="text-xs font-semibold"
        >
          <Badge variant={dish.is_available ? "default" : "secondary"}>
            {dish.is_available ? "Available" : "Unavailable"}
          </Badge>

        </button>
        <Button size="sm" variant="ghost" className="text-destructive" onClick={() => onRemove(dish.id)}>
          <Trash2 className="w-3.5 h-3.5" />
        </Button>
      </div>
    </Card>
  );
}
