import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { sendPushToUsers } from "@/lib/push.functions";
import { toast } from "sonner";
import { Send, Loader2 } from "lucide-react";

export function AdminNotify() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [url, setUrl] = useState("/");
  const [userIds, setUserIds] = useState("");
  const [toAll, setToAll] = useState(true);
  const [alsoSave, setAlsoSave] = useState(true);
  const [sending, setSending] = useState(false);

  const send = async () => {
    if (!title.trim()) {
      toast.error("Title is required");
      return;
    }
    const ids = userIds
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!toAll && ids.length === 0) {
      toast.error("Add user IDs or enable 'Send to all'");
      return;
    }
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
          res.also_save ? ` • ${res.saved} in-app` : ""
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

  return (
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
  );
}
