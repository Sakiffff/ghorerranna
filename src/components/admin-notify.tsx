import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { sendPushToUsers, listPushSubscribers } from "@/lib/push.functions";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { Send, Loader2, BellRing, Users } from "lucide-react";

export function AdminNotify() {
  const { user } = useAuth();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [url, setUrl] = useState("/");
  const [userIds, setUserIds] = useState("");
  const [toAll, setToAll] = useState(true);
  const [alsoSave, setAlsoSave] = useState(true);
  const [sending, setSending] = useState(false);
  const [testing, setTesting] = useState(false);

  const subscribersQ = useQuery({
    queryKey: ["push-subscribers"],
    queryFn: () => listPushSubscribers(),
    staleTime: 30_000,
  });

  const send = async () => {
    if (!title.trim()) return toast.error("Title is required");
    const ids = userIds.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
    if (!toAll && ids.length === 0) return toast.error("Add user IDs or enable 'Send to all'");
    setSending(true);
    try {
      const res = await sendPushToUsers({
        data: {
          title: title.trim(),
          body: body.trim() || undefined,
          url: url.trim() || "/",
          to_all: toAll || undefined,
          user_ids: toAll ? undefined : ids,
          also_save: alsoSave,
        },
      });
      toast.success(
        `Sent ${res.sent} push${res.sent === 1 ? "" : "es"} • ${res.subscribers} subscribers${
          alsoSave ? ` • ${res.saved} in-app` : ""
        } • ${res.failed} failed`,
      );
      setTitle("");
      setBody("");
    } catch (e: any) {
      toast.error(e?.message || "Failed to send");
    } finally {
      setSending(false);
    }
  };

  const sendTest = async () => {
    if (!user) return;
    setTesting(true);
    try {
      const res = await sendPushToUsers({
        data: {
          title: "Test notification 🔔",
          body: "If you see this on your device's notification bar, push is working.",
          url: "/",
          user_ids: [user.id],
          also_save: false,
        },
      });
      if (res.subscribers === 0) {
        toast.error("Your account has no push subscription yet — open the app on this device and tap 'Allow Me!' first.");
      } else if (res.sent > 0) {
        toast.success(`Test sent to ${res.sent} device${res.sent === 1 ? "" : "s"}. Check your notification bar.`);
      } else {
        toast.error("Subscription exists but push failed — it may be stale. Re-enable notifications on this device.");
      }
    } catch (e: any) {
      toast.error(e?.message || "Test failed");
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Users className="h-4 w-4" /> Subscribed users
            {subscribersQ.data && (
              <Badge variant="secondary">
                {subscribersQ.data.total_users} · {subscribersQ.data.total_subscriptions} devices
              </Badge>
            )}
          </CardTitle>
          <Button size="sm" variant="outline" onClick={sendTest} disabled={testing || !user}>
            {testing ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <BellRing className="h-4 w-4 mr-1.5" />}
            Send test to me
          </Button>
        </CardHeader>
        <CardContent>
          {subscribersQ.isLoading ? (
            <div className="text-sm text-muted-foreground">Loading…</div>
          ) : subscribersQ.data?.users.length === 0 ? (
            <div className="text-sm text-muted-foreground">
              Nobody has allowed notifications yet.
            </div>
          ) : (
            <div className="max-h-72 overflow-y-auto rounded-md border divide-y">
              {subscribersQ.data?.users.map((u) => (
                <div key={u.user_id} className="flex items-center justify-between px-3 py-2 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium truncate">
                      {u.display_name || "(no name)"}
                    </div>
                    <div className="text-[11px] text-muted-foreground font-mono truncate">
                      {u.user_id}
                    </div>
                  </div>
                  <Badge variant="outline" className="shrink-0">
                    {u.devices} {u.devices === 1 ? "device" : "devices"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Send notification</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="notif-title">Title</Label>
            <Input
              id="notif-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder="New offer just dropped 🎉"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notif-body">Body</Label>
            <Textarea
              id="notif-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={400}
              rows={3}
              placeholder="Open the app to grab today's home-cooked specials."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notif-url">Open URL</Label>
            <Input
              id="notif-url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="/"
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <div className="text-sm font-medium">Send to everyone</div>
              <div className="text-xs text-muted-foreground">All registered users</div>
            </div>
            <Switch checked={toAll} onCheckedChange={setToAll} />
          </div>

          {!toAll && (
            <div className="space-y-1.5">
              <Label htmlFor="notif-ids">User IDs (comma or newline separated)</Label>
              <Textarea
                id="notif-ids"
                value={userIds}
                onChange={(e) => setUserIds(e.target.value)}
                rows={3}
                placeholder="uuid-1, uuid-2"
                className="font-mono text-xs"
              />
            </div>
          )}

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <div className="text-sm font-medium">Also save in-app</div>
              <div className="text-xs text-muted-foreground">
                Show in each user's bell, not just on their phone
              </div>
            </div>
            <Switch checked={alsoSave} onCheckedChange={setAlsoSave} />
          </div>

          <Button onClick={send} disabled={sending} className="w-full">
            {sending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Sending…
              </>
            ) : (
              <>
                <Send className="h-4 w-4 mr-2" /> Send notification
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
