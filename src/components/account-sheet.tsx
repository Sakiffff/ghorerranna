import { useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ChefHat, LogOut, Pencil, ChevronRight, MessageCircle, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { EnablePushButton } from "@/components/enable-push-button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useEffect } from "react";

export function AccountSheet({
  open,
  onOpenChange,
  user,
  isChef,
  onEditName,
  onOpenChefDash,
  onBecomeChef,
  onSignOut,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  user: { id?: string; email?: string } | null;
  isChef: boolean;
  onEditName: () => void;
  onOpenChefDash: () => void;
  onBecomeChef: () => void;
  onSignOut: () => void;
}) {
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [tab, setTab] = useState<"account" | "contact">("account");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!user?.id || !open) return;
    supabase
      .from("profiles")
      .select("display_name")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => setDisplayName(data?.display_name ?? null));
  }, [user?.id, open]);

  const initial = (displayName || user?.email || "?").trim().charAt(0).toUpperCase();
  const shownName = displayName || user?.email?.split("@")[0] || "Your profile";

  const sendContact = async () => {
    if (!user?.id) return;
    const s = subject.trim();
    const m = message.trim();
    if (!s || !m) {
      toast.error("Please add a subject and message");
      return;
    }
    if (s.length > 120 || m.length > 2000) {
      toast.error("Message too long");
      return;
    }
    setSending(true);
    const { error } = await supabase.from("disputes").insert({
      customer_id: user.id,
      subject: `Contact: ${s}`,
      description: m,
      status: "open",
      order_id: null,
    });
    setSending(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Message sent — we'll get back to you soon");
    setSubject("");
    setMessage("");
    setTab("account");
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md p-0 flex flex-col">
        <SheetHeader className="px-5 pt-5 pb-3">
          <SheetTitle className="sr-only">Account</SheetTitle>
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-full bg-gradient-to-br from-mango via-primary to-turmeric text-cocoa font-display font-black text-2xl grid place-items-center shadow-md">
              {initial}
            </div>
            <div className="min-w-0 flex-1 text-left">
              <div className="font-display font-bold text-cocoa text-lg truncate">{shownName}</div>
              <div className="text-xs text-muted-foreground truncate">{user?.email}</div>
              {isChef && (
                <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold bg-leaf/15 text-leaf border border-leaf/30 rounded-full px-2 py-0.5">
                  <ChefHat className="w-3 h-3" /> Home Chef
                </span>
              )}
            </div>
          </div>
        </SheetHeader>

        {/* Tabs */}
        <div className="px-5 pt-1">
          <div className="grid grid-cols-2 bg-cream rounded-full p-1 border border-border">
            <button
              onClick={() => setTab("account")}
              className={`text-xs font-bold py-2 rounded-full transition ${tab === "account" ? "bg-card text-cocoa shadow-sm" : "text-muted-foreground"}`}
            >
              Account
            </button>
            <button
              onClick={() => setTab("contact")}
              className={`text-xs font-bold py-2 rounded-full transition ${tab === "contact" ? "bg-card text-cocoa shadow-sm" : "text-muted-foreground"}`}
            >
              Contact us
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto px-3 pt-3 pb-6">
          {tab === "account" ? (
            <div className="space-y-1">
              <Row icon={<Pencil className="w-4 h-4" />} label="Edit name" onClick={() => { onOpenChange(false); setTimeout(onEditName, 50); }} />
              {isChef ? (
                <Row icon={<ChefHat className="w-4 h-4" />} label="Chef dashboard" sub="Manage your kitchen & orders" onClick={() => { onOpenChange(false); setTimeout(onOpenChefDash, 50); }} />
              ) : (
                <Row icon={<ChefHat className="w-4 h-4" />} label="I cook at home&nbsp;" sub="List your kitchen on GhorerRanna" highlight onClick={() => { onOpenChange(false); setTimeout(onBecomeChef, 50); }} />
              )}
              <Row icon={<MessageCircle className="w-4 h-4" />} label="Contact us" sub="Send the team a message" onClick={() => setTab("contact")} />
              <div className="pt-1"><EnablePushButton /></div>
              <button
                onClick={() => { onOpenChange(false); setTimeout(onSignOut, 50); }}
                className="mt-3 w-full flex items-center gap-2 px-4 py-2.5 text-sm text-muted-foreground hover:text-destructive hover:bg-cream/60 rounded-xl transition"
              >
                <LogOut className="w-4 h-4" /> Log out
              </button>
            </div>
          ) : (
            <div className="space-y-3 px-2">
              <div className="text-xs text-muted-foreground">
                Have a question, complaint, or suggestion? Send us a message and our team will reply.
              </div>
              <div>
                <label className="text-xs font-semibold text-cocoa block mb-1">Subject</label>
                <Input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value.slice(0, 120))}
                  placeholder="What's this about?"
                  maxLength={120}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-cocoa block mb-1">Message</label>
                <Textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value.slice(0, 2000))}
                  placeholder="Type your message here…"
                  rows={6}
                  maxLength={2000}
                />
                <div className="text-[10px] text-muted-foreground mt-1 text-right">{message.length}/2000</div>
              </div>
              <Button onClick={sendContact} disabled={sending || !user?.id} className="w-full">
                <Send className="w-4 h-4 mr-2" /> {sending ? "Sending…" : "Send message"}
              </Button>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Row({ icon, label, sub, onClick, highlight }: { icon: React.ReactNode; label: string; sub?: string; onClick: () => void; highlight?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-3 text-left rounded-xl hover:bg-cream transition group ${highlight ? "text-leaf" : "text-cocoa"}`}
    >
      <span className={`w-9 h-9 rounded-full grid place-items-center shrink-0 ${highlight ? "bg-leaf/15 text-leaf" : "bg-cream text-cocoa border border-border"}`}>
        {icon}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-semibold truncate">{label}</span>
        {sub && <span className="block text-[11px] text-muted-foreground truncate">{sub}</span>}
      </span>
      <ChevronRight className="w-4 h-4 text-muted-foreground opacity-60 group-hover:translate-x-0.5 transition" />
    </button>
  );
}
