-- ============================================================
-- Atomus Tuition Center — Teacher Portal Database Schema
-- Run this in your Supabase SQL Editor
-- ============================================================

-- =====================
-- TABLES
-- =====================

-- Campuses
CREATE TABLE IF NOT EXISTS campuses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  address TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Courses
CREATE TABLE IF NOT EXISTS courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Batches
CREATE TABLE IF NOT EXISTS batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  campus_id UUID REFERENCES campuses(id) ON DELETE SET NULL,
  academic_year TEXT NOT NULL DEFAULT '2024-25',
  start_date DATE,
  end_date DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Subjects
CREATE TABLE IF NOT EXISTS subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Teachers (linked to Supabase auth users)
CREATE TABLE IF NOT EXISTS teachers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  avatar_url TEXT,
  designation TEXT DEFAULT 'Teacher',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Teacher ↔ Course assignments (per campus)
CREATE TABLE IF NOT EXISTS teacher_courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  campus_id UUID REFERENCES campuses(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(teacher_id, course_id, campus_id)
);

-- Teacher ↔ Batch assignments
CREATE TABLE IF NOT EXISTS teacher_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  batch_id UUID NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(teacher_id, batch_id)
);

-- Teacher ↔ Subject assignments (subject-in-a-batch)
CREATE TABLE IF NOT EXISTS teacher_subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  batch_id UUID REFERENCES batches(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(teacher_id, subject_id, batch_id)
);

-- Students
CREATE TABLE IF NOT EXISTS students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  roll_number TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  batch_id UUID NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
  campus_id UUID REFERENCES campuses(id) ON DELETE SET NULL,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(batch_id, roll_number)
);

-- Subject Attendance (the only attendance teachers can mark)
CREATE TABLE IF NOT EXISTS subject_attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  teacher_id UUID REFERENCES teachers(id) ON DELETE SET NULL,
  batch_id UUID NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
  course_id UUID REFERENCES courses(id) ON DELETE SET NULL,
  campus_id UUID REFERENCES campuses(id) ON DELETE SET NULL,
  attendance_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'unmarked'
    CHECK (status IN ('present','absent','late','leave','unmarked')),
  remarks TEXT,
  marked_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(student_id, subject_id, attendance_date)
);

-- Exams
CREATE TABLE IF NOT EXISTS exams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
  batch_id UUID NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  teacher_id UUID REFERENCES teachers(id) ON DELETE SET NULL,
  campus_id UUID REFERENCES campuses(id) ON DELETE SET NULL,
  exam_date DATE NOT NULL,
  total_marks INTEGER NOT NULL DEFAULT 100,
  remarks TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Marks
CREATE TABLE IF NOT EXISTS marks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  marks_obtained NUMERIC(5,2) NOT NULL DEFAULT 0,
  total_marks INTEGER NOT NULL DEFAULT 100,
  remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(exam_id, student_id, subject_id)
);

-- Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID REFERENCES teachers(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT,
  type TEXT NOT NULL DEFAULT 'info'
    CHECK (type IN ('info','announcement','exam','attendance','system')),
  read BOOLEAN NOT NULL DEFAULT FALSE,
  link TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================
-- INDEXES
-- =====================

CREATE INDEX IF NOT EXISTS idx_teacher_courses_teacher ON teacher_courses(teacher_id);
CREATE INDEX IF NOT EXISTS idx_teacher_batches_teacher ON teacher_batches(teacher_id);
CREATE INDEX IF NOT EXISTS idx_teacher_subjects_teacher ON teacher_subjects(teacher_id);
CREATE INDEX IF NOT EXISTS idx_teacher_subjects_batch ON teacher_subjects(batch_id);
CREATE INDEX IF NOT EXISTS idx_students_batch ON students(batch_id);
CREATE INDEX IF NOT EXISTS idx_students_campus ON students(campus_id);
CREATE INDEX IF NOT EXISTS idx_subject_attendance_lookup
  ON subject_attendance(batch_id, subject_id, attendance_date);
CREATE INDEX IF NOT EXISTS idx_subject_attendance_student
  ON subject_attendance(student_id);
CREATE INDEX IF NOT EXISTS idx_marks_exam ON marks(exam_id);
CREATE INDEX IF NOT EXISTS idx_marks_student_subject ON marks(student_id, subject_id);
CREATE INDEX IF NOT EXISTS idx_exams_batch_subject ON exams(batch_id, subject_id);
CREATE INDEX IF NOT EXISTS idx_exams_teacher ON exams(teacher_id);
CREATE INDEX IF NOT EXISTS idx_notifications_teacher ON notifications(teacher_id, read);

-- =====================
-- ROW LEVEL SECURITY
-- =====================

ALTER TABLE campuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE teacher_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE teacher_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE teacher_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE subject_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE marks ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Helpers
CREATE OR REPLACE FUNCTION get_teacher_id()
RETURNS UUID AS $$
  SELECT id FROM teachers WHERE user_id = auth.uid() LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION get_teacher_batch_ids()
RETURNS UUID[] AS $$
  SELECT COALESCE(ARRAY_AGG(batch_id), ARRAY[]::UUID[])
  FROM teacher_batches WHERE teacher_id = get_teacher_id();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION get_teacher_subject_ids()
RETURNS UUID[] AS $$
  SELECT COALESCE(ARRAY_AGG(subject_id), ARRAY[]::UUID[])
  FROM teacher_subjects WHERE teacher_id = get_teacher_id();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION get_teacher_course_ids()
RETURNS UUID[] AS $$
  SELECT COALESCE(ARRAY_AGG(course_id), ARRAY[]::UUID[])
  FROM teacher_courses WHERE teacher_id = get_teacher_id();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Campuses: all authenticated can read
DROP POLICY IF EXISTS "auth_read_campuses" ON campuses;
CREATE POLICY "auth_read_campuses" ON campuses FOR SELECT TO authenticated USING (true);

-- Courses: teachers see only assigned
DROP POLICY IF EXISTS "teachers_read_courses" ON courses;
CREATE POLICY "teachers_read_courses" ON courses FOR SELECT TO authenticated
  USING (id = ANY(get_teacher_course_ids()));

-- Batches: teachers see only assigned
DROP POLICY IF EXISTS "teachers_read_assigned_batches" ON batches;
CREATE POLICY "teachers_read_assigned_batches" ON batches FOR SELECT TO authenticated
  USING (id = ANY(get_teacher_batch_ids()));

-- Subjects: teachers see only assigned
DROP POLICY IF EXISTS "teachers_read_assigned_subjects" ON subjects;
CREATE POLICY "teachers_read_assigned_subjects" ON subjects FOR SELECT TO authenticated
  USING (id = ANY(get_teacher_subject_ids()));

-- Teachers: own profile only
DROP POLICY IF EXISTS "teachers_read_own_profile" ON teachers;
CREATE POLICY "teachers_read_own_profile" ON teachers FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "teachers_update_own_profile" ON teachers;
CREATE POLICY "teachers_update_own_profile" ON teachers FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Teacher assignments: own only
DROP POLICY IF EXISTS "teachers_read_own_tc" ON teacher_courses;
CREATE POLICY "teachers_read_own_tc" ON teacher_courses FOR SELECT TO authenticated
  USING (teacher_id = get_teacher_id());

DROP POLICY IF EXISTS "teachers_read_own_tb" ON teacher_batches;
CREATE POLICY "teachers_read_own_tb" ON teacher_batches FOR SELECT TO authenticated
  USING (teacher_id = get_teacher_id());

DROP POLICY IF EXISTS "teachers_read_own_ts" ON teacher_subjects;
CREATE POLICY "teachers_read_own_ts" ON teacher_subjects FOR SELECT TO authenticated
  USING (teacher_id = get_teacher_id());

-- Students: only in assigned batches
DROP POLICY IF EXISTS "teachers_read_assigned_students" ON students;
CREATE POLICY "teachers_read_assigned_students" ON students FOR SELECT TO authenticated
  USING (batch_id = ANY(get_teacher_batch_ids()));

-- Subject attendance: read/write for assigned batch+subject
DROP POLICY IF EXISTS "teachers_read_subject_attendance" ON subject_attendance;
CREATE POLICY "teachers_read_subject_attendance" ON subject_attendance FOR SELECT TO authenticated
  USING (batch_id = ANY(get_teacher_batch_ids()) AND subject_id = ANY(get_teacher_subject_ids()));

DROP POLICY IF EXISTS "teachers_write_subject_attendance" ON subject_attendance;
CREATE POLICY "teachers_write_subject_attendance" ON subject_attendance FOR INSERT TO authenticated
  WITH CHECK (batch_id = ANY(get_teacher_batch_ids()) AND subject_id = ANY(get_teacher_subject_ids()));

DROP POLICY IF EXISTS "teachers_update_subject_attendance" ON subject_attendance;
CREATE POLICY "teachers_update_subject_attendance" ON subject_attendance FOR UPDATE TO authenticated
  USING (batch_id = ANY(get_teacher_batch_ids()) AND subject_id = ANY(get_teacher_subject_ids()));

-- Exams: read/write for assigned batch+subject
DROP POLICY IF EXISTS "teachers_read_exams" ON exams;
CREATE POLICY "teachers_read_exams" ON exams FOR SELECT TO authenticated
  USING (batch_id = ANY(get_teacher_batch_ids()) AND subject_id = ANY(get_teacher_subject_ids()));

DROP POLICY IF EXISTS "teachers_create_exams" ON exams;
CREATE POLICY "teachers_create_exams" ON exams FOR INSERT TO authenticated
  WITH CHECK (batch_id = ANY(get_teacher_batch_ids()) AND subject_id = ANY(get_teacher_subject_ids()));

DROP POLICY IF EXISTS "teachers_update_exams" ON exams;
CREATE POLICY "teachers_update_exams" ON exams FOR UPDATE TO authenticated
  USING (teacher_id = get_teacher_id());

DROP POLICY IF EXISTS "teachers_delete_exams" ON exams;
CREATE POLICY "teachers_delete_exams" ON exams FOR DELETE TO authenticated
  USING (teacher_id = get_teacher_id());

-- Marks: read/write for assigned subject
DROP POLICY IF EXISTS "teachers_read_marks" ON marks;
CREATE POLICY "teachers_read_marks" ON marks FOR SELECT TO authenticated
  USING (subject_id = ANY(get_teacher_subject_ids()));

DROP POLICY IF EXISTS "teachers_write_marks" ON marks;
CREATE POLICY "teachers_write_marks" ON marks FOR INSERT TO authenticated
  WITH CHECK (subject_id = ANY(get_teacher_subject_ids()));

DROP POLICY IF EXISTS "teachers_update_marks" ON marks;
CREATE POLICY "teachers_update_marks" ON marks FOR UPDATE TO authenticated
  USING (subject_id = ANY(get_teacher_subject_ids()));

-- Notifications: own + broadcast (teacher_id IS NULL)
DROP POLICY IF EXISTS "teachers_read_notifications" ON notifications;
CREATE POLICY "teachers_read_notifications" ON notifications FOR SELECT TO authenticated
  USING (teacher_id = get_teacher_id() OR teacher_id IS NULL);

DROP POLICY IF EXISTS "teachers_update_notifications" ON notifications;
CREATE POLICY "teachers_update_notifications" ON notifications FOR UPDATE TO authenticated
  USING (teacher_id = get_teacher_id());

-- =====================
-- TRIGGERS
-- =====================

CREATE OR REPLACE FUNCTION touch_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_subject_attendance_touch ON subject_attendance;
CREATE TRIGGER trg_subject_attendance_touch
  BEFORE UPDATE ON subject_attendance
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
