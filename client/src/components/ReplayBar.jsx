export default function ReplayBar({ label, onReplay, disabled }) {
  return (
    <button
      type="button"
      onClick={onReplay}
      disabled={disabled}
      className="w-full min-h-[56px] rounded-2xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xl px-6 py-3 flex items-center justify-center gap-3 shadow-md transition"
    >
      <span aria-hidden="true">🔊</span>
      <span>{label}</span>
    </button>
  );
}
