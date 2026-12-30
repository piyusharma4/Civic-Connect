import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed, X } from 'lucide-react';
import { useT } from '../lib/i18n';
import { sectorById } from '../lib/noida';
import { useStore } from '../lib/store';
import { IssueRow, pinColor } from '../ui/bits';
import { cn, getPosition } from '../lib/utils';

// OpenStreetMap's public tiles are fine for a pilot. Before real traffic, move to a paid or
// self-hosted tile source — the public servers are not meant for production load.
export const TILE_URL = import.meta.env.VITE_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const TILE_ATTR = import.meta.env.VITE_TILE_ATTRIBUTION || '&copy; OpenStreetMap contributors';

type Filter = 'all' | 'open' | 'fixed';

const SYMBOL = { open: '!', in_progress: '…', fix_submitted: '?', resolved: '✓' } as const;

export const MapScreen: React.FC<{ onOpen: (id: string) => void }> = ({ onOpen }) => {
  const { state } = useStore();
  const { t } = useT();
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const [filter, setFilter] = useState<Filter>('open');
  const [selected, setSelected] = useState<string | null>(null);

  const shown = useMemo(
    () =>
      state.issues.filter((i) =>
        filter === 'all' ? true : filter === 'fixed' ? i.status === 'resolved' : i.status !== 'resolved',
      ),
    [state.issues, filter],
  );

  useEffect(() => {
    if (!el.current || map.current) return;
    const home = sectorById(state.user.sectorId);
    const m = L.map(el.current, { zoomControl: false, attributionControl: true }).setView([home.lat, home.lng], 14);
    L.tileLayer(TILE_URL, { attribution: TILE_ATTR, maxZoom: 19 }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    m.on('click', () => setSelected(null));
    map.current = m;
    const timer = setTimeout(() => m.invalidateSize(), 150);
    return () => {
      clearTimeout(timer);
      m.remove();
      map.current = null;
    };
    // Map is created once; the home sector only sets the first view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const group = layer.current;
    if (!group) return;
    group.clearLayers();
    for (const i of shown) {
      const active = i.id === selected;
      const size = active ? 38 : 30;
      const icon = L.divIcon({
        className: '',
        iconSize: [size, size],
        iconAnchor: [size / 2, size],
        html: `<div class="cc-pin${active ? ' is-active' : ''}" style="background:${pinColor(i)}"><span>${SYMBOL[i.status]}</span></div>`,
      });
      L.marker([i.lat, i.lng], { icon, zIndexOffset: active ? 1000 : 0 })
        .on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          setSelected(i.id);
        })
        .addTo(group);
    }
  }, [shown, selected]);

  const sel = state.issues.find((i) => i.id === selected);

  const locate = async () => {
    const p = await getPosition();
    if (p && map.current) map.current.flyTo([p.lat, p.lng], 16);
  };

  const filters: { id: Filter; label: string }[] = [
    { id: 'open', label: t('open') },
    { id: 'fixed', label: t('fixed') },
    { id: 'all', label: t('all') },
  ];

  return (
    <div className="relative h-full">
      <div ref={el} className="isolate h-full w-full" />

      <div className="safe-top pointer-events-none absolute inset-x-0 top-0 z-10 flex gap-2 p-3">
        {filters.map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={cn(
              'pointer-events-auto h-9 rounded-full px-4 text-[13px] font-semibold shadow-md transition',
              filter === f.id ? 'bg-ink text-white' : 'bg-card text-muted',
            )}
          >
            {f.label}
            <span className="ml-1.5 opacity-60">
              {f.id === 'all'
                ? state.issues.length
                : state.issues.filter((i) => (f.id === 'fixed' ? i.status === 'resolved' : i.status !== 'resolved')).length}
            </span>
          </button>
        ))}
      </div>

      <button
        onClick={locate}
        aria-label={t('rp_use_gps')}
        className={cn(
          'absolute right-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-card text-brand-700 shadow-lg',
          sel ? 'bottom-[136px]' : 'bottom-6',
        )}
      >
        <LocateFixed className="h-5 w-5" />
      </button>

      {sel && (
        <div className="absolute inset-x-3 bottom-3 z-10">
          <div className="relative rounded-2xl shadow-xl">
            <IssueRow issue={sel} onClick={() => onOpen(sel.id)} />
            <button
              onClick={() => setSelected(null)}
              aria-label="Close"
              className="absolute -right-1.5 -top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-ink text-white shadow"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
