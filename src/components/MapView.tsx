import React, { useEffect, useRef, useState } from 'react';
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

interface MapViewProps {
  onIssueClick: (issue: Issue) => void;
  className?: string;
}

export const MapView: React.FC<MapViewProps> = ({ onIssueClick, className }) => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<{ [key: string]: mapboxgl.Marker }>({});
  const [lng] = useState(77.0588);
  const [lat] = useState(28.5873);
  const [zoom] = useState(14);

  useEffect(() => {
    if (!hasValidKey || !mapContainer.current) return;
    if (map.current) return;

    mapboxgl.accessToken = ACCESS_TOKEN;
    
    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/light-v11',
      center: [lng, lat],
      zoom: zoom,
      antialias: true
    });

    const unsubscribe = onSnapshot(collection(db, 'issues'), (snapshot) => {
      if (!map.current) return;

      snapshot.docChanges().forEach((change) => {
        const issue = { id: change.doc.id, ...change.doc.data() } as Issue;

        if (change.type === 'added') {
          const el = document.createElement('div');
          el.className = 'marker-container group cursor-pointer';

          const color = issue.status === 'Hazard' ? '#ef4444' : (CATEGORY_COLORS[issue.category] || '#2563eb');

          const markerDiv = document.createElement('div');
          markerDiv.className = 'w-5 h-5 rounded-full border-2 border-white shadow-lg transition-transform duration-300 group-hover:scale-125';
          markerDiv.style.backgroundColor = color;
          markerDiv.style.boxShadow = `0 0 0 0 ${color}70`;
          markerDiv.style.animation = 'marker-pulse 2s infinite';

          const tooltip = document.createElement('div');
          tooltip.className = "absolute -top-10 left-1/2 -translate-x-1/2 glass text-ink text-[10px] py-1 px-2 rounded-md opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-xl font-bold pointer-events-none";
          tooltip.innerText = `[${issue.category}] ${issue.title}`;
          
          el.appendChild(markerDiv);
          el.appendChild(tooltip);

          el.addEventListener('click', () => {
            onIssueClick(issue);
          });

          const marker = new mapboxgl.Marker(el)
            .setLngLat([issue.location.lng, issue.location.lat])
            .addTo(map.current!);
          
          markersRef.current[issue.id] = marker;
        } else if (change.type === 'modified') {
          const marker = markersRef.current[issue.id];
          if (marker) {
            const el = marker.getElement();
            const markerDiv = el.querySelector('div > div') as HTMLElement;
            if (markerDiv) {
              const newColor = issue.status === 'Hazard' ? '#ef4444' : (CATEGORY_COLORS[issue.category] || '#2563eb');
              markerDiv.style.backgroundColor = newColor;
              markerDiv.style.boxShadow = `0 0 0 0 ${newColor}70`;
            }
          }
        } else if (change.type === 'removed') {
          if (markersRef.current[issue.id]) {
            markersRef.current[issue.id].remove();
            delete markersRef.current[issue.id];
          }
        }
      });
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'issues');
    });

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
      <div className={cn("flex items-center justify-center h-full bg-slate-50 p-8", className)}>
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

  return (
    <div className={cn("w-full h-full relative overflow-hidden", className)}>
      <div ref={mapContainer} className="w-full h-full" />
      {/* Category Legend */}
      <div className="absolute bottom-6 right-6 glass rounded-xl p-3 shadow-lg z-10">
        <p className="text-[9px] font-bold uppercase tracking-widest text-ink-muted/50 mb-2">Categories</p>
        <div className="space-y-1.5">
          {Object.entries(CATEGORY_COLORS).map(([cat, color]) => (
            <div key={cat} className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full border border-white shadow-sm" style={{ backgroundColor: color }} />
              <span className="text-[10px] font-bold text-ink">{cat}</span>
            </div>
          ))}
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full border border-white shadow-sm bg-red-500" />
            <span className="text-[10px] font-bold text-ink">Hazard</span>
          </div>
        </div>
      </div>
    </div>
  );
};
