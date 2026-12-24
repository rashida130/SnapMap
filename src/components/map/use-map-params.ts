"use client";

import { useCallback, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { isCategory } from "@/components/poi/category";

/** URL is the state for the selected spot (poi), search (q) and category (cat). */
export function useMapParams() {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const poiId = sp.get("poi");
  const q = sp.get("q") ?? "";
  const catRaw = sp.get("cat");
  const cat = isCategory(catRaw) ? catRaw : null;

  const update = useCallback(
    (patch: Record<string, string | null>) => {
      // Read the live URL so two updates in one tick don't overwrite each other.
      const next = new URLSearchParams(window.location.search);
      for (const [key, value] of Object.entries(patch)) {
        if (value === null || value === "") next.delete(key);
        else next.set(key, value);
      }
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname],
  );

  return useMemo(
    () => ({
      poiId,
      q,
      cat,
      setPoi: (id: string | null) => update({ poi: id }),
      setQ: (value: string) => update({ q: value.trim() || null }),
      setCat: (value: string | null) => update({ cat: value }),
    }),
    [poiId, q, cat, update],
  );
}
