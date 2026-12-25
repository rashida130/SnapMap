"use client";

import { Grid2X2, Trees, Mountain, Building2, Landmark, Waves, Paintbrush, Coffee, Moon, Compass } from "lucide-react";
import { CATEGORIES } from "@/lib/constants";

const icons = {
  nature: Trees, viewpoint: Mountain, cityscape: Building2, architecture: Landmark,
  beach_water: Waves, street_art: Paintbrush, food_cafe: Coffee, night: Moon, other: Compass,
};

export function CategoryFilter({ value, onChange }: { value: string | null; onChange: (cat: string | null) => void }) {
  return (
    <div className="spot-filters" role="group" aria-label="Filter by category">
      {[{ value: null, label: "All spots" }, ...CATEGORIES].map(cat => {
        const Icon = cat.value ? icons[cat.value] : Grid2X2;
        return (
          <button key={cat.label} aria-pressed={value === cat.value} onClick={e => {
            onChange(cat.value);
            e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
          }}>
            <Icon size={22} strokeWidth={1.7} />
            {cat.label}
          </button>
        );
      })}
    </div>
  );
}
