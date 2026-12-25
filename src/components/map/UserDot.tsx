import { divIcon } from "leaflet";
import { Marker } from "react-leaflet";
import type { LatLng } from "@/lib/types";

const icon = divIcon({
  className: "rounded-full border-2 border-background bg-accent",
  html: '<span class="absolute inset-0 animate-pulse-ring rounded-full bg-accent"></span>',
  iconSize: [16, 16],
});

export function UserDot({ position }: { position: LatLng }) {
  return <Marker icon={icon} position={position} interactive={false} keyboard={false} title="Your location" />;
}
