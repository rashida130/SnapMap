"use client";

import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { listPoisInView } from "@/lib/api";
import { qk } from "@/lib/query-keys";
import type { PoiSummary } from "@/lib/types";
import { unwrap } from "@/components/poi/unwrap";
import { categoryMeta } from "@/components/poi/category";
import { Input } from "@/components/ui/input";

export function SpotSearch({ select }: { select: (spot: PoiSummary) => void }) {
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);
  const params = { bounds: { north: 90, south: -90, east: 180, west: -180 }, search };
  const spots = useQuery({
    queryKey: qk.poisInView(params),
    queryFn: async () => unwrap(await listPoisInView(params)),
  });
  return (
    <div>
      <Input aria-label="Find a spot" placeholder="Find a spot by name" value={text} onChange={e => setText(e.target.value)} />
      <div className="mt-2 max-h-44 overflow-y-auto rounded-xl border p-1">
        {spots.isPending || search !== text.trim() ? <p className="p-3">Searching…</p>
          : spots.isError ? <button type="button" onClick={() => spots.refetch()}>Search failed. Retry</button>
          : !spots.data.length ? <p className="p-3">No matches. Try another name or create a spot.</p>
          : spots.data.map(spot => (
            <button type="button" key={spot.id} className="block w-full rounded-lg p-2 text-left hover:bg-muted" onClick={() => select(spot)}>
              <strong>{spot.name}</strong>
              <span className="block text-xs text-muted-foreground">{categoryMeta(spot.category).label} · {spot.location.lat.toFixed(4)}, {spot.location.lng.toFixed(4)}</span>
            </button>
          ))}
      </div>
    </div>
  );
}
