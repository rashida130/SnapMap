"use client";

import { Camera, MountainSnow } from "lucide-react";
import { photoUrl } from "@/lib/api";
import { formatDistance } from "@/lib/geo/format";
import type { PoiSummary } from "@/lib/types";
import { useState } from "react";
import { categoryMeta } from "./category";

type Props = {
  poi: PoiSummary;
  selected: boolean;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
};

export function PoiListItem({ poi, selected, onHover, onSelect }: Props) {
  const [broken, setBroken] = useState<string | null>(null);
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
        className="group block w-full rounded-2xl text-left"
      >
        <span className="relative grid aspect-[1.39] w-full place-items-center overflow-hidden rounded-2xl bg-muted">
          {poi.coverPhotoPath && broken !== poi.coverPhotoPath ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photoUrl(poi.coverPhotoPath)} alt="" loading="lazy"
              onError={() => setBroken(poi.coverPhotoPath)}
              className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-105" />
          ) : <span className="grid size-full place-items-center" style={{background: `linear-gradient(145deg, ${cat.color}22, ${cat.color}77)`}}><MountainSnow className="size-12 text-foreground/50" strokeWidth={1.2} aria-label="Photo unavailable" /></span>}
          <span className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full bg-black/65 px-2.5 py-1 text-xs font-medium text-white">
            <Camera size={14} /><span className="sr-only">Photos: </span>{poi.photoCount}
          </span>
        </span>
        <span className="mt-3 block truncate font-semibold tracking-tight">{poi.name}</span>
        <span className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
          <span className="size-2 rounded-full" style={{ backgroundColor: cat.color }} />
          {cat.label}
          {poi.distanceM !== null && <span>· {formatDistance(poi.distanceM)}</span>}
        </span>
      </button>
    </li>
  );
}
