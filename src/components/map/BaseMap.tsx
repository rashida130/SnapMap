"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { MapContainer, TileLayer, useMap, AttributionControl, ZoomControl } from "react-leaflet";
import type { TileEvent, TileLayer as LeafletTiles } from "leaflet";
import type { LatLng } from "@/lib/types";

function Layers() {
  const map = useMap();
  const layer = useRef<LeafletTiles>(null);
  const [warning, setWarning] = useState("");

  useEffect(() => {
    const tiles = layer.current;
    if (!tiles) return;

    // Leaflet retains tiles outside the viewport and from previous zoom levels.
    const results = new Map<HTMLElement, { coords: TileEvent["coords"]; failed: boolean }>();
    function record({ tile, coords, type }: TileEvent) {
      results.set(tile, { coords, failed: type === "tileerror" });
    }
    function forget({ tile }: TileEvent) {
      results.delete(tile);
    }
    function summarize() {
      if (!tiles || tiles.isLoading()) return;
      const bounds = map.getPixelBounds();
      const size = tiles.getTileSize();
      let visible = 0;
      let failures = 0;
      for (const { coords, failed } of results.values()) {
        if (coords.z !== map.getZoom()) continue;
        const corner = coords.scaleBy(size);
        if (!bounds.min || !bounds.max ||
            corner.x >= bounds.max.x || corner.y >= bounds.max.y ||
            corner.x + size.x <= bounds.min.x || corner.y + size.y <= bounds.min.y) continue;
        visible++;
        if (failed) failures++;
      }
      setWarning(!failures ? "" : failures === visible ? "Map tiles unavailable" : "Some map tiles unavailable");
    }

    const handlers = { tileload: record, tileerror: record, tileunload: forget, load: summarize };
    tiles.on(handlers);
    map.on("moveend", summarize);
    return () => {
      tiles.off(handlers);
      map.off("moveend", summarize);
    };
  }, [map]);

  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return (
    <>
      <AttributionControl position="topright" prefix={false} />
      <ZoomControl position="topleft" />
      <TileLayer ref={layer} url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        noWrap maxZoom={19}
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
      />
      {warning && <div role="status" className="absolute right-2 top-7 z-[1000] rounded bg-black/85 px-2 py-1 text-white">{warning}</div>}
    </>
  );
}

export function BaseMap({ center, zoom, children }: { center: LatLng; zoom: number; children: ReactNode }) {
  return (
    <MapContainer center={center} zoom={zoom} minZoom={2} maxZoom={19}
      maxBounds={[[-85, -180], [85, 180]]} maxBoundsViscosity={1}
      attributionControl={false} zoomControl={false}
      className="isolate h-full w-full">
      <Layers />
      {children}
    </MapContainer>
  );
}
