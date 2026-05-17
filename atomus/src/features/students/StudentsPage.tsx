import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthContext';
import { studentService } from '@/services/supabase/studentService';
import type { Student } from '@/types';
import { Search, ChevronDown, Users, X, Phone, Mail, Loader2 } from 'lucide-react';
import EmptyState from '@/shared/components/EmptyState';
import { formatDate } from '@/lib/utils';

export default function StudentsPage() {
  const { campuses, courses, assignedBatches, assignedSubjects } = useAuth();
  const [search, setSearch] = useState('');
  const [campusId, setCampusId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [drawer, setDrawer] = useState<Student | null>(null);
  const [perfSubjectId, setPerfSubjectId] = useState('');

  const batchIds = assignedBatches.map((b) => b.id);

  const { data: allStudents = [], isLoading } = useQuery({
    queryKey: ['all-students', batchIds],
    queryFn: () => studentService.getStudentsByBatches(batchIds),
    enabled: batchIds.length > 0,
  });

  const courseOptions = useMemo(() => {
    if (!campusId) return courses;
    const cids = new Set(
      assignedBatches
        .filter((b) => b.name.toLowerCase().includes('any') || b.campus_id === campusId)
        .map((b) => b.course_id)
    );
    return courses.filter((c) => cids.has(c.id));
  }, [campusId, courses, assignedBatches]);

  const batchOptions = useMemo(
    () =>
      assignedBatches.filter(
        (b) =>
          b.name.toLowerCase().includes('any') ||
          ((!campusId || b.campus_id === campusId) &&
            (!courseId || b.course_id === courseId))
      ),
    [campusId, courseId, assignedBatches]
  );

  const filtered = useMemo(() => {
    let list = allStudents as Student[];
    if (campusId) list = list.filter((s) => s.campus_id === campusId || s.batch?.campus_id === campusId);
    if (courseId) list = list.filter((s) => s.batch?.course_id === courseId);
    if (batchId) list = list.filter((s) => s.batch_id === batchId);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (s) =>
          s.full_name.toLowerCase().includes(q) ||
          s.roll_number.toLowerCase().includes(q) ||
          s.email?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [allStudents, campusId, courseId, batchId, search]);

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Stat label="Total Students" value={(allStudents as Student[]).length} />
        <Stat label="Batches" value={assignedBatches.length} />
        <Stat label="Subjects" value={assignedSubjects.length} />
        <Stat label="Showing" value={filtered.length} />
      </div>

      {/* Filters */}
      <div className="card">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or roll..."
              className="input-base pl-9"
            />
          </div>
          {campuses.length > 0 && (
            <FilterSelect
              value={campusId}
              onChange={(v) => {
                setCampusId(v);
                setCourseId('');
                setBatchId('');
              }}
              options={[{ value: '', label: 'All campuses' }, ...campuses.map((c) => ({ value: c.id, label: c.name }))]}
            />
          )}
          <FilterSelect
            value={courseId}
            onChange={(v) => {
              setCourseId(v);
              setBatchId('');
            }}
            options={[{ value: '', label: 'All courses' }, ...courseOptions.map((c) => ({ value: c.id, label: c.name }))]}
          />
          <FilterSelect
            value={batchId}
            onChange={setBatchId}
            options={[{ value: '', label: 'All batches' }, ...batchOptions.map((b) => ({ value: b.id, label: b.name }))]}
          />
        </div>
      </div>

      {/* List */}
      {isLoading ? (
        <div className="card flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-blue-700" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title={search || campusId || courseId || batchId ? 'No students match your filters' : 'No students assigned'}
          description="Students enrolled in your batches will appear here"
        />
      ) : (
        <>
          {/* Mobile cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 md:hidden">
            {filtered.map((s) => (
              <button
                key={s.id}
                onClick={() => { setDrawer(s); setPerfSubjectId(''); }}
                className="card text-left flex items-center gap-3 active:bg-slate-50"
              >
                <div className="w-10 h-10 bg-blue-900 rounded-full text-white text-sm font-bold flex items-center justify-center flex-shrink-0">
                  {s.full_name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-800 truncate">{s.full_name}</p>
                  <p className="text-xs text-slate-500">Roll {s.roll_number}</p>
                  <div className="flex gap-1.5 mt-1 flex-wrap">
                    {s.batch?.name && (
                      <span className="text-[10px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded font-medium">
                        {s.batch.name}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Desktop table */}
          <div className="card p-0 overflow-hidden hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">#</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Student</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Roll</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Batch</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Course</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Contact</th>
                    <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((s, idx) => (
                    <tr key={s.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-4 py-3 text-slate-400 text-xs">{idx + 1}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 bg-blue-900 rounded-full text-white text-xs font-bold flex items-center justify-center">
                            {s.full_name.charAt(0).toUpperCase()}
                          </div>
                          <span className="font-medium text-slate-800">{s.full_name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-500">{s.roll_number}</td>
                      <td className="px-4 py-3">
                        <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded font-medium">
                          {s.batch?.name ?? '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-500 text-xs">{s.batch?.course?.name ?? '—'}</td>
                      <td className="px-4 py-3 text-slate-500 text-xs">{s.phone ?? s.email ?? '—'}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => { setDrawer(s); setPerfSubjectId(''); }}
                          className="text-xs font-medium text-blue-700 hover:text-blue-800"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {drawer && (
        <StudentDrawer
          student={drawer}
          onClose={() => setDrawer(null)}
          subjects={assignedSubjects}
          perfSubjectId={perfSubjectId}
          setPerfSubjectId={setPerfSubjectId}
        />
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="card text-center">
      <p className="text-2xl font-bold text-slate-800">{value}</p>
      <p className="text-xs text-slate-500 mt-0.5">{label}</p>
    </div>
  );
}

function FilterSelect({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="select-base pr-8"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
    </div>
  );
}

function StudentDrawer({
  student,
  onClose,
  subjects,
  perfSubjectId,
  setPerfSubjectId,
}: {
  student: Student;
  onClose: () => void;
  subjects: { id: string; name: string }[];
  perfSubjectId: string;
  setPerfSubjectId: (v: string) => void;
}) {
  const { data: attendance } = useQuery({
    queryKey: ['student-att', student.id, perfSubjectId || 'all'],
    queryFn: () => studentService.getStudentAttendanceSummary(student.id, perfSubjectId || undefined),
  });
  const { data: recentMarks = [] } = useQuery({
    queryKey: ['student-recent-marks', student.id],
    queryFn: () => studentService.getStudentRecentMarks(student.id, 5),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-end" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <div
        className="relative bg-white w-full sm:max-w-md sm:h-[90dvh] sm:rounded-2xl rounded-t-2xl shadow-2xl max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-white border-b border-slate-100 px-5 py-3 flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-800">Student details</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100">
            <X className="w-4 h-4 text-slate-500" />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 bg-blue-900 rounded-full text-white text-xl font-bold flex items-center justify-center">
              {student.full_name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-base font-semibold text-slate-800">{student.full_name}</p>
              <p className="text-sm text-slate-500">Roll {student.roll_number}</p>
              <p className="text-xs text-slate-400">{student.batch?.name} · {student.batch?.course?.name}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {student.phone && (
              <a href={`tel:${student.phone}`} className="card flex items-center gap-2 hover:bg-blue-50 transition-colors">
                <Phone className="w-4 h-4 text-blue-700" />
                <span className="text-xs text-slate-700">{student.phone}</span>
              </a>
            )}
            {student.email && (
              <a href={`mailto:${student.email}`} className="card flex items-center gap-2 hover:bg-blue-50 transition-colors min-w-0">
                <Mail className="w-4 h-4 text-blue-700 flex-shrink-0" />
                <span className="text-xs text-slate-700 truncate">{student.email}</span>
              </a>
            )}
          </div>

          {/* Attendance */}
          <div className="card">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-slate-700 uppercase tracking-wide">Attendance</p>
              <select
                value={perfSubjectId}
                onChange={(e) => setPerfSubjectId(e.target.value)}
                className="text-xs border border-slate-200 rounded-md px-1.5 py-0.5 focus:outline-none"
              >
                <option value="">All subjects</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-3">
              <p className="text-3xl font-bold text-slate-800">{attendance?.percentage ?? 0}%</p>
              <div className="text-xs text-slate-500">
                <p>{attendance?.present ?? 0} of {attendance?.total ?? 0} classes</p>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden w-32 mt-1">
                  <div
                    className="h-full bg-emerald-500 rounded-full"
                    style={{ width: `${attendance?.percentage ?? 0}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Recent marks */}
          <div className="card">
            <p className="text-xs font-semibold text-slate-700 uppercase tracking-wide mb-2">Recent Marks</p>
            {recentMarks.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">No marks recorded yet</p>
            ) : (
              <ul className="space-y-2">
                {recentMarks.map((m, i) => {
                  const pct = m.total_marks ? Math.round((m.marks_obtained / m.total_marks) * 100) : 0;
                  return (
                    <li key={i} className="flex items-center justify-between text-xs">
                      <div className="min-w-0">
                        <p className="text-sm text-slate-800 truncate">{m.exam_name}</p>
                        <p className="text-xs text-slate-400">{m.exam_date ? formatDate(m.exam_date) : ''}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold text-slate-700">
                          {m.marks_obtained}/{m.total_marks}
                        </p>
                        <p className="text-xs text-slate-400">{pct}%</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
