import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Row } from "@/lib/campus";
export default function PropertyMap({ properties }: { properties: Row<"properties">[] }) {
  const element = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!element.current) return;
    const map = L.map(element.current).setView([19.076, 72.8777], 12);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
    }).addTo(map);
    const points: L.LatLngExpression[] = [];
    properties.forEach((p) => {
      if (p.latitude === null || p.longitude === null) return;
      points.push([p.latitude, p.longitude]);
      const popup = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = p.name;
      popup.append(title, document.createElement("br"));
      const text = document.createElement("span");
      text.textContent = `₹${p.rent.toLocaleString("en-IN")} / month · ${p.location}`;
      popup.append(text);
      L.circleMarker([p.latitude, p.longitude], { radius: 9 }).addTo(map).bindPopup(popup);
    });
    if (points.length) map.fitBounds(L.latLngBounds(points), { padding: [35, 35], maxZoom: 15 });
    return () => {
      map.remove();
    };
  }, [properties]);
  return (
    <>
      <div ref={element} className="map-view" />
      {properties.every((p) => p.latitude === null || p.longitude === null) && (
        <p className="text-xs mt-3">
          No property coordinates available yet. The map is centered on Mumbai, not a property
          location.
        </p>
      )}
    </>
  );
}
