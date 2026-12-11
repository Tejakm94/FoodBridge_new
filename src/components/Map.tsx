"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as LMap, Marker } from "leaflet";
import "leaflet/dist/leaflet.css";

const KARNATAKA_CENTER: [number, number] = [12.9716, 77.5946]; // Bengaluru
const TILE_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

export type Pin = { lat: number; lng: number; label: string; color?: "leaf" | "saffron" | "gray" | "red" };

const COLORS = { leaf: "#237d4b", saffron: "#ee8f0b", gray: "#6b7280", red: "#dc2626" };

async function loadLeaflet() {
  return (await import("leaflet")).default;
}

function pinIcon(L: typeof import("leaflet"), color: keyof typeof COLORS) {
  return L.divIcon({
    className: "",
    html: `<div class="fb-pin" style="background:${COLORS[color]}"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

/** Read-only map with pins. Draws a line between pins when `route` is set. */
export function PinMap({ pins, route = false, height = 320 }: { pins: Pin[]; route?: boolean; height?: number }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let map: LMap | undefined;
    let cancelled = false;
    loadLeaflet().then((L) => {
      if (cancelled || !el.current) return;
      map = L.map(el.current, { scrollWheelZoom: false }).setView(KARNATAKA_CENTER, 7);
      L.tileLayer(TILE_URL, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(map);
      const points = pins.map((p) => [p.lat, p.lng] as [number, number]);
      pins.forEach((p) =>
        L.marker([p.lat, p.lng], { icon: pinIcon(L, p.color ?? "leaf") }).bindTooltip(p.label).addTo(map!),
      );
      if (route && points.length > 1)
        L.polyline(points, { color: COLORS.saffron, weight: 4, dashArray: "8 8" }).addTo(map);
      if (points.length === 1) map.setView(points[0], 13);
      else if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [40, 40] });
    });
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [pins, route]);
  return <div ref={el} style={{ height }} className="w-full overflow-hidden rounded-2xl border border-black/5" />;
}

export type LocationSource = "gps" | "adjusted" | "manual";
type GeoStatus = "idle" | "asking" | "ok" | "denied" | "unavailable";

/**
 * Click (or drag the pin) to choose a location. Writes hidden `lat`, `lng`, `location_source`
 * and `location_accuracy` inputs. With `autoLocate`, it asks the browser for the live GPS
 * location as soon as it appears.
 */
export function LocationPicker({
  initial,
  height = 280,
  autoLocate = false,
}: {
  initial?: { lat: number; lng: number } | null;
  height?: number;
  autoLocate?: boolean;
}) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const placeRef = useRef<((lat: number, lng: number, source: LocationSource) => void) | null>(null);
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(initial ?? null);
  const [source, setSource] = useState<LocationSource | "">(initial ? "manual" : "");
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [geo, setGeo] = useState<GeoStatus>("idle");

  function locate() {
    if (!("geolocation" in navigator)) {
      setGeo("unavailable");
      return;
    }
    setGeo("asking");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setGeo("ok");
        setAccuracy(Math.round(p.coords.accuracy));
        placeRef.current?.(p.coords.latitude, p.coords.longitude, "gps");
        mapRef.current?.setView([p.coords.latitude, p.coords.longitude], 16);
      },
      (err) => setGeo(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable"),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  useEffect(() => {
    let cancelled = false;
    loadLeaflet().then((L) => {
      if (cancelled || !el.current) return;
      const map = L.map(el.current).setView(initial ? [initial.lat, initial.lng] : KARNATAKA_CENTER, initial ? 14 : 11);
      L.tileLayer(TILE_URL, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(map);
      const place = (lat: number, lng: number, src: LocationSource) => {
        if (!markerRef.current) {
          markerRef.current = L.marker([lat, lng], { draggable: true, icon: pinIcon(L, "saffron") }).addTo(map);
          markerRef.current.on("dragend", () => {
            const p = markerRef.current!.getLatLng();
            setPos({ lat: p.lat, lng: p.lng });
            setSource((s) => (s === "gps" || s === "adjusted" ? "adjusted" : "manual"));
          });
        } else markerRef.current.setLatLng([lat, lng]);
        setPos({ lat, lng });
        setSource(src);
      };
      if (initial) place(initial.lat, initial.lng, "manual");
      map.on("click", (e) =>
        place(e.latlng.lat, e.latlng.lng, "manual"),
      );
      mapRef.current = map;
      placeRef.current = place;
      if (autoLocate) locate();
    });
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
      placeRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const banner: Record<GeoStatus, { text: string; tone: string } | null> = {
    idle: null,
    asking: { text: "Asking for your live location… please tap “Allow” in your browser.", tone: "bg-blue-50 text-blue-800" },
    ok: {
      text:
        source === "gps"
          ? `Live location captured${accuracy ? ` (accurate to about ${accuracy} m)` : ""}.`
          : "Live location captured, then you moved the pin.",
      tone: "bg-leaf-50 text-leaf-700",
    },
    denied: {
      text: "Location permission was blocked. Allow location for this site in your browser settings and tap “Capture live location”, or drop the pin on the map yourself.",
      tone: "bg-red-50 text-red-700",
    },
    unavailable: {
      text: "We couldn't get your live location. Try again outdoors / with Wi-Fi on, or drop the pin on the map yourself.",
      tone: "bg-saffron-50 text-saffron-600",
    },
  };
  const b = banner[geo];

  return (
    <div className="space-y-2">
      {b && <p className={`rounded-xl px-4 py-2.5 text-sm ${b.tone}`} role="status">{b.text}</p>}
      <div ref={el} style={{ height }} className="w-full overflow-hidden rounded-2xl border border-black/10" />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink/60">
        <span>
          {pos ? `Pinned: ${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)}` : "Waiting for your location…"}
          {source === "manual" && pos && !initial && " (set by hand)"}
        </span>
        <button type="button" onClick={locate} disabled={geo === "asking"} className="btn-primary !px-3 !py-1.5 text-xs">
          {geo === "asking" ? "Finding you…" : "📍 Capture live location"}
        </button>
      </div>
      <input type="hidden" name="lat" value={pos?.lat ?? ""} />
      <input type="hidden" name="lng" value={pos?.lng ?? ""} />
      <input type="hidden" name="location_source" value={source} />
      <input type="hidden" name="location_accuracy" value={source === "gps" && accuracy != null ? accuracy : ""} />
    </div>
  );
}
