import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import AdopterLayout from '../components/AdopterLayout';
import AnimalCard from '../components/AnimalCard';
import AnimalDetailPanel from '../components/AnimalDetailPanel';
import { getFavorites, removeFavorite, addFavorite, getMyApplications } from '../api';

export default function FavoritesPage() {
  const navigate = useNavigate();

  // State
  const [animals, setAnimals] = useState([]);
  const [unavailableCount, setUnavailableCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedAnimalId, setSelectedAnimalId] = useState(null);
  const [pendingAnimalIds, setPendingAnimalIds] = useState(new Set());
  const [favoriteLoadingIds, setFavoriteLoadingIds] = useState(new Set());
  const [actionError, setActionError] = useState(null);

  // References for focus management
  const headingRef = useRef(null);
  const gridRef = useRef(null);
  const cardRefs = useRef({});
  const [columns, setColumns] = useState(1);

  // Document title
  useEffect(() => {
    document.title = 'Saved Animals | Furry Tales';
  }, []);

  // Determine grid column count
  useEffect(() => {
    if (!gridRef.current) return;
    const updateCols = () => {
      if (!gridRef.current) return;
      const width = gridRef.current.offsetWidth;
      if (width >= 1024) setColumns(4);
      else if (width >= 768) setColumns(3);
      else if (width >= 640) setColumns(2);
      else setColumns(1);
    };

    updateCols();
    const observer = new ResizeObserver(updateCols);
    observer.observe(gridRef.current);
    return () => observer.disconnect();
  }, []);

  // Load pending applications for the "You've applied" indicator in detail panel
  useEffect(() => {
    getMyApplications()
      .then((res) => {
        const ids = new Set(
          (res.data.applications || [])
            .filter((a) => a.status === 'pending')
            .map((a) => a.animal.id)
        );
        setPendingAnimalIds(ids);
      })
      .catch(() => { /* ignore */ });
  }, []);

  // Load favorites
  const loadFavorites = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getFavorites();
      setAnimals(res.data.animals || []);
      setUnavailableCount(res.data.unavailable_count || 0);
    } catch (err) {
      if (err.response?.status === 401) {
        navigate('/');
        return;
      }
      setError('Could not load saved animals. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    loadFavorites();
  }, [loadFavorites]);

  // Card selection
  const handleSelectAnimal = (id) => {
    if (selectedAnimalId === id) {
      setSelectedAnimalId(null);
      if (cardRefs.current[id]) {
        cardRefs.current[id].focus();
      }
    } else {
      setSelectedAnimalId(id);
    }
  };

  const handleCloseDetail = () => {
    const currentId = selectedAnimalId;
    setSelectedAnimalId(null);
    if (currentId && cardRefs.current[currentId]) {
      cardRefs.current[currentId].focus();
    }
  };

  // Animal unavailable (404 in detail panel)
  const handleAnimalUnavailable = () => {
    handleCloseDetail();
    loadFavorites();
  };

  // Un-saving an animal from Favorites page
  // Immediately removes card, closes panel if open, and shifts keyboard focus
  const handleToggleFavorite = async (animalId) => {
    if (favoriteLoadingIds.has(animalId)) return;

    const animalIndex = animals.findIndex((a) => a.id === animalId);
    if (animalIndex === -1) return;

    const animalToRemove = animals[animalIndex];

    // Determine target focus before removing from DOM
    let targetFocusId = null;
    if (animals.length > 1) {
      if (animalIndex < animals.length - 1) {
        targetFocusId = animals[animalIndex + 1].id;
      } else {
        targetFocusId = animals[animalIndex - 1].id;
      }
    }

    // Close panel if this animal was open
    if (selectedAnimalId === animalId) {
      setSelectedAnimalId(null);
    }

    // Mark loading
    setFavoriteLoadingIds((prev) => new Set(prev).add(animalId));
    setActionError(null);

    // Optimistically remove from list immediately
    setAnimals((prev) => prev.filter((a) => a.id !== animalId));

    // Shift focus to next card or page heading
    requestAnimationFrame(() => {
      if (targetFocusId && cardRefs.current[targetFocusId]) {
        cardRefs.current[targetFocusId].focus();
      } else if (headingRef.current) {
        headingRef.current.focus();
      }
    });

    try {
      await removeFavorite(animalId);
    } catch (err) {
      if (err.response?.status === 401) {
        navigate('/');
        return;
      }
      // Rollback on failure
      setAnimals((prev) => {
        const next = [...prev];
        next.splice(animalIndex, 0, animalToRemove);
        return next;
      });
      const msg = err.response?.data?.error || 'Could not remove favorite. Please try again.';
      setActionError(msg);
      setTimeout(() => setActionError(null), 4000);
    } finally {
      setFavoriteLoadingIds((prev) => {
        const next = new Set(prev);
        next.delete(animalId);
        return next;
      });
    }
  };

  // Insertion index for inline detail panel
  const selectedIndex = animals.findIndex((a) => a.id === selectedAnimalId);
  const insertAfterIndex =
    selectedIndex >= 0
      ? Math.min(
          Math.ceil((selectedIndex + 1) / columns) * columns - 1,
          animals.length - 1
        )
      : -1;

  const selectedAnimal = animals.find((a) => a.id === selectedAnimalId);

  return (
    <AdopterLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {/* Page Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 border-b border-border pb-4">
          <div>
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="text-3xl font-extrabold font-heading text-main tracking-tight focus:outline-none"
            >
              Saved Animals
            </h1>
            <p className="text-muted text-sm mt-1">
              Your personal collection of rescue animals you're considering.
            </p>
          </div>

          {!loading && !error && (
            <span
              id="saved-count-badge"
              className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1 rounded-full bg-accent-blush/40 text-primary border border-primary/20 shrink-0 self-start sm:self-auto"
            >
              <span aria-hidden="true">♥</span>
              <span>{animals.length} {animals.length === 1 ? 'saved animal' : 'saved animals'}</span>
            </span>
          )}
        </div>

        {/* Quiet note for unavailable animals */}
        {!loading && !error && unavailableCount > 0 && (
          <div
            id="unavailable-favorites-note"
            className="mb-6 p-4 rounded-card bg-amber-50/60 border border-amber-200/60 text-amber-900 text-xs flex items-start gap-2.5"
          >
            <span className="text-base select-none shrink-0" aria-hidden="true">ℹ️</span>
            <p className="leading-relaxed">
              {unavailableCount === 1
                ? "1 saved animal isn't available right now. It'll appear here again if it becomes available."
                : `${unavailableCount} saved animals aren't available right now. They'll appear here again if they become available.`}
            </p>
          </div>
        )}

        {/* Error State with Retry */}
        {error && (
          <div className="bg-card rounded-card border border-error/30 p-8 text-center space-y-4 my-8 shadow-soft">
            <p className="text-error font-bold text-sm">{error}</p>
            <button
              type="button"
              id="retry-favorites-btn"
              onClick={loadFavorites}
              className="px-5 py-2.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary min-h-[44px]"
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading Skeletons */}
        {loading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 animate-pulse">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bg-white rounded-card border border-border overflow-hidden h-72 flex flex-col">
                <div className="aspect-[4/3] bg-gray-200"></div>
                <div className="p-4 space-y-3 flex-1">
                  <div className="h-4 bg-gray-200 rounded w-2/3"></div>
                  <div className="h-3 bg-gray-200 rounded w-1/3"></div>
                  <div className="h-3 bg-gray-200 rounded w-1/2 mt-auto"></div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && animals.length === 0 && (
          <div className="bg-card rounded-card border border-border p-12 text-center space-y-4 my-8 shadow-soft">
            <span className="text-5xl select-none" aria-hidden="true">♡</span>
            <h2 className="text-xl font-heading font-extrabold text-main">
              Nothing saved yet
            </h2>
            <p className="text-muted text-sm max-w-md mx-auto">
              When you find a rescue animal you like, click the heart icon on their card to save them here for easy access.
            </p>
            <div>
              <Link
                to="/animals"
                id="empty-find-friend-btn"
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary min-h-[44px] transition-colors"
              >
                <span>Find a Friend</span>
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
        )}

        {/* Favorites Grid with Inline Detail Panel */}
        {!loading && !error && animals.length > 0 && (
          <div
            ref={gridRef}
            className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 items-start"
          >
            {animals.map((animal, idx) => {
              const isSelected = selectedAnimalId === animal.id;
              const shouldInsertPanelAfter = idx === insertAfterIndex;

              return (
                <div key={animal.id} className="contents">
                  <AnimalCard
                    animal={animal}
                    isSelected={isSelected}
                    onSelect={handleSelectAnimal}
                    panelId={`detail-panel-${animal.id}`}
                    cardRef={(el) => {
                      cardRefs.current[animal.id] = el;
                    }}
                    isFavorite={true}
                    onToggleFavorite={handleToggleFavorite}
                    isFavoriteLoading={favoriteLoadingIds.has(animal.id)}
                    showFavorite={true}
                  />

                  {shouldInsertPanelAfter && selectedAnimal && (
                    <AnimalDetailPanel
                      animalId={selectedAnimal.id}
                      listAnimal={selectedAnimal}
                      onClose={handleCloseDetail}
                      onAnimalUnavailable={handleAnimalUnavailable}
                      panelId={`detail-panel-${selectedAnimal.id}`}
                      hasPendingApplication={pendingAnimalIds.has(selectedAnimal.id)}
                      isFavorite={true}
                      onToggleFavorite={handleToggleFavorite}
                      isFavoriteLoading={favoriteLoadingIds.has(selectedAnimal.id)}
                      showFavorite={true}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Action Error Toast */}
        {actionError && (
          <div
            role="alert"
            className="fixed bottom-6 right-6 z-50 bg-card border border-error/40 text-error px-4 py-3 rounded-card shadow-soft-hover text-sm font-semibold flex items-center gap-2 max-w-md animate-fade-in"
          >
            <span aria-hidden="true">⚠️</span>
            <span className="flex-1">{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="ml-2 text-muted hover:text-main text-xs p-1 rounded focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
              aria-label="Dismiss error"
            >
              ✕
            </button>
          </div>
        )}
      </div>
    </AdopterLayout>
  );
}

