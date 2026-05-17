import { supabase } from './client';
import type { Student } from '@/types';

export const studentService = {
  getStudentsByBatch: async (batchId: string): Promise<Student[]> => {
    // 1. Fetch the batch name and course_id
    const { data: batchData, error: batchError } = await supabase
      .from('batches')
      .select('name, course_id')
      .eq('id', batchId)
      .single();

    if (batchError || !batchData) {
      // Fallback: Query directly by batch_id
      const { data, error } = await supabase
        .from('students')
        .select('*, batch:batches(*, course:courses(*), campus:campuses(*))')
        .eq('batch_id', batchId)
        .order('roll_number');
      if (error) throw error;
      return (data as Student[]) || [];
    }

    const nameLower = (batchData.name || '').toLowerCase();
    const isSpecialBatch = ['any', 'morning', 'evening', 'afternoon'].some((kw) => nameLower.includes(kw));

    if (isSpecialBatch && batchData.course_id) {
      // Fetch all students of the corresponding course
      const { data, error } = await supabase
        .from('students')
        .select('*, batch:batches(*, course:courses(*), campus:campuses(*))')
        .eq('course_id', batchData.course_id)
        .order('roll_number');
      if (error) throw error;
      return (data as Student[]) || [];
    } else {
      // Regular batch: Query by both batch_id and course_id
      const { data, error } = await supabase
        .from('students')
        .select('*, batch:batches(*, course:courses(*), campus:campuses(*))')
        .eq('batch_id', batchId)
        .eq('course_id', batchData.course_id)
        .order('roll_number');
      if (error) throw error;
      return (data as Student[]) || [];
    }
  },

  getStudentsByBatches: async (batchIds: string[]): Promise<Student[]> => {
    if (!batchIds.length) return [];

    const { data: batchesData, error: batchesError } = await supabase
      .from('batches')
      .select('id, name, course_id')
      .in('id', batchIds);

    if (batchesError || !batchesData?.length) {
      // Fallback: Query directly by batch_id list
      const { data, error } = await supabase
        .from('students')
        .select('*, batch:batches(*, course:courses(*), campus:campuses(*))')
        .in('batch_id', batchIds)
        .order('roll_number');
      if (error) throw error;
      return (data as Student[]) || [];
    }

    const courseIdsToFetch = new Set<string>();
    const regularBatchIds = new Set<string>();

    for (const b of batchesData) {
      const nameLower = (b.name || '').toLowerCase();
      const isSpecial = ['any', 'morning', 'evening', 'afternoon'].some((kw) => nameLower.includes(kw));
      if (isSpecial && b.course_id) {
        courseIdsToFetch.add(b.course_id);
      } else {
        regularBatchIds.add(b.id);
      }
    }

    let students: Student[] = [];

    if (courseIdsToFetch.size > 0) {
      const { data, error } = await supabase
        .from('students')
        .select('*, batch:batches(*, course:courses(*), campus:campuses(*))')
        .in('course_id', Array.from(courseIdsToFetch))
        .order('roll_number');
      if (error) throw error;
      students = students.concat((data as Student[]) || []);
    }

    if (regularBatchIds.size > 0) {
      const { data, error } = await supabase
        .from('students')
        .select('*, batch:batches(*, course:courses(*), campus:campuses(*))')
        .in('batch_id', Array.from(regularBatchIds))
        .order('roll_number');
      if (error) throw error;
      students = students.concat((data as Student[]) || []);
    }

    // De-duplicate elements
    const seen = new Set<string>();
    return students.filter((s) => {
      if (seen.has(s.id)) return false;
      seen.add(s.id);
      return true;
    });
  },

  getStudentAttendanceSummary: async (
    studentId: string,
    subjectId?: string
  ): Promise<{ total: number; present: number; percentage: number }> => {
    let q = supabase
      .from('attendance')
      .select('status')
      .eq('student_id', studentId);
    if (subjectId) q = q.eq('subject_id', subjectId);
    const { data, error } = await q;
    if (error) throw error;
    const rows = (data as { status: string }[]) || [];
    const lowerStatuses = rows.map((r) => (r.status || '').toLowerCase());
    const counted = lowerStatuses.filter((s) => s !== 'unmarked');
    const present = counted.filter((s) => s === 'present' || s === 'late').length;
    const percentage = counted.length ? Math.round((present / counted.length) * 100) : 0;
    return { total: counted.length, present, percentage };
  },

  getStudentRecentMarks: async (
    studentId: string,
    limit = 3
  ): Promise<{ exam_name: string; marks_obtained: number; total_marks: number; exam_date: string }[]> => {
    const { data, error } = await supabase
      .from('marks')
      .select('marks_obtained, total_marks, exam:exams(name, exam_date)')
      .eq('student_id', studentId)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) return [];
    type Row = {
      marks_obtained: number;
      total_marks: number;
      exam: { name: string; exam_date: string } | { name: string; exam_date: string }[] | null;
    };
    const rows = (data ?? []) as Row[];
    return rows.map((r) => {
      const e = Array.isArray(r.exam) ? r.exam[0] : r.exam;
      return {
        marks_obtained: r.marks_obtained,
        total_marks: r.total_marks,
        exam_name: e?.name ?? 'Exam',
        exam_date: e?.exam_date ?? '',
      };
    });
  },
};
