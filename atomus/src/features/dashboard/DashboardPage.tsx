import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Legend,
  Tooltip,
} from 'recharts';
import { useAuth } from '@/features/auth/AuthContext';
import { studentService } from '@/services/supabase/studentService';
import { attendanceService } from '@/services/supabase/attendanceService';
import { examService } from '@/services/supabase/examService';
import { formatDate, todayISO } from '@/lib/utils';
import {
  Users,
  CalendarCheck,
  BookOpen,
  GraduationCap,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  Plus,
  Award,
  ChevronRight,
} from 'lucide-react';

const ATT_COLORS = ['#10b981', '#ef4444', '#f59e0b', '#3b82f6'];

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  color,
  to,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  sub?: string;
  color: string;
  to?: string;
}) {
  const inner = (
    <div className="card flex items-start gap-3 h-full">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${color}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="min-w-0">
        <p className="text-2xl font-bold text-slate-800 leading-tight">{value}</p>
        <p className="text-xs text-slate-500 font-medium mt-0.5">{label}</p>
        {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
  return to ? <Link to={to}>{inner}</Link> : inner;
}

export default function DashboardPage() {
  const { teacher, campuses, courses, assignedBatches, assignedSubjects } = useAuth();
  const today = todayISO();
  const batchIds = assignedBatches.map((b) => b.id);

  const { data: students = [] } = useQuery({
    queryKey: ['students', batchIds],
    queryFn: () => studentService.getStudentsByBatches(batchIds),
    enabled: batchIds.length > 0,
  });

  const { data: todaySummary } = useQuery({
    queryKey: ['today-summary', teacher?.id, today],
    queryFn: () => attendanceService.getTodaySummary(teacher!.id, today),
    enabled: !!teacher,
  });

  const { data: upcomingExams = [] } = useQuery({
    queryKey: ['upcoming-exams', batchIds],
    queryFn: () => examService.getUpcoming(batchIds),
    enabled: batchIds.length > 0,
  });

  const attendancePct =
    todaySummary && todaySummary.total > 0
      ? Math.round(((todaySummary.present + todaySummary.late) / todaySummary.total) * 100)
      : 0;

  const distribution = todaySummary && todaySummary.total > 0
    ? [
        { name: 'Present', value: todaySummary.present },
        { name: 'Absent', value: todaySummary.absent },
        { name: 'Late', value: todaySummary.late },
        { name: 'Leave', value: todaySummary.leave },
      ]
    : [];

  return (
    <div className="space-y-5">
      {/* Greeting */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800">
            Good {getGreeting()}, {teacher?.full_name?.split(' ')[0] ?? 'Teacher'}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">{formatDate(today)}</p>
        </div>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        <QuickAction to="/attendance" icon={CalendarCheck} label="Mark Attendance" color="bg-emerald-500" />
        <QuickAction to="/exams" icon={Plus} label="New Exam" color="bg-amber-500" />
        <QuickAction to="/marks" icon={Award} label="Enter Marks" color="bg-blue-700" />
        <QuickAction to="/students" icon={Users} label="View Students" color="bg-purple-600" />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          icon={Users}
          label="Total Students"
          value={(students as { id: string }[]).length}
          sub={`${assignedBatches.length} batch${assignedBatches.length !== 1 ? 'es' : ''}`}
          color="bg-blue-100 text-blue-700"
          to="/students"
        />
        <StatCard
          icon={BookOpen}
          label="Subjects"
          value={assignedSubjects.length}
          sub={`${courses.length} course${courses.length !== 1 ? 's' : ''}`}
          color="bg-amber-100 text-amber-700"
          to="/subjects"
        />
        <StatCard
          icon={CalendarCheck}
          label="Today Marked"
          value={todaySummary ? `${todaySummary.present + todaySummary.late}/${todaySummary.total}` : '—'}
          sub={todaySummary?.total ? `${attendancePct}% present` : 'No data yet'}
          color="bg-emerald-100 text-emerald-700"
          to="/attendance"
        />
        <StatCard
          icon={GraduationCap}
          label="Upcoming Exams"
          value={upcomingExams.length}
          sub="Next 30 days"
          color="bg-purple-100 text-purple-700"
          to="/exams"
        />
      </div>

      {/* Today's attendance */}
      {todaySummary && todaySummary.total > 0 && (
        <div className="card">
          <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
            <CalendarCheck className="w-4 h-4 text-blue-700" />
            Today's Attendance
          </h3>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="grid grid-cols-2 gap-2">
              <SummaryStat icon={CheckCircle} color="emerald" value={todaySummary.present} label="Present" />
              <SummaryStat icon={XCircle} color="red" value={todaySummary.absent} label="Absent" />
              <SummaryStat icon={AlertCircle} color="amber" value={todaySummary.late} label="Late" />
              <SummaryStat icon={Clock} color="blue" value={todaySummary.leave} label="Leave" />
            </div>
            <div style={{ width: '100%', height: 180 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={distribution} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={40} outerRadius={70}>
                    {distribution.map((_, i) => (
                      <Cell key={i} fill={ATT_COLORS[i]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Two-column */}
      <div className="grid md:grid-cols-2 gap-4">
        {/* Batches & Subjects */}
        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-blue-700" />
              My Batches
            </h3>
            <Link to="/subjects" className="text-xs font-medium text-blue-700 hover:text-blue-800">View all</Link>
          </div>
          {assignedBatches.length === 0 ? (
            <p className="text-sm text-slate-400 py-4 text-center">No batches assigned</p>
          ) : (
            <ul className="space-y-2">
              {assignedBatches.slice(0, 5).map((batch) => {
                const subs = assignedSubjects.filter((s) => s.course_id === batch.course_id);
                const studentCount = (students as { batch_id: string }[]).filter((s) => s.batch_id === batch.id).length;
                return (
                  <li key={batch.id} className="flex items-start gap-3 p-2.5 bg-slate-50 rounded-lg">
                    <div className="w-9 h-9 bg-blue-900 rounded-lg flex items-center justify-center flex-shrink-0">
                      <span className="text-white text-xs font-bold">{batch.name.charAt(0)}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-800 truncate">{batch.name}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {batch.course?.name} {batch.campus?.name ? `· ${batch.campus.name}` : ''} · {studentCount} student{studentCount !== 1 ? 's' : ''}
                      </p>
                      {subs.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {subs.slice(0, 4).map((s) => (
                            <span key={s.id} className="text-[10px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded font-medium">
                              {s.name}
                            </span>
                          ))}
                          {subs.length > 4 && (
                            <span className="text-[10px] text-slate-400">+{subs.length - 4}</span>
                          )}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Upcoming exams */}
        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-blue-700" />
              Upcoming Exams
            </h3>
            <Link to="/exams" className="text-xs font-medium text-blue-700 hover:text-blue-800">View all</Link>
          </div>
          {upcomingExams.length === 0 ? (
            <p className="text-sm text-slate-400 py-4 text-center">No upcoming exams</p>
          ) : (
            <ul className="space-y-2">
              {upcomingExams.slice(0, 6).map((exam) => (
                <li key={exam.id} className="flex items-center gap-3 p-2.5 bg-slate-50 rounded-lg">
                  <div className="w-9 h-9 bg-purple-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Clock className="w-4 h-4 text-purple-600" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-800 truncate">{exam.name}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {exam.batch?.name} · {exam.subject?.name}
                    </p>
                  </div>
                  <span className="text-xs text-slate-500 font-medium flex-shrink-0">
                    {formatDate(exam.exam_date)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Campus footer */}
      {campuses.length > 0 && (
        <div className="card flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Assigned campuses</p>
            <p className="text-sm text-slate-700 mt-1">
              {campuses.map((c) => c.name).join(' · ')}
            </p>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-300" />
        </div>
      )}
    </div>
  );
}

function QuickAction({
  to,
  icon: Icon,
  label,
  color,
}: {
  to: string;
  icon: React.ElementType;
  label: string;
  color: string;
}) {
  return (
    <Link
      to={to}
      className="card hover:shadow-md transition-shadow flex items-center gap-3 group"
    >
      <div className={`w-10 h-10 rounded-xl ${color} flex items-center justify-center text-white flex-shrink-0`}>
        <Icon className="w-5 h-5" />
      </div>
      <span className="text-sm font-medium text-slate-700 group-hover:text-slate-900">{label}</span>
    </Link>
  );
}

function SummaryStat({
  icon: Icon,
  color,
  value,
  label,
}: {
  icon: React.ElementType;
  color: 'emerald' | 'red' | 'amber' | 'blue';
  value: number;
  label: string;
}) {
  const map = {
    emerald: { bg: 'bg-emerald-50', text: 'text-emerald-700', iconColor: 'text-emerald-600' },
    red: { bg: 'bg-red-50', text: 'text-red-700', iconColor: 'text-red-600' },
    amber: { bg: 'bg-amber-50', text: 'text-amber-700', iconColor: 'text-amber-600' },
    blue: { bg: 'bg-blue-50', text: 'text-blue-700', iconColor: 'text-blue-600' },
  };
  const c = map[color];
  return (
    <div className={`flex items-center gap-2 ${c.bg} rounded-lg p-3`}>
      <Icon className={`w-4 h-4 ${c.iconColor}`} />
      <div>
        <p className={`text-lg font-bold ${c.text}`}>{value}</p>
        <p className={`text-xs ${c.text}`}>{label}</p>
      </div>
    </div>
  );
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}
