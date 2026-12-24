"use client";

import { Suspense, useCallback, useMemo, useState } from "react";
import { APIProvider } from "@vis.gl/react-google-maps";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { listPoisInView } from "@/lib/api";
import { qk } from "@/lib/query-keys";
import { round, sameBounds } from "@/lib/geo/bounds";
import { useGeolocation } from "@/lib/geo/use-geolocation";
import type { Bounds } from "@/lib/types";
import { EmptyState } from "@/components/ui/empty-state";
import { Spinner } from "@/components/ui/spinner";
import { PoiList } from "@/components/poi/PoiList";
import { PoiDialog } from "@/components/poi/PoiDialog";
import { unwrap } from "@/components/poi/unwrap";
import { useStartUpload } from "@/components/shell/use-start-upload";
import { LocationPrompt } from "./LocationPrompt";
import { MapView } from "./MapView";
import { useMapParams } from "./use-map-params";

const API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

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
  const params = useMapParams();
  const geo = useGeolocation();
  const startUpload = useStartUpload();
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

  if (!API_KEY) {
    return (
      <div className="fixed inset-0 grid place-items-center">
        <EmptyState
          title="The map isn't set up yet"
          description="Add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to .env.local and restart."
        />
      </div>
    );
  }

  const pois = view.data ?? [];

  return (
    <APIProvider apiKey={API_KEY}>
      <div className="fixed inset-0">
        <MapView
          pois={pois}
          selectedId={params.poiId}
          hoveredId={hoveredId}
          userLocation={geo.location}
          onSelect={params.setPoi}
          onBoundsChange={handleBounds}
          onAddSpot={(location) => startUpload({ mode: "new", location })}
        />
      </div>

      <PoiList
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
    </APIProvider>
  );
}
