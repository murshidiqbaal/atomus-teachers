import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthContext';
import { notificationService } from '@/services/supabase/notificationService';
import {
  Bell,
  Megaphone,
  GraduationCap,
  CalendarCheck,
  Info,
  Cog,
  Loader2,
  CheckCheck,
} from 'lucide-react';
import EmptyState from '@/shared/components/EmptyState';
import type { Notification, NotificationType } from '@/types';
import { formatDate } from '@/lib/utils';

const ICONS: Record<NotificationType, React.ElementType> = {
  info: Info,
  announcement: Megaphone,
  exam: GraduationCap,
  attendance: CalendarCheck,
  system: Cog,
};

const COLORS: Record<NotificationType, string> = {
  info: 'bg-blue-100 text-blue-700',
  announcement: 'bg-amber-100 text-amber-700',
  exam: 'bg-purple-100 text-purple-700',
  attendance: 'bg-emerald-100 text-emerald-700',
  system: 'bg-slate-100 text-slate-600',
};

export default function NotificationsPage() {
  const { teacher } = useAuth();
  const qc = useQueryClient();

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['notifications', teacher?.id],
    queryFn: () => notificationService.list(teacher!.id),
    enabled: !!teacher,
  });

  const markRead = async (id: string) => {
    await notificationService.markRead(id);
    await qc.invalidateQueries({ queryKey: ['notifications'] });
    await qc.invalidateQueries({ queryKey: ['notif-unread'] });
  };

  const markAll = async () => {
    if (!teacher) return;
    await notificationService.markAllRead(teacher.id);
    await qc.invalidateQueries({ queryKey: ['notifications'] });
    await qc.invalidateQueries({ queryKey: ['notif-unread'] });
  };

  const unread = items.filter((n) => !n.read).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-800">Notifications</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {unread > 0 ? `${unread} unread` : 'All caught up'}
          </p>
        </div>
        {unread > 0 && (
          <button onClick={markAll} className="btn-ghost gap-1.5 text-xs">
            <CheckCheck className="w-3.5 h-3.5 text-blue-700" />
            Mark all read
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="card flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-blue-700" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications"
          description="Updates, announcements, and reminders will appear here"
        />
      ) : (
        <div className="card p-0 overflow-hidden">
          <ul className="divide-y divide-slate-100">
            {items.map((n) => (
              <NotificationItem key={n.id} n={n} onMark={() => markRead(n.id)} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function NotificationItem({ n, onMark }: { n: Notification; onMark: () => void }) {
  const Icon = ICONS[n.type] ?? Info;
  const color = COLORS[n.type] ?? COLORS.info;
  return (
    <li
      onClick={!n.read ? onMark : undefined}
      className={`px-4 py-3 flex items-start gap-3 cursor-pointer transition-colors ${
        !n.read ? 'bg-blue-50/40 hover:bg-blue-50' : 'hover:bg-slate-50'
      }`}
    >
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${color}`}>
        <Icon className="w-4.5 h-4.5" style={{ width: 18, height: 18 }} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className={`text-sm ${!n.read ? 'font-semibold text-slate-900' : 'text-slate-700'}`}>
            {n.title}
          </p>
          {!n.read && <span className="w-2 h-2 rounded-full bg-blue-600 flex-shrink-0 mt-1.5" />}
        </div>
        {n.body && <p className="text-xs text-slate-500 mt-0.5">{n.body}</p>}
        <p className="text-[10px] text-slate-400 mt-1">{formatDate(n.created_at)}</p>
      </div>
    </li>
  );
}
