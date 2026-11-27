import { useState, useEffect } from 'react';
import { formatAge, formatDistance } from '../utils/formatters';

/**
 * AnimalCard — keyboard focusable, expandable animal card.
 * Shows photo at 4:3 aspect ratio, name, age, and distance.
 * Hover lifts slightly and photo zooms gently.
 * Sibling button for Phase 6 favorites heart button (at least 44px touch target, not nested inside card button).
 */
export default function AnimalCard({
  animal,
  isSelected,
  onSelect,
  panelId,
  cardRef,
  isFavorite = false,
  onToggleFavorite,
  isFavoriteLoading = false,
  showFavorite = true,
}) {
  const [photoError, setPhotoError] = useState(false);
  const [isPopping, setIsPopping] = useState(false);

  // Trigger heart pop animation when favorite status changes to true
  useEffect(() => {
    if (isFavorite) {
      setIsPopping(true);
      const timer = setTimeout(() => setIsPopping(false), 300);
      return () => clearTimeout(timer);
    }
  }, [isFavorite]);

  const formattedAge = formatAge(animal.age_months);
  const formattedDist = formatDistance(animal.distance_km);

  return (
    <div className="relative group w-full flex flex-col">
      <button
        ref={cardRef}
        type="button"
        id={`animal-card-${animal.id}`}
        aria-expanded={isSelected}
        aria-controls={panelId}
        onClick={() => onSelect(animal.id)}
        className={[
          'w-full text-left bg-white rounded-card border shadow-soft transition-all duration-200 overflow-hidden flex flex-col',
          'hover:shadow-soft-hover hover:-translate-y-1 motion-reduce:hover:transform-none motion-reduce:transition-none',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
          isSelected
            ? 'ring-2 ring-primary border-primary shadow-soft-hover'
            : 'border-border hover:border-accent-sage',
        ].join(' ')}
      >
        {/* Photo with paw fallback */}
        <div className="relative w-full aspect-[4/3] bg-accent-blush/30 overflow-hidden">
          {animal.photo_url && !photoError ? (
            <img
              src={animal.photo_url}
              alt={animal.name}
              loading="lazy"
              onError={() => setPhotoError(true)}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:group-hover:scale-100"
            />
          ) : (
            <div
              className="w-full h-full flex flex-col items-center justify-center bg-accent-sage/20 text-accent-sage"
              aria-label="No photo available"
            >
              <span className="text-4xl select-none" aria-hidden="true">🐾</span>
            </div>
          )}
        </div>

        {/* Card content */}
        <div className="p-4 flex-1 flex flex-col justify-between">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-heading font-extrabold text-lg text-main group-hover:text-primary transition-colors truncate">
                {animal.name}
              </h3>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-background border border-border text-muted capitalize shrink-0">
                {animal.category}
              </span>
            </div>

            <p className="text-sm text-muted font-medium mt-1">
              {formattedAge}
            </p>
          </div>

          <div className="pt-3 mt-3 border-t border-border flex items-center justify-between text-xs">
            <span className="text-muted truncate max-w-[55%]">
              {animal.center_city || animal.center_name}
            </span>

            {formattedDist ? (
              <span className="font-bold text-primary shrink-0 flex items-center gap-1">
                <span aria-hidden="true">📍</span>
                {formattedDist}
              </span>
            ) : (
              <span className="text-muted/70 italic shrink-0">
                Distance unknown
              </span>
            )}
          </div>
        </div>
      </button>

      {/* Sibling heart button for Phase 6 favorites (separate interactive element, top-right overlay) */}
      {showFavorite && onToggleFavorite && (
        <button
          type="button"
          id={`favorite-btn-${animal.id}`}
          aria-label={isFavorite ? `Remove ${animal.name} from favorites` : `Save ${animal.name} to favorites`}
          aria-pressed={isFavorite}
          disabled={isFavoriteLoading}
          onClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
            if (!isFavoriteLoading && onToggleFavorite) {
              onToggleFavorite(animal.id);
            }
          }}
          className={[
            'absolute top-3 right-3 z-10',
            'w-11 h-11 min-w-[44px] min-h-[44px]',
            'flex items-center justify-center rounded-full',
            'bg-white/90 backdrop-blur-sm shadow-soft transition-all duration-200',
            'hover:bg-white hover:scale-110 active:scale-95 motion-reduce:hover:scale-100 motion-reduce:active:scale-100',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
            'disabled:opacity-60 disabled:cursor-not-allowed',
            isPopping ? 'animate-heart-pop' : '',
          ].join(' ')}
        >
          {isFavorite ? (
            /* Filled heart: solid silhouette filled with terracotta */
            <svg
              viewBox="0 0 24 24"
              className="w-5 h-5 text-primary fill-current"
              aria-hidden="true"
            >
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
          ) : (
            /* Outline heart: hollow stroke outline */
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-5 h-5 text-muted hover:text-primary transition-colors"
              aria-hidden="true"
            >
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
          )}
        </button>
      )}
    </div>
  );
}
