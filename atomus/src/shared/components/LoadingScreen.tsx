import { BookOpen } from 'lucide-react';

export default function LoadingScreen() {
  return (
    <div className="min-h-dvh bg-blue-950 flex items-center justify-center">
      <div className="text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 bg-white/10 rounded-2xl mb-4 border border-white/20">
          <BookOpen className="w-7 h-7 text-amber-400 animate-pulse" />
        </div>
        <p className="text-blue-200 text-sm">Loading...</p>
      </div>
    </div>
  );
}
