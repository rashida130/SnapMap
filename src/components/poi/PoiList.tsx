"use client";

import { Plus } from "lucide-react";
import { MAX_POIS_IN_VIEW } from "@/lib/constants";
import type { PoiSummary } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { CategoryFilter } from "./CategoryFilter";
import { PoiListItem } from "./PoiListItem";
import { SearchBar } from "./SearchBar";

export type PoiListProps = {
  showMap: boolean;
  pois: PoiSummary[];
  isPending: boolean;
  isFetching: boolean;
  errorMessage: string | null;
  onRetry: () => void;
  selectedId: string | null;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
  q: string;
  cat: string | null;
  onQChange: (q: string) => void;
  onCatChange: (cat: string | null) => void;
  onAddSpot: () => void;
};

export function PoiList(p: PoiListProps) {
  const filtered = p.q !== "" || p.cat !== null;
  const count = p.pois.length >= MAX_POIS_IN_VIEW ? `${MAX_POIS_IN_VIEW}+` : String(p.pois.length);

  return (
    <>
      <div className="spot-search">
        <SearchBar value={p.q} onChange={p.onQChange} />
      </div>
      <CategoryFilter value={p.cat} onChange={p.onCatChange} />
      <aside className="spot-results" data-hidden={p.showMap} aria-label="Spots in view">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h1 className="text-[clamp(1.35rem,2vw,2rem)] font-semibold tracking-tight">
            {filtered ? "Search results" : "Explore spots"}
          </h1>
          <span className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
            {p.isFetching && !p.isPending && <Spinner className="size-3" />}
            {p.isPending ? "…" : `${count} in view`}
          </span>
        </div>
        {p.errorMessage ? (
          <EmptyState
            title="Couldn't load spots"
            description={p.errorMessage}
            action={
              <Button size="sm" variant="outline" onClick={p.onRetry}>
                Try again
              </Button>
            }
          />
        ) : p.isPending ? (
          <ul className="space-y-1" aria-busy>
            {Array.from({ length: 5 }, (_, i) => (
              <li key={i} className="flex items-center gap-3 p-2">
                <Skeleton className="size-16 shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/5" />
                  <Skeleton className="h-3 w-4/5" />
                </div>
              </li>
            ))}
          </ul>
        ) : p.pois.length === 0 ? (
          <EmptyState
            title={filtered ? "No spots match" : "No spots here yet."}
            description={
              filtered ? "Try a different search or category." : "Zoom out or add the first one."
            }
            action={
              !filtered && (
                <Button size="sm" onClick={p.onAddSpot}>
                  <Plus />
                  Add a spot
                </Button>
              )
            }
          />
        ) : (
          <ul className="spot-grid" key={JSON.stringify([p.q, p.cat])}>
            {p.pois.map((poi) => (
              <PoiListItem
                key={poi.id}
                poi={poi}
                selected={poi.id === p.selectedId}
                onHover={p.onHover}
                onSelect={p.onSelect}
              />
            ))}
          </ul>
        )}
      </aside>
    </>
  );
}
