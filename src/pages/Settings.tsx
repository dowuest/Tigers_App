import { useAuth } from '../context/AuthContext';

export default function Settings() {
  const { auth, logout } = useAuth();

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
        <p className="text-sm text-white/60">Push-Benachrichtigungen, Installationshinweis und App-Version folgen in einem späteren Schritt.</p>
      </div>

      <button
        onClick={logout}
        className="mt-6 w-full rounded-2xl border border-white/15 py-3 text-sm font-medium text-white/70 active:scale-95"
      >
        Ich bin doch jemand anderes / Gerät abmelden
      </button>
    </div>
  );
}
