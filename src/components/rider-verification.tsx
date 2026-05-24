import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { ShieldCheck, Upload, CheckCircle2, Clock } from "lucide-react";
import type { RiderRow } from "@/lib/data";

type Slot = "nid_front_url" | "nid_back_url" | "selfie_url";

const SLOTS: { key: Slot; label: string; hint: string }[] = [
  { key: "nid_front_url", label: "NID — front", hint: "Photo of the front side" },
  { key: "nid_back_url", label: "NID — back", hint: "Photo of the back side" },
  { key: "selfie_url", label: "Selfie holding NID", hint: "Hold the card next to your face" },
];

export function RiderVerification({
  rider,
  userId,
  onChange,
}: {
  rider: RiderRow;
  userId: string;
  onChange: () => void;
}) {
  const [busy, setBusy] = useState<Slot | null>(null);
  const [signed, setSigned] = useState<Record<Slot, string | null>>({
    nid_front_url: null,
    nid_back_url: null,
    selfie_url: null,
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const out: Record<Slot, string | null> = {
        nid_front_url: null,
        nid_back_url: null,
        selfie_url: null,
      };
      for (const s of SLOTS) {
        const path = rider[s.key];
        if (!path) continue;
        const { data } = await supabase.storage.from("rider-docs").createSignedUrl(path, 600);
        out[s.key] = data?.signedUrl ?? null;
      }
      if (!cancelled) setSigned(out);
    })();
    return () => { cancelled = true; };
  }, [rider]);

  const upload = async (slot: Slot, file: File) => {
    if (file.size > 5 * 1024 * 1024) return toast.error("Max 5MB");
    setBusy(slot);
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${userId}/${slot}-${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage.from("rider-docs").upload(path, file, { upsert: true });
    if (upErr) {
      setBusy(null);
      return toast.error(upErr.message);
    }
    const patch: Record<string, string> = { [slot]: path };
    const { error } = await supabase.from("riders").update(patch as never).eq("id", rider.id);
    setBusy(null);
    if (error) return toast.error(error.message);
    toast.success("Uploaded · admin will review");
    onChange();
  };

  const allUploaded = SLOTS.every((s) => rider[s.key]);
  const verified = rider.verified;

  return (
    <section className="mb-6 bg-background rounded-2xl border border-border p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className={`w-4 h-4 ${verified ? "text-leaf" : "text-muted-foreground"}`} />
          <h2 className="font-display font-bold text-cocoa">Identity verification</h2>
        </div>
        {verified ? (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-leaf text-cream">
            <CheckCircle2 className="w-3 h-3" /> Verified
          </span>
        ) : allUploaded ? (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-mango text-cocoa">
            <Clock className="w-3 h-3" /> Pending review
          </span>
        ) : (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cream border border-border text-cocoa">
            Action needed
          </span>
        )}
      </div>

      <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
        {SLOTS.map((s) => {
          const hasFile = !!rider[s.key];
          const url = signed[s.key];
          return (
            <div key={s.key} className="rounded-xl border border-border bg-cream/40 p-2.5">
              <Label className="text-[11px] font-bold text-cocoa">{s.label}</Label>
              {hasFile && url ? (
                <a href={url} target="_blank" rel="noreferrer" className="block mt-1.5">
                  <img src={url} alt={s.label} className="w-full h-20 object-cover rounded-lg" />
                </a>
              ) : (
                <div className="text-[10px] text-muted-foreground mt-0.5">{s.hint}</div>
              )}
              <label className="mt-2 flex items-center justify-center gap-1 cursor-pointer rounded-full bg-cocoa text-cream text-[11px] font-bold py-1.5 hover:bg-leaf transition-colors">
                <Upload className="w-3 h-3" />
                {busy === s.key ? "Uploading…" : hasFile ? "Replace" : "Upload"}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  disabled={busy !== null}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) upload(s.key, f);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          );
        })}
      </div>
    </section>
  );
}
