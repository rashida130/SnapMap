"use client";

import { useState } from "react";
import { photoUrl } from "@/lib/api";
import type { ProfileSummary } from "@/lib/types";

export function Avatar({ user }: { user: ProfileSummary }) {
  const [broken, setBroken] = useState<string>();
  const path = user.avatarPath;
  if (!path || path === broken) return <>{user.displayName.charAt(0).toUpperCase()}</>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="size-full object-cover" src={photoUrl(path, "avatars")} alt="" onError={() => setBroken(path)} />;
}
