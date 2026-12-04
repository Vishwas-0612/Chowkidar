import { MessageCircle, Volume2 } from 'lucide-react';
import BigButton from './ui/BigButton.jsx';
import Card from './ui/Card.jsx';

export default function ComplaintSummaryCard({ summary, labels, onReadAloud }) {
  if (!summary) return null;

  return (
    <Card className="border-primary/40 flex flex-col gap-4">
      <h3 className="text-2xl font-extrabold text-primary">{labels.summaryTitle}</h3>

      <pre className="whitespace-pre-wrap font-sans text-xl leading-relaxed text-ink bg-bg rounded-md p-4 border-2 border-border">
        {summary.plainText}
      </pre>

      <p className="text-lg font-bold text-primary text-center">{labels.portalNote}</p>

      <div className="flex flex-col gap-3">
        <BigButton variant="secondary" onClick={onReadAloud}>
          <Volume2 className="w-6 h-6 text-primary" aria-hidden="true" />
          <span>{labels.readAloud}</span>
        </BigButton>

        <BigButton
          as="a"
          href={summary.whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          variant="whatsapp"
        >
          <MessageCircle className="w-6 h-6" aria-hidden="true" />
          <span>{labels.shareWhatsapp}</span>
        </BigButton>
      </div>
    </Card>
  );
}
