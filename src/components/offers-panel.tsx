import { useCallback, useEffect, useMemo, useState } from "react";
import { Tag, Sparkles, Gift, Clock, MapPin } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCart } from "@/lib/cart";
import { useFavorites } from "@/lib/data";
import { DishDialog } from "@/routes/index";
import { ChefProfileSheet } from "@/components/chef-profile";
import { buildShowcaseOffers } from "@/lib/fake-offers";
import type { ChefRow, DishRow, DishWithChef } from "@/lib/types";

type OfferRow = {
  id: string;
  dish_id: string;
  chef_id: string;
  original_price: number;
  offer_price: number;
  expires_at: string;
};

type OfferDisplay = OfferRow & {
  dish: DishRow;
  chef: ChefRow;
  pct: number;
};

function formatRemaining(ms: number) {
  if (ms <= 0) return "Ended";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h left`;
  if (h > 0) return `${h}h ${m}m left`;
  return `${m}m left`;
}

export function OffersPanel({ openDishId = null }: { openDishId?: string | null } = {}) {
  const [offers, setOffers] = useState<OfferDisplay[]>([]);
  const [loading, setLoading] = useState(true);
  const [, setTick] = useState(0);
  const [activeDish, setActiveDish] = useState<DishWithChef | null>(null);
  const [chefSheet, setChefSheet] = useState<ChefRow | null>(null);
  const { addToCart } = useCart();
  const { favorites, toggle: toggleFavDB } = useFavorites();

  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 60_000);
    return () => clearInterval(t);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    const { data: rows } = await supabase
      .from("dish_offers")
      .select("*")
      .eq("active", true)
      .gt("expires_at", new Date().toISOString())
      .order("expires_at", { ascending: true });
    const offerRows = (rows ?? []) as OfferRow[];
    if (offerRows.length === 0) {
      // No real campaigns running — show the daily rotating showcase picks.
      const [{ data: dishes }, { data: chefs }] = await Promise.all([
        supabase.from("dishes").select("*").eq("is_available", true).limit(400),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (supabase.from("chefs_public" as any) as any).select("*"),
      ]);
      setOffers(
        buildShowcaseOffers(
          (dishes ?? []) as DishRow[],
          ((chefs ?? []) as ChefRow[]).filter((c) => !c.disabled),
        ) as OfferDisplay[],
      );
      setLoading(false);
      return;
    }
    const dishIds = [...new Set(offerRows.map((o) => o.dish_id))];
    const chefIds = [...new Set(offerRows.map((o) => o.chef_id))];
    const [{ data: dishes }, { data: chefs }] = await Promise.all([
      supabase.from("dishes").select("*").in("id", dishIds),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (supabase.from("chefs_public" as any) as any).select("*").in("id", chefIds),
    ]);
    const dMap = new Map((dishes ?? []).map((d) => [d.id, d as DishRow]));
    const cMap = new Map(((chefs ?? []) as ChefRow[]).map((c) => [c.id, c]));
    const result: OfferDisplay[] = [];
    for (const o of offerRows) {
      const dish = dMap.get(o.dish_id);
      const chef = cMap.get(o.chef_id);
      if (!dish || !chef || !dish.is_available) continue;
      result.push({
        ...o,
        dish,
        chef,
        pct: Math.round(((o.original_price - o.offer_price) / o.original_price) * 100),
      });
    }
    setOffers(result);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    const ch = supabase
      .channel("offers-panel")
      .on("postgres_changes", { event: "*", schema: "public", table: "dish_offers" }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [load]);

  // Drop expired offers from view as soon as they end, then refetch.
  const visibleOffers = useMemo(
    () => offers.filter((o) => new Date(o.expires_at).getTime() > Date.now()),
    // re-evaluate on tick
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [offers],
  );

  useEffect(() => {
    const now = Date.now();
    const upcoming = offers
      .map((o) => new Date(o.expires_at).getTime())
      .filter((t) => t > now);
    if (upcoming.length === 0) return;
    const delay = Math.max(500, Math.min(...upcoming) - now + 250);
    const id = window.setTimeout(() => load(), delay);
    return () => window.clearTimeout(id);
  }, [offers, load]);

  // Close the dialog if the currently open offer expires.
  useEffect(() => {
    if (!activeDish) return;
    const stillValid = offers.some(
      (o) => o.dish_id === activeDish.id && new Date(o.expires_at).getTime() > Date.now(),
    );
    if (!stillValid) setActiveDish(null);
  }, [offers, activeDish]);

  useEffect(() => {
    if (!openDishId || visibleOffers.length === 0) return;
    const match = visibleOffers.find((o) => o.dish_id === openDishId);
    if (match) {
      setActiveDish({ ...match.dish, price: match.offer_price, chef: match.chef });
    }
  }, [openDishId, visibleOffers]);

  const handleToggleFav = async (dishId: string) => {
    await toggleFavDB(dishId);
  };

  // Build chef-grouped dishes for the chef sheet (only the offered dishes here)
  const chefDishes: DishWithChef[] = chefSheet
    ? visibleOffers
        .filter((o) => o.chef_id === chefSheet.id)
        .map((o) => ({ ...o.dish, price: o.offer_price, chef: o.chef }))
    : [];

  return (
    <div className="px-5 pt-6 pb-24">
      <div className="mb-5">
        <h1 className="font-display text-3xl font-black text-cocoa flex items-center gap-2">
          <Tag className="w-6 h-6 text-primary" /> Offers
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Limited-time deals from your favorite home chefs.
        </p>
      </div>

      {loading ? (
        <div className="text-sm text-muted-foreground text-center py-12">Loading delicious deals…</div>
      ) : visibleOffers.length === 0 ? (
        <div className="grid place-items-center text-center px-4 py-20 rounded-3xl bg-gradient-to-br from-cream via-mango/10 to-turmeric/10 border border-border">
          <div className="relative w-24 h-24 rounded-3xl bg-gradient-to-br from-primary/15 via-mango/30 to-turmeric/20 grid place-items-center mb-4 animate-float">
            <Gift className="w-10 h-10 text-primary" strokeWidth={2.2} />
            <span className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-cocoa text-cream grid place-items-center">
              <Sparkles className="w-3.5 h-3.5" />
            </span>
          </div>
          <h3 className="font-display font-black text-lg text-cocoa">No offers yet</h3>
          <p className="text-sm text-muted-foreground mt-1.5 max-w-xs">
            Tasty deals and surprise discounts are simmering. Check back soon — your next meal might come with a treat.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleOffers.map((o) => {
            const remaining = new Date(o.expires_at).getTime() - Date.now();
            const urgent = remaining < 3_600_000;
            const dishWithChef: DishWithChef = {
              ...o.dish,
              price: o.offer_price,
              chef: o.chef,
            };
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => setActiveDish(dishWithChef)}
                className="w-full text-left relative rounded-3xl overflow-hidden bg-card border border-border shadow-sm hover:shadow-md active:scale-[0.99] transition"
              >
                <div className="flex gap-3 p-3">
                  <div className="relative w-24 h-24 rounded-2xl overflow-hidden shrink-0 bg-cream">
                    {o.dish.photo_url ? (
                      <img src={o.dish.photo_url} alt={o.dish.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full grid place-items-center text-3xl">🍽️</div>
                    )}
                    <span className="absolute top-1 left-1 text-[10px] font-black px-1.5 py-0.5 rounded-full bg-gradient-to-r from-primary to-mango text-cream flex items-center gap-0.5 shadow">
                      <Sparkles className="w-2.5 h-2.5" /> -{o.pct}%
                    </span>
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col">
                    <div className="font-display font-black text-cocoa truncate">{o.dish.name}</div>
                    <div className="text-[11px] text-muted-foreground flex items-center gap-1 truncate">
                      <span className="truncate">by {o.chef.name}</span>
                      <span>·</span>
                      <MapPin className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate">{o.chef.area}</span>
                    </div>

                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="font-display font-black text-leaf text-lg">৳{o.offer_price}</span>
                      <span className="text-xs text-muted-foreground line-through">৳{o.original_price}</span>
                    </div>

                    <div className="mt-auto pt-1.5">
                      <span
                        className={`text-[10px] font-bold flex items-center gap-1 px-1.5 py-0.5 rounded-full w-fit ${
                          urgent
                            ? "bg-destructive/10 text-destructive"
                            : "bg-mango/20 text-cocoa"
                        }`}
                      >
                        <Clock className="w-2.5 h-2.5" />
                        {formatRemaining(remaining)}
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <DishDialog
        dish={activeDish}
        onClose={() => setActiveDish(null)}
        onAdd={(d, qty) => {
          for (let i = 0; i < qty; i++) addToCart(d);
          setActiveDish(null);
        }}
        isFav={activeDish ? favorites.has(activeDish.id) : false}
        toggleFav={handleToggleFav}
        onOpenChefProfile={(chef) => {
          setActiveDish(null);
          setChefSheet(chef);
        }}
      />

      <ChefProfileSheet
        chef={chefSheet}
        open={!!chefSheet}
        onOpenChange={(o) => !o && setChefSheet(null)}
        dishes={chefDishes}
        favorites={favorites}
        onToggleFav={handleToggleFav}
        onAdd={(d) => addToCart(d)}
        onSelectDish={(d) => {
          setChefSheet(null);
          setActiveDish(d);
        }}
      />
    </div>
  );
}
