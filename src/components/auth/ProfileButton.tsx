"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { Avatar } from "@/components/profile/Avatar";
import { signOut } from "@/lib/api";
import { useCurrentUser } from "@/lib/hooks/use-current-user";
import { qk } from "@/lib/query-keys";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetTrigger, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";

export function ProfileButton() {
  const { user, isLoading } = useCurrentUser();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function logout() {
    setBusy(true);
    setError("");
    try {
      const result = await signOut();
      if (!result.ok) return setError(result.error.message);
      await client.cancelQueries({ queryKey: qk.me() });
      client.setQueryData(qk.me(), null);
      window.location.replace("/");
    } catch {
      setError("Couldn't sign out. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (isLoading) return <span className="size-10 animate-pulse rounded-full bg-muted" />;
  if (!user) return <a className="text-sm font-semibold hover:underline" href="/login">Sign in</a>;

  return (
    <Sheet>
      <SheetTrigger aria-label="Open account" className="grid size-10 place-items-center overflow-hidden rounded-full bg-foreground font-semibold text-white">
        <Avatar user={user} />
      </SheetTrigger>
      <SheetContent className="bg-white p-8">
        <SheetTitle className="mt-8 break-words text-2xl">{user.displayName}</SheetTitle>
        <SheetDescription>@{user.username}</SheetDescription>
        {user.bio && <p className="mt-4 break-words">{user.bio}</p>}
        <SheetClose asChild>
          <a className="mt-4 rounded-full bg-primary px-5 py-3 text-center font-semibold text-white" href={`/u/${user.username}`}>View profile</a>
        </SheetClose>
        <SheetClose asChild>
          <a className="rounded-full border px-5 py-3 text-center font-semibold" href="/profile/edit">Edit profile</a>
        </SheetClose>
        {error && <p role="alert" className="mt-4 text-destructive">{error}</p>}
        <Button className="mt-8 rounded-full" onClick={logout} disabled={busy}>
          <LogOut />{busy ? "Signing out…" : "Sign out"}
        </Button>
      </SheetContent>
    </Sheet>
  );
}
