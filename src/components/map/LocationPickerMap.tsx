"use client";

import { useEffect } from "react";
import { AdvancedMarker, APIProvider, Map as GoogleMap, useMap } from "@vis.gl/react-google-maps";
import { WORLD_VIEW } from "@/lib/constants";
import type { LatLng } from "@/lib/types";
import { EmptyState } from "@/components/ui/empty-state";

const API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
const MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAP_ID ?? "DEMO_MAP_ID";

type Props = {
  value: LatLng | null;
  onChange: (l: LatLng) => void;
  initialCenter?: LatLng;
  height?: number;
};

/** Keeps the pin in view when the value changes from outside (e.g. a prefilled location). */
function Follow({ value }: { value: LatLng | null }) {
  const map = useMap();
  useEffect(() => {
    if (!map || !value) return;
    const inView = map.getBounds()?.contains(value);
    if (!inView) map.panTo(value);
  }, [map, value]);
  return null;
}

/** Small map with click-to-place and a draggable pin. Brings its own APIProvider because
 *  it renders inside the upload dialog, outside the main map page. */
export function LocationPickerMap({ value, onChange, initialCenter, height = 240 }: Props) {
  if (!API_KEY) {
    return (
      <div style={{ height }} className="rounded-lg border border-white/10">
        <EmptyState title="Map unavailable" description="The Google Maps key is missing." />
      </div>
    );
  }

  const center = value ?? initialCenter ?? WORLD_VIEW.center;
  const zoom = value ? 16 : initialCenter ? 13 : WORLD_VIEW.zoom;

  return (
    <APIProvider apiKey={API_KEY}>
      <div
        style={{ height }}
        className="relative overflow-hidden rounded-lg border border-white/10"
      >
        <GoogleMap
          mapId={MAP_ID}
          defaultCenter={center}
          defaultZoom={zoom}
          gestureHandling="cooperative"
          disableDefaultUI
          zoomControl
          clickableIcons={false}
          onClick={(e) => {
            const ll = e.detail.latLng;
            if (ll) onChange({ lat: ll.lat, lng: ll.lng });
          }}
        >
          <Follow value={value} />
          {value && (
            <AdvancedMarker
              position={value}
              draggable
              title="Drag to adjust the spot"
              onDragEnd={(e) => {
                if (e.latLng) onChange({ lat: e.latLng.lat(), lng: e.latLng.lng() });
              }}
            >
              <span
                aria-hidden
                className="block size-6 rounded-full border-2 border-background bg-primary ring-[3px] ring-accent shadow-[0_0_18px_rgba(255,181,71,.55)]"
              />
            </AdvancedMarker>
          )}
        </GoogleMap>
        <p className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-card/80 px-2 py-1 font-mono text-[11px] text-muted-foreground backdrop-blur-xl">
          {value
            ? `${value.lat.toFixed(5)}, ${value.lng.toFixed(5)}`
            : "Click the map to place the spot"}
        </p>
      </div>
    </APIProvider>
  );
}
