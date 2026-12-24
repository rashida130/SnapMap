"use client";

import Link from "next/link";
import { Aperture, Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Glass } from "@/components/ui/glass";
import { ProfileButton } from "@/components/auth/ProfileButton";
import { useStartUpload } from "./use-start-upload";

/** Floating glass header. Other pages should add the `page-offset` class to clear it. */
export function AppHeader() {
  const startUpload = useStartUpload();

  return (
    <header className="fixed inset-x-3 top-3 z-40">
      <Glass className="flex h-12 items-center justify-between rounded-xl px-3 md:px-4">
        <Link href="/" className="flex items-center gap-2 rounded-md" aria-label="Snapmap home">
          <Aperture className="size-5 text-primary" aria-hidden />
          <span className="text-[15px] font-semibold tracking-tight">snapmap</span>
        </Link>
        <nav className="flex items-center gap-2" aria-label="Account and actions">
          <Button size="sm" onClick={() => startUpload({ mode: "choose" })}>
            <Camera />
            <span className="max-[420px]:sr-only">Add photos</span>
          </Button>
          <ProfileButton />
        </nav>
      </Glass>
    </header>
  );
}
