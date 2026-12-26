"use client";

import { ReportPost } from "./ReportPost";
import { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, Pencil, X } from "lucide-react";
import { photoUrl } from "@/lib/api";
import type { Photo, Post } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { EditPostDialog } from "@/components/upload/EditPostDialog";
import { pad2 } from "@/lib/geo/format";

export type PhotoItem = { post: Post; photo: Photo; index: number };

type Props = {
  items: PhotoItem[];
  index: number;
  onIndexChange: (i: number) => void;
  onClose: () => void;
};

const SWIPE_PX = 50;

/** Full-screen viewer: arrow keys, swipe, caption, author link, edit when allowed. */
export function PhotoViewer({ items, index, onIndexChange, onClose }: Props) {
  const swipeStart = useRef<number | null>(null);
  const total = items.length;
  const i = Math.min(index, total - 1);
  const item = items[i];

  // A post can be deleted while viewing: close when nothing is left.
  useEffect(() => {
    if (total === 0) onClose();
  }, [total, onClose]);

  // Warm the next image.
  useEffect(() => {
    const next = items[i + 1];
    if (next) new Image().src = photoUrl(next.photo.path);
  }, [items, i]);

  if (!item) return null;
  const { post, photo } = item;
  const alt = post.caption?.trim() || "Photo at this spot";
  const go = (delta: number) => onIndexChange(Math.min(Math.max(i + delta, 0), total - 1));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        hideClose
        className="flex h-dvh max-h-none w-full max-w-none flex-col gap-0 rounded-none border-0 bg-black/95 p-0 [--card-foreground:white] [--muted-foreground:#ddd]"
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") go(-1);
          if (e.key === "ArrowRight") go(1);
        }}
      >
        <DialogTitle className="sr-only">Photo viewer</DialogTitle>
        <DialogDescription className="sr-only">
          Use the left and right arrow keys or swipe to move between photos.
        </DialogDescription>

        <div className="flex items-center justify-between p-3">
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            {"// "}
            {pad2(i + 1)} / {pad2(total)}
          </span>
          <DialogClose asChild>
            <Button variant="ghost" className="text-white hover:bg-white/15" size="icon" aria-label="Close viewer">
              <X />
            </Button>
          </DialogClose>
        </div>

        <div
          className="relative flex min-h-0 flex-1 touch-pan-y items-center justify-center px-2"
          onPointerDown={(e) => (swipeStart.current = e.clientX)}
          onPointerUp={(e) => {
            if (swipeStart.current === null) return;
            const dx = e.clientX - swipeStart.current;
            swipeStart.current = null;
            if (dx > SWIPE_PX) go(-1);
            else if (dx < -SWIPE_PX) go(1);
          }}
          onPointerCancel={() => (swipeStart.current = null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={photo.path}
            src={photoUrl(photo.path)}
            alt={alt}
            width={photo.width}
            height={photo.height}
            draggable={false}
            className="max-h-full max-w-full animate-fade-in select-none object-contain"
          />
          {i > 0 && (
            <Button
              variant="secondary"
              size="icon"
              aria-label="Previous photo"
              className="absolute left-3 top-1/2 -translate-y-1/2 max-md:hidden"
              onClick={() => go(-1)}
            >
              <ChevronLeft />
            </Button>
          )}
          {i < total - 1 && (
            <Button
              variant="secondary"
              size="icon"
              aria-label="Next photo"
              className="absolute right-3 top-1/2 -translate-y-1/2 max-md:hidden"
              onClick={() => go(1)}
            >
              <ChevronRight />
            </Button>
          )}
        </div>

        <div className="flex items-end justify-between gap-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="min-w-0">
            {post.caption && <p className="text-sm">{post.caption}</p>}
            <p className="mt-1 text-xs text-muted-foreground">
              by{" "}
              <a
                href={`/u/${post.author.username}`}
                onClick={onClose}
                className="text-primary underline-offset-4 hover:underline"
              >
                {post.author.displayName} @{post.author.username}
              </a>{" "}
              · {new Date(post.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
            </p>
          </div>
          {!post.canEdit && <ReportPost key={post.id} postId={post.id} />}
          {post.canEdit && (
            <EditPostDialog
              onDeleted={onClose}
              post={post}
              trigger={
                <Button variant="secondary" size="sm">
                  <Pencil />
                  Edit
                </Button>
              }
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
