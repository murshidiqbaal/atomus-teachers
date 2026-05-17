import { NavLink } from 'react-router-dom';
import { LayoutDashboard, CalendarCheck, GraduationCap, Award, BookOpen } from 'lucide-react';
import { cn } from '@/lib/utils';

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Home' },
  { to: '/attendance', icon: CalendarCheck, label: 'Attend' },
  { to: '/exams', icon: GraduationCap, label: 'Exams' },
  { to: '/marks', icon: Award, label: 'Marks' },
  { to: '/subjects', icon: BookOpen, label: 'Subjects' },
];

export default function BottomNav() {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 safe-bottom md:hidden">
      <ul className="flex">
        {navItems.map(({ to, icon: Icon, label }) => (
          <li key={to} className="flex-1">
            <NavLink
              to={to}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center gap-0.5 py-2 px-1 text-[10px] font-medium transition-colors',
                  isActive ? 'text-blue-900' : 'text-slate-400'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      'w-10 h-6 flex items-center justify-center rounded-full transition-colors',
                      isActive ? 'bg-blue-100' : ''
                    )}
                  >
                    <Icon style={{ width: isActive ? 20 : 18, height: isActive ? 20 : 18 }} />
                  </span>
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
