/** Everything that behaves differently inside the Android app and in a browser. */
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Share } from '@capacitor/share';

export const isNative = () => Capacitor.isNativePlatform();

export interface Position {
  lat: number;
  lng: number;
}

export async function getPosition(timeoutMs = 8000): Promise<Position | null> {
  const options = { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 30000 };
  if (isNative()) {
    try {
      const p = await Geolocation.getCurrentPosition(options);
      return { lat: p.coords.latitude, lng: p.coords.longitude };
    } catch {
      return null; // permission refused or location off
    }
  }
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(null),
      options,
    );
  });
}

/** Opens WhatsApp, the dialler or a website outside the app. */
export function openExternal(url: string) {
  if (url.startsWith('tel:')) window.location.href = url;
  else window.open(url, '_blank', 'noopener');
}

/** Share sheet on the phone; WhatsApp link in a browser. */
export async function shareText(text: string) {
  if (isNative()) {
    try {
      await Share.share({ text });
    } catch {
      // The person closed the share sheet.
    }
    return;
  }
  openExternal(`https://wa.me/?text=${encodeURIComponent(text)}`);
}

/** Share a report photo, so it can be attached to the WhatsApp complaint. */
export async function sharePhoto(dataUrl: string, text: string) {
  if (isNative()) {
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    const file = await Filesystem.writeFile({
      path: 'complaint.jpg',
      data: dataUrl.slice(dataUrl.indexOf(',') + 1),
      directory: Directory.Cache,
    });
    try {
      await Share.share({ text, files: [file.uri] });
    } catch {
      // Share sheet closed.
    }
    return;
  }
  const blob = await (await fetch(dataUrl)).blob();
  const file = new File([blob], 'complaint.jpg', { type: 'image/jpeg' });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], text }).catch(() => {});
  } else {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'complaint.jpg';
    a.click();
  }
}

/** Stable positive number for a report, so its reminder can be replaced or cancelled. */
export function reminderId(issueId: string) {
  let h = 0;
  for (const c of issueId) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h) || 1;
}

/** Phone notification on the day a follow-up is due. Does nothing in a browser. */
export async function setReminder(issueId: string, at: number | null, title: string, body: string) {
  if (!isNative()) return;
  try {
    const id = reminderId(issueId);
    await LocalNotifications.cancel({ notifications: [{ id }] });
    if (!at || at <= Date.now()) return;
    let perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') perm = await LocalNotifications.requestPermissions();
    if (perm.display !== 'granted') return;
    await LocalNotifications.schedule({ notifications: [{ id, title, body, schedule: { at: new Date(at) } }] });
  } catch {
    // Notifications are a convenience; the app still lists what is due.
  }
}
