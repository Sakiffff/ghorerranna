import { createFileRoute } from "@tanstack/react-router";
import { AccountPanel } from "@/components/account-panel";

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [{ title: "Account — Ghorer Ranna" }, { name: "description", content: "Your Ghorer Ranna profile, notifications and settings." }],
  }),
  component: () => <AccountPanel />,
});
