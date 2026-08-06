import { memo } from "react";
import { Star, ChevronRight } from "lucide-react";
import type { ChefRow, DishWithChef } from "@/lib/types";
import { DishImage } from "@/components/dish-image";
import { getChefAvatarUrl } from "@/lib/chef-photo";
import { getOptimizedImageUrl } from "@/lib/image";
import { prefetchDishHero } from "@/components/dish-hero-image";
import { COLLECTION_META, MEAL_COLLECTIONS, collectionOf, type MealCollection } from "@/lib/meal-collection";
import collectionBreakfast from "@/assets/collection-breakfast.jpg";
import collectionLunchDinner from "@/assets/collection-lunch-dinner.jpg";
import collectionSnacks from "@/assets/collection-snacks.jpg";
import collectionDesserts from "@/assets/collection-desserts.jpg";

const BANNERS: Record<MealCollection, string> = {
  Breakfast: collectionBreakfast,
  "Lunch & Dinner": collectionLunchDinner,
  Snacks: collectionSnacks,
  Desserts: collectionDesserts,
};

/** Each collection gets its own colour identity instead of the same brown wash. */
const BANNER_TINT: Record<MealCollection, { overlay: string; edge: string; rule: string }> = {
  Breakfast: {
    overlay: "bg-gradient-to-r from-tint-breakfast/92 via-tint-breakfast/55 to-tint-breakfast/5",
    edge: "from-tint-breakfast/70",
    rule: "via-tint-breakfast/25",
  },
  "Lunch & Dinner": {
    overlay: "bg-gradient-to-r from-tint-lunch/92 via-tint-lunch/55 to-tint-lunch/5",
    edge: "from-tint-lunch/70",
    rule: "via-tint-lunch/25",
  },
  Snacks: {
    overlay: "bg-gradient-to-r from-tint-snacks/92 via-tint-snacks/55 to-tint-snacks/5",
    edge: "from-tint-snacks/70",
    rule: "via-tint-snacks/25",
  },
  Desserts: {
    overlay: "bg-gradient-to-r from-tint-desserts/92 via-tint-desserts/55 to-tint-desserts/5",
    edge: "from-tint-desserts/70",
    rule: "via-tint-desserts/25",
  },
};

const CollectionCard = memo(function CollectionCard({
  dish,
  onSelect,
  onSelectChef,
}: {
  dish: DishWithChef;
  onSelect: (d: DishWithChef) => void;
  onSelectChef: (c: ChefRow) => void;
}) {
  const rating = Number(dish.chef.rating);
  const price = dish.offer ? dish.offer.offer_price : dish.price;
  return (
    <article
      className="shrink-0 w-[170px] sm:w-[196px] snap-start"
      onPointerEnter={() => prefetchDishHero(dish.photo_url)}
      onPointerDown={() => prefetchDishHero(dish.photo_url)}
    >
      <button
        onClick={() => onSelect(dish)}
        className="group block w-full text-left"
        aria-label={dish.name}
      >
        <div className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-border bg-card shadow-sm group-hover:shadow-lg group-hover:shadow-cocoa/10 group-hover:-translate-y-0.5 transition">
          <DishImage
            src={dish.photo_url}
            alt={dish.name}
            width={392}
            height={294}
            srcSetWidths={[220, 300, 392]}
            sizes="12rem"
            className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
          />
          {dish.offer && (
            <span className="absolute bottom-2 left-2 bg-gradient-to-r from-primary to-mango text-cream text-[10px] font-black px-2 py-0.5 rounded-full shadow">
              OFFER
            </span>
          )}
        </div>
        <h4 className="mt-2 font-sans font-semibold text-[14.5px] text-cocoa leading-snug line-clamp-1">
          {dish.name}
        </h4>
      </button>

      <div className="mt-1 flex items-center justify-between gap-2">
        <button
          onClick={() => onSelectChef(dish.chef)}
          className="min-w-0 inline-flex items-center gap-1.5 group/by"
        >
          <img
            src={getOptimizedImageUrl(getChefAvatarUrl(dish.chef.photo_url), { width: 48, height: 48 })}
            alt={dish.chef.name}
            loading="lazy"
            decoding="async"
            width={20}
            height={20}
            className="w-5 h-5 rounded-full object-cover ring-1 ring-border shrink-0"
          />
          <span className="truncate text-[11.5px] font-medium text-muted-foreground group-hover/by:text-cocoa transition">
            {dish.chef.name}
          </span>
        </button>
        {rating > 0 && (
          <span className="shrink-0 inline-flex items-center gap-0.5 text-[11px] font-bold text-cocoa">
            <Star className="w-3 h-3 fill-turmeric text-turmeric" />
            {rating.toFixed(1)}
          </span>
        )}
      </div>
      <div className="mt-0.5 font-sans font-bold text-[15px] text-cocoa tracking-tight">৳{price}</div>
    </article>
  );
});

function CollectionRow({
  collection,
  dishes,
  onSelect,
  onSelectChef,
  onSeeAll,
}: {
  collection: MealCollection;
  dishes: DishWithChef[];
  onSelect: (d: DishWithChef) => void;
  onSelectChef: (c: ChefRow) => void;
  onSeeAll: (c: MealCollection) => void;
}) {
  if (dishes.length === 0) return null;
  const meta = COLLECTION_META[collection];
  const tint = BANNER_TINT[collection];
  return (
    <section
      className="mb-12 scroll-mt-4"
      id={`collection-${collection.toLowerCase().replace(/\s*&\s*/g, "-").replace(/\s+/g, "-")}`}
      data-testid={`collection-${collection}`}
    >
      {/* Coloured separator between categories */}
      <div aria-hidden className={`mb-7 h-px bg-gradient-to-r from-transparent ${tint.rule} to-transparent`} />
      {/* Full-bleed banner artwork */}
      <button
        onClick={() => onSeeAll(collection)}
        className="relative block w-full h-32 sm:h-40 overflow-hidden text-left group/banner"
      >

        <img
          src={BANNERS[collection]}
          alt=""
          aria-hidden
          loading="lazy"
          decoding="async"
          width={1536}
          height={768}
          className="absolute inset-0 w-full h-full object-cover group-hover/banner:scale-[1.03] transition duration-700"
        />
        <span aria-hidden className={`absolute inset-0 ${tint.overlay}`} />
        <span aria-hidden className={`absolute inset-x-0 top-0 h-6 bg-gradient-to-b ${tint.edge} to-transparent`} />
        <span aria-hidden className={`absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t ${tint.edge} to-transparent`} />
        <span className="relative z-10 flex h-full items-center justify-between gap-3 px-5">
          <span className="min-w-0">
            <span className="block font-display font-black text-xl sm:text-2xl text-cream leading-tight tracking-tight">
              {collection}
            </span>
            <span className="block text-[11.5px] sm:text-xs text-cream/80 mt-0.5 truncate">{meta.tagline}</span>
          </span>
          <span className="shrink-0 inline-flex items-center gap-1 bg-cream/95 text-cocoa text-[11.5px] font-bold px-3 py-1.5 rounded-full">
            See all
            <ChevronRight className="w-3.5 h-3.5" strokeWidth={3} />
          </span>
        </span>
      </button>

      <div className="filter-rail mt-4">
        <div className="filter-rail__scroll !gap-3 snap-x">
          {dishes.map((d) => (
            <CollectionCard key={d.id} dish={d} onSelect={onSelect} onSelectChef={onSelectChef} />
          ))}
        </div>
      </div>
    </section>
  );
}

export function MealCollections({
  dishes,
  onSelect,
  onSelectChef,
  onSeeAll,
}: {
  dishes: DishWithChef[];
  onSelect: (d: DishWithChef) => void;
  onSelectChef: (c: ChefRow) => void;
  onSeeAll: (c: MealCollection) => void;
}) {
  const grouped = new Map<MealCollection, DishWithChef[]>(MEAL_COLLECTIONS.map((c) => [c, []]));
  for (const d of dishes) {
    grouped.get(collectionOf(d))!.push(d);
  }
  const total = dishes.length;
  if (total === 0) return null;

  return (
    <section className="relative pt-4 pb-2">
      {/* smooth fade from the section above — no hard divider */}
      <div aria-hidden className="h-16 bg-gradient-to-b from-background via-cream/60 to-cream" />
      <div className="bg-gradient-to-b from-cream to-background pb-4">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6 px-5">
          <div className="inline-flex items-center gap-2 mb-2">
            <span className="h-px w-8 bg-cocoa/40" />
            <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-cocoa/70">Browse by meal</span>
          </div>
          <h2 className="font-display font-black text-3xl md:text-4xl text-cocoa leading-[1.05] tracking-tight">
            What are you{" "}
            <span className="relative inline-block">
              <span className="relative z-10">craving</span>
              <span aria-hidden className="absolute left-0 right-0 bottom-1 h-3 bg-mango/60 -skew-x-6 rounded-sm" />
            </span>
            ?
          </h2>
          <p className="text-sm text-cocoa/65 mt-2 leading-relaxed">
            Curated collections from the home kitchens cooking right now.
          </p>
        </div>

        {MEAL_COLLECTIONS.map((c) => (
          <CollectionRow
            key={c}
            collection={c}
            dishes={grouped.get(c) ?? []}
            onSelect={onSelect}
            onSelectChef={onSelectChef}
            onSeeAll={onSeeAll}
          />
        ))}
      </div>
      </div>
    </section>
  );
}
