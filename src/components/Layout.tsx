import { NavLink, Outlet } from 'react-router-dom';
import { Home, BookOpen, BookMarked, Settings } from 'lucide-react';

const tabs = [
  { to: '/', icon: Home, label: '首页' },
  { to: '/wrong-words', icon: BookOpen, label: '生词本' },
  { to: '/dictionaries', icon: BookMarked, label: '词典' },
  { to: '/settings', icon: Settings, label: '设置' },
];

export default function Layout() {
  return (
    <div className="min-h-dvh" style={{ backgroundColor: 'var(--color-bg)' }}>
      <Outlet />
      <nav
        className="fixed bottom-0 left-0 right-0 z-50 border-t flex justify-around items-center py-1"
        style={{
          backgroundColor: 'rgba(250, 247, 242, 0.92)',
          backdropFilter: 'blur(12px)',
          borderColor: 'var(--color-border)',
        }}
      >
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.to === '/'}
            className="flex flex-col items-center gap-0.5 py-1 px-3 min-w-[56px] transition-colors"
            style={({ isActive }) => ({
              color: isActive ? 'var(--color-accent)' : 'var(--color-muted)',
            })}
          >
            <tab.icon size={22} strokeWidth={1.75} />
            <span className="text-[11px] font-sans font-medium">{tab.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
