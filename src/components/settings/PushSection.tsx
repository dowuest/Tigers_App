import { useEffect, useState } from 'react';
import { isPushSupported, subscribeToPush, unsubscribeFromPush } from '../../lib/push';
import { needsIOSInstallInstructions } from '../../lib/platform';
import { callFunction } from '../../lib/functions';

export default function PushSection() {
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const showIOSInstall = needsIOSInstallInstructions();
  const supported = isPushSupported();

  useEffect(() => {
    if (!supported) return;
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setSubscribed(!!sub && Notification.permission === 'granted'));
  }, [supported]);

  async function handleToggle() {
    setMessage(null);
    setBusy(true);
    try {
      if (subscribed) {
        await unsubscribeFromPush();
        setSubscribed(false);
      } else {
        if (Notification.permission !== 'granted') {
          const result = await Notification.requestPermission();
          if (result !== 'granted') {
            setMessage('Push-Berechtigung wurde nicht erteilt.');
            return;
          }
        }
        await subscribeToPush();
        setSubscribed(true);
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Aktion fehlgeschlagen.');
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setMessage(null);
    setBusy(true);
    try {
      await callFunction('send-push', { target: 'self' });
      setMessage('Testbenachrichtigung gesendet — schau in deine Benachrichtigungen.');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Testbenachrichtigung fehlgeschlagen.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 rounded-2xl bg-tiger-card p-4">
      <p className="text-sm font-semibold text-white">Push-Benachrichtigungen</p>

      {showIOSInstall ? (
        <p className="mt-1 text-sm text-white/60">
          Erst zum Home-Bildschirm hinzufügen (siehe Installation oben), dann kann Push aktiviert werden.
        </p>
      ) : !supported ? (
        <p className="mt-1 text-sm text-white/60">Dieses Gerät unterstützt keine Push-Benachrichtigungen.</p>
      ) : (
        <>
          <div className="mt-3 flex items-center justify-between">
            <span className="text-sm text-white/70">{subscribed ? 'Aktiviert' : 'Deaktiviert'}</span>
            <button
              onClick={handleToggle}
              disabled={busy}
              className={`rounded-full px-4 py-1.5 text-sm font-bold transition active:scale-95 disabled:opacity-50 ${
                subscribed ? 'border border-white/20 text-white/70' : 'bg-tiger-yellow text-tiger-black'
              }`}
            >
              {subscribed ? 'Push aus' : 'Push an'}
            </button>
          </div>
          {subscribed && (
            <button
              onClick={sendTest}
              disabled={busy}
              className="mt-3 w-full rounded-xl border border-white/15 py-2.5 text-sm font-medium text-white/80 active:scale-95 disabled:opacity-50"
            >
              Testbenachrichtigung senden
            </button>
          )}
        </>
      )}

      {message && <p className="mt-3 text-sm text-tiger-ice">{message}</p>}
    </div>
  );
}
