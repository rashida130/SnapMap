"use client";

import { Plus } from "lucide-react";
import { MAX_POIS_IN_VIEW } from "@/lib/constants";
import type { PoiSummary } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Glass } from "@/components/ui/glass";
import { Kicker } from "@/components/ui/kicker";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { BottomSheet } from "./BottomSheet";
import { CategoryFilter } from "./CategoryFilter";
import { PoiListItem } from "./PoiListItem";
import { SearchBar } from "./SearchBar";
import { useIsMobile } from "./use-is-mobile";

export type PoiListProps = {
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

/** 380 px glass panel on desktop, draggable bottom sheet on phones. One body, two shells. */
export function PoiList(props: PoiListProps) {
  const isMobile = useIsMobile();
  const body = <PoiListBody {...props} />;

  if (isMobile) return <BottomSheet>{body}</BottomSheet>;

  return (
    <aside
      aria-label="Spots in view"
      className="fixed bottom-3 left-3 top-[4.5rem] z-30 hidden w-[380px] md:block"
    >
      <Glass className="flex h-full flex-col overflow-hidden rounded-xl shadow-2xl">{body}</Glass>
    </aside>
  );
}

function PoiListBody(p: PoiListProps) {
  const filtered = p.q !== "" || p.cat !== null;
  const count = p.pois.length >= MAX_POIS_IN_VIEW ? `${MAX_POIS_IN_VIEW}+` : String(p.pois.length);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between px-4 pt-3 md:pt-4">
        <Kicker>Nearby spots</Kicker>
        <span className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground" aria-live="polite">
          {p.isFetching && !p.isPending && <Spinner className="size-3" />}
          {p.isPending ? "…" : `${count} ${p.pois.length === 1 ? "spot" : "spots"}`}
        </span>
      </div>

      <div className="flex gap-2 px-4 pb-3 pt-3">
        <SearchBar value={p.q} onChange={p.onQChange} />
        <CategoryFilter value={p.cat} onChange={p.onCatChange} />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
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
          <ul className="space-y-0.5">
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
      </div>
    </div>
  );
}
