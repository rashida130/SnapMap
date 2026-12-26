"use client";

import { MapPin } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Glass } from "@/components/ui/glass";
import { Kicker } from "@/components/ui/kicker";
import { Spinner } from "@/components/ui/spinner";
import type { GeoStatus } from "@/lib/geo/use-geolocation";

type Props = {
  status: GeoStatus;
  onAllow: () => Promise<GeoStatus>;
  onDismiss: () => void;
};

/** Small glass explainer shown before the browser's own permission prompt. */
export function LocationPrompt({ status, onAllow, onDismiss }: Props) {
  if (status !== "idle" && status !== "requesting") return null;

  async function allow() {
    const result = await onAllow();
    if (result === "denied") {
      toast("Showing the world view", {
        description: "Allow location in your browser settings to see spots near you.",
      });
    } else if (result === "unavailable") {
      toast("Couldn't find your location", { description: "Showing the world view instead." });
    }
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(var(--browse-top)+12px)] md:left-[52%] z-30 flex justify-center px-3">
      <Glass
        role="region"
        aria-label="Location"
        className="pointer-events-auto w-full max-w-sm animate-fade-rise rounded-2xl border-border bg-white p-4 shadow-lg"
      >
        <Kicker>Your location</Kicker>
        <p className="mt-2 text-sm font-medium">Open the map where you are</p>
        <p className="mt-1 text-sm text-muted-foreground">
          We use it to centre the map and list the closest spots first. Your location is used to calculate distances.
        </p>
        <div className="mt-3 flex gap-2">
          <Button size="sm" onClick={allow} disabled={status === "requesting"}>
            {status === "requesting" ? <Spinner /> : <MapPin />}
            Use my location
          </Button>
          <Button size="sm" variant="ghost" onClick={onDismiss} disabled={status === "requesting"}>
            Not now
          </Button>
        </div>
      </Glass>
    </div>
  );
}
