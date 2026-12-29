import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { AlertTriangle, ArrowRight, CheckCircle2, ImagePlus, LocateFixed, MapPin } from 'lucide-react';
import { getPosition } from '../lib/device';
import { useT } from '../lib/i18n';
import { CATEGORIES, distanceM, inNoida, isSector, sectorCentre, suggestSector } from '../lib/noida';
import { useStore } from '../lib/store';
import type { CategoryId } from '../lib/types';
import { CAT_ICON, CameraTile, PhotoButton, PrimaryButton, Sheet } from '../ui/bits';
import { cn } from '../lib/utils';
import { TILE_ATTR, TILE_URL } from './MapScreen';

const DUPLICATE_RADIUS_M = 60;

export const Report: React.FC<{ onClose: () => void; onOpen: (id: string) => void }> = ({ onClose, onOpen }) => {
  const { settings, issues, addReport } = useStore();
  const { t, lang } = useT();
  const home = sectorCentre(settings.sectorId);

  const [step, setStep] = useState(1);
  const [photo, setPhoto] = useState<string>();
  const [category, setCategory] = useState<CategoryId | null>(null);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [landmark, setLandmark] = useState('');
  /** null until the person types one; then their number wins over the suggestion. */
  const [typedSector, setTypedSector] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pos, setPos] = useState({ lat: home.lat, lng: home.lng });
  const [doneId, setDoneId] = useState<string | null>(null);

  const mapEl = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);

  const locate = async () => {
    const p = await getPosition();
    if (p && inNoida(p.lat, p.lng)) {
      setPos({ lat: p.lat, lng: p.lng });
      map.current?.setView([p.lat, p.lng], 17);
    }
  };

  // Ask for GPS as soon as the flow opens so the pin is already right by step 3.
  useEffect(() => {
    locate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (step !== 3 || !mapEl.current) return;
    const m = L.map(mapEl.current, { zoomControl: false }).setView([pos.lat, pos.lng], 16);
    L.tileLayer(TILE_URL, { attribution: TILE_ATTR, maxZoom: 19 }).addTo(m);
    m.on('moveend', () => {
      const c = m.getCenter();
      setPos({ lat: c.lat, lng: c.lng });
    });
    map.current = m;
    const timer = setTimeout(() => m.invalidateSize(), 300);
    return () => {
      clearTimeout(timer);
      m.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const inside = inNoida(pos.lat, pos.lng);
  const sector = typedSector ?? suggestSector(pos.lat, pos.lng) ?? settings.sectorId;

  const duplicate = useMemo(() => {
    if (!category) return undefined;
    return issues.find(
      (i) => i.status !== 'resolved' && i.category === category && distanceM(i.lat, i.lng, pos.lat, pos.lng) < DUPLICATE_RADIUS_M,
    );
  }, [issues, category, pos]);

  const submit = async () => {
    if (!category || !inside || !isSector(sector) || saving) return;
    setSaving(true);
    const cat = CATEGORIES.find((c) => c.id === category)!;
    const id = await addReport({
      category, title: title.trim() || cat.defaultTitle[lang], note, landmark,
      lat: pos.lat, lng: pos.lng, sectorId: String(+sector), photo,
    });
    setSaving(false);
    if (id) setDoneId(id);
  };

  if (doneId) {
    return (
      <Sheet onClose={onClose} z={50}>
        <div className="flex min-h-full flex-col items-center px-6 pb-6 pt-10 text-center">
          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-brand-50">
            <CheckCircle2 className="h-11 w-11 text-brand-600" />
          </span>
          <h2 className="mt-5 text-2xl font-extrabold tracking-tight">{t('rp_done_h')}</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">{t('rp_done_s')}</p>
          <div className="mt-auto w-full space-y-2.5 pt-10">
            <PrimaryButton onClick={() => onOpen(doneId)}>
              {t('rp_view')}
              <ArrowRight className="h-4 w-4" />
            </PrimaryButton>
            <button onClick={onClose} className="h-11 w-full text-sm font-semibold text-muted">
              {t('done')}
            </button>
          </div>
        </div>
      </Sheet>
    );
  }

  const footer =
    step === 1 ? (
      <PrimaryButton onClick={() => setStep(2)} tone={photo ? 'brand' : 'plain'}>
        {photo ? t('next') : t('rp_skip')}
        <ArrowRight className="h-4 w-4" />
      </PrimaryButton>
    ) : step === 2 ? (
      <PrimaryButton onClick={() => setStep(3)} disabled={!category}>
        {t('next')}
        <ArrowRight className="h-4 w-4" />
      </PrimaryButton>
    ) : (
      <PrimaryButton onClick={submit} disabled={!inside || !isSector(sector) || saving}>
        {t('submit')}
      </PrimaryButton>
    );

  return (
    <Sheet
      title={t('rp_title')}
      subtitle={t('rp_step', { n: step })}
      onClose={onClose}
      onBack={step > 1 ? () => setStep(step - 1) : undefined}
      footer={<div className="pb-2">{footer}</div>}
      z={50}
    >
      <div className="flex h-1 bg-line">
        <div className="bg-brand-600 transition-all" style={{ width: `${(step / 3) * 100}%` }} />
      </div>

      {step === 1 && (
        <div className="p-4">
          <h3 className="text-xl font-extrabold tracking-tight">{t('rp_photo_h')}</h3>
          <p className="mt-1 text-sm text-muted">{t('rp_photo_s')}</p>
          <div className="mt-4">
            <CameraTile photo={photo} onPhoto={setPhoto} label={t('take_photo')} retake={t('retake')} />
          </div>
          {!photo && (
            <PhotoButton
              camera={false}
              onPhoto={setPhoto}
              className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-brand-700"
            >
              <ImagePlus className="h-4 w-4" />
              {t('rp_gallery')}
            </PhotoButton>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="p-4">
          <h3 className="text-xl font-extrabold tracking-tight">{t('rp_what_h')}</h3>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {CATEGORIES.map((c) => {
              const Icon = CAT_ICON[c.id];
              const on = category === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setCategory(c.id)}
                  className={cn(
                    'flex items-center gap-3 rounded-2xl border-2 bg-card p-3 text-left transition',
                    on ? 'border-brand-600 bg-brand-50' : 'border-line',
                  )}
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl" style={{ background: c.tint }}>
                    <Icon className="h-5.5 w-5.5" style={{ color: c.color }} />
                  </span>
                  <span className="text-sm font-semibold leading-tight">{c.label[lang]}</span>
                </button>
              );
            })}
          </div>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={80}
            placeholder={t('rp_title_ph')}
            className="mt-4 h-12 w-full rounded-xl border border-line bg-card px-4 text-[15px] outline-none focus:border-brand-600"
          />
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder={t('rp_note_ph')}
            className="mt-2.5 w-full rounded-xl border border-line bg-card px-4 py-3 text-[15px] outline-none focus:border-brand-600"
          />
        </div>
      )}

      {step === 3 && (
        <div className="flex h-full flex-col">
          <div className="px-4 pb-3 pt-4">
            <h3 className="text-xl font-extrabold tracking-tight">{t('rp_where_h')}</h3>
            <p className="mt-1 text-sm text-muted">{t('rp_where_s')}</p>
          </div>
          <div className="relative min-h-[240px] flex-1">
            <div ref={mapEl} className="isolate absolute inset-0" />
            <MapPin
              className="pointer-events-none absolute left-1/2 top-1/2 z-10 h-10 w-10 -translate-x-1/2 -translate-y-full fill-brand-600 text-white drop-shadow-lg"
              strokeWidth={1.5}
            />
            <button
              onClick={locate}
              className="absolute bottom-3 right-3 z-10 flex h-10 items-center gap-1.5 rounded-full bg-card px-3.5 text-[13px] font-semibold text-brand-700 shadow-lg"
            >
              <LocateFixed className="h-4 w-4" />
              {t('rp_use_gps')}
            </button>
          </div>
          <div className="space-y-3 p-4">
            {inside ? (
              <label className="flex items-center gap-2 text-sm font-semibold text-brand-700">
                <MapPin className="h-4 w-4" />
                {t('rp_sector')}
                <input
                  value={sector}
                  inputMode="numeric"
                  onChange={(e) => setTypedSector(e.target.value.replace(/\D/g, '').slice(0, 3))}
                  className="h-10 w-20 rounded-xl border border-line bg-card px-3 text-ink outline-none focus:border-brand-600"
                />
              </label>
            ) : (
              <p className="flex items-start gap-2 rounded-xl bg-late-bg p-3 text-sm font-medium text-late">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                {t('rp_outside')}
              </p>
            )}
            <input
              value={landmark}
              onChange={(e) => setLandmark(e.target.value)}
              maxLength={60}
              placeholder={t('rp_landmark_ph')}
              className="h-12 w-full rounded-xl border border-line bg-card px-4 text-[15px] outline-none focus:border-brand-600"
            />
            {duplicate && (
              <div className="rounded-xl border border-open/25 bg-open-bg p-3">
                <p className="text-sm font-bold text-open">{t('rp_dupe_h')}</p>
                <p className="mt-0.5 text-xs text-ink/70">
                  “{duplicate.title}” · {t('rp_dupe_s')}
                </p>
                <button onClick={() => onOpen(duplicate.id)} className="mt-2 text-sm font-bold text-open underline underline-offset-2">
                  {t('rp_dupe_open')} →
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </Sheet>
  );
};
