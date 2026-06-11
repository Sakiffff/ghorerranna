import { useEffect, useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Bell, ChefHat, LogOut, Pencil, ChevronRight, BadgeCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { EnablePushButton } from "@/components/enable-push-button";

type Notif = {
  id: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  created_at: string;
};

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
  const [notifs, setNotifs] = useState<Notif[]>([]);
  const [tab, setTab] = useState<"account" | "notifications">("account");

  useEffect(() => {
    if (!user?.id || !open) return;
    supabase
      .from("profiles")
      .select("display_name")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => setDisplayName(data?.display_name ?? null));
    supabase
      .from("notifications")
      .select("id, title, body, link, read, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(30)
      .then(({ data }) => setNotifs((data ?? []) as Notif[]));
  }, [user?.id, open]);

  const unread = notifs.filter((n) => !n.read).length;
  const initial = (displayName || user?.email || "?").trim().charAt(0).toUpperCase();
  const shownName = displayName || user?.email?.split("@")[0] || "Your profile";

  const markAllRead = async () => {
    if (!user?.id || unread === 0) return;
    await supabase.from("notifications").update({ read: true }).eq("user_id", user.id).eq("read", false);
    setNotifs((p) => p.map((n) => ({ ...n, read: true })));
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
              onClick={() => {
                setTab("notifications");
                markAllRead();
              }}
              className={`relative text-xs font-bold py-2 rounded-full transition ${tab === "notifications" ? "bg-card text-cocoa shadow-sm" : "text-muted-foreground"}`}
            >
              Notifications
              {unread > 0 && (
                <span className="ml-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-leaf text-cream text-[10px] font-black">
                  {unread}
                </span>
              )}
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
              <Row icon={<BadgeCheck className="w-4 h-4" />} label="Notifications" sub={unread > 0 ? `${unread} unread` : "All caught up"} onClick={() => { setTab("notifications"); markAllRead(); }} />
              <div className="pt-1"><EnablePushButton /></div>
              <button
                onClick={() => { onOpenChange(false); setTimeout(onSignOut, 50); }}
                className="mt-3 w-full flex items-center gap-2 px-4 py-2.5 text-sm text-muted-foreground hover:text-destructive hover:bg-cream/60 rounded-xl transition"
              >
                <LogOut className="w-4 h-4" /> Log out
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {notifs.length === 0 ? (
                <div className="px-3 py-12 text-center text-sm text-muted-foreground">
                  No notifications yet
                </div>
              ) : notifs.map((n) => (
                <div key={n.id} className={`px-3 py-2.5 rounded-xl border ${n.read ? "border-border bg-card" : "border-mango/40 bg-mango/10"}`}>
                  <div className="font-semibold text-sm text-cocoa">{n.title}</div>
                  {n.body && <div className="text-xs text-muted-foreground mt-0.5">{n.body}</div>}
                  <div className="text-[10px] text-muted-foreground mt-1">{new Date(n.created_at).toLocaleString()}</div>
                </div>
              ))}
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
