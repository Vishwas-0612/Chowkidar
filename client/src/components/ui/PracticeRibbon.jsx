import { ShieldAlert } from 'lucide-react';

export default function PracticeRibbon({ label }) {
  return (
    <div
      role="note"
      className="w-full rounded-md bg-practice text-white px-4 py-3 flex items-center justify-center gap-3 shadow-sm"
    >
      <ShieldAlert className="w-6 h-6 shrink-0" aria-hidden="true" />
      <span className="text-lg font-extrabold tracking-wide text-center">{label}</span>
    </div>
  );
}
