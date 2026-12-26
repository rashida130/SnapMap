"use client";

import { useState, type FormEvent } from "react";
import { redirect, useRouter } from "next/navigation";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { updateProfile, uploadAvatar } from "@/lib/api";
import { useCurrentUser } from "@/lib/hooks/use-current-user";
import { qk } from "@/lib/query-keys";
import type { Profile } from "@/lib/types";
import { Avatar } from "@/components/profile/Avatar";
import { prepareAvatar } from "@/components/profile/prepare-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function EditProfilePage() {
  const { user, isLoading } = useCurrentUser();
  if (isLoading) return <p className="page-offset text-center">Loading profile…</p>;
  if (!user) redirect("/login?next=/profile/edit");
  return <Editor key={user.id} user={user} />;
}

function Editor({ user }: { user: Profile }) {
  const client = useQueryClient();
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"photo" | "details" | null>(null);

  async function refresh(profile: Profile) {
    await client.cancelQueries({ queryKey: qk.me() });
    client.setQueryData(qk.me(), profile);
    client.setQueryData(qk.profile(profile.username), profile);
    await Promise.all(["me", "profile", "poi", "user"].map(key =>
      client.invalidateQueries({ queryKey: [key] })
    ));
  }

  async function changePhoto(file: File) {
    setError("");
    setBusy("photo");
    try {
      const photo = await prepareAvatar(file);
      const result = await uploadAvatar(photo);
      if (!result.ok) return setError(result.error.message);
      await refresh({ ...user, avatarPath: result.data.avatarPath });
      toast.success("Profile photo updated");
    } catch {
      setError("Couldn't update the photo. Try a JPEG, PNG or WebP image.");
    } finally {
      setBusy(null);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy("details");
    setError("");
    try {
      const result = await updateProfile({
        displayName: String(fields.get("displayName")),
        username: String(fields.get("username")),
        bio: String(fields.get("bio")),
      });
      if (!result.ok) return setError(result.error.message);
      await refresh(result.data);
      toast.success("Profile saved");
      router.replace(`/u/${result.data.username}`);
    } catch {
      setError("Couldn't save your changes. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="mx-auto max-w-xl px-5 pt-24 pb-12 sm:pt-28">
      <h1 className="mb-6 text-3xl font-semibold tracking-tight">Edit profile</h1>
      <div className="flex items-center gap-5 border-b pb-6">
        <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-full bg-foreground text-3xl text-white">
          <Avatar user={user} />
        </div>
        <div>
          <label className="relative inline-block cursor-pointer rounded-full border px-4 py-2 text-sm font-semibold focus-within:ring-2 focus-within:ring-primary">
            {busy === "photo" ? "Uploading…" : "Change photo"}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={!!busy}
              onChange={event => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void changePhoto(file);
              }} />
          </label>
          <p className="mt-2 text-xs text-muted-foreground">Photos are public, cropped to a square and saved immediately.</p>
        </div>
      </div>
      {error && <p role="alert" className="mt-4 text-destructive">{error}</p>}
      <form onSubmit={save}>
        <fieldset disabled={!!busy} className="mt-6 grid gap-5 text-sm font-medium [&_input]:mt-2 [&_input]:h-11 [&_input]:rounded-xl">
          <label>Display name<Input required name="displayName" defaultValue={user.displayName} maxLength={50} /></label>
          <label>Username<Input required name="username" defaultValue={user.username} minLength={3} maxLength={20} />
            <span className="mt-1 block text-xs font-normal text-muted-foreground">3–20 letters, numbers or underscores. Changing this changes your profile link.</span>
          </label>
          <label>Bio<textarea name="bio" maxLength={280} defaultValue={user.bio ?? ""}
            placeholder="What do you love to photograph?" className="mt-2 block min-h-28 w-full rounded-xl border p-3 font-normal" /></label>
          <div className="flex items-center justify-end gap-6">
            <Link href={`/u/${user.username}`}>Cancel</Link>
            <Button type="submit" className="rounded-full">{busy === "details" ? "Saving…" : "Save changes"}</Button>
          </div>
        </fieldset>
      </form>
    </section>
  );
}
