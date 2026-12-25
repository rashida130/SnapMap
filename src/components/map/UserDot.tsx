"use client";

import { AdvancedMarker, AdvancedMarkerAnchorPoint } from "@vis.gl/react-google-maps";
import type { LatLng } from "@/lib/types";

/** Pulsing amber "you" dot (the live-dot use of the accent colour). */
export function UserDot({ position }: { position: LatLng }) {
  return (
    <AdvancedMarker
      position={position}
      title="Your location"
      clickable={false}
      zIndex={1}
      anchorPoint={AdvancedMarkerAnchorPoint.CENTER}
    >
      <span className="relative flex size-4 items-center justify-center" aria-hidden>
        <span className="absolute inset-0 animate-pulse-ring rounded-full bg-accent" />
        <span className="relative size-4 rounded-full border-2 border-background bg-accent" />
      </span>
    </AdvancedMarker>
  );
}
