import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useAbsences } from '../hooks/useAbsences';
import { useGames } from '../hooks/useGames';
import { isStandalonePwa, needsIOSInstallInstructions } from '../lib/platform';
import { formatDateOnly } from '../lib/time';
import { callFunction } from '../lib/functions';
import { APP_VERSION } from '../lib/version';
import PushSection from '../components/settings/PushSection';
import AbsenceNotificationsSection from '../components/settings/AbsenceNotificationsSection';
import AbsenceForm from '../components/AbsenceForm';
import type { Absence } from '../lib/types';

export default function Settings() {
  const { auth, logout } = useAuth();
  const { games } = useGames();
  const { absences } = useAbsences();
  const installed = isStandalonePwa();
  const showIOSInstall = needsIOSInstallInstructions();
  const [editing, setEditing] = useState<Absence | 'new' | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const myAbsences = absences.filter((a) => a.user_id === auth?.user.id);

  async function remove(absence: Absence) {
    if (!window.confirm(`Abwesenheit ${formatDateOnly(absence.from_date)}–${formatDateOnly(absence.to_date)} wirklich löschen?`)) {
      return;
    }
    setMessage(null);
    try {
      await callFunction('absence-period', { action: 'delete', absenceId: absence.id });
      setMessage('Abwesenheit gelöscht.');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Löschen fehlgeschlagen.');
    }
  }

  return (
    <div className="p-4">
      <h1 className="font-display text-2xl font-bold text-tiger-yellow">Einstellungen</h1>

      {auth && (
        <div className="mt-6 flex items-center gap-3 rounded-2xl border-2 bg-tiger-card p-4" style={{ borderColor: auth.user.color }}>
          <span className="text-3xl">{auth.user.emoji}</span>
          <span className="font-display text-xl font-semibold" style={{ color: auth.user.color }}>
            {auth.user.name}
          </span>
        </div>
      )}

      <div className="mt-6 rounded-2xl bg-tiger-card p-4">
        <p className="text-sm font-semibold text-white">Installation</p>
        {installed ? (
          <p className="mt-1 text-sm text-tiger-ice">App ist installiert 🎉</p>
        ) : showIOSInstall ? (
          <p className="mt-1 text-sm text-white/60">
            Tippe auf <strong>Teilen</strong> → <strong>„Zum Home-Bildschirm"</strong>, um die App zu
            installieren.
          </p>
        ) : (
          <p className="mt-1 text-sm text-white/60">
            Öffne das Browser-Menü und wähle „App installieren" bzw. „Zum Startbildschirm hinzufügen".
          </p>
        )}
      </div>

      <PushSection />
      <AbsenceNotificationsSection />

      <div className="mt-6 rounded-2xl bg-tiger-card p-4">
        <p className="text-sm font-semibold text-white">Meine Abwesenheiten</p>

        {message && <p className="mt-2 text-sm text-tiger-ice">{message}</p>}

        {myAbsences.length === 0 && editing !== 'new' && (
          <p className="mt-1 text-sm text-white/50">Keine Ferienzeiträume eingetragen.</p>
        )}

        {myAbsences.length > 0 && (
          <div className="mt-3 flex flex-col gap-2">
            {myAbsences.map((absence) => (
              <div key={absence.id} className="flex items-center justify-between gap-2 rounded-xl bg-tiger-coal p-3">
                <div className="min-w-0">
                  <p className="text-sm text-white">
                    {formatDateOnly(absence.from_date)} – {formatDateOnly(absence.to_date)}
                  </p>
                  {absence.reason && <p className="text-xs text-white/40">{absence.reason}</p>}
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    onClick={() => setEditing(absence)}
                    className="rounded-lg border border-white/20 px-3 py-1.5 text-xs text-white/70"
                  >
                    Bearbeiten
                  </button>
                  <button
                    onClick={() => remove(absence)}
                    className="rounded-lg border border-red-500/40 px-3 py-1.5 text-xs text-red-300"
                  >
                    Löschen
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {editing ? (
          <div className="mt-3">
            <AbsenceForm
              games={games}
              currentUserId={auth?.user.id ?? ''}
              existing={editing === 'new' ? undefined : editing}
              onDone={() => {
                setEditing(null);
                setMessage('Gespeichert.');
              }}
              onCancel={() => setEditing(null)}
            />
          </div>
        ) : (
          <button
            onClick={() => setEditing('new')}
            className="mt-3 w-full rounded-xl border border-white/15 py-2.5 text-sm font-medium text-white/80 active:scale-95"
          >
            + Abwesenheit eintragen
          </button>
        )}
      </div>

      <button
        onClick={logout}
        className="mt-6 w-full rounded-2xl border border-white/15 py-3 text-sm font-medium text-white/70 active:scale-95"
      >
        Ich bin doch jemand anderes / Gerät abmelden
      </button>

      <p className="mt-8 text-center text-xs text-white/30">Version {APP_VERSION}</p>
    </div>
  );
}
