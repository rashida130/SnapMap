"use client";

import { useContext, useEffect, useMemo } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { MapContext } from "../map/MapContext";
import { Camera, Link2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { getPoi, listPoiPosts } from "@/lib/api";
import { readGallery } from "../poi/gallery";
import { useQueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/query-keys";
import { pad2 } from "@/lib/geo/format";
import type { PostWithPoi } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Kicker } from "@/components/ui/kicker";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useStartUpload } from "@/components/shell/use-start-upload";
import { EditPoiDialog } from "@/components/upload/EditPoiDialog";
import { DeletePoiButton } from "@/components/upload/DeletePoiButton";
import { categoryMeta } from "./category";
import { PhotoGrid } from "./PhotoGrid";
import { unwrap } from "./unwrap";

type Props = { poiId: string | null; onClose: () => void };

/** Spot popup, driven entirely by ?poi=<id>. Closing removes the param (via onClose). */
export function PoiDialog({ poiId, onClose }: Props) {
  return (
    <Dialog open={poiId !== null} onOpenChange={(open) => !open && onClose()}>
      {poiId && <PoiDialogBody key={poiId} poiId={poiId} onClose={onClose} />}
    </Dialog>
  );
}

function PoiDialogBody({ poiId, onClose }: { poiId: string; onClose: () => void }) {
  const map = useContext(MapContext);
  const startUpload = useStartUpload();

  const poiQuery = useQuery({
    queryKey: qk.poi(poiId),
    queryFn: async () => unwrap(await getPoi(poiId)),
  });

  const client = useQueryClient();
  const postsQuery = useInfiniteQuery({
    queryKey: qk.poiPosts(poiId),
    queryFn: ({ pageParam }) => readGallery(client, qk.poiPosts(poiId), pageParam,
      async () => unwrap(await listPoiPosts(poiId, pageParam))),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  const poi = poiQuery.data;
  const lat = poi?.location.lat;
  const lng = poi?.location.lng;

  // Fly the map to the spot (also on first load of a shared link).
  useEffect(() => {
    if (!map || lat === undefined || lng === undefined) return;
    map.setView({ lat, lng }, Math.max(map.getZoom(), 14));
  }, [map, lat, lng]);

  // Give each post its spot so PhotoGrid can write "Photo at {spot name}" alt text.
  const posts = useMemo<PostWithPoi[]>(() => {
    if (!poi) return [];
    const ref = { id: poi.id, name: poi.name, category: poi.category };
    return (postsQuery.data?.pages ?? []).flatMap((page) => page.items).map((p) => ({ ...p, poi: ref }));
  }, [poi, postsQuery.data]);

  if (poiQuery.isError) {
    return (
      <DialogContent aria-describedby={undefined}>
        <DialogTitle className="sr-only">Spot unavailable</DialogTitle>
        <EmptyState
          title="Couldn't open this spot"
          description={poiQuery.error.message}
          action={<Button onClick={onClose}>Back to the map</Button>}
        />
      </DialogContent>
    );
  }

  if (!poi) {
    return (
      <DialogContent aria-describedby={undefined}>
        <DialogTitle className="sr-only">Loading spot</DialogTitle>
        <div className="space-y-4" aria-busy>
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </DialogContent>
    );
  }

  const cat = categoryMeta(poi.category);

  return (
    <DialogContent className="max-w-3xl">
      <Kicker>Spot</Kicker>
      <DialogTitle className="mt-2 pr-8 text-2xl">{poi.name}</DialogTitle>
      <DialogDescription asChild>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-0.5 text-xs">
            <span className="size-2 rounded-full" style={{ backgroundColor: cat.color }} aria-hidden />
            {cat.label}
          </span>
          <span>
            Added by{" "}
            <a
              href={`/u/${poi.createdBy.username}`}
              className="text-primary underline-offset-4 hover:underline"
            >
              {poi.createdBy.displayName}
            </a>
          </span>
        </div>
      </DialogDescription>

      {poi.description && <p className="mt-4 max-w-prose whitespace-pre-line text-sm">{poi.description}</p>}

      <div className="mt-5 flex flex-wrap gap-2">
        <Button
          onClick={() =>
            startUpload(
              {
                mode: "existing",
                poi: { id: poi.id, name: poi.name, category: poi.category, location: poi.location },
              },
              `/?poi=${poi.id}`,
            )
          }
        >
          <Camera />
          Add photos here
        </Button>
        {poi.canEdit && (
          <EditPoiDialog
            poi={poi}
            trigger={
              <Button variant="outline">
                <Pencil />
                Edit spot
              </Button>
            }
          />
        )}
        {poi.canDelete && <DeletePoiButton poi={poi} onDeleted={onClose} />}
        <Button
          variant="ghost"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(`${window.location.origin}/?poi=${poi.id}`);
              toast("Link copied");
            } catch {
              toast("Couldn't copy the link", { description: "Copy it from the address bar instead." });
            }
          }}
        >
          <Link2 />
          Copy link
        </Button>
      </div>

      <div className="mt-8">
        <Kicker>{pad2(poi.photoCount)} photos</Kicker>
        <div className="mt-3">
          {postsQuery.isPending || (postsQuery.isFetching && !posts.length) ? (
            <div className="columns-2 gap-2 sm:columns-3" aria-busy>
              {[140, 100, 120, 160, 110, 130].map((h, i) => (
                <Skeleton key={i} className="mb-2 w-full" style={{ height: h }} />
              ))}
            </div>
          ) : postsQuery.isError ? (
            <EmptyState
              title="Couldn't load photos"
              description={postsQuery.error.message}
              action={
                <Button size="sm" variant="outline" onClick={() => void postsQuery.refetch()}>
                  Try again
                </Button>
              }
            />
          ) : posts.length === 0 ? (
            <EmptyState title="No photos yet" description="Be the first to add one." />
          ) : (
            <PhotoGrid posts={posts} />
          )}

          {postsQuery.hasNextPage && (
            <div className="mt-4 flex justify-center">
              <Button
                variant="outline"
                onClick={() => void postsQuery.fetchNextPage()}
                disabled={postsQuery.isFetchingNextPage}
              >
                {postsQuery.isFetchingNextPage && <Spinner />}
                Load more
              </Button>
            </div>
          )}
        </div>
      </div>
    </DialogContent>
  );
}
