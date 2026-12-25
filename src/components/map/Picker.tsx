import { useEffect } from "react";
import { divIcon } from "leaflet";
import { Marker, useMapEvents } from "react-leaflet";
import { WORLD_VIEW } from "@/lib/constants";
import type { PickerProps } from "./LocationPickerMap";
import { BaseMap } from "./BaseMap";

const icon = divIcon({ className: "rounded-full border-2 border-background bg-primary ring-[3px] ring-accent", iconSize: [24,24] });

function Pin({ value, onChange }: PickerProps) {
  const map = useMapEvents({
    click: ({ latlng: { lat, lng } }) => {
      if (Math.abs(lat) <= 85 && Math.abs(lng) <= 180) onChange({ lat, lng });
    },
  });
  useEffect(() => {
    if (value && !map.getBounds().contains(value)) map.panTo(value);
  }, [value, map]);
  return value && <Marker draggable position={value} icon={icon} title="Drag to adjust the spot"
    eventHandlers={{ dragend: ({ target }) => {
      const {lat, lng} = target.getLatLng();
      if (Math.abs(lat) <= 85 && Math.abs(lng) <= 180) onChange({ lat, lng });
      else target.setLatLng(value);
    } }} />;
}

export default function Picker({ value, onChange, initialCenter, height = 240 }: PickerProps) {
  return (
    <div style={{ height }} className="relative isolate overflow-hidden rounded-lg border border-white/10">
      <BaseMap center={value ?? initialCenter ?? WORLD_VIEW.center} zoom={value ? 16 : initialCenter ? 13 : WORLD_VIEW.zoom}>
        <Pin value={value} onChange={onChange} />
      </BaseMap>
      <p className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-card/80 px-2 py-1 font-mono text-[11px]">
        {value ? `${value.lat.toFixed(5)}, ${value.lng.toFixed(5)}` : "Click the map to place the spot"}
      </p>
    </div>
  );
}
