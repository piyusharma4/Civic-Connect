import React, { useState, useRef, useEffect, useCallback } from 'react';
import { X, Camera, MapPin, Send, ShieldCheck, Loader2, AlertCircle, CheckCircle2, Navigation } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/src/lib/utils';
import { db, collection, addDoc, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import mapboxgl from 'mapbox-gl';

const ACCESS_TOKEN = process.env.MAPBOX_ACCESS_TOKEN || '';

// Center of allowed area (Dwarka Sector 10)
const AREA_CENTER = { lat: 28.5873, lng: 77.0588 };
// Max allowed radius in km
const MAX_RADIUS_KM = 5;

function getDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

interface ReportIssueProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ReportIssue: React.FC<ReportIssueProps> = ({ isOpen, onClose }) => {
  const { user, profile } = useAuth();
  const categories = ['Roads', 'Sanitation', 'Lighting', 'Parks'];
  const [selectedCategory, setSelectedCategory] = useState('Lighting');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  // Location state
  const [pinLat, setPinLat] = useState(AREA_CENTER.lat);
  const [pinLng, setPinLng] = useState(AREA_CENTER.lng);
  const [pinAddress, setPinAddress] = useState('Dwarka Sector 10');
  const [isWithinRadius, setIsWithinRadius] = useState(true);
  const [userLocationVerified, setUserLocationVerified] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markerRef = useRef<mapboxgl.Marker | null>(null);

  const updatePin = useCallback((lat: number, lng: number) => {
    setPinLat(lat);
    setPinLng(lng);
    const dist = getDistanceKm(lat, lng, AREA_CENTER.lat, AREA_CENTER.lng);
    setIsWithinRadius(dist <= MAX_RADIUS_KM);

    // Reverse geocode for address
    fetch(
      `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?access_token=${ACCESS_TOKEN}&limit=1`
    )
      .then((r) => r.json())
      .then((data) => {
        if (data.features?.[0]) {
          setPinAddress(data.features[0].place_name || `${lat.toFixed(4)}, ${lng.toFixed(4)}`);
        }
      })
      .catch(() => {
        setPinAddress(`${lat.toFixed(4)}, ${lng.toFixed(4)}`);
      });
  }, []);

  // Initialize map when panel opens
  useEffect(() => {
    if (!isOpen || !mapContainer.current || !ACCESS_TOKEN) return;

    // Small delay to let the slide-in animation finish
    const timer = setTimeout(() => {
      if (mapRef.current || !mapContainer.current) return;

      mapboxgl.accessToken = ACCESS_TOKEN;
      const m = new mapboxgl.Map({
        container: mapContainer.current,
        style: 'mapbox://styles/mapbox/streets-v12',
        center: [pinLng, pinLat],
        zoom: 15,
      });

      m.addControl(new mapboxgl.NavigationControl(), 'top-right');

      // Draggable marker
      const marker = new mapboxgl.Marker({ draggable: true, color: '#2563eb' })
        .setLngLat([pinLng, pinLat])
        .addTo(m);

      marker.on('dragend', () => {
        const lngLat = marker.getLngLat();
        updatePin(lngLat.lat, lngLat.lng);
      });

      // Click map to move marker
      m.on('click', (e) => {
        marker.setLngLat(e.lngLat);
        updatePin(e.lngLat.lat, e.lngLat.lng);
      });

      // Draw radius circle
      m.on('load', () => {
        const circleCoords = [];
        for (let i = 0; i <= 64; i++) {
          const angle = (i / 64) * 2 * Math.PI;
          const dx = (MAX_RADIUS_KM / 111.32) * Math.cos(angle);
          const dy = (MAX_RADIUS_KM / (111.32 * Math.cos((AREA_CENTER.lat * Math.PI) / 180))) * Math.sin(angle);
          circleCoords.push([AREA_CENTER.lng + dy, AREA_CENTER.lat + dx]);
        }
        circleCoords.push(circleCoords[0]); // close the ring

        m.addSource('radius-circle', {
          type: 'geojson',
          data: {
            type: 'Feature',
            properties: {},
            geometry: { type: 'Polygon', coordinates: [circleCoords] },
          },
        });

        m.addLayer({
          id: 'radius-fill',
          type: 'fill',
          source: 'radius-circle',
          paint: { 'fill-color': '#2563eb', 'fill-opacity': 0.05 },
        });

        m.addLayer({
          id: 'radius-border',
          type: 'line',
          source: 'radius-circle',
          paint: { 'line-color': '#2563eb', 'line-width': 2, 'line-dasharray': [2, 2], 'line-opacity': 0.4 },
        });
      });

      mapRef.current = m;
      markerRef.current = marker;
    }, 400);

    return () => {
      clearTimeout(timer);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
  }, [isOpen]);

  // Get user's real GPS location
  const getUserLocation = () => {
    if (!navigator.geolocation) {
      setLocationError('Geolocation not supported by your browser');
      return;
    }
    setIsLocating(true);
    setLocationError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const dist = getDistanceKm(latitude, longitude, AREA_CENTER.lat, AREA_CENTER.lng);

        if (dist > MAX_RADIUS_KM) {
          setLocationError(`You are ${dist.toFixed(1)}km away from the service area (max ${MAX_RADIUS_KM}km). You can still pin a location on the map within the allowed zone.`);
          setUserLocationVerified(false);
        } else {
          setUserLocationVerified(true);
          setLocationError(null);
          // Move map and pin to user location
          if (mapRef.current && markerRef.current) {
            mapRef.current.flyTo({ center: [longitude, latitude], zoom: 16 });
            markerRef.current.setLngLat([longitude, latitude]);
          }
          updatePin(latitude, longitude);
        }
        setIsLocating(false);
      },
      (err) => {
        setLocationError('Could not get your location. Please pin the location manually on the map.');
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = async () => {
    if (!user || !profile) return;
    if (!title || !description) {
      alert('Please fill in all fields');
      return;
    }
    if (!isWithinRadius) {
      alert('The pinned location is outside the allowed service area. Please move the pin within the blue circle.');
      return;
    }

    setIsSubmitting(true);
    try {
      const newIssue = {
        title,
        description,
        status: 'Reported',
        location: {
          lat: pinLat,
          lng: pinLng,
          address: pinAddress,
        },
        category: selectedCategory,
        upvotes: 0,
        upvotedBy: [],
        author: profile.displayName,
        authorUid: user.uid,
        timestamp: new Date().toISOString(),
        imageUrl: imageUrl || `https://picsum.photos/seed/${Math.random()}/800/600`,
        comments: [],
      };

      await addDoc(collection(db, 'issues'), newIssue);
      onClose();
      // Reset form
      setTitle('');
      setDescription('');
      setImageUrl(null);
      setPinLat(AREA_CENTER.lat);
      setPinLng(AREA_CENTER.lng);
      setPinAddress('Dwarka Sector 10');
      setUserLocationVerified(false);
      setLocationError(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'issues');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleImageUpload = () => {
    const mockUrl = `https://picsum.photos/seed/${Math.random()}/800/600`;
    setImageUrl(mockUrl);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-ink/20 backdrop-blur-sm z-[60]"
          />
          <motion.main
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed inset-y-0 right-0 w-full max-w-lg z-[70] bg-white shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="p-6 border-b border-ink/5 flex items-center justify-between shrink-0">
              <h1 className="text-xl font-bold tracking-tight text-ink">Report New Issue</h1>
              <button
                onClick={onClose}
                className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-ink/5 transition-colors"
              >
                <X className="w-5 h-5 text-ink-muted" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Image upload */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-ink-muted/50 mb-3">
                  Evidence & Documentation
                </label>
                <div onClick={handleImageUpload} className="relative group cursor-pointer">
                  <div className="w-full aspect-video rounded-xl border-2 border-dashed border-ink/10 bg-surface-low flex flex-col items-center justify-center overflow-hidden transition-all duration-300 group-hover:bg-surface-highest/30">
                    {imageUrl ? (
                      <img src={imageUrl} alt="Evidence" className="w-full h-full object-cover" />
                    ) : (
                      <>
                        <Camera className="w-8 h-8 text-ink-muted/30 mb-2" />
                        <span className="text-sm font-medium text-ink-muted/60">Upload Evidence</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Title & description */}
              <div className="space-y-4">
                <div className="relative">
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-ink-muted/50 mb-1">
                    Issue Subject
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Title (Short & Clear)"
                    className="w-full bg-transparent border-0 border-b border-ink/10 py-2 focus:ring-0 focus:border-accent-primary transition-colors text-lg font-medium text-ink placeholder:text-ink/20"
                  />
                </div>
                <div className="relative">
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-ink-muted/50 mb-1">
                    Detailed Observations
                  </label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Description"
                    rows={2}
                    className="w-full bg-transparent border-0 border-b border-ink/10 py-2 focus:ring-0 focus:border-accent-primary transition-colors text-ink-muted resize-none placeholder:text-ink/20"
                  />
                </div>
              </div>

              {/* Category */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-ink-muted/50 mb-3">
                  Select Category
                </label>
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={cn(
                        'px-4 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 border',
                        selectedCategory === cat
                          ? 'bg-accent-primary text-white border-accent-primary shadow-md shadow-accent-primary/20'
                          : 'border-ink/10 text-ink-muted hover:bg-surface-low'
                      )}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Location Picker */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-ink-muted/50">
                    Pin Location
                  </label>
                  <button
                    onClick={getUserLocation}
                    disabled={isLocating}
                    className="flex items-center gap-1.5 text-[10px] font-bold text-blue-600 hover:text-blue-700 transition-colors disabled:opacity-50"
                  >
                    {isLocating ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Navigation className="w-3 h-3" />
                    )}
                    Use My Location
                  </button>
                </div>

                {/* Map */}
                <div className="w-full h-48 rounded-xl overflow-hidden border border-ink/10 relative">
                  {ACCESS_TOKEN ? (
                    <div ref={mapContainer} className="w-full h-full" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-surface-low text-xs text-ink-muted">
                      Map requires Mapbox token
                    </div>
                  )}
                </div>

                <p className="text-[9px] text-ink-muted/50 mt-2 font-medium">
                  Drag the pin or click the map to set the exact location. Blue circle shows the allowed area.
                </p>

                {/* Location status */}
                <div className="mt-2 space-y-2">
                  {locationError && (
                    <div className="flex items-start gap-2 bg-amber-50 border border-amber-100 rounded-lg p-2.5">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                      <p className="text-[10px] text-amber-700 font-medium">{locationError}</p>
                    </div>
                  )}

                  <div className="bg-surface-low rounded-xl p-3 flex gap-3 items-center">
                    <div className="w-10 h-10 rounded-lg bg-surface-highest flex items-center justify-center shrink-0">
                      <MapPin className="w-5 h-5 text-blue-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        {isWithinRadius ? (
                          <span className="inline-flex items-center gap-1 bg-white px-2 py-0.5 rounded text-[8px] font-bold text-emerald-600 border border-emerald-100 uppercase tracking-tighter">
                            <CheckCircle2 className="w-3 h-3" />
                            Within Service Area
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 bg-white px-2 py-0.5 rounded text-[8px] font-bold text-red-600 border border-red-100 uppercase tracking-tighter">
                            <AlertCircle className="w-3 h-3" />
                            Outside Service Area
                          </span>
                        )}
                        {userLocationVerified && (
                          <span className="inline-flex items-center gap-1 bg-white px-2 py-0.5 rounded text-[8px] font-bold text-blue-600 border border-blue-100 uppercase tracking-tighter">
                            <ShieldCheck className="w-3 h-3" />
                            GPS Verified
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-ink font-medium truncate">{pinAddress}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-6 border-t border-ink/5 shrink-0">
              <button
                onClick={handleSubmit}
                disabled={isSubmitting || !isWithinRadius}
                className="w-full bg-gradient-to-r from-indigo-600 to-purple-500 text-white py-4 rounded-xl font-semibold text-base flex items-center justify-center gap-3 transition-all duration-300 hover:scale-[1.01] active:scale-[0.98] shadow-xl shadow-indigo-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Submit Report'}
                {!isSubmitting && <Send className="w-5 h-5" />}
              </button>

              <p className="text-center text-[9px] text-ink-muted/40 mt-4 uppercase tracking-widest font-medium">
                Submitting as {profile?.displayName} • {new Date().toLocaleTimeString()}
              </p>
            </div>
          </motion.main>
        </>
      )}
    </AnimatePresence>
  );
};
