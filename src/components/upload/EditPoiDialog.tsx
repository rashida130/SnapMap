import type { PoiDetail } from "@/lib/types";
import { updatePoi } from "@/lib/api";
import { CATEGORIES } from "@/lib/constants";
import { ContentDialog } from "./ContentDialog";

export function EditPoiDialog({ poi, trigger }: { poi: PoiDetail; trigger: React.ReactNode }) {
  if (!poi.canEdit) return null;
  return (
    <ContentDialog title="Edit spot" trigger={trigger} description="Update the details visitors see on the map."
      submit={data => updatePoi(poi.id, {
        name: String(data.get("name")).trim(),
        category: CATEGORIES.find(c => c.value === data.get("category"))!.value,
        description: String(data.get("description")).trim() || null,
      })}>
      <label>Spot name
        <input className="block w-full rounded-lg border p-3" name="name" defaultValue={poi.name} required minLength={2} maxLength={80} />
      </label>
      <label>Category
        <select className="block w-full rounded-lg border p-3" name="category" defaultValue={poi.category}>
          {CATEGORIES.map(c => <option value={c.value} key={c.value}>{c.label}</option>)}
        </select>
      </label>
      <label>Description
        <textarea className="block w-full rounded-lg border p-3" name="description" rows={4} defaultValue={poi.description ?? ""} maxLength={1000} />
      </label>
    </ContentDialog>
  );
}
