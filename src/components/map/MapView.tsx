"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Map as GoogleMap, useMap, type MapEvent } from "@vis.gl/react-google-maps";
import { LocateFixed, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Glass } from "@/components/ui/glass";
import { USER_VIEW_ZOOM, WORLD_VIEW } from "@/lib/constants";
import { boundsFromMap, pixelToLatLng } from "@/lib/geo/bounds";
import type { Bounds, LatLng, PoiSummary } from "@/lib/types";
import { PoiMarker } from "./PoiMarker";
import { UserDot } from "./UserDot";

// "DEMO_MAP_ID" lets Advanced Markers work in dev until the real dark Map ID exists.
const MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAP_ID ?? "DEMO_MAP_ID";
const IDLE_DEBOUNCE_MS = 300;
const LONG_PRESS_MS = 600;

type Props = {
  pois: PoiSummary[];
  selectedId: string | null;
  hoveredId: string | null;
  userLocation: LatLng | null;
  onSelect: (id: string) => void;
  onBoundsChange: (bounds: Bounds) => void;
  onAddSpot: (location: LatLng) => void;
};

type Chip = { location: LatLng; x: number; y: number };
type Press = { timer: number; startX: number; startY: number };

const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max);

/** Centres on the user once, unless the page was opened on a shared ?poi= link. */
function CameraController({ userLocation }: { userLocation: LatLng | null }) {
  const map = useMap();
  const done = useRef(false);
  useEffect(() => {
    if (!map || !userLocation || done.current) return;
    done.current = true;
    if (new URLSearchParams(window.location.search).has("poi")) return;
    map.moveCamera({ center: userLocation, zoom: USER_VIEW_ZOOM });
  }, [map, userLocation]);
  return null;
}

export function MapView({
  pois,
  selectedId,
  hoveredId,
  userLocation,
  onSelect,
  onBoundsChange,
  onAddSpot,
}: Props) {
  const map = useMap();
  const wrapRef = useRef<HTMLDivElement>(null);
  const idleTimer = useRef<number | undefined>(undefined);
  const press = useRef<Press | null>(null);
  const chipShownAt = useRef(0);
  const [chip, setChip] = useState<Chip | null>(null);

  useEffect(() => () => window.clearTimeout(idleTimer.current), []);

  // Escape dismisses the "Add a spot here" chip.
  useEffect(() => {
    if (!chip) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setChip(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chip]);

  // Query on idle (after movement stops), debounced, so we never refetch per frame.
  const handleIdle = useCallback(
    (e: MapEvent) => {
      window.clearTimeout(idleTimer.current);
      idleTimer.current = window.setTimeout(() => {
        const b = boundsFromMap(e.map);
        if (b) onBoundsChange(b);
      }, IDLE_DEBOUNCE_MS);
    },
    [onBoundsChange],
  );

  const showChip = useCallback((location: LatLng, clientX: number, clientY: number) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    chipShownAt.current = Date.now();
    setChip({
      location,
      x: clamp(clientX - rect.left, 90, rect.width - 90),
      y: clamp(clientY - rect.top, 64, rect.height - 24),
    });
  }, []);

  // Dismiss on tap/drag, but ignore the click that can trail a touch long-press.
  const hideChip = useCallback(() => {
    if (Date.now() - chipShownAt.current > 500) setChip(null);
  }, []);

  // Touch long-press (desktop uses the map's contextmenu event below).
  const cancelPress = () => {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
  };
  const onPointerDownCapture = (e: React.PointerEvent) => {
    cancelPress();
    if (e.pointerType !== "touch" || !e.isPrimary || !map) return;
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const { clientX, clientY } = e;
    press.current = {
      startX: clientX,
      startY: clientY,
      timer: window.setTimeout(() => {
        press.current = null;
        const ll = pixelToLatLng(map, clientX - rect.left, clientY - rect.top);
        if (ll) showChip(ll, clientX, clientY);
      }, LONG_PRESS_MS),
    };
  };
  const onPointerMoveCapture = (e: React.PointerEvent) => {
    const p = press.current;
    if (p && Math.hypot(e.clientX - p.startX, e.clientY - p.startY) > 10) cancelPress();
  };

  return (
    <div
      ref={wrapRef}
      className="absolute inset-0"
      onContextMenu={(e) => e.preventDefault()}
      onPointerDownCapture={onPointerDownCapture}
      onPointerMoveCapture={onPointerMoveCapture}
      onPointerUpCapture={cancelPress}
      onPointerCancelCapture={cancelPress}
    >
      <GoogleMap
        mapId={MAP_ID}
        defaultCenter={WORLD_VIEW.center}
        defaultZoom={WORLD_VIEW.zoom}
        minZoom={2}
        gestureHandling="greedy"
        disableDefaultUI
        clickableIcons={false}
        onIdle={handleIdle}
        onClick={hideChip}
        onDragstart={hideChip}
        onZoomChanged={hideChip}
        onContextmenu={(e) => {
          const ll = e.detail.latLng;
          const dom = e.detail.domEvent;
          if (!ll || !(dom instanceof MouseEvent)) return;
          showChip({ lat: ll.lat, lng: ll.lng }, dom.clientX, dom.clientY);
        }}
      >
        <CameraController userLocation={userLocation} />
        {pois.map((poi) => (
          <PoiMarker
            key={poi.id}
            poi={poi}
            selected={poi.id === selectedId}
            hovered={poi.id === hoveredId}
            onSelect={onSelect}
          />
        ))}
        {userLocation && <UserDot position={userLocation} />}
      </GoogleMap>

      {userLocation && (
        <Glass className="absolute right-3 top-[4.5rem] z-10 rounded-lg">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Centre on my location"
            onClick={() => {
              map?.panTo(userLocation);
              map?.setZoom(USER_VIEW_ZOOM);
            }}
          >
            <LocateFixed />
          </Button>
        </Glass>
      )}

      {chip && (
        <div
          className="absolute z-20 -translate-x-1/2 -translate-y-full pb-2"
          style={{ left: chip.x, top: chip.y }}
        >
          <Button
            className="animate-fade-rise shadow-xl"
            onClick={() => {
              onAddSpot(chip.location);
              setChip(null);
            }}
          >
            <MapPin />
            Add a spot here
          </Button>
        </div>
      )}
    </div>
  );
}
