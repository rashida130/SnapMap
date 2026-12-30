"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { useCurrentUser } from "@/lib/hooks/use-current-user";
import { useUiStore } from "@/lib/ui-store";

type UploadIntent = Parameters<ReturnType<typeof useUiStore.getState>["openUpload"]>[0];


export function useStartUpload() {
  const { user, isLoading } = useCurrentUser();
  const router = useRouter();
  const openUpload = useUiStore((s) => s.openUpload);

  return useCallback(
    (intent: UploadIntent, next = "/") => {
      if (isLoading) return;
      if (!user) {
        router.push(`/login?next=${encodeURIComponent(next)}`);
        return;
      }
      openUpload(intent);
    },
    [isLoading, user, router, openUpload],
  );
}
