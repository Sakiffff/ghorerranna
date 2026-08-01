import { useEffect, useState } from "react";
import { Loader2, Save, Upload } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { uploadImage } from "@/lib/data";
import { useAuth } from "@/lib/auth";
import { CUISINES } from "@/lib/types";
import type { ChefRow } from "@/lib/types";
import { AddressAutocomplete } from "@/components/address-autocomplete";

export type DiscoverChefRow = ChefRow & {
  chef_type?: string | null;
  banner_url?: string | null;
  address?: string | null;
  categories?: string[] | null;
  contact_phone?: string | null;
  contact_facebook?: string | null;
  disabled?: boolean | null;
  created_at?: string;
  updated_at?: string;
};

type FormState = {
  name: string;
  bio: string;
  contact_phone: string;
  contact_facebook: string;
  area: string;
  address: string;
  lat: number | null;
  lng: number | null;
  open_time: string;
  close_time: string;
  categories: string[];
  photo_url: string | null;
  banner_url: string | null;
  delivery_mode: "own" | "pathao";
  own_delivery_fee: number;
};

const EMPTY: FormState = {
  name: "",
  bio: "",
  contact_phone: "",
  contact_facebook: "",
  area: "",
  address: "",
  lat: null,
  lng: null,
  open_time: "09:00",
  close_time: "22:00",
  categories: [],
  photo_url: null,
  banner_url: null,
  delivery_mode: "own",
  own_delivery_fee: 60,
};

/**
 * Admin-side kitchen profile editor — mirrors the fields a home chef fills in
 * at signup, so a Discover listing is a real chef row from day one.
 */
export function DiscoverChefForm({
  chef,
  onSaved,
  onCancel,
}: {
  chef?: DiscoverChefRow | null;
  onSaved: (chefId: string) => void;
  onCancel?: () => void;
}) {
  const { user } = useAuth();
  const [f, setF] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<"logo" | "banner" | null>(null);

  useEffect(() => {
    if (!chef) {
      setF(EMPTY);
      return;
    }
    setF({
      name: chef.name ?? "",
      bio: chef.bio ?? "",
      contact_phone: chef.contact_phone ?? "",
      contact_facebook: chef.contact_facebook ?? "",
      area: chef.area ?? "",
      address: chef.address ?? "",
      lat: chef.lat ?? null,
      lng: chef.lng ?? null,
      open_time: (chef.open_time ?? "09:00").slice(0, 5),
      close_time: (chef.close_time ?? "22:00").slice(0, 5),
      categories: chef.categories ?? [],
      photo_url: chef.photo_url ?? null,
      banner_url: chef.banner_url ?? null,
      delivery_mode: (chef.delivery_mode as "own" | "pathao") ?? "own",
      own_delivery_fee: chef.own_delivery_fee ?? 60,
    });
  }, [chef?.id]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((p) => ({ ...p, [k]: v }));

  const pickImage = async (kind: "logo" | "banner", file: File | null) => {
    if (!file) return;
    setUploading(kind);
    try {
      const url = await uploadImage("chef-photos", user?.id ?? "admin", file);
      set(kind === "logo" ? "photo_url" : "banner_url", url);
    } catch {
      toast.error("Upload failed — try a smaller image");
    } finally {
      setUploading(null);
    }
  };

  const toggleCategory = (c: string) =>
    setF((p) => ({
      ...p,
      categories: p.categories.includes(c) ? p.categories.filter((x) => x !== c) : [...p.categories, c],
    }));

  const save = async () => {
    if (!f.name.trim() || !f.area.trim()) {
      toast.error("Kitchen name and area are required");
      return;
    }
    setSaving(true);
    const payload = {
      name: f.name.trim(),
      bio: f.bio.trim() || null,
      area: f.area.trim(),
      address: f.address.trim() || null,
      lat: f.lat,
      lng: f.lng,
      contact_phone: f.contact_phone.trim() || null,
      contact_facebook: f.contact_facebook.trim() || null,
      open_time: f.open_time || null,
      close_time: f.close_time || null,
      categories: f.categories,
      photo_url: f.photo_url,
      banner_url: f.banner_url,
      delivery_mode: f.delivery_mode,
      own_delivery_fee: f.own_delivery_fee,
      chef_type: "discover",
    };

    if (chef?.id) {
      const { error } = await supabase.from("chefs").update(payload).eq("id", chef.id);
      setSaving(false);
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success("Kitchen updated");
      onSaved(chef.id);
      return;
    }

    const { data, error } = await supabase
      .from("chefs")
      .insert({ ...payload, bkash_number: "", created_by: user?.id ?? null })
      .select("id")
      .maybeSingle();
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Discover kitchen created");
    onSaved((data as { id: string }).id);
  };

  return (
    <Card className="p-4 space-y-4">
      <div>
        <Label htmlFor="dc-name">Kitchen name</Label>
        <Input id="dc-name" value={f.name} onChange={(e) => set("name", e.target.value)} data-testid="dc-name" />
      </div>

      <div className="rounded-xl border bg-muted/30 p-3 space-y-3">
        <div>
          <Label className="text-sm">Contacts</Label>
          <p className="text-xs text-muted-foreground">Admin-only — never shown to customers. Used to reach the kitchen when an order comes in.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="dc-phone">Phone number</Label>
            <Input
              id="dc-phone"
              value={f.contact_phone}
              onChange={(e) => set("contact_phone", e.target.value)}
              inputMode="tel"
              placeholder="01XXXXXXXXX"
            />
          </div>
          <div>
            <Label htmlFor="dc-fb">Facebook / Messenger link</Label>
            <Input
              id="dc-fb"
              value={f.contact_facebook}
              onChange={(e) => set("contact_facebook", e.target.value)}
              inputMode="url"
              placeholder="https://facebook.com/…  or  m.me/…"
              data-testid="dc-facebook"
            />
          </div>
        </div>
      </div>

      <div>
        <Label>Description</Label>
        <Textarea rows={3} value={f.bio} onChange={(e) => set("bio", e.target.value)} placeholder="What this kitchen is known for" />
      </div>

      <div>
        <Label>Location (autocomplete)</Label>
        <AddressAutocomplete
          value={f.address}
          onPick={(p) =>
            setF((prev) => ({ ...prev, area: p.area || prev.area, address: p.address, lat: p.lat, lng: p.lng }))
          }
        />
        <div className="grid gap-3 sm:grid-cols-3 mt-3">
          <div>
            <Label htmlFor="dc-area">Area</Label>
            <Input id="dc-area" value={f.area} onChange={(e) => set("area", e.target.value)} data-testid="dc-area" />
          </div>
          <div className="sm:col-span-2">
            <Label>Coordinates</Label>
            <Input
              readOnly
              value={f.lat != null && f.lng != null ? `${f.lat.toFixed(5)}, ${f.lng.toFixed(5)}` : "Pick from autocomplete"}
              data-testid="dc-coords"
            />
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="dc-open">Opening hours</Label>
          <Input id="dc-open" type="time" value={f.open_time} onChange={(e) => set("open_time", e.target.value)} />
        </div>
        <div>
          <Label htmlFor="dc-close">Closing hours</Label>
          <Input id="dc-close" type="time" value={f.close_time} onChange={(e) => set("close_time", e.target.value)} />
        </div>
      </div>

      <div>
        <Label>Categories</Label>
        <div className="flex flex-wrap gap-2 mt-1">
          {CUISINES.map((c) => {
            const on = f.categories.includes(c.name);
            return (
              <button
                key={c.name}
                type="button"
                onClick={() => toggleCategory(c.name)}
                className={`text-xs font-semibold rounded-full border px-3 py-1.5 transition ${
                  on ? "bg-primary text-primary-foreground border-primary" : "bg-background hover:border-primary"
                }`}
              >
                {c.emoji} {c.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <ImageField
          label="Logo"
          url={f.photo_url}
          busy={uploading === "logo"}
          onFile={(file) => pickImage("logo", file)}
        />
        <ImageField
          label="Banner"
          url={f.banner_url}
          busy={uploading === "banner"}
          onFile={(file) => pickImage("banner", file)}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label>Delivery</Label>
          <select
            className="w-full h-10 rounded-xl border border-input bg-background px-3 text-sm"
            value={f.delivery_mode}
            onChange={(e) => set("delivery_mode", e.target.value as "own" | "pathao")}
          >
            <option value="own">Own / manual delivery</option>
            <option value="pathao">Third-party courier</option>
          </select>
        </div>
        <div>
          <Label htmlFor="dc-fee">Typical delivery fee (৳)</Label>
          <Input
            id="dc-fee"
            type="number"
            value={f.own_delivery_fee}
            onChange={(e) => set("own_delivery_fee", Number(e.target.value) || 0)}
          />
        </div>
      </div>

      <div className="flex gap-2">
        <Button onClick={save} disabled={saving} data-testid="dc-save">
          {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
          {chef?.id ? "Save changes" : "Create Discover kitchen"}
        </Button>
        {onCancel && (
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </Card>
  );
}

function ImageField({
  label,
  url,
  busy,
  onFile,
}: {
  label: string;
  url: string | null;
  busy: boolean;
  onFile: (f: File | null) => void;
}) {
  return (
    <div>
      <Label>{label}</Label>
      <label className="mt-1 flex items-center gap-3 rounded-xl border border-dashed px-3 py-2 cursor-pointer hover:border-primary">
        {url ? (
          <img src={url} alt={label} className="w-12 h-12 rounded-lg object-cover" loading="lazy" />
        ) : (
          <div className="w-12 h-12 rounded-lg bg-muted grid place-items-center">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4 text-muted-foreground" />}
          </div>
        )}
        <span className="text-xs text-muted-foreground">{url ? "Tap to replace" : `Upload ${label.toLowerCase()}`}</span>
        <input type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
      </label>
    </div>
  );
}
