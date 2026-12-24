import { CATEGORIES } from "@/lib/constants";
import type { Category } from "@/lib/types";

const BY_VALUE = Object.fromEntries(CATEGORIES.map((c) => [c.value, c])) as Record<
  Category,
  (typeof CATEGORIES)[number]
>;

export const categoryMeta = (value: Category) => BY_VALUE[value];
export const isCategory = (value: string | null): value is Category =>
  value !== null && value in BY_VALUE;
