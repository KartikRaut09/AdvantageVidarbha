"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import type { RankedMatchResult } from "@/types/domain";

interface ClusterMapProps {
  buyerLat: number;
  buyerLng: number;
  buyerLabel: string;
  radiusKm: number;
  matches: RankedMatchResult[];
}

export function ClusterMap({
  buyerLat,
  buyerLng,
  buyerLabel,
  radiusKm,
  matches,
}: ClusterMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    if (!mapRef.current) {
      mapRef.current = L.map(containerRef.current, {
        center: [buyerLat, buyerLng],
        zoom: 12,
        scrollWheelZoom: false,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
      }).addTo(mapRef.current);
    }

    const map = mapRef.current;
    map.setView([buyerLat, buyerLng], radiusKm > 15 ? 10 : 12);

    // Clear previous vector layers while preserving tile layer
    map.eachLayer((layer) => {
      if (!(layer instanceof L.TileLayer)) {
        map.removeLayer(layer);
      }
    });

    // Search radius circle
    L.circle([buyerLat, buyerLng], {
      radius: radiusKm * 1000,
      color: "#b45309",
      weight: 1.5,
      dashArray: "5 5",
      fillColor: "#f59e0b",
      fillOpacity: 0.06,
    }).addTo(map);

    // Buyer factory marker
    L.circleMarker([buyerLat, buyerLng], {
      radius: 9,
      color: "#991b1b",
      weight: 2,
      fillColor: "#dc2626",
      fillOpacity: 0.9,
    })
      .bindPopup(`<strong>Buyer Factory</strong><br/>${buyerLabel}`)
      .addTo(map);

    // Matched supplier markers
    for (const match of matches) {
      const color =
        match.matchType === "exact"
          ? "#15803d"
          : match.matchType === "substitute"
            ? "#b45309"
            : "#334155";
      L.circleMarker([match.supplier.lat, match.supplier.lng], {
        radius: 7,
        color,
        weight: 2,
        fillColor: color,
        fillOpacity: 0.85,
      })
        .bindPopup(
          `<strong>${match.supplier.name}</strong><br/>${match.item.canonical_code} · ${match.distanceKm} km · Score ${match.totalScore}`
        )
        .addTo(map);
    }
  }, [buyerLat, buyerLng, buyerLabel, radiusKm, matches]);

  useEffect(() => {
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-label="Nagpur industrial cluster supplier map"
      className="h-72 w-full rounded-lg border border-slate-200 z-0"
    />
  );
}
