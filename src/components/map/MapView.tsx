"use client";

import { useEffect, useRef, useState } from "react";
import type { Map } from "leaflet";
import { useMap, useMapEvents, Popup } from "react-leaflet";
import { LocateFixed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { USER_VIEW_ZOOM, WORLD_VIEW } from "@/lib/constants";
import { boundsFromMap } from "@/lib/geo/bounds";
import type { Bounds, LatLng, PoiSummary } from "@/lib/types";
import { BaseMap } from "./BaseMap";
import { PoiMarker } from "./PoiMarker";
import { UserDot } from "./UserDot";

type Props = {
  pois: PoiSummary[];
  selectedId: string | null;
  hoveredId: string | null;
  userLocation: LatLng | null;
  onSelect: (id: string) => void;
  onBoundsChange: (bounds: Bounds) => void;
  onAddSpot: (location: LatLng) => void;
  onReady: (map: Map) => void;
};

function Camera({ userLocation, onReady, onBoundsChange, onAddSpot }: Props) {
  const map = useMap();
  const centered = useRef(false);
  const [pin, setPin] = useState<LatLng | null>(null);
  useMapEvents({
    contextmenu: ({ latlng }) => {
      const { lat, lng } = latlng;
      if (Math.abs(lat) <= 85 && Math.abs(lng) <= 180) setPin({ lat, lng });
    },
    movestart: () => setPin(null),
  });

  useEffect(() => {
    onReady(map);
    let timer: ReturnType<typeof setTimeout>;
    function report() {
      clearTimeout(timer);
      timer = setTimeout(() => onBoundsChange(boundsFromMap(map)), 300);
    }
    report();
    map.on("moveend", report);
    return () => {
      clearTimeout(timer);
      map.off("moveend", report);
    };
  }, [map, onReady, onBoundsChange]);

  useEffect(() => {
    if (!userLocation || centered.current) return;
    centered.current = true;
    if (!new URLSearchParams(window.location.search).has("poi")) map.setView(userLocation, USER_VIEW_ZOOM);
  }, [map, userLocation]);

  return (
    <>
      {userLocation && (
        <Button className="absolute right-3 top-16 z-[1000]" size="icon" aria-label="Centre on my location"
          onClick={() => map.setView(userLocation, USER_VIEW_ZOOM)}>
          <LocateFixed />
        </Button>
      )}
      {pin && (
        <Popup position={pin} autoPan={false} eventHandlers={{ remove: () => setPin(null) }}>
          <Button onClick={() => { onAddSpot(pin); setPin(null); }}>Add a spot here</Button>
        </Popup>
      )}
    </>
  );
}

export function MapView(props: Props) {
  return (
    <BaseMap center={WORLD_VIEW.center} zoom={WORLD_VIEW.zoom}>
      <Camera {...props} />
      {props.pois.map(poi => (
        <PoiMarker key={poi.id} poi={poi} selected={poi.id === props.selectedId}
          hovered={poi.id === props.hoveredId} onSelect={props.onSelect} />
      ))}
      {props.userLocation && <UserDot position={props.userLocation} />}
    </BaseMap>
  );
}
