"use client";

import { useEffect, useRef, useState } from "react";
import type { DivIcon, LatLng, Map as LeafletMap, Marker } from "leaflet";
import type * as LeafletModule from "leaflet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ContactLocationPickerProps {
  latitude?: number;
  longitude?: number;
  disabled: boolean;
  onChange: (location: { latitude: number; longitude: number }) => void;
  onClear: () => void;
}

export function ContactLocationPicker({
  latitude,
  longitude,
  disabled,
  onChange,
  onClear,
}: ContactLocationPickerProps): React.JSX.Element {
  const mapElementRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const markerIconRef = useRef<DivIcon | null>(null);
  const leafletRef = useRef<typeof LeafletModule | null>(null);
  const onChangeRef = useRef(onChange);
  const disabledRef = useRef(disabled);
  const initialLocationRef = useRef(
    latitude !== undefined && longitude !== undefined
      ? { latitude, longitude }
      : null,
  );
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    onChangeRef.current = onChange;
    disabledRef.current = disabled;
  }, [disabled, onChange]);

  useEffect(() => {
    let disposed = false;
    let map: LeafletMap | null = null;
    const element = mapElementRef.current;
    if (!element) return;

    async function initializeMap(): Promise<void> {
      const L = await import("leaflet");
      if (disposed || !element) return;

      const initialLocation = initialLocationRef.current;
      const center: [number, number] = initialLocation
        ? [initialLocation.latitude, initialLocation.longitude]
        : [14.5995, 120.9842];
      map = L.map(element, { scrollWheelZoom: false }).setView(
        center,
        initialLocation ? 16 : 5,
      );
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      }).addTo(map);
      leafletRef.current = L;
      markerIconRef.current = L.divIcon({
        className: "contact-location-marker-icon",
        html: '<span class="contact-location-pin"></span>',
        iconSize: [26, 36],
        iconAnchor: [13, 34],
      });
      map.on("click", ({ latlng }: { latlng: LatLng }) => {
        if (disabledRef.current) return;
        const selected = { latitude: latlng.lat, longitude: latlng.lng };
        onChangeRef.current(selected);
      });
      mapRef.current = map;
      setMapReady(true);
      requestAnimationFrame(() => map?.invalidateSize());
    }

    void initializeMap();

    return () => {
      disposed = true;
      map?.remove();
      mapRef.current = null;
      markerRef.current = null;
      leafletRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!mapReady || !map || !L) return;

    if (latitude === undefined || longitude === undefined) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }

    const location: [number, number] = [latitude, longitude];
    if (markerRef.current) {
      markerRef.current.setLatLng(location);
      markerRef.current.dragging?.[disabled ? "disable" : "enable"]();
    } else {
      const marker = L.marker(location, {
        icon: markerIconRef.current ?? undefined,
        draggable: !disabled,
      }).addTo(map);
      marker.on("dragend", () => {
        const point = marker.getLatLng();
        onChangeRef.current({ latitude: point.lat, longitude: point.lng });
      });
      markerRef.current = marker;
    }
    map.setView(location, Math.max(map.getZoom(), 16), { animate: false });
  }, [disabled, latitude, longitude, mapReady]);

  const hasLocation = latitude !== undefined && longitude !== undefined;

  function pinMapCenter(): void {
    const center = mapRef.current?.getCenter();
    if (center && !disabled) {
      onChange({ latitude: center.lat, longitude: center.lng });
    }
  }

  return (
    <div className="space-y-3">
      <div
        ref={mapElementRef}
        aria-label="Map for selecting the business location"
        role="application"
        className={cn(
          "h-64 w-full overflow-hidden rounded-xl border border-outline bg-sand-200 shadow-sm",
          disabled ? "cursor-default" : "cursor-crosshair",
        )}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="min-w-0 text-xs text-muted">
          {hasLocation
            ? `Pinned location: ${latitude.toFixed(6)}, ${longitude.toFixed(6)}`
            : "Zoom and pan to the business, then click the map to place a pin."}
          {" "}Map tiles © OpenStreetMap contributors.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={disabled || !mapReady}
            onClick={pinMapCenter}
          >
            Pin map center
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={disabled || !hasLocation}
            onClick={onClear}
          >
            Clear map pin
          </Button>
        </div>
      </div>
    </div>
  );
}
