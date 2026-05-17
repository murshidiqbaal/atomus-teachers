import { useState, useCallback, useMemo, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthContext';
import { studentService } from '@/services/supabase/studentService';
import { marksService } from '@/services/supabase/marksService';
import { examService } from '@/services/supabase/examService';
import type { Mark, Student, Exam } from '@/types';
import {
  calcPerformance,
  getPerformanceBadge,
  calcPercentage,
  formatDate,
} from '@/lib/utils';
import {
  Save,
  ChevronDown,
  Loader2,
  CheckCircle,
  Award,
  Search,
} from 'lucide-react';
import EmptyState from '@/shared/components/EmptyState';

interface MarkRow {
  student: Student;
  marks_obtained: number | '';
  total_marks: number;
  remarks: string;
}

export default function MarksPage() {
  const { campuses, courses, assignedBatches, subjectAssignments } = useAuth();
  const qc = useQueryClient();

  const [campusId, setCampusId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [examId, setExamId] = useState('');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<Record<string, MarkRow>>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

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

  const subjectOptions = useMemo(() => {
    const m = new Map<string, { id: string; name: string }>();
    subjectAssignments
      .filter((a) => !batchId || !a.batch_id || a.batch_id === batchId)
      .forEach((a) => a.subject && m.set(a.subject.id, a.subject));
    return Array.from(m.values());
  }, [batchId, subjectAssignments]);

  const { data: exams = [] } = useQuery({
    queryKey: ['exams-by-batch-subject', batchId, subjectId],
    queryFn: () => examService.getByBatchSubject(batchId, subjectId),
    enabled: !!(batchId && subjectId),
  });

  const { data: students = [], isLoading: studentsLoading } = useQuery({
    queryKey: ['students-batch', batchId],
    queryFn: () => studentService.getStudentsByBatch(batchId),
    enabled: !!batchId,
  });

  const selectedExam = (exams as Exam[]).find((e) => e.id === examId);

  const { data: existingMarks = [], isLoading: marksLoading } = useQuery({
    queryKey: ['marks', examId, subjectId],
    queryFn: () => marksService.getMarksByExam(examId, subjectId),
    enabled: !!(examId && subjectId),
  });

  // sync server data → row state
  useEffect(() => {
    if (!examId || !(students as Student[]).length) return;
    const map: Record<string, Mark> = {};
    (existingMarks as Mark[]).forEach((m) => (map[m.student_id] = m));
    const next: Record<string, MarkRow> = {};
    (students as Student[]).forEach((s) => {
      const exist = map[s.id];
      next[s.id] = {
        student: s,
        marks_obtained: exist ? exist.marks_obtained : '',
        total_marks: exist ? exist.total_marks : (selectedExam?.total_marks ?? 100),
        remarks: exist?.remarks ?? '',
      };
    });
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRows(next);
    setSaved(false);
  }, [existingMarks, students, examId, selectedExam]);

  const filteredStudents = useMemo(() => {
    if (!search.trim()) return students as Student[];
    const q = search.toLowerCase();
    return (students as Student[]).filter(
      (s) =>
        s.full_name.toLowerCase().includes(q) ||
        s.roll_number.toLowerCase().includes(q)
    );
  }, [students, search]);

  const updateRow = useCallback(
    (id: string, field: keyof Omit<MarkRow, 'student'>, value: string | number) => {
      setRows((prev) => ({
        ...prev,
        [id]: {
          ...prev[id],
          [field]: field === 'remarks' ? value : value === '' ? '' : Number(value),
        },
      }));
      setSaved(false);
    },
    []
  );

  const saveAll = async () => {
    if (!examId || !subjectId) return;
    setSaving(true);
    try {
      const marks: Mark[] = Object.values(rows)
        .filter((r) => r.marks_obtained !== '')
        .map((r) => ({
          exam_id: examId,
          student_id: r.student.id,
          subject_id: subjectId,
          marks_obtained: Number(r.marks_obtained),
          total_marks: r.total_marks,
          remarks: r.remarks || null,
        }));
      await marksService.upsertBulkMarks(marks);
      await qc.invalidateQueries({ queryKey: ['marks'] });
      setSaved(true);
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const isLoading = studentsLoading || marksLoading;
  const canSave = !!(examId && subjectId && (students as Student[]).length);

  return (
    <div className="space-y-4 pb-24 md:pb-6">
      {/* Cascading filters */}
      <div className="card space-y-3">
        <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
          <Award className="w-4 h-4 text-blue-700" />
          Marks Entry
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {campuses.length > 0 && (
            <Select
              label="Campus"
              value={campusId}
              onChange={(v) => {
                setCampusId(v);
                setCourseId('');
                setBatchId('');
                setSubjectId('');
                setExamId('');
              }}
              options={[{ value: '', label: 'All campuses' }, ...campuses.map((c) => ({ value: c.id, label: c.name }))]}
            />
          )}
          <Select
            label="Course"
            value={courseId}
            onChange={(v) => {
              setCourseId(v);
              setBatchId('');
              setSubjectId('');
              setExamId('');
            }}
            options={[{ value: '', label: 'All courses' }, ...courseOptions.map((c) => ({ value: c.id, label: c.name }))]}
          />
          <Select
            label="Batch"
            value={batchId}
            onChange={(v) => {
              setBatchId(v);
              setSubjectId('');
              setExamId('');
            }}
            options={[{ value: '', label: 'Select batch' }, ...batchOptions.map((b) => ({ value: b.id, label: b.name }))]}
          />
          <Select
            label="Subject"
            value={subjectId}
            onChange={(v) => {
              setSubjectId(v);
              setExamId('');
            }}
            disabled={!batchId}
            options={[{ value: '', label: 'Select subject' }, ...subjectOptions.map((s) => ({ value: s.id, label: s.name }))]}
          />
          <Select
            label="Exam"
            value={examId}
            onChange={setExamId}
            disabled={!subjectId}
            options={[
              { value: '', label: 'Select exam' },
              ...(exams as Exam[]).map((e) => ({ value: e.id, label: `${e.name} — ${formatDate(e.exam_date)}` })),
            ]}
          />
        </div>

        {selectedExam && (
          <div className="flex items-center gap-2 text-xs text-blue-800 bg-blue-50 rounded-lg px-3 py-2">
            <Award className="w-3.5 h-3.5 text-blue-600" />
            <span className="font-semibold">{selectedExam.name}</span>
            <span className="text-blue-400">·</span>
            <span>Total: {selectedExam.total_marks}</span>
            <span className="text-blue-400">·</span>
            <span>{formatDate(selectedExam.exam_date)}</span>
          </div>
        )}
      </div>

      {/* Search */}
      {(students as Student[]).length > 0 && examId && (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search students..."
            className="input-base pl-9"
          />
        </div>
      )}

      {/* Content */}
      {!batchId || !subjectId || !examId ? (
        <EmptyState
          icon={Award}
          title="Choose batch, subject, and exam"
          description="Pick filters above to enter marks. Create exams from the Exams page."
        />
      ) : isLoading ? (
        <div className="card flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-blue-700" />
        </div>
      ) : filteredStudents.length === 0 ? (
        <EmptyState icon={Award} title={search ? 'No students match' : 'No students in this batch'} />
      ) : (
        <>
          {/* Mobile cards */}
          <div className="space-y-2 md:hidden">
            {filteredStudents.map((s) => {
              const row = rows[s.id];
              const pct = row && row.marks_obtained !== '' ? calcPercentage(Number(row.marks_obtained), row.total_marks) : null;
              const perf = row && row.marks_obtained !== '' ? calcPerformance(Number(row.marks_obtained), row.total_marks) : null;
              const badge = perf ? getPerformanceBadge(perf) : null;
              return (
                <div key={s.id} className="card">
                  <div className="flex items-center gap-2 justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-9 h-9 rounded-full bg-blue-900 text-white text-xs font-bold flex items-center justify-center">
                        {s.full_name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-800">{s.full_name}</p>
                        <p className="text-xs text-slate-500">Roll {s.roll_number}</p>
                      </div>
                    </div>
                    {badge && (
                      <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${badge.className}`}>
                        {badge.label}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <Field label="Marks">
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        max={row?.total_marks ?? 100}
                        value={row?.marks_obtained ?? ''}
                        onChange={(e) => updateRow(s.id, 'marks_obtained', e.target.value)}
                        placeholder="—"
                        className="input-base text-center font-bold"
                      />
                    </Field>
                    <Field label="Total">
                      <input
                        type="number"
                        min={1}
                        value={row?.total_marks ?? selectedExam?.total_marks ?? 100}
                        onChange={(e) => updateRow(s.id, 'total_marks', e.target.value)}
                        className="input-base text-center"
                      />
                    </Field>
                    <Field label="%">
                      <div className="input-base text-center text-slate-600 font-medium">{pct ?? '—'}</div>
                    </Field>
                  </div>
                  <div className="mt-2">
                    <input
                      type="text"
                      value={row?.remarks ?? ''}
                      onChange={(e) => updateRow(s.id, 'remarks', e.target.value)}
                      placeholder="Remarks (optional)"
                      className="input-base text-xs"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop table */}
          <div className="card hidden md:block p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    {['#', 'Student', 'Roll', 'Marks', 'Total', '%', 'Performance', 'Remarks'].map((h) => (
                      <th
                        key={h}
                        className={`px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide ${
                          ['Marks', 'Total', '%', 'Performance'].includes(h) ? 'text-center' : 'text-left'
                        }`}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((s, idx) => {
                    const row = rows[s.id];
                    const pct = row && row.marks_obtained !== '' ? calcPercentage(Number(row.marks_obtained), row.total_marks) : null;
                    const perf = row && row.marks_obtained !== '' ? calcPerformance(Number(row.marks_obtained), row.total_marks) : null;
                    const badge = perf ? getPerformanceBadge(perf) : null;
                    return (
                      <tr key={s.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-4 py-2.5 text-slate-400 text-xs">{idx + 1}</td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-full bg-blue-900 text-white text-xs font-bold flex items-center justify-center">
                              {s.full_name.charAt(0).toUpperCase()}
                            </div>
                            <span className="font-medium text-slate-800">{s.full_name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-slate-500 text-xs">{s.roll_number}</td>
                        <td className="px-4 py-2 text-center">
                          <input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            max={row?.total_marks ?? 100}
                            value={row?.marks_obtained ?? ''}
                            onChange={(e) => updateRow(s.id, 'marks_obtained', e.target.value)}
                            placeholder="—"
                            className="w-20 text-center font-bold border border-slate-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent"
                          />
                        </td>
                        <td className="px-4 py-2 text-center">
                          <input
                            type="number"
                            min={1}
                            value={row?.total_marks ?? selectedExam?.total_marks ?? 100}
                            onChange={(e) => updateRow(s.id, 'total_marks', e.target.value)}
                            className="w-20 text-center border border-slate-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent"
                          />
                        </td>
                        <td className="px-4 py-2.5 text-center text-slate-600 font-medium">{pct ?? <span className="text-slate-300">—</span>}</td>
                        <td className="px-4 py-2.5 text-center">
                          {badge ? (
                            <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${badge.className}`}>
                              {badge.label}
                            </span>
                          ) : (
                            <span className="text-slate-300 text-xs">—</span>
                          )}
                        </td>
                        <td className="px-4 py-2">
                          <input
                            type="text"
                            value={row?.remarks ?? ''}
                            onChange={(e) => updateRow(s.id, 'remarks', e.target.value)}
                            placeholder="Remarks..."
                            className="w-full text-xs text-slate-600 border border-transparent rounded-md px-2 py-1.5 hover:bg-slate-50 focus:outline-none focus:bg-white focus:border-slate-200 focus:ring-2 focus:ring-blue-600 focus:border-transparent"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Sticky save bar */}
      {canSave && (
        <div className="fixed left-0 right-0 bottom-[60px] md:bottom-0 md:left-[240px] z-30 bg-white/95 border-t border-slate-200 backdrop-blur supports-[backdrop-filter]:bg-white/75 px-4 py-2">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
            <p className="text-xs text-slate-600 hidden sm:block">
              {Object.values(rows).filter((r) => r.marks_obtained !== '').length} of {(students as Student[]).length} entered
            </p>
            <button onClick={saveAll} disabled={saving} className="btn-primary gap-2 ml-auto">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : saved ? <CheckCircle className="w-4 h-4" /> : <Save className="w-4 h-4" />}
              {saving ? 'Saving…' : saved ? 'Saved' : 'Save All Marks'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs text-slate-500 mb-1 block">{label}</label>
      {children}
    </div>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  disabled?: boolean;
}) {
  return (
    <div>
      <label className="text-xs font-medium text-slate-500 mb-1 block">{label}</label>
      <div className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="select-base pr-8"
          disabled={disabled}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
      </div>
    </div>
  );
}
