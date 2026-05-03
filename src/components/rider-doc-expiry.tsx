import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { ShieldAlert, CalendarDays } from "lucide-react";

type Props = {
  riderId: string;
  licenseExpiry: string | null;
  nidExpiry: string | null;
  onChange?: () => void;
};

function status(date: string | null) {
  if (!date) return { label: "Not set", tone: "muted" };
  const days = Math.ceil((new Date(date).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (days < 0) return { label: `Expired ${-days}d ago`, tone: "danger" };
  if (days <= 30) return { label: `Expires in ${days}d`, tone: "warn" };
  return { label: `Valid · ${days}d left`, tone: "ok" };
}

const toneClass: Record<string, string> = {
  muted: "text-muted-foreground",
  ok: "text-leaf",
  warn: "text-mango",
  danger: "text-destructive",
};

export function RiderDocExpiry({ riderId, licenseExpiry, nidExpiry, onChange }: Props) {
  const [lic, setLic] = useState(licenseExpiry ?? "");
  const [nid, setNid] = useState(nidExpiry ?? "");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    const { error } = await supabase
      .from("riders")
      .update({
        license_expiry: lic || null,
        nid_expiry: nid || null,
      })
      .eq("id", riderId);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Document dates saved");
    onChange?.();
  };

  const lStat = status(lic || null);
  const nStat = status(nid || null);

  return (
    <div className="rounded-2xl border bg-card p-4 mb-4">
      <div className="flex items-center gap-2 mb-3">
        <ShieldAlert className="w-5 h-5 text-mango" />
        <h3 className="font-display font-bold text-lg">Document Expiry</h3>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <Label className="text-xs flex items-center gap-1.5"><CalendarDays className="w-3.5 h-3.5" /> Driver's License</Label>
          <Input type="date" value={lic} onChange={(e) => setLic(e.target.value)} />
          <p className={`mt-1 text-xs font-semibold ${toneClass[lStat.tone]}`}>{lStat.label}</p>
        </div>
        <div>
          <Label className="text-xs flex items-center gap-1.5"><CalendarDays className="w-3.5 h-3.5" /> NID</Label>
          <Input type="date" value={nid} onChange={(e) => setNid(e.target.value)} />
          <p className={`mt-1 text-xs font-semibold ${toneClass[nStat.tone]}`}>{nStat.label}</p>
        </div>
      </div>
      <Button onClick={save} disabled={busy} className="mt-3">Save dates</Button>
    </div>
  );
}
