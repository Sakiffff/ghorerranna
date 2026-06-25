import { Home, Tag, ChefHat, ClipboardList, User as UserIcon } from "lucide-react";

type Tab = "home" | "offers" | "catering" | "orders" | "account" | "cart" | null;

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
      <div className="md:hidden h-[88px]" aria-hidden />
      <nav
        className="md:hidden fixed inset-x-0 z-40 bg-card border-t border-border shadow-[0_-4px_20px_-8px_rgba(0,0,0,0.12)]"
        style={{
          bottom: "calc(env(safe-area-inset-bottom, 0px) * -1)",
          paddingBottom: "env(safe-area-inset-bottom, 0px)",
        }}
        aria-label="Primary"
      >
        <div className="relative max-w-md mx-auto h-16 px-1 grid grid-cols-5 items-center">
          <TabBtn label="Home" icon={<Home className="w-5 h-5" />} active={active === "home"} onClick={onHome} />
          <TabBtn label="Offers" icon={<Tag className="w-5 h-5" />} active={active === "offers"} onClick={onOffers} />
          <TabBtn label="Catering" icon={<ChefHat className="w-5 h-5" />} active={active === "catering"} onClick={onCatering} beta />
          <TabBtn
            label="Orders"
            icon={<ClipboardList className="w-5 h-5" />}
            active={active === "orders"}
            onClick={onOrders}
            badge={ordersBadge}
          />
          <TabBtn
            label="Account"
            icon={<UserIcon className="w-5 h-5" />}
            active={active === "account"}
            onClick={onAccount}
            badge={unreadCount}
          />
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
      onClick={onClick}
      className={`relative h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
        active ? "text-primary" : "text-cocoa/80 hover:text-cocoa"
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
        {beta ? (
          <span className="absolute -top-2 -right-4 px-1 h-3.5 grid place-items-center rounded-sm bg-primary text-cream text-[8px] font-black tracking-wider">
            BETA
          </span>
        ) : null}
      </span>

      <span className={`text-[10px] font-semibold tracking-tight leading-none ${active ? "text-primary" : "text-cocoa"}`}>
        {label}
      </span>
    </button>
  );
}
