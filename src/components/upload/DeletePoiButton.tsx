import type { PoiDetail } from "@/lib/types";
import { deletePoi } from "@/lib/api";
import { Button } from "../ui/button";
import { ContentDialog } from "./ContentDialog";

export function DeletePoiButton({ poi, onDeleted }: { poi: PoiDetail; onDeleted: () => void }) {
  if (!poi.canDelete) return null;
  return (
    <ContentDialog title="Delete spot?" onDeleted={onDeleted}
      trigger={<Button variant="secondary" size="sm" className="text-red-700">Delete spot</Button>}
      description={`This permanently removes “${poi.name}” and all your posts and photos there. This cannot be undone.`}
      submit={() => deletePoi(poi.id)} />
  );
}
