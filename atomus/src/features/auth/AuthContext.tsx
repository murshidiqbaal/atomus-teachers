import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { authService } from '@/services/supabase/authService';
import { teacherService } from '@/services/supabase/teacherService';
import type { Session, User } from '@supabase/supabase-js';
import type {
  Teacher,
  Batch,
  Course,
  Campus,
  Subject,
  TeacherSubject,
} from '@/types';
import { AuthContext } from './authContextInternal';
// eslint-disable-next-line react-refresh/only-export-components
export { useAuth } from './authContextInternal';

// Race any promise against a timeout so one stuck query can never freeze the app.
function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    p.then(
      (v) => { clearTimeout(timer); resolve(v); },
      () => { clearTimeout(timer); resolve(fallback); },
    );
  });
}

const TEACHER_FETCH_TIMEOUT = 8000;
const BOOTSTRAP_SAFETY_TIMEOUT = 6000;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [assignedBatches, setAssignedBatches] = useState<Batch[]>([]);
  const [subjectAssignments, setSubjectAssignments] = useState<TeacherSubject[]>([]);
  const [loading, setLoading] = useState(true);

  // Avoid re-fetching teacher data on every auth state event (TOKEN_REFRESHED etc.)
  const loadedForUserRef = useRef<string | null>(null);

  const loadTeacherData = useCallback(async (userId: string) => {
    try {
      const t = await withTimeout(
        teacherService.getTeacherByUserId(userId),
        TEACHER_FETCH_TIMEOUT,
        null,
      );
      setTeacher(t);

      if (t) {
        const [cmp, crs, bts, sas] = await Promise.all([
          withTimeout(teacherService.getAssignedCampuses(t.id), TEACHER_FETCH_TIMEOUT, [] as Campus[]),
          withTimeout(teacherService.getAssignedCourses(t.id), TEACHER_FETCH_TIMEOUT, [] as Course[]),
          withTimeout(teacherService.getAssignedBatches(t.id), TEACHER_FETCH_TIMEOUT, [] as Batch[]),
          withTimeout(teacherService.getAssignedSubjects(t.id), TEACHER_FETCH_TIMEOUT, [] as TeacherSubject[]),
        ]);
        setCampuses(cmp);
        setCourses(crs);
        setAssignedBatches(bts);
        setSubjectAssignments(sas);
      } else {
        setCampuses([]);
        setCourses([]);
        setAssignedBatches([]);
        setSubjectAssignments([]);
      }
    } catch (err) {
      console.error('[Auth] loadTeacherData failed:', err);
      setTeacher(null);
    }
  }, []);

  const clearTeacherData = useCallback(() => {
    setTeacher(null);
    setCampuses([]);
    setCourses([]);
    setAssignedBatches([]);
    setSubjectAssignments([]);
    loadedForUserRef.current = null;
  }, []);

  useEffect(() => {
    let cancelled = false;

    // HARD safety net: under no circumstances should the loading screen
    // remain visible past BOOTSTRAP_SAFETY_TIMEOUT.
    const safety = setTimeout(() => {
      if (!cancelled) {
        console.warn('[Auth] Bootstrap exceeded safety timeout, forcing loading=false');
        setLoading(false);
      }
    }, BOOTSTRAP_SAFETY_TIMEOUT);

    const bootstrap = async () => {
      try {
        const s = await withTimeout(authService.getSession(), 5000, null);
        if (cancelled) return;
        setSession(s);
        setUser(s?.user ?? null);

        // Fire teacher fetch in the BACKGROUND. It must never block the UI.
        if (s?.user) {
          loadedForUserRef.current = s.user.id;
          loadTeacherData(s.user.id).catch((e) => console.error('[Auth] bg teacher load:', e));
        } else {
          clearTeacherData();
        }
      } catch (err) {
        console.error('[Auth] bootstrap error:', err);
      } finally {
        if (!cancelled) {
          clearTimeout(safety);
          setLoading(false);
        }
      }
    };

    bootstrap();

    const {
      data: { subscription },
    } = authService.onAuthStateChange(async (event, s) => {
      if (cancelled) return;

      // Always keep session + user fresh
      setSession(s);
      setUser(s?.user ?? null);

      // Auth state changes never re-show the loading screen — UI stays interactive.
      if (event === 'SIGNED_OUT' || !s?.user) {
        clearTeacherData();
        return;
      }

      // Only re-fetch teacher data on a real sign-in or user switch.
      // INITIAL_SESSION / TOKEN_REFRESHED for the same user → skip.
      const sameUser = loadedForUserRef.current === s.user.id;
      const shouldRefetch =
        event === 'SIGNED_IN' || event === 'USER_UPDATED' || !sameUser;

      if (shouldRefetch) {
        loadedForUserRef.current = s.user.id;
        loadTeacherData(s.user.id).catch((e) => console.error('[Auth] bg teacher refresh:', e));
      }
    });

    return () => {
      cancelled = true;
      clearTimeout(safety);
      subscription.unsubscribe();
    };
  }, [loadTeacherData, clearTeacherData]);

  const assignedSubjects = useMemo<Subject[]>(() => {
    const map = new Map<string, Subject>();
    subjectAssignments.forEach((a) => {
      if (a.subject) map.set(a.subject.id, a.subject);
    });
    return Array.from(map.values());
  }, [subjectAssignments]);

  const signIn = async (email: string, password: string) => {
    await authService.signIn(email, password);
  };

  const signOut = async () => {
    await authService.signOut();
    clearTeacherData();
  };

  const refreshTeacher = async () => {
    if (user) await loadTeacherData(user.id);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        teacher,
        campuses,
        courses,
        assignedBatches,
        assignedSubjects,
        subjectAssignments,
        loading,
        signIn,
        signOut,
        refreshTeacher,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
