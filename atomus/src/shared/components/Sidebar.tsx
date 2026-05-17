import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarCheck,
  Award,
  Users,
  UserCircle,
  BookOpen,
  GraduationCap,
  Bell,
  LogOut,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/features/auth/AuthContext';

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/attendance', icon: CalendarCheck, label: 'Attendance' },
  { to: '/exams', icon: GraduationCap, label: 'Exams' },
  { to: '/marks', icon: Award, label: 'Marks' },
  { to: '/students', icon: Users, label: 'Students' },
  { to: '/subjects', icon: BookOpen, label: 'Subjects' },
  { to: '/notifications', icon: Bell, label: 'Notifications' },
  { to: '/profile', icon: UserCircle, label: 'Profile' },
];

interface SidebarProps {
  onClose?: () => void;
}

export default function Sidebar({ onClose }: SidebarProps) {
  const { teacher, signOut } = useAuth();

  return (
    <aside className="flex flex-col h-full bg-blue-950 text-white w-[240px]">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-blue-800/60">
        <div className="w-8 h-8 bg-amber-400 rounded-lg flex items-center justify-center flex-shrink-0">
          <BookOpen className="w-4 h-4 text-blue-950" />
        </div>
        <div className="min-w-0">
          <p className="font-bold text-sm text-white leading-tight">Atomus</p>
          <p className="text-blue-300 text-xs">Teacher Portal</p>
        </div>
      </div>

      {teacher && (
        <div className="px-4 py-3 border-b border-blue-800/40">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-blue-700 flex items-center justify-center flex-shrink-0 text-xs font-bold text-white">
              {teacher.full_name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-white truncate">{teacher.full_name}</p>
              <p className="text-blue-300 text-xs truncate">{teacher.designation || 'Teacher'}</p>
            </div>
          </div>
        </div>
      )}

      <nav className="flex-1 py-3 overflow-y-auto scrollbar-hide">
        <ul className="space-y-0.5 px-3">
          {navItems.map(({ to, icon: Icon, label }) => (
            <li key={to}>
              <NavLink
                to={to}
                onClick={onClose}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150',
                    isActive
                      ? 'bg-amber-400 text-blue-950'
                      : 'text-blue-200 hover:bg-blue-800/60 hover:text-white'
                  )
                }
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                <span>{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="p-3 border-t border-blue-800/40">
        <button
          onClick={() => signOut()}
          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm text-blue-300 hover:bg-red-500/20 hover:text-red-300 transition-colors duration-150"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </div>
    </aside>
  );
}
