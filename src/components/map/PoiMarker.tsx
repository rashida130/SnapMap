"use client";

import { memo } from "react";
import { AdvancedMarker, AdvancedMarkerAnchorPoint } from "@vis.gl/react-google-maps";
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
  return (
    <AdvancedMarker
      position={poi.location}
      title={poi.name}
      anchorPoint={AdvancedMarkerAnchorPoint.CENTER}
      zIndex={selected ? 30 : hovered ? 20 : 10}
      onClick={() => onSelect(poi.id)}
    >
      <span
        aria-hidden
        className={cn(
          "block rounded-full border-2 border-background shadow-[0_2px_8px_rgba(0,0,0,.6)] transition-[transform,box-shadow] duration-[160ms] ease-spring",
          selected
            ? "size-6 ring-[3px] ring-accent shadow-[0_0_18px_rgba(255,181,71,.55)]"
            : "size-[18px]",
          hovered && !selected && "scale-150 ring-2 ring-white/70",
        )}
        style={{ backgroundColor: categoryMeta(poi.category).color }}
      />
    </AdvancedMarker>
  );
});
