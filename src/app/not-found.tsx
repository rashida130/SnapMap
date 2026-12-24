import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function NotFound() {
  return (
    <div className="page-offset flex min-h-dvh items-center justify-center p-6">
      <EmptyState
        title="Page not found"
        description="That link doesn't lead anywhere. Head back to the map."
        action={
          <Button asChild>
            <Link href="/">Open the map</Link>
          </Button>
        }
      />
    </div>
  );
}
