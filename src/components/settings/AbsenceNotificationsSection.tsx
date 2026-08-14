import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { callFunction } from '../../lib/functions';
import type { NotificationPrefs } from '../../lib/device';

const TOGGLES: { key: keyof NotificationPrefs; label: string; hint: string }[] = [
  { key: 'notifyFreeLane', label: '🎯 Freie Bahn', hint: 'Wenn ein Spiel frei wird, weil beide anderen nicht können.' },
  {
    key: 'notifyAbsenceBundle',
    label: '🏖️ Ferienzeitraum',
    hint: 'Gebündelte Nachricht, wenn jemand einen mehrtägigen Zeitraum einträgt.',
  },
];

export default function AbsenceNotificationsSection() {
  const { auth, updatePrefs } = useAuth();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Fehlt prefs (Auth-Objekt von vor diesem Feature), gilt derselbe Default wie in der DB (true).
  const prefs = auth?.prefs ?? { notifyFreeLane: true, notifyAbsenceBundle: true };

  async function toggle(key: keyof NotificationPrefs) {
    setMessage(null);
    setBusyKey(key);
    const next = { ...prefs, [key]: !prefs[key] };
    try {
      await callFunction('update-notification-prefs', {
        notifyFreeLane: next.notifyFreeLane,
        notifyAbsenceBundle: next.notifyAbsenceBundle,
      });
      updatePrefs(next);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Speichern fehlgeschlagen.');
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="mt-6 rounded-2xl bg-tiger-card p-4">
      <p className="text-sm font-semibold text-white">Abwesenheits-Benachrichtigungen</p>
      <div className="mt-3 flex flex-col gap-3">
        {TOGGLES.map(({ key, label, hint }) => (
          <div key={key} className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm text-white/80">{label}</p>
              <p className="text-xs text-white/40">{hint}</p>
            </div>
            <button
              onClick={() => toggle(key)}
              disabled={busyKey === key}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition active:scale-95 disabled:opacity-50 ${
                prefs[key] ? 'bg-tiger-yellow text-tiger-black' : 'border border-white/20 text-white/70'
              }`}
            >
              {prefs[key] ? 'An' : 'Aus'}
            </button>
          </div>
        ))}
      </div>
      {message && <p className="mt-3 text-sm text-red-400">{message}</p>}
    </div>
  );
}
