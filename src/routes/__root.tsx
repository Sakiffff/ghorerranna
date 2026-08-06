import { Outlet, Link, createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/lib/auth";
import { CartProvider } from "@/lib/cart";
import { ExitConfirmDialog } from "@/components/exit-confirm";
import { NotificationPrompt } from "@/components/notification-prompt";
import { MealPrefsOnboarding } from "@/components/meal-prefs-onboarding";
import { GlobalTabBar } from "@/components/global-tab-bar";
import { TabSwipeLayout } from "@/components/tab-swipe-layout";
import { RoutePrefetcher } from "@/components/route-prefetcher";
import { AssetPreloader } from "@/components/asset-preloader";
import { AutoUpdate } from "@/components/auto-update";
import { PendingChefProcessor } from "@/components/pending-chef-processor";
import { OfflineBanner } from "@/components/offline-banner";
import logo from "@/assets/logo.png";

import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <div className="relative mx-auto mb-6 h-24 w-24">
          <div className="absolute inset-0 -z-10 rounded-full bg-gradient-to-br from-mango/50 to-turmeric/30 blur-2xl" />
          <img src={logo} alt="Ghorer Ranna" className="h-24 w-24 rounded-2xl object-contain shadow-lg animate-float" />
        </div>
        <h1 className="font-display text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 font-display text-2xl font-semibold text-foreground">This dish isn't on the menu</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-md transition-all hover:scale-105 hover:bg-primary/90"
          >
            Back to the kitchen
          </Link>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "GhorerRanna" },
      { name: "description", content: "Order real home-cooked Bangladeshi food from talented home chefs across Dhaka." },
      { name: "author", content: "Ghorer Ranna" },
      { name: "theme-color", content: "#F09603" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { name: "apple-mobile-web-app-title", content: "Ghorer Ranna" },
      { name: "mobile-web-app-capable", content: "yes" },
      { property: "og:title", content: "GhorerRanna" },
      { property: "og:description", content: "Order real home-cooked Bangladeshi food from talented home chefs across Dhaka." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:site", content: "@Lovable" },
      { name: "twitter:title", content: "GhorerRanna" },
      { name: "twitter:description", content: "Order real home-cooked Bangladeshi food from talented home chefs across Dhaka." },
      { property: "og:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/RAAoMstf74cdIjgXgF9CRzub2q23/social-images/social-1779810011360-Untitled_design_(4).webp" },
      { name: "twitter:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/RAAoMstf74cdIjgXgF9CRzub2q23/social-images/social-1779810011360-Untitled_design_(4).webp" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&family=Hind+Siliguri:wght@400;500;600;700&family=Instrument+Serif:ital@0;1&family=Quicksand:wght@500;600;700&display=swap",
      },
      {
        rel: "icon",
        type: "image/png",
        href: "/favicon.png",
      },
      {
        rel: "apple-touch-icon",
        sizes: "180x180",
        href: "/apple-touch-icon.png",
      },
      {
        rel: "manifest",
        href: "/manifest.webmanifest",
      },
      // iOS PWA splash screens (orange background + centered logo)
      { rel: "apple-touch-startup-image", href: "/splash/splash-640x1136.png", media: "(device-width: 320px) and (device-height: 568px) and (-webkit-device-pixel-ratio: 2)" },
      { rel: "apple-touch-startup-image", href: "/splash/splash-750x1334.png", media: "(device-width: 375px) and (device-height: 667px) and (-webkit-device-pixel-ratio: 2)" },
      { rel: "apple-touch-startup-image", href: "/splash/splash-828x1792.png", media: "(device-width: 414px) and (device-height: 896px) and (-webkit-device-pixel-ratio: 2)" },
      { rel: "apple-touch-startup-image", href: "/splash/splash-1125x2436.png", media: "(device-width: 375px) and (device-height: 812px) and (-webkit-device-pixel-ratio: 3)" },
      { rel: "apple-touch-startup-image", href: "/splash/splash-1170x2532.png", media: "(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3)" },
      { rel: "apple-touch-startup-image", href: "/splash/splash-1242x2688.png", media: "(device-width: 414px) and (device-height: 896px) and (-webkit-device-pixel-ratio: 3)" },
      { rel: "apple-touch-startup-image", href: "/splash/splash-1284x2778.png", media: "(device-width: 428px) and (device-height: 926px) and (-webkit-device-pixel-ratio: 3)" },
      { rel: "apple-touch-startup-image", href: "/splash/splash-1536x2048.png", media: "(device-width: 768px) and (device-height: 1024px) and (-webkit-device-pixel-ratio: 2)" },
      { rel: "apple-touch-startup-image", href: "/splash/splash-1668x2388.png", media: "(device-width: 834px) and (device-height: 1194px) and (-webkit-device-pixel-ratio: 2)" },
      { rel: "apple-touch-startup-image", href: "/splash/splash-2048x2732.png", media: "(device-width: 1024px) and (device-height: 1366px) and (-webkit-device-pixel-ratio: 2)" },
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-sw-version="v3">
      <head>
        <HeadContent />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{
/* Force real mobile viewport on Samsung Internet / desktop-mode quirks.
 * Some Samsung Browser configurations ("Desktop site", certain zoom/scale
 * settings) report a layout viewport much wider than the physical screen,
 * which makes Tailwind md: utilities trigger on a phone. Detect the
 * mismatch and pin the viewport to the real device width. */
function fixVP(){
  try {
    var meta = document.querySelector('meta[name=viewport]');
    if (!meta) return;
    var sw = (window.screen && window.screen.width) ? window.screen.width : 0;
    var iw = window.innerWidth || document.documentElement.clientWidth || 0;
    var ua = navigator.userAgent || '';
    var isPhoneUA = /Mobi|Android|iPhone|iPod|SamsungBrowser/i.test(ua);
    if (!isPhoneUA) return;
    /* Samsung Internet + some Android browsers in "Desktop site" mode report
     * an innerWidth wider than the real screen (e.g. 980px on a 412px phone),
     * which trips Tailwind's md: breakpoint (768px) and gives phone users the
     * desktop layout. Force the viewport to the real device width whenever:
     *   - innerWidth is wider than the physical screen width, OR
     *   - innerWidth has crossed 768px on a phone UA (md: would trigger).
     * Either condition means the layout viewport is lying about device size. */
    if (sw && sw < 600 && (iw > sw + 40 || iw >= 768)) {
      meta.setAttribute('content','width='+sw+', initial-scale=1, maximum-scale=1, viewport-fit=cover');
    }
  } catch(_){}
}
fixVP();
window.addEventListener('resize', function(){ setTimeout(fixVP, 50); });
window.addEventListener('orientationchange', function(){ setTimeout(fixVP, 50); });
function isChunkErr(msg){if(!msg)return false;msg=String(msg);return msg.indexOf('Failed to fetch dynamically imported module')!==-1||msg.indexOf('error loading dynamically imported module')!==-1||msg.indexOf('Importing a module script failed')!==-1||/ChunkLoadError/i.test(msg)||/Loading chunk [\\w-]+ failed/i.test(msg)||/Loading CSS chunk/i.test(msg);}
function recoverStale(){try{if(sessionStorage.getItem('__gr_stale_reload')==='1')return;if(navigator&&navigator.onLine===false){window.addEventListener('online',function once(){window.removeEventListener('online',once);recoverStale();},{once:true});return;}sessionStorage.setItem('__gr_stale_reload','1');var done=function(){try{location.reload();}catch(_){}};var tasks=[];if(window.caches&&caches.keys){tasks.push(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return /^gr-(assets|shell)-/.test(k);}).map(function(k){return caches.delete(k);}));}).catch(function(){}));}Promise.all(tasks).then(done,done);setTimeout(done,1500);}catch(_){try{if(!navigator||navigator.onLine!==false)location.reload();}catch(__){}}}
if(sessionStorage.getItem('__gr_sw_v4')!=='1'){sessionStorage.setItem('__gr_sw_v4','1');if(window.caches&&caches.keys){caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return /^gr-(assets|shell)-/.test(k);}).map(function(k){return caches.delete(k);}));}).catch(function(){});}}
window.addEventListener('error',function(e){if(isChunkErr(e&&(e.message||(e.error&&e.error.message))))recoverStale();});
window.addEventListener('unhandledrejection',function(e){var r=e&&e.reason;var m=r&&(r.message||r);if(isChunkErr(m))recoverStale();});
setTimeout(function(){try{sessionStorage.removeItem('__gr_stale_reload');}catch(_){}},10000);
window.__bipEvent=null;window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__bipEvent=e;window.dispatchEvent(new Event('__bipReady'));},{capture:true});window.addEventListener('appinstalled',function(){window.__bipEvent=null;});if('serviceWorker' in navigator){var __grHadCtrl=!!navigator.serviceWorker.controller;navigator.serviceWorker.addEventListener('controllerchange',function(){if(!__grHadCtrl){__grHadCtrl=true;return;}if(sessionStorage.getItem('__gr_sw_reloaded')==='1')return;sessionStorage.setItem('__gr_sw_reloaded','1');setTimeout(function(){try{sessionStorage.removeItem('__gr_sw_reloaded');}catch(_){}},10000);try{location.reload();}catch(_){}});function __grRegSW(){return navigator.serviceWorker.getRegistration('/').then(function(r){if(!r)return navigator.serviceWorker.register('/sw.js',{scope:'/'});return r;}).then(function(reg){if(!reg)return;try{reg.update();}catch(_){}if(reg.waiting&&reg.waiting.postMessage){try{reg.waiting.postMessage({type:'SKIP_WAITING'});}catch(_){}}reg.addEventListener('updatefound',function(){var nw=reg.installing;if(!nw)return;nw.addEventListener('statechange',function(){if(nw.state==='installed'&&navigator.serviceWorker.controller){try{nw.postMessage({type:'SKIP_WAITING'});}catch(_){}}});});}).catch(function(){});}__grRegSW();document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')__grRegSW();});setInterval(__grRegSW,10*60*1000);}}catch(_){}})();`,
          }}
        />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } },
  }));
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <CartProvider>
          <TabSwipeLayout>
            <Outlet />
          </TabSwipeLayout>
          <GlobalTabBar />
          <Toaster position="top-center" />
          <ExitConfirmDialog />
          <NotificationPrompt />
          <MealPrefsOnboarding />
          <RoutePrefetcher />
          <AssetPreloader />
          <AutoUpdate />
          <PendingChefProcessor />
          <OfflineBanner />
        </CartProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
