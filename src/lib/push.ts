import { callFunction } from './functions';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
}

export function isPushSupported(): boolean {
  return typeof Notification !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window;
}

// Erstellt (oder findet die bestehende) Push-Subscription und speichert sie serverseitig.
// pushManager.subscribe() gibt bei bereits bestehender Subscription einfach dieselbe zurück,
// daher ist der Aufruf beim stillen Re-Sync am App-Start unbedenklich.
export async function subscribeToPush(): Promise<void> {
  if (!isPushSupported()) {
    throw new Error('Push wird auf diesem Gerät nicht unterstützt.');
  }
  if (Notification.permission !== 'granted') {
    throw new Error('Push-Berechtigung fehlt.');
  }

  const publicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  if (!publicKey) {
    throw new Error('VITE_VAPID_PUBLIC_KEY ist nicht gesetzt.');
  }

  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
    });
  }

  const json = subscription.toJSON();
  await callFunction('save-subscription', { endpoint: json.endpoint, keys: json.keys });
}

export async function unsubscribeFromPush(): Promise<void> {
  if (!('serviceWorker' in navigator)) return;
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return;

  const endpoint = subscription.endpoint;
  await subscription.unsubscribe();
  await callFunction('delete-subscription', { endpoint });
}

// Beim App-Start aufgerufen: erneuert die Subscription still im Hintergrund, wenn Berechtigung
// bereits erteilt wurde. Schlägt sie fehl (z.B. Server nicht erreichbar), bleibt die App
// trotzdem benutzbar -- Push ist ein Zusatzfeature, kein Blocker.
export async function syncPushSubscription(): Promise<void> {
  if (!isPushSupported() || Notification.permission !== 'granted') return;
  try {
    await subscribeToPush();
  } catch (err) {
    console.warn('Push-Subscription konnte nicht synchronisiert werden.', err);
  }
}
