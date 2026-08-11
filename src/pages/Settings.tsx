import { useAuth } from '../context/AuthContext';
import { isStandalonePwa, needsIOSInstallInstructions } from '../lib/platform';
import { APP_VERSION } from '../lib/version';

export default function Settings() {
  const { auth, logout } = useAuth();
  const installed = isStandalonePwa();
  const showIOSInstall = needsIOSInstallInstructions();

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

      <div className="mt-6 rounded-2xl bg-tiger-card p-4">
        <p className="text-sm text-white/60">Push-Benachrichtigungen folgen in einem späteren Schritt.</p>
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
