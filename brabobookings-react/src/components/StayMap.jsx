import React, { useEffect, useRef } from "react";
import L from "leaflet";

export default function StayMap({ coords, title, location }) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const { lat, lng } = coords;

  useEffect(() => {
    if (!mapContainerRef.current) return;

    // Clean up any existing map instance when switching stays
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const map = L.map(mapContainerRef.current, {
      center: [lat, lng],
      zoom: 14,
      scrollWheelZoom: false,
    });

    // Crisp editorial map tiles (works reliably on localhost & production)
    L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
      {
        attribution: '&copy; OpenStreetMap &copy; CARTO',
        subdomains: "abcd",
        maxZoom: 19,
      }
    ).addTo(map);

    // Custom terracotta pin matching Brabo Bookings palette
    const pinIcon = L.divIcon({
      className: "brabo-map-pin-wrapper",
      html: `<div class="brabo-map-pin"><span>⌂</span></div>`,
      iconSize: [40, 40],
      iconAnchor: [20, 20],
    });

    // Approximate neighborhood highlight circle
    L.circle([lat, lng], {
      color: "#c85a32",
      fillColor: "#c85a32",
      fillOpacity: 0.14,
      weight: 1.5,
      radius: 450,
    }).addTo(map);

    L.marker([lat, lng], { icon: pinIcon })
      .addTo(map)
      .bindPopup(
        `<strong>${title}</strong><br/><span style="font-size:12px;color:#66615a;">${location}</span>`
      )
      .openPopup();

    mapInstanceRef.current = map;

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [lat, lng, title, location]);

  const externalUrl = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=14/${lat}/${lng}`;

  return (
    <div className="map-card">
      <div className="map-header">
        <div>
          <p className="eyebrow" style={{ marginBottom: "0.2rem" }}>
            Neighborhood &amp; Coordinates
          </p>
          <h3 className="map-title">{location}</h3>
        </div>
        <a
          href={externalUrl}
          target="_blank"
          rel="noreferrer"
          className="btn-ghost"
        >
          Open Full Map ↗
        </a>
      </div>

      <div className="map-frame-wrap">
        <div ref={mapContainerRef} className="leaflet-map-canvas" />
      </div>

      <p className="map-caption">
        Exact villa coordinates ({lat.toFixed(4)}°, {lng.toFixed(4)}°) and
        chauffeur transfer routing are shared upon confirmation.
      </p>
    </div>
  );
}