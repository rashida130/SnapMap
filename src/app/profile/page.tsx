"use client";

import { redirect } from "next/navigation";
import { useCurrentUser } from "@/lib/hooks/use-current-user";

export default function MyProfile() {
  const { user, isLoading } = useCurrentUser();
  if (isLoading) return <p className="page-offset text-center">Loading profile…</p>;
  redirect(user ? `/u/${user.username}` : "/login?next=/profile");
}
