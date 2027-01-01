import React, { useEffect, useRef } from "react";

export default function PhotoLightbox({
  photos = [],
  title = "",
  isOpen = false,
  activeIndex = 0,
  onChangeIndex,
  onClose,
}) {
  const touchStartXRef = useRef(null);

  const count = photos.length;
  const safeIndex = count > 0 ? Math.min(Math.max(0, activeIndex), count - 1) : 0;

  const goPrev = () => {
    if (count <= 1) return;
    onChangeIndex((safeIndex - 1 + count) % count);
  };

  const goNext = () => {
    if (count <= 1) return;
    onChangeIndex((safeIndex + 1) % count);
  };

  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") goPrev();
      if (e.key === "ArrowRight") goNext();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, safeIndex, count]);

  if (!isOpen || count === 0) return null;

  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;

    if (delta < -45) goNext();
    else if (delta > 45) goPrev();
  };

  return (
    <div
      className="brabo-lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`${title} photo gallery`}
      onClick={onClose}
    >
      <div
        className="brabo-lightbox-shell"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div className="brabo-lightbox-topbar">
          <span className="brabo-lightbox-counter">
            {safeIndex + 1} / {count}
            {title ? ` · ${title}` : ""}
          </span>
          <button
            type="button"
            className="brabo-lightbox-close"
            onClick={onClose}
            aria-label="Close gallery"
          >
            ✕
          </button>
        </div>

        <div className="brabo-lightbox-stage">
          {count > 1 && (
            <button
              type="button"
              className="brabo-lightbox-nav prev"
              onClick={goPrev}
              aria-label="Previous photo"
            >
              ‹
            </button>
          )}

          <img
            src={photos[safeIndex]}
            alt={`${title} view ${safeIndex + 1}`}
            className="brabo-lightbox-img"
          />

          {count > 1 && (
            <button
              type="button"
              className="brabo-lightbox-nav next"
              onClick={goNext}
              aria-label="Next photo"
            >
              ›
            </button>
          )}
        </div>

        {count > 1 && (
          <div className="brabo-lightbox-thumbs">
            {photos.map((url, idx) => (
              <button
                key={`${url}-${idx}`}
                type="button"
                className={`brabo-lightbox-thumb ${
                  idx === safeIndex ? "active" : ""
                }`}
                onClick={() => onChangeIndex(idx)}
                aria-label={`View photo ${idx + 1}`}
              >
                <img src={url} alt={`${title} thumbnail ${idx + 1}`} />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}