"use client";

import { memo } from "react";
import { divIcon } from "leaflet";
import { Marker, Tooltip } from "react-leaflet";
import type { PoiSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = {
  poi: PoiSummary;
  selected: boolean;
  hovered: boolean;
  onSelect: (id: string) => void;
};

const camera = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 6h4l2-3h6l2 3h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="4"/></svg>';

export const PoiMarker = memo(function PoiMarker({ poi, selected, hovered, onSelect }: Props) {
  const icon = divIcon({
    iconSize: [36, 36],
    className: cn("snap-pin", (selected || hovered) && "active"),
    html: camera,
  });
  return (
    <Marker position={poi.location} icon={icon} title={poi.name}
      zIndexOffset={selected || hovered ? 1000 : 0}
      eventHandlers={{ click: () => onSelect(poi.id) }}>
      <Tooltip direction="top" offset={[0, -18]}>{poi.name}</Tooltip>
    </Marker>
  );
});
