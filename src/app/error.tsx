"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="page-offset flex min-h-dvh items-center justify-center p-6">
      <EmptyState
        title="Something went wrong"
        description="This page hit an error. Try again, or reload if it keeps happening."
        action={<Button onClick={reset}>Try again</Button>}
      />
    </div>
  );
}
