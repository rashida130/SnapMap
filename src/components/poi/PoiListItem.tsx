"use client";

import { Camera, ImageOff } from "lucide-react";
import { photoUrl } from "@/lib/api";
import { formatDistance } from "@/lib/geo/format";
import type { PoiSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { categoryMeta } from "./category";

type Props = {
  poi: PoiSummary;
  selected: boolean;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
};

export function PoiListItem({ poi, selected, onHover, onSelect }: Props) {
  const cat = categoryMeta(poi.category);
  return (
    <li>
      <button
        type="button"
        aria-current={selected || undefined}
        onClick={() => onSelect(poi.id)}
        onPointerEnter={() => onHover(poi.id)}
        onPointerLeave={() => onHover(null)}
        onFocus={() => onHover(poi.id)}
        onBlur={() => onHover(null)}
        className={cn(
          "flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors duration-[160ms] hover:bg-white/10",
          selected && "bg-white/10",
        )}
      >
        <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-md bg-white/5">
          {poi.coverPhotoPath ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photoUrl(poi.coverPhotoPath)}
              alt={`Photo at ${poi.name}`}
              loading="lazy"
              decoding="async"
              className="size-full object-cover"
            />
          ) : (
            <ImageOff className="size-5 text-muted-foreground" aria-hidden />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{poi.name}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-2 py-0.5">
              <span className="size-2 rounded-full" style={{ backgroundColor: cat.color }} aria-hidden />
              {cat.label}
            </span>
            <span className="inline-flex items-center gap-1">
              <Camera className="size-3.5" aria-hidden />
              <span className="sr-only">Photos: </span>
              {poi.photoCount}
            </span>
            {poi.distanceM !== null && <span>{formatDistance(poi.distanceM)}</span>}
          </span>
        </span>
      </button>
    </li>
  );
}
