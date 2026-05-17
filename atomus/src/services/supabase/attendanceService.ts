import { supabase } from './client';
import type { AttendanceRecord, AttendanceStatus } from '@/types';

const TABLE = 'attendance';

export const attendanceService = {
  getAttendance: async (
    batchId: string | string[],
    subjectId: string,
    date: string,
    periodNumber = 1
  ): Promise<AttendanceRecord[]> => {
    let q = supabase
      .from(TABLE)
      .select('*')
      .eq('subject_id', subjectId)
      .eq('attendance_date', date)
      .eq('period_number', periodNumber);

    if (Array.isArray(batchId)) {
      q = q.in('batch_id', batchId);
    } else if (batchId) {
      q = q.eq('batch_id', batchId);
    }

    const { data, error } = await q;
    if (error) throw error;
    const rows = (data as Array<Record<string, unknown> & { status?: string }>) || [];
    return rows.map((r) => ({
      ...(r as unknown as AttendanceRecord),
      status: ((r.status || 'unmarked') as string).toLowerCase() as AttendanceStatus,
    }));
  },

  upsertBulkAttendance: async (records: AttendanceRecord[]): Promise<void> => {
    if (!records.length) return;
    const payload = records.map((r) => {
      let statusStr = 'Unmarked';
      if (r.status) {
        statusStr = r.status.charAt(0).toUpperCase() + r.status.slice(1).toLowerCase();
      }
      return {
        id: r.id || undefined,
        student_id: r.student_id,
        subject_id: r.subject_id,
        teacher_id: r.teacher_id ?? null,
        batch_id: r.batch_id,
        course_id: r.course_id ?? null,
        campus_id: r.campus_id ?? null,
        attendance_date: r.attendance_date,
        status: statusStr,
        remarks: r.remarks ?? null,
        marked_by: r.marked_by ?? null,
        period_number: r.period_number ?? 1,
        period_label: r.period_label ?? 'Period 1',
      };
    });

    const updates = payload.filter((x) => x.id);
    const inserts = payload.filter((x) => !x.id);

    if (updates.length > 0) {
      const { error } = await supabase
        .from(TABLE)
        .upsert(updates, { onConflict: 'id' });
      if (error) throw error;
    }

    if (inserts.length > 0) {
      const cleanedInserts = inserts.map(({ id, ...rest }) => rest);
      const { error } = await supabase
        .from(TABLE)
        .insert(cleanedInserts);
      if (error) throw error;
    }
  },

  getTodaySummary: async (
    teacherId: string,
    date: string
  ): Promise<{ present: number; absent: number; late: number; leave: number; total: number }> => {
    const { data, error } = await supabase
      .from(TABLE)
      .select('status')
      .eq('teacher_id', teacherId)
      .eq('attendance_date', date);

    if (error) {
      return { present: 0, absent: 0, late: 0, leave: 0, total: 0 };
    }
    const rows = (data as { status: string }[]) || [];
    const lowerStatuses = rows.map((r) => (r.status || '').toLowerCase());
    return {
      present: lowerStatuses.filter((s) => s === 'present').length,
      absent: lowerStatuses.filter((s) => s === 'absent').length,
      late: lowerStatuses.filter((s) => s === 'late').length,
      leave: lowerStatuses.filter((s) => s === 'leave').length,
      total: lowerStatuses.length,
    };
  },

  getAttendanceTrend: async (
    subjectId: string,
    days = 14
  ): Promise<{ date: string; present: number; absent: number; late: number; leave: number }[]> => {
    const since = new Date();
    since.setDate(since.getDate() - days);
    const sinceISO = since.toISOString().split('T')[0];
    const { data, error } = await supabase
      .from(TABLE)
      .select('attendance_date, status')
      .eq('subject_id', subjectId)
      .gte('attendance_date', sinceISO)
      .order('attendance_date');
    if (error) return [];
    const rows = (data as { attendance_date: string; status: string }[]) || [];
    const map = new Map<string, { date: string; present: number; absent: number; late: number; leave: number }>();
    rows.forEach((r) => {
      const cur = map.get(r.attendance_date) ?? {
        date: r.attendance_date,
        present: 0,
        absent: 0,
        late: 0,
        leave: 0,
      };
      const statusLower = (r.status || '').toLowerCase();
      if (statusLower === 'present') cur.present++;
      else if (statusLower === 'absent') cur.absent++;
      else if (statusLower === 'late') cur.late++;
      else if (statusLower === 'leave') cur.leave++;
      map.set(r.attendance_date, cur);
    });
    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  },

  getSubjectAttendanceSummary: async (
    subjectId: string,
    batchIds: string[]
  ): Promise<{ present: number; absent: number; late: number; leave: number; total: number; percentage: number }> => {
    if (!batchIds.length) return { present: 0, absent: 0, late: 0, leave: 0, total: 0, percentage: 0 };
    const { data, error } = await supabase
      .from(TABLE)
      .select('status')
      .eq('subject_id', subjectId)
      .in('batch_id', batchIds);
    if (error) return { present: 0, absent: 0, late: 0, leave: 0, total: 0, percentage: 0 };
    const rows = (data as { status: string }[]) || [];
    const lowerStatuses = rows.map((r) => (r.status || '').toLowerCase());
    const counted = lowerStatuses.filter((s) => s !== 'unmarked');
    const present = counted.filter((s) => s === 'present' || s === 'late').length;
    return {
      present: counted.filter((s) => s === 'present').length,
      absent: counted.filter((s) => s === 'absent').length,
      late: counted.filter((s) => s === 'late').length,
      leave: counted.filter((s) => s === 'leave').length,
      total: counted.length,
      percentage: counted.length ? Math.round((present / counted.length) * 100) : 0,
    };
  },
};
