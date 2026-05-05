import { Home, Tag, ShoppingBag, ClipboardList, User as UserIcon } from "lucide-react";

type Tab = "home" | "offers" | "orders" | "account" | "cart" | null;

export function MobileTabBar({
  active = "home",
  cartCount,
  ordersBadge,
  unreadCount,
  onHome,
  onOffers,
  onCart,
  onOrders,
  onAccount,
}: {
  active?: Tab;
  cartCount: number;
  ordersBadge?: number;
  unreadCount?: number;
  onHome: () => void;
  onOffers: () => void;
  onCart: () => void;
  onOrders: () => void;
  onAccount: () => void;
}) {
  return (
    <>
      {/* Spacer so page content isn't covered */}
      <div className="md:hidden h-[88px]" aria-hidden />
      <nav
        className="md:hidden fixed inset-x-0 z-40 bg-card border-t border-border shadow-[0_-4px_20px_-8px_rgba(0,0,0,0.12)]"
        style={{
          bottom: "calc(env(safe-area-inset-bottom, 0px) * -1)",
          paddingBottom: "env(safe-area-inset-bottom, 0px)",
        }}
        aria-label="Primary"
      >
        <div className="relative max-w-md mx-auto h-16 px-2 grid grid-cols-5 items-center">
          <TabBtn label="Home" icon={<Home className="w-5 h-5" />} active={active === "home"} onClick={onHome} />
          <TabBtn label="Offers" icon={<Tag className="w-5 h-5" />} active={active === "offers"} onClick={onOffers} />

          {/* Center cart FAB */}
          <div className="flex items-start justify-center">
            <button
              onClick={onCart}
              aria-label="Cart"
              aria-current={active === "cart" ? "page" : undefined}
              className={`relative -mt-7 w-16 h-16 rounded-full bg-card border shadow-lg grid place-items-center active:scale-95 transition-all duration-200 ${
                active === "cart" ? "border-cocoa scale-105 shadow-xl ring-2 ring-cocoa/20" : "border-border"
              }`}
            >
              <span
                className={`absolute inset-1 rounded-full grid place-items-center transition-all duration-200 ${
                  active === "cart"
                    ? "bg-gradient-to-br from-turmeric via-primary to-cocoa text-cream brightness-95"
                    : "bg-gradient-to-br from-primary via-mango to-turmeric text-cocoa"
                }`}
              >
                <ShoppingBag className="w-6 h-6" strokeWidth={2.5} />
              </span>
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[20px] h-5 px-1 grid place-items-center rounded-full bg-cocoa text-cream text-[10px] font-black ring-2 ring-card">
                  {cartCount}
                </span>
              )}
            </button>
          </div>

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
      </span>
      <span className={`text-[10px] font-semibold tracking-tight ${active ? "text-primary" : "text-cocoa"}`}>
        {label}
      </span>
    </button>
  );
}
