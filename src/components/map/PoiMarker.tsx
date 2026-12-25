"use client";

import { memo } from "react";
import { divIcon } from "leaflet";
import { Marker } from "react-leaflet";
import type { PoiSummary } from "@/lib/types";
import { categoryMeta } from "@/components/poi/category";
import { cn } from "@/lib/utils";

type Props = {
  poi: PoiSummary;
  selected: boolean;
  hovered: boolean;
  onSelect: (id: string) => void;
};

/** Round pin in the category colour. Selected = amber ring; hovered (from the list) = enlarged. */
export const PoiMarker = memo(function PoiMarker({ poi, selected, hovered, onSelect }: Props) {
  const size = selected ? 24 : 18;
  const icon = divIcon({
    iconSize: [size, size],
    className: cn("rounded-full border-2 border-background shadow-lg",
      selected && "ring-[3px] ring-accent",
      hovered && !selected && "ring-4 ring-white/70"),
    html: `<span class="block size-full rounded-full" style="background-color:${categoryMeta(poi.category).color}"></span>`,
  });
  return <Marker position={poi.location} icon={icon} title={poi.name}
    zIndexOffset={selected ? 1000 : hovered ? 500 : 0}
    eventHandlers={{ click: () => onSelect(poi.id) }} />;
});
