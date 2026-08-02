import { useEffect, useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Heart, Star, MapPin, BadgeCheck, Phone, ArrowLeft, X, Utensils, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fetchReviewsForChef, type ReviewRow } from "@/lib/data";
import type { ChefRow, DishWithChef } from "@/lib/types";
import { getAvailability, availabilityLabel, formatTime12 } from "@/lib/availability";
import { FoundingChefBadge } from "@/components/founding-badge";
import { getOptimizedImageSrcSet, getOptimizedImageUrl } from "@/lib/image";
import { CHEF_FALLBACK_LOGO_URL, getChefDisplayPhoto } from "@/lib/chef-photo";
import defaultAvatar from "@/assets/default-avatar.png.asset.json";
import { ChefTypeBadge } from "@/components/chef-type-badge";
import { ClaimKitchenDialog } from "@/components/claim-kitchen-dialog";
import { chefTypeOf, logDiscoverEvent } from "@/lib/discover";

export function ChefProfileSheet({
  chef,
  open,
  onOpenChange,
  dishes,
  favorites,
  onToggleFav,
  onAdd,
  onSelectDish,
  onRequestOrder,
}: {
  chef: ChefRow | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  dishes: DishWithChef[];
  favorites: Set<string>;
  onToggleFav: (dishId: string) => void;
  onAdd: (d: DishWithChef) => void;
  onSelectDish: (d: DishWithChef) => void;
  onRequestOrder?: (d: DishWithChef) => void;
}) {
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [claimOpen, setClaimOpen] = useState(false);
  const isDiscover = chef ? chefTypeOf(chef) === "discover" : false;

  useEffect(() => {
    if (chef && open && chefTypeOf(chef) === "discover") {
      logDiscoverEvent("profile_view", { chefId: chef.id });
    }
  }, [chef?.id, open]);

  useEffect(() => {
    if (chef && open) {
      fetchReviewsForChef(chef.id).then(setReviews);
    } else {
      setReviews([]);
    }
  }, [chef, open]);

  if (!chef) return null;
  const chefDishes = dishes.filter((d) => d.chef_id === chef.id);
  const displayPhoto = getChefDisplayPhoto(chef, dishes) ?? CHEF_FALLBACK_LOGO_URL;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto p-4 sm:p-6 glow-scroll">
        <SheetHeader>
          <SheetTitle className="sr-only">{chef.name}</SheetTitle>
        </SheetHeader>

        {/* Kitchen type + claim CTA */}
        {isDiscover && (
          <div className="mb-2 flex items-center justify-between gap-2 rounded-2xl bg-mango/10 border border-mango/30 px-3 py-2">
            <ChefTypeBadge type="discover" />
            <button
              onClick={() => setClaimOpen(true)}
              className="text-[11px] font-bold text-cocoa underline"
              data-testid="claim-kitchen"
            >
              Claim this Kitchen
            </button>
          </div>
        )}
        {chef && (
          <ClaimKitchenDialog chefId={chef.id} chefName={chef.name} open={claimOpen} onOpenChange={setClaimOpen} />
        )}

        {/* Mobile-friendly back / close bar */}
        <div className="sticky top-0 z-30 -mx-4 sm:-mx-6 px-4 sm:px-6 py-2 mb-2 flex items-center justify-between bg-background/85 backdrop-blur border-b border-border/50">
          <button
            onClick={() => onOpenChange(false)}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-cocoa bg-cream hover:bg-cocoa hover:text-cream transition border border-border"
            aria-label="Back"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={2.5} /> Back
          </button>
          <button
            onClick={() => onOpenChange(false)}
            className="grid place-items-center w-8 h-8 rounded-full bg-cream hover:bg-cocoa hover:text-cream text-cocoa transition border border-border"
            aria-label="Close"
          >
            <X className="w-4 h-4" strokeWidth={2.5} />
          </button>
        </div>

        <div className="relative -mx-4 sm:-mx-6 h-36 sm:h-40 bg-gradient-to-br from-mango via-primary to-leaf overflow-hidden">
          {displayPhoto && (
            <img src={getOptimizedImageUrl(displayPhoto, { width: 640, height: 220 })} alt={chef.name} loading="lazy" decoding="async" className="w-full h-full object-cover opacity-80" />
          )}
        </div>

        <div className="-mt-12 relative">
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-background border-4 border-background overflow-hidden shadow-xl grid place-items-center">
            {displayPhoto ? (
              <img src={getOptimizedImageUrl(displayPhoto, { width: 160, height: 160 })} alt={chef.name} loading="lazy" decoding="async" className="w-full h-full object-cover" />
            ) : (
              <Utensils className="w-10 h-10 text-turmeric" strokeWidth={2} />
            )}
          </div>
          <div className="mt-3 flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display font-black text-2xl text-cocoa flex items-center gap-1.5 flex-wrap">
                {chef.name}
                {chef.verified && <BadgeCheck className="w-5 h-5 text-leaf" />}
                <FoundingChefBadge chef={chef} size="md" />
              </h2>
              <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> {chef.area}
                </span>
                <span className="flex items-center gap-1">
                  <Star className="w-3 h-3 fill-turmeric text-turmeric" />
                  <b className="text-cocoa">{Number(chef.rating).toFixed(1)}</b>
                  <span>({chef.rating_count})</span>
                </span>
              </div>
            </div>
          </div>
          {chef.bio && <p className="mt-3 text-sm text-muted-foreground">{chef.bio}</p>}

          {(() => {
            const av = getAvailability(chef);
            if (av.state === "unset") return null;
            const tone =
              av.state === "open"
                ? "bg-leaf/10 text-leaf border-leaf/30"
                : "bg-destructive/10 text-destructive border-destructive/30";
            return (
              <div className="mt-3 space-y-1">
                <div className={`text-xs font-bold px-2.5 py-1 rounded-full border inline-flex items-center gap-1.5 ${tone}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${av.state === "open" ? "bg-leaf animate-pulse" : "bg-current opacity-60"}`} />
                  {availabilityLabel(av)}
                </div>
                {chef.open_time && chef.close_time && (
                  <p className="text-[11px] text-muted-foreground">
                    Hours: {formatTime12(chef.open_time)} – {formatTime12(chef.close_time)}
                  </p>
                )}
              </div>
            );
          })()}

          {chef.bkash_number && (
            <div className="mt-4">
              <a
                href={`tel:${chef.bkash_number}`}
                className="group/call w-full flex items-center justify-center gap-2.5 bg-gradient-to-r from-mango via-turmeric to-mango bg-[length:200%_100%] hover:bg-[position:100%_0] text-cocoa font-black py-4 rounded-full text-base transition-all shadow-[0_10px_30px_-10px_rgba(212,160,23,0.6)] ring-1 ring-turmeric/40"
              >
                <Phone className="w-5 h-5" strokeWidth={2.5} />
                <span>Call {chef.name}</span>
                <span className="opacity-80 font-bold">({chef.bkash_number})</span>
              </a>
            </div>
          )}
        </div>

        <div className="mt-6">
          <h3 className="font-display font-bold text-lg text-cocoa mb-3">Menu ({chefDishes.length})</h3>
          {chefDishes.length === 0 ? (
            <p className="text-sm text-muted-foreground">No dishes available right now.</p>
          ) : (
            <div className="space-y-3">
              {chefDishes.map((d) => {
                const isFav = favorites.has(d.id);
                return (
                  <div key={d.id} className="flex gap-3 bg-cream rounded-2xl p-3 border border-border">
                    <button onClick={() => onSelectDish(d)} className="shrink-0 cursor-pointer">
                      <img
                        src={getOptimizedImageUrl(d.photo_url, { width: 160, height: 160 }) || FALLBACK_DISH_IMG}
                        srcSet={getOptimizedImageSrcSet(d.photo_url, [120, 160, 240], { aspectRatio: 1 })}
                        sizes="5rem"
                        alt={d.name}
                        loading="lazy"
                        decoding="async"
                        className="w-20 h-20 rounded-xl object-cover"
                      />
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <button onClick={() => onSelectDish(d)} className="text-left min-w-0">
                          <div className="font-bold text-cocoa truncate">{d.name}</div>
                          {d.serving_size && (
                            <div className="text-[10px] font-semibold text-leaf truncate flex items-center gap-1">
                              <Utensils className="w-2.5 h-2.5 text-turmeric" strokeWidth={2.5} /> {d.serving_size}
                            </div>
                          )}
                          {d.prep_time_minutes ? (
                            <div className="text-[10px] font-semibold text-cocoa/70 truncate flex items-center gap-1">
                              <Clock className="w-2.5 h-2.5 text-turmeric" strokeWidth={2.5} /> Ready in ~{d.prep_time_minutes} min
                            </div>
                          ) : null}
                          <div className="text-xs text-muted-foreground line-clamp-1">{d.description}</div>
                        </button>
                        <button onClick={() => onToggleFav(d.id)} aria-label="Save">
                          <Heart className={`w-4 h-4 ${isFav ? "fill-red-500 text-red-500" : "text-muted-foreground"}`} />
                        </button>
                      </div>
                      <div className="flex items-center justify-between mt-2">
                        <div className="font-display font-black text-cocoa">৳{d.price}</div>
                        <Button
                          size="sm"
                          onClick={() => (isDiscover ? onRequestOrder?.(d) : onAdd(d))}
                          data-testid={isDiscover ? "profile-request-order" : "profile-add"}
                          className="bg-cocoa hover:bg-leaf text-cream rounded-full text-xs h-8"
                        >
                          {isDiscover ? "Request Order" : "Add"}
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-8 mb-4">
          <h3 className="font-display font-bold text-lg text-cocoa mb-3">Reviews ({reviews.length})</h3>
          {reviews.length === 0 ? (
            <p className="text-sm text-muted-foreground">No reviews yet — be the first!</p>
          ) : (
            <div className="space-y-3">
              {reviews.slice(0, 8).map((r) => (
                <div key={r.id} className="rounded-xl border border-border bg-background p-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <img src={(r.profiles as { avatar_url?: string | null } | undefined)?.avatar_url || defaultAvatar.url} alt="" className="w-7 h-7 rounded-full object-cover shrink-0 bg-muted" />
                      <div className="font-semibold text-cocoa text-sm truncate">
                        {r.profiles?.display_name ?? "Customer"}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`w-3 h-3 ${n <= r.rating ? "fill-turmeric text-turmeric" : "text-border"}`}
                        />
                      ))}
                    </div>
                  </div>
                  {r.comment && <p className="text-sm text-muted-foreground mt-1">{r.comment}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

export const FALLBACK_DISH_IMG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 320'><defs><linearGradient id='g' x1='0' x2='1' y1='0' y2='1'><stop offset='0' stop-color='%23F5C45E'/><stop offset='1' stop-color='%23E27D3F'/></linearGradient></defs><rect width='400' height='320' fill='url(%23g)'/><text x='50%25' y='55%25' font-size='110' text-anchor='middle' dominant-baseline='middle'>🍲</text></svg>`,
  );
