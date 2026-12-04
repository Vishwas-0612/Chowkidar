export default function ComplaintSummaryCard({ summary, labels, onReadAloud }) {
  if (!summary) return null;

  return (
    <section className="w-full rounded-2xl bg-slate-900 border-2 border-rose-400 p-5 flex flex-col gap-4 shadow-xl">
      <h3 className="text-2xl font-extrabold text-rose-300">{labels.summaryTitle}</h3>

      <pre className="whitespace-pre-wrap font-sans text-xl leading-relaxed text-white bg-slate-950 rounded-xl p-4 border border-slate-800">
        {summary.plainText}
      </pre>

      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={onReadAloud}
          className="w-full min-h-[56px] rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-extrabold text-xl flex items-center justify-center gap-2"
        >
          <span aria-hidden="true">🔊</span>
          <span>{labels.readAloud}</span>
        </button>

        <a
          href="tel:1930"
          className="w-full min-h-[64px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-2xl flex items-center justify-center gap-3 shadow-lg"
        >
          <span aria-hidden="true">📞</span>
          <span>{labels.call1930}</span>
        </a>

        <a
          href={summary.whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full min-h-[56px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xl flex items-center justify-center gap-2"
        >
          <span aria-hidden="true">💬</span>
          <span>{labels.shareWhatsapp}</span>
        </a>
      </div>
    </section>
  );
}
