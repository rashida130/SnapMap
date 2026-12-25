"use client";

import { Suspense, useCallback, useMemo, useState } from "react";
import { List, Map as MapIcon } from "lucide-react";
import dynamic from "next/dynamic";
import type { Map } from "leaflet";
import { MapContext } from "./MapContext";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { listPoisInView } from "@/lib/api";
import { qk } from "@/lib/query-keys";
import { round, sameBounds } from "@/lib/geo/bounds";
import { useGeolocation } from "@/lib/geo/use-geolocation";
import type { Bounds } from "@/lib/types";
import { Spinner } from "@/components/ui/spinner";
import { PoiList } from "@/components/poi/PoiList";
import { PoiDialog } from "@/components/poi/PoiDialog";
import { unwrap } from "@/components/poi/unwrap";
import { useStartUpload } from "@/components/shell/use-start-upload";
import { LocationPrompt } from "./LocationPrompt";
import { useMapParams } from "./use-map-params";

const MapView = dynamic(() => import("./MapView").then(m => m.MapView), { ssr: false });

export function MapPage() {
  // useSearchParams needs a Suspense boundary.
  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 grid place-items-center">
          <Spinner className="size-6" />
        </div>
      }
    >
      <MapPageInner />
    </Suspense>
  );
}

function MapPageInner() {
  const [showMap, setShowMap] = useState(false);
  const params = useMapParams();
  const geo = useGeolocation();
  const startUpload = useStartUpload();
  const [map, setMap] = useState<Map | null>(null);
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  // Rounded so the query key doesn't change for a few metres of GPS drift.
  const userLocation = useMemo(
    () => (geo.location ? { lat: round(geo.location.lat, 3), lng: round(geo.location.lng, 3) } : undefined),
    [geo.location],
  );

  const view = useQuery({
    queryKey: qk.poisInView({
      bounds,
      search: params.q || null,
      category: params.cat,
      user: userLocation ?? null,
    }),
    queryFn: async () => {
      if (!bounds) return [];
      return unwrap(
        await listPoisInView({
          bounds,
          search: params.q || undefined,
          category: params.cat ?? undefined,
          userLocation,
        }),
      );
    },
    enabled: bounds !== null,
    placeholderData: keepPreviousData, // pins don't flash while the next area loads
  });

  const handleBounds = useCallback(
    (next: Bounds) => setBounds((prev) => (sameBounds(prev, next) ? prev : next)),
    [],
  );

  const pois = view.data ?? [];

  return (
    <MapContext.Provider value={map}>
      <div className="explore-map" data-active={showMap}>
        <MapView
          onReady={setMap}
          pois={pois}
          selectedId={params.poiId}
          hoveredId={hoveredId}
          userLocation={geo.location}
          onSelect={params.setPoi}
          onBoundsChange={handleBounds}
          onAddSpot={(location) => startUpload({ mode: "new", location })}
        />
      </div>

      <button className="fixed bottom-16 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full bg-foreground px-5 py-3 text-sm font-semibold text-white shadow-lg md:hidden"
        onClick={() => setShowMap(!showMap)}>
        {showMap ? <><List size={17}/> Show list</> : <><MapIcon size={17}/> Show map</>}
      </button>
      <PoiList
        showMap={showMap}
        pois={pois}
        isPending={view.isPending}
        isFetching={view.isFetching}
        errorMessage={view.isError ? view.error.message : null}
        onRetry={() => void view.refetch()}
        selectedId={params.poiId}
        onHover={setHoveredId}
        onSelect={params.setPoi}
        q={params.q}
        cat={params.cat}
        onQChange={params.setQ}
        onCatChange={params.setCat}
        onAddSpot={() => startUpload({ mode: "new" })}
      />

      <PoiDialog poiId={params.poiId} onClose={() => params.setPoi(null)} />

      <LocationPrompt status={geo.status} onAllow={geo.request} onDismiss={geo.dismiss} />
    </MapContext.Provider>
  );
}
