import { Menu, Bell } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useState, useRef, useEffect } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { notificationService } from '@/services/supabase/notificationService';
import { formatDate } from '@/lib/utils';

const pageTitles: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/attendance': 'Attendance',
  '/exams': 'Exams',
  '/marks': 'Marks',
  '/students': 'Students',
  '/subjects': 'Subjects',
  '/notifications': 'Notifications',
  '/profile': 'Profile',
};

interface HeaderProps {
  onMenuToggle: () => void;
}

export default function Header({ onMenuToggle }: HeaderProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { teacher } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  const title = pageTitles[pathname] || 'Atomus';

  const { data: items = [] } = useQuery({
    queryKey: ['notif-recent', teacher?.id],
    queryFn: () => notificationService.list(teacher!.id, 5),
    enabled: !!teacher,
    refetchInterval: 60_000,
  });

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['notif-unread', teacher?.id],
    queryFn: () => notificationService.unreadCount(teacher!.id),
    enabled: !!teacher,
    refetchInterval: 60_000,
  });

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    if (open) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  return (
    <header className="fixed top-0 left-0 right-0 z-30 bg-white border-b border-slate-200 md:left-[240px]">
      <div className="flex items-center gap-3 h-14 px-4">
        <button
          onClick={onMenuToggle}
          className="md:hidden p-2 -ml-1 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
          aria-label="Toggle menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <h1 className="text-base font-semibold text-slate-800 flex-1">{title}</h1>

        <div className="flex items-center gap-2">
          <div ref={ref} className="relative">
            <button
              onClick={() => setOpen((o) => !o)}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors relative"
              aria-label="Notifications"
            >
              <Bell className="w-4.5 h-4.5" style={{ width: 18, height: 18 }} />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-amber-400 text-blue-950 text-[9px] font-bold flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {open && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                  <p className="text-sm font-semibold text-slate-800">Notifications</p>
                  <button
                    onClick={() => { setOpen(false); navigate('/notifications'); }}
                    className="text-xs font-medium text-blue-700 hover:text-blue-800"
                  >
                    View all
                  </button>
                </div>
                {items.length === 0 ? (
                  <p className="text-sm text-slate-400 py-8 text-center">No notifications</p>
                ) : (
                  <ul className="max-h-96 overflow-y-auto">
                    {items.map((n) => (
                      <li
                        key={n.id}
                        className={`px-4 py-3 border-b border-slate-50 last:border-b-0 ${
                          !n.read ? 'bg-blue-50/40' : ''
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {!n.read && (
                            <span className="w-2 h-2 rounded-full bg-blue-600 mt-1.5 flex-shrink-0" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className={`text-sm ${!n.read ? 'font-semibold text-slate-900' : 'text-slate-700'}`}>
                              {n.title}
                            </p>
                            {n.body && <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{n.body}</p>}
                            <p className="text-[10px] text-slate-400 mt-1">{formatDate(n.created_at)}</p>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {teacher && (
            <div className="w-8 h-8 rounded-full bg-blue-900 flex items-center justify-center text-xs font-bold text-white">
              {teacher.full_name.charAt(0).toUpperCase()}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
