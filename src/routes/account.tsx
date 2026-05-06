import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AccountPanel } from "@/components/account-panel";

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [{ title: "Account — Ghorer Ranna" }, { name: "description", content: "Your Ghorer Ranna profile, notifications and settings." }],
  }),
  component: AccountRoute,
});

function AccountRoute() {
  const navigate = useNavigate();
  return (
    <AccountPanel
      onOpenChefDash={() => navigate({ to: "/chef" })}
      onOpenRiderDash={() => navigate({ to: "/rider" })}
      onBecomeChef={() => {
        if (typeof window !== "undefined") window.location.href = "/?signup=chef";
      }}
    />
  );
}

