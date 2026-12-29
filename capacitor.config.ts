import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'in.civicconnect.app',
  appName: 'Civic Connect',
  webDir: 'dist',
  android: {
    // OpenStreetMap asks every app to name itself when it loads map tiles.
    appendUserAgent: 'CivicConnect/1.0',
  },
  plugins: {
    LocalNotifications: { iconColor: '#0E7C66' },
  },
};

export default config;
