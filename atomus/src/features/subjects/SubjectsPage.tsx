import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useAuth } from '@/features/auth/AuthContext';
import { studentService } from '@/services/supabase/studentService';
import { attendanceService } from '@/services/supabase/attendanceService';
import { marksService } from '@/services/supabase/marksService';
import { BookOpen, Users, GraduationCap, TrendingUp, Loader2 } from 'lucide-react';
import EmptyState from '@/shared/components/EmptyState';
import type { Student, Mark } from '@/types';

const PIE_COLORS = ['#10b981', '#f59e0b', '#3b82f6', '#ef4444'];

export default function SubjectsPage() {
  const { assignedBatches, assignedSubjects, subjectAssignments } = useAuth();
  const [activeSubjectId, setActiveSubjectId] = useState(assignedSubjects[0]?.id ?? '');

  // pick the first subject as active when list loads
  if (!activeSubjectId && assignedSubjects.length) {
    setActiveSubjectId(assignedSubjects[0].id);
  }

  const activeSubject = assignedSubjects.find((s) => s.id === activeSubjectId);

  const batchIdsForSubject = useMemo(() => {
    const ids = new Set<string>();
    subjectAssignments
      .filter((a) => a.subject_id === activeSubjectId)
      .forEach((a) => {
        if (a.batch_id) ids.add(a.batch_id);
      });
    if (!ids.size) return assignedBatches.map((b) => b.id);
    return Array.from(ids);
  }, [activeSubjectId, subjectAssignments, assignedBatches]);

  const allBatchIds = assignedBatches.map((b) => b.id);

  const { data: allStudents = [], isLoading: studentsLoading } = useQuery({
    queryKey: ['all-students', allBatchIds],
    queryFn: () => studentService.getStudentsByBatches(allBatchIds),
    enabled: allBatchIds.length > 0,
  });

  const { data: trend = [] } = useQuery({
    queryKey: ['att-trend', activeSubjectId],
    queryFn: () => attendanceService.getAttendanceTrend(activeSubjectId, 14),
    enabled: !!activeSubjectId,
  });

  const { data: summary } = useQuery({
    queryKey: ['subj-summary', activeSubjectId, batchIdsForSubject],
    queryFn: () => attendanceService.getSubjectAttendanceSummary(activeSubjectId, batchIdsForSubject),
    enabled: !!activeSubjectId && batchIdsForSubject.length > 0,
  });

  const { data: marks = [] } = useQuery({
    queryKey: ['subj-marks', activeSubjectId, batchIdsForSubject],
    queryFn: () => marksService.getMarksBySubject(activeSubjectId, batchIdsForSubject),
    enabled: !!activeSubjectId && batchIdsForSubject.length > 0,
  });

  const studentsInSubject = useMemo(
    () => (allStudents as Student[]).filter((s) => batchIdsForSubject.includes(s.batch_id)),
    [allStudents, batchIdsForSubject]
  );

  // batch-wise student count for active subject
  const batchStats = useMemo(() => {
    return assignedBatches
      .filter((b) => batchIdsForSubject.includes(b.id))
      .map((b) => ({
        name: b.name,
        students: (allStudents as Student[]).filter((s) => s.batch_id === b.id).length,
      }));
  }, [assignedBatches, batchIdsForSubject, allStudents]);

  // top students by average marks in this subject
  const topStudents = useMemo(() => {
    const map = new Map<string, { name: string; total: number; obtained: number; count: number }>();
    (marks as Mark[]).forEach((m) => {
      const name = m.student?.full_name ?? '—';
      const cur = map.get(m.student_id) ?? { name, total: 0, obtained: 0, count: 0 };
      cur.total += m.total_marks;
      cur.obtained += m.marks_obtained;
      cur.count += 1;
      map.set(m.student_id, cur);
    });
    const arr = Array.from(map.values())
      .filter((x) => x.total > 0)
      .map((x) => ({ name: x.name, pct: Math.round((x.obtained / x.total) * 100) }))
      .sort((a, b) => b.pct - a.pct)
      .slice(0, 5);
    return arr;
  }, [marks]);

  const distribution = useMemo(() => {
    if (!summary) return [];
    return [
      { name: 'Present', value: summary.present },
      { name: 'Late', value: summary.late },
      { name: 'Leave', value: summary.leave },
      { name: 'Absent', value: summary.absent },
    ];
  }, [summary]);

  if (assignedSubjects.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No subjects assigned"
        description="Your assigned subjects will appear here"
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Subject picker chips */}
      <div className="flex gap-2 overflow-x-auto scrollbar-hide -mx-4 px-4 pb-1">
        {assignedSubjects.map((s) => {
          const active = s.id === activeSubjectId;
          return (
            <button
              key={s.id}
              onClick={() => setActiveSubjectId(s.id)}
              className={`flex-shrink-0 px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                active
                  ? 'bg-blue-900 text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {s.name}
            </button>
          );
        })}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          icon={BookOpen}
          color="bg-blue-100 text-blue-700"
          value={activeSubject?.name ?? '—'}
          label="Active Subject"
          small
        />
        <StatCard
          icon={Users}
          color="bg-emerald-100 text-emerald-700"
          value={studentsInSubject.length}
          label="Students"
        />
        <StatCard
          icon={GraduationCap}
          color="bg-amber-100 text-amber-700"
          value={batchIdsForSubject.length}
          label="Batches"
        />
        <StatCard
          icon={TrendingUp}
          color="bg-purple-100 text-purple-700"
          value={`${summary?.percentage ?? 0}%`}
          label="Avg Attendance"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Attendance trend */}
        <div className="card">
          <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-blue-700" />
            Attendance Trend (14 days)
          </h3>
          {studentsLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-5 h-5 animate-spin text-blue-700" />
            </div>
          ) : trend.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No attendance data yet</p>
          ) : (
            <div style={{ width: '100%', height: 220 }}>
              <ResponsiveContainer>
                <LineChart data={trend} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#64748b' }} tickFormatter={(d) => d.slice(5)} />
                  <YAxis tick={{ fontSize: 10, fill: '#64748b' }} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="present" stroke="#10b981" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="absent" stroke="#ef4444" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="late" stroke="#f59e0b" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Attendance distribution */}
        <div className="card">
          <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-700" />
            Attendance Distribution
          </h3>
          {!summary || summary.total === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No attendance recorded yet</p>
          ) : (
            <div style={{ width: '100%', height: 220 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={distribution} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} innerRadius={40} label={false}>
                    {distribution.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Batch sizes */}
        <div className="card">
          <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-700" />
            Students per Batch
          </h3>
          {batchStats.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No batches</p>
          ) : (
            <div style={{ width: '100%', height: 220 }}>
              <ResponsiveContainer>
                <BarChart data={batchStats} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#64748b' }} allowDecimals={false} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Bar dataKey="students" fill="#1e3a8a" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Top students */}
        <div className="card">
          <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-blue-700" />
            Top Performing Students
          </h3>
          {topStudents.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No marks recorded yet</p>
          ) : (
            <ul className="space-y-2">
              {topStudents.map((s, i) => (
                <li key={i} className="flex items-center gap-3 p-2 bg-slate-50 rounded-lg">
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                    i === 0 ? 'bg-amber-400 text-blue-950' : 'bg-slate-200 text-slate-600'
                  }`}>
                    {i + 1}
                  </span>
                  <span className="text-sm text-slate-800 flex-1 truncate">{s.name}</span>
                  <span className="text-sm font-semibold text-slate-700">{s.pct}%</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  color,
  value,
  label,
  small,
}: {
  icon: React.ElementType;
  color: string;
  value: string | number;
  label: string;
  small?: boolean;
}) {
  return (
    <div className="card flex items-start gap-3">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${color}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="min-w-0">
        <p className={`font-bold text-slate-800 leading-tight truncate ${small ? 'text-base' : 'text-2xl'}`}>
          {value}
        </p>
        <p className="text-xs text-slate-500 font-medium mt-0.5">{label}</p>
      </div>
    </div>
  );
}
