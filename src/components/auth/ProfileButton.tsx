"use client";

import Link from "next/link";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { photoUrl, signOut } from "@/lib/api";
import { useCurrentUser } from "@/lib/hooks/use-current-user";
import { qk } from "@/lib/query-keys";
import { Button } from "@/components/ui/button";
import { Sheet, SheetTrigger, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";

export function ProfileButton() {
  const { user, isLoading } = useCurrentUser();
  const router = useRouter();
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
      router.replace("/");
      router.refresh();
    } catch {
      setError("Couldn't sign out. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (isLoading) return <span className="size-10 animate-pulse rounded-full bg-muted" />;
  if (!user) return <Link className="text-sm font-semibold hover:underline" href="/login">Sign in</Link>;

  return (
    <Sheet>
      <SheetTrigger aria-label="Open account" className="grid size-10 place-items-center overflow-hidden rounded-full bg-foreground font-semibold text-white">
        {user.avatarPath ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="size-full object-cover" src={photoUrl(user.avatarPath, "avatars")} alt="" />
        ) : user.displayName.charAt(0).toUpperCase()}
      </SheetTrigger>
      <SheetContent className="bg-white p-8">
        <SheetTitle className="mt-8 break-words text-2xl">{user.displayName}</SheetTitle>
        <SheetDescription>@{user.username}</SheetDescription>
        {user.bio && <p className="mt-4 break-words">{user.bio}</p>}
        {error && <p role="alert" className="mt-4 text-destructive">{error}</p>}
        <Button className="mt-8 rounded-full" onClick={logout} disabled={busy}>
          <LogOut />{busy ? "Signing out…" : "Sign out"}
        </Button>
      </SheetContent>
    </Sheet>
  );
}
