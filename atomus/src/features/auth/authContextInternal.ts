import { createContext, useContext } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type {
  Teacher,
  Batch,
  Subject,
  Course,
  Campus,
  TeacherSubject,
} from '@/types';

export interface AuthContextType {
  session: Session | null;
  user: User | null;
  teacher: Teacher | null;
  campuses: Campus[];
  courses: Course[];
  assignedBatches: Batch[];
  assignedSubjects: Subject[];
  subjectAssignments: TeacherSubject[];
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshTeacher: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
