import { Home, Tag, ChefHat, ClipboardList, User as UserIcon } from "lucide-react";

type Tab = "home" | "offers" | "catering" | "orders" | "account" | "cart" | null;

function haptic() {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(12);
    }
  } catch {
    /* ignore */
  }
}

export function MobileTabBar({
  active = "home",
  ordersBadge,
  unreadCount,
  onHome,
  onOffers,
  onCatering,
  onOrders,
  onAccount,
}: {
  active?: Tab;
  cartCount?: number;
  ordersBadge?: number;
  unreadCount?: number;
  onHome: () => void;
  onOffers: () => void;
  onCatering: () => void;
  onCart?: () => void;
  onOrders: () => void;
  onAccount: () => void;
}) {
  return (
    <>
      <div className="h-[92px]" aria-hidden style={{ marginBottom: "env(safe-area-inset-bottom, 0px)" }} />
      {/* Soft fade so content scrolls out from under the floating bar */}
      <div
        className="fixed inset-x-0 bottom-0 z-30 pointer-events-none bg-gradient-to-t from-background via-background/80 to-transparent"
        style={{ height: "calc(env(safe-area-inset-bottom, 0px) + 76px)" }}
        aria-hidden
      />
      <nav
        className="fixed inset-x-0 z-40 px-3 pointer-events-none"
        style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 4px)" }}
        aria-label="Primary"
      >
        <div className="pointer-events-auto max-w-md mx-auto rounded-[34px] bg-card/95 backdrop-blur-xl border border-border/60 shadow-[0_12px_36px_-10px_color-mix(in_oklab,var(--cocoa)_45%,transparent)]">
          <div className="grid grid-cols-5 items-center px-2 py-2">
            <TabBtn label="Home" icon={<Home className="w-[22px] h-[22px]" />} active={active === "home"} onClick={onHome} />
            <TabBtn label="Offers" icon={<Tag className="w-[22px] h-[22px]" />} active={active === "offers"} onClick={onOffers} />
            <TabBtn label="Catering" icon={<ChefHat className="w-[22px] h-[22px]" />} active={active === "catering"} onClick={onCatering} beta />
            <TabBtn
              label="Orders"
              icon={<ClipboardList className="w-[22px] h-[22px]" />}
              active={active === "orders"}
              onClick={onOrders}
              badge={ordersBadge}
            />
            <TabBtn
              label="Account"
              icon={<UserIcon className="w-[22px] h-[22px]" />}
              active={active === "account"}
              onClick={onAccount}
              badge={unreadCount}
            />
          </div>
        </div>
      </nav>
    </>
  );
}

function TabBtn({
  label,
  icon,
  active,
  onClick,
  badge,
  beta,
}: {
  label: string;
  icon: React.ReactNode;
  active?: boolean;
  onClick: () => void;
  badge?: number;
  beta?: boolean;
}) {
  return (
    <button
      onClick={() => {
        haptic();
        onClick();
      }}
      className={`relative flex flex-col items-center justify-center gap-1 rounded-[24px] py-2 transition-all duration-200 active:scale-95 ${
        active ? "text-primary bg-primary/12" : "text-cocoa/70 hover:text-cocoa"
      }`}
      aria-label={label}
      aria-current={active ? "page" : undefined}
    >
      <span className="relative">
        {icon}
        {badge && badge > 0 ? (
          <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 grid place-items-center rounded-full bg-leaf text-cream text-[9px] font-black">
            {badge > 9 ? "9+" : badge}
          </span>
        ) : null}
        {beta ? (
          <span className="absolute -top-2 -right-4 px-1 h-3.5 grid place-items-center rounded-sm bg-primary text-cream text-[8px] font-black tracking-wider">
            BETA
          </span>
        ) : null}
      </span>

      <span className={`text-[10.5px] font-bold tracking-tight leading-none ${active ? "text-primary" : "text-cocoa/80"}`}>
        {label}
      </span>
    </button>
  );
}
