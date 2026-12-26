import { removePublishedPost } from "../poi/gallery";
import { useQueryClient } from "@tanstack/react-query";
import type { Post } from "@/lib/types";
import { updatePost, deletePost } from "@/lib/api";
import { Button } from "../ui/button";
import { ContentDialog } from "./ContentDialog";

type Props = { post: Post; trigger: React.ReactNode; onDeleted: () => void };

export function EditPostDialog({ post, trigger, onDeleted }: Props) {
  const client = useQueryClient();
  if (!post.canEdit) return null;
  return (
    <ContentDialog title="Edit post" trigger={trigger} description="The caption applies to every photo in this post."
      submit={data => updatePost(post.id, { caption: String(data.get("caption")).trim() || null })}>
      <label>Caption
        <textarea className="block w-full rounded-lg border p-3" name="caption" rows={4} defaultValue={post.caption ?? ""} maxLength={500} />
      </label>
      <ContentDialog title="Delete post?" onDeleted={() => { removePublishedPost(client, post); onDeleted(); }}
        trigger={<Button type="button" variant="secondary" className="justify-self-start text-red-700">Delete post</Button>}
        description={`This permanently deletes the caption and every photo in this post (${post.photos.length}). The spot will remain on the map.`}
        submit={() => deletePost(post.id)} />
    </ContentDialog>
  );
}
