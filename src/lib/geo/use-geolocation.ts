"use client";

import { useCallback, useEffect, useState } from "react";
import type { LatLng } from "@/lib/types";

export type GeoStatus = "idle" | "requesting" | "granted" | "denied" | "unavailable" | "dismissed";

/**
 * Location flow: starts "idle" (show our explainer), then the browser prompt on request().
 * If the permission is already granted we skip the explainer; if already denied we skip both.
 * Needs HTTPS (localhost counts).
 */
export function useGeolocation() {
  const [status, setStatus] = useState<GeoStatus>("idle");
  const [location, setLocation] = useState<LatLng | null>(null);

  const request = useCallback(
    () =>
      new Promise<GeoStatus>((resolve) => {
        if (typeof navigator === "undefined" || !navigator.geolocation) {
          setStatus("unavailable");
          resolve("unavailable");
          return;
        }
        setStatus("requesting");
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
            setStatus("granted");
            resolve("granted");
          },
          (err) => {
            const next: GeoStatus = err.code === err.PERMISSION_DENIED ? "denied" : "unavailable";
            setStatus(next);
            resolve(next);
          },
          { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
        );
      }),
    [],
  );

  const dismiss = useCallback(() => setStatus("dismissed"), []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!navigator.geolocation) {
        if (!cancelled) setStatus("unavailable");
        return;
      }
      try {
        const perm = await navigator.permissions?.query({ name: "geolocation" });
        if (cancelled || !perm) return;
        if (perm.state === "granted") void request();
        else if (perm.state === "denied") setStatus("denied");
      } catch {
        /* Permissions API missing: keep "idle" and show our prompt. */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [request]);

  return { status, location, request, dismiss };
}
