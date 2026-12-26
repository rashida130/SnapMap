import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { USE_MOCKS } from "./env";

export const reasons = ["Spam", "Harassment", "Inappropriate content", "Copyright", "Other"] as const;

export async function reportPost(target: string, category: string, note: string) {
  if (USE_MOCKS) return "Preview only. No report was sent.";
  const { error } = await getSupabaseBrowserClient().rpc("report_post", { target, category, note });
  if (error) throw error;
  return "Report received. Thank you for helping keep SnapMap safe.";
}
