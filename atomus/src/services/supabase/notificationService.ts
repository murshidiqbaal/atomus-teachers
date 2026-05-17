import { supabase } from './client';
import type { Notification } from '@/types';

export const notificationService = {
  list: async (teacherId: string, limit = 30): Promise<Notification[]> => {
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .or(`teacher_id.eq.${teacherId},teacher_id.is.null`)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) return [];
    return (data as Notification[]) || [];
  },

  unreadCount: async (teacherId: string): Promise<number> => {
    const { count, error } = await supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .or(`teacher_id.eq.${teacherId},teacher_id.is.null`)
      .eq('read', false);
    if (error) return 0;
    return count ?? 0;
  },

  markRead: async (id: string): Promise<void> => {
    const { error } = await supabase
      .from('notifications')
      .update({ read: true })
      .eq('id', id);
    if (error) throw error;
  },

  markAllRead: async (teacherId: string): Promise<void> => {
    const { error } = await supabase
      .from('notifications')
      .update({ read: true })
      .eq('teacher_id', teacherId)
      .eq('read', false);
    if (error) throw error;
  },
};
