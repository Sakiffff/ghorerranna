import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger, SheetFooter } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Minus, Plus, Search, MapPin, ShoppingBag, Heart, X, Upload, Smartphone, Copy, Check, ClipboardList, ChefHat, CircleDot, Flame, Bike, PackageCheck } from "lucide-react";
import heroThali from "@/assets/hero-thali.jpg";
import biriyani from "@/assets/dish-biriyani.jpg";
import rui from "@/assets/dish-rui.jpg";
import luchi from "@/assets/dish-luchi.jpg";
import tehari from "@/assets/dish-tehari.jpg";
import khichuri from "@/assets/dish-khichuri.jpg";
import polao from "@/assets/dish-polao.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Ghorer Ranna — Home-cooked food, delivered in Dhaka" },
      { name: "description", content: "Order real homemade Bangladeshi food from talented home chefs across Dhaka. Biriyani, rui maach, khichuri and more — cooked with love, delivered hot." },
      { property: "og:title", content: "Ghorer Ranna — ঘরের রান্না, ঘরে পৌঁছে যাবে" },
      { property: "og:description", content: "Real home cooks. Real Bangladeshi flavors. Delivered across Dhaka." },
    ],
  }),
  component: Index,
});

type Cuisine = "All" | "Biriyani" | "Maach-Bhaat" | "Bhorta" | "Pitha" | "Tehari" | "Khichuri" | "Iftar" | "Mishti";
type Filter = "All" | "Lunch" | "Dinner" | "Under 30 min" | "৳ Below 200";

const cuisines: { name: Cuisine; emoji: string }[] = [
  { name: "Biriyani", emoji: "🍚" },
  { name: "Maach-Bhaat", emoji: "🐟" },
  { name: "Bhorta", emoji: "🌶️" },
  { name: "Pitha", emoji: "🥮" },
  { name: "Tehari", emoji: "🍛" },
  { name: "Khichuri", emoji: "🍲" },
  { name: "Iftar", emoji: "🌙" },
  { name: "Mishti", emoji: "🍡" },
];

type Dish = {
  id: string;
  dish: string;
  chef: string;
  area: string;
  price: number;
  rating: number;
  time: string;
  timeMin: number;
  meal: "Lunch" | "Dinner" | "Breakfast";
  img: string;
  badge: string;
  cuisine: Cuisine;
  desc: string;
  bkash: string; // chef's personal bKash number
};

const initialChefs: Dish[] = [
  { id: "biriyani", dish: "Kacchi Biriyani", chef: "Munni's Kitchen", area: "Dhanmondi", price: 280, rating: 4.9, time: "35 min", timeMin: 35, meal: "Lunch", img: biriyani, badge: "🔥 Hot", cuisine: "Biriyani", desc: "Slow-cooked mutton kacchi with aromatic basmati, kewra and ghee. Served with borhani & salad.", bkash: "01711-234567" },
  { id: "rui", dish: "Rui Maach & Bhaat", chef: "Tahmina's Rannaghor", area: "Mirpur", price: 220, rating: 4.8, time: "40 min", timeMin: 40, meal: "Lunch", img: rui, badge: "🐟 Fresh", cuisine: "Maach-Bhaat", desc: "Fresh river rui in light mustard-onion gravel with steamed rice and dal.", bkash: "01812-345678" },
  { id: "luchi", dish: "Luchi & Aloor Dom", chef: "Shapla's Breakfast", area: "Mohakhali", price: 150, rating: 4.7, time: "25 min", timeMin: 25, meal: "Breakfast", img: luchi, badge: "🌅 Morning", cuisine: "Bhorta", desc: "Hand-rolled luchi with spicy aloor dom — a classic Bangla breakfast.", bkash: "01913-456789" },
  { id: "tehari", dish: "Beef Tehari", chef: "Roksana Apa", area: "Uttara", price: 260, rating: 4.9, time: "45 min", timeMin: 45, meal: "Dinner", img: tehari, badge: "💯 Popular", cuisine: "Tehari", desc: "Old-Dhaka style beef tehari, slow cooked with mustard oil and whole spices.", bkash: "01611-567890" },
  { id: "khichuri", dish: "Chicken Khichuri", chef: "Salma's Comfort", area: "Banani", price: 180, rating: 4.8, time: "30 min", timeMin: 30, meal: "Dinner", img: khichuri, badge: "☔ Rainy fav", cuisine: "Khichuri", desc: "Bhuna khichuri with tender chicken, served with beguni and dim bhaja.", bkash: "01515-678901" },
  { id: "polao", dish: "Morog Polao", chef: "Nasrin's Dawat", area: "Gulshan", price: 320, rating: 5.0, time: "50 min", timeMin: 50, meal: "Dinner", img: polao, badge: "✨ New", cuisine: "Biriyani", desc: "Festive morog polao with whole chicken pieces, fried onions and raisins.", bkash: "01717-789012" },
];

type CartItem = Dish & { qty: number };

export type OrderStatus = "Placed" | "Cooking" | "On the way" | "Delivered";
export const ORDER_FLOW: OrderStatus[] = ["Placed", "Cooking", "On the way", "Delivered"];

export type OrderGroup = {
  chef: string;
  bkash: string;
  items: CartItem[];
  subtotal: number;
  status: OrderStatus;
  updatedAt: number;
};

export type Order = {
  id: string;
  customer: string;
  location: string;
  trxId: string;
  total: number;
  delivery: number;
  createdAt: number;
  groups: OrderGroup[];
};

const STATUS_META: Record<OrderStatus, { icon: typeof CircleDot; tone: string; label: string }> = {
  "Placed": { icon: CircleDot, tone: "bg-mango text-cocoa", label: "Order placed" },
  "Cooking": { icon: Flame, tone: "bg-primary text-primary-foreground", label: "Cooking now" },
  "On the way": { icon: Bike, tone: "bg-leaf text-cream", label: "Out for delivery" },
  "Delivered": { icon: PackageCheck, tone: "bg-cocoa text-cream", label: "Delivered" },
};

function Index() {
  const [location, setLocation] = useState("Dhanmondi, Dhaka");
  const [search, setSearch] = useState("");
  const [cuisine, setCuisine] = useState<Cuisine>("All");
  const [filter, setFilter] = useState<Filter>("All");
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [selected, setSelected] = useState<Dish | null>(null);
  const [chefs, setChefs] = useState<Dish[]>(initialChefs);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [chefDashOpen, setChefDashOpen] = useState(false);

  // Auto-progress order statuses every few seconds (Placed → Cooking → On the way → Delivered)
  useEffect(() => {
    if (orders.length === 0) return;
    const t = setInterval(() => {
      setOrders((prev) => {
        const now = Date.now();
        let changed = false;
        const next = prev.map((o) => {
          const groups = o.groups.map((g) => {
            const idx = ORDER_FLOW.indexOf(g.status);
            if (idx >= ORDER_FLOW.length - 1) return g;
            // Advance after ~20s in each stage
            if (now - g.updatedAt > 20000) {
              changed = true;
              const nextStatus = ORDER_FLOW[idx + 1];
              return { ...g, status: nextStatus, updatedAt: now };
            }
            return g;
          });
          return { ...o, groups };
        });
        return changed ? next : prev;
      });
    }, 4000);
    return () => clearInterval(t);
  }, [orders.length]);

  const advanceGroup = (orderId: string, chef: string) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        return {
          ...o,
          groups: o.groups.map((g) => {
            if (g.chef !== chef) return g;
            const idx = ORDER_FLOW.indexOf(g.status);
            if (idx >= ORDER_FLOW.length - 1) return g;
            const nextStatus = ORDER_FLOW[idx + 1];
            toast.success(`${chef}: ${nextStatus}`);
            return { ...g, status: nextStatus, updatedAt: Date.now() };
          }),
        };
      }),
    );
  };

  const filtered = useMemo(() => {
    return chefs.filter((c) => {
      if (search && !`${c.dish} ${c.chef} ${c.area} ${c.cuisine}`.toLowerCase().includes(search.toLowerCase())) return false;
      if (cuisine !== "All" && c.cuisine !== cuisine) return false;
      if (filter === "Lunch" && c.meal !== "Lunch") return false;
      if (filter === "Dinner" && c.meal !== "Dinner") return false;
      if (filter === "Under 30 min" && c.timeMin > 30) return false;
      if (filter === "৳ Below 200" && c.price >= 200) return false;
      return true;
    });
  }, [search, cuisine, filter, chefs]);

  const addToCart = (d: Dish, qty = 1) => {
    setCart((prev) => {
      const existing = prev.find((p) => p.id === d.id);
      if (existing) return prev.map((p) => (p.id === d.id ? { ...p, qty: p.qty + qty } : p));
      return [...prev, { ...d, qty }];
    });
    toast.success(`${d.dish} added to cart`, { description: `by ${d.chef}` });
  };

  const updateQty = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((p) => (p.id === id ? { ...p, qty: p.qty + delta } : p))
        .filter((p) => p.qty > 0),
    );
  };

  const removeItem = (id: string) => setCart((prev) => prev.filter((p) => p.id !== id));

  const toggleFav = (id: string, dish: string) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        toast(`Removed ${dish} from favorites`);
      } else {
        next.add(id);
        toast.success(`Saved ${dish} to favorites`);
      }
      return next;
    });
  };

  const addChefDishes = (newDishes: Dish[]) => {
    setChefs((prev) => [...newDishes, ...prev]);
  };

  const cartCount = cart.reduce((s, c) => s + c.qty, 0);
  const cartTotal = cart.reduce((s, c) => s + c.qty * c.price, 0);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Nav
        location={location}
        setLocation={setLocation}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        onChefSubmit={addChefDishes}
        onOpenOrders={() => setOrdersOpen(true)}
        onOpenChefDash={() => setChefDashOpen(true)}
        ordersCount={orders.length}
      />
      <Hero
        onOrder={() => document.getElementById("chefs")?.scrollIntoView({ behavior: "smooth" })}
        onChefSubmit={addChefDishes}
      />
      <CuisineStrip selected={cuisine} onSelect={setCuisine} />
      <ChefsGrid
        items={filtered}
        search={search}
        setSearch={setSearch}
        filter={filter}
        setFilter={setFilter}
        favorites={favorites}
        toggleFav={toggleFav}
        onSelect={setSelected}
        onAdd={addToCart}
        onClearFilters={() => {
          setSearch("");
          setCuisine("All");
          setFilter("All");
        }}
      />
      <HowItWorks />
      <ChefCTA onChefSubmit={addChefDishes} />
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
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      <BkashCheckoutDialog
        open={checkoutOpen}
        onOpenChange={setCheckoutOpen}
        cart={cart}
        total={cartTotal}
        location={location}
        onPaid={(customer, trxId) => {
          // Build order grouped by chef
          const map = new Map<string, OrderGroup>();
          for (const item of cart) {
            const key = `${item.chef}|${item.bkash}`;
            const g = map.get(key) ?? {
              chef: item.chef,
              bkash: item.bkash,
              items: [],
              subtotal: 0,
              status: "Placed" as OrderStatus,
              updatedAt: Date.now(),
            };
            g.items.push(item);
            g.subtotal += item.price * item.qty;
            map.set(key, g);
          }
          const newOrder: Order = {
            id: `ORD-${Date.now().toString(36).toUpperCase()}`,
            customer: customer || "Guest",
            location,
            trxId,
            total: cartTotal,
            delivery: cart.length > 0 ? 60 : 0,
            createdAt: Date.now(),
            groups: Array.from(map.values()),
          };
          setOrders((prev) => [newOrder, ...prev]);
          setCart([]);
          setCheckoutOpen(false);
          setOrdersOpen(true);
        }}
      />

      <OrdersSheet
        open={ordersOpen}
        onOpenChange={setOrdersOpen}
        orders={orders}
      />

      <ChefDashboardSheet
        open={chefDashOpen}
        onOpenChange={setChefDashOpen}
        orders={orders}
        chefs={chefs}
        onAdvance={advanceGroup}
      />

      <DishDialog
        dish={selected}
        onClose={() => setSelected(null)}
        onAdd={(d, q) => {
          addToCart(d, q);
          setSelected(null);
        }}
        isFav={selected ? favorites.has(selected.id) : false}
        toggleFav={toggleFav}
      />
    </div>
  );
}

function Nav({
  location,
  setLocation,
  cartCount,
  onOpenCart,
  onChefSubmit,
  onOpenOrders,
  onOpenChefDash,
  ordersCount,
}: {
  location: string;
  setLocation: (v: string) => void;
  cartCount: number;
  onOpenCart: () => void;
  onChefSubmit: (dishes: Dish[]) => void;
  onOpenOrders: () => void;
  onOpenChefDash: () => void;
  ordersCount: number;
}) {
  const [draft, setDraft] = useState(location);
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-50 backdrop-blur-md bg-background/80 border-b border-border/60">
      <div className="max-w-7xl mx-auto flex items-center justify-between px-5 py-3 gap-3">
        <a href="/" className="flex items-center gap-2 shrink-0">
          <div className="w-10 h-10 rounded-2xl bg-primary grid place-items-center text-2xl shadow-md rotate-[-6deg]">🍲</div>
          <div className="leading-tight hidden sm:block">
            <div className="font-display font-black text-xl text-cocoa">Ghorer Ranna</div>
            <div className="text-[10px] tracking-widest text-muted-foreground uppercase">ঘরের রান্না</div>
          </div>
        </a>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <button className="hidden md:flex items-center gap-2 bg-cream rounded-full px-4 py-2 border border-border w-[420px] text-left hover:border-primary transition">
              <MapPin className="w-4 h-4 text-leaf" />
              <span className="text-sm flex-1 truncate">{location}</span>
              <span className="text-xs bg-primary text-primary-foreground rounded-full px-3 py-1 font-semibold">Change</span>
            </button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delivery location</DialogTitle>
              <DialogDescription>We deliver across Dhaka. Pick the area where you want your food.</DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <Label htmlFor="loc">Your address</Label>
              <Input id="loc" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="e.g. House 12, Road 5, Dhanmondi" />
              <div className="flex flex-wrap gap-2">
                {["Dhanmondi", "Gulshan", "Banani", "Uttara", "Mirpur", "Mohakhali", "Bashundhara"].map((a) => (
                  <button key={a} onClick={() => setDraft(`${a}, Dhaka`)} className="text-xs px-3 py-1.5 rounded-full border border-border hover:bg-cream">
                    {a}
                  </button>
                ))}
              </div>
            </div>
            <DialogFooter>
              <Button
                onClick={() => {
                  setLocation(draft || "Dhaka");
                  toast.success(`Delivering to ${draft || "Dhaka"}`);
                  setOpen(false);
                }}
                className="bg-cocoa hover:bg-leaf text-cream"
              >
                Save location
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <div className="flex items-center gap-2 sm:gap-3">
          <ChefSignupDialog onChefSubmit={onChefSubmit}>
            <button className="hidden lg:inline text-sm font-semibold text-cocoa hover:text-leaf transition">Become a Home Chef</button>
          </ChefSignupDialog>
          <button
            onClick={onOpenChefDash}
            className="hidden md:flex items-center gap-1.5 text-sm font-semibold text-cocoa hover:text-leaf transition px-2 py-1 rounded-full"
            title="Chef dashboard"
          >
            <ChefHat className="w-4 h-4" /> Chef
          </button>
          <button
            onClick={onOpenOrders}
            className="relative flex items-center gap-1.5 bg-cream border border-border text-cocoa rounded-full px-3 py-2 text-sm font-semibold hover:border-primary transition"
            title="My orders"
          >
            <ClipboardList className="w-4 h-4" />
            <span className="hidden sm:inline">Orders</span>
            {ordersCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-leaf text-cream text-[10px] font-black w-5 h-5 grid place-items-center rounded-full">
                {ordersCount}
              </span>
            )}
          </button>
          <button
            onClick={onOpenCart}
            className="relative bg-cocoa text-cream rounded-full px-4 py-2 text-sm font-semibold hover:bg-leaf transition flex items-center gap-2"
          >
            <ShoppingBag className="w-4 h-4" /> Cart
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-primary text-primary-foreground text-[10px] font-black w-5 h-5 grid place-items-center rounded-full">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

function Hero({ onOrder, onChefSubmit }: { onOrder: () => void; onChefSubmit: (dishes: Dish[]) => void }) {
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0 -z-10 bg-gradient-to-br from-mango/40 via-cream to-background" />
      <div className="absolute -top-20 -right-20 w-96 h-96 rounded-full bg-primary/30 blur-3xl -z-10" />
      <div className="absolute bottom-0 -left-20 w-96 h-96 rounded-full bg-leaf/20 blur-3xl -z-10" />

      <div className="max-w-7xl mx-auto px-5 py-16 md:py-24 grid md:grid-cols-2 gap-12 items-center">
        <div>
          <div className="inline-flex items-center gap-2 bg-cocoa text-cream rounded-full px-4 py-1.5 text-xs font-semibold mb-6">
            <span className="w-2 h-2 rounded-full bg-turmeric animate-pulse" />
            Now serving Dhaka — 240+ home kitchens
          </div>
          <h1 className="font-display font-black text-5xl md:text-7xl leading-[0.95] text-cocoa">
            Maa-er hate'r <br />
            <span className="italic text-leaf">ranna</span>, ekhon
            <br />
            <span className="bg-primary px-3 rounded-2xl inline-block rotate-[-2deg] mt-2">door-step e.</span>
          </h1>
          <p className="mt-6 text-lg text-muted-foreground max-w-md">
            Real home-cooked Bangladeshi food from talented housewives & home chefs across the city. No restaurants. No shortcuts. Just <em>ghorer khabar</em>.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button onClick={onOrder} className="bg-cocoa text-cream font-bold px-7 py-4 rounded-full text-base shadow-lg shadow-cocoa/20 hover:scale-105 transition">
              Order now →
            </button>
            <ChefSignupDialog onChefSubmit={onChefSubmit}>
              <button className="bg-cream border-2 border-cocoa text-cocoa font-bold px-7 py-4 rounded-full text-base hover:bg-mango transition">
                I cook at home 👩‍🍳
              </button>
            </ChefSignupDialog>
          </div>
          <div className="mt-8 flex items-center gap-6 text-sm text-cocoa">
            <div><b className="text-xl font-display">240+</b> home chefs</div>
            <div className="w-px h-8 bg-border" />
            <div><b className="text-xl font-display">15k+</b> meals delivered</div>
            <div className="w-px h-8 bg-border" />
            <div><b className="text-xl font-display">4.9</b> ⭐ avg</div>
          </div>
        </div>

        <div className="relative">
          <div className="relative aspect-square rounded-[2.5rem] overflow-hidden shadow-2xl shadow-cocoa/30 rotate-2">
            <img src={heroThali} alt="Bangladeshi home-cooked thali" className="w-full h-full object-cover" />
          </div>
          <div className="absolute -top-4 -left-4 bg-background rounded-2xl shadow-xl px-4 py-3 rotate-[-6deg] animate-float">
            <div className="text-xs text-muted-foreground">Just ordered</div>
            <div className="font-bold text-cocoa">Munni's Biriyani 🍚</div>
            <div className="text-xs text-leaf">★ 4.9 · 35 min</div>
          </div>
          <div className="absolute -bottom-4 -right-2 bg-leaf text-cream rounded-2xl shadow-xl px-4 py-3 rotate-[4deg]">
            <div className="text-xs opacity-80">Today's special</div>
            <div className="font-bold">Tahmina's Rui Maach 🐟</div>
            <div className="text-xs">৳ 220 · 40 min</div>
          </div>
        </div>
      </div>
    </section>
  );
}

function CuisineStrip({ selected, onSelect }: { selected: Cuisine; onSelect: (c: Cuisine) => void }) {
  return (
    <section className="py-10 border-y border-border bg-cream">
      <div className="max-w-7xl mx-auto px-5">
        <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            onClick={() => onSelect("All")}
            className={`shrink-0 group flex flex-col items-center gap-2 rounded-2xl px-6 py-4 border transition min-w-[110px] ${
              selected === "All" ? "bg-cocoa text-cream border-cocoa" : "bg-background border-border hover:border-primary text-cocoa"
            }`}
          >
            <span className="text-3xl">✨</span>
            <span className="text-sm font-semibold">All</span>
          </button>
          {cuisines.map((c) => {
            const active = selected === c.name;
            return (
              <button
                key={c.name}
                onClick={() => onSelect(c.name)}
                className={`shrink-0 group flex flex-col items-center gap-2 rounded-2xl px-6 py-4 border transition min-w-[110px] ${
                  active ? "bg-cocoa text-cream border-cocoa" : "bg-background border-border hover:border-primary text-cocoa"
                }`}
              >
                <span className="text-3xl group-hover:scale-110 transition">{c.emoji}</span>
                <span className="text-sm font-semibold">{c.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function ChefsGrid({
  items,
  search,
  setSearch,
  filter,
  setFilter,
  favorites,
  toggleFav,
  onSelect,
  onAdd,
  onClearFilters,
}: {
  items: Dish[];
  search: string;
  setSearch: (v: string) => void;
  filter: Filter;
  setFilter: (f: Filter) => void;
  favorites: Set<string>;
  toggleFav: (id: string, dish: string) => void;
  onSelect: (d: Dish) => void;
  onAdd: (d: Dish) => void;
  onClearFilters: () => void;
}) {
  const filters: Filter[] = ["All", "Lunch", "Dinner", "Under 30 min", "৳ Below 200"];
  return (
    <section id="chefs" className="py-16 md:py-24">
      <div className="max-w-7xl mx-auto px-5">
        <div className="flex items-end justify-between mb-6 flex-wrap gap-4">
          <div>
            <div className="text-leaf font-semibold text-sm uppercase tracking-widest mb-2">Cooking near you</div>
            <h2 className="font-display font-black text-4xl md:text-5xl text-cocoa">Today's home kitchens</h2>
          </div>
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dish, chef, area..."
              className="w-full bg-cream rounded-full pl-10 pr-4 py-3 text-sm border border-border outline-none focus:border-primary"
            />
          </div>
        </div>

        <div className="flex gap-2 flex-wrap mb-10">
          {filters.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`text-sm font-semibold px-4 py-2 rounded-full border transition ${
                filter === f ? "bg-cocoa text-cream border-cocoa" : "bg-background border-border text-cocoa hover:border-primary"
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        {items.length === 0 ? (
          <div className="text-center py-16 bg-cream rounded-3xl">
            <div className="text-5xl mb-3">🍽️</div>
            <h3 className="font-display font-bold text-2xl text-cocoa">No kitchens match that</h3>
            <p className="text-muted-foreground mt-2">Try a different filter or search term.</p>
            <button onClick={onClearFilters} className="mt-4 bg-cocoa text-cream font-semibold px-5 py-2.5 rounded-full">
              Clear filters
            </button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {items.map((c) => {
              const isFav = favorites.has(c.id);
              return (
                <article
                  key={c.id}
                  onClick={() => onSelect(c)}
                  className="group bg-card rounded-3xl overflow-hidden border border-border hover:shadow-xl hover:shadow-cocoa/10 hover:-translate-y-1 transition cursor-pointer"
                >
                  <div className="relative aspect-[5/4] overflow-hidden">
                    <img src={c.img} alt={c.dish} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                    <span className="absolute top-3 left-3 bg-background/95 backdrop-blur text-xs font-bold px-3 py-1.5 rounded-full text-cocoa">{c.badge}</span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFav(c.id, c.dish);
                      }}
                      className="absolute top-3 right-3 w-9 h-9 rounded-full bg-background/95 grid place-items-center hover:bg-primary transition"
                      aria-label="Save to favorites"
                    >
                      <Heart className={`w-4 h-4 ${isFav ? "fill-red-500 text-red-500" : "text-cocoa"}`} />
                    </button>
                  </div>
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display font-bold text-xl text-cocoa leading-tight">{c.dish}</h3>
                        <p className="text-sm text-muted-foreground mt-0.5">by <span className="font-semibold text-leaf">{c.chef}</span></p>
                      </div>
                      <div className="text-right">
                        <div className="font-display font-black text-2xl text-cocoa">৳{c.price}</div>
                      </div>
                    </div>
                    <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><span className="text-turmeric">★</span> <b className="text-cocoa">{c.rating}</b></span>
                      <span>📍 {c.area}</span>
                      <span>⏱ {c.time}</span>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onAdd(c);
                      }}
                      className="mt-4 w-full bg-primary text-primary-foreground font-bold py-3 rounded-full hover:bg-cocoa hover:text-cream transition"
                    >
                      Add to cart
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

function DishDialog({
  dish,
  onClose,
  onAdd,
  isFav,
  toggleFav,
}: {
  dish: Dish | null;
  onClose: () => void;
  onAdd: (d: Dish, qty: number) => void;
  isFav: boolean;
  toggleFav: (id: string, dish: string) => void;
}) {
  const [qty, setQty] = useState(1);
  return (
    <Dialog
      open={!!dish}
      onOpenChange={(o) => {
        if (!o) {
          onClose();
          setQty(1);
        }
      }}
    >
      <DialogContent className="max-w-2xl p-0 overflow-hidden">
        {dish && (
          <>
            <div className="relative aspect-[16/9]">
              <img src={dish.img} alt={dish.dish} className="w-full h-full object-cover" />
              <button
                onClick={() => toggleFav(dish.id, dish.dish)}
                className="absolute top-3 right-3 w-10 h-10 rounded-full bg-background/95 grid place-items-center"
                aria-label="Save to favorites"
              >
                <Heart className={`w-5 h-5 ${isFav ? "fill-red-500 text-red-500" : "text-cocoa"}`} />
              </button>
              <span className="absolute top-3 left-3 bg-background/95 text-xs font-bold px-3 py-1.5 rounded-full text-cocoa">{dish.badge}</span>
            </div>
            <div className="p-6">
              <DialogHeader>
                <DialogTitle className="font-display text-3xl text-cocoa">{dish.dish}</DialogTitle>
                <DialogDescription>
                  by <span className="font-semibold text-leaf">{dish.chef}</span> · 📍 {dish.area} · ⏱ {dish.time} · ★ {dish.rating}
                </DialogDescription>
              </DialogHeader>
              <p className="text-muted-foreground mt-4">{dish.desc}</p>

              <div className="mt-6 flex items-center justify-between">
                <div className="flex items-center gap-3 bg-cream rounded-full px-2 py-1 border border-border">
                  <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="w-9 h-9 grid place-items-center rounded-full hover:bg-background">
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="font-bold w-6 text-center">{qty}</span>
                  <button onClick={() => setQty((q) => q + 1)} className="w-9 h-9 grid place-items-center rounded-full hover:bg-background">
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                <div className="font-display font-black text-3xl text-cocoa">৳{dish.price * qty}</div>
              </div>

              <DialogFooter className="mt-6">
                <Button onClick={() => onAdd(dish, qty)} className="w-full bg-cocoa hover:bg-leaf text-cream font-bold py-6 rounded-full text-base">
                  Add {qty} to cart · ৳{dish.price * qty}
                </Button>
              </DialogFooter>
            </div>
          </>
        )}
      </DialogContent>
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
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-md flex flex-col">
        <SheetHeader>
          <SheetTitle className="font-display text-2xl text-cocoa">Your cart</SheetTitle>
          <p className="text-xs text-muted-foreground flex items-center gap-1"><MapPin className="w-3 h-3" /> {location}</p>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto -mx-6 px-6 py-4 space-y-3">
          {cart.length === 0 ? (
            <div className="text-center py-16">
              <div className="text-5xl mb-3">🛒</div>
              <p className="font-display font-bold text-xl text-cocoa">Your cart is empty</p>
              <p className="text-sm text-muted-foreground mt-1">Browse home kitchens to add a meal.</p>
            </div>
          ) : (
            cart.map((c) => (
              <div key={c.id} className="flex gap-3 bg-cream rounded-2xl p-3 border border-border">
                <img src={c.img} alt={c.dish} className="w-16 h-16 rounded-xl object-cover" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-cocoa truncate">{c.dish}</div>
                      <div className="text-xs text-muted-foreground truncate">by {c.chef}</div>
                    </div>
                    <button onClick={() => removeItem(c.id)} className="text-muted-foreground hover:text-destructive shrink-0" aria-label="Remove">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <div className="flex items-center gap-2 bg-background rounded-full px-1 py-0.5 border border-border">
                      <button onClick={() => updateQty(c.id, -1)} className="w-7 h-7 grid place-items-center rounded-full hover:bg-cream">
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="font-bold text-sm w-5 text-center">{c.qty}</span>
                      <button onClick={() => updateQty(c.id, 1)} className="w-7 h-7 grid place-items-center rounded-full hover:bg-cream">
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="font-display font-black text-cocoa">৳{c.price * c.qty}</div>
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
              <div className="flex justify-between font-display font-black text-xl text-cocoa pt-2 border-t border-border">
                <span>Total</span>
                <span>৳{total + delivery}</span>
              </div>
              <Button
                onClick={onCheckout}
                className="w-full bg-[#E2136E] hover:bg-[#c5105f] text-white font-bold py-6 rounded-full text-base mt-2 flex items-center gap-2 justify-center"
              >
                <Smartphone className="w-5 h-5" /> Pay with bKash · ৳{total + delivery}
              </Button>
            </div>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}

type MenuDraft = { dish: string; price: string; cuisine: Cuisine; meal: "Lunch" | "Dinner" | "Breakfast"; img: string; desc: string };

const FALLBACK_DISH_IMG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 320'><defs><linearGradient id='g' x1='0' x2='1' y1='0' y2='1'><stop offset='0' stop-color='%23F5C45E'/><stop offset='1' stop-color='%23E27D3F'/></linearGradient></defs><rect width='400' height='320' fill='url(%23g)'/><text x='50%25' y='55%25' font-size='110' text-anchor='middle' dominant-baseline='middle'>🍲</text></svg>`,
  );

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

function ChefSignupDialog({ children, onChefSubmit }: { children: React.ReactNode; onChefSubmit: (dishes: Dish[]) => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", bkash: "", area: "", photo: "" });
  const [menu, setMenu] = useState<MenuDraft[]>([
    { dish: "", price: "", cuisine: "Biriyani", meal: "Lunch", img: "", desc: "" },
  ]);

  const reset = () => {
    setForm({ name: "", phone: "", bkash: "", area: "", photo: "" });
    setMenu([{ dish: "", price: "", cuisine: "Biriyani", meal: "Lunch", img: "", desc: "" }]);
  };

  const updateMenu = (i: number, patch: Partial<MenuDraft>) => {
    setMenu((prev) => prev.map((m, idx) => (idx === i ? { ...m, ...patch } : m)));
  };

  const addMenuItem = () =>
    setMenu((prev) => [...prev, { dish: "", price: "", cuisine: "Biriyani", meal: "Lunch", img: "", desc: "" }]);

  const removeMenuItem = (i: number) => setMenu((prev) => prev.filter((_, idx) => idx !== i));

  const handleSubmit = () => {
    if (!form.name.trim() || !form.phone.trim() || !form.bkash.trim() || !form.area.trim()) {
      toast.error("Please fill name, phone, bKash number and area");
      return;
    }
    const validDishes = menu.filter((m) => m.dish.trim() && Number(m.price) > 0);
    if (validDishes.length === 0) {
      toast.error("Add at least one dish with a price");
      return;
    }
    const chefName = `${form.name.split(" ")[0]}'s Kitchen`;
    const stamp = Date.now();
    const newDishes: Dish[] = validDishes.map((m, i) => ({
      id: `chef-${stamp}-${i}`,
      dish: m.dish.trim(),
      chef: chefName,
      area: form.area.trim(),
      price: Number(m.price),
      rating: 5.0,
      time: "40 min",
      timeMin: 40,
      meal: m.meal,
      img: m.img || form.photo || FALLBACK_DISH_IMG,
      badge: "✨ New chef",
      cuisine: m.cuisine,
      desc: m.desc.trim() || `Home-cooked ${m.dish} by ${chefName}.`,
      bkash: form.bkash.trim(),
    }));
    onChefSubmit(newDishes);
    toast.success(`Welcome, ${form.name}! 🎉`, { description: `${newDishes.length} dish(es) live on Ghorer Ranna.` });
    setOpen(false);
    reset();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl text-cocoa">Become a Home Chef 👩‍🍳</DialogTitle>
          <DialogDescription>
            Set your kitchen, add your menu and your bKash number. Customers pay you directly to bKash.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Photo */}
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-full bg-cream border border-border overflow-hidden grid place-items-center shrink-0">
              {form.photo ? (
                <img src={form.photo} alt="Your kitchen" className="w-full h-full object-cover" />
              ) : (
                <span className="text-3xl">👩‍🍳</span>
              )}
            </div>
            <label className="cursor-pointer inline-flex items-center gap-2 text-sm font-semibold text-cocoa border border-border rounded-full px-4 py-2 hover:bg-cream">
              <Upload className="w-4 h-4" /> Upload your kitchen photo
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const url = await fileToDataUrl(f);
                  setForm((p) => ({ ...p, photo: url }));
                }}
              />
            </label>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="name">Your name</Label>
              <Input id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Tahmina Akter" />
            </div>
            <div>
              <Label htmlFor="phone">Phone number</Label>
              <Input id="phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="01XXXXXXXXX" />
            </div>
            <div>
              <Label htmlFor="bkash" className="flex items-center gap-1">
                <span className="inline-block w-3 h-3 rounded-full bg-[#E2136E]" /> bKash number (for payments)
              </Label>
              <Input
                id="bkash"
                value={form.bkash}
                onChange={(e) => setForm({ ...form, bkash: e.target.value })}
                placeholder="01XXXXXXXXX"
              />
              <p className="text-[11px] text-muted-foreground mt-1">Customers will send payment directly to this number.</p>
            </div>
            <div>
              <Label htmlFor="area">Your area in Dhaka</Label>
              <Input id="area" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} placeholder="e.g. Mirpur 10" />
            </div>
          </div>

          {/* Menu builder */}
          <div className="border-t border-border pt-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h4 className="font-display font-bold text-lg text-cocoa">Your menu</h4>
                <p className="text-xs text-muted-foreground">Add the dishes you cook. Photo is optional.</p>
              </div>
              <Button type="button" onClick={addMenuItem} variant="outline" size="sm" className="rounded-full">
                <Plus className="w-4 h-4 mr-1" /> Add dish
              </Button>
            </div>

            <div className="space-y-3">
              {menu.map((m, i) => (
                <div key={i} className="bg-cream rounded-2xl p-3 border border-border space-y-3">
                  <div className="flex gap-3">
                    <label className="cursor-pointer w-20 h-20 rounded-xl overflow-hidden bg-background border border-border grid place-items-center shrink-0">
                      {m.img ? (
                        <img src={m.img} alt={m.dish} className="w-full h-full object-cover" />
                      ) : (
                        <Upload className="w-5 h-5 text-muted-foreground" />
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (f) updateMenu(i, { img: await fileToDataUrl(f) });
                        }}
                      />
                    </label>
                    <div className="flex-1 grid grid-cols-2 gap-2">
                      <Input
                        value={m.dish}
                        onChange={(e) => updateMenu(i, { dish: e.target.value })}
                        placeholder="Dish name (e.g. Kacchi)"
                      />
                      <Input
                        type="number"
                        value={m.price}
                        onChange={(e) => updateMenu(i, { price: e.target.value })}
                        placeholder="Price ৳"
                      />
                      <select
                        value={m.cuisine}
                        onChange={(e) => updateMenu(i, { cuisine: e.target.value as Cuisine })}
                        className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                      >
                        {cuisines.map((c) => (
                          <option key={c.name} value={c.name}>{c.emoji} {c.name}</option>
                        ))}
                      </select>
                      <select
                        value={m.meal}
                        onChange={(e) => updateMenu(i, { meal: e.target.value as MenuDraft["meal"] })}
                        className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                      >
                        <option value="Breakfast">Breakfast</option>
                        <option value="Lunch">Lunch</option>
                        <option value="Dinner">Dinner</option>
                      </select>
                    </div>
                    {menu.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeMenuItem(i)}
                        className="text-muted-foreground hover:text-destructive shrink-0"
                        aria-label="Remove dish"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <Textarea
                    value={m.desc}
                    onChange={(e) => updateMenu(i, { desc: e.target.value })}
                    placeholder="Short description (optional)"
                    rows={2}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button onClick={handleSubmit} className="bg-cocoa hover:bg-leaf text-cream font-bold rounded-full">
            Publish my kitchen 🚀
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function BkashCheckoutDialog({
  open,
  onOpenChange,
  cart,
  total,
  location,
  onPaid,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  cart: CartItem[];
  total: number;
  location: string;
  onPaid: (customer: string, trxId: string) => void;
}) {
  const [trxId, setTrxId] = useState("");
  const [customer, setCustomer] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const delivery = cart.length > 0 ? 60 : 0;
  const grand = total + delivery;

  // Group cart items by chef + bkash so each chef gets their own payment
  const groups = useMemo(() => {
    const map = new Map<string, { chef: string; bkash: string; items: CartItem[]; subtotal: number }>();
    for (const item of cart) {
      const key = `${item.chef}|${item.bkash}`;
      const g = map.get(key) ?? { chef: item.chef, bkash: item.bkash, items: [], subtotal: 0 };
      g.items.push(item);
      g.subtotal += item.price * item.qty;
      map.set(key, g);
    }
    return Array.from(map.values());
  }, [cart]);

  const copy = async (n: string) => {
    try {
      await navigator.clipboard.writeText(n.replace(/[^0-9]/g, ""));
      setCopied(n);
      toast.success("bKash number copied");
      setTimeout(() => setCopied(null), 1500);
    } catch {
      toast.error("Could not copy");
    }
  };

  const confirm = () => {
    if (!customer.trim()) {
      toast.error("Please enter your name");
      return;
    }
    if (trxId.trim().length < 6) {
      toast.error("Please enter your bKash Transaction ID");
      return;
    }
    toast.success("Payment confirmed! 🎉", {
      description: `Order placed for ${location}. Trx: ${trxId.trim()}`,
    });
    const c = customer.trim();
    const t = trxId.trim();
    setTrxId("");
    setCustomer("");
    onPaid(c, t);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl text-cocoa flex items-center gap-2">
            <span className="inline-grid place-items-center w-9 h-9 rounded-xl bg-[#E2136E] text-white font-black text-sm">bK</span>
            Pay with bKash
          </DialogTitle>
          <DialogDescription>
            Send payment directly to your home chef's personal bKash number, then enter the Transaction ID below to confirm.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {groups.map((g) => (
            <div key={g.bkash} className="rounded-2xl border border-border bg-cream p-4">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div>
                  <div className="text-xs text-muted-foreground">Pay to</div>
                  <div className="font-display font-bold text-cocoa">{g.chef}</div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-muted-foreground">Subtotal</div>
                  <div className="font-display font-black text-cocoa">৳{g.subtotal}</div>
                </div>
              </div>
              <button
                onClick={() => copy(g.bkash)}
                className="w-full flex items-center justify-between gap-2 bg-background border border-dashed border-[#E2136E] rounded-xl px-3 py-2 hover:bg-[#E2136E]/5"
              >
                <div className="flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-[#E2136E]" />
                  <span className="font-mono font-bold text-cocoa tracking-wide">{g.bkash}</span>
                </div>
                {copied === g.bkash ? (
                  <Check className="w-4 h-4 text-leaf" />
                ) : (
                  <Copy className="w-4 h-4 text-muted-foreground" />
                )}
              </button>
              <ul className="mt-2 text-xs text-muted-foreground space-y-0.5">
                {g.items.map((i) => (
                  <li key={i.id} className="flex justify-between">
                    <span>{i.qty}× {i.dish}</span>
                    <span>৳{i.qty * i.price}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className="rounded-2xl bg-background border border-border p-3 text-xs text-muted-foreground space-y-1">
            <div className="font-semibold text-cocoa text-sm mb-1">How to pay:</div>
            <div>1. Open bKash app → <b>Send Money</b></div>
            <div>2. Enter the chef's number above & the exact amount</div>
            <div>3. Copy the <b>Transaction ID</b> from your confirmation SMS</div>
            <div>4. Paste it below and confirm your order</div>
          </div>

          <div className="flex justify-between text-sm pt-1">
            <span className="text-muted-foreground">Delivery fee (paid on delivery)</span>
            <span className="font-semibold text-cocoa">৳{delivery}</span>
          </div>
          <div className="flex justify-between font-display font-black text-lg text-cocoa">
            <span>Grand total</span>
            <span>৳{grand}</span>
          </div>

          <div>
            <Label htmlFor="cust">Your name</Label>
            <Input
              id="cust"
              value={customer}
              onChange={(e) => setCustomer(e.target.value)}
              placeholder="e.g. Rafiq Ahmed"
            />
          </div>
          <div>
            <Label htmlFor="trx">bKash Transaction ID</Label>
            <Input
              id="trx"
              value={trxId}
              onChange={(e) => setTrxId(e.target.value)}
              placeholder="e.g. 9F7HX2K3LM"
              className="font-mono tracking-wider"
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            onClick={confirm}
            className="w-full bg-[#E2136E] hover:bg-[#c5105f] text-white font-bold rounded-full py-6"
          >
            Confirm payment & place order
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function HowItWorks() {
  const steps = [
    { n: "01", t: "Pick your kitchen", d: "Browse home chefs near you. Read reviews from real neighbors.", emoji: "🏠" },
    { n: "02", t: "Order your khabar", d: "Place an order for lunch, dinner or office tiffin subscription.", emoji: "📱" },
    { n: "03", t: "Eat like family", d: "Hot, fresh, home-cooked food delivered in 30-45 minutes.", emoji: "🍱" },
  ];
  return (
    <section className="py-16 md:py-24 bg-cream">
      <div className="max-w-7xl mx-auto px-5">
        <h2 className="font-display font-black text-4xl md:text-5xl text-center text-cocoa mb-3">How it works</h2>
        <p className="text-center text-muted-foreground mb-12">Three steps. Zero hassle. All ghorer khabar.</p>
        <div className="grid md:grid-cols-3 gap-6">
          {steps.map((s, i) => (
            <div key={s.n} className={`relative bg-background rounded-3xl p-8 border border-border ${i === 1 ? "md:translate-y-6" : ""}`}>
              <div className="absolute -top-6 left-8 text-7xl">{s.emoji}</div>
              <div className="mt-10 font-display font-black text-5xl text-mango">{s.n}</div>
              <h3 className="font-display font-bold text-2xl text-cocoa mt-2">{s.t}</h3>
              <p className="text-muted-foreground mt-2">{s.d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ChefCTA({ onChefSubmit }: { onChefSubmit: (dishes: Dish[]) => void }) {
  return (
    <section id="become-chef" className="py-16 md:py-24">
      <div className="max-w-6xl mx-auto px-5">
        <div className="relative overflow-hidden rounded-[2.5rem] bg-cocoa text-cream p-10 md:p-16">
          <div className="absolute -right-20 -top-20 w-80 h-80 rounded-full bg-primary/30 blur-3xl" />
          <div className="absolute -left-10 bottom-0 text-[14rem] opacity-10 leading-none">👩‍🍳</div>
          <div className="relative max-w-2xl">
            <div className="text-mango font-semibold text-sm uppercase tracking-widest mb-3">For home chefs</div>
            <h2 className="font-display font-black text-4xl md:text-6xl leading-[1]">
              Apnar ranna, <br />
              <span className="italic text-mango">apnar income.</span>
            </h2>
            <p className="mt-6 text-lg opacity-90 max-w-lg">
              Thousands of housewives in Dhaka cook brilliantly but can't reach customers. We change that. List your menu, set your hours, cook from home. We handle delivery, payments, and customers.
            </p>
            <div className="mt-8 grid grid-cols-3 gap-4 max-w-md">
              {[["৳25k+", "avg monthly"], ["0%", "setup cost"], ["100%", "from home"]].map(([n, l]) => (
                <div key={l as string} className="bg-cream/10 rounded-2xl p-4 backdrop-blur">
                  <div className="font-display font-black text-2xl text-mango">{n}</div>
                  <div className="text-xs opacity-80 mt-1">{l}</div>
                </div>
              ))}
            </div>
            <ChefSignupDialog onChefSubmit={onChefSubmit}>
              <button className="mt-8 bg-primary text-cocoa font-bold px-8 py-4 rounded-full hover:bg-mango transition shadow-xl">
                Start cooking with us →
              </button>
            </ChefSignupDialog>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-border bg-cream">
      <div className="max-w-7xl mx-auto px-5 py-12 grid md:grid-cols-4 gap-8">
        <div className="md:col-span-2">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-2xl bg-primary grid place-items-center text-2xl rotate-[-6deg]">🍲</div>
            <div className="font-display font-black text-xl text-cocoa">Ghorer Ranna</div>
          </div>
          <p className="mt-4 text-muted-foreground max-w-sm text-sm">
            Bangladesh's first home-cooked food platform. Real food, real cooks, real flavors — delivered across Dhaka.
          </p>
        </div>
        <div>
          <div className="font-display font-bold text-cocoa mb-3">For Eaters</div>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>How it works</li><li>Office tiffin</li><li>Subscription plans</li><li>Help</li>
          </ul>
        </div>
        <div>
          <div className="font-display font-bold text-cocoa mb-3">For Home Chefs</div>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>Become a chef</li><li>Chef stories</li><li>Earnings calculator</li><li>Support</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border py-5 text-center text-xs text-muted-foreground">
        © 2026 Ghorer Ranna · Made with 🧡 in Dhaka
      </div>
    </footer>
  );
}

function StatusTimeline({ status }: { status: OrderStatus }) {
  const currentIdx = ORDER_FLOW.indexOf(status);
  return (
    <div className="flex items-center gap-1 mt-2">
      {ORDER_FLOW.map((s, i) => {
        const meta = STATUS_META[s];
        const Icon = meta.icon;
        const reached = i <= currentIdx;
        const isCurrent = i === currentIdx;
        return (
          <div key={s} className="flex items-center flex-1">
            <div
              className={`flex flex-col items-center gap-1 ${reached ? "" : "opacity-40"}`}
              title={meta.label}
            >
              <div
                className={`w-7 h-7 rounded-full grid place-items-center ${
                  reached ? meta.tone : "bg-cream border border-border text-muted-foreground"
                } ${isCurrent ? "ring-2 ring-offset-2 ring-primary animate-pulse" : ""}`}
              >
                <Icon className="w-3.5 h-3.5" />
              </div>
              <span className="text-[9px] font-semibold text-cocoa whitespace-nowrap">{s}</span>
            </div>
            {i < ORDER_FLOW.length - 1 && (
              <div
                className={`flex-1 h-0.5 mx-1 mb-4 rounded ${
                  i < currentIdx ? "bg-leaf" : "bg-border"
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function OrdersSheet({
  open,
  onOpenChange,
  orders,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  orders: Order[];
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="font-display text-2xl text-cocoa flex items-center gap-2">
            <ClipboardList className="w-5 h-5" /> My orders
          </SheetTitle>
        </SheetHeader>

        {orders.length === 0 ? (
          <div className="mt-10 text-center text-muted-foreground">
            <div className="text-5xl mb-3">🍽️</div>
            <div className="font-semibold text-cocoa">No orders yet</div>
            <p className="text-sm mt-1">Place your first order to track it live here.</p>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {orders.map((o) => (
              <div key={o.id} className="rounded-2xl border border-border bg-cream p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                      {o.id}
                    </div>
                    <div className="font-display font-bold text-cocoa">{o.customer}</div>
                    <div className="text-xs text-muted-foreground flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> {o.location}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-display font-black text-cocoa">৳{o.total + o.delivery}</div>
                    <div className="text-[10px] text-muted-foreground">
                      {new Date(o.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </div>
                  </div>
                </div>

                <div className="mt-3 space-y-3">
                  {o.groups.map((g) => (
                    <div key={g.chef} className="rounded-xl bg-background border border-border p-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-semibold text-cocoa text-sm">{g.chef}</div>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${STATUS_META[g.status].tone}`}
                        >
                          {g.status}
                        </span>
                      </div>
                      <ul className="text-xs text-muted-foreground mt-1 space-y-0.5">
                        {g.items.map((i) => (
                          <li key={i.id}>
                            {i.qty}× {i.dish}
                          </li>
                        ))}
                      </ul>
                      <StatusTimeline status={g.status} />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function ChefDashboardSheet({
  open,
  onOpenChange,
  orders,
  chefs,
  onAdvance,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  orders: Order[];
  chefs: Dish[];
  onAdvance: (orderId: string, chef: string) => void;
}) {
  const chefNames = useMemo(() => {
    const set = new Set(chefs.map((c) => c.chef));
    return Array.from(set);
  }, [chefs]);
  const [selectedChef, setSelectedChef] = useState<string>(chefNames[0] ?? "");

  useEffect(() => {
    if (!selectedChef && chefNames[0]) setSelectedChef(chefNames[0]);
  }, [chefNames, selectedChef]);

  const myJobs = useMemo(() => {
    const rows: { order: Order; group: OrderGroup }[] = [];
    for (const o of orders) {
      for (const g of o.groups) {
        if (g.chef === selectedChef) rows.push({ order: o, group: g });
      }
    }
    return rows;
  }, [orders, selectedChef]);

  const active = myJobs.filter((r) => r.group.status !== "Delivered");
  const done = myJobs.filter((r) => r.group.status === "Delivered");

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="font-display text-2xl text-cocoa flex items-center gap-2">
            <ChefHat className="w-5 h-5" /> Chef dashboard
          </SheetTitle>
        </SheetHeader>

        <div className="mt-4">
          <Label className="text-xs">Viewing as</Label>
          <select
            value={selectedChef}
            onChange={(e) => setSelectedChef(e.target.value)}
            className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-semibold text-cocoa"
          >
            {chefNames.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-6">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-display font-bold text-cocoa">Active orders</h3>
            <span className="text-xs text-muted-foreground">{active.length} in progress</span>
          </div>
          {active.length === 0 ? (
            <div className="text-sm text-muted-foreground rounded-xl border border-dashed border-border p-6 text-center">
              No active orders for {selectedChef || "this chef"} right now.
            </div>
          ) : (
            <div className="space-y-3">
              {active.map(({ order, group }) => {
                const idx = ORDER_FLOW.indexOf(group.status);
                const nextStatus = ORDER_FLOW[idx + 1];
                return (
                  <div key={`${order.id}-${group.chef}`} className="rounded-2xl border border-border bg-cream p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                          {order.id}
                        </div>
                        <div className="font-display font-bold text-cocoa">{order.customer}</div>
                        <div className="text-xs text-muted-foreground flex items-center gap-1">
                          <MapPin className="w-3 h-3" /> {order.location}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-1 rounded-full ${STATUS_META[group.status].tone}`}
                      >
                        {group.status}
                      </span>
                    </div>
                    <ul className="text-xs text-cocoa mt-2 space-y-0.5">
                      {group.items.map((i) => (
                        <li key={i.id} className="flex justify-between">
                          <span>{i.qty}× {i.dish}</span>
                          <span className="text-muted-foreground">৳{i.qty * i.price}</span>
                        </li>
                      ))}
                    </ul>
                    <StatusTimeline status={group.status} />
                    {nextStatus && (
                      <Button
                        onClick={() => onAdvance(order.id, group.chef)}
                        className="w-full mt-3 bg-cocoa hover:bg-leaf text-cream rounded-full"
                      >
                        Mark as {nextStatus} →
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {done.length > 0 && (
          <div className="mt-6">
            <h3 className="font-display font-bold text-cocoa mb-2">Delivered ({done.length})</h3>
            <div className="space-y-2">
              {done.map(({ order, group }) => (
                <div
                  key={`${order.id}-${group.chef}-done`}
                  className="rounded-xl border border-border bg-background p-3 text-sm flex items-center justify-between"
                >
                  <div>
                    <div className="font-semibold text-cocoa">{order.customer}</div>
                    <div className="text-[10px] text-muted-foreground">{order.id}</div>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cocoa text-cream">
                    Delivered
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
