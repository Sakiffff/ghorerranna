import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Image as ImageIcon,
  Loader2,
  Plus,
  Rocket,
  Trash2,
  Upload,
} from "lucide-react";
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
import type { DiscoverChefRow } from "@/components/discover-chef-form";
import { AreaAutocompleteCell, geocodeArea } from "@/components/area-autocomplete-cell";

type Step = "chefs" | "logos" | "dishes" | "review";

const STEPS: Array<{ key: Step; label: string }> = [
  { key: "chefs", label: "Create chefs" },
  { key: "logos", label: "Upload logos" },
  { key: "dishes", label: "Add dishes" },
  { key: "review", label: "Review & publish" },
];

type ChefDraft = {
  key: string;
  name: string;
  area: string;
  lat: number | null;
  lng: number | null;
  phone: string;
  facebook: string;
  bio: string;
};

const newRow = (): ChefDraft => ({
  key: Math.random().toString(36).slice(2),
  name: "",
  area: "",
  lat: null,
  lng: null,
  phone: "",
  facebook: "",
  bio: "",
});


type DishDraft = {
  key: string;
  name: string;
  description: string;
  price: string;
  cuisine: string;
  photo_url: string | null;
};

const newDish = (): DishDraft => ({
  key: Math.random().toString(36).slice(2),
  name: "",
  description: "",
  price: "",
  cuisine: "",
  photo_url: null,
});

/**
 * Guided bulk onboarding for Discover kitchens: create many chefs from a
 * table (or an Excel/Sheets paste), assign logos from one upload pool, then
 * add dishes chef-by-chef with copy-to-many support.
 */
export function AdminBulkOnboard({ onDone }: { onDone?: () => void }) {
  const { user } = useAuth();
  const [step, setStep] = useState<Step>("chefs");
  const [rows, setRows] = useState<ChefDraft[]>([newRow(), newRow(), newRow()]);
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<DiscoverChefRow[]>([]);
  const [dishCounts, setDishCounts] = useState<Record<string, number>>({});

  const logosDone = created.filter((c) => !!c.photo_url).length;
  const dishesDone = created.filter((c) => (dishCounts[c.id] ?? 0) > 0).length;
  const total = created.length;
  const pct =
    total === 0 ? 0 : Math.round(((total + logosDone + dishesDone) / (total * 3)) * 100);

  const refreshCounts = useCallback(async (ids: string[]) => {
    if (ids.length === 0) return;
    const { data } = await supabase.from("dishes").select("id, chef_id").in("chef_id", ids);
    const m: Record<string, number> = {};
    for (const d of (data ?? []) as Array<{ chef_id: string }>) m[d.chef_id] = (m[d.chef_id] ?? 0) + 1;
    setDishCounts(m);
  }, []);

  // ---------- Step 1: bulk create ----------
  const setRow = (key: string, patch: Partial<ChefDraft>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const pasteIntoTable = (text: string) => {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    const parsed = lines
      .map((line) => line.split(/\t|,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((c) => c.replace(/^"|"$/g, "").trim()))
      .filter((cells) => cells[0] && !/^chef ?name$/i.test(cells[0]))
      .map((cells) => ({
        ...newRow(),
        name: cells[0] ?? "",
        area: cells[1] ?? "",
        phone: cells[2] ?? "",
        facebook: cells[3] ?? "",
        bio: cells[4] ?? "",
      }));
    if (parsed.length === 0) {
      toast.error("Nothing to import from that paste");
      return;
    }
    setRows((rs) => [...rs.filter((r) => r.name.trim() || r.area.trim()), ...parsed]);
    toast.success(`${parsed.length} row${parsed.length > 1 ? "s" : ""} imported`);
  };

  const createAll = async () => {
    const valid = rows.filter((r) => r.name.trim() && r.area.trim());
    if (valid.length === 0) {
      toast.error("Every chef needs at least a name and an area");
      return;
    }
    setCreating(true);
    // Resolve coordinates for any row where the area wasn't picked from suggestions.
    const withCoords = await Promise.all(
      valid.map(async (r) => {
        if (r.lat != null && r.lng != null) return r;
        const c = await geocodeArea(r.area);
        return c ? { ...r, lat: c[0], lng: c[1] } : r;
      }),
    );
    const { data, error } = await supabase
      .from("chefs")
      .insert(
        withCoords.map((r) => ({
          name: r.name.trim(),
          area: r.area.trim(),
          lat: r.lat,
          lng: r.lng,
          bio: r.bio.trim() || null,
          contact_phone: r.phone.trim() || null,
          contact_facebook: r.facebook.trim() || null,
          chef_type: "discover",
          bkash_number: "",
          disabled: true,
          created_by: user?.id ?? null,
        })),
      )
      .select("*");

    setCreating(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    const inserted = (data ?? []) as unknown as DiscoverChefRow[];
    setCreated(inserted);
    await refreshCounts(inserted.map((c) => c.id));
    toast.success(`${inserted.length} kitchens created`);
    setStep("logos");
  };

  return (
    <div className="space-y-4" data-testid="bulk-onboard">
      <Card className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="font-bold text-lg">Bulk add chefs</div>
            <p className="text-xs text-muted-foreground">Onboard dozens of kitchens in one session.</p>
          </div>
          <div className="text-right">
            <div className="text-2xl font-extrabold tabular-nums">{pct}%</div>
            <div className="text-[11px] text-muted-foreground">complete</div>
          </div>
        </div>
        <div className="h-2 rounded-full bg-muted overflow-hidden">
          <div className="h-full bg-primary transition-all" style={{ width: `${pct}%` }} />
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            { label: "Chefs created", value: total },
            { label: "Logos uploaded", value: `${logosDone}/${total}` },
            { label: "Dishes added", value: `${dishesDone}/${total}` },
          ].map((s) => (
            <div key={s.label} className="rounded-xl border bg-muted/30 py-2">
              <div className="text-lg font-bold tabular-nums">{s.value}</div>
              <div className="text-[11px] text-muted-foreground">{s.label}</div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {STEPS.map((s, i) => {
            const active = s.key === step;
            const reachable = s.key === "chefs" || created.length > 0;
            return (
              <button
                key={s.key}
                disabled={!reachable}
                onClick={() => reachable && setStep(s.key)}
                className={`text-xs font-semibold rounded-full px-3 h-8 border transition ${
                  active ? "bg-primary text-primary-foreground border-primary" : "bg-background"
                } ${reachable ? "" : "opacity-40"}`}
              >
                {i + 1}. {s.label}
              </button>
            );
          })}
        </div>
      </Card>

      {step === "chefs" && (
        <ChefTableStep
          rows={rows}
          setRows={setRows}
          setRow={setRow}
          onPaste={pasteIntoTable}
          creating={creating}
          onCreateAll={createAll}
        />
      )}

      {step === "logos" && (
        <LogoStep
          chefs={created}
          onChefUpdated={(id, photo_url) =>
            setCreated((cs) => cs.map((c) => (c.id === id ? { ...c, photo_url } : c)))
          }
          onNext={() => setStep("dishes")}
        />
      )}

      {step === "dishes" && (
        <DishStep
          chefs={created}
          dishCounts={dishCounts}
          refreshCounts={() => refreshCounts(created.map((c) => c.id))}
          onDone={() => setStep("review")}
        />
      )}

      {step === "review" && (
        <ReviewStep
          chefs={created}
          dishCounts={dishCounts}
          onBack={() => setStep("dishes")}
          onPublished={() => {
            toast.success("All kitchens published");
            onDone?.();
          }}
        />
      )}
    </div>
  );
}

// ---------------- Step 1 ----------------
function ChefTableStep({
  rows,
  setRows,
  setRow,
  onPaste,
  creating,
  onCreateAll,
}: {
  rows: ChefDraft[];
  setRows: React.Dispatch<React.SetStateAction<ChefDraft[]>>;
  setRow: (key: string, patch: Partial<ChefDraft>) => void;
  onPaste: (text: string) => void;
  creating: boolean;
  onCreateAll: () => void;
}) {
  const [bulkText, setBulkText] = useState("");

  return (
    <Card className="p-4 space-y-4">
      <div className="rounded-xl border bg-muted/30 p-3 space-y-2">
        <Label className="text-sm">Paste from Excel / Google Sheets</Label>
        <p className="text-xs text-muted-foreground">
          Columns in order: Name, Area, Phone, Facebook link, Bio. One kitchen per line.
        </p>
        <Textarea
          rows={3}
          value={bulkText}
          onChange={(e) => setBulkText(e.target.value)}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text/plain");
            if (text.trim()) {
              e.preventDefault();
              onPaste(text);
              setBulkText("");
            }
          }}
          placeholder={"Sayma Catering\tPanthopath\t01712345678\nDhakaiya Baburci\tLalbag\t01346588355"}
          data-testid="bulk-paste"
        />
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            onPaste(bulkText);
            setBulkText("");
          }}
        >
          <ClipboardPaste className="w-4 h-4 mr-2" /> Import pasted rows
        </Button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[760px]">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th className="py-2 w-8">#</th>
              <th className="py-2 pr-2">Chef name*</th>
              <th className="py-2 pr-2">Area*</th>
              <th className="py-2 pr-2">Phone</th>
              <th className="py-2 pr-2">Facebook</th>
              <th className="py-2 pr-2">Short bio</th>
              <th className="py-2 w-20"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.key} className={i % 2 ? "bg-muted/30" : ""}>
                <td className="py-1 text-xs text-muted-foreground">{i + 1}</td>
                <td className="py-1 pr-2">
                  <Input className="h-9" value={r.name} onChange={(e) => setRow(r.key, { name: e.target.value })} data-testid="bulk-name" />
                </td>
                <td className="py-1 pr-2">
                  <AreaAutocompleteCell value={r.area} onChange={(patch) => setRow(r.key, patch)} />
                </td>
                <td className="py-1 pr-2">
                  <Input className="h-9" inputMode="tel" value={r.phone} onChange={(e) => setRow(r.key, { phone: e.target.value })} />
                </td>
                <td className="py-1 pr-2">
                  <Input className="h-9" value={r.facebook} onChange={(e) => setRow(r.key, { facebook: e.target.value })} />
                </td>
                <td className="py-1 pr-2">
                  <Input className="h-9" value={r.bio} onChange={(e) => setRow(r.key, { bio: e.target.value })} />
                </td>
                <td className="py-1">
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      title="Duplicate row"
                      onClick={() => setRows((rs) => {
                        const idx = rs.findIndex((x) => x.key === r.key);
                        const copy = { ...r, key: Math.random().toString(36).slice(2) };
                        return [...rs.slice(0, idx + 1), copy, ...rs.slice(idx + 1)];
                      })}
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive"
                      title="Delete row"
                      onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((x) => x.key !== r.key) : rs))}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setRows((rs) => [...rs, newRow()])} data-testid="bulk-add-row">
          <Plus className="w-4 h-4 mr-2" /> Add row
        </Button>
        <Button onClick={onCreateAll} disabled={creating} data-testid="bulk-create-all">
          {creating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Rocket className="w-4 h-4 mr-2" />}
          Create all
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        New kitchens stay hidden from customers until you publish them in the last step.
      </p>
    </Card>
  );
}

// ---------------- Step 2 ----------------
function LogoStep({
  chefs,
  onChefUpdated,
  onNext,
}: {
  chefs: DiscoverChefRow[];
  onChefUpdated: (id: string, photoUrl: string) => void;
  onNext: () => void;
}) {
  const { user } = useAuth();
  const [pool, setPool] = useState<Array<{ id: string; url: string; name: string }>>([]);
  const [uploading, setUploading] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [busyChef, setBusyChef] = useState<string | null>(null);
  const dragRef = useRef<string | null>(null);

  const addFiles = async (files: FileList | File[] | null) => {
    const list = Array.from(files ?? []).filter((f) => f.type.startsWith("image/"));
    if (list.length === 0) return;
    setUploading(true);
    for (const file of list) {
      try {
        const url = await uploadImage("chef-photos", user?.id ?? "admin", file);
        setPool((p) => [...p, { id: Math.random().toString(36).slice(2), url, name: file.name }]);
      } catch {
        toast.error(`Upload failed: ${file.name}`);
      }
    }
    setUploading(false);
  };

  const assign = async (chefId: string, url: string) => {
    setBusyChef(chefId);
    const { error } = await supabase.from("chefs").update({ photo_url: url }).eq("id", chefId);
    setBusyChef(null);
    if (error) return toast.error(error.message);
    onChefUpdated(chefId, url);
  };

  return (
    <div className="space-y-4">
      <Card className="p-4 space-y-3">
        <div className="font-semibold text-sm">Logo pool</div>
        <p className="text-xs text-muted-foreground">
          Upload many images at once, then click an image and click a chef card — or drag the image onto the card.
        </p>
        <div className="flex flex-wrap gap-2 items-center">
          <label className="inline-flex">
            <Button size="sm" variant="outline" asChild>
              <span className="cursor-pointer">
                {uploading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
                Upload images
              </span>
            </Button>
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => addFiles(e.target.files)}
              data-testid="logo-pool-input"
            />
          </label>
          <Input
            className="h-9 max-w-xs"
            placeholder="or paste an image URL / Ctrl+V"
            onPaste={(e) => {
              const files = Array.from(e.clipboardData.files);
              if (files.length) {
                e.preventDefault();
                addFiles(files);
              }
            }}
            onKeyDown={(e) => {
              const value = (e.target as HTMLInputElement).value.trim();
              if (e.key === "Enter" && value) {
                setPool((p) => [...p, { id: Math.random().toString(36).slice(2), url: value, name: "pasted URL" }]);
                (e.target as HTMLInputElement).value = "";
              }
            }}
          />
        </div>
        {pool.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {pool.map((p) => (
              <button
                key={p.id}
                draggable
                onDragStart={() => (dragRef.current = p.url)}
                onClick={() => setSelected((s) => (s === p.url ? null : p.url))}
                className={`rounded-xl overflow-hidden border-2 transition ${
                  selected === p.url ? "border-primary ring-2 ring-primary/30" : "border-transparent"
                }`}
                title={p.name}
              >
                <img src={p.url} alt={p.name} className="w-16 h-16 object-cover" />
              </button>
            ))}
          </div>
        )}
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {chefs.map((c) => (
          <Card
            key={c.id}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (dragRef.current) assign(c.id, dragRef.current);
            }}
            onClick={() => {
              if (selected) assign(c.id, selected);
            }}
            className="p-3 flex items-center gap-3 cursor-pointer"
          >
            {c.photo_url ? (
              <img src={c.photo_url} alt={c.name} className="w-14 h-14 rounded-xl object-cover" />
            ) : (
              <div className="w-14 h-14 rounded-xl bg-muted grid place-items-center">
                {busyChef === c.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ImageIcon className="w-4 h-4 text-muted-foreground" />
                )}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm truncate">{c.name}</div>
              <div className="text-xs text-muted-foreground truncate">{c.area}</div>
            </div>
            <label onClick={(e) => e.stopPropagation()}>
              <span className="text-xs font-semibold text-primary cursor-pointer">Upload</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setBusyChef(c.id);
                  try {
                    const url = await uploadImage("chef-photos", user?.id ?? "admin", file);
                    await assign(c.id, url);
                  } catch {
                    toast.error("Upload failed");
                  } finally {
                    setBusyChef(null);
                  }
                }}
              />
            </label>
          </Card>
        ))}
      </div>

      <Button onClick={onNext} data-testid="logos-next">
        Next: add dishes <ArrowRight className="w-4 h-4 ml-2" />
      </Button>
    </div>
  );
}

// ---------------- Step 3 ----------------
function DishStep({
  chefs,
  dishCounts,
  refreshCounts,
  onDone,
}: {
  chefs: DiscoverChefRow[];
  dishCounts: Record<string, number>;
  refreshCounts: () => void;
  onDone: () => void;
}) {
  const { user } = useAuth();
  const [idx, setIdx] = useState(0);
  const [drafts, setDrafts] = useState<DishDraft[]>([newDish()]);
  const [saving, setSaving] = useState(false);
  const [copyTargets, setCopyTargets] = useState<string[]>([]);
  const chef = chefs[idx];

  useEffect(() => {
    setCopyTargets([]);
  }, [idx]);

  if (!chef) return null;

  const setDraft = (key: string, patch: Partial<DishDraft>) =>
    setDrafts((ds) => ds.map((d) => (d.key === key ? { ...d, ...patch } : d)));

  const valid = drafts.filter((d) => d.name.trim() && Number(d.price) > 0);

  const rowsFor = (chefId: string) =>
    valid.map((d) => ({
      chef_id: chefId,
      name: d.name.trim(),
      description: d.description.trim() || null,
      price: Number(d.price),
      cuisine: d.cuisine || null,
      photo_url: d.photo_url,
      is_available: true,
    }));

  const save = async (targetIds: string[], clear: boolean) => {
    if (valid.length === 0) {
      toast.error("Add at least one dish with a name and price");
      return false;
    }
    setSaving(true);
    const { error } = await supabase.from("dishes").insert(targetIds.flatMap((id) => rowsFor(id)));
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return false;
    }
    refreshCounts();
    toast.success(
      `${valid.length} dish${valid.length > 1 ? "es" : ""} added to ${targetIds.length} kitchen${targetIds.length > 1 ? "s" : ""}`,
    );
    if (clear) setDrafts([newDish()]);
    return true;
  };

  const upload = async (key: string, file: File | null) => {
    if (!file) return;
    try {
      const url = await uploadImage("dish-photos", user?.id ?? "admin", file);
      setDraft(key, { photo_url: url });
    } catch {
      toast.error("Upload failed");
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs text-muted-foreground">
              Kitchen {idx + 1} of {chefs.length}
            </div>
            <div className="font-bold text-lg">{chef.name}</div>
            <div className="text-xs text-muted-foreground">
              {chef.area} · {dishCounts[chef.id] ?? 0} dishes saved
            </div>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={idx === 0} onClick={() => setIdx((i) => i - 1)}>
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={idx >= chefs.length - 1}
              onClick={() => setIdx((i) => i + 1)}
              data-testid="next-chef"
            >
              Next chef <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        </div>

        <div className="space-y-3">
          {drafts.map((d, i) => (
            <div key={d.key} className={`rounded-xl border p-3 space-y-2 ${i % 2 ? "bg-muted/30" : ""}`}>
              <div className="grid gap-2 sm:grid-cols-4">
                <Input
                  className="h-9 sm:col-span-2"
                  placeholder="Dish name"
                  value={d.name}
                  onChange={(e) => setDraft(d.key, { name: e.target.value })}
                  data-testid="bulk-dish-name"
                />
                <Input
                  className="h-9"
                  type="number"
                  placeholder="Price ৳"
                  value={d.price}
                  onChange={(e) => setDraft(d.key, { price: e.target.value })}
                />
                <select
                  className="h-9 rounded-xl border border-input bg-background px-3 text-sm"
                  value={d.cuisine}
                  onChange={(e) => setDraft(d.key, { cuisine: e.target.value })}
                >
                  <option value="">Category —</option>
                  {CUISINES.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <Input
                className="h-9"
                placeholder="Description"
                value={d.description}
                onChange={(e) => setDraft(d.key, { description: e.target.value })}
              />
              <div className="flex items-center gap-2">
                {d.photo_url ? (
                  <img src={d.photo_url} alt="" className="w-10 h-10 rounded-lg object-cover" />
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-muted grid place-items-center">
                    <Upload className="w-4 h-4 text-muted-foreground" />
                  </div>
                )}
                <Input
                  className="h-9 flex-1"
                  placeholder="Paste image URL or Ctrl+V"
                  value={d.photo_url ?? ""}
                  onChange={(e) => setDraft(d.key, { photo_url: e.target.value.trim() || null })}
                  onPaste={(e) => {
                    const file = Array.from(e.clipboardData.files)[0];
                    if (file && file.type.startsWith("image/")) {
                      e.preventDefault();
                      upload(d.key, file);
                    }
                  }}
                />
                <label className="text-xs font-semibold text-primary cursor-pointer shrink-0">
                  file
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => upload(d.key, e.target.files?.[0] ?? null)}
                  />
                </label>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive"
                  onClick={() => setDrafts((ds) => (ds.length > 1 ? ds.filter((x) => x.key !== d.key) : ds))}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setDrafts((ds) => [...ds, newDish()])}>
            <Plus className="w-4 h-4 mr-2" /> Add dish
          </Button>
          <Button onClick={() => save([chef.id], true)} disabled={saving} data-testid="save-dishes">
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
            Save to {chef.name}
          </Button>
          <Button
            variant="outline"
            disabled={saving}
            onClick={async () => {
              if (await save([chef.id], true)) setIdx((i) => Math.min(chefs.length - 1, i + 1));
            }}
          >
            Save & next chef <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      </Card>

      <Card className="p-4 space-y-3">
        <div className="font-semibold text-sm flex items-center gap-2">
          <Copy className="w-4 h-4" /> Copy these dishes to other kitchens
        </div>
        <p className="text-xs text-muted-foreground">
          Same dish sold by many kitchens? Pick them here — prices can be edited later per kitchen.
        </p>
        <div className="flex flex-wrap gap-2">
          {chefs
            .filter((c) => c.id !== chef.id)
            .map((c) => {
              const on = copyTargets.includes(c.id);
              return (
                <button
                  key={c.id}
                  onClick={() => setCopyTargets((t) => (on ? t.filter((x) => x !== c.id) : [...t, c.id]))}
                  className={`text-xs font-semibold rounded-full px-3 h-8 border transition ${
                    on ? "bg-primary text-primary-foreground border-primary" : "bg-background"
                  }`}
                >
                  {c.name}
                </button>
              );
            })}
        </div>
        <Button
          variant="outline"
          disabled={copyTargets.length === 0 || saving}
          onClick={() => save(copyTargets, false)}
          data-testid="copy-dishes"
        >
          <Copy className="w-4 h-4 mr-2" /> Copy to {copyTargets.length} kitchen{copyTargets.length === 1 ? "" : "s"}
        </Button>
      </Card>

      <Button onClick={onDone} data-testid="dishes-next">
        Next: review <ArrowRight className="w-4 h-4 ml-2" />
      </Button>
    </div>
  );
}

// ---------------- Step 4 ----------------
function ReviewStep({
  chefs,
  dishCounts,
  onBack,
  onPublished,
}: {
  chefs: DiscoverChefRow[];
  dishCounts: Record<string, number>;
  onBack: () => void;
  onPublished: () => void;
}) {
  const [publishing, setPublishing] = useState(false);
  const ready = useMemo(() => chefs.filter((c) => !!c.photo_url && (dishCounts[c.id] ?? 0) > 0), [chefs, dishCounts]);

  const publish = async () => {
    if (ready.length === 0) {
      toast.error("No kitchen has both a logo and dishes yet");
      return;
    }
    setPublishing(true);
    const { error } = await supabase
      .from("chefs")
      .update({ disabled: false })
      .in("id", ready.map((c) => c.id));
    setPublishing(false);
    if (error) return toast.error(error.message);
    onPublished();
  };

  return (
    <Card className="p-4 space-y-3">
      <div className="font-semibold text-sm">Review</div>
      <div className="divide-y">
        {chefs.map((c) => {
          const dishes = dishCounts[c.id] ?? 0;
          const ok = !!c.photo_url && dishes > 0;
          return (
            <div key={c.id} className="flex items-center gap-3 py-2">
              {c.photo_url ? (
                <img src={c.photo_url} alt={c.name} className="w-10 h-10 rounded-xl object-cover" />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-muted grid place-items-center">
                  <ImageIcon className="w-4 h-4 text-muted-foreground" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-sm truncate">{c.name}</div>
                <div className="text-xs text-muted-foreground">
                  {c.area} · {dishes} dishes {c.photo_url ? "" : "· no logo"}
                </div>
              </div>
              <Badge variant={ok ? "default" : "secondary"}>{ok ? "Ready" : "Incomplete"}</Badge>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={onBack}>
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to dishes
        </Button>
        <Button onClick={publish} disabled={publishing} data-testid="publish-all">
          {publishing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Rocket className="w-4 h-4 mr-2" />}
          Publish {ready.length} kitchen{ready.length === 1 ? "" : "s"}
        </Button>
      </div>
    </Card>
  );
}
