export type AttendanceStatus = 'present' | 'absent' | 'late' | 'leave' | 'unmarked';

export type PerformanceLevel = 'excellent' | 'good' | 'average' | 'needs_improvement';

export type NotificationType = 'info' | 'announcement' | 'exam' | 'attendance' | 'system';

export interface Campus {
  id: string;
  name: string;
  code: string;
  address?: string;
  created_at?: string;
}

export interface Teacher {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  phone?: string;
  avatar_url?: string;
  designation?: string;
  created_at: string;
}

export interface Course {
  id: string;
  name: string;
  code: string;
  description?: string;
  created_at?: string;
}

export interface Batch {
  id: string;
  name: string;
  course_id: string;
  campus_id?: string | null;
  course?: Course;
  campus?: Campus;
  academic_year: string;
  start_date?: string;
  end_date?: string;
  created_at?: string;
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  course_id: string;
  course?: Course;
  created_at?: string;
}

export interface TeacherCourse {
  id: string;
  teacher_id: string;
  course_id: string;
  campus_id?: string | null;
  course?: Course;
  campus?: Campus;
}

export interface TeacherBatch {
  id: string;
  teacher_id: string;
  batch_id: string;
  batch?: Batch;
}

export interface TeacherSubject {
  id: string;
  teacher_id: string;
  subject_id: string;
  batch_id?: string | null;
  subject?: Subject;
  batch?: Batch;
}

export interface Student {
  id: string;
  full_name: string;
  roll_number: string;
  email?: string;
  phone?: string;
  batch_id: string;
  campus_id?: string | null;
  batch?: Batch;
  campus?: Campus;
  avatar_url?: string;
  created_at: string;
}

export interface AttendanceRecord {
  id?: string;
  student_id: string;
  subject_id: string;
  teacher_id?: string | null;
  batch_id: string;
  course_id?: string | null;
  campus_id?: string | null;
  attendance_date: string;
  status: AttendanceStatus;
  remarks?: string | null;
  marked_by?: string | null;
  period_number?: number;
  period_label?: string | null;
  student?: Student;
}

export interface Exam {
  id: string;
  name: string;
  course_id?: string | null;
  batch_id: string;
  subject_id: string;
  teacher_id?: string | null;
  campus_id?: string | null;
  exam_date: string;
  total_marks: number;
  remarks?: string | null;
  created_by?: string | null;
  batch?: Batch;
  subject?: Subject;
  course?: Course;
  campus?: Campus;
  created_at?: string;
}

export interface Mark {
  id?: string;
  exam_id: string;
  student_id: string;
  subject_id: string;
  marks_obtained: number;
  total_marks: number;
  remarks?: string | null;
  student?: Student;
  exam?: Exam;
}

export interface Notification {
  id: string;
  teacher_id?: string | null;
  title: string;
  body?: string | null;
  type: NotificationType;
  read: boolean;
  link?: string | null;
  created_at: string;
}

export interface DashboardStats {
  totalStudents: number;
  totalBatches: number;
  pendingAttendanceCount: number;
  todayAttendanceSummary: {
    present: number;
    absent: number;
    late: number;
    total: number;
  };
  upcomingExams: Exam[];
  assignedCourses: string[];
}
