"use client";

import Link from "next/link";
import { Aperture, Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProfileButton } from "@/components/auth/ProfileButton";
import { useStartUpload } from "./use-start-upload";

/** Floating glass header. Other pages should add the `page-offset` class to clear it. */
export function AppHeader() {
  const startUpload = useStartUpload();

  return (
    <header className="fixed inset-x-0 top-0 z-40 bg-white">
      <div className="flex h-16 items-center justify-between px-4 md:h-20 md:px-[3vw]">
        <Link href="/" className="flex items-center gap-2 rounded-md" aria-label="Snapmap home">
          <Aperture className="size-8 text-primary" aria-hidden />
          <span className="text-2xl font-bold tracking-[-0.055em] text-primary">snapmap</span>
        </Link>
        <nav className="flex items-center gap-4 md:gap-6" aria-label="Account and actions">
          <Button className="rounded-full font-semibold h-10 px-4" onClick={() => startUpload({ mode: "choose" })}>
            <Camera />
            <span className="max-[420px]:sr-only">Add photos</span>
          </Button>
          <ProfileButton />
        </nav>
      </div>
    </header>
  );
}
