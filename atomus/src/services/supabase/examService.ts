import { supabase } from './client';
import type { Exam } from '@/types';

export const examService = {
  list: async (filters: {
    teacherId?: string;
    batchIds?: string[];
    subjectId?: string;
    fromDate?: string;
    toDate?: string;
    limit?: number;
  }): Promise<Exam[]> => {
    // In production, campus is joined via batch.campus
    let q = supabase
      .from('exams')
      .select('*, batch:batches(*, course:courses(*), campus:campuses(*)), subject:subjects(*)')
      .order('exam_date', { ascending: false });

    if (filters.batchIds?.length) q = q.in('batch_id', filters.batchIds);
    if (filters.subjectId) q = q.eq('subject_id', filters.subjectId);
    if (filters.fromDate) q = q.gte('exam_date', filters.fromDate);
    if (filters.toDate) q = q.lte('exam_date', filters.toDate);
    if (filters.limit) q = q.limit(filters.limit);

    const { data, error } = await q;
    if (error) throw error;
    return (data as Exam[]) || [];
  },

  getByBatchSubject: async (batchId: string, subjectId: string): Promise<Exam[]> => {
    const { data, error } = await supabase
      .from('exams')
      .select('*, batch:batches(*), subject:subjects(*)')
      .eq('batch_id', batchId)
      .eq('subject_id', subjectId)
      .order('exam_date', { ascending: false });
    if (error) throw error;
    return (data as Exam[]) || [];
  },

  getUpcoming: async (batchIds: string[], days = 30): Promise<Exam[]> => {
    if (!batchIds.length) return [];
    const today = new Date().toISOString().split('T')[0];
    const until = new Date();
    until.setDate(until.getDate() + days);
    const untilISO = until.toISOString().split('T')[0];
    const { data, error } = await supabase
      .from('exams')
      .select('*, batch:batches(*), subject:subjects(*)')
      .in('batch_id', batchIds)
      .gte('exam_date', today)
      .lte('exam_date', untilISO)
      .order('exam_date')
      .limit(10);
    if (error) return [];
    return (data as Exam[]) || [];
  },

  create: async (payload: {
    name: string;
    exam_date: string;
    total_marks: number;
    course_id?: string | null;
    batch_id: string;
    subject_id: string;
    teacher_id?: string | null;
    campus_id?: string | null;
    remarks?: string | null;
    created_by?: string | null;
  }): Promise<Exam> => {
    // Only insert columns present in the production database table
    const dbPayload = {
      name: payload.name,
      exam_date: payload.exam_date,
      total_marks: payload.total_marks,
      course_id: payload.course_id ?? null,
      batch_id: payload.batch_id,
      subject_id: payload.subject_id,
      exam_scope: 'batch',
    };
    const { data, error } = await supabase
      .from('exams')
      .insert(dbPayload)
      .select('*, batch:batches(*), subject:subjects(*)')
      .single();
    if (error) throw error;
    return data as Exam;
  },

  remove: async (examId: string): Promise<void> => {
    const { error } = await supabase.from('exams').delete().eq('id', examId);
    if (error) throw error;
  },
};
