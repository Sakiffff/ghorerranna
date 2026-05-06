import { Home, ClipboardList, UtensilsCrossed, Wallet, User as UserIcon } from "lucide-react";

export type ChefTab = "home" | "orders" | "menu" | "earnings" | "profile";

export function ChefTabBar({
  active,
  onChange,
  ordersBadge,
}: {
  active: ChefTab;
  onChange: (t: ChefTab) => void;
  ordersBadge?: number;
}) {
  return (
    <>
      <div className="h-[88px]" aria-hidden />
      <nav
        className="fixed inset-x-0 z-40 bg-card border-t border-border shadow-[0_-4px_20px_-8px_rgba(0,0,0,0.12)]"
        style={{
          bottom: "calc(env(safe-area-inset-bottom, 0px) * -1)",
          paddingBottom: "env(safe-area-inset-bottom, 0px)",
        }}
        aria-label="Chef primary"
      >
        <div className="relative max-w-md mx-auto h-16 px-2 grid grid-cols-5 items-center">
          <Btn label="Home" icon={<Home className="w-5 h-5" />} active={active === "home"} onClick={() => onChange("home")} />
          <Btn label="Orders" icon={<ClipboardList className="w-5 h-5" />} active={active === "orders"} onClick={() => onChange("orders")} badge={ordersBadge} />
          <Btn label="Menu" icon={<UtensilsCrossed className="w-5 h-5" />} active={active === "menu"} onClick={() => onChange("menu")} />
          <Btn label="Earnings" icon={<Wallet className="w-5 h-5" />} active={active === "earnings"} onClick={() => onChange("earnings")} />
          <Btn label="Profile" icon={<UserIcon className="w-5 h-5" />} active={active === "profile"} onClick={() => onChange("profile")} />
        </div>
      </nav>
    </>
  );
}

function Btn({
  label,
  icon,
  active,
  onClick,
  badge,
}: {
  label: string;
  icon: React.ReactNode;
  active?: boolean;
  onClick: () => void;
  badge?: number;
}) {
  return (
    <button
      onClick={onClick}
      className={`relative h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
        active ? "text-leaf" : "text-cocoa/70 hover:text-cocoa"
      }`}
      aria-label={label}
    >
      <span className="relative">
        {icon}
        {badge && badge > 0 ? (
          <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 grid place-items-center rounded-full bg-leaf text-cream text-[9px] font-black">
            {badge > 9 ? "9+" : badge}
          </span>
        ) : null}
      </span>
      <span className={`text-[10px] font-semibold tracking-tight ${active ? "text-leaf" : "text-cocoa"}`}>
        {label}
      </span>
      {active && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-leaf" />}
    </button>
  );
}
