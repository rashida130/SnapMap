"use client";

import { useMemo, useState } from "react";
import { photoUrl } from "@/lib/api";
import type { Post, PostWithPoi } from "@/lib/types";
import { PhotoViewer, type PhotoItem } from "./PhotoViewer";

type Props = {
  posts: Post[];
  /** Called with the post and the photo's index inside that post. If omitted, the grid opens its own viewer. */
  onPhotoClick?: (post: Post, index: number) => void;
  showPoiName?: boolean;
};

const poiOf = (post: Post) => ("poi" in post ? (post as PostWithPoi).poi : null);

export function altFor(post: Post) {
  const poi = poiOf(post);
  return post.caption?.trim() || (poi ? `Photo at ${poi.name}` : "Photo at this spot");
}

/** Responsive masonry of every photo in the given posts. Aspect ratios are reserved from width/height. */
export function PhotoGrid({ posts, onPhotoClick, showPoiName = false }: Props) {
  const items = useMemo<PhotoItem[]>(
    () => posts.flatMap((post) => post.photos.map((photo, index) => ({ post, photo, index }))),
    [posts],
  );
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  return (
    <>
      <ul className="columns-2 gap-2 sm:columns-3 [&>li]:mb-2 [&>li]:break-inside-avoid">
        {items.map((item, i) => {
          const poi = poiOf(item.post);
          return (
            <li key={item.photo.path}>
              <button
                type="button"
                aria-label={`Open photo: ${altFor(item.post)}`}
                onClick={() => (onPhotoClick ? onPhotoClick(item.post, item.index) : setViewerIndex(i))}
                className="group relative block w-full overflow-hidden rounded-lg bg-white/5"
                style={{ aspectRatio: `${item.photo.width} / ${item.photo.height}` }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoUrl(item.photo.path)}
                  alt={altFor(item.post)}
                  width={item.photo.width}
                  height={item.photo.height}
                  loading="lazy"
                  decoding="async"
                  className="size-full object-cover transition-transform duration-[450ms] ease-glide group-hover:scale-[1.03]"
                />
                {showPoiName && poi && (
                  <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-6 text-left text-xs text-white">
                    {poi.name}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      {!onPhotoClick && viewerIndex !== null && (
        <PhotoViewer
          items={items}
          index={viewerIndex}
          onIndexChange={setViewerIndex}
          onClose={() => setViewerIndex(null)}
        />
      )}
    </>
  );
}
