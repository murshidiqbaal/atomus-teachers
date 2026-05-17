import { supabase } from './client';
import type { Mark } from '@/types';

export const marksService = {
  getMarksByExam: async (examId: string, subjectId: string): Promise<Mark[]> => {
    const { data, error } = await supabase
      .from('marks')
      .select('*, student:students(*)')
      .eq('exam_id', examId)
      .eq('subject_id', subjectId);
    if (error) throw error;
    return (data as Mark[]) || [];
  },

  upsertBulkMarks: async (marks: Mark[]): Promise<void> => {
    if (!marks.length) return;
    const payload = marks.map((m) => ({
      exam_id: m.exam_id,
      student_id: m.student_id,
      subject_id: m.subject_id,
      marks_obtained: m.marks_obtained,
      total_marks: m.total_marks,
      remarks: m.remarks ?? null,
    }));
    const { error } = await supabase
      .from('marks')
      .upsert(payload, { onConflict: 'exam_id,student_id' });
    if (error) throw error;
  },

  getMarksBySubject: async (
    subjectId: string,
    batchIds: string[]
  ): Promise<Mark[]> => {
    if (!batchIds.length) return [];
    const { data, error } = await supabase
      .from('marks')
      .select('*, exam:exams!inner(*), student:students(*)')
      .eq('subject_id', subjectId)
      .in('exam.batch_id', batchIds);
    if (error) return [];
    return (data as Mark[]) || [];
  },
};
