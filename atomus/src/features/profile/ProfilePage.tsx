import { useState } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { teacherService } from '@/services/supabase/teacherService';
import { authService } from '@/services/supabase/authService';
import {
  User,
  Mail,
  Phone,
  BookOpen,
  Users,
  Lock,
  Save,
  Loader2,
  CheckCircle,
  Eye,
  EyeOff,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export default function ProfilePage() {
  const { teacher, assignedBatches, assignedSubjects, refreshTeacher } = useAuth();
  const [editMode, setEditMode] = useState(false);
  const [form, setForm] = useState({
    full_name: teacher?.full_name ?? '',
    phone: teacher?.phone ?? '',
    designation: teacher?.designation ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const [pwdForm, setPwdForm] = useState({ current: '', newPwd: '', confirm: '' });
  const [showPwd, setShowPwd] = useState(false);
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdSaved, setPwdSaved] = useState(false);
  const [pwdError, setPwdError] = useState('');

  const handleSaveProfile = async () => {
    if (!teacher) return;
    setSaving(true);
    try {
      await teacherService.updateProfile(teacher.id, form);
      await refreshTeacher();
      setSaved(true);
      setEditMode(false);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError('');
    if (pwdForm.newPwd !== pwdForm.confirm) {
      setPwdError("Passwords don't match.");
      return;
    }
    if (pwdForm.newPwd.length < 6) {
      setPwdError('Password must be at least 6 characters.');
      return;
    }
    setPwdSaving(true);
    try {
      await authService.updatePassword(pwdForm.newPwd);
      setPwdSaved(true);
      setPwdForm({ current: '', newPwd: '', confirm: '' });
      setTimeout(() => setPwdSaved(false), 2000);
    } catch (err: unknown) {
      setPwdError(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setPwdSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-5">
      {/* Profile card */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
            <User className="w-4 h-4 text-blue-700" />
            Personal Information
          </h3>
          <button
            onClick={() => {
              if (editMode) {
                setForm({
                  full_name: teacher?.full_name ?? '',
                  phone: teacher?.phone ?? '',
                  designation: teacher?.designation ?? '',
                });
              }
              setEditMode(!editMode);
            }}
            className={cn(
              'text-xs font-medium px-3 py-1.5 rounded-lg transition-colors',
              editMode
                ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
            )}
          >
            {editMode ? 'Cancel' : 'Edit'}
          </button>
        </div>

        {/* Avatar */}
        <div className="flex items-center gap-4 mb-5">
          <div className="w-16 h-16 bg-blue-900 rounded-full flex items-center justify-center text-2xl font-bold text-white flex-shrink-0">
            {teacher?.full_name?.charAt(0).toUpperCase() ?? '?'}
          </div>
          <div>
            <p className="text-lg font-semibold text-slate-800">{teacher?.full_name}</p>
            <p className="text-sm text-slate-500">{teacher?.designation || 'Teacher'}</p>
            <p className="text-xs text-slate-400 mt-0.5">{teacher?.email}</p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 flex items-center gap-1.5">
                <User className="w-3 h-3" /> Full Name
              </label>
              {editMode ? (
                <input
                  type="text"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="input-base"
                />
              ) : (
                <p className="text-sm font-medium text-slate-800 py-2">{teacher?.full_name || '—'}</p>
              )}
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 flex items-center gap-1.5">
                <User className="w-3 h-3" /> Designation
              </label>
              {editMode ? (
                <input
                  type="text"
                  value={form.designation}
                  onChange={(e) => setForm({ ...form, designation: e.target.value })}
                  className="input-base"
                  placeholder="e.g., Senior Teacher"
                />
              ) : (
                <p className="text-sm font-medium text-slate-800 py-2">{teacher?.designation || '—'}</p>
              )}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 flex items-center gap-1.5">
                <Mail className="w-3 h-3" /> Email
              </label>
              <p className="text-sm text-slate-600 py-2">{teacher?.email || '—'}</p>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 flex items-center gap-1.5">
                <Phone className="w-3 h-3" /> Phone
              </label>
              {editMode ? (
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="input-base"
                  placeholder="+91 00000 00000"
                />
              ) : (
                <p className="text-sm font-medium text-slate-800 py-2">{teacher?.phone || '—'}</p>
              )}
            </div>
          </div>

          {editMode && (
            <button
              onClick={handleSaveProfile}
              disabled={saving}
              className="btn-primary flex items-center gap-2 mt-2"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : saved ? <CheckCircle className="w-4 h-4" /> : <Save className="w-4 h-4" />}
              {saving ? 'Saving...' : saved ? 'Saved!' : 'Save Changes'}
            </button>
          )}
        </div>
      </div>

      {/* Assignments */}
      <div className="card">
        <h3 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-blue-700" />
          My Assignments
        </h3>

        <div className="space-y-3">
          <div>
            <p className="text-xs font-medium text-slate-500 mb-2 flex items-center gap-1.5 uppercase tracking-wide">
              <Users className="w-3 h-3" /> Assigned Batches
            </p>
            {assignedBatches.length === 0 ? (
              <p className="text-sm text-slate-400">No batches assigned</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {assignedBatches.map((b) => (
                  <div key={b.id} className="flex items-center gap-1.5 bg-blue-50 text-blue-800 border border-blue-200 rounded-lg px-2.5 py-1.5">
                    <span className="text-xs font-semibold">{b.name}</span>
                    <span className="text-blue-400">·</span>
                    <span className="text-xs text-blue-600">{b.course?.name}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500 mb-2 flex items-center gap-1.5 uppercase tracking-wide">
              <BookOpen className="w-3 h-3" /> Assigned Subjects
            </p>
            {assignedSubjects.length === 0 ? (
              <p className="text-sm text-slate-400">No subjects assigned</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {assignedSubjects.map((s) => (
                  <span
                    key={s.id}
                    className="text-xs bg-amber-50 text-amber-800 border border-amber-200 rounded-lg px-2.5 py-1.5 font-medium"
                  >
                    {s.name}
                    <span className="text-amber-500 ml-1">({s.code})</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Change password */}
      <div className="card">
        <h3 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
          <Lock className="w-4 h-4 text-blue-700" />
          Change Password
        </h3>
        <form onSubmit={handleChangePassword} className="space-y-3">
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">New Password</label>
            <div className="relative">
              <input
                type={showPwd ? 'text' : 'password'}
                value={pwdForm.newPwd}
                onChange={(e) => setPwdForm({ ...pwdForm, newPwd: e.target.value })}
                placeholder="Enter new password"
                className="input-base pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPwd(!showPwd)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              >
                {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Confirm Password</label>
            <input
              type={showPwd ? 'text' : 'password'}
              value={pwdForm.confirm}
              onChange={(e) => setPwdForm({ ...pwdForm, confirm: e.target.value })}
              placeholder="Confirm new password"
              className="input-base"
            />
          </div>

          {pwdError && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
              {pwdError}
            </p>
          )}

          <button
            type="submit"
            disabled={pwdSaving || !pwdForm.newPwd || !pwdForm.confirm}
            className="btn-primary flex items-center gap-2"
          >
            {pwdSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : pwdSaved ? (
              <CheckCircle className="w-4 h-4" />
            ) : (
              <Lock className="w-4 h-4" />
            )}
            {pwdSaving ? 'Updating...' : pwdSaved ? 'Updated!' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
