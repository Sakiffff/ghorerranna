// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, act, waitFor } from "@testing-library/react";
import React from "react";

// ---- Minimal Google Maps mock ----
type LL = { lat: number; lng: number };
const created: {
  maps: any[];
  markers: any[];
  polylines: any[];
  infoWindows: any[];
} = { maps: [], markers: [], polylines: [], infoWindows: [] };

class MockMap {
  opts: any;
  listeners: Record<string, Function[]> = {};
  zoom: number;
  center: LL;
  constructor(_el: HTMLElement, opts: any) {
    this.opts = opts;
    this.zoom = opts.zoom ?? 12;
    this.center = opts.center;
    created.maps.push(this);
  }
  addListener(name: string, cb: Function) {
    (this.listeners[name] ||= []).push(cb);
    return { remove: () => {} };
  }
  emit(name: string, ev: any) { (this.listeners[name] ?? []).forEach((c) => c(ev)); }
  setCenter(c: LL) { this.center = c; }
  panTo(c: LL) { this.center = c; }
  setZoom(z: number) { this.zoom = z; }
  getZoom() { return this.zoom; }
  fitBounds(_b: any, _p?: any) {}
}
class MockMarker {
  opts: any;
  position: LL | null;
  map: any;
  listeners: Record<string, Function[]> = {};
  constructor(opts: any) {
    this.opts = opts;
    this.position = opts.position ?? null;
    this.map = opts.map ?? null;
    created.markers.push(this);
  }
  setMap(m: any) { this.map = m; }
  setPosition(p: LL) { this.position = p; }
  getPosition() { return this.position ? { lat: () => this.position!.lat, lng: () => this.position!.lng } : null; }
  setIcon(_i: any) {}
  addListener(name: string, cb: Function) {
    (this.listeners[name] ||= []).push(cb);
    return { remove: () => {} };
  }
  emit(name: string, ev: any) { (this.listeners[name] ?? []).forEach((c) => c(ev)); }
}
class MockPolyline {
  opts: any;
  map: any;
  constructor(opts: any) { this.opts = opts; this.map = opts.map; created.polylines.push(this); }
  setMap(m: any) { this.map = m; }
}
class MockInfoWindow {
  content: any;
  constructor() { created.infoWindows.push(this); }
  setContent(c: any) { this.content = c; }
  open() {}
}
class MockLatLngBounds {
  extend(_p: LL) { return this; }
}

const googleMock: any = {
  maps: {
    Map: MockMap,
    Marker: MockMarker,
    Polyline: MockPolyline,
    InfoWindow: MockInfoWindow,
    LatLngBounds: MockLatLngBounds,
    Size: class { constructor(public w: number, public h: number) {} },
    Point: class { constructor(public x: number, public y: number) {} },
    SymbolPath: { CIRCLE: 0 },
  },
};

beforeEach(() => {
  created.maps = []; created.markers = []; created.polylines = []; created.infoWindows = [];
  (window as any).google = googleMock;
  vi.resetModules();
  vi.doMock("@/lib/google-maps-loader", async () => {
    const actual: any = await vi.importActual("@/lib/google-maps-loader");
    return { ...actual, loadGoogleMaps: () => Promise.resolve(googleMock) };
  });
  vi.doMock("@/lib/routing", () => ({
    getRoute: vi.fn(async (from: [number, number], to: [number, number]) => ({
      coords: [from, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], to],
      distanceKm: 2.4,
      durationMin: 7,
    })),
    haversineKm: () => 2.4,
    formatEta: (m: number) => `${Math.round(m)} min`,
  }));
});

afterEach(() => {
  delete (window as any).google;
  vi.useRealTimers();
});

describe("Google Maps replacement", () => {
  it("PremiumMap renders Google Map, rider+chef markers, and route polyline", async () => {
    const { PremiumMap } = await import("@/components/premium-map-inner");
    const { container } = render(
      <PremiumMap
        riderPos={[23.8, 90.4]}
        chefPos={[23.81, 90.41]}
        destination={[23.81, 90.41]}
        destinationLabel="Chef"
        height={300}
      />,
    );
    await waitFor(() => expect(created.maps.length).toBe(1));
    // Markers for chef + rider exist
    await waitFor(() => {
      expect(created.markers.length).toBeGreaterThanOrEqual(2);
    });
    // Route polyline drawn (2 layers when route resolves)
    await waitFor(() => expect(created.polylines.length).toBeGreaterThanOrEqual(1));
    expect(container.querySelector('[data-testid="premium-google-map"]')).toBeTruthy();
  });

  it("CheckoutMap creates Google Map and reports clicks/drag", async () => {
    const { CheckoutMap } = await import("@/components/checkout-map-inner");
    const onPick = vi.fn();
    render(<CheckoutMap center={[23.8, 90.4]} pin={[23.8, 90.4]} onPickMap={onPick} />);
    await waitFor(() => expect(created.maps.length).toBe(1));
    await waitFor(() => expect(created.markers.length).toBe(1));
    act(() => {
      created.maps[0].emit("click", { latLng: { lat: () => 23.9, lng: () => 90.5 } });
    });
    expect(onPick).toHaveBeenCalledWith(23.9, 90.5);
    // Drag
    created.markers[0].position = { lat: 24, lng: 90.6 };
    act(() => { created.markers[0].emit("dragend", {}); });
    expect(onPick).toHaveBeenLastCalledWith(24, 90.6);
  });

  it("KitchenLocationPicker pins from map click", async () => {
    const { KitchenLocationPicker } = await import("@/components/kitchen-location-picker-inner");
    const onChange = vi.fn();
    render(<KitchenLocationPicker value={null} onChange={onChange} area="Dhanmondi" />);
    await waitFor(() => expect(created.maps.length).toBe(1));
    act(() => {
      created.maps[0].emit("click", { latLng: { lat: () => 23.75, lng: () => 90.38 } });
    });
    expect(onChange).toHaveBeenCalledWith([23.75, 90.38]);
  });

  it("LiveRiderMap creates a marker per online rider", async () => {
    vi.doMock("@/integrations/supabase/client", () => ({
      supabase: {
        from: () => ({
          select: () => ({
            eq: async () => ({
              data: [
                { id: "r1", name: "A", phone: "1", zone: "Dhanmondi", tier: "Gold",
                  current_lat: 23.75, current_lng: 90.38, is_online: true, deliveries_done: 5 },
                { id: "r2", name: "B", phone: "2", zone: null, tier: null,
                  current_lat: 23.8, current_lng: 90.4, is_online: true, deliveries_done: 1 },
              ],
            }),
          }),
        }),
        channel: () => ({ on: function () { return this; }, subscribe: () => ({}) }),
        removeChannel: () => {},
      },
    }));
    const { LiveRiderMap } = await import("@/components/live-rider-map-inner");
    render(<LiveRiderMap />);
    await waitFor(() => expect(created.maps.length).toBe(1));
    await waitFor(() => expect(created.markers.length).toBe(2));
  });

  it("loader injects Google Maps script with browser key + callback", async () => {
    delete (window as any).google;
    vi.doUnmock("@/lib/google-maps-loader");
    vi.resetModules();
    (import.meta as any).env.VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY = "test_key";
    // Intercept script insertion so happy-dom doesn't try to actually fetch.
    const origAppend = document.head.appendChild.bind(document.head);
    const appended: HTMLScriptElement[] = [];
    (document.head as any).appendChild = ((node: any) => {
      if (node?.tagName === "SCRIPT") {
        appended.push(node);
        // Simulate Google's script firing its callback after load.
        setTimeout(() => {
          (window as any).google = googleMock;
          (window as any).__gmapsInitCallback?.();
        }, 0);
        return node;
      }
      return origAppend(node);
    }) as any;
    try {
      const mod = await import("@/lib/google-maps-loader");
      const g = await mod.loadGoogleMaps();
      expect(g.maps).toBeDefined();
      expect(appended.length).toBe(1);
      const src = appended[0].src;
      expect(src).toContain("maps.googleapis.com");
      expect(src).toContain("key=test_key");
      expect(src).toContain("callback=__gmapsInitCallback");
      expect(src).toContain("loading=async");
    } finally {
      (document.head as any).appendChild = origAppend;
    }
  });
});
