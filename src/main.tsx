import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import firebaseConfig from '../firebase-applet-config.json';
import App from './App';
import { connectShared } from './lib/backend/firebase';
import { StoreProvider } from './lib/store';
import './index.css';

const connect = () => connectShared({ config: firebaseConfig });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider connect={connect}>
      <App />
    </StoreProvider>
  </StrictMode>,
);

// The installed web version works offline. The Android app ships its files inside the APK.
if (!Capacitor.isNativePlatform() && 'serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
