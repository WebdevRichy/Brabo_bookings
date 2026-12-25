import React from "react";

export default function StayMap({ coords, title, location }) {
  const { lat, lng } = coords;

  const embedUrl = `https://maps.google.com/maps?q=${lat},${lng}&z=14&output=embed`;
  const externalUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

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
          Open in Google Maps ↗
        </a>
      </div>

      <div className="map-frame-wrap">
        <iframe
          title={`${title} — ${location}`}
          src={embedUrl}
          className="leaflet-map-canvas"
          style={{ border: 0, width: "100%", height: "100%", display: "block" }}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />
      </div>

      <p className="map-caption">
        Exact villa coordinates ({lat.toFixed(4)}°, {lng.toFixed(4)}°) and
        chauffeur transfer routing are shared upon confirmation.
      </p>
    </div>
  );
}