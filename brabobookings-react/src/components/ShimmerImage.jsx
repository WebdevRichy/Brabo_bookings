import React, { useState } from "react";

const FALLBACK_IMG =
  "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=900&q=80";

export default function ShimmerImage({
  src,
  alt = "",
  className = "",
  wrapperClassName = "",
}) {
  const [loaded, setLoaded] = useState(false);
  const [imgSrc, setImgSrc] = useState(src || FALLBACK_IMG);

  return (
    <div className={`shimmer-wrap ${loaded ? "is-loaded" : ""} ${wrapperClassName}`}>
      <img
        src={imgSrc}
        alt={alt}
        loading="lazy"
        className={`shimmer-img ${className}`}
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (imgSrc !== FALLBACK_IMG) {
            setImgSrc(FALLBACK_IMG);
          } else {
            setLoaded(true);
          }
        }}
      />
    </div>
  );
}