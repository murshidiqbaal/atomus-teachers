import { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthContext';
import { examService } from '@/services/supabase/examService';
import {
  Plus,
  Loader2,
  GraduationCap,
  Calendar,
  X,
  CheckCircle,
  Trash2,
  ChevronDown,
  Search,
  Award,
} from 'lucide-react';
import EmptyState from '@/shared/components/EmptyState';
import { formatDate, todayISO } from '@/lib/utils';

const QUICK_NAMES = [
  'Daily Test',
  'Weekly Test',
  'Chapter Test',
  'Unit Exam',
  'Mock Exam',
  'Surprise Test',
];

export default function ExamsPage() {
  const { teacher, user, assignedBatches, subjectAssignments } = useAuth();
  const qc = useQueryClient();

  const [showCreate, setShowCreate] = useState(false);
  const [filterBatchId, setFilterBatchId] = useState('');
  const [filterSubjectId, setFilterSubjectId] = useState('');
  const [search, setSearch] = useState('');

  const batchIds = assignedBatches.map((b) => b.id);
  const { data: exams = [], isLoading } = useQuery({
    queryKey: ['exams', batchIds, teacher?.id],
    queryFn: () =>
      examService.list({
        batchIds,
        teacherId: teacher?.id,
      }),
    enabled: !!teacher && batchIds.length > 0,
  });

  const filtered = useMemo(() => {
    let list = exams;
    if (filterBatchId) list = list.filter((e) => e.batch_id === filterBatchId);
    if (filterSubjectId) list = list.filter((e) => e.subject_id === filterSubjectId);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((e) => e.name.toLowerCase().includes(q));
    }
    return list;
  }, [exams, filterBatchId, filterSubjectId, search]);

  const deleteExam = async (id: string) => {
    if (!confirm('Delete this exam? This will also delete its marks.')) return;
    try {
      await examService.remove(id);
      await qc.invalidateQueries({ queryKey: ['exams'] });
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Failed to delete');
    }
  };

  const allSubjectsByBatch = useMemo(() => {
    const map = new Map<string, Set<string>>();
    subjectAssignments.forEach((a) => {
      if (a.batch_id && a.subject_id) {
        if (!map.has(a.batch_id)) map.set(a.batch_id, new Set());
        map.get(a.batch_id)!.add(a.subject_id);
      }
    });
    return map;
  }, [subjectAssignments]);

  const subjectFilterOptions = useMemo(() => {
    if (!filterBatchId) {
      const m = new Map<string, { id: string; name: string }>();
      subjectAssignments.forEach((a) => a.subject && m.set(a.subject.id, a.subject));
      return Array.from(m.values());
    }
    const subjectIds = allSubjectsByBatch.get(filterBatchId) ?? new Set();
    const m = new Map<string, { id: string; name: string }>();
    subjectAssignments.forEach((a) => {
      if (a.subject && subjectIds.has(a.subject.id)) m.set(a.subject.id, a.subject);
    });
    return Array.from(m.values());
  }, [filterBatchId, subjectAssignments, allSubjectsByBatch]);

  return (
    <div className="space-y-4 pb-24 md:pb-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-800">Exams</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {exams.length} exam{exams.length !== 1 ? 's' : ''} created
          </p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn-primary gap-2">
          <Plus className="w-4 h-4" /> New Exam
        </button>
      </div>

      {/* Filters */}
      <div className="card">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative sm:col-span-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search exams..."
              className="input-base pl-9"
            />
          </div>
          <FilterSelect
            value={filterBatchId}
            onChange={(v) => {
              setFilterBatchId(v);
              setFilterSubjectId('');
            }}
            options={[{ value: '', label: 'All batches' }, ...assignedBatches.map((b) => ({ value: b.id, label: b.name }))]}
          />
          <FilterSelect
            value={filterSubjectId}
            onChange={setFilterSubjectId}
            options={[{ value: '', label: 'All subjects' }, ...subjectFilterOptions.map((s) => ({ value: s.id, label: s.name }))]}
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
          icon={GraduationCap}
          title="No exams yet"
          description="Create your first exam to start tracking marks"
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((exam) => {
            const isPast = exam.exam_date < todayISO();
            return (
              <div key={exam.id} className="card flex items-start gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                  isPast ? 'bg-slate-100 text-slate-500' : 'bg-amber-100 text-amber-700'
                }`}>
                  <Award className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-800 truncate">{exam.name}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {exam.batch?.name} · {exam.subject?.name}
                      </p>
                    </div>
                    <button
                      onClick={() => deleteExam(exam.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      title="Delete exam"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center gap-3 mt-2 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {formatDate(exam.exam_date)}
                    </span>
                    <span>Total: {exam.total_marks}</span>
                    {isPast && (
                      <span className="ml-auto px-1.5 py-0.5 rounded text-[10px] bg-slate-100 text-slate-500">
                        Past
                      </span>
                    )}
                  </div>
                  {exam.remarks && (
                    <p className="text-xs text-slate-500 mt-1.5 line-clamp-2">{exam.remarks}</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showCreate && (
        <CreateExamSheet
          onClose={() => setShowCreate(false)}
          onCreated={async () => {
            await qc.invalidateQueries({ queryKey: ['exams'] });
            await qc.invalidateQueries({ queryKey: ['upcoming-exams'] });
            setShowCreate(false);
          }}
          teacherId={teacher?.id ?? null}
          userId={user?.id ?? null}
        />
      )}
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

function CreateExamSheet({
  onClose,
  onCreated,
  teacherId,
  userId,
}: {
  onClose: () => void;
  onCreated: () => void;
  teacherId: string | null;
  userId: string | null;
}) {
  const { campuses, courses, assignedBatches, subjectAssignments } = useAuth();
  const [campusId, setCampusId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [name, setName] = useState('');
  const [examDate, setExamDate] = useState(todayISO());
  const [totalMarks, setTotalMarks] = useState(100);
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const courseOptions = useMemo(() => {
    if (!campusId) return courses;
    const batchCourseIds = new Set(
      assignedBatches
        .filter((b) => b.name.toLowerCase().includes('any') || b.campus_id === campusId)
        .map((b) => b.course_id)
    );
    return courses.filter((c) => batchCourseIds.has(c.id));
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

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!batchId || !subjectId || !name.trim() || !examDate) {
      setError('Please fill all required fields.');
      return;
    }
    setSaving(true);
    try {
      const batch = assignedBatches.find((b) => b.id === batchId);
      const { examService } = await import('@/services/supabase/examService');
      await examService.create({
        name: name.trim(),
        exam_date: examDate,
        total_marks: totalMarks,
        course_id: batch?.course_id ?? courseId ?? null,
        batch_id: batchId,
        subject_id: subjectId,
        teacher_id: teacherId,
        campus_id: batch?.campus_id ?? campusId ?? null,
        remarks: remarks.trim() || null,
        created_by: userId,
      });
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create exam.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <div
        className="relative bg-white w-full sm:max-w-lg sm:rounded-2xl rounded-t-2xl shadow-2xl max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-white border-b border-slate-100 px-5 py-3 flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-800">New Exam</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100">
            <X className="w-4 h-4 text-slate-500" />
          </button>
        </div>

        <form onSubmit={submit} className="p-5 space-y-3">
          {/* cascading filters */}
          <div className="grid grid-cols-2 gap-3">
            {campuses.length > 0 && (
              <Field label="Campus">
                <select
                  className="select-base"
                  value={campusId}
                  onChange={(e) => {
                    setCampusId(e.target.value);
                    setCourseId('');
                    setBatchId('');
                    setSubjectId('');
                  }}
                >
                  <option value="">Any</option>
                  {campuses.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="Course">
              <select
                className="select-base"
                value={courseId}
                onChange={(e) => {
                  setCourseId(e.target.value);
                  setBatchId('');
                  setSubjectId('');
                }}
              >
                <option value="">Any</option>
                {courseOptions.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Batch *">
              <select
                className="select-base"
                value={batchId}
                onChange={(e) => {
                  setBatchId(e.target.value);
                  setSubjectId('');
                }}
                required
              >
                <option value="">Select batch</option>
                {batchOptions.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Subject *">
              <select
                className="select-base"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                required
                disabled={!batchId}
              >
                <option value="">Select subject</option>
                {subjectOptions.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </Field>
          </div>

          {/* Exam Name with quick chips */}
          <Field label="Exam Name *">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Chapter 5 Test"
              className="input-base"
              required
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {QUICK_NAMES.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setName(q)}
                  className="text-xs px-2 py-1 bg-blue-50 text-blue-700 rounded-full hover:bg-blue-100 transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Date *">
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="input-base"
                required
              />
            </Field>
            <Field label="Total Marks *">
              <input
                type="number"
                min={1}
                value={totalMarks}
                onChange={(e) => setTotalMarks(Number(e.target.value) || 0)}
                className="input-base"
                required
              />
            </Field>
          </div>

          <Field label="Remarks">
            <textarea
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Optional notes about this exam"
              rows={2}
              className="input-base"
              style={{ resize: 'vertical' }}
            />
          </Field>

          {error && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{error}</p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary gap-2">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
              {saving ? 'Creating…' : 'Create Exam'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs font-medium text-slate-500 mb-1 block">{label}</label>
      {children}
    </div>
  );
}
