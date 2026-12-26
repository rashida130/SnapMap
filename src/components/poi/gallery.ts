import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import type { Page, Post } from "@/lib/types";
import { qk } from "@/lib/query-keys";

type Gallery = InfiniteData<Page<Post>, string | undefined>;

export function removePublishedPost(client: QueryClient, post: Post) {
  for (const queryKey of [qk.poiPosts(post.poiId), qk.userPosts(post.author.id)]) {
    void client.cancelQueries({ queryKey, exact: true });
    client.setQueryData<Gallery>(queryKey, data => data && ({
      ...data,
      pages: data.pages.map(page => ({
        ...page,
        items: page.items.filter(item => item.id !== post.id),
      })),
    }));
  }
}

// Keep the current grid visible while verifying an unexpectedly empty first page.
export async function readGallery<T extends Post>(
  client: QueryClient, key: readonly string[], cursor: string | undefined,
  load: () => Promise<Page<T>>,
) {
  const page = await load();
  if (!cursor && !page.items.length &&
      client.getQueryData<Gallery>(key)?.pages.some(p => p.items.length)) {
    return load();
  }
  return page;
}
