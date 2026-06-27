import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { useChefOrders, useMyRider, useRiderJobs, useIsAdmin } from "@/lib/data";
import { supabase } from "@/integrations/supabase/client";
import { ChefHat, LogOut, Pencil, ChevronRight, MessageCircle, Shield } from "lucide-react";
import { EnablePushButton } from "@/components/enable-push-button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { getMyMealPrefs, saveMyMealPrefs } from "@/lib/meal-prefs.functions";
import defaultAvatar from "@/assets/default-avatar.png.asset.json";
import premiumAvatar from "@/assets/premium-avatar.png.asset.json";

const DEFAULT_AVATAR_URL = defaultAvatar.url;
const PREMIUM_AVATAR_URL = premiumAvatar.url;
import { Switch } from "@/components/ui/switch";


type AccountCache = { isChef: boolean; isRider: boolean; displayName: string | null };

function readAccountCache(cacheKey: string | null): AccountCache | null {
  if (typeof window === "undefined" || !cacheKey) return null;
  try {
    const raw = localStorage.getItem(cacheKey);
    return raw ? (JSON.parse(raw) as AccountCache) : null;
  } catch {
    return null;
  }
}

export function AccountPanel({
  onOpenChefDash,
  onBecomeChef,
  onOpenRiderDash,
}: {
  onOpenChefDash?: () => void;
  onBecomeChef?: () => void;
  onOpenRiderDash?: () => void;
}) {
  const { user, signOut, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { myChefs, orders, loading: chefsLoading } = useChefOrders();
  const { rider, loading: riderLoading } = useMyRider();
  const { available: availableJobs } = useRiderJobs(rider);
  const { isAdmin } = useIsAdmin();
  const cacheKey = user?.id ? `ghorer:account-roles:${user.id}` : null;
  const [cached, setCached] = useState<AccountCache | null>(() => readAccountCache(cacheKey));
  const activeCached = cached ?? readAccountCache(cacheKey);
  const liveIsChef = myChefs.length > 0;
  const liveIsRider = !!rider;
  const rolesLoading = authLoading || chefsLoading || riderLoading;
  // Use cache while live role queries are loading; once loaded, prefer live values.
  const isChef = chefsLoading ? (activeCached?.isChef ?? false) : liveIsChef;
  const isRider = riderLoading ? (activeCached?.isRider ?? false) : liveIsRider;
  const [pendingPlanCount, setPendingPlanCount] = useState(0);
  const chefPendingCount = orders.reduce(
    (acc, o) => acc + o.order_groups.filter((g) => g.status !== "Delivered").length,
    0,
  ) + pendingPlanCount;
  const riderAvailableCount = availableJobs.length;

  const [displayName, setDisplayName] = useState<string | null>(activeCached?.displayName ?? null);
  const [tab, setTab] = useState<"account" | "contact">("account");
  const [contactSubject, setContactSubject] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactSending, setContactSending] = useState(false);
  const [myQueries, setMyQueries] = useState<Array<{
    id: string;
    subject: string;
    description: string;
    status: string;
    created_at: string;
    admin_reply: string | null;
    admin_replied_at: string | null;
  }>>([]);
  const [queriesLoading, setQueriesLoading] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [mealEnabled, setMealEnabled] = useState(true);
  const [meals, setMeals] = useState({
    breakfast: { start: "08:00", end: "10:00" },
    lunch: { start: "13:00", end: "15:00" },
    dinner: { start: "20:00", end: "22:00" },
  });
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [orderCount, setOrderCount] = useState(0);
  const [selectedAvatar, setSelectedAvatar] = useState<string>(DEFAULT_AVATAR_URL);
  const [customAvatars, setCustomAvatars] = useState<{ id: string; image_url: string; label: string; min_orders: number; requires_chef: boolean }[]>([]);

  useEffect(() => {
    if (!cacheKey || typeof window === "undefined") {
      setCached(null);
      return;
    }
    try {
      const raw = localStorage.getItem(cacheKey);
      setCached(raw ? (JSON.parse(raw) as { isChef: boolean; isRider: boolean; displayName: string | null }) : null);
    } catch {
      setCached(null);
    }
  }, [cacheKey]);

  useEffect(() => {
    if (!displayName && activeCached?.displayName) setDisplayName(activeCached.displayName);
  }, [activeCached?.displayName, displayName]);

  useEffect(() => {
    if (!user?.id) return;
    supabase.from("profiles").select("display_name, phone, avatar_url").eq("id", user.id).maybeSingle().then(({ data }) => {
      setDisplayName(data?.display_name ?? null);
      if (data?.phone) setContactPhone((p) => p || data.phone!);
      setAvatarUrl(data?.avatar_url ?? null);
    });
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("customer_id", user.id).then(({ count }) => setOrderCount(count ?? 0));
    supabase.from("custom_avatars").select("id, image_url, label, min_orders, requires_chef").eq("active", true).order("min_orders", { ascending: true }).then(({ data }) => setCustomAvatars(data ?? []));
  }, [user?.id]);

  // Pending catering / daily-meal-plan orders for this user's kitchens — rolls up into chef dashboard badge.
  useEffect(() => {
    const chefIds = myChefs.map((c) => c.id);
    if (chefIds.length === 0) { setPendingPlanCount(0); return; }
    let active = true;
    const load = async () => {
      const { count } = await supabase
        .from("daily_meal_orders")
        .select("id", { count: "exact", head: true })
        .in("chef_id", chefIds)
        .eq("status", "pending");
      if (active) setPendingPlanCount(count ?? 0);
    };
    load();
    const ch = supabase
      .channel(`account-plan-pending-${chefIds.join("-")}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "daily_meal_orders" }, () => load())
      .subscribe();
    return () => { active = false; supabase.removeChannel(ch); };
  }, [myChefs]);


  const loadMyQueries = async () => {
    if (!user?.id) return;
    setQueriesLoading(true);
    const { data } = await supabase
      .from("disputes")
      .select("id, subject, description, status, created_at, admin_reply, admin_replied_at")
      .eq("customer_id", user.id)
      .is("order_id", null)
      .order("created_at", { ascending: false })
      .limit(20);
    setMyQueries((data ?? []) as any);
    setQueriesLoading(false);
  };

  useEffect(() => {
    if (tab === "contact") {
      loadMyQueries();
      // Mark all replies as seen
      if (user?.id) {
        try { localStorage.setItem(`ghorer:contact-seen:${user.id}`, String(Date.now())); } catch { /* ignore */ }
        window.dispatchEvent(new Event("ghorer:contact-seen"));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, user?.id]);

  const seenKey = user?.id ? `ghorer:contact-seen:${user.id}` : null;
  const lastSeen = (() => {
    if (!seenKey || typeof window === "undefined") return 0;
    try { return Number(localStorage.getItem(seenKey) || 0); } catch { return 0; }
  })();
  const unreadReplies = myQueries.filter(
    (q) => q.admin_replied_at && new Date(q.admin_replied_at).getTime() > lastSeen,
  ).length;

  // Keep role+name cache fresh so next mount renders instantly with no flicker.
  useEffect(() => {
    if (!cacheKey || rolesLoading) return;
    try {
      localStorage.setItem(
        cacheKey,
        JSON.stringify({ isChef: liveIsChef, isRider: liveIsRider, displayName }),
      );
    } catch {
      /* ignore */
    }
  }, [cacheKey, rolesLoading, liveIsChef, liveIsRider, displayName]);

  if ((authLoading && !user) || (user && rolesLoading && !(activeCached?.isChef || activeCached?.isRider))) return <AccountPanelSkeleton />;

  if (!user) {
    return (
      <div className="px-5 pt-12 pb-24 text-center">
        <h1 className="font-display text-3xl font-black text-cocoa">Log in</h1>
        <p className="text-sm text-muted-foreground mt-1">Log in to view your account.</p>
        <Button onClick={() => navigate({ to: "/auth" })} className="mt-5 rounded-full bg-cocoa text-cream hover:bg-leaf">
          Log in
        </Button>
      </div>
    );
  }

  const initial = (displayName || user?.email || "?").trim().charAt(0).toUpperCase();
  const shownName = displayName || user?.email?.split("@")[0] || "Your profile";

  const sendContact = async () => {
    if (!user?.id) return;
    const s = contactSubject.trim();
    const m = contactMessage.trim();
    const ph = contactPhone.trim();
    if (!s || !m) return toast.error("Please add a subject and message");
    if (!ph) return toast.error("Phone number is required so we can reach you");
    if (!/^[+0-9\s-]{7,20}$/.test(ph)) return toast.error("Please enter a valid phone number");
    if (s.length > 120 || m.length > 2000) return toast.error("Message too long");
    setContactSending(true);
    const { error } = await supabase.from("disputes").insert({
      customer_id: user.id,
      subject: `Contact: ${s}`,
      description: m,
      status: "open",
      order_id: null,
      contact_phone: ph,
    });
    if (!error) {
      // Remember phone on profile so future contacts auto-fill
      await supabase.from("profiles").update({ phone: ph }).eq("id", user.id);
    }
    setContactSending(false);
    if (error) return toast.error(error.message);
    toast.success("Message sent — we'll get back to you soon");
    setContactSubject("");
    setContactMessage("");
    loadMyQueries();
  };

  const openEdit = async () => {
    const { data } = await supabase.from("profiles").select("display_name, avatar_url").eq("id", user.id).maybeSingle();
    setEditName(data?.display_name ?? "");
    setSelectedAvatar(data?.avatar_url || DEFAULT_AVATAR_URL);
    setNewPassword("");
    setConfirmPassword("");
    setEditOpen(true);
    try {
      const { prefs } = await getMyMealPrefs();
      if (prefs) {
        setMealEnabled(!!prefs.enabled);
        const t = (v: string | null, fb: string) => (v ? v.slice(0, 5) : fb);
        setMeals({
          breakfast: { start: t(prefs.breakfast_start, "08:00"), end: t(prefs.breakfast_end, "10:00") },
          lunch: { start: t(prefs.lunch_start, "13:00"), end: t(prefs.lunch_end, "15:00") },
          dinner: { start: t(prefs.dinner_start, "20:00"), end: t(prefs.dinner_end, "22:00") },
        });
      }
    } catch { /* ignore */ }
  };

  const save = async () => {
    const trimmed = editName.trim();
    if (!trimmed) return toast.error("Name can't be empty");
    if (newPassword || confirmPassword) {
      if (newPassword.length < 6) return toast.error("Password must be at least 6 characters");
      if (newPassword !== confirmPassword) return toast.error("Passwords do not match");
    }
    setSaving(true);
    const { error } = await supabase.from("profiles").update({ display_name: trimmed, avatar_url: selectedAvatar }).eq("id", user.id);
    if (error) {
      setSaving(false);
      return toast.error(error.message);
    }
    setDisplayName(trimmed);
    setAvatarUrl(selectedAvatar);
    try {
      await saveMyMealPrefs({
        data: {
          breakfast_start: mealEnabled ? meals.breakfast.start : null,
          breakfast_end: mealEnabled ? meals.breakfast.end : null,
          lunch_start: mealEnabled ? meals.lunch.start : null,
          lunch_end: mealEnabled ? meals.lunch.end : null,
          dinner_start: mealEnabled ? meals.dinner.start : null,
          dinner_end: mealEnabled ? meals.dinner.end : null,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Dhaka",
          enabled: mealEnabled,
        },
      });
    } catch (e: any) {
      setSaving(false);
      return toast.error(e?.message || "Could not save meal times");
    }
    if (newPassword) {
      const { error: pwErr } = await supabase.auth.updateUser({ password: newPassword });
      if (pwErr) {
        setSaving(false);
        return toast.error(pwErr.message);
      }
      toast.success("Profile & meal times updated");
    } else {
      toast.success("Profile updated");
    }
    setSaving(false);
    setEditOpen(false);
  };



  return (
    <div className="pt-6 pb-24">
      {/* Editorial header — flat, no gradient avatar */}
      <div className="px-5">
        <div className="flex items-center gap-3">
          <img src={avatarUrl || DEFAULT_AVATAR_URL} alt="Profile" className="w-12 h-12 rounded-full object-cover" />
          <div className="min-w-0 flex-1">
            <div className="font-display font-bold text-cocoa text-[17px] leading-tight truncate">{shownName}</div>
            <div className="text-[12px] text-muted-foreground truncate">{user?.email}</div>
          </div>
          {isChef && (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-leaf border border-leaf/40 rounded-full px-2 py-0.5">
              <ChefHat className="w-3 h-3" /> Chef
            </span>
          )}
        </div>
      </div>

      {/* Underline-style segmented control */}
      <div className="px-5 pt-5">
        <div className="flex gap-6 border-b border-border">
          {(["account", "contact"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`relative pb-2.5 text-[13px] font-semibold tracking-tight transition-colors ${
                tab === t ? "text-cocoa" : "text-muted-foreground hover:text-cocoa"
              }`}
            >
              {t === "account" ? "Account" : "Contact us"}
              {t === "contact" && unreadReplies > 0 && (
                <span className="ml-1.5 inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-leaf text-cream text-[9px] font-black align-middle">
                  {unreadReplies > 9 ? "9+" : unreadReplies}
                </span>
              )}
              {tab === t && <span className="absolute -bottom-px left-0 right-0 h-[2px] bg-cocoa" />}
            </button>
          ))}
        </div>
      </div>

      <div className="px-3 pt-3">
        {tab === "account" ? (
          <div className="space-y-1">
            <Row icon={<Pencil className="w-4 h-4" />} label="Edit profile" onClick={openEdit} />
            {isChef ? (
              onOpenChefDash && <Row icon={<ChefHat className="w-4 h-4" />} label="Chef dashboard" sub="Manage your kitchen & orders" onClick={onOpenChefDash} badge={chefPendingCount} />
            ) : (
              onBecomeChef && <Row icon={<ChefHat className="w-4 h-4" />} label="I cook at home&nbsp;" sub="List your kitchen on GhorerRanna" highlight onClick={onBecomeChef} />
            )}
            <Row
              icon={<MessageCircle className="w-4 h-4" />}
              label="Contact us"
              sub={unreadReplies > 0 ? `${unreadReplies} new repl${unreadReplies === 1 ? "y" : "ies"} from the team` : "Send the team a message"}
              onClick={() => setTab("contact")}
              badge={unreadReplies}
            />
            {isAdmin && (
              <Row
                icon={<Shield className="w-4 h-4" />}
                label="Admin panel"
                sub="Manage the platform"
                onClick={() => navigate({ to: "/admin" })}
              />
            )}
            <div className="pt-1 px-2"><EnablePushButton /></div>
            <button
              onClick={async () => { await signOut(); toast("Signed out"); }}
              className="mt-3 w-full flex items-center gap-2 px-4 py-2.5 text-sm text-muted-foreground hover:text-destructive hover:bg-cream/60 rounded-xl transition"
            >
              <LogOut className="w-4 h-4" /> Log out
            </button>
          </div>
        ) : (
          <div className="px-2 pt-2">
            {/* Compose card — flat, sharp corners on outer, subtle borders */}
            <section className="border border-border bg-card">
              <header className="px-4 py-3 border-b border-border flex items-baseline justify-between">
                <h2 className="font-display text-[15px] font-bold text-cocoa tracking-tight">Send a message</h2>
                <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Support</span>
              </header>
              <div className="p-4 space-y-3.5">
                <div>
                  <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block mb-1.5">Subject</Label>
                  <Input
                    value={contactSubject}
                    onChange={(e) => setContactSubject(e.target.value.slice(0, 120))}
                    placeholder="What's this about?"
                    maxLength={120}
                    className="rounded-none border-0 border-b border-border focus-visible:ring-0 focus-visible:border-cocoa px-0 h-9"
                  />
                </div>
                <div>
                  <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block mb-1.5">
                    Phone <span className="text-destructive normal-case">*</span>
                  </Label>
                  <Input
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value.slice(0, 20))}
                    placeholder="01XXXXXXXXX"
                    required
                    maxLength={20}
                    className="rounded-none border-0 border-b border-border focus-visible:ring-0 focus-visible:border-cocoa px-0 h-9"
                  />
                  <div className="text-[10px] text-muted-foreground mt-1">Required — so our team can reach you.</div>
                </div>
                <div>
                  <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block mb-1.5">Message</Label>
                  <Textarea
                    value={contactMessage}
                    onChange={(e) => setContactMessage(e.target.value.slice(0, 2000))}
                    placeholder="Type your message here…"
                    rows={5}
                    maxLength={2000}
                    className="rounded-none border border-border focus-visible:ring-0 focus-visible:border-cocoa resize-none"
                  />
                  <div className="text-[10px] text-muted-foreground mt-1 text-right tabular-nums">{contactMessage.length}/2000</div>
                </div>
                <Button
                  onClick={sendContact}
                  disabled={contactSending || !user?.id}
                  className="w-full rounded-none bg-cocoa hover:bg-leaf text-cream h-10 font-semibold tracking-tight"
                >
                  {contactSending ? "Sending…" : "Send message"}
                </Button>
              </div>
            </section>

            {/* Conversation log */}
            <section className="mt-6">
              <div className="flex items-baseline justify-between mb-3 px-1">
                <h2 className="font-display text-[13px] font-bold uppercase tracking-[0.14em] text-cocoa">
                  Previous queries &amp; replies
                </h2>
                {myQueries.length > 0 && (
                  <span className="text-[10px] text-muted-foreground tabular-nums">{myQueries.length} total</span>
                )}
              </div>
              {queriesLoading ? (
                <div className="text-xs text-muted-foreground px-1">Loading…</div>
              ) : myQueries.length === 0 ? (
                <div className="text-xs text-muted-foreground px-1">No previous messages yet.</div>
              ) : (
                <ol className="relative border-l border-border ml-2 pl-4 space-y-5">
                  {myQueries.map((q) => {
                    const isUnread = q.admin_replied_at && new Date(q.admin_replied_at).getTime() > lastSeen;
                    return (
                      <li key={q.id} className="relative">
                        <span className={`absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full ring-2 ring-background ${isUnread ? "bg-leaf" : "bg-border"}`} />
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="text-[13px] font-semibold text-cocoa truncate">
                            {q.subject.replace(/^Contact:\s*/, "")}
                          </h3>
                          <time className="text-[10px] text-muted-foreground shrink-0 tabular-nums">
                            {new Date(q.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                          </time>
                        </div>
                        <p className="text-[12px] text-cocoa/80 whitespace-pre-wrap mt-1 leading-relaxed">{q.description}</p>
                        {q.admin_reply ? (
                          <div className="mt-2 border-l-2 border-leaf pl-3 py-1">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-leaf">
                              Team reply{q.admin_replied_at ? ` · ${new Date(q.admin_replied_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}` : ""}
                            </div>
                            <p className="text-[12px] text-cocoa whitespace-pre-wrap mt-0.5 leading-relaxed">{q.admin_reply}</p>
                          </div>
                        ) : (
                          <div className="mt-1.5 text-[11px] text-muted-foreground italic">
                            {q.status === "resolved" ? "Marked resolved" : "Awaiting reply"}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          </div>
        )}
      </div>


      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit profile</DialogTitle>
            <DialogDescription>Update your name, password, or meal reminder times.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Profile picture</Label>
              <div className="flex flex-wrap items-center gap-3">
                {[
                  { url: DEFAULT_AVATAR_URL, locked: false, label: "Default", lockReason: "" },
                  {
                    url: PREMIUM_AVATAR_URL,
                    locked: orderCount === 0,
                    label: "Foodie",
                    lockReason: "Place your first order to unlock",
                  },
                  ...customAvatars
                    .filter((a) => !a.requires_chef || isChef)
                    .map((a) => ({
                      url: a.image_url,
                      label: a.label,
                      locked: orderCount < a.min_orders,
                      lockReason:
                        a.min_orders > 0
                          ? `Place ${a.min_orders} order${a.min_orders === 1 ? "" : "s"} to unlock`
                          : "",
                    })),
                ].map((opt) => {
                  const isSelected = selectedAvatar === opt.url;
                  return (
                    <button
                      key={opt.url}
                      type="button"
                      onClick={() => {
                        if (opt.locked) {
                          toast.error(opt.lockReason || "Locked");
                          return;
                        }
                        setSelectedAvatar(opt.url);
                      }}
                      className={`relative rounded-full border-2 transition ${isSelected ? "border-primary" : "border-border"} ${opt.locked ? "opacity-70" : "hover:border-primary/60"}`}
                      aria-label={opt.label}
                      title={opt.locked ? opt.lockReason : opt.label}
                    >
                      <img src={opt.url} alt={opt.label} className="w-16 h-16 rounded-full object-cover" />
                      {opt.locked && (
                        <span className="absolute inset-0 grid place-items-center bg-black/40 rounded-full text-cream text-lg">🔒</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-name-acct">Display name</Label>
              <Input id="edit-name-acct" value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="e.g. Rafiq Ahmed" autoFocus />
            </div>
            <div className="space-y-2 pt-2 border-t border-border">
              <Label htmlFor="edit-pw-new">New password <span className="text-muted-foreground font-normal">(optional)</span></Label>
              <Input id="edit-pw-new" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Leave blank to keep current" autoComplete="new-password" />
              {newPassword && (
                <>
                  <Label htmlFor="edit-pw-confirm">Confirm new password</Label>
                  <Input id="edit-pw-confirm" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Re-enter new password" autoComplete="new-password" />
                </>
              )}
            </div>
            <div className="space-y-3 pt-3 border-t border-border">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-semibold text-sm text-cocoa">Meal reminders</div>
                  <div className="text-[11px] text-muted-foreground">We'll ping you ~45–60 min before each meal so it's hot & ready.</div>
                </div>
                <Switch checked={mealEnabled} onCheckedChange={setMealEnabled} />
              </div>
              {mealEnabled && (["breakfast", "lunch", "dinner"] as const).map((m) => (
                <div key={m} className="rounded-xl border border-border bg-cream/40 p-2.5">
                  <div className="text-xs font-semibold text-cocoa capitalize mb-1.5">{m}</div>
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      value={meals[m].start}
                      onChange={(e) => setMeals((s) => ({ ...s, [m]: { ...s[m], start: e.target.value } }))}
                      className="flex-1 rounded-lg border border-border bg-card px-2 py-1.5 text-sm text-cocoa focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                    <span className="text-cocoa/60 text-xs">to</span>
                    <input
                      type="time"
                      value={meals[m].end}
                      onChange={(e) => setMeals((s) => ({ ...s, [m]: { ...s[m], end: e.target.value } }))}
                      className="flex-1 rounded-lg border border-border bg-card px-2 py-1.5 text-sm text-cocoa focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving} className="bg-cocoa hover:bg-leaf text-cream">
              {saving ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AccountPanelSkeleton() {
  return (
    <div className="pt-6 pb-24" aria-busy="true" aria-label="Loading account">
      <div className="px-5">
        <div className="flex items-center gap-3">
          <Skeleton className="h-14 w-14 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-5 w-36 rounded-full" />
            <Skeleton className="h-3 w-48 rounded-full" />
            <Skeleton className="h-5 w-24 rounded-full" />
          </div>
        </div>
      </div>
      <div className="px-5 pt-4">
        <Skeleton className="h-11 w-full rounded-full" />
      </div>
      <div className="px-3 pt-3 space-y-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[60px] w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}

function Row({ icon, label, sub, onClick, highlight, badge, pulse }: { icon: React.ReactNode; label: string; sub?: string; onClick: () => void; highlight?: boolean; badge?: number; pulse?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-3 text-left rounded-xl hover:bg-cream transition group ${highlight ? "text-leaf" : "text-cocoa"}`}
    >
      <span className={`relative w-9 h-9 rounded-full grid place-items-center shrink-0 ${highlight ? "bg-leaf/15 text-leaf" : "bg-cream text-cocoa border border-border"}`}>
        {icon}
        {badge && badge > 0 ? (
          <>
            {pulse && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full bg-leaf/60 animate-ping" />
            )}
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 grid place-items-center rounded-full bg-leaf text-cream text-[10px] font-black border-2 border-card">
              {badge > 9 ? "9+" : badge}
            </span>
          </>
        ) : null}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-semibold truncate">{label}</span>
        {sub && <span className={`block text-[11px] truncate ${pulse ? "text-leaf font-bold" : "text-muted-foreground"}`}>{sub}</span>}
      </span>
      <ChevronRight className="w-4 h-4 text-muted-foreground opacity-60 group-hover:translate-x-0.5 transition" />
    </button>
  );
}
