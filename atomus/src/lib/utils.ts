import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { AttendanceStatus, PerformanceLevel } from '@/types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayISO(): string {
  return formatDateISO(new Date());
}

export function cycleAttendance(current: AttendanceStatus): AttendanceStatus {
  const cycle: AttendanceStatus[] = ['present', 'absent', 'late', 'leave', 'unmarked'];
  const idx = cycle.indexOf(current);
  return cycle[(idx + 1) % cycle.length];
}

export function getAttendanceColor(status: AttendanceStatus): string {
  const map: Record<AttendanceStatus, string> = {
    present: 'bg-emerald-500 text-white border-emerald-500',
    absent: 'bg-red-500 text-white border-red-500',
    late: 'bg-amber-500 text-white border-amber-500',
    leave: 'bg-blue-500 text-white border-blue-500',
    unmarked: 'bg-slate-200 text-slate-500 border-slate-300',
  };
  return map[status];
}

export function getAttendanceLabel(status: AttendanceStatus): string {
  const map: Record<AttendanceStatus, string> = {
    present: 'P',
    absent: 'A',
    late: 'L',
    leave: 'Lv',
    unmarked: '-',
  };
  return map[status];
}

export function calcPerformance(obtained: number, total: number): PerformanceLevel {
  const pct = total > 0 ? (obtained / total) * 100 : 0;
  if (pct >= 85) return 'excellent';
  if (pct >= 70) return 'good';
  if (pct >= 50) return 'average';
  return 'needs_improvement';
}

export function getPerformanceBadge(level: PerformanceLevel): { label: string; className: string } {
  const map: Record<PerformanceLevel, { label: string; className: string }> = {
    excellent: { label: 'Excellent', className: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
    good: { label: 'Good', className: 'bg-blue-100 text-blue-700 border-blue-200' },
    average: { label: 'Average', className: 'bg-amber-100 text-amber-700 border-amber-200' },
    needs_improvement: { label: 'Needs Improvement', className: 'bg-red-100 text-red-700 border-red-200' },
  };
  return map[level];
}

export function calcPercentage(obtained: number, total: number): string {
  if (total === 0) return '0%';
  return `${Math.round((obtained / total) * 100)}%`;
}

export function debounce<T extends (...args: unknown[]) => void>(fn: T, delay: number): T {
  let timer: ReturnType<typeof setTimeout>;
  return ((...args: unknown[]) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  }) as T;
}
