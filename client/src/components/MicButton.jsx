export default function MicButton({
  isRecording,
  isProcessing,
  onClick,
  tapLabel,
  listeningLabel,
  processingLabel,
}) {
  const label = isProcessing ? processingLabel : isRecording ? listeningLabel : tapLabel;

  return (
    <div className="flex flex-col items-center gap-3">
      <button
        type="button"
        disabled={isProcessing}
        onClick={onClick}
        aria-label={label}
        className={`w-28 h-28 min-w-[96px] min-h-[96px] rounded-full text-4xl font-bold shadow-2xl flex items-center justify-center transition active:scale-95 ${
          isProcessing
            ? 'bg-slate-600 text-slate-300 cursor-wait'
            : isRecording
              ? 'bg-rose-500 hover:bg-rose-400 text-white animate-pulse ring-4 ring-rose-300/60'
              : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
        }`}
      >
        {isProcessing ? '⏳' : isRecording ? '⏹️' : '🎤'}
      </button>
      <p className="text-xl font-bold text-center text-slate-100">{label}</p>
    </div>
  );
}
