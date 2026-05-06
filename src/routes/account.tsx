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
      onBecomeChef={() => navigate({ to: "/", search: { signup: "chef" } as never })}
    />
  );
}
