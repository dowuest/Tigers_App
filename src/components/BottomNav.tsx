import { NavLink } from 'react-router-dom';

const items = [
  { to: '/', label: 'Spielplan', icon: '🏒' },
  { to: '/dashboard', label: 'Dashboard', icon: '🏆' },
  { to: '/einstellungen', label: 'Einstellungen', icon: '⚙️' },
];

export default function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-white/10 bg-tiger-coal/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <div className="mx-auto flex max-w-md items-stretch justify-around">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs font-medium transition-colors ${
                isActive ? 'text-tiger-yellow' : 'text-white/50'
              }`
            }
          >
            <span className="text-xl leading-none">{item.icon}</span>
            {item.label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
