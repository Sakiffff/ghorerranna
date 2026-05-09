import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState, memo } from "react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Minus,
  Plus,
  Search,
  MapPin,
  ShoppingBag,
  Heart,
  X,
  Upload,
  Smartphone,
  Copy,
  Check,
  ClipboardList,
  ChefHat,
  LogOut,
  Star,
  BadgeCheck,
  User as UserIcon,
  Pencil,
  ChevronRight,
  ChevronLeft,
  ArrowLeft,
  Clock,
  Utensils,
  Phone,
  AlertTriangle,
  Leaf,
  CircleDot,
  Sunrise,
  Sun,
  Moon,
  Cookie,
  Share2,
  Bike,
  ShoppingCart,
  Loader2,
  Camera,
  Wallet,
  Rocket,
  Sparkles,
  Tag,
  Facebook,
  Instagram,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { OrdersSheet, ChefDashboardSheet } from "@/components/order-tracking";
import { ChefProfileSheet, FALLBACK_DISH_IMG } from "@/components/chef-profile";
import { useAuth } from "@/lib/auth";
import {
  useCatalog,
  useMyOrders,
  useChefOrders,
  useFavorites,
  placeOrder,
  uploadImage,
  type DBOrderGroup,
} from "@/lib/data";
import { CUISINES, DIETARY_TAGS, type Cuisine, type CartItem, type DishWithChef, type ChefRow } from "@/lib/types";
import { getAvailability, availabilityLabel } from "@/lib/availability";
import { FoundingChefBadge } from "@/components/founding-badge";
import { LanguageToggle } from "@/components/language-toggle";
import { NotificationsBell } from "@/components/notifications-bell";
import { InstallAppButton } from "@/components/install-app-button";
import { OffersSheet } from "@/components/offers-sheet";
import { AccountSheet } from "@/components/account-sheet";
import { useCart } from "@/lib/cart";
import { supabase } from "@/integrations/supabase/client";
import { getAdminBkash } from "@/server/config.functions";
import heroThali from "@/assets/hero-thali.jpg";
import demoBiriyani from "@/assets/demo-biriyani.jpg";
import demoIlish from "@/assets/demo-ilish.jpg";
import demoBhorta from "@/assets/demo-bhorta.jpg";
import demoKhichuri from "@/assets/demo-khichuri.jpg";
import cuisineAll from "@/assets/cuisine-all.jpg";
import cuisineBiriyani from "@/assets/cuisine-biriyani.jpg";
import cuisineMaachBhaat from "@/assets/cuisine-maach-bhaat.jpg";
import cuisineBhorta from "@/assets/cuisine-bhorta.jpg";
import cuisinePitha from "@/assets/cuisine-pitha.jpg";
import cuisineTehari from "@/assets/cuisine-tehari.jpg";
import cuisineKhichuri from "@/assets/cuisine-khichuri.jpg";
import cuisineIftar from "@/assets/cuisine-iftar.jpg";
import cuisineMishti from "@/assets/cuisine-mishti.jpg";
import cuisineOther from "@/assets/cuisine-other.jpg";
import cuisineKacchi from "@/assets/cuisine-kacchi.jpg";
import cuisineMorogPolao from "@/assets/cuisine-morog-polao.jpg";
import cuisineBhunaKhichuri from "@/assets/cuisine-bhuna-khichuri.jpg";
import cuisineIlish from "@/assets/cuisine-ilish.jpg";
import cuisinePantaIlish from "@/assets/cuisine-panta-ilish.jpg";
import cuisineShorsheMaach from "@/assets/cuisine-shorshe-maach.jpg";
import cuisineChingri from "@/assets/cuisine-chingri.jpg";
import cuisineShutki from "@/assets/cuisine-shutki.jpg";
import cuisineBhaji from "@/assets/cuisine-bhaji.jpg";
import cuisineShobji from "@/assets/cuisine-shobji.jpg";
import cuisineDaal from "@/assets/cuisine-daal.jpg";
import cuisineMurgi from "@/assets/cuisine-murgi.jpg";
import cuisineGosht from "@/assets/cuisine-gosht.jpg";
import cuisineKebab from "@/assets/cuisine-kebab.jpg";
import cuisineHaleem from "@/assets/cuisine-haleem.jpg";
import cuisineNehari from "@/assets/cuisine-nehari.jpg";
import cuisinePaya from "@/assets/cuisine-paya.jpg";
import cuisineKaloBhuna from "@/assets/cuisine-kalo-bhuna.jpg";
import cuisineRezala from "@/assets/cuisine-rezala.jpg";
import cuisineKorma from "@/assets/cuisine-korma.jpg";
import cuisineParatha from "@/assets/cuisine-paratha.jpg";
import cuisineLuchi from "@/assets/cuisine-luchi.jpg";
import cuisineNaanRoti from "@/assets/cuisine-naan-roti.jpg";
import cuisineBreakfast from "@/assets/cuisine-breakfast.jpg";
import cuisineRoshogolla from "@/assets/cuisine-roshogolla.jpg";
import cuisineFirni from "@/assets/cuisine-firni.jpg";
import cuisinePayesh from "@/assets/cuisine-payesh.jpg";
import cuisineHalua from "@/assets/cuisine-halua.jpg";
import cuisineDoi from "@/assets/cuisine-doi.jpg";
import cuisineBorhani from "@/assets/cuisine-borhani.jpg";
import cuisineFaluda from "@/assets/cuisine-faluda.jpg";
import cuisineChatpati from "@/assets/cuisine-chatpati.jpg";
import cuisineFuchka from "@/assets/cuisine-fuchka.jpg";
import cuisineSingara from "@/assets/cuisine-singara.jpg";
import cuisineShingaraSamosa from "@/assets/cuisine-shingara-samosa.jpg";
import cuisineStreetFood from "@/assets/cuisine-street-food.jpg";
import chefWoman from "@/assets/chef-woman-hero.jpg";
import stepHome from "@/assets/step-home.png";
import stepPhone from "@/assets/step-phone.png";
import stepMeal from "@/assets/step-meal.png";
import iconTrophy from "@/assets/icon-trophy.png";

const CUISINE_PHOTOS: Record<string, string> = {
  All: cuisineAll,
  Biriyani: cuisineBiriyani,
  Kacchi: cuisineKacchi,
  Tehari: cuisineTehari,
  "Morog Polao": cuisineMorogPolao,
  Khichuri: cuisineKhichuri,
  "Bhuna Khichuri": cuisineBhunaKhichuri,
  "Maach-Bhaat": cuisineMaachBhaat,
  Ilish: cuisineIlish,
  "Panta-Ilish": cuisinePantaIlish,
  "Shorshe Maach": cuisineShorsheMaach,
  Chingri: cuisineChingri,
  Shutki: cuisineShutki,
  Bhorta: cuisineBhorta,
  Bhaji: cuisineBhaji,
  Shobji: cuisineShobji,
  Daal: cuisineDaal,
  Murgi: cuisineMurgi,
  Gosht: cuisineGosht,
  Kebab: cuisineKebab,
  Haleem: cuisineHaleem,
  Nehari: cuisineNehari,
  Paya: cuisinePaya,
  "Kalo Bhuna": cuisineKaloBhuna,
  Rezala: cuisineRezala,
  Korma: cuisineKorma,
  Paratha: cuisineParatha,
  Luchi: cuisineLuchi,
  "Naan-Roti": cuisineNaanRoti,
  Breakfast: cuisineBreakfast,
  Pitha: cuisinePitha,
  Mishti: cuisineMishti,
  Roshogolla: cuisineRoshogolla,
  Firni: cuisineFirni,
  Payesh: cuisinePayesh,
  Halua: cuisineHalua,
  Doi: cuisineDoi,
  Borhani: cuisineBorhani,
  Faluda: cuisineFaluda,
  Iftar: cuisineIftar,
  Chatpati: cuisineChatpati,
  Fuchka: cuisineFuchka,
  Singara: cuisineSingara,
  "Shingara-Samosa": cuisineShingaraSamosa,
  "Street Food": cuisineStreetFood,
  Other: cuisineOther,
};
import logoUrl from "@/assets/logo.png";
import { WelcomeLanding } from "@/components/welcome-landing";
import { KitchenLocationPicker } from "@/components/kitchen-location-picker";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Ghorer Ranna — Home-cooked food, delivered in Dhaka" },
      {
        name: "description",
        content:
          "Order real homemade Bangladeshi food from talented home chefs across Dhaka. Biriyani, rui maach, khichuri and more — cooked with love, delivered hot.",
      },
      { property: "og:title", content: "Ghorer Ranna — ঘরের রান্না, ঘরে পৌঁছে যাবে" },
      { property: "og:description", content: "Real home cooks. Real Bangladeshi flavors. Delivered across Dhaka." },
    ],
  }),
  component: Index,
});

type Filter = "All" | "Breakfast" | "Lunch" | "Dinner" | "Snack" | "Under ৳200" | "Top rated";

export const MEAL_TYPES = ["Breakfast", "Lunch", "Dinner", "Snack"] as const;
export type MealType = (typeof MEAL_TYPES)[number];

const DEMO_CHEF: ChefRow = {
  id: "00000000-0000-4000-8000-000000000101",
  user_id: "00000000-0000-4000-8000-000000000102",
  name: "DEMO — Amma's Rannaghor",
  bio: "Demo kitchen preview: this is how food lovers can see your home kitchen, menu, hours, and chef story on Ghorer Ranna. Sign up to list your own home kitchen like this.",
  area: "Dhanmondi 27",
  bkash_number: "",
  photo_url: demoBiriyani,
  verified: true,
  rating: 4.9,
  rating_count: 28,
  // Always open for the demo so visitors can interact with the full flow
  open_time: "00:00",
  close_time: "23:59",
  order_cutoff_time: null,
  founding_rank: 1,
};

const DEMO_DISHES: DishWithChef[] = [
  {
    id: "00000000-0000-4000-8000-000000000201",
    chef_id: DEMO_CHEF.id,
    name: "Kachi Biriyani Plate",
    description: "Slow-cooked mutton kachi biriyani with aloo bukhara, borhani on the side. Cooked the old-Dhaka way.",
    price: 320,
    cuisine: "Biriyani",
    dietary_tags: ["Halal", "Spicy"],
    allergens: ["Dairy"],
    serving_size: "1 person · ~650g",
    photo_url: demoBiriyani,
    daily_stock: 12,
    is_available: true,
    chef: DEMO_CHEF,
  },
  {
    id: "00000000-0000-4000-8000-000000000202",
    chef_id: DEMO_CHEF.id,
    name: "Shorshe Ilish (2 pcs)",
    description: "Padma ilish in mustard gravy, with steamed white rice. A proper Bangali lunch.",
    price: 380,
    cuisine: "Maach-Bhaat",
    dietary_tags: ["Halal"],
    allergens: ["Fish", "Mustard"],
    serving_size: "1 person · 2 pieces fish + rice",
    photo_url: demoIlish,
    daily_stock: 8,
    is_available: true,
    chef: DEMO_CHEF,
  },
  {
    id: "00000000-0000-4000-8000-000000000203",
    chef_id: DEMO_CHEF.id,
    name: "Bhorta Platter (5 items)",
    description: "Aloo, begun, shutki, dal and tomato bhorta with rice and ghee. Comfort food, ammar style.",
    price: 220,
    cuisine: "Bhorta",
    dietary_tags: ["Halal", "Vegetarian"],
    allergens: [],
    serving_size: "1 person · 5 bhortas + rice",
    photo_url: demoBhorta,
    daily_stock: 15,
    is_available: true,
    chef: DEMO_CHEF,
  },
  {
    id: "00000000-0000-4000-8000-000000000204",
    chef_id: DEMO_CHEF.id,
    name: "Family Khichuri Pot (4 ppl)",
    description: "Bhuna khichuri with beef, served with achaar, dim bhaji and salad. Perfect for a rainy day.",
    price: 850,
    cuisine: "Khichuri",
    dietary_tags: ["Halal"],
    allergens: ["Dairy"],
    serving_size: "Shareable · serves 4",
    photo_url: demoKhichuri,
    daily_stock: 4,
    is_available: true,
    chef: DEMO_CHEF,
  },
];

const DEMO_DISH_IDS = new Set(DEMO_DISHES.map((d) => d.id));
const isDemoDish = (dishId: string) => DEMO_DISH_IDS.has(dishId);
const isDemoChef = (chefId: string) => chefId === DEMO_CHEF.id;

function Index() {
  const { user, loading: authLoading, signOut } = useAuth();
  const navigate = useNavigate();
  const { dishes, chefs: allChefs, loading: catalogLoading } = useCatalog();
  const { orders: myOrders } = useMyOrders();
  const { myChefs, orders: chefOrders } = useChefOrders();
  const { favorites, toggle: toggleFavDB } = useFavorites();
  const { cart, addToCart: ctxAddToCart, updateQty, removeItem, clear: clearCart } = useCart();

  const [location, setLocation] = useState("Detecting…");
  const [locating, setLocating] = useState(false);

  const detectLocation = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocation("Dhaka");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=14&addressdetails=1`,
            { headers: { Accept: "application/json" } },
          );
          const data = await res.json();
          const a = data?.address || {};
          const area =
            a.suburb || a.neighbourhood || a.quarter || a.city_district || a.town || a.village || a.city || a.county;
          const city = a.city || a.town || a.state || "Dhaka";
          setLocation(area ? `${area}, ${city}` : city);
        } catch {
          setLocation("Dhaka");
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocation("Dhaka");
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 5 * 60 * 1000 },
    );
  }, []);

  useEffect(() => {
    detectLocation();
  }, [detectLocation]);
  const [search, setSearch] = useState("");
  const [cuisine, setCuisine] = useState<Cuisine | "All">("All");
  const [filter, setFilter] = useState<Filter>("All");
  const [dietary, setDietary] = useState<Set<string>>(new Set());
  const [showFavsOnly, setShowFavsOnly] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [selected, setSelected] = useState<DishWithChef | null>(null);
  const [profileChef, setProfileChef] = useState<ChefRow | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [chefDashOpen, setChefDashOpen] = useState(false);
  const [chefSignupOpenGlobal, setChefSignupOpenGlobal] = useState(false);
  const [offersOpen, setOffersOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [editNameOpen, setEditNameOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [unreadNotifs, setUnreadNotifs] = useState(0);

  // Track unread notifications for mobile tab badge
  useEffect(() => {
    if (!user?.id) {
      setUnreadNotifs(0);
      return;
    }
    let active = true;
    const refresh = async () => {
      const { count } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("read", false);
      if (active) setUnreadNotifs(count ?? 0);
    };
    refresh();
    const ch = supabase
      .channel(`notif-tabbar-${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` }, refresh)
      .subscribe();
    return () => {
      active = false;
      supabase.removeChannel(ch);
    };
  }, [user?.id]);

  const saveDisplayName = async () => {
    if (!user?.id) return;
    const trimmed = editName.trim();
    if (!trimmed) {
      toast.error("Name can't be empty");
      return;
    }
    setSavingName(true);
    const { error } = await supabase.from("profiles").update({ display_name: trimmed }).eq("id", user.id);
    setSavingName(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Name updated");
    setEditNameOpen(false);
  };

  const openEditName = async () => {
    if (!user?.id) return;
    const { data } = await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle();
    setEditName(data?.display_name ?? "");
    setEditNameOpen(true);
  };

  // Open chef signup if URL has ?signup=chef (from /cooks CTAs)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("signup") === "chef") {
      if (!user) {
        toast("Please log in first");
        navigate({ to: "/auth" });
      } else {
        setChefSignupOpenGlobal(true);
      }
      // Clean the URL
      params.delete("signup");
      const qs = params.toString();
      window.history.replaceState({}, "", window.location.pathname + (qs ? `?${qs}` : ""));
    }
  }, [user]);

  const requireAuth = () => {
    if (!user) {
      toast("Please log in first", { description: "You need an account to do that." });
      navigate({ to: "/auth" });
      return false;
    }
    return true;
  };

  const filtered = useMemo(() => {
    // Always include demo dishes in the searchable pool so search works on previews too.
    // Avoid duplicates if a real dish ever shares an id.
    const realIds = new Set(dishes.map((d) => d.id));
    const pool = [...dishes, ...DEMO_DISHES.filter((d) => !realIds.has(d.id))];
    return pool.filter((d) => {
      if (showFavsOnly && !favorites.has(d.id)) return false;
      if (search) {
        const q = search.toLowerCase();
        const hay = `${d.name} ${d.chef.name} ${d.chef.area} ${d.cuisine ?? ""} ${d.description ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      } else if (isDemoDish(d.id) && dishes.length > 0) {
        // When not searching and we have real dishes, hide demos from the main grid
        // (the existing fallback handles the empty-state preview).
        return false;
      }
      if (cuisine !== "All" && d.cuisine !== cuisine) return false;
      if (filter === "Under ৳200" && d.price >= 200) return false;
      if (filter === "Top rated" && Number(d.chef.rating) < 4.5) return false;
      if ((filter === "Breakfast" || filter === "Lunch" || filter === "Dinner" || filter === "Snack")) {
        const mt = (d as DishWithChef & { meal_type?: string | null }).meal_type;
        if (mt !== filter) return false;
      }
      if (dietary.size > 0) {
        for (const t of dietary) if (!d.dietary_tags.includes(t)) return false;
      }
      return true;
    });
  }, [dishes, search, cuisine, filter, dietary, showFavsOnly, favorites]);

  const addToCart = (d: DishWithChef, qty = 1) => {
    if (isDemoDish(d.id)) {
      toast("This is a demo kitchen preview", { description: "Sign up to list your own home kitchen like this." });
      navigate({ to: "/auth" });
      return;
    }
    if (!requireAuth()) return;
    // If the dish has an active offer, charge the discounted price
    const effective = d.offer ? { ...d, price: d.offer.offer_price } : d;
    ctxAddToCart(effective, qty);
  };

  const handleToggleFav = async (dishId: string) => {
    if (isDemoDish(dishId)) {
      toast("Demo preview only", { description: "Real kitchens can be saved after they go live." });
      return;
    }
    if (!requireAuth()) return;
    const added = await toggleFavDB(dishId);
    toast(added ? "Saved to favorites ❤️" : "Removed from favorites");
  };

  const handleReorder = (group: DBOrderGroup) => {
    // Find each dish in current catalog & add to cart
    let added = 0;
    for (const item of group.order_items) {
      const dish = dishes.find((d) => d.id === item.dish_id);
      if (dish) {
        addToCart(dish, item.qty);
        added++;
      }
    }
    if (added === 0) toast.error("Those dishes aren't available right now");
    else {
      setOrdersOpen(false);
      setCartOpen(true);
    }
  };

  const cartCount = cart.reduce((s, c) => s + c.qty, 0);
  const cartTotal = cart.reduce((s, c) => s + c.qty * c.dish.price, 0);

  // Show marketing landing page to unauthenticated visitors
  if (!authLoading && !user) {
    return <WelcomeLanding />;
  }

  return (
    <div className="min-h-screen bg-background text-foreground relative">
      <ChefSignupDialog open={chefSignupOpenGlobal} onOpenChange={setChefSignupOpenGlobal} />
      {/* Sentinel observed by Nav to toggle compact header — placed at the very top of scroll content */}
      <div id="header-sentinel" aria-hidden className="h-20 w-full pointer-events-none absolute top-0 left-0 -z-10" />
      <div className="sticky top-0 z-50">
        {!user && !authLoading && (
          <Link
            to="/auth"
            className="signup-strip group flex items-center justify-center gap-2 sm:gap-3 px-4 py-2.5"
          >
            <span className="signup-strip__badge">
              <BadgeCheck className="w-3.5 h-3.5" strokeWidth={2.5} />
              <span>New here</span>
            </span>
            <span className="text-[13px] sm:text-sm font-semibold tracking-tight">
              Get <b className="font-extrabold">৳100 off</b> your first order
            </span>
            <span className="signup-strip__cta hidden xs:inline-flex">
              Create account
              <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" strokeWidth={2.5} />
            </span>
          </Link>
        )}
        <Nav
          location={location}
          locating={locating}
          onRefreshLocation={detectLocation}
          search={search}
          setSearch={setSearch}
          searchPool={[...dishes, ...DEMO_DISHES]}
          cartCount={cartCount}
          onOpenCart={() => setCartOpen(true)}
          onOpenOrders={() => (requireAuth() ? setOrdersOpen(true) : null)}
          onOpenChefDash={() => (requireAuth() ? navigate({ to: "/chef" }) : null)}
          ordersCount={myOrders.length}
          user={user}
          isChef={myChefs.length > 0}
          onSignOut={async () => {
            await signOut();
            toast("Signed out");
          }}
          authLoading={authLoading}
        />
      </div>
      <Hero onOrder={() => document.getElementById("chefs")?.scrollIntoView({ behavior: "smooth" })} />
      <CuisineStrip selected={cuisine} onSelect={setCuisine} />
      <ChefsGrid
        items={filtered}
        allChefs={allChefs}
        loading={catalogLoading && dishes.length > 0}
        search={search}
        setSearch={setSearch}
        filter={filter}
        setFilter={setFilter}
        dietary={dietary}
        setDietary={setDietary}
        showFavsOnly={showFavsOnly}
        setShowFavsOnly={setShowFavsOnly}
        favorites={favorites}
        toggleFav={handleToggleFav}
        onSelect={setSelected}
        onSelectChef={setProfileChef}
        onAdd={addToCart}
        cuisine={cuisine}
        onClearFilters={() => {
          setSearch("");
          setCuisine("All");
          setFilter("All");
          setDietary(new Set());
          setShowFavsOnly(false);
        }}
      />
      <HowItWorks />
      <ChefCTA />
      <Footer />

      <CartSheet
        open={cartOpen}
        onOpenChange={setCartOpen}
        cart={cart}
        total={cartTotal}
        updateQty={updateQty}
        removeItem={removeItem}
        location={location}
        onCheckout={() => {
          if (!requireAuth()) return;
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      <CheckoutDialog
        open={checkoutOpen}
        onOpenChange={setCheckoutOpen}
        cart={cart}
        total={cartTotal}
        location={location}
        onPlace={async (data) => {
          if (!user) return;
          try {
            await placeOrder({
              customerId: user.id,
              customerName: data.customerName,
              location: `${data.addressHouse ? data.addressHouse + ", " : ""}${data.addressRoad ? "Road " + data.addressRoad + ", " : ""}${data.addressArea}`,
              trxId: data.trxId || "COD",
              deliveryFee: 60,
              deliveryMethod: data.method,
              phone: data.phone,
              addressArea: data.addressArea,
              addressRoad: data.addressRoad,
              addressHouse: data.addressHouse,
              addressLandmark: data.addressLandmark,
              items: cart.map((c) => ({ dish: c.dish, chef: c.chef, qty: c.qty })),
            });
            clearCart();
            setCheckoutOpen(false);
            setOrdersOpen(true);
            toast.success("Order placed! 🎉");
          } catch (e) {
            toast.error((e as Error).message);
          }
        }}
      />

      <OrdersSheet open={ordersOpen} onOpenChange={setOrdersOpen} orders={myOrders} onReorder={handleReorder} />

      <ChefDashboardSheet
        open={chefDashOpen}
        onOpenChange={setChefDashOpen}
        myChefs={myChefs}
        orders={chefOrders}
      />

      <DishDialog
        dish={selected}
        onClose={() => setSelected(null)}
        onAdd={(d, q) => {
          addToCart(d, q);
          setSelected(null);
        }}
        isFav={selected ? favorites.has(selected.id) : false}
        toggleFav={handleToggleFav}
        onOpenChefProfile={(chef) => {
          setSelected(null);
          setProfileChef(chef);
        }}
      />

      <ChefProfileSheet
        chef={profileChef}
        open={!!profileChef}
        onOpenChange={(o) => !o && setProfileChef(null)}
        dishes={isDemoChef(profileChef?.id ?? "") ? DEMO_DISHES : dishes}
        favorites={favorites}
        onToggleFav={handleToggleFav}
        onAdd={addToCart}
        onSelectDish={(d) => {
          setProfileChef(null);
          setSelected(d);
        }}
      />
      <ChefProfileSheet
        chef={profileChef}
        open={!!profileChef}
        onOpenChange={(o) => !o && setProfileChef(null)}
        dishes={isDemoChef(profileChef?.id ?? "") ? DEMO_DISHES : dishes}
        favorites={favorites}
        onToggleFav={handleToggleFav}
        onAdd={addToCart}
        onSelectDish={(d) => {
          setProfileChef(null);
          setSelected(d);
        }}
      />

      {user && (
        <>
          <OffersSheet open={offersOpen} onOpenChange={setOffersOpen} />
          <AccountSheet
            open={accountOpen}
            onOpenChange={setAccountOpen}
            user={user}
            isChef={myChefs.length > 0}
            onEditName={openEditName}
            onOpenChefDash={() => { setAccountOpen(false); navigate({ to: "/chef" }); }}
            onBecomeChef={() => setChefSignupOpenGlobal(true)}
            onSignOut={async () => {
              await signOut();
              toast("Signed out");
            }}
          />
          <Dialog open={editNameOpen} onOpenChange={setEditNameOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Edit your name</DialogTitle>
                <DialogDescription>This is how chefs and riders will see you.</DialogDescription>
              </DialogHeader>
              <div className="space-y-2">
                <Label htmlFor="edit-name-mobile">Display name</Label>
                <Input
                  id="edit-name-mobile"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="e.g. Rafiq Ahmed"
                  autoFocus
                />
              </div>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setEditNameOpen(false)}>Cancel</Button>
                <Button onClick={saveDisplayName} disabled={savingName} className="bg-cocoa hover:bg-leaf text-cream">
                  {savingName ? "Saving…" : "Save"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </>
      )}

    </div>
  );
}

function Nav({
  location,
  locating,
  onRefreshLocation,
  search,
  setSearch,
  searchPool,
  cartCount,
  onOpenCart,
  onOpenOrders,
  onOpenChefDash,
  ordersCount,
  user,
  isChef,
  onSignOut,
  authLoading,
}: {
  location: string;
  locating?: boolean;
  onRefreshLocation?: () => void;
  search: string;
  setSearch: (v: string) => void;
  searchPool: DishWithChef[];
  cartCount: number;
  onOpenCart: () => void;
  onOpenOrders: () => void;
  onOpenChefDash: () => void;
  ordersCount: number;
  user: { email?: string; id?: string } | null;
  isChef: boolean;
  onSignOut: () => void;
  authLoading: boolean;
}) {
  const [draft, setDraft] = useState(location);
  const [open, setOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [showSuggest, setShowSuggest] = useState(false);
  // Extract just the area (first segment) for the compact pill
  const shortLocation = location.split(",")[0]?.trim() || location;
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    // Hysteresis-based scroll handler with auto-snap through the dead zone.
    // - Collapse header once user scrolls past COLLAPSE_AT
    // - Expand header only when scrolled back above EXPAND_AT
    // - If the user stops scrolling inside the dead zone, auto-snap in their
    //   last scroll direction so they never linger where the header would flicker.
    const COLLAPSE_AT = 90;
    const EXPAND_AT = 30;
    const SNAP_ABOVE = COLLAPSE_AT + 20; // snap-down target
    const SNAP_BELOW = EXPAND_AT - 20;   // snap-up target (>=0)
    let lastY = window.scrollY;
    let lastDir: 1 | -1 = 1;
    let snapTimer: ReturnType<typeof setTimeout> | null = null;
    let snapping = false;

    const clearSnap = () => {
      if (snapTimer) {
        clearTimeout(snapTimer);
        snapTimer = null;
      }
    };

    const scheduleSnap = (y: number) => {
      clearSnap();
      // Only snap when inside the ambiguous zone
      if (y <= EXPAND_AT || y >= COLLAPSE_AT) return;
      snapTimer = setTimeout(() => {
        snapping = true;
        const target = lastDir === 1 ? SNAP_ABOVE : Math.max(0, SNAP_BELOW);
        window.scrollTo({ top: target, behavior: "smooth" });
        // release snapping flag after the smooth scroll likely finishes
        setTimeout(() => {
          snapping = false;
        }, 500);
      }, 120);
    };

    const onScroll = () => {
      const y = window.scrollY;
      const dy = y - lastY;
      if (dy !== 0) lastDir = dy > 0 ? 1 : -1;
      lastY = y;

      // Hysteresis to prevent flicker
      setScrolled((prev) => {
        if (!prev && y > COLLAPSE_AT) return true;
        if (prev && y < EXPAND_AT) return false;
        return prev;
      });

      if (!snapping) scheduleSnap(y);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      clearSnap();
    };
  }, []);

  // Build autocomplete suggestions: dishes, chefs, areas
  type Suggestion = { kind: "dish" | "chef" | "area"; label: string; sub?: string };
  const suggestions = useMemo<Suggestion[]>(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    const dishes: Suggestion[] = [];
    const chefsMap = new Map<string, Suggestion>();
    const areasMap = new Map<string, Suggestion>();
    for (const d of searchPool) {
      if (d.name.toLowerCase().includes(q)) {
        dishes.push({ kind: "dish", label: d.name, sub: `${d.chef.name} • ${d.chef.area}` });
      }
      if (d.chef.name.toLowerCase().includes(q) && !chefsMap.has(d.chef.id)) {
        chefsMap.set(d.chef.id, { kind: "chef", label: d.chef.name, sub: d.chef.area });
      }
      if (d.chef.area.toLowerCase().includes(q) && !areasMap.has(d.chef.area.toLowerCase())) {
        areasMap.set(d.chef.area.toLowerCase(), { kind: "area", label: d.chef.area });
      }
    }
    // De-dupe dishes by label, cap each section
    const seenDish = new Set<string>();
    const uniqDishes = dishes.filter((s) => {
      const k = s.label.toLowerCase();
      if (seenDish.has(k)) return false;
      seenDish.add(k);
      return true;
    });
    return [
      ...uniqDishes.slice(0, 5),
      ...Array.from(chefsMap.values()).slice(0, 3),
      ...Array.from(areasMap.values()).slice(0, 3),
    ];
  }, [search, searchPool]);

  const pickSuggestion = (s: Suggestion) => {
    setSearch(s.label);
    setShowSuggest(false);
    // Scroll to the chefs grid so users see results immediately
    setTimeout(() => {
      document.getElementById("chefs")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };

  return (
    <header className={`backdrop-blur-md bg-background/85 border-b border-border/60 transition-shadow duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${scrolled ? "shadow-sm" : ""}`}>
      <div className={`max-w-7xl mx-auto px-3 sm:px-5 transition-[padding] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[padding] ${scrolled ? "py-2" : "py-2.5 sm:py-3"}`}>
        {/* Top row: logo + actions (or logo + inline search when scrolled on mobile) */}
        <div className="flex items-center justify-between gap-2 sm:gap-3">
          <Link to="/" className="flex items-center gap-2 shrink-0" translate="no">
            <img
              src={logoUrl}
              alt="Ghorer Ranna logo"
              width={44}
              height={44}
              className={`rounded-2xl shadow-md object-contain transition-[width,height] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[width,height] ${scrolled ? "w-9 h-9" : "w-9 h-9 sm:w-11 sm:h-11"}`}
            />
            <div
              className={`leading-tight flex flex-col wordmark-stack overflow-hidden transition-[max-width,opacity] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[max-width,opacity] ${
                scrolled
                  ? "max-w-0 opacity-0 md:max-w-[200px] md:opacity-100"
                  : "max-w-[200px] opacity-100"
              }`}
              translate="no"
            >
              <div className="wordmark-en font-display font-black text-sm sm:text-xl text-cocoa whitespace-nowrap">Ghorer Ranna</div>
              <div className="wordmark-bn text-[9px] sm:text-[10px] tracking-widest text-muted-foreground uppercase">ঘরের রান্না</div>
            </div>
          </Link>

          {/* Inline search beside logo when scrolled (mobile) — always mounted, animates */}
          <div
            className={`md:hidden overflow-hidden transition-[max-width,opacity,margin] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[max-width,opacity] ${
              scrolled ? "flex-1 max-w-full opacity-100 ml-1" : "flex-[0] max-w-0 opacity-0 ml-0"
            }`}
            aria-hidden={!scrolled}
          >
            <SearchField
              search={search}
              setSearch={setSearch}
              searchFocused={searchFocused}
              setSearchFocused={setSearchFocused}
              showSuggest={showSuggest && scrolled}
              setShowSuggest={setShowSuggest}
              suggestions={suggestions}
              pickSuggestion={pickSuggestion}
            />
          </div>

          {/* Desktop search inline */}
          <div className="hidden md:flex flex-1 max-w-2xl items-center gap-2">
            <SearchField
              search={search}
              setSearch={setSearch}
              searchFocused={searchFocused}
              setSearchFocused={setSearchFocused}
              showSuggest={showSuggest}
              setShowSuggest={setShowSuggest}
              suggestions={suggestions}
              pickSuggestion={pickSuggestion}
            />
            <LocationPill
              location={location}
              shortLocation={shortLocation}
              locating={locating}
              onRefresh={onRefreshLocation}
            />
          </div>

          {/* Right-side actions — fade out on mobile when scrolled */}
          <div
            className={`flex items-center gap-1 sm:gap-2 shrink-0 min-w-0 overflow-hidden transition-[max-width,opacity] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[max-width,opacity] ${
              scrolled ? "max-w-0 opacity-0 md:max-w-none md:opacity-100" : "max-w-[260px] opacity-100"
            }`}
            aria-hidden={scrolled}
          >
            <InstallAppButton alwaysShow />
            <LanguageToggle />
            {/* Desktop-only icons; on mobile these live in the bottom tab bar */}
            <div className="hidden md:flex items-center gap-2">
              {user && <NotificationsBell />}
              {user ? (
                <button
                  onClick={onOpenOrders}
                  className="relative w-10 h-10 grid place-items-center bg-cream border border-border text-cocoa rounded-full hover:border-primary transition"
                  title="My orders"
                  aria-label="My orders"
                >
                  <ClipboardList className="w-4 h-4" />
                  {ordersCount > 0 && (
                    <span className="absolute -top-1 -right-1 bg-leaf text-cream text-[10px] font-black w-5 h-5 grid place-items-center rounded-full">
                      {ordersCount}
                    </span>
                  )}
                </button>
              ) : null}
              <button
                onClick={onOpenCart}
                className="relative bg-cocoa text-cream rounded-full px-4 py-2 text-sm font-semibold hover:bg-leaf transition flex items-center gap-2"
                aria-label="Cart"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Cart</span>
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-primary text-primary-foreground text-[10px] font-black w-5 h-5 grid place-items-center rounded-full">
                    {cartCount}
                  </span>
                )}
              </button>
              {user && (
                <ProfileMenu
                  user={user}
                  isChef={isChef}
                  onOpenChefDash={onOpenChefDash}
                  onSignOut={onSignOut}
                  cartCount={cartCount}
                  onOpenCart={onOpenCart}
                />
              )}
            </div>
            {!user && !authLoading && (
              <Link to="/auth" className="text-xs sm:text-sm font-semibold text-cocoa hover:text-leaf transition px-2 sm:px-3 py-2">
                Log in
              </Link>
            )}
          </div>
        </div>

        {/* Mobile search row — collapses on scroll */}
        <div
          className={`md:hidden flex items-center gap-2 overflow-hidden transition-[max-height,margin-top,opacity] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[max-height,opacity] ${
            scrolled ? "max-h-0 mt-0 opacity-0 pointer-events-none" : "max-h-20 mt-2.5 opacity-100"
          }`}
          aria-hidden={scrolled}
        >
          <SearchField
            search={search}
            setSearch={setSearch}
            searchFocused={searchFocused}
            setSearchFocused={setSearchFocused}
            showSuggest={showSuggest && !scrolled}
            setShowSuggest={setShowSuggest}
            suggestions={suggestions}
            pickSuggestion={pickSuggestion}
          />
          <LocationPill
            location={location}
            shortLocation={shortLocation}
            locating={locating}
            onRefresh={onRefreshLocation}
            compact
          />
        </div>
      </div>
    </header>
  );
}

function SearchField({
  search,
  setSearch,
  searchFocused,
  setSearchFocused,
  showSuggest,
  setShowSuggest,
  suggestions,
  pickSuggestion,
}: {
  search: string;
  setSearch: (v: string) => void;
  searchFocused: boolean;
  setSearchFocused: (v: boolean) => void;
  showSuggest: boolean;
  setShowSuggest: (v: boolean) => void;
  suggestions: { kind: "dish" | "chef" | "area"; label: string; sub?: string }[];
  pickSuggestion: (s: { kind: "dish" | "chef" | "area"; label: string; sub?: string }) => void;
}) {
  return (
    <div
      className={`group relative flex-1 transition-all duration-300 ease-out ${
        searchFocused ? "scale-[1.02]" : "scale-100"
      }`}
    >
      <div
        className={`absolute -inset-0.5 rounded-full bg-gradient-to-r from-turmeric via-mango to-leaf opacity-0 blur transition-opacity duration-300 ${
          searchFocused ? "opacity-60" : "group-hover:opacity-30"
        }`}
        aria-hidden
      />
      <div className="relative flex items-center bg-cream rounded-full border border-border focus-within:border-primary transition-colors shadow-sm">
        <Search
          className={`absolute left-3.5 w-4 h-4 transition-colors ${
            searchFocused ? "text-leaf" : "text-muted-foreground"
          }`}
        />
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setShowSuggest(true);
          }}
          onFocus={() => {
            setSearchFocused(true);
            setShowSuggest(true);
          }}
          onBlur={() => {
            setSearchFocused(false);
            setTimeout(() => setShowSuggest(false), 150);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setShowSuggest(false);
            if (e.key === "Enter") {
              setShowSuggest(false);
              document.getElementById("chefs")?.scrollIntoView({ behavior: "smooth" });
            }
          }}
          placeholder="Search biriyani, bhorta, chefs…"
          aria-label="Search dishes and chefs"
          className="w-full bg-transparent rounded-full pl-10 pr-10 py-2.5 text-sm outline-none placeholder:text-muted-foreground"
        />
        {search && (
          <button
            onMouseDown={(e) => {
              e.preventDefault();
              setSearch("");
              setShowSuggest(false);
            }}
            className="absolute right-2 w-7 h-7 grid place-items-center rounded-full text-muted-foreground hover:bg-background hover:text-cocoa transition animate-scale-in"
            aria-label="Clear search"
          >
            ×
          </button>
        )}
      </div>

      {showSuggest && search.trim() && (
        <div className="absolute left-0 right-0 top-full mt-2 z-50 bg-popover border border-border rounded-2xl shadow-xl overflow-hidden animate-fade-in">
          {suggestions.length === 0 ? (
            <div className="px-4 py-6 text-center text-sm text-muted-foreground">
              No matches for <span className="font-semibold text-cocoa">"{search}"</span>
            </div>
          ) : (
            <ul className="max-h-80 overflow-y-auto py-1">
              {(() => {
                const groups = [
                  { kind: "dish" as const, title: "Dishes", items: suggestions.filter((s) => s.kind === "dish") },
                  { kind: "chef" as const, title: "Chefs", items: suggestions.filter((s) => s.kind === "chef") },
                  { kind: "area" as const, title: "Areas", items: suggestions.filter((s) => s.kind === "area") },
                ];
                return groups
                  .filter((g) => g.items.length > 0)
                  .map((g) => (
                    <li key={g.kind}>
                      <div className="px-4 pt-2 pb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                        {g.title}
                      </div>
                      {g.items.map((s, i) => (
                        <button
                          key={`${g.kind}-${i}-${s.label}`}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            pickSuggestion(s);
                          }}
                          className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-cream transition group/item"
                        >
                          <span
                            className={`w-8 h-8 rounded-full grid place-items-center shrink-0 ${
                              s.kind === "dish"
                                ? "bg-mango/30 text-cocoa"
                                : s.kind === "chef"
                                  ? "bg-leaf/20 text-leaf"
                                  : "bg-turmeric/25 text-cocoa"
                            }`}
                          >
                            {s.kind === "dish" ? "🍛" : s.kind === "chef" ? <ChefHat className="w-4 h-4" /> : <MapPin className="w-4 h-4" />}
                          </span>
                          <span className="flex-1 min-w-0">
                            <span className="block text-sm font-semibold text-cocoa truncate">{s.label}</span>
                            {s.sub && <span className="block text-xs text-muted-foreground truncate">{s.sub}</span>}
                          </span>
                          <span className="text-[10px] text-muted-foreground opacity-0 group-hover/item:opacity-100 transition">↵</span>
                        </button>
                      ))}
                    </li>
                  ));
              })()}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function LocationPill({
  location,
  shortLocation,
  locating,
  onRefresh,
  compact = false,
}: {
  location: string;
  shortLocation: string;
  locating?: boolean;
  onRefresh?: () => void;
  compact?: boolean;
}) {
  return (
    <button
      onClick={() => {
        if (onRefresh) {
          onRefresh();
          toast.message("Detecting your location…");
        }
      }}
      className="flex items-center gap-1.5 bg-background hover:bg-cream rounded-full px-3 py-2 border border-border hover:border-leaf/60 transition-all text-left shrink-0 group"
      title={`Delivering to ${location}`}
    >
      <MapPin className={`w-3.5 h-3.5 text-leaf shrink-0 ${locating ? "animate-pulse" : ""}`} />
      <span className={`text-xs font-semibold text-cocoa truncate ${compact ? "max-w-[80px]" : "max-w-[120px]"}`}>
        {locating ? "Detecting…" : shortLocation}
      </span>
    </button>
  );
}

function ProfileMenu({
  user,
  isChef,
  onOpenChefDash,
  onSignOut,
  cartCount,
  onOpenCart,
}: {
  user: { email?: string; id?: string } | null;
  isChef: boolean;
  onOpenChefDash: () => void;
  onSignOut: () => void;
  cartCount: number;
  onOpenCart: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [chefSignupOpen, setChefSignupOpen] = useState(false);
  const [name, setName] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [displayName, setDisplayName] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    supabase
      .from("profiles")
      .select("display_name")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        setDisplayName(data?.display_name ?? null);
        setName(data?.display_name ?? "");
      });
  }, [user?.id, editOpen]);

  const initial = (displayName || user?.email || "?").trim().charAt(0).toUpperCase();
  const shownName = displayName || user?.email?.split("@")[0] || "Your profile";

  const saveName = async () => {
    if (!user?.id) return;
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("Name can't be empty");
      return;
    }
    setSavingName(true);
    const { error } = await supabase
      .from("profiles")
      .update({ display_name: trimmed })
      .eq("id", user.id);
    setSavingName(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setDisplayName(trimmed);
    toast.success("Name updated");
    setEditOpen(false);
  };

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            className="relative w-10 h-10 rounded-full bg-gradient-to-br from-mango via-primary to-leaf text-cream font-display font-black grid place-items-center shadow-md hover:shadow-lg ring-2 ring-background hover:ring-leaf/40 transition-all"
            aria-label="Profile menu"
            title="Profile"
          >
            {initial}
            {cartCount > 0 && (
              <span className="sm:hidden absolute -top-1 -right-1 bg-cocoa text-cream text-[10px] font-black w-5 h-5 grid place-items-center rounded-full ring-2 ring-background">
                {cartCount}
              </span>
            )}
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-72 p-0 rounded-2xl overflow-hidden border-border shadow-xl">
          <div className="bg-gradient-to-br from-mango/30 via-cream to-background px-4 py-4 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-mango via-primary to-leaf text-cream font-display font-black text-xl grid place-items-center shadow-md">
                {initial}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-display font-bold text-cocoa truncate">{shownName}</div>
                <div className="text-[11px] text-muted-foreground truncate">{user?.email}</div>
                {isChef && (
                  <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold bg-leaf/15 text-leaf border border-leaf/30 rounded-full px-2 py-0.5">
                    <ChefHat className="w-3 h-3" /> Home Chef
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="py-1.5">
            <div className="sm:hidden">
              <MenuRow
                icon={<ShoppingBag className="w-4 h-4" />}
                label="Cart"
                sub={cartCount > 0 ? `${cartCount} item${cartCount === 1 ? "" : "s"}` : "Empty"}
                onClick={() => {
                  setOpen(false);
                  onOpenCart();
                }}
                highlight={cartCount > 0}
              />
            </div>
            <MenuRow
              icon={<Pencil className="w-4 h-4" />}
              label="Edit name"
              onClick={() => {
                setOpen(false);
                setEditOpen(true);
              }}
            />
            {isChef ? (
              <MenuRow
                icon={<ChefHat className="w-4 h-4" />}
                label="Chef dashboard"
                sub="Manage your kitchen & orders"
                onClick={() => {
                  setOpen(false);
                  onOpenChefDash();
                }}
              />
            ) : (
              <MenuRow
                icon={<ChefHat className="w-4 h-4" />}
                label="Become a Home Chef"
                sub="List your kitchen on Ghorer Ranna"
                onClick={() => {
                  setOpen(false);
                  setTimeout(() => setChefSignupOpen(true), 50);
                }}
                highlight
              />
            )}
          </div>

          <div className="border-t border-border py-1.5">
            <button
              onClick={() => {
                setOpen(false);
                setConfirmSignOut(false);
                setSignOutOpen(true);
              }}
              className="w-full flex items-center gap-2 px-4 py-2 text-xs text-muted-foreground hover:text-cocoa hover:bg-cream/60 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Log out</span>
            </button>
          </div>
        </PopoverContent>
      </Popover>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit your name</DialogTitle>
            <DialogDescription>This is how chefs and riders will see you.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="edit-name">Display name</Label>
            <Input
              id="edit-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Rafiq Ahmed"
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button
              onClick={saveName}
              disabled={savingName}
              className="bg-cocoa hover:bg-leaf text-cream"
            >
              {savingName ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={signOutOpen} onOpenChange={setSignOutOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Leaving so soon? 🥺</DialogTitle>
            <DialogDescription>
              You'll lose your cart and have to log in again to order. Tick the box if you really want to log out.
            </DialogDescription>
          </DialogHeader>
          <label className="flex items-start gap-3 bg-cream rounded-xl p-3 border border-border cursor-pointer">
            <input
              type="checkbox"
              checked={confirmSignOut}
              onChange={(e) => setConfirmSignOut(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-cocoa"
            />
            <span className="text-sm text-cocoa">
              Yes, I'm sure I want to log out of Ghorer Ranna.
            </span>
          </label>
          <DialogFooter className="gap-2">
            <Button
              onClick={() => setSignOutOpen(false)}
              className="bg-cocoa hover:bg-leaf text-cream font-bold flex-1"
            >
              Stay logged in
            </Button>
            <Button
              variant="ghost"
              disabled={!confirmSignOut}
              onClick={() => {
                setSignOutOpen(false);
                onSignOut();
              }}
              className="text-muted-foreground hover:text-destructive"
            >
              Log out
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ChefSignupDialog open={chefSignupOpen} onOpenChange={setChefSignupOpen} />
    </>
  );
}

function MenuRow({
  icon,
  label,
  sub,
  onClick,
  highlight,
}: {
  icon: React.ReactNode;
  label: string;
  sub?: string;
  onClick?: () => void;
  highlight?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-cream transition group ${
        highlight ? "text-leaf" : "text-cocoa"
      }`}
    >
      <span
        className={`w-8 h-8 rounded-full grid place-items-center shrink-0 ${
          highlight ? "bg-leaf/15 text-leaf" : "bg-cream text-cocoa border border-border"
        }`}
      >
        {icon}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-semibold truncate">{label}</span>
        {sub && <span className="block text-[11px] text-muted-foreground truncate">{sub}</span>}
      </span>
      <ChevronRight className="w-4 h-4 text-muted-foreground opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition" />
    </button>
  );
}

function Hero({ onOrder }: { onOrder: () => void }) {
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0 -z-10 bg-gradient-to-br from-mango/40 via-cream to-background" />
      <div className="absolute -top-20 -right-20 w-96 h-96 rounded-full bg-primary/30 blur-3xl -z-10" />
      <div className="absolute bottom-0 -left-20 w-96 h-96 rounded-full bg-leaf/20 blur-3xl -z-10" />
      <div className="max-w-7xl mx-auto px-5 pt-5 pb-14 md:pt-10 md:pb-20 grid md:grid-cols-[1.08fr_0.92fr] gap-8 md:gap-10 items-center">
        {/* Photo + status pill first on mobile, second on desktop */}
        <div className="relative order-1 md:order-2">
          <div className="flex justify-center md:justify-start mb-3 md:mb-4">
            <div className="inline-flex items-center gap-2 bg-cocoa text-cream rounded-full px-3 sm:px-4 py-1.5 text-[11px] sm:text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-turmeric animate-pulse" />
              Now serving Dhaka — home kitchens online
            </div>
          </div>
          <div className="relative aspect-square rounded-[2rem] sm:rounded-[2.5rem] overflow-hidden shadow-2xl shadow-cocoa/30 rotate-2">
            <img src={heroThali} alt="Bangladeshi home-cooked thali" className="w-full h-full object-cover" />
          </div>
          {/* Floating review badges */}
          <div className="review-float review-float--tl absolute top-12 -left-3 sm:top-14 sm:-left-5 bg-card/95 backdrop-blur rounded-2xl px-3 py-2 shadow-xl border border-border flex items-center gap-2 max-w-[180px]">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-mango to-turmeric grid place-items-center text-cocoa font-display font-black text-sm shrink-0">
              M
            </div>
            <div className="min-w-0">
              <div className="text-[12px] font-bold text-cocoa truncate leading-tight">Munni's Kitchen</div>
              <div className="flex items-center gap-1 mt-0.5">
                <Star className="w-3 h-3 fill-turmeric text-turmeric" />
                <span className="text-[11px] font-semibold text-cocoa">4.9</span>
                <span className="text-[10px] text-muted-foreground">· 142 orders</span>
              </div>
            </div>
          </div>
          <div className="review-float review-float--br absolute -bottom-3 -right-3 sm:-bottom-4 sm:-right-5 bg-card/95 backdrop-blur rounded-2xl px-3 py-2 shadow-xl border border-border flex items-center gap-2 max-w-[190px]">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-leaf to-cocoa grid place-items-center text-cream font-display font-black text-sm shrink-0">
              S
            </div>
            <div className="min-w-0">
              <div className="text-[12px] font-bold text-cocoa truncate leading-tight">Selina's Kitchen</div>
              <div className="flex items-center gap-1 mt-0.5">
                <Star className="w-3 h-3 fill-turmeric text-turmeric" />
                <span className="text-[11px] font-semibold text-cocoa">4.8</span>
                <span className="text-[10px] text-muted-foreground">· 98 orders</span>
              </div>
            </div>
          </div>
        </div>

        <div className="order-2 md:order-1 text-center md:text-left">
          <h1 className="font-display font-black text-[2.35rem] xs:text-5xl sm:text-6xl md:text-[4.35rem] lg:text-7xl leading-[0.95] text-cocoa" translate="no">
            Maa-er hate'r <em className="text-leaf">ranna</em>, ekhon <span className="inline-block bg-mango text-cocoa rounded-xl px-3 py-0.5 not-italic">door-step e.</span>
          </h1>
          <p className="mt-5 sm:mt-6 text-base sm:text-lg text-muted-foreground max-w-md mx-auto md:mx-0">
            Real home-cooked Bangladeshi food from talented home chefs across Dhaka. No restaurants. No shortcuts. Just <em>ghorer khabar</em>.
          </p>
          <div className="mt-6 sm:mt-8 flex flex-wrap justify-center md:justify-start gap-3">
            <button onClick={onOrder} className="bg-cocoa text-cream font-bold px-6 sm:px-7 py-3.5 sm:py-4 rounded-full text-sm sm:text-base shadow-lg shadow-cocoa/20 hover:scale-105 transition">
              Order now →
            </button>
            <ChefSignupDialog>
              <button className="bg-cream border-2 border-cocoa text-cocoa font-bold px-6 sm:px-7 py-3.5 sm:py-4 rounded-full text-sm sm:text-base hover:bg-mango transition">
                I cook at home 👩‍🍳
              </button>
            </ChefSignupDialog>
          </div>
        </div>
      </div>
    </section>
  );
}

function CuisineStrip({ selected, onSelect }: { selected: Cuisine | "All"; onSelect: (c: Cuisine | "All") => void }) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const updateArrows = () => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    updateArrows();
    const el = scrollerRef.current;
    if (!el) return;
    el.addEventListener("scroll", updateArrows, { passive: true });
    window.addEventListener("resize", updateArrows);
    return () => {
      el.removeEventListener("scroll", updateArrows);
      window.removeEventListener("resize", updateArrows);
    };
  }, []);

  const scrollBy = (dir: 1 | -1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.round(el.clientWidth * 0.8), behavior: "smooth" });
  };

  return (
    <section className="py-10 border-y border-border bg-cream">
      <div className="max-w-7xl mx-auto px-5 relative">
        {/* Desktop arrows */}
        <button
          type="button"
          aria-label="Scroll categories left"
          onClick={() => scrollBy(-1)}
          className={`hidden md:grid place-items-center absolute left-0 top-1/2 -translate-y-1/2 z-10 h-11 w-11 rounded-full bg-cocoa text-cream shadow-lg shadow-cocoa/20 border border-cocoa/20 transition ${
            canLeft ? "opacity-100 hover:scale-105" : "opacity-0 pointer-events-none"
          }`}
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          aria-label="Scroll categories right"
          onClick={() => scrollBy(1)}
          className={`hidden md:grid place-items-center absolute right-0 top-1/2 -translate-y-1/2 z-10 h-11 w-11 rounded-full bg-cocoa text-cream shadow-lg shadow-cocoa/20 border border-cocoa/20 transition ${
            canRight ? "opacity-100 hover:scale-105" : "opacity-0 pointer-events-none"
          }`}
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        {/* Edge fades (desktop) */}
        <div
          className={`hidden md:block pointer-events-none absolute left-0 top-0 bottom-0 w-16 bg-gradient-to-r from-cream to-transparent z-[5] transition-opacity ${
            canLeft ? "opacity-100" : "opacity-0"
          }`}
        />
        <div
          className={`hidden md:block pointer-events-none absolute right-0 top-0 bottom-0 w-16 bg-gradient-to-l from-cream to-transparent z-[5] transition-opacity ${
            canRight ? "opacity-100" : "opacity-0"
          }`}
        />

        <div
          ref={scrollerRef}
          className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <button
            onClick={() => onSelect("All")}
            className={`shrink-0 flex flex-col items-center gap-2 rounded-2xl px-4 py-3 border transition min-w-[110px] ${
              selected === "All" ? "bg-cocoa text-cream border-cocoa" : "bg-background border-border hover:border-primary text-cocoa"
            }`}
          >
            <img
              src={CUISINE_PHOTOS.All}
              alt="All cuisines"
              loading="lazy"
              width={64}
              height={64}
              className={`h-14 w-14 rounded-full object-cover ring-2 ${selected === "All" ? "ring-cream/40" : "ring-border"}`}
            />
            <span className="text-sm font-semibold">All</span>
          </button>
          {CUISINES.map((c) => {
            const active = selected === c.name;
            const photo = CUISINE_PHOTOS[c.name];
            return (
              <button
                key={c.name}
                onClick={() => onSelect(c.name)}
                className={`shrink-0 flex flex-col items-center gap-2 rounded-2xl px-4 py-3 border transition min-w-[110px] ${
                  active ? "bg-cocoa text-cream border-cocoa" : "bg-background border-border hover:border-primary text-cocoa"
                }`}
              >
                {photo ? (
                  <img
                    src={photo}
                    alt={c.name}
                    loading="lazy"
                    width={64}
                    height={64}
                    className={`h-14 w-14 rounded-full object-cover ring-2 ${active ? "ring-cream/40" : "ring-border"}`}
                  />
                ) : (
                  <span
                    className={`h-14 w-14 rounded-full flex items-center justify-center text-2xl ring-2 ${active ? "ring-cream/40 bg-cream/10" : "ring-border bg-muted"}`}
                  >
                    {c.emoji}
                  </span>
                )}
                <span className="text-sm font-semibold">{c.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function RotatingDishImages({ photos, alt }: { photos: string[]; alt: string }) {
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    if (photos.length <= 1) return;
    const id = setInterval(() => setIdx((i) => (i + 1) % photos.length), 2800);
    return () => clearInterval(id);
  }, [photos.length]);
  return (
    <>
      {photos.map((src, i) => (
        <img
          key={src + i}
          src={src}
          alt={alt}
          loading="lazy"
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ${
            i === idx ? "opacity-100" : "opacity-0"
          }`}
        />
      ))}
    </>
  );
}

function FeaturedKitchensRow({
  chefs,
  dishes,
  onSelectChef,
}: {
  chefs: ChefRow[];
  dishes: DishWithChef[];
  onSelectChef: (c: ChefRow) => void;
}) {
  const realChefs = chefs.filter((c) => !String(c.name).toUpperCase().startsWith("DEMO"));
  if (realChefs.length === 0) return null;
  const withAvail = realChefs.map((c) => ({ chef: c, av: getAvailability(c) }));
  // Show every real chef. Sort: open first, then those with unset hours (new signups), then closed.
  const rank = (s: string) => (s === "open" ? 0 : s === "unset" ? 1 : 2);
  const list = [...withAvail].sort((a, b) => rank(a.av.state) - rank(b.av.state)).slice(0, 20);

  return (
    <div className="mb-8">
      <div className="flex items-end justify-between mb-3 gap-3">
        <div>
          <div className="text-leaf font-semibold text-xs uppercase tracking-widest">
            Featured kitchens
          </div>
          <h3 className="font-display font-black text-2xl text-cocoa leading-tight">
            Meet the home chefs
          </h3>
        </div>
        <span className="text-xs text-muted-foreground hidden sm:block">
          {(() => {
            const n = withAvail.filter((x) => x.av.state === "open").length;
            return n > 0 ? `${n} open now` : "All kitchens";
          })()}
        </span>
      </div>
      <div className="filter-rail">
        <div className="filter-rail__scroll !gap-3">
          {list.map(({ chef, av }) => {
            const isOpen = av.state === "open";
            const chefDishPhotos = dishes
              .filter((d) => d.chef_id === chef.id && d.photo_url)
              .map((d) => d.photo_url as string)
              .slice(0, 6);
            return (
              <button
                key={chef.id}
                onClick={() => onSelectChef(chef)}
                className="group relative shrink-0 w-44 sm:w-48 rounded-2xl overflow-hidden border border-border bg-card hover:border-turmeric hover:shadow-lg hover:shadow-turmeric/20 hover:-translate-y-0.5 transition text-left"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-mango/30 to-turmeric/20">
                  {chef.photo_url ? (
                    <img
                      src={chef.photo_url}
                      alt={chef.name}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : chefDishPhotos.length > 0 ? (
                    <RotatingDishImages photos={chefDishPhotos} alt={chef.name} />
                  ) : (
                    <div className="w-full h-full grid place-items-center"><Utensils className="w-12 h-12 text-turmeric/70" strokeWidth={1.8} /></div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/70 to-transparent" />
                  <div className="absolute top-2 left-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        isOpen
                          ? "bg-leaf text-cream border-leaf"
                          : "bg-background/90 text-cocoa border-border"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${isOpen ? "bg-cream animate-pulse" : "bg-cocoa/50"}`}
                      />
                      {isOpen ? "Open" : "Closed"}
                    </span>
                  </div>
                  {chef.founding_rank && (
                    <div className="absolute top-2 right-2">
                      <FoundingChefBadge chef={chef} size="sm" />
                    </div>
                  )}
                </div>
                <div className="p-3">
                  <div className="flex items-center gap-1 min-w-0">
                    <h4 className="font-display font-black text-sm text-cocoa truncate">
                      {chef.name}
                    </h4>
                    {chef.verified && (
                      <BadgeCheck className="w-3.5 h-3.5 text-leaf shrink-0" />
                    )}
                  </div>
                  <div className="flex items-center justify-between mt-1 text-[11px] text-muted-foreground">
                    <span className="flex items-center gap-1 min-w-0 truncate">
                      <MapPin className="w-3 h-3 text-turmeric shrink-0" />
                      <span className="truncate">{chef.area}</span>
                    </span>
                    <span className="flex items-center gap-0.5 shrink-0">
                      <Star className="w-3 h-3 fill-turmeric text-turmeric" />
                      <b className="text-cocoa">{Number(chef.rating).toFixed(1)}</b>
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// Memoized dish card — only re-renders when its own props change.
// Heavy list item; kept outside ChefsGrid so React.memo actually applies.
const DishCard = memo(function DishCard({
  c,
  isFav,
  toggleFav,
  onSelect,
  onSelectChef,
  onAdd,
}: {
  c: DishWithChef;
  isFav: boolean;
  toggleFav: (id: string) => void;
  onSelect: (d: DishWithChef) => void;
  onSelectChef: (chef: ChefRow) => void;
  onAdd: (d: DishWithChef) => void;
}) {
  const av = getAvailability(c.chef);
  const closed = av.state === "closed" || av.state === "cutoff_passed";
  return (
    <article className="group bg-card rounded-3xl overflow-hidden border border-border hover:shadow-xl hover:shadow-cocoa/10 hover:-translate-y-1 transition">
      <div className="relative aspect-[5/4] overflow-hidden cursor-pointer" onClick={() => onSelect(c)}>
        <img
          src={c.photo_url ?? FALLBACK_DISH_IMG}
          alt={c.name}
          loading="lazy"
          decoding="async"
          width={640}
          height={512}
          className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
        />
        {c.chef.name.toUpperCase().startsWith("DEMO") && (
          <span className="absolute top-3 left-3 bg-cocoa text-cream text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-wider shadow-md">
            🎬 Demo kitchen
          </span>
        )}
        {!c.chef.name.toUpperCase().startsWith("DEMO") && c.dietary_tags.length > 0 && (
          <span className="absolute top-3 left-3 bg-background/95 backdrop-blur text-[10px] font-bold px-2.5 py-1 rounded-full text-cocoa">
            {c.dietary_tags[0]}
          </span>
        )}
        {c.offer && (
          <Link
            to="/offers"
            search={{ dish: c.id }}
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-3 left-3 inline-flex items-center gap-1 bg-gradient-to-r from-primary to-mango text-cream text-[10px] font-black px-2.5 py-1 rounded-full shadow-lg hover:scale-105 transition"
          >
            <Sparkles className="w-3 h-3" />
            OFFER · -{Math.round(((c.offer.original_price - c.offer.offer_price) / c.offer.original_price) * 100)}%
          </Link>
        )}
        <button
          onClick={(e) => { e.stopPropagation(); toggleFav(c.id); }}
          className="absolute top-3 right-3 w-9 h-9 rounded-full bg-background/95 grid place-items-center hover:bg-primary transition"
          aria-label="Save to favorites"
        >
          <Heart className={`w-4 h-4 ${isFav ? "fill-red-500 text-red-500" : "text-cocoa"}`} />
        </button>
      </div>
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <h3
            onClick={() => onSelect(c)}
            className="font-sans font-semibold text-[17px] text-cocoa leading-snug tracking-tight cursor-pointer line-clamp-2 flex-1"
          >
            {c.name}
          </h3>
          <div className="text-right shrink-0">
            {c.offer ? (
              <>
                <div className="font-sans font-bold text-2xl text-leaf leading-none tracking-tight">৳{c.offer.offer_price}</div>
                <div className="text-xs text-muted-foreground line-through mt-0.5">৳{c.offer.original_price}</div>
              </>
            ) : (
              <div className="font-sans font-bold text-2xl text-cocoa leading-none tracking-tight">৳{c.price}</div>
            )}
            {c.serving_size && (
              <div className="text-[10px] text-muted-foreground mt-1 max-w-[110px] leading-tight">{c.serving_size}</div>
            )}
          </div>
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); onSelectChef(c.chef); }}
          className="mt-1.5 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-cocoa transition group/by"
        >
          <span>by</span>
          <span className="font-sans font-semibold text-leaf group-hover/by:underline">{c.chef.name}</span>
          {c.chef.verified && <BadgeCheck className="w-3.5 h-3.5 text-leaf" />}
          <FoundingChefBadge chef={c.chef} />
        </button>
        <div className="mt-4 flex items-center gap-2 text-xs flex-wrap">
          <span className="inline-flex items-center gap-1 bg-turmeric/15 text-cocoa font-semibold px-2.5 py-1 rounded-full">
            <Star className="w-3 h-3 fill-turmeric text-turmeric" />
            {Number(c.chef.rating).toFixed(1)}
            <span className="text-muted-foreground font-normal">({c.chef.rating_count})</span>
          </span>
          {c.prep_time_minutes ? (
            <span className="inline-flex items-center gap-1 bg-leaf/10 text-leaf font-semibold px-2.5 py-1 rounded-full">
              <Clock className="w-3 h-3" />~{c.prep_time_minutes}m
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1 text-muted-foreground font-medium px-1">
            <MapPin className="w-3 h-3" />
            {c.chef.area}
          </span>
        </div>
        {av.state !== "unset" && (
          <div className={`mt-3 text-[11px] font-bold px-2.5 py-1 rounded-full border inline-flex items-center gap-1.5 ${
            av.state === "open"
              ? "bg-leaf/10 text-leaf border-leaf/30"
              : av.state === "cutoff_passed"
                ? "bg-mango/15 text-cocoa border-mango/40"
                : "bg-destructive/10 text-destructive border-destructive/30"
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${av.state === "open" ? "bg-leaf animate-pulse" : "bg-current opacity-60"}`} />
            {availabilityLabel(av)}
          </div>
        )}
        <button
          onClick={() => onAdd(c)}
          disabled={closed && !isDemoDish(c.id)}
          className="mt-4 w-full bg-primary text-primary-foreground font-bold py-3 rounded-full hover:bg-cocoa hover:text-cream transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isDemoDish(c.id) ? "Sign up to list yours" : closed ? "Not accepting orders now" : "Add to cart"}
        </button>
      </div>
    </article>
  );
});

function DishCardSkeleton() {
  return (
    <div className="bg-card rounded-3xl overflow-hidden border border-border animate-pulse">
      <div className="aspect-[5/4] bg-cream" />
      <div className="p-5 space-y-3">
        <div className="h-5 bg-cream rounded w-3/4" />
        <div className="h-4 bg-cream rounded w-1/2" />
        <div className="h-3 bg-cream rounded w-2/3" />
        <div className="h-10 bg-cream rounded-full mt-4" />
      </div>
    </div>
  );
}

function ChefsGrid({
  items,
  allChefs,
  loading,
  search,
  setSearch,
  filter,
  setFilter,
  dietary,
  setDietary,
  showFavsOnly,
  setShowFavsOnly,
  favorites,
  toggleFav,
  onSelect,
  onSelectChef,
  onAdd,
  onClearFilters,
  cuisine,
}: {
  items: DishWithChef[];
  allChefs: ChefRow[];
  loading: boolean;
  search: string;
  setSearch: (v: string) => void;
  filter: Filter;
  setFilter: (f: Filter) => void;
  dietary: Set<string>;
  setDietary: (s: Set<string>) => void;
  showFavsOnly: boolean;
  setShowFavsOnly: (v: boolean) => void;
  favorites: Set<string>;
  toggleFav: (id: string) => void;
  onSelect: (d: DishWithChef) => void;
  onSelectChef: (c: ChefRow) => void;
  onAdd: (d: DishWithChef) => void;
  onClearFilters: () => void;
  cuisine: Cuisine | "All";
}) {
  const filters: Filter[] = ["All", "Breakfast", "Lunch", "Dinner", "Snack", "Under ৳200", "Top rated"];
  const filterIcons: Partial<Record<Filter, React.ComponentType<{ className?: string }>>> = {
    Breakfast: Sunrise,
    Lunch: Sun,
    Dinner: Moon,
    Snack: Cookie,
  };
  const PAGE = 12;
  const [visibleCount, setVisibleCount] = useState(PAGE);
  // Reset window when the filtered list identity changes (e.g. new search/filter).
  useEffect(() => { setVisibleCount(PAGE); }, [items]);
  const displayItems = useMemo(() => items.slice(0, visibleCount), [items, visibleCount]);
  const hasMore = visibleCount < items.length;
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!hasMore) return;
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setVisibleCount((n) => Math.min(n + PAGE, items.length));
      }
    }, { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, items.length]);
  const isEmpty = items.length === 0;
  const emptyLabel = cuisine !== "All" ? cuisine : search ? `"${search}"` : "your filters";
  const toggleDietary = (t: string) => {
    const n = new Set(dietary);
    if (n.has(t)) n.delete(t);
    else n.add(t);
    setDietary(n);
  };

  return (
    <section id="chefs" className="py-16 md:py-24">
      <div className="max-w-7xl mx-auto px-5">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 mb-6">
          <div className="min-w-0">
            <div className="text-leaf font-semibold text-sm uppercase tracking-widest mb-2">Cooking near you</div>
            <h2 className="font-display font-black text-4xl md:text-5xl text-cocoa leading-tight">
              {isEmpty ? "No kitchens yet" : "Today's home kitchens"}
            </h2>
          </div>
          {search && (
            <div className="text-sm text-muted-foreground animate-fade-in">
              Showing results for <span className="font-semibold text-cocoa">"{search}"</span>
              <button onClick={() => setSearch("")} className="ml-2 underline hover:text-leaf">clear</button>
            </div>
          )}
        </div>

        {/* Founding chef perks banner */}
        <div className="mb-6 relative overflow-hidden rounded-3xl bg-gradient-to-br from-mango via-turmeric to-mango/90 p-5 sm:p-6 shadow-lg shadow-mango/20">
          <div className="absolute -top-10 -right-10 w-40 h-40 rounded-full bg-cream/20 blur-2xl pointer-events-none" />
          <div className="absolute -bottom-12 -left-8 w-36 h-36 rounded-full bg-leaf/20 blur-2xl pointer-events-none" />
          <div className="relative flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
            <div className="flex items-center gap-3 sm:flex-col sm:items-start sm:gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-cocoa text-cream px-2.5 py-1 text-[10px] font-black uppercase tracking-widest">
                <span className="w-1.5 h-1.5 rounded-full bg-mango animate-pulse" />
                Limited
              </span>
              <span className="text-xs font-bold text-cocoa/70 sm:hidden">20 spots only</span>
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-display font-black text-cocoa text-xl sm:text-2xl leading-[1.1] tracking-tight">
                First 20 chefs earn the{" "}
                <span className="italic inline-block px-2 py-0.5 rounded-md bg-gradient-to-r from-yellow-200 via-yellow-400 to-amber-500 text-cocoa shadow-md shadow-amber-500/40 ring-1 ring-amber-300/60 [background-size:200%_100%] animate-[shimmer_3s_linear_infinite]">Founding Chef</span>{" "}badge — for life.
              </h3>
              <p className="font-sans text-sm text-cocoa/75 mt-2 leading-relaxed max-w-md">
                Permanent #1–#20 ranking, top search placement, 0% commission. Cook from home, get paid weekly.
              </p>
            </div>
            <ChefSignupDialog>
              <button className="group inline-flex items-center justify-center gap-2 bg-cocoa text-cream font-bold px-6 py-3.5 rounded-full hover:bg-cocoa/90 active:scale-95 transition-all shrink-0 text-sm shadow-xl shadow-cocoa/20">
                Claim my spot
                <span className="transition-transform group-hover:translate-x-0.5">→</span>
              </button>
            </ChefSignupDialog>
          </div>
        </div>

        <FeaturedKitchensRow chefs={allChefs} dishes={displayItems} onSelectChef={onSelectChef} />

        <div className="filter-rail mb-3">
          <div className="filter-rail__scroll">
            {filters.map((f) => {
              const Icon = filterIcons[f];
              const active = filter === f;
              return (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`shrink-0 text-sm font-semibold px-4 py-2 rounded-full border transition flex items-center gap-1.5 ${
                    active ? "bg-cocoa text-cream border-cocoa" : "bg-background border-border text-cocoa hover:border-primary"
                  }`}
                >
                  {Icon && (
                    <Icon className={`w-4 h-4 ${active ? "text-turmeric" : "text-turmeric"}`} />
                  )}
                  {f}
                </button>
              );
            })}
            <button
              onClick={() => setShowFavsOnly(!showFavsOnly)}
              className={`shrink-0 text-sm font-semibold px-4 py-2 rounded-full border transition flex items-center gap-1.5 ${
                showFavsOnly ? "bg-red-500 text-white border-red-500" : "bg-background border-border text-cocoa hover:border-primary"
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${showFavsOnly ? "fill-white" : ""}`} /> Favorites
            </button>
          </div>
        </div>

        <div className="filter-rail mb-10">
          <div className="filter-rail__scroll">
            {DIETARY_TAGS.map((t) => {
              const on = dietary.has(t);
              return (
                <button
                  key={t}
                  onClick={() => toggleDietary(t)}
                  className={`shrink-0 text-xs font-semibold px-3 py-1.5 rounded-full border transition ${
                    on ? "bg-leaf text-cream border-leaf" : "bg-cream border-border text-muted-foreground hover:border-leaf"
                  }`}
                >
                  {on ? "✓ " : ""}
                  {t}
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <div className="text-center py-16 text-muted-foreground">Loading kitchens…</div>
        ) : (
          <>
            {isEmpty && (
              <div className="mb-6 bg-gradient-to-br from-cream to-mango/10 rounded-3xl border border-mango/30 p-5 sm:p-6">
                <div className="flex flex-col md:flex-row md:items-center gap-4">
                  <div className="flex items-start gap-4 flex-1 min-w-0">
                    <div className="text-4xl shrink-0">🍳</div>
                    <div className="min-w-0">
                      <h3 className="font-display font-bold text-xl sm:text-2xl text-cocoa leading-tight">
                        No home kitchens serving {emptyLabel} yet
                      </h3>
                      <p className="text-sm text-muted-foreground mt-1.5">
                        Be the first home chef on Ghorer Ranna to list {cuisine !== "All" ? cuisine : "this"} — claim the spot before anyone else in your area does.
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2 flex-wrap md:flex-nowrap shrink-0">
                    <button onClick={onClearFilters} className="bg-background text-cocoa border border-border font-semibold px-5 py-2.5 rounded-full hover:border-primary transition text-sm">
                      Clear filters
                    </button>
                    <ChefSignupDialog>
                      <button className="bg-cocoa text-cream font-bold px-5 py-2.5 rounded-full hover:bg-leaf transition text-sm whitespace-nowrap">
                        List my kitchen →
                      </button>
                    </ChefSignupDialog>
                  </div>
                </div>
              </div>
            )}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayItems.map((c) => {
              const isFav = favorites.has(c.id);
              return (
                <article
                  key={c.id}
                  className="group bg-card rounded-3xl overflow-hidden border border-border hover:shadow-xl hover:shadow-cocoa/10 hover:-translate-y-1 transition"
                >
                  <div className="relative aspect-[5/4] overflow-hidden cursor-pointer" onClick={() => onSelect(c)}>
                    <img
                      src={c.photo_url ?? FALLBACK_DISH_IMG}
                      alt={c.name}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />
                    {c.chef.name.toUpperCase().startsWith("DEMO") && (
                      <span className="absolute top-3 left-3 bg-cocoa text-cream text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-wider shadow-md">
                        🎬 Demo kitchen
                      </span>
                    )}
                    {!c.chef.name.toUpperCase().startsWith("DEMO") && c.dietary_tags.length > 0 && (
                      <span className="absolute top-3 left-3 bg-background/95 backdrop-blur text-[10px] font-bold px-2.5 py-1 rounded-full text-cocoa">
                        {c.dietary_tags[0]}
                      </span>
                    )}
                    {c.offer && (
                      <Link
                        to="/offers"
                        search={{ dish: c.id }}
                        onClick={(e) => e.stopPropagation()}
                        className="absolute bottom-3 left-3 inline-flex items-center gap-1 bg-gradient-to-r from-primary to-mango text-cream text-[10px] font-black px-2.5 py-1 rounded-full shadow-lg hover:scale-105 transition"
                      >
                        <Sparkles className="w-3 h-3" />
                        OFFER · -{Math.round(((c.offer.original_price - c.offer.offer_price) / c.offer.original_price) * 100)}%
                      </Link>
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFav(c.id);
                      }}
                      className="absolute top-3 right-3 w-9 h-9 rounded-full bg-background/95 grid place-items-center hover:bg-primary transition"
                      aria-label="Save to favorites"
                    >
                      <Heart className={`w-4 h-4 ${isFav ? "fill-red-500 text-red-500" : "text-cocoa"}`} />
                    </button>
                  </div>
                  <div className="p-5">
                    {/* Title row */}
                    <div className="flex items-start justify-between gap-3">
                      <h3
                        onClick={() => onSelect(c)}
                        className="font-sans font-semibold text-[17px] text-cocoa leading-snug tracking-tight cursor-pointer line-clamp-2 flex-1"
                      >
                        {c.name}
                      </h3>
                      <div className="text-right shrink-0">
                        {c.offer ? (
                          <>
                            <div className="font-sans font-bold text-2xl text-leaf leading-none tracking-tight">৳{c.offer.offer_price}</div>
                            <div className="text-xs text-muted-foreground line-through mt-0.5">৳{c.offer.original_price}</div>
                          </>
                        ) : (
                          <div className="font-sans font-bold text-2xl text-cocoa leading-none tracking-tight">৳{c.price}</div>
                        )}
                        {c.serving_size && (
                          <div className="text-[10px] text-muted-foreground mt-1 max-w-[110px] leading-tight">
                            {c.serving_size}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Chef byline */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectChef(c.chef);
                      }}
                      className="mt-1.5 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-cocoa transition group/by"
                    >
                      <span>by</span>
                      <span className="font-sans font-semibold text-leaf group-hover/by:underline">
                        {c.chef.name}
                      </span>
                      {c.chef.verified && <BadgeCheck className="w-3.5 h-3.5 text-leaf" />}
                      <FoundingChefBadge chef={c.chef} />
                    </button>

                    {/* Meta row — divided pills */}
                    <div className="mt-4 flex items-center gap-2 text-xs flex-wrap">
                      <span className="inline-flex items-center gap-1 bg-turmeric/15 text-cocoa font-semibold px-2.5 py-1 rounded-full">
                        <Star className="w-3 h-3 fill-turmeric text-turmeric" />
                        {Number(c.chef.rating).toFixed(1)}
                        <span className="text-muted-foreground font-normal">({c.chef.rating_count})</span>
                      </span>
                      {c.prep_time_minutes ? (
                        <span className="inline-flex items-center gap-1 bg-leaf/10 text-leaf font-semibold px-2.5 py-1 rounded-full">
                          <Clock className="w-3 h-3" />~{c.prep_time_minutes}m
                        </span>
                      ) : null}
                      <span className="inline-flex items-center gap-1 text-muted-foreground font-medium px-1">
                        <MapPin className="w-3 h-3" />
                        {c.chef.area}
                      </span>
                    </div>

                    {/* Availability */}
                    {(() => {
                      const av = getAvailability(c.chef);
                      if (av.state === "unset") return null;
                      const tone =
                        av.state === "open"
                          ? "bg-leaf/10 text-leaf border-leaf/30"
                          : av.state === "cutoff_passed"
                            ? "bg-mango/15 text-cocoa border-mango/40"
                            : "bg-destructive/10 text-destructive border-destructive/30";
                      return (
                        <div className={`mt-3 text-[11px] font-bold px-2.5 py-1 rounded-full border inline-flex items-center gap-1.5 ${tone}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${av.state === "open" ? "bg-leaf animate-pulse" : "bg-current opacity-60"}`} />
                          {availabilityLabel(av)}
                        </div>
                      );
                    })()}

                    {/* CTA */}
                    {(() => {
                      const av = getAvailability(c.chef);
                      const closed = av.state === "closed" || av.state === "cutoff_passed";
                      return (
                        <button
                          onClick={() => onAdd(c)}
                          disabled={closed && !isDemoDish(c.id)}
                          className="mt-4 w-full bg-primary text-primary-foreground font-bold py-3 rounded-full hover:bg-cocoa hover:text-cream transition disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {isDemoDish(c.id) ? "Sign up to list yours" : closed ? "Not accepting orders now" : "Add to cart"}
                        </button>
                      );
                    })()}
                  </div>
                </article>
              );
            })}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

export function DishDialog({
  dish,
  onClose,
  onAdd,
  isFav,
  toggleFav,
  onOpenChefProfile,
}: {
  dish: DishWithChef | null;
  onClose: () => void;
  onAdd: (d: DishWithChef, qty: number) => void;
  isFav: boolean;
  toggleFav: (id: string) => void;
  onOpenChefProfile: (chef: ChefRow) => void;
}) {
  const [qty, setQty] = useState(1);
  const [descExpanded, setDescExpanded] = useState(false);
  const [renderDish, setRenderDish] = useState<DishWithChef | null>(dish);
  const [, setNowTick] = useState(0);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const dragStartY = useRef<number | null>(null);
  const dragLastY = useRef(0);
  const dragging = useRef(false);
  const fromHandle = useRef(false);
  const closing = useRef(false);
  useEffect(() => {
    if (dish) {
      setRenderDish(dish);
      setQty(1);
      setDescExpanded(false);
      closing.current = false;
    } else if (!closing.current) {
      setRenderDish(null);
    }
  }, [dish]);
  // Re-render exactly when the open dish's offer expires so the ribbon, banner
  // and discounted price disappear in place without needing a reload.
  useEffect(() => {
    const exp = renderDish?.offer ? new Date(renderDish.offer.expires_at).getTime() : 0;
    if (!exp || exp <= Date.now()) return;
    const id = window.setTimeout(() => setNowTick((x) => x + 1), exp - Date.now() + 100);
    return () => window.clearTimeout(id);
  }, [renderDish]);

  const closeSmoothly = () => {
    if (closing.current) return;
    closing.current = true;
    dragging.current = false;
    const el = contentRef.current;
    const closeDuration = 420;
    const finishClose = () => {
      onClose();
      setRenderDish(null);
      closing.current = false;
    };
    if (el) {
      const h = el.offsetHeight || window.innerHeight;
      const fromTransform = getComputedStyle(el).transform;
      const startTransform = fromTransform && fromTransform !== "none" ? fromTransform : "translate3d(0, 0, 0)";
      const endTransform = `translate3d(${-el.offsetWidth / 2}px, ${h + 32}px, 0)`;
      el.getAnimations().forEach((animation) => animation.cancel());
      el.style.animation = "none";
      el.style.transition = "none";
      el.style.transform = startTransform;
      const animation = el.animate([{ transform: startTransform }, { transform: endTransform }], {
        duration: closeDuration,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        fill: "forwards",
      });
      let finished = false;
      const safeFinish = () => {
        if (finished) return;
        finished = true;
        finishClose();
      };
      animation.onfinish = safeFinish;
      window.setTimeout(safeFinish, closeDuration + 80);
      return;
    }
    window.setTimeout(finishClose, closeDuration);
  };

  const setTransform = (y: number, withTransition = false) => {
    const el = contentRef.current;
    if (!el) return;
    el.style.transition = withTransition ? "transform 240ms cubic-bezier(0.22,1,0.36,1)" : "none";
    el.style.transform = `translate3d(-50%, ${Math.max(0, y)}px, 0)`;
  };

  const startDrag = (clientY: number, viaHandle: boolean) => {
    dragStartY.current = clientY;
    dragLastY.current = 0;
    dragging.current = true;
    fromHandle.current = viaHandle;
  };
  const onSheetTouchStart = (e: React.TouchEvent) => {
    const sc = scrollerRef.current;
    if (sc && sc.scrollTop > 0) return;
    startDrag(e.touches[0].clientY, false);
  };
  const onHandleTouchStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    startDrag(e.touches[0].clientY, true);
  };
  const onDragMove = (e: React.TouchEvent) => {
    if (!dragging.current || dragStartY.current == null) return;
    const dy = e.touches[0].clientY - dragStartY.current;
    if (dy <= 0) {
      setTransform(0);
      dragLastY.current = 0;
      return;
    }
    if (e.cancelable) e.preventDefault();
    dragLastY.current = dy;
    setTransform(dy);
  };
  const onDragEnd = () => {
    if (!dragging.current) return;
    dragging.current = false;
    const h = contentRef.current?.offsetHeight ?? window.innerHeight;
    if (dragLastY.current > Math.min(140, h * 0.22)) {
      closeSmoothly();
    } else {
      setTransform(0, true);
    }
  };

  const handleShare = async () => {
    if (!dish) return;
    const shareData = {
      title: dish.name,
      text: `Check out ${dish.name} by ${dish.chef.name} on Ghorer Ranna`,
      url: typeof window !== "undefined" ? window.location.href : "",
    };
    try {
      if (navigator.share) await navigator.share(shareData);
      else {
        await navigator.clipboard.writeText(shareData.url);
        toast.success("Link copied");
      }
    } catch {
      /* dismissed */
    }
  };

  return (
    <Dialog
      open={!!renderDish}
      onOpenChange={(o) => {
        if (!o) closeSmoothly();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/70 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          ref={contentRef}
          onTouchMove={onDragMove}
          onTouchEnd={onDragEnd}
          onTouchCancel={onDragEnd}
          style={{ left: "50%", transform: "translate3d(-50%, 0, 0)" }}
          className="fixed z-50 w-full max-w-xl p-0 overflow-hidden max-h-[100vh] sm:max-h-[92vh] h-[100vh] sm:h-auto rounded-none sm:rounded-3xl border-0 shadow-2xl bg-transparent flex flex-col gap-0 top-auto bottom-0 data-[state=open]:animate-dish-slide-up data-[state=closed]:animate-none touch-pan-y will-change-transform"
        >
        {renderDish && (() => {
          const activeDish = renderDish;
          const liveOffer =
            activeDish.offer && new Date(activeDish.offer.expires_at).getTime() > Date.now()
              ? activeDish.offer
              : null;
          const av = getAvailability(activeDish.chef);
          const closed = av.state === "closed" || av.state === "cutoff_passed";
          const longDesc = (activeDish.description ?? "").length > 140;
          return (
            <>
              {/* Hidden a11y header */}
              <DialogHeader className="sr-only">
                <DialogTitle>{activeDish.name}</DialogTitle>
                <DialogDescription>by {activeDish.chef.name}</DialogDescription>
              </DialogHeader>

              {/* Hero image (full bleed) */}
              <div className="relative h-[44vh] sm:h-[46vh] shrink-0 bg-cocoa">
                <img
                  src={activeDish.photo_url ?? FALLBACK_DISH_IMG}
                  alt={activeDish.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/35 to-transparent pointer-events-none" />

                {/* Top action row */}
                <div className="absolute top-4 inset-x-4 flex items-center justify-between">
                  <button
                    onClick={closeSmoothly}
                    aria-label="Back"
                    className="w-11 h-11 rounded-full bg-white/95 backdrop-blur grid place-items-center shadow-lg active:scale-95 transition"
                  >
                    <ArrowLeft className="w-5 h-5 text-cocoa" strokeWidth={2.5} />
                  </button>
                  <div className="flex items-center gap-2.5">
                    <button
                      onClick={() => toggleFav(activeDish.id)}
                      aria-label="Save"
                      className="w-11 h-11 rounded-full bg-white/95 backdrop-blur grid place-items-center shadow-lg active:scale-95 transition"
                    >
                      <Heart className={`w-5 h-5 ${isFav ? "fill-red-500 text-red-500" : "text-cocoa"}`} strokeWidth={2.5} />
                    </button>
                    <button
                      onClick={handleShare}
                      aria-label="Share"
                      className="w-11 h-11 rounded-full bg-white/95 backdrop-blur grid place-items-center shadow-lg active:scale-95 transition"
                    >
                      <Share2 className="w-5 h-5 text-cocoa" strokeWidth={2.5} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Content sheet */}
              <div
                onTouchStart={onSheetTouchStart}
                className="relative flex-1 min-h-0 -mt-6 bg-background rounded-t-3xl shadow-[0_-10px_40px_-10px_rgba(0,0,0,0.15)] flex flex-col"
              >
                {/* grab handle */}
                <div
                  onTouchStart={onHandleTouchStart}
                  className="pt-2.5 pb-2 grid place-items-center cursor-grab active:cursor-grabbing touch-none"
                >
                  <div className="h-1.5 w-12 rounded-full bg-border" />
                </div>

                <div ref={scrollerRef} className="flex-1 overflow-y-auto glow-scroll px-5 sm:px-7 pb-4">
                  {/* Title + rating */}
                  <div className="flex items-start justify-between gap-3 pt-2">
                    <div className="min-w-0">
                      <h2 className="font-display font-black text-2xl sm:text-[28px] text-cocoa leading-tight truncate">
                        {activeDish.name}
                      </h2>
                      <div className="text-sm text-muted-foreground mt-0.5 truncate">
                        by{" "}
                        <button
                          onClick={() => onOpenChefProfile(activeDish.chef)}
                          className="font-semibold text-cocoa hover:text-leaf transition"
                        >
                          {activeDish.chef.name}
                        </button>
                      </div>
                    </div>
                    <div className="shrink-0 inline-flex items-center gap-1 bg-cream rounded-full px-2.5 py-1 border border-border">
                      <Star className="w-4 h-4 fill-turmeric text-turmeric" strokeWidth={2.5} />
                      <span className="text-sm font-black text-cocoa">
                        {Number(activeDish.chef.rating).toFixed(1)}
                      </span>
                    </div>
                  </div>

                  {liveOffer && (
                    <div className="mt-3 rounded-2xl border border-primary/30 bg-gradient-to-r from-primary/10 via-mango/15 to-turmeric/10 px-3 py-2.5 flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-mango text-cream grid place-items-center shrink-0">
                        <Tag className="w-4 h-4" strokeWidth={2.5} />
                      </span>
                      <div className="flex-1 min-w-0 text-left">
                        <div className="text-[11px] font-black uppercase tracking-widest text-primary">
                          Limited offer · -{Math.round(((liveOffer.original_price - liveOffer.offer_price) / liveOffer.original_price) * 100)}%
                        </div>
                        <div className="text-[11px] text-cocoa/80 truncate">
                          Was <span className="line-through">৳{liveOffer.original_price}</span> · Now <span className="font-bold text-leaf">৳{liveOffer.offer_price}</span>
                        </div>
                      </div>
                    </div>
                  )}
                  {/* Chef row with avatar + actions */}
                  <button
                    onClick={() => onOpenChefProfile(activeDish.chef)}
                    className="mt-4 w-full flex items-center justify-between gap-3 group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-12 rounded-full overflow-hidden bg-cream border border-border grid place-items-center shrink-0">
                        {activeDish.chef.photo_url ? (
                          <img src={activeDish.chef.photo_url} alt={activeDish.chef.name} className="w-full h-full object-cover" />
                        ) : (
                          <UserIcon className="w-5 h-5 text-cocoa/60" strokeWidth={2.5} />
                        )}
                      </div>
                      <div className="min-w-0 text-left">
                        <div className="font-bold text-cocoa text-sm truncate flex items-center gap-1">
                          {activeDish.chef.name}
                          {activeDish.chef.verified && <BadgeCheck className="w-3.5 h-3.5 text-leaf" />}
                        </div>
                        <div className="text-[11px] text-muted-foreground truncate flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-leaf" strokeWidth={2.5} />
                          {activeDish.chef.area}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {activeDish.chef.bkash_number && (
                        <a
                          href={`tel:${activeDish.chef.bkash_number}`}
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`Call ${activeDish.chef.name}`}
                          className="w-10 h-10 rounded-full bg-cream border border-border grid place-items-center hover:bg-turmeric/20 transition"
                        >
                          <Phone className="w-4 h-4 text-cocoa" strokeWidth={2.5} />
                        </a>
                      )}
                      <span className="w-10 h-10 rounded-full bg-cocoa text-cream grid place-items-center group-hover:bg-leaf transition">
                        <ChevronRight className="w-4 h-4" strokeWidth={2.5} />
                      </span>
                    </div>
                  </button>

                  {/* Description */}
                  {activeDish.description && (
                    <div className="mt-5">
                      <h3 className="font-display font-bold text-base text-cocoa mb-1.5">Description</h3>
                      <p className={`text-[14px] leading-relaxed text-cocoa/75 ${descExpanded ? "" : "line-clamp-3"}`}>
                        {activeDish.description}
                      </p>
                      {longDesc && (
                        <button
                          onClick={() => setDescExpanded((v) => !v)}
                          className="mt-1 text-[13px] font-bold text-primary hover:underline"
                        >
                          {descExpanded ? "Show less" : "Read more"}
                        </button>
                      )}
                    </div>
                  )}

                  {/* Info chips: Ready in / Serves */}
                  {(activeDish.prep_time_minutes || activeDish.serving_size) && (
                    <div className="mt-5 grid grid-cols-2 gap-3">
                      {activeDish.prep_time_minutes ? (
                        <div className="flex items-center gap-3 bg-cream rounded-2xl p-3 border border-border">
                          <div className="w-11 h-11 rounded-full bg-background grid place-items-center shrink-0 border border-border">
                            <Clock className="w-5 h-5 text-primary" strokeWidth={2.5} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11px] text-muted-foreground font-semibold">Ready in</div>
                            <div className="text-sm font-black text-cocoa truncate">~{activeDish.prep_time_minutes} min</div>
                          </div>
                        </div>
                      ) : null}
                      {activeDish.serving_size && (
                        <div className="flex items-center gap-3 bg-cream rounded-2xl p-3 border border-border">
                          <div className="w-11 h-11 rounded-full bg-background grid place-items-center shrink-0 border border-border">
                            <Utensils className="w-5 h-5 text-leaf" strokeWidth={2.5} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11px] text-muted-foreground font-semibold">Serves</div>
                            <div className="text-sm font-black text-cocoa truncate">{activeDish.serving_size}</div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Diet & allergens */}
                  {(activeDish.dietary_tags.length > 0 || activeDish.allergens.length > 0) && (
                    <div className="mt-5 space-y-3">
                      {activeDish.dietary_tags.length > 0 && (
                        <div>
                          <div className="text-[10px] uppercase tracking-wide font-bold text-muted-foreground mb-1.5 flex items-center gap-1">
                            <Leaf className="w-3 h-3 text-leaf" strokeWidth={2.5} /> Diet
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {activeDish.dietary_tags.map((t) => (
                              <span key={t} className="text-[11px] font-bold bg-leaf/10 text-leaf px-2.5 py-1 rounded-full">
                                {t}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                      {activeDish.allergens.length > 0 && (
                        <div>
                          <div className="text-[10px] uppercase tracking-wide font-bold text-muted-foreground mb-1.5 flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3 text-destructive" strokeWidth={2.5} /> Contains
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {activeDish.allergens.map((t) => (
                              <span key={t} className="text-[11px] font-bold bg-destructive/10 text-destructive px-2.5 py-1 rounded-full">
                                {t}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Availability pill */}
                  {av.state !== "unset" && (
                    <div className="mt-5 flex justify-center">
                      <div
                        className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full ${
                          av.state === "open"
                            ? "bg-leaf/10 text-leaf"
                            : av.state === "cutoff_passed"
                              ? "bg-mango/20 text-cocoa"
                              : "bg-destructive/10 text-destructive"
                        }`}
                      >
                        <CircleDot
                          className={`w-3 h-3 ${av.state === "open" ? "animate-pulse" : ""}`}
                          strokeWidth={2.5}
                        />
                        {availabilityLabel(av)}
                      </div>
                    </div>
                  )}

                  {/* Quantity */}
                  <div className="mt-5 flex items-center justify-between bg-cream rounded-2xl p-2.5 border border-border">
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wide pl-2">Qty</span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setQty((q) => Math.max(1, q - 1))}
                        className="w-9 h-9 grid place-items-center rounded-full bg-background hover:bg-turmeric/20 transition border border-border"
                        aria-label="Decrease"
                      >
                        <Minus className="w-4 h-4 text-cocoa" strokeWidth={2.5} />
                      </button>
                      <span className="font-display font-black text-lg w-9 text-center text-cocoa">{qty}</span>
                      <button
                        onClick={() => setQty((q) => q + 1)}
                        className="w-9 h-9 grid place-items-center rounded-full bg-background hover:bg-turmeric/20 transition border border-border"
                        aria-label="Increase"
                      >
                        <Plus className="w-4 h-4 text-cocoa" strokeWidth={2.5} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Sticky CTA bar */}
                <div className="px-4 sm:px-6 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] bg-background border-t border-border/60">
                    <button
                      onClick={() => onAdd(activeDish, qty)}
                    disabled={closed}
                    className="w-full h-16 rounded-full bg-primary text-primary-foreground font-bold text-base flex items-center justify-between pl-6 pr-2 disabled:opacity-50 shadow-[0_15px_40px_-15px_color-mix(in_oklab,var(--primary)_70%,transparent)] active:scale-[0.99] transition"
                  >
                    <span className="flex items-baseline gap-2">
                      <span className="font-display font-black text-xl">৳{(liveOffer?.offer_price ?? activeDish.price) * qty}</span>
                      {liveOffer && (
                        <span className="font-sans text-xs line-through opacity-70">৳{liveOffer.original_price * qty}</span>
                      )}
                    </span>
                    <span className="h-12 px-5 rounded-full bg-background text-cocoa flex items-center gap-2 font-bold">
                      <ShoppingCart className="w-4 h-4" strokeWidth={2.5} />
                      {closed ? "Closed" : "Add to Cart"}
                    </span>
                  </button>
                </div>
              </div>
            </>
          );
        })()}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </Dialog>
  );
}

function CartSheet({
  open,
  onOpenChange,
  cart,
  total,
  updateQty,
  removeItem,
  location,
  onCheckout,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  cart: CartItem[];
  total: number;
  updateQty: (id: string, delta: number) => void;
  removeItem: (id: string) => void;
  location: string;
  onCheckout: () => void;
}) {
  const delivery = cart.length > 0 ? 60 : 0;
  const platformFee = cart.length > 0 ? 9 : 0;
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-md flex flex-col">
        <SheetHeader>
          <SheetTitle className="font-display text-2xl text-cocoa">Your cart</SheetTitle>
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            <MapPin className="w-3 h-3" /> {location}
          </p>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto -mx-6 px-6 py-4 space-y-3">
          {cart.length === 0 ? (
            <div className="text-center py-16">
              <div className="text-5xl mb-3">🛒</div>
              <p className="font-display font-bold text-xl text-cocoa">Your cart is empty</p>
            </div>
          ) : (
            cart.map((c) => (
              <div key={c.dish.id} className="flex gap-3 bg-cream rounded-2xl p-3 border border-border">
                <img src={c.dish.photo_url ?? FALLBACK_DISH_IMG} alt={c.dish.name} className="w-16 h-16 rounded-xl object-cover" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-cocoa truncate">{c.dish.name}</div>
                      <div className="text-xs text-muted-foreground truncate">by {c.chef.name}</div>
                    </div>
                    <button onClick={() => removeItem(c.dish.id)} className="text-muted-foreground hover:text-destructive shrink-0" aria-label="Remove">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <div className="flex items-center gap-2 bg-background rounded-full px-1 py-0.5 border border-border">
                      <button onClick={() => updateQty(c.dish.id, -1)} className="w-7 h-7 grid place-items-center rounded-full hover:bg-cream">
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="font-bold text-sm w-5 text-center">{c.qty}</span>
                      <button onClick={() => updateQty(c.dish.id, 1)} className="w-7 h-7 grid place-items-center rounded-full hover:bg-cream">
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="font-display font-black text-cocoa">৳{c.dish.price * c.qty}</div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <SheetFooter className="border-t border-border pt-4">
            <div className="w-full space-y-2">
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Subtotal</span>
                <span>৳{total}</span>
              </div>
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Delivery</span>
                <span>৳{delivery}</span>
              </div>
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Platform fee</span>
                <span>৳{platformFee}</span>
              </div>
              <div className="flex justify-between font-display font-black text-xl text-cocoa pt-2 border-t border-border">
                <span>Total</span>
                <span>৳{total + delivery + platformFee}</span>
              </div>
              <Button
                onClick={onCheckout}
                className="w-full bg-cocoa hover:bg-cocoa/90 text-cream font-bold py-6 rounded-full text-base mt-2 flex items-center gap-2 justify-center"
              >
                <Smartphone className="w-5 h-5" /> Checkout · ৳{total + delivery + platformFee}
              </Button>
            </div>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}

type CheckoutData = {
  customerName: string;
  phone: string;
  method: "cod" | "bkash";
  trxId: string;
  addressArea: string;
  addressRoad: string;
  addressHouse: string;
  addressLandmark: string;
};

function CheckoutDialog({
  open,
  onOpenChange,
  cart,
  total,
  location,
  onPlace,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  cart: CartItem[];
  total: number;
  location: string;
  onPlace: (data: CheckoutData) => void;
}) {
  const [method, setMethod] = useState<"cod" | "bkash">("cod");
  const [trxId, setTrxId] = useState("");
  const [customer, setCustomer] = useState("");
  const [phone, setPhone] = useState("");
  const [area, setArea] = useState(location);
  const [road, setRoad] = useState("");
  const [house, setHouse] = useState("");
  const [landmark, setLandmark] = useState("");
  const [copied, setCopied] = useState(false);
  const [adminBkash, setAdminBkash] = useState<string>("");
  const delivery = cart.length > 0 ? 60 : 0;
  const platformFee = cart.length > 0 ? 9 : 0;
  const grand = total + delivery + platformFee;

  useEffect(() => {
    if (!open) return;
    getAdminBkash().then((r) => setAdminBkash(r.number)).catch(() => {});
  }, [open]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(adminBkash.replace(/[^0-9]/g, ""));
      setCopied(true);
      toast.success("bKash number copied");
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Could not copy");
    }
  };

  const confirm = () => {
    if (!customer.trim()) return toast.error("Please enter your name");
    if (!/^01[0-9]{9}$/.test(phone.trim())) return toast.error("Enter a valid 11-digit Bangladeshi mobile number");
    if (!area.trim()) return toast.error("Please enter your area");
    if (method === "cod") {
      if (!house.trim()) return toast.error("House/flat is required for cash on delivery");
      if (!road.trim()) return toast.error("Road number is required for cash on delivery");
    }
    if (method === "bkash" && trxId.trim().length < 6) {
      return toast.error("Please enter your bKash Transaction ID");
    }
    onPlace({
      customerName: customer.trim(),
      phone: phone.trim(),
      method,
      trxId: method === "bkash" ? trxId.trim() : "",
      addressArea: area.trim(),
      addressRoad: road.trim(),
      addressHouse: house.trim(),
      addressLandmark: landmark.trim(),
    });
    setTrxId("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto fancy-scroll">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl text-cocoa">Checkout</DialogTitle>
          <DialogDescription>Choose how you'd like to pay and where we should deliver.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Payment method selector */}
          <div>
            <Label className="mb-2 block">Payment method</Label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMethod("cod")}
                className={`rounded-2xl border-2 p-3 text-left transition ${
                  method === "cod" ? "border-cocoa bg-cream" : "border-border hover:border-cocoa/50"
                }`}
              >
                <div className="font-display font-bold text-cocoa">💵 Cash on Delivery</div>
                <div className="text-xs text-muted-foreground">Pay the rider when food arrives</div>
              </button>
              <button
                type="button"
                onClick={() => setMethod("bkash")}
                className={`rounded-2xl border-2 p-3 text-left transition ${
                  method === "bkash" ? "border-[#E2136E] bg-[#E2136E]/5" : "border-border hover:border-[#E2136E]/50"
                }`}
              >
                <div className="font-display font-bold text-[#E2136E]">bKash</div>
                <div className="text-xs text-muted-foreground">Pay now via bKash</div>
              </button>
            </div>
          </div>

          {/* Contact */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label htmlFor="cust">Your name</Label>
              <Input id="cust" value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="Rafiq Ahmed" maxLength={80} />
            </div>
            <div>
              <Label htmlFor="phone">Mobile</Label>
              <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" inputMode="numeric" maxLength={11} />
            </div>
          </div>

          {/* Address */}
          <div className="rounded-2xl border border-border bg-cream/50 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-cocoa flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-leaf" /> Delivery address
              </div>
              {method === "cod" && <span className="text-[10px] uppercase tracking-wider text-leaf font-bold">Required</span>}
            </div>
            <div>
              <Label htmlFor="area" className="text-xs">Area / Neighborhood *</Label>
              <Input id="area" value={area} onChange={(e) => setArea(e.target.value)} placeholder="Dhanmondi, Dhaka" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor="house" className="text-xs">House/Flat {method === "cod" && "*"}</Label>
                <Input id="house" value={house} onChange={(e) => setHouse(e.target.value)} placeholder="Flat 4B, House 12" />
              </div>
              <div>
                <Label htmlFor="road" className="text-xs">Road {method === "cod" && "*"}</Label>
                <Input id="road" value={road} onChange={(e) => setRoad(e.target.value)} placeholder="5/A" />
              </div>
            </div>
            <div>
              <Label htmlFor="landmark" className="text-xs">Landmark (optional)</Label>
              <Input id="landmark" value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder="Near Star Kabab" />
            </div>
          </div>

          {/* bKash payment instructions — single admin number */}
          {method === "bkash" && (
            <div className="space-y-2">
              <div className="rounded-2xl border border-border bg-cream p-3">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div>
                    <div className="text-xs text-muted-foreground">Send payment to</div>
                    <div className="font-display font-bold text-cocoa">Ghorer Ranna</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Amount</div>
                    <div className="font-display font-black text-cocoa">৳{grand}</div>
                  </div>
                </div>
                <button
                  onClick={copy}
                  disabled={!adminBkash}
                  className="w-full flex items-center justify-between gap-2 bg-background border border-dashed border-[#E2136E] rounded-xl px-3 py-2 hover:bg-[#E2136E]/5 disabled:opacity-50"
                >
                  <div className="flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-[#E2136E]" />
                    <span className="font-mono font-bold text-cocoa tracking-wide">{adminBkash || "Loading…"}</span>
                  </div>
                  {copied ? <Check className="w-4 h-4 text-leaf" /> : <Copy className="w-4 h-4 text-muted-foreground" />}
                </button>
                <p className="text-[11px] text-muted-foreground mt-2">Send Money to this bKash, then paste the Transaction ID below.</p>
              </div>
              <div>
                <Label htmlFor="trx">bKash Transaction ID</Label>
                <Input id="trx" value={trxId} onChange={(e) => setTrxId(e.target.value)} placeholder="e.g. 9F7HX2K3LM" className="font-mono tracking-wider" />
              </div>
            </div>
          )}

          {/* Totals */}
          <div className="border-t border-border pt-3 space-y-1">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Food subtotal</span>
              <span className="font-semibold text-cocoa">৳{total}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Delivery {method === "cod" ? "(pay rider)" : ""}</span>
              <span className="font-semibold text-cocoa">৳{delivery}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Platform fee</span>
              <span className="font-semibold text-cocoa">৳{platformFee}</span>
            </div>
            <div className="flex justify-between font-display font-black text-lg text-cocoa">
              <span>Grand total</span>
              <span>৳{grand}</span>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            onClick={confirm}
            className={`w-full font-bold rounded-full py-6 text-white ${
              method === "bkash" ? "bg-[#E2136E] hover:bg-[#c5105f]" : "bg-cocoa hover:bg-leaf"
            }`}
          >
            {method === "cod" ? `Place order (Pay ৳${grand} on delivery)` : "Confirm payment & place order"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const SERVING_PRESETS = [
  "Suitable for 1 person",
  "Suitable for 2 people",
  "Family pack (3–4 people)",
  "Party pack (5+ people)",
  "1 piece",
  "Half kg",
  "1 kg",
];

type MenuDraft = {
  name: string;
  price: string;
  cuisine: Cuisine;
  mealType: MealType | "";
  description: string;
  photoFile: File | null;
  photoPreview: string;
  dietary: Set<string>;
  allergens: string;
  servingPreset: string; // one of SERVING_PRESETS or "Other"
  servingCustom: string; // free-text when servingPreset === "Other"
  prepTimeMinutes: string; // typical prep time in minutes (optional)
};

const emptyMenuItem = (): MenuDraft => ({
  name: "",
  price: "",
  cuisine: "Biriyani",
  mealType: "",
  description: "",
  photoFile: null,
  photoPreview: "",
  dietary: new Set(),
  allergens: "",
  servingPreset: "Suitable for 1 person",
  servingCustom: "",
  prepTimeMinutes: "",
});

function ChefSignupDialog({
  children,
  open: openProp,
  onOpenChange: onOpenChangeProp,
}: {
  children?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (o: boolean) => void;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [openState, setOpenState] = useState(false);
  const isControlled = openProp !== undefined;
  const open = isControlled ? !!openProp : openState;
  const setOpen = (o: boolean) => {
    if (!isControlled) setOpenState(o);
    onOpenChangeProp?.(o);
  };
  const [busy, setBusy] = useState(false);
  const DRAFT_KEY = "ghorer:chef-signup-draft:v1";
  const emptyForm = {
    name: "",
    bio: "",
    area: "",
    bkash: "",
    open_time: "10:00",
    close_time: "22:00",
    order_cutoff_time: "20:00",
  };
  // Hydrate from localStorage so a session refresh / accidental close
  // doesn't lose the user's progress mid-listing.
  const initialDraft = (() => {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { form?: typeof emptyForm; menu?: Array<Omit<MenuDraft, "dietary"> & { dietary?: unknown }>; pin?: [number, number] | null };
      // dietary was a Set in memory but JSON.stringify writes it as {}.
      // Rehydrate it back into a Set so .has()/Array.from() work again.
      const menu = parsed.menu?.map((m) => ({
        ...m,
        dietary: new Set<string>(Array.isArray(m.dietary) ? (m.dietary as string[]) : []),
      })) as MenuDraft[] | undefined;
      return { ...parsed, menu };
    } catch {
      return null;
    }
  })();
  const [form, setForm] = useState({ ...emptyForm, ...(initialDraft?.form ?? {}) });
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [menu, setMenu] = useState<MenuDraft[]>(
    initialDraft?.menu && initialDraft.menu.length > 0 ? initialDraft.menu : [emptyMenuItem()]
  );
  const [pin, setPin] = useState<[number, number] | null>(initialDraft?.pin ?? null);

  // Auto-save draft (text fields only — File objects can't be serialized).
  useEffect(() => {
    if (typeof window === "undefined") return;
    const hasContent =
      form.name.trim() || form.bio.trim() || form.area.trim() || form.bkash.trim() ||
      pin || menu.some((m) => m.name.trim() || Number(m.price) > 0);
    if (!hasContent) return;
    const t = window.setTimeout(() => {
      try {
        // Strip File refs and convert Sets to arrays before persisting.
        const safeMenu = menu.map(({ photoFile: _pf, dietary, ...rest }) => ({
          ...rest,
          dietary: Array.from(dietary),
        }));
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ form, menu: safeMenu, pin }));
      } catch {
        /* quota / private mode — ignore */
      }
    }, 400);
    return () => window.clearTimeout(t);
  }, [form, menu, pin]);

  const reset = () => {
    setForm(emptyForm);
    setPhotoFile(null);
    setPhotoPreview("");
    setMenu([emptyMenuItem()]);
    setPin(null);
    if (typeof window !== "undefined") {
      try { window.localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
    }
  };

  const updateMenu = (i: number, patch: Partial<MenuDraft>) =>
    setMenu((prev) => prev.map((m, idx) => (idx === i ? { ...m, ...patch } : m)));
  const addMenuItem = () => setMenu((prev) => [...prev, emptyMenuItem()]);
  const removeMenuItem = (i: number) => setMenu((prev) => prev.filter((_, idx) => idx !== i));

  const onTrigger = (e: React.MouseEvent) => {
    if (!user) {
      e.preventDefault();
      toast("Please log in first");
      navigate({ to: "/auth" });
    }
  };

  const handleSubmit = async () => {
    if (!user) return;
    if (!form.name.trim() || !form.area.trim() || !form.bkash.trim()) {
      toast.error("Please fill kitchen name, area and bKash number");
      return;
    }
    if (!pin) {
      toast.error("Please pin your exact kitchen location on the map");
      return;
    }
    const valid = menu.filter((m) => m.name.trim() && Number(m.price) > 0);
    if (valid.length === 0) {
      toast.error("Add at least one dish with a price");
      return;
    }
    setBusy(true);
    try {
      let photo_url: string | null = null;
      if (photoFile) photo_url = await uploadImage("chef-photos", user.id, photoFile);

      // Create or update chef
      const { data: existingChef } = await supabase.from("chefs").select("id").eq("user_id", user.id).maybeSingle();
      let chefId: string;
      const hoursPayload = {
        open_time: form.open_time || null,
        close_time: form.close_time || null,
        order_cutoff_time: form.order_cutoff_time || null,
      };
      if (existingChef) {
        chefId = existingChef.id;
        await supabase
          .from("chefs")
          .update({ name: form.name.trim(), bio: form.bio.trim() || null, area: form.area.trim(), bkash_number: form.bkash.trim(), lat: pin[0], lng: pin[1], ...hoursPayload, ...(photo_url ? { photo_url } : {}) })
          .eq("id", chefId);
      } else {
        const { data: newChef, error } = await supabase
          .from("chefs")
          .insert({
            user_id: user.id,
            name: form.name.trim(),
            bio: form.bio.trim() || null,
            area: form.area.trim(),
            bkash_number: form.bkash.trim(),
            photo_url,
            lat: pin[0],
            lng: pin[1],
            ...hoursPayload,
          })
          .select("id")
          .single();
        if (error || !newChef) throw error ?? new Error("Failed to create kitchen");
        chefId = newChef.id;
      }

      // Add chef role (idempotent via unique constraint)
      await supabase.from("user_roles").insert({ user_id: user.id, role: "chef" }).select().maybeSingle();

      // Upload + insert dishes
      for (const m of valid) {
        let dish_photo: string | null = null;
        if (m.photoFile) dish_photo = await uploadImage("dish-photos", user.id, m.photoFile);
        const serving_size =
          m.servingPreset === "Other"
            ? (m.servingCustom.trim() || null)
            : m.servingPreset || null;
        const prepTime = Number(m.prepTimeMinutes);
        await supabase.from("dishes").insert({
          chef_id: chefId,
          name: m.name.trim(),
          description: m.description.trim() || null,
          price: Number(m.price),
          cuisine: m.cuisine,
          meal_type: m.mealType || null,
          photo_url: dish_photo,
          serving_size,
          prep_time_minutes: Number.isFinite(prepTime) && prepTime > 0 ? Math.round(prepTime) : null,
          dietary_tags: Array.from(m.dietary),
          allergens: m.allergens
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        });
      }

      toast.success(`Welcome, ${form.name}! 🎉`, { description: `${valid.length} dish(es) live on Ghorer Ranna.` });
      setOpen(false);
      reset();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o && !user) {
          toast("Please log in first");
          navigate({ to: "/auth" });
          return;
        }
        setOpen(o);
        if (!o) reset();
      }}
    >
      {children ? (
        <DialogTrigger asChild onClick={onTrigger}>
          {children}
        </DialogTrigger>
      ) : null}
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/70 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          style={{ left: "50%", transform: "translate3d(-50%, 0, 0)" }}
          className="fixed z-50 w-full max-w-2xl p-0 overflow-hidden max-h-[100vh] sm:max-h-[92vh] h-[100vh] sm:h-auto rounded-none sm:rounded-3xl border-0 shadow-2xl bg-background flex flex-col gap-0 top-auto bottom-0 data-[state=open]:animate-dish-slide-up data-[state=closed]:animate-dish-slide-down will-change-transform"
        >
        <DialogPrimitive.Close
          aria-label="Close"
          className="absolute right-4 top-4 z-10 w-9 h-9 rounded-full bg-background/90 backdrop-blur grid place-items-center shadow-md active:scale-95 transition"
        >
          <X className="w-4 h-4 text-cocoa" />
        </DialogPrimitive.Close>
        {/* Polished gradient header */}
        <div className="relative shrink-0 px-5 sm:px-7 pt-6 pb-5 bg-gradient-to-br from-mango/25 via-cream to-leaf/15 border-b border-border">
          <div className="absolute -top-10 -right-10 w-40 h-40 rounded-full bg-mango/20 blur-3xl pointer-events-none" />
          <div className="relative flex items-start gap-3">
            <div className="w-12 h-12 rounded-2xl bg-cocoa text-cream grid place-items-center shrink-0 shadow-lg">
              <ChefHat className="w-6 h-6" />
            </div>
            <div className="flex-1 min-w-0">
              <DialogHeader className="space-y-1 text-left">
                <DialogTitle className="font-display text-xl sm:text-2xl text-cocoa leading-tight">
                  Become a Home Chef
                </DialogTitle>
                <DialogDescription className="text-xs sm:text-sm text-cocoa/70">
                  Your kitchen, your food, your prices — live in 5 minutes.
                </DialogDescription>
              </DialogHeader>
              <div className="mt-3 flex items-center gap-2 text-[11px] sm:text-xs">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-background/80 border border-border text-cocoa font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-leaf" /> Free to list
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-background/80 border border-border text-cocoa font-semibold">
                  <Clock className="w-3 h-3" /> ~5 min
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-background/80 border border-border text-cocoa font-semibold">
                  <Wallet className="w-3 h-3" /> Keep what you earn
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto fancy-scroll px-5 sm:px-7 py-5 sm:py-6 space-y-7">
          {/* Step 1: Kitchen */}
          <section className="space-y-4">
            <div className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-full bg-cocoa text-cream grid place-items-center font-display font-black text-sm shadow-md">1</span>
              <div>
                <h4 className="font-display font-bold text-base sm:text-lg text-cocoa leading-tight">About your kitchen</h4>
                <p className="text-[11px] text-muted-foreground">Tell customers who you are.</p>
              </div>
            </div>

            <label className="flex items-center gap-3 sm:gap-4 cursor-pointer rounded-2xl border-2 border-dashed border-border bg-cream/60 p-3 sm:p-4 hover:border-leaf hover:bg-cream transition">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-background border border-border overflow-hidden grid place-items-center shrink-0">
                {photoPreview ? <img src={photoPreview} alt="Kitchen" className="w-full h-full object-cover" /> : <Camera className="w-7 h-7 sm:w-8 sm:h-8 text-muted-foreground" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-bold text-cocoa text-sm sm:text-base truncate">{photoPreview ? "Change kitchen photo" : "Add a photo of you or your kitchen"}</div>
                <div className="text-[11px] sm:text-xs text-muted-foreground mt-0.5">Customers love seeing the chef behind the food.</div>
              </div>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setPhotoFile(f);
                  setPhotoPreview(URL.createObjectURL(f));
                }}
              />
            </label>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="kn">Your kitchen name</Label>
                <Input id="kn" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Tahmina's Rannaghor" />
              </div>
              <div>
                <Label htmlFor="ar">Area in Dhaka</Label>
                <Input id="ar" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} placeholder="e.g. Mirpur 10" />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="bk" className="flex items-center gap-1">
                  <span className="inline-block w-3 h-3 rounded-full bg-[#E2136E]" /> Your bKash / mobile number
                </Label>
                <Input id="bk" value={form.bkash} onChange={(e) => setForm({ ...form, bkash: e.target.value })} placeholder="01XXXXXXXXX" inputMode="numeric" maxLength={11} />
                <p className="text-[11px] text-muted-foreground mt-1">Customers will call this number & pay you on bKash.</p>
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="bio">A short note about your cooking (optional)</Label>
                <Textarea id="bio" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} rows={2} placeholder="e.g. 20 years cooking biriyani for my family — now sharing it with you" />
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-gradient-to-br from-cream to-cream/40 p-3 sm:p-4 space-y-3">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-mango/20 grid place-items-center shrink-0"><MapPin className="w-4 h-4 text-cocoa" /></span>
                <div className="min-w-0">
                  <div className="font-display font-bold text-cocoa text-sm">Pin your kitchen <span className="text-destructive">*</span></div>
                  <div className="text-[11px] text-muted-foreground">Riders use this exact spot — accuracy = faster, cheaper deliveries.</div>
                </div>
              </div>
              <KitchenLocationPicker value={pin} onChange={setPin} area={form.area} height={220} />
            </div>

            <div className="rounded-2xl border border-border bg-gradient-to-br from-cream to-cream/40 p-3 sm:p-4 space-y-3">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-mango/20 grid place-items-center shrink-0"><Clock className="w-4 h-4 text-cocoa" /></span>
                <div className="min-w-0">
                  <div className="font-display font-bold text-cocoa text-sm">Kitchen hours <span className="font-normal text-muted-foreground text-[11px]">(Asia/Dhaka)</span></div>
                  <div className="text-[11px] text-muted-foreground">When you're open & by when to order today.</div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <Label htmlFor="ot" className="text-[11px] text-muted-foreground">Opens</Label>
                  <Input id="ot" type="time" value={form.open_time} onChange={(e) => setForm({ ...form, open_time: e.target.value })} className="h-10 text-sm" />
                </div>
                <div>
                  <Label htmlFor="ct" className="text-[11px] text-muted-foreground">Closes</Label>
                  <Input id="ct" type="time" value={form.close_time} onChange={(e) => setForm({ ...form, close_time: e.target.value })} className="h-10 text-sm" />
                </div>
                <div>
                  <Label htmlFor="cut" className="text-[11px] text-muted-foreground">Order by</Label>
                  <Input id="cut" type="time" value={form.order_cutoff_time} onChange={(e) => setForm({ ...form, order_cutoff_time: e.target.value })} className="h-10 text-sm" />
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">"Order by" is the latest time today's orders are accepted (e.g. 8:00 PM if you cook for delivery by 10 PM).</p>
            </div>
          </section>

          {/* Step 2: Menu */}
          <section className="space-y-4 border-t border-border pt-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-full bg-cocoa text-cream grid place-items-center font-display font-black text-sm shadow-md shrink-0">2</span>
                <div className="min-w-0">
                  <h4 className="font-display font-bold text-base sm:text-lg text-cocoa leading-tight">Your dishes & prices</h4>
                  <p className="text-[11px] text-muted-foreground">A photo, a name, a price. That's it.</p>
                </div>
              </div>
              <Button type="button" onClick={addMenuItem} variant="outline" size="sm" className="rounded-full shrink-0">
                <Plus className="w-4 h-4 mr-1" /> Add
              </Button>
            </div>

            <div className="space-y-4">
              {menu.map((m, i) => (
                <div key={i} className="bg-cream rounded-2xl p-4 border-2 border-border space-y-3 relative">
                  {menu.length > 1 && (
                    <button type="button" onClick={() => removeMenuItem(i)} className="absolute top-2 right-2 w-7 h-7 grid place-items-center rounded-full bg-background border border-border text-muted-foreground hover:text-destructive hover:border-destructive z-10">
                      <X className="w-4 h-4" />
                    </button>
                  )}

                  <div className="flex items-center gap-2 text-xs font-bold text-leaf">
                    <span className="bg-leaf text-cream w-5 h-5 rounded-full grid place-items-center">{i + 1}</span>
                    Dish #{i + 1}
                  </div>

                  {/* Big food photo upload */}
                  <label className="cursor-pointer block">
                    {m.photoPreview ? (
                      <div className="relative aspect-[16/10] rounded-xl overflow-hidden border-2 border-leaf">
                        <img src={m.photoPreview} alt={m.name} className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-cocoa/0 hover:bg-cocoa/40 transition grid place-items-center opacity-0 hover:opacity-100">
                          <span className="bg-background text-cocoa text-xs font-bold px-3 py-1.5 rounded-full">Change photo</span>
                        </div>
                      </div>
                    ) : (
                      <div className="aspect-[16/10] rounded-xl border-2 border-dashed border-leaf bg-background grid place-items-center hover:bg-leaf/5 transition">
                        <div className="text-center px-4">
                          <div className="flex items-center justify-center gap-2 mb-2 text-leaf">
                            <Utensils className="w-7 h-7" />
                            <Camera className="w-7 h-7" />
                          </div>
                          <div className="font-bold text-cocoa">Add a photo of this dish</div>
                          <div className="text-xs text-muted-foreground mt-1">Tap to upload from your phone</div>
                        </div>
                      </div>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) updateMenu(i, { photoFile: f, photoPreview: URL.createObjectURL(f) });
                      }}
                    />
                  </label>

                  {/* Name + price side-by-side, big and clear */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <Label className="text-xs">Dish name</Label>
                      <Input value={m.name} onChange={(e) => updateMenu(i, { name: e.target.value })} placeholder="e.g. Kachi Biriyani" className="font-semibold" />
                    </div>
                    <div>
                      <Label className="text-xs">Price ৳</Label>
                      <Input
                        type="number"
                        value={m.price}
                        onChange={(e) => updateMenu(i, { price: e.target.value })}
                        placeholder="350"
                        inputMode="numeric"
                        className="font-display font-black text-lg"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs">Cuisine</Label>
                      <select
                        value={m.cuisine}
                        onChange={(e) => updateMenu(i, { cuisine: e.target.value as Cuisine })}
                        className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                      >
                        {CUISINES.map((c) => (
                          <option key={c.name} value={c.name}>
                            {c.emoji} {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label className="text-xs">Portion / serving size</Label>
                      <select
                        value={m.servingPreset}
                        onChange={(e) => updateMenu(i, { servingPreset: e.target.value })}
                        className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                      >
                        {SERVING_PRESETS.map((p) => (
                          <option key={p} value={p}>{p}</option>
                        ))}
                        <option value="Other">Other (type your own)</option>
                      </select>
                    </div>
                  </div>
                  {m.servingPreset === "Other" && (
                    <Input
                      value={m.servingCustom}
                      onChange={(e) => updateMenu(i, { servingCustom: e.target.value })}
                      placeholder='e.g. "1 full chicken, 4 rotis", "750g", "serves 2 hungry adults"'
                    />
                  )}

                  <div>
                    <Label className="text-xs">Meal type</Label>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {MEAL_TYPES.map((mt) => {
                        const Icon = mt === "Breakfast" ? Sunrise : mt === "Lunch" ? Sun : mt === "Dinner" ? Moon : Cookie;
                        const on = m.mealType === mt;
                        return (
                          <button
                            key={mt}
                            type="button"
                            onClick={() => updateMenu(i, { mealType: on ? "" : mt })}
                            className={`text-xs font-bold px-3 py-1.5 rounded-full border transition flex items-center gap-1.5 ${
                              on ? "bg-cocoa text-cream border-cocoa" : "bg-background border-border text-cocoa hover:border-turmeric"
                            }`}
                          >
                            <Icon className={`w-3.5 h-3.5 ${on ? "text-turmeric" : "text-turmeric"}`} />
                            {mt}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-1">When is this dish best served? Helps customers find it.</p>
                  </div>

                  <div>
                    <Label className="text-xs">Usual time to prepare (minutes)</Label>
                    <Input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      value={m.prepTimeMinutes}
                      onChange={(e) => updateMenu(i, { prepTimeMinutes: e.target.value })}
                      placeholder="e.g. 45 — how long after an order before this dish is ready"
                    />
                    <p className="text-[11px] text-muted-foreground mt-1">
                      No need to cook in advance — customers will see this so they know when to expect their food.
                    </p>
                  </div>

                  <Textarea value={m.description} onChange={(e) => updateMenu(i, { description: e.target.value })} placeholder="Describe it (optional) — e.g. Slow-cooked mutton, basmati rice, secret spices" rows={2} />

                  <details className="text-xs">
                    <summary className="cursor-pointer text-muted-foreground hover:text-cocoa font-semibold">+ Add diet tags & allergens (optional)</summary>
                    <div className="mt-2 space-y-2">
                      <div className="flex flex-wrap gap-1.5">
                        {DIETARY_TAGS.map((t) => {
                          const on = m.dietary.has(t);
                          return (
                            <button
                              key={t}
                              type="button"
                              onClick={() => {
                                const n = new Set(m.dietary);
                                if (n.has(t)) n.delete(t);
                                else n.add(t);
                                updateMenu(i, { dietary: n });
                              }}
                              className={`text-[10px] font-bold px-2 py-1 rounded-full border inline-flex items-center gap-1 ${on ? "bg-leaf text-cream border-leaf" : "bg-background border-border text-muted-foreground"}`}
                            >
                              {on ? <Check className="w-3 h-3" /> : null}
                              {t}
                            </button>
                          );
                        })}
                      </div>
                      <Input value={m.allergens} onChange={(e) => updateMenu(i, { allergens: e.target.value })} placeholder="Allergens, comma-separated (e.g. Peanuts, Dairy)" />
                    </div>
                  </details>
                </div>
              ))}
            </div>

            <Button type="button" onClick={addMenuItem} variant="outline" className="w-full rounded-full border-dashed border-2 hover:bg-cream">
              <Plus className="w-4 h-4 mr-1" /> Add another dish to your menu
            </Button>
          </section>
        </div>

        {/* Sticky footer CTA */}
        <div className="shrink-0 border-t border-border bg-background/95 backdrop-blur px-5 sm:px-7 py-3 sm:py-4">
          <Button
            onClick={handleSubmit}
            disabled={busy}
            className="w-full bg-cocoa hover:bg-leaf text-cream font-bold rounded-full py-5 sm:py-6 text-sm sm:text-base shadow-lg shadow-cocoa/20 transition-transform hover:scale-[1.01] disabled:hover:scale-100"
          >
            {busy ? "Publishing your kitchen…" : (<><Rocket className="w-4 h-4 mr-2 inline-block" />Publish my kitchen & start earning</>)}
          </Button>
          <p className="text-[10px] sm:text-[11px] text-muted-foreground text-center mt-2">
            By publishing, you agree to keep your menu accurate & cook with care.
          </p>
        </div>
      </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </Dialog>

  );
}

function HowItWorks() {
  const steps = [
    { n: "01", t: "Pick your kitchen", d: "Browse home chefs near you. Read reviews from real neighbors.", img: stepHome },
    { n: "02", t: "Order your khabar", d: "Place an order for lunch or dinner.", img: stepPhone },
    { n: "03", t: "Eat like family", d: "Hot, fresh, home-cooked food delivered.", img: stepMeal },
  ];
  return (
    <section className="py-16 md:py-24 bg-cream">
      <div className="max-w-7xl mx-auto px-5">
        <h2 className="font-display font-black text-4xl md:text-5xl text-center text-cocoa mb-3">How it works</h2>
        <p className="text-center text-muted-foreground mb-3">Three steps. Zero hassle. All ghorer khabar.</p>
        <p className="text-center mb-12">
          <Link
            to="/faq"
            className="inline-flex items-center gap-1 text-sm font-semibold text-mango hover:text-turmeric transition-colors story-link"
          >
            Check out frequently asked questions →
          </Link>
        </p>
        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-10 sm:gap-6 md:gap-6 pt-6">
          {steps.map((s, i) => (
            <div key={s.n} className={`relative bg-background rounded-3xl p-6 sm:p-8 pt-14 border border-border ${i === 1 ? "md:translate-y-6" : ""}`}>
              <img
                src={s.img}
                alt={s.t}
                loading="lazy"
                width={120}
                height={120}
                className="absolute -top-10 left-6 w-20 h-20 sm:w-24 sm:h-24 object-contain drop-shadow-xl"
              />
              <div className="font-display font-black text-4xl sm:text-5xl text-mango">{s.n}</div>
              <h3 className="font-display font-bold text-xl sm:text-2xl text-cocoa mt-2">{s.t}</h3>
              <p className="text-muted-foreground mt-2 text-sm sm:text-base">{s.d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ChefCTA() {
  return (
    <section id="become-chef" className="py-16 md:py-24">
      <div className="max-w-6xl mx-auto px-5">
        <div className="relative overflow-hidden rounded-[2.5rem] bg-cocoa text-cream grid md:grid-cols-2 shadow-2xl ring-1 ring-cocoa/20">
          {/* Image side — full bleed, no cutout */}
          <div className="relative h-64 sm:h-80 md:h-auto md:min-h-[520px] order-first md:order-last overflow-hidden">
            <img
              src={chefWoman}
              alt="Confident home chef ready to cook"
              loading="lazy"
              width={1280}
              height={1280}
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
            {/* Smooth blend into cocoa panel */}
            <div className="absolute inset-0 bg-gradient-to-r from-cocoa via-cocoa/30 to-transparent md:bg-gradient-to-l" />
            <div className="absolute inset-0 md:hidden bg-gradient-to-t from-cocoa via-cocoa/40 to-transparent" />
          </div>

          {/* Text side */}
          <div className="relative z-10 p-8 sm:p-10 md:p-14 lg:p-16 flex flex-col justify-center">
            <div className="text-mango font-semibold text-xs sm:text-sm uppercase tracking-[0.2em] mb-4">For home chefs</div>
            <h2 className="font-display font-black text-4xl sm:text-5xl md:text-6xl leading-[1.02]">
              Apnar ranna,<br />
              <span className="italic text-mango">apnar income.</span>
            </h2>
            <p className="mt-5 text-base sm:text-lg opacity-85 max-w-md leading-relaxed">
              List your menu, set your hours, cook from home. We handle delivery and customers — you keep what you earn.
            </p>
            <div className="mt-8">
              <Link
                to="/cooks"
                className="inline-flex items-center gap-2 bg-primary text-cocoa font-bold px-7 py-4 rounded-full hover:bg-mango transition-all hover:scale-[1.02] shadow-xl shadow-primary/30"
              >
                Start cooking with us
                <span aria-hidden>→</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function FooterNavLink({ to, children }: { to: string; children: React.ReactNode }) {
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        setPending(true);
        navigate({ to });
      }}
      className="hover:text-cocoa text-left inline-flex items-center gap-2 disabled:opacity-70"
      disabled={pending}
    >
      <span>{children}</span>
      {pending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
    </button>
  );
}

function Footer() {
  return (
    <footer className="border-t border-border bg-cream">
      <div className="max-w-7xl mx-auto px-5 py-12 grid md:grid-cols-4 gap-8">
        <div className="md:col-span-2">
          <div className="flex items-center gap-2">
            <img src={logoUrl} alt="Ghorer Ranna logo" width={40} height={40} className="w-10 h-10 rounded-2xl shadow-md object-contain" />
            <div className="font-display font-black text-xl text-cocoa">Ghorer Ranna</div>
          </div>
          <p className="mt-4 text-muted-foreground max-w-sm text-sm">
            Bangladesh's first home-cooked food platform. Real food, real cooks, real flavors.
          </p>
          <div className="mt-4 flex items-center gap-3">
            <a
              href="https://www.facebook.com/profile.php?id=61588968040424"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Ghorer Ranna on Facebook"
              className="grid place-items-center w-10 h-10 rounded-full bg-background border border-cocoa/10 text-cocoa hover:bg-mango hover:border-mango hover:scale-110 transition-all shadow-sm"
            >
              <Facebook className="w-[18px] h-[18px]" />
            </a>
            <a
              href="https://www.instagram.com/ghorerranna_app/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Ghorer Ranna on Instagram"
              className="grid place-items-center w-10 h-10 rounded-full bg-background border border-cocoa/10 text-cocoa hover:bg-mango hover:border-mango hover:scale-110 transition-all shadow-sm"
            >
              <Instagram className="w-[18px] h-[18px]" />
            </a>
          </div>
        </div>
        <div>
          <div className="font-display font-bold text-cocoa mb-3">For Eaters</div>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><FooterNavLink to="/faq">How it works / FAQ</FooterNavLink></li>
            <li><FooterNavLink to="/refund-policy">Refund policy</FooterNavLink></li>
          </ul>
        </div>
        <div>
          <div className="font-display font-bold text-cocoa mb-3">Company</div>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><FooterNavLink to="/cooks">Become a chef</FooterNavLink></li>
            <li><FooterNavLink to="/rider">Become a rider</FooterNavLink></li>
            <li><FooterNavLink to="/terms">Terms</FooterNavLink></li>
            <li><FooterNavLink to="/privacy">Privacy</FooterNavLink></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border py-5 text-center text-xs text-muted-foreground">
        © 2026 Ghorer Ranna · Made with 🧡 in Dhaka
      </div>
    </footer>
  );
}
