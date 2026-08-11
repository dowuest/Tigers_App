import { useState } from 'react';
import { needsIOSInstallInstructions } from '../../lib/platform';
import { subscribeToPush } from '../../lib/push';

interface PushStepProps {
  onFinish: () => void;
}

export default function PushStep({ onFinish }: PushStepProps) {
  const [permission, setPermission] = useState<NotificationPermission | null>(
    typeof Notification !== 'undefined' ? Notification.permission : null,
  );
  const [error, setError] = useState<string | null>(null);
  const showIOSInstructions = needsIOSInstallInstructions();

  async function requestPush() {
    if (typeof Notification === 'undefined') return;
    setError(null);
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === 'granted') {
      try {
        await subscribeToPush();
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Push konnte nicht aktiviert werden.');
      }
    }
  }

  return (
    <div className="w-full max-w-sm animate-pop-in text-center">
      <div className="text-6xl">🔔</div>
      <h1 className="mt-4 font-display text-3xl font-bold text-tiger-yellow">Bleib auf dem Laufenden</h1>
      <p className="mt-2 text-white/70">
        Push-Benachrichtigungen zeigen dir sofort, wenn ein Spiel frei wird, jemand es sich schnappt, oder
        wenn dein Matchtag beginnt.
      </p>

      {showIOSInstructions ? (
        <div className="mt-8 rounded-2xl border-2 border-tiger-yellow bg-tiger-card p-5 text-left">
          <p className="font-display text-lg font-bold text-tiger-yellow">📲 Erst installieren!</p>
          <p className="mt-2 text-sm text-white/80">
            Push funktioniert auf dem iPhone nur, wenn die App zum Home-Bildschirm hinzugefügt wurde:
          </p>
          <ol className="mt-3 space-y-2 text-sm text-white/80">
            <li>1. Tippe unten auf <strong>Teilen</strong> (□↑) in Safari.</li>
            <li>2. Wähle <strong>„Zum Home-Bildschirm"</strong>.</li>
            <li>3. Öffne die App danach vom Home-Bildschirm aus neu.</li>
          </ol>
          <button
            onClick={onFinish}
            className="mt-5 w-full rounded-xl bg-tiger-yellow py-3 font-bold text-tiger-black active:scale-95"
          >
            Verstanden
          </button>
        </div>
      ) : (
        <div className="mt-8 flex flex-col gap-3">
          {permission === 'granted' ? (
            <p className="rounded-2xl bg-tiger-card p-4 text-tiger-ice">Push ist aktiviert 🎉</p>
          ) : (
            <button
              onClick={requestPush}
              className="rounded-2xl bg-tiger-yellow py-4 text-lg font-bold text-tiger-black transition active:scale-95"
            >
              Push aktivieren
            </button>
          )}
          {error && <p className="text-sm text-red-400">{error}</p>}
          <button onClick={onFinish} className="text-sm text-white/50 underline underline-offset-2">
            {permission === 'granted' ? 'Weiter' : 'Später'}
          </button>
        </div>
      )}
    </div>
  );
}
