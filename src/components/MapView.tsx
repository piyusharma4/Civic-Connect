import React, { useEffect, useRef, useState, useCallback } from 'react';
import mapboxgl from 'mapbox-gl';
import { Issue } from '@/src/types';
import { cn } from '@/src/lib/utils';
import { db, collection, onSnapshot, handleFirestoreError, OperationType } from '../firebase';

const ACCESS_TOKEN = process.env.MAPBOX_ACCESS_TOKEN || '';
const hasValidKey = Boolean(ACCESS_TOKEN) && ACCESS_TOKEN !== 'YOUR_MAPBOX_ACCESS_TOKEN';

const CATEGORY_COLORS: Record<string, string> = {
  Roads: '#eab308',      // yellow
  Sanitation: '#22c55e',  // green
  Lighting: '#a855f7',    // purple
  Parks: '#06b6d4',       // cyan
};

const ALL_FILTERS = ['Roads', 'Sanitation', 'Lighting', 'Parks', 'Hazard', 'Resolved'] as const;
type FilterKey = typeof ALL_FILTERS[number];

interface MapViewProps {
  onIssueClick: (issue: Issue) => void;
  className?: string;
}

export const MapView: React.FC<MapViewProps> = ({ onIssueClick, className }) => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<{ [key: string]: { marker: mapboxgl.Marker; issue: Issue } }>({});
  const [lng] = useState(77.0588);
  const [lat] = useState(28.5873);
  const [zoom] = useState(14);
  const [activeFilters, setActiveFilters] = useState<Set<FilterKey>>(new Set(ALL_FILTERS));

  const getFilterKey = (issue: Issue): FilterKey => {
    if (issue.status === 'Resolved') return 'Resolved';
    if (issue.status === 'Hazard') return 'Hazard';
    return issue.category as FilterKey;
  };

  const toggleFilter = useCallback((key: FilterKey) => {
    setActiveFilters((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }, []);

  // Apply visibility when filters change
  useEffect(() => {
    Object.values(markersRef.current).forEach(({ marker, issue }) => {
      const key = getFilterKey(issue);
      const el = marker.getElement();
      if (activeFilters.has(key)) {
        el.style.display = '';
      } else {
        el.style.display = 'none';
      }
    });
  }, [activeFilters]);

  useEffect(() => {
    if (!hasValidKey || !mapContainer.current) return;
    if (map.current) return;

    mapboxgl.accessToken = ACCESS_TOKEN;

    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/light-v11',
      center: [lng, lat],
      zoom: zoom,
      antialias: true,
    });

    const unsubscribe = onSnapshot(
      collection(db, 'issues'),
      (snapshot) => {
        if (!map.current) return;

        snapshot.docChanges().forEach((change) => {
          const issue = { id: change.doc.id, ...change.doc.data() } as Issue;

          if (change.type === 'added') {
            const el = document.createElement('div');
            el.className = 'marker-container group cursor-pointer';

            const isResolved = issue.status === 'Resolved';
            const color = isResolved
              ? '#10b981'
              : issue.status === 'Hazard'
              ? '#ef4444'
              : CATEGORY_COLORS[issue.category] || '#2563eb';

            const markerDiv = document.createElement('div');
            markerDiv.className =
              'relative w-5 h-5 rounded-full border-2 border-white shadow-lg transition-transform duration-300 group-hover:scale-125 flex items-center justify-center';
            markerDiv.style.backgroundColor = color;
            markerDiv.style.boxShadow = `0 0 0 0 ${color}70`;
            if (isResolved) {
              markerDiv.style.boxShadow = `0 0 0 4px rgba(16, 185, 129, 0.25), 0 2px 8px rgba(16, 185, 129, 0.4)`;
              markerDiv.innerHTML =
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" class="w-3 h-3"><polyline points="20 6 9 17 4 12"></polyline></svg>';
            } else {
              markerDiv.style.animation = 'marker-pulse 2s infinite';
            }

            const tooltip = document.createElement('div');
            tooltip.className =
              'absolute -top-10 left-1/2 -translate-x-1/2 glass text-ink text-[10px] py-1 px-2 rounded-md opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-xl font-bold pointer-events-none';
            if (isResolved) {
              tooltip.innerHTML = `<span style="color:#10b981">✓ Resolved</span> · <span style="text-decoration:line-through;opacity:0.6">${issue.title}</span>`;
            } else {
              tooltip.innerText = `[${issue.category}] ${issue.title}`;
            }

            el.appendChild(markerDiv);
            el.appendChild(tooltip);

            el.addEventListener('click', () => {
              onIssueClick(issue);
            });

            const marker = new mapboxgl.Marker(el)
              .setLngLat([issue.location.lng, issue.location.lat])
              .addTo(map.current!);

            markersRef.current[issue.id] = { marker, issue };
          } else if (change.type === 'modified') {
            const entry = markersRef.current[issue.id];
            if (entry) {
              entry.issue = issue; // update stored issue
              const el = entry.marker.getElement();
              const markerDiv = el.querySelector('div') as HTMLElement;
              const tooltip = el.querySelectorAll('div')[1] as HTMLElement | undefined;
              if (markerDiv) {
                const isResolved = issue.status === 'Resolved';
                const newColor = isResolved
                  ? '#10b981'
                  : issue.status === 'Hazard'
                  ? '#ef4444'
                  : CATEGORY_COLORS[issue.category] || '#2563eb';
                markerDiv.style.backgroundColor = newColor;
                if (isResolved) {
                  markerDiv.style.animation = 'none';
                  markerDiv.style.boxShadow = `0 0 0 4px rgba(16, 185, 129, 0.25), 0 2px 8px rgba(16, 185, 129, 0.4)`;
                  markerDiv.innerHTML =
                    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" class="w-3 h-3"><polyline points="20 6 9 17 4 12"></polyline></svg>';
                  if (tooltip) {
                    tooltip.innerHTML = `<span style="color:#10b981">✓ Resolved</span> · <span style="text-decoration:line-through;opacity:0.6">${issue.title}</span>`;
                  }
                } else {
                  markerDiv.style.animation = 'marker-pulse 2s infinite';
                  markerDiv.style.boxShadow = `0 0 0 0 ${newColor}70`;
                  markerDiv.innerHTML = '';
                  if (tooltip) {
                    tooltip.innerText = `[${issue.category}] ${issue.title}`;
                  }
                }
              }
            }
          } else if (change.type === 'removed') {
            if (markersRef.current[issue.id]) {
              markersRef.current[issue.id].marker.remove();
              delete markersRef.current[issue.id];
            }
          }
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'issues');
      }
    );

    return () => {
      unsubscribe();
      if (map.current) {
        map.current.remove();
        map.current = null;
      }
    };
  }, [hasValidKey, lat, lng, onIssueClick, zoom]);

  if (!hasValidKey) {
    return (
      <div className={cn('flex items-center justify-center h-full bg-slate-50 p-8', className)}>
        <div className="text-center max-w-md glass p-8 rounded-2xl">
          <h2 className="text-xl font-bold mb-4">Mapbox Access Token Required</h2>
          <p className="text-sm text-slate-500 mb-6 font-medium">
            To view the interactive city map, please add your Mapbox Access Token to the project secrets.
          </p>
          <div className="text-left space-y-4 text-xs font-medium text-slate-600">
            <p><strong>1.</strong> Get an access token from mapbox.com.</p>
            <p><strong>2.</strong> Open <strong>Settings</strong> (⚙️) → <strong>Secrets</strong>.</p>
            <p><strong>3.</strong> Add <code>MAPBOX_ACCESS_TOKEN</code> as the secret name.</p>
          </div>
        </div>
      </div>
    );
  }

  const allActive = activeFilters.size === ALL_FILTERS.length;

  return (
    <div className={cn('w-full h-full relative overflow-hidden', className)}>
      <div ref={mapContainer} className="w-full h-full" />
      {/* Category Legend — clickable filter */}
      <div className="absolute top-24 right-6 glass-tinted rounded-2xl p-3.5 shadow-lg z-10">
        <div className="flex items-center justify-between mb-2.5">
          <p className="text-[10px] font-semibold text-ink-muted/60 uppercase tracking-wider">Filter</p>
          <button
            onClick={() =>
              setActiveFilters(allActive ? new Set() : new Set(ALL_FILTERS))
            }
            className="text-[9px] font-medium text-indigo-500 hover:text-indigo-700 transition-colors"
          >
            {allActive ? 'Clear all' : 'Show all'}
          </button>
        </div>
        <div className="space-y-1">
          {Object.entries(CATEGORY_COLORS).map(([cat, color]) => {
            const key = cat as FilterKey;
            const isActive = activeFilters.has(key);
            return (
              <button
                key={cat}
                onClick={() => toggleFilter(key)}
                className={cn(
                  'flex items-center gap-2 w-full px-2 py-1 rounded-lg transition-all text-left',
                  isActive ? 'bg-white/80 shadow-sm' : 'opacity-40 hover:opacity-70'
                )}
              >
                <div
                  className="w-3 h-3 rounded-full border border-white shadow-sm shrink-0"
                  style={{ backgroundColor: color }}
                />
                <span className="text-[11px] font-medium text-ink">{cat}</span>
              </button>
            );
          })}
          <button
            onClick={() => toggleFilter('Hazard')}
            className={cn(
              'flex items-center gap-2 w-full px-2 py-1 rounded-lg transition-all text-left',
              activeFilters.has('Hazard') ? 'bg-white/80 shadow-sm' : 'opacity-40 hover:opacity-70'
            )}
          >
            <div className="w-3 h-3 rounded-full border border-white shadow-sm bg-red-500 shrink-0" />
            <span className="text-[11px] font-medium text-ink">Hazard</span>
          </button>
          <div className="h-px bg-ink/5 my-1" />
          <button
            onClick={() => toggleFilter('Resolved')}
            className={cn(
              'flex items-center gap-2 w-full px-2 py-1 rounded-lg transition-all text-left',
              activeFilters.has('Resolved') ? 'bg-white/80 shadow-sm' : 'opacity-40 hover:opacity-70'
            )}
          >
            <div
              className="w-3 h-3 rounded-full border border-white shadow-sm bg-emerald-500 flex items-center justify-center shrink-0"
              style={{ boxShadow: '0 0 0 2px rgba(16,185,129,0.3)' }}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="white"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-2 h-2"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <span className="text-[11px] font-medium text-emerald-600">Resolved</span>
          </button>
        </div>
      </div>
    </div>
  );
};
