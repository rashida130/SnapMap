"use client";

// TEMPORARY placeholder from the Day 1 skeleton (P1). Amani (P2) owns this file and
// replaces it with the map page. Until then it shows that the data layer works,
// which is handy for checking the Coolify deployment on Day 2.
import { useEffect, useState } from "react";
import { listPoisInView } from "@/lib/api";

type Status = { state: "loading" } | { state: "ok"; count: number } | { state: "error"; message: string };

export default function Home() {
  const [status, setStatus] = useState<Status>({ state: "loading" });

  useEffect(() => {
    listPoisInView({ bounds: { north: 85, south: -85, east: 180, west: -180 } }).then((res) =>
      setStatus(res.ok ? { state: "ok", count: res.data.length } : { state: "error", message: res.error.message }),
    );
  }, []);

  const mode = process.env.NEXT_PUBLIC_USE_MOCKS === "true" ? "mock data" : "Supabase";

  return (
    <main className="flex min-h-full flex-1 flex-col items-center justify-center gap-3 p-8 text-center font-mono">
      <p className="text-xs uppercase tracking-[.14em] opacity-60">{"// snapmap"}</p>
      <h1 className="text-2xl font-semibold">Snapmap is under construction</h1>
      <p className="text-sm opacity-70">
        Data layer: {mode} ·{" "}
        {status.state === "loading" && "loading spots…"}
        {status.state === "ok" && `${status.count} spots found`}
        {status.state === "error" && `error: ${status.message}`}
      </p>
    </main>
  );
}
