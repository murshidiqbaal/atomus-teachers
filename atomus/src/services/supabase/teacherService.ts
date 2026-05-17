import { supabase } from './client';
import type {
  Teacher,
  Batch,
  Subject,
  Course,
  Campus,
  TeacherSubject,
} from '@/types';

type TBRow = { batch: Batch | Batch[] | null };
type TSRow = { subject: Subject | Subject[] | null; batch: Batch | Batch[] | null; batch_id: string | null; subject_id: string };
type TCRow = { course: Course | Course[] | null; campus: Campus | Campus[] | null };

type TeacherRow = {
  id: string;
  auth_id: string;
  full_name: string;
  email: string;
  phone_number?: string | null;
  profile_photo?: string | null;
  subject_specialization?: string | null;
  created_at: string;
};

type TeacherDbUpdates = {
  full_name?: string;
  phone_number?: string;
  profile_photo?: string;
  subject_specialization?: string;
};

const unwrap = <T>(v: T | T[] | null | undefined): T | null => {
  if (!v) return null;
  return Array.isArray(v) ? v[0] ?? null : v;
};

const uniqueBy = <T, K>(arr: T[], key: (x: T) => K): T[] =>
  Array.from(new Map(arr.map((x) => [key(x), x])).values());

export const teacherService = {
  getTeacherByUserId: async (userId: string): Promise<Teacher | null> => {
    const { data, error } = await supabase
      .from('teachers')
      .select('*')
      .eq('auth_id', userId)
      .single();
    if (error) {
      if (error.code === 'PGRST116') return null;
      throw error;
    }
    const row = data as TeacherRow;
    return {
      id: row.id,
      user_id: row.auth_id,
      full_name: row.full_name,
      email: row.email,
      phone: row.phone_number ?? undefined,
      avatar_url: row.profile_photo ?? undefined,
      designation: row.subject_specialization ?? 'Teacher',
      created_at: row.created_at,
    } as Teacher;
  },

  getAssignedBatches: async (teacherId: string): Promise<Batch[]> => {
    const { data, error } = await supabase
      .from('teacher_batches')
      .select(`batch:batches(*, course:courses(*), campus:campuses(*))`)
      .eq('teacher_id', teacherId);
    if (error) throw error;
    const rows = (data ?? []) as TBRow[];
    const batches = rows.map((r) => unwrap(r.batch)).filter(Boolean) as Batch[];
    return uniqueBy(batches, (b) => b.id);
  },

  getAssignedSubjects: async (teacherId: string): Promise<TeacherSubject[]> => {
    const { data, error } = await supabase
      .from('teacher_subjects')
      .select(`
        id, teacher_id, subject_id, batch_id,
        subject:subjects(*, course:courses(*)),
        batch:batches(*, course:courses(*), campus:campuses(*))
      `)
      .eq('teacher_id', teacherId);
    if (error) throw error;
    const rows = (data ?? []) as (TSRow & { id: string; teacher_id: string })[];
    return rows.map((r) => ({
      id: r.id,
      teacher_id: r.teacher_id,
      subject_id: r.subject_id,
      batch_id: r.batch_id,
      subject: unwrap(r.subject) ?? undefined,
      batch: unwrap(r.batch) ?? undefined,
    }));
  },

  getUniqueAssignedSubjects: async (teacherId: string): Promise<Subject[]> => {
    const list = await teacherService.getAssignedSubjects(teacherId);
    const subs = list.map((r) => r.subject).filter(Boolean) as Subject[];
    return uniqueBy(subs, (s) => s.id);
  },

  getAssignedCourses: async (teacherId: string): Promise<Course[]> => {
    const { data, error } = await supabase
      .from('teacher_courses')
      .select(`course:courses(*)`)
      .eq('teacher_id', teacherId);
    if (error) throw error;
    const rows = (data ?? []) as TCRow[];
    const courses = rows.map((r) => unwrap(r.course)).filter(Boolean) as Course[];
    return uniqueBy(courses, (c) => c.id);
  },

  getAssignedCampuses: async (teacherId: string): Promise<Campus[]> => {
    const { data: teacherData, error: teacherError } = await supabase
      .from('teachers')
      .select('campus_id')
      .eq('id', teacherId)
      .single();
    if (teacherError || !teacherData?.campus_id) return [];

    const { data: campusData, error: campusError } = await supabase
      .from('campuses')
      .select('*')
      .eq('id', teacherData.campus_id)
      .single();
    if (campusError) return [];
    return [campusData as Campus];
  },

  updateProfile: async (teacherId: string, updates: Partial<Teacher>): Promise<Teacher> => {
    const dbUpdates: TeacherDbUpdates = {};
    if (updates.full_name !== undefined) dbUpdates.full_name = updates.full_name;
    if (updates.phone !== undefined) dbUpdates.phone_number = updates.phone;
    if (updates.avatar_url !== undefined) dbUpdates.profile_photo = updates.avatar_url;
    if (updates.designation !== undefined) dbUpdates.subject_specialization = updates.designation;

    const { data, error } = await supabase
      .from('teachers')
      .update(dbUpdates)
      .eq('id', teacherId)
      .select()
      .single();
    if (error) throw error;
    
    const row = data as TeacherRow;
    return {
      id: row.id,
      user_id: row.auth_id,
      full_name: row.full_name,
      email: row.email,
      phone: row.phone_number ?? undefined,
      avatar_url: row.profile_photo ?? undefined,
      designation: row.subject_specialization ?? 'Teacher',
      created_at: row.created_at,
    } as Teacher;
  },
};
