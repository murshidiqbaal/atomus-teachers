import { useState, useCallback, useMemo, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/AuthContext';
import { studentService } from '@/services/supabase/studentService';
import { attendanceService } from '@/services/supabase/attendanceService';
import type { AttendanceRecord, AttendanceStatus, Student } from '@/types';
import {
  cycleAttendance,
  getAttendanceColor,
  getAttendanceLabel,
  todayISO,
  formatDate,
} from '@/lib/utils';
import {
  Save,
  CheckCircle,
  XCircle,
  RotateCcw,
  ChevronDown,
  Loader2,
  CalendarCheck,
  Search,
} from 'lucide-react';
import EmptyState from '@/shared/components/EmptyState';

export default function AttendancePage() {
  const { teacher, user, campuses, courses, assignedBatches, subjectAssignments } = useAuth();
  const qc = useQueryClient();

  const [campusId, setCampusId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [search, setSearch] = useState('');
  const [localStatus, setLocalStatus] = useState<Record<string, AttendanceStatus>>({});
  const [localRemarks, setLocalRemarks] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [periodNumber, setPeriodNumber] = useState<number>(1);

  // cascading filter options
  const courseOptions = useMemo(() => {
    if (!campusId) return courses;
    const batchCourseIds = new Set(
      assignedBatches
        .filter((b) => b.name.toLowerCase().includes('any') || b.campus_id === campusId)
        .map((b) => b.course_id)
    );
    return courses.filter((c) => batchCourseIds.has(c.id));
  }, [campusId, courses, assignedBatches]);

  const batchOptions = useMemo(() => {
    return assignedBatches.filter(
      (b) =>
        b.name.toLowerCase().includes('any') ||
        ((!campusId || b.campus_id === campusId) &&
          (!courseId || b.course_id === courseId))
    );
  }, [campusId, courseId, assignedBatches]);

  const subjectOptions = useMemo(() => {
    const inBatch = subjectAssignments.filter(
      (a) => !batchId || !a.batch_id || a.batch_id === batchId
    );
    const map = new Map<string, { id: string; name: string; code: string }>();
    inBatch.forEach((a) => {
      if (a.subject) map.set(a.subject.id, a.subject);
    });
    return Array.from(map.values());
  }, [batchId, subjectAssignments]);

  const batchIds = useMemo(() => assignedBatches.map((b) => b.id), [assignedBatches]);

  // queries
  const { data: students = [], isLoading: studentsLoading } = useQuery({
    queryKey: ['students-batch', batchId, batchIds],
    queryFn: () =>
      batchId
        ? studentService.getStudentsByBatch(batchId)
        : studentService.getStudentsByBatches(batchIds),
    enabled: batchId ? true : batchIds.length > 0,
  });

  const { data: existingAttendance = [], isLoading: attLoading } = useQuery({
    queryKey: ['attendance', batchId, subjectId, date, batchIds, periodNumber],
    queryFn: () =>
      attendanceService.getAttendance(batchId || batchIds, subjectId, date, periodNumber),
    enabled: !!(subjectId && date && (batchId || batchIds.length > 0)),
  });

  // Reset local edits on filter changes immediately to prevent stale states
  useEffect(() => {
    setLocalStatus({});
    setLocalRemarks({});
    setSaved(false);
  }, [campusId, courseId, batchId, subjectId, date, periodNumber]);

  // sync server data → local state
  useEffect(() => {
    if (!existingAttendance.length) return;
    const sm: Record<string, AttendanceStatus> = {};
    const rm: Record<string, string> = {};
    existingAttendance.forEach((r: AttendanceRecord) => {
      sm[r.student_id] = r.status;
      if (r.remarks) rm[r.student_id] = r.remarks;
    });
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLocalStatus(sm);
    setLocalRemarks(rm);
    setSaved(false);
  }, [existingAttendance]);

  const filteredStudents = useMemo(() => {
    let list = students as Student[];
    if (campusId) {
      list = list.filter((s) => s.campus_id === campusId || s.batch?.campus_id === campusId);
    }
    if (courseId) {
      list = list.filter((s) => s.batch?.course_id === courseId);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (s) =>
          s.full_name.toLowerCase().includes(q) ||
          s.roll_number.toLowerCase().includes(q)
      );
    }
    return list;
  }, [students, campusId, courseId, search]);

  const getStatus = useCallback(
    (studentId: string): AttendanceStatus => localStatus[studentId] ?? 'unmarked',
    [localStatus]
  );

  const toggleStatus = useCallback((studentId: string) => {
    setLocalStatus((prev) => ({
      ...prev,
      [studentId]: cycleAttendance(prev[studentId] ?? 'unmarked'),
    }));
    setSaved(false);
  }, []);

  const setStatus = useCallback((studentId: string, status: AttendanceStatus) => {
    setLocalStatus((prev) => ({ ...prev, [studentId]: status }));
    setSaved(false);
  }, []);

  const setRemarks = useCallback((studentId: string, value: string) => {
    setLocalRemarks((prev) => ({ ...prev, [studentId]: value }));
    setSaved(false);
  }, []);

  const markAllPresent = () => {
    const m: Record<string, AttendanceStatus> = {};
    (students as Student[]).forEach((s) => (m[s.id] = 'present'));
    setLocalStatus(m);
    setSaved(false);
  };

  const markAllAbsent = () => {
    const m: Record<string, AttendanceStatus> = {};
    (students as Student[]).forEach((s) => (m[s.id] = 'absent'));
    setLocalStatus(m);
    setSaved(false);
  };

  const reset = () => {
    setLocalStatus({});
    setLocalRemarks({});
    setSaved(false);
  };

  const saveAttendance = async () => {
    setError('');
    if (!subjectId) return;
    if (date > todayISO()) {
      setError('Cannot mark attendance for a future date.');
      return;
    }
    setSaving(true);
    try {
      const batch = assignedBatches.find((b) => b.id === batchId);
      const records: AttendanceRecord[] = (students as Student[]).map((s) => {
        const sBatch = s.batch ?? assignedBatches.find((b) => b.id === s.batch_id);
        const existing = (existingAttendance as AttendanceRecord[]).find((x) => x.student_id === s.id);
        return {
          id: existing?.id,
          student_id: s.id,
          subject_id: subjectId,
          teacher_id: teacher?.id ?? null,
          batch_id: s.batch_id || batchId,
          course_id: sBatch?.course_id || batch?.course_id || courseId || null,
          campus_id: s.campus_id || sBatch?.campus_id || batch?.campus_id || campusId || null,
          attendance_date: date,
          status: getStatus(s.id),
          remarks: localRemarks[s.id] || null,
          marked_by: user?.id ?? null,
          period_number: periodNumber,
          period_label: `Period ${periodNumber}`,
        };
      });
      await attendanceService.upsertBulkAttendance(records);
      await qc.invalidateQueries({ queryKey: ['attendance'] });
      await qc.invalidateQueries({ queryKey: ['today-summary'] });
      setSaved(true);
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message : 'Failed to save attendance.');
    } finally {
      setSaving(false);
    }
  };

  const isLoading = studentsLoading || attLoading;
  const canSave = !!(subjectId && (students as Student[]).length && !isLoading);

  const summary = useMemo(() => {
    if (!(students as Student[]).length) return null;
    const arr = (students as Student[]).map((s) => getStatus(s.id));
    return {
      present: arr.filter((s) => s === 'present').length,
      absent: arr.filter((s) => s === 'absent').length,
      late: arr.filter((s) => s === 'late').length,
      leave: arr.filter((s) => s === 'leave').length,
      unmarked: arr.filter((s) => s === 'unmarked').length,
    };
  }, [students, getStatus]);

  return (
    <div className="space-y-4 pb-24 md:pb-6">
      {/* Cascading filters */}
      <div className="card space-y-3">
        <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
          <CalendarCheck className="w-4 h-4 text-blue-700" />
          Subject Attendance
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {campuses.length > 0 && (
            <Select
              label="Campus"
              value={campusId}
              onChange={(v) => {
                setCampusId(v);
                setCourseId('');
                setBatchId('');
                setSubjectId('');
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
            }}
            options={[{ value: '', label: 'All courses' }, ...courseOptions.map((c) => ({ value: c.id, label: c.name }))]}
          />
          <Select
            label="Batch"
            value={batchId}
            onChange={(v) => {
              setBatchId(v);
              setSubjectId('');
            }}
            options={[{ value: '', label: 'All batches' }, ...batchOptions.map((b) => ({ value: b.id, label: b.name }))]}
          />
          <Select
            label="Subject"
            value={subjectId}
            onChange={setSubjectId}
            options={[{ value: '', label: 'Select subject' }, ...subjectOptions.map((s) => ({ value: s.id, label: s.name }))]}
          />
          <Select
            label="Period"
            value={String(periodNumber)}
            onChange={(v) => {
              setPeriodNumber(Number(v));
            }}
            options={Array.from({ length: 5 }, (_, i) => ({
              value: String(i + 1),
              label: `Period ${i + 1}`,
            }))}
          />
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Date</label>
            <input
              type="date"
              value={date}
              max={todayISO()}
              onChange={(e) => setDate(e.target.value)}
              className="input-base"
            />
          </div>
        </div>
      </div>

      {/* Summary + Bulk actions */}
      {(students as Student[]).length > 0 && (
        <div className="card flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-xs flex-wrap">
            {summary && (
              <>
                <Pill color="emerald" label={`P ${summary.present}`} />
                <Pill color="red" label={`A ${summary.absent}`} />
                <Pill color="amber" label={`L ${summary.late}`} />
                <Pill color="blue" label={`Lv ${summary.leave}`} />
                <Pill color="slate" label={`— ${summary.unmarked}`} />
              </>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button onClick={markAllPresent} className="btn-ghost text-xs gap-1.5">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
              All P
            </button>
            <button onClick={markAllAbsent} className="btn-ghost text-xs gap-1.5">
              <XCircle className="w-3.5 h-3.5 text-red-600" />
              All A
            </button>
            <button onClick={reset} className="btn-ghost text-xs gap-1.5">
              <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
              Reset
            </button>
          </div>
        </div>
      )}

      {/* Search */}
      {(students as Student[]).length > 0 && (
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

      {/* Main */}
      {!subjectId ? (
        <EmptyState
          icon={CalendarCheck}
          title="Choose subject"
          description="Pick a subject above to start marking attendance"
        />
      ) : isLoading ? (
        <div className="card flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-blue-700" />
        </div>
      ) : filteredStudents.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title={search ? 'No students match' : 'No students in this batch'}
        />
      ) : (
        <div className="card p-0 overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
              {filteredStudents.length} Students · {formatDate(date)}
            </p>
            <p className="text-xs text-slate-400 hidden sm:block">Tap circle to cycle: P → A → L → Lv → —</p>
          </div>
          <ul className="divide-y divide-slate-100">
            {filteredStudents.map((student) => {
              const status = getStatus(student.id);
              return (
                <li key={student.id} className="px-3 sm:px-4 py-3 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-blue-900 text-white text-xs font-bold flex items-center justify-center flex-shrink-0">
                    {student.full_name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-800 truncate">{student.full_name}</p>
                    <p className="text-xs text-slate-500">Roll {student.roll_number}</p>
                  </div>
                  {/* status group */}
                  <div className="flex items-center gap-1.5">
                    {(['present', 'absent', 'late', 'leave'] as AttendanceStatus[]).map((opt) => (
                      <button
                        key={opt}
                        onClick={() => setStatus(student.id, status === opt ? 'unmarked' : opt)}
                        className={`hidden sm:flex w-8 h-8 rounded-lg items-center justify-center border-2 text-xs font-bold transition ${
                          status === opt
                            ? getAttendanceColor(opt)
                            : 'bg-white text-slate-400 border-slate-200 hover:border-slate-300'
                        }`}
                        title={opt}
                      >
                        {getAttendanceLabel(opt)}
                      </button>
                    ))}
                    {/* mobile single toggle */}
                    <button
                      onClick={() => toggleStatus(student.id)}
                      className={`sm:hidden w-10 h-10 rounded-full border-2 text-sm font-bold flex items-center justify-center ${getAttendanceColor(status)}`}
                    >
                      {getAttendanceLabel(status)}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Optional remarks */}
          <details className="border-t border-slate-100">
            <summary className="px-4 py-2 text-xs text-slate-500 cursor-pointer hover:bg-slate-50">
              Add remarks (optional)
            </summary>
            <div className="px-4 py-3 space-y-2 max-h-72 overflow-y-auto">
              {filteredStudents.map((s) => (
                <div key={s.id} className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 w-32 truncate">{s.full_name}</span>
                  <input
                    type="text"
                    value={localRemarks[s.id] ?? ''}
                    onChange={(e) => setRemarks(s.id, e.target.value)}
                    placeholder="Optional note…"
                    className="input-base text-xs"
                  />
                </div>
              ))}
            </div>
          </details>
        </div>
      )}

      {error && (
        <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{error}</p>
      )}

      {/* Sticky save bar */}
      {canSave && (
        <div className="fixed left-0 right-0 bottom-[60px] md:bottom-0 md:left-[240px] z-30 bg-white/95 border-t border-slate-200 backdrop-blur supports-[backdrop-filter]:bg-white/75 px-4 py-2">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
            <p className="text-xs text-slate-600 hidden sm:block">
              {summary?.present ?? 0} present · {summary?.absent ?? 0} absent · {summary?.unmarked ?? 0} unmarked
            </p>
            <button
              onClick={saveAttendance}
              disabled={saving}
              className="btn-primary gap-2 ml-auto"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : saved ? <CheckCircle className="w-4 h-4" /> : <Save className="w-4 h-4" />}
              {saving ? 'Saving…' : saved ? 'Saved' : 'Save Attendance'}
            </button>
          </div>
        </div>
      )}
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

function Pill({ color, label }: { color: 'emerald' | 'red' | 'amber' | 'slate' | 'blue'; label: string }) {
  const map = {
    emerald: 'bg-emerald-100 text-emerald-700',
    red: 'bg-red-100 text-red-700',
    amber: 'bg-amber-100 text-amber-700',
    slate: 'bg-slate-100 text-slate-600',
    blue: 'bg-blue-100 text-blue-700',
  };
  return <span className={`px-2 py-1 rounded-full font-medium ${map[color]}`}>{label}</span>;
}
