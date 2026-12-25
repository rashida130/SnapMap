"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

const COLLAPSED = 96;

function subscribe(cb: () => void) {
  window.addEventListener("resize", cb);
  return () => window.removeEventListener("resize", cb);
}
const useViewportHeight = () =>
  useSyncExternalStore(subscribe, () => window.innerHeight, () => 0);

/**
 * Draggable bottom sheet with three snap points (peek / half / full).
 * Drag the handle, tap it to cycle, or use Arrow Up/Down on it.
 */
export function BottomSheet({ children }: { children: React.ReactNode }) {
  const vh = useViewportHeight();
  const [snap, setSnap] = useState(1);
  const [dragH, setDragH] = useState<number | null>(null);
  const drag = useRef<{ startY: number; startH: number; h: number } | null>(null);

  const heights = [COLLAPSED, Math.round(vh * 0.5), vh - 88];
  const height = dragH ?? heights[snap];

  const nearest = (h: number) =>
    heights.reduce((best, v, i) => (Math.abs(v - h) < Math.abs(heights[best] - h) ? i : best), 0);

  return (
    <section
      aria-label="Spots in view"
      className={cn(
        "fixed inset-x-0 bottom-0 z-30 flex flex-col overflow-hidden rounded-t-2xl border border-b-0 border-white/10 bg-card/80 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_32px_rgba(0,0,0,.45)] backdrop-blur-xl",
        dragH === null && "transition-[height] duration-[450ms] ease-glide",
      )}
      style={{ height: vh ? height : undefined }}
    >
      <button
        type="button"
        aria-label="Resize spot list"
        className="flex h-6 w-full shrink-0 touch-none items-center justify-center"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { startY: e.clientY, startH: heights[snap], h: heights[snap] };
          setDragH(heights[snap]);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          d.h = Math.min(Math.max(d.startH + (d.startY - e.clientY), heights[0]), heights[2]);
          setDragH(d.h);
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          drag.current = null;
          setDragH(null);
          if (!d) return;
          if (Math.abs(e.clientY - d.startY) < 4) setSnap((s) => (s + 1) % 3);
          else setSnap(nearest(d.h));
        }}
        onPointerCancel={() => {
          drag.current = null;
          setDragH(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp") setSnap((s) => Math.min(2, s + 1));
          if (e.key === "ArrowDown") setSnap((s) => Math.max(0, s - 1));
        }}
      >
        <span className="h-1 w-10 rounded-full bg-white/25" />
      </button>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </section>
  );
}
