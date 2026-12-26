"use client";

import Link from "next/link";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { getProfile, listUserPosts } from "@/lib/api";
import { useCurrentUser } from "@/lib/hooks/use-current-user";
import { readGallery } from "../poi/gallery";
import { useQueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/query-keys";
import { PhotoGrid } from "@/components/poi/PhotoGrid";
import { unwrap } from "@/components/poi/unwrap";
import { Button } from "@/components/ui/button";
import { Avatar } from "./Avatar";

export function Photographer({ username }: { username: string }) {
  const { user } = useCurrentUser();
  const profile = useQuery({
    queryKey: qk.profile(username),
    queryFn: async () => unwrap(await getProfile(username)),
    retry: false,
  });
  if (profile.isPending) return <p role="status">Loading profile…</p>;
  if (profile.isError) return (
    <div>
      <p role="alert">{profile.error.message}</p>
      <Button className="mt-4" onClick={() => profile.refetch()}>Try again</Button>
    </div>
  );

  const person = profile.data;
  return (
    <>
      <header className="flex flex-wrap items-center gap-5 border-b pb-8">
        <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-full bg-foreground text-4xl font-semibold text-white">
          <Avatar user={person} />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere sm:text-3xl">{person.displayName}</h1>
          <p className="text-muted-foreground wrap-anywhere">@{person.username}</p>
        </div>
        {user?.id === person.id && (
          <Link className="rounded-full border px-5 py-2 text-sm font-semibold hover:bg-muted" href="/profile/edit">Edit profile</Link>
        )}
        {person.bio && <p className="w-full whitespace-pre-line wrap-anywhere">{person.bio}</p>}
      </header>
      <h2 className="my-6 text-xl font-semibold">Photography <span className="ml-2 text-sm font-normal text-muted-foreground">
        {person.postCount} {person.postCount === 1 ? "post" : "posts"}
      </span></h2>
      <Gallery userId={person.id} />
    </>
  );
}

function Gallery({ userId }: { userId: string }) {
  const client = useQueryClient();
  const feed = useInfiniteQuery({
    queryKey: qk.userPosts(userId),
    queryFn: ({ pageParam }) => readGallery(client, qk.userPosts(userId), pageParam,
      async () => unwrap(await listUserPosts(userId, pageParam))),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: page => page.nextCursor ?? undefined,
  });
  const posts = feed.data?.pages.flatMap(page => page.items) ?? [];
  return (
    <>
      {(feed.isPending || (feed.isFetching && !posts.length)) && <p role="status">Loading photos…</p>}
      {posts.length > 0 && <PhotoGrid posts={posts} showPoiName />}
      {feed.isSuccess && !feed.isFetching && !posts.length && <p className="rounded-2xl bg-muted p-10 text-center">No photos shared yet.</p>}
      {feed.isError && <p role="alert">{feed.error.message}</p>}
      {(feed.hasNextPage || feed.isError) && (
        <Button className="mt-5 rounded-full" disabled={feed.isFetching}
          onClick={() => feed.isError && !feed.isFetchNextPageError ? feed.refetch() : feed.fetchNextPage()}>
          {feed.isFetching ? "Loading…" : feed.isError ? "Try again" : "Load more"}
        </Button>
      )}
    </>
  );
}
