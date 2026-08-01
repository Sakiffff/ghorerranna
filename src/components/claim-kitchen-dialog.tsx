import { useState } from "react";
import { Loader2, ShieldCheck, Upload } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { uploadImage } from "@/lib/data";
import { useAuth } from "@/lib/auth";

/** "Claim this Kitchen" — a Discover listing becomes a Partner once admin approves. */
export function ClaimKitchenDialog({
  chefId,
  chefName,
  open,
  onOpenChange,
}: {
  chefId: string;
  chefName: string;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState(user?.email ?? "");
  const [note, setNote] = useState("");
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const onFile = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImage("chef-photos", user?.id ?? "claims", file);
      setProofUrl(url);
      toast.success("Proof uploaded");
    } catch {
      toast.error("Upload failed — try a smaller image");
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    if (!name.trim() || !phone.trim() || !email.trim()) {
      toast.error("Name, phone and email are required");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("discover_claims").insert({
      chef_id: chefId,
      user_id: user?.id ?? null,
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      proof_url: proofUrl,
      proof_note: note.trim() || null,
    });
    setSaving(false);
    if (error) {
      toast.error(error.message || "Couldn't send your claim");
      return;
    }
    toast.success("Claim submitted", { description: "Our team will review and contact you." });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-3xl">
        <DialogHeader>
          <DialogTitle className="font-display font-black text-2xl text-cocoa inline-flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-leaf" /> Claim this Kitchen
          </DialogTitle>
          <DialogDescription>
            Are you the owner of {chefName}? Verify and take full control of this listing as a GhorerRanna Partner.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor="ck-name">Your name</Label>
            <Input id="ck-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="ck-phone">Phone</Label>
            <Input id="ck-phone" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" />
          </div>
          <div>
            <Label htmlFor="ck-email">Email</Label>
            <Input id="ck-email" value={email} onChange={(e) => setEmail(e.target.value)} inputMode="email" />
          </div>
          <div>
            <Label>Proof of ownership</Label>
            <label className="mt-1 flex items-center gap-2 rounded-2xl border border-dashed border-border px-3 py-3 text-sm text-muted-foreground cursor-pointer hover:border-primary">
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              {proofUrl ? "Proof attached — tap to replace" : "Upload a photo (NID, shop sign, receipt)"}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
            </label>
          </div>
          <div>
            <Label htmlFor="ck-note">Anything else? (optional)</Label>
            <Textarea id="ck-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <button
            onClick={submit}
            disabled={saving}
            className="w-full bg-cocoa text-cream font-bold py-3 rounded-full hover:bg-leaf transition disabled:opacity-60 inline-flex items-center justify-center gap-2"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />} Submit claim
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
