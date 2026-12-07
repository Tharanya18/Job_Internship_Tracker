import React, { useState } from 'react';
import {
  X,
  Sparkles,
  Copy,
  Check,
  Mail,
  Send,
  MessageSquare,
  Info,
} from 'lucide-react';
import { Application } from '../../types';
import { trackerService } from '../../services/trackerService';

interface AiFollowUpModalProps {
  isOpen: boolean;
  onClose: () => void;
  application: Application;
}

export const AiFollowUpModal: React.FC<AiFollowUpModalProps> = ({
  isOpen,
  onClose,
  application,
}) => {
  const [tone, setTone] = useState<'FORMAL' | 'ENTHUSIASTIC' | 'CASUAL'>('FORMAL');
  const [contextNotes, setContextNotes] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [error, setError] = useState('');
  const [isFallback, setIsFallback] = useState(false);

  if (!isOpen) return null;

  const handleGenerate = async () => {
    try {
      setIsGenerating(true);
      setError('');
      setIsCopied(false);

      const res = await trackerService.generateFollowUp({
        applicationId: application.id,
        tone,
        contextNotes: contextNotes.trim() || undefined,
      });

      setSubject(res.subject);
      setBody(res.body);
      setIsFallback(res.fallback);
    } catch (err: any) {
      console.error('Failed to generate follow up email:', err);
      setError('Failed to generate outreach email. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!body) return;
    try {
      const fullEmail = `Subject: ${subject}\n\n${body}`;
      await navigator.clipboard.writeText(fullEmail);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2500);
    } catch (err) {
      console.error('Failed to copy to clipboard:', err);
    }
  };

  const mailtoHref = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-zinc-950/50 flex items-center justify-center p-4">
      <div className="bg-surface rounded-modal shadow-overlay max-w-xl w-full overflow-hidden border border-line">
        {/* Header */}
        <div className="p-5 border-b border-line flex items-center justify-between bg-surface-container-low/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-brand-50 text-brand-600 rounded-xl">
              <Sparkles className="w-5 h-5 text-brand-600" />
            </div>
            <div>
              <h3 className="font-semibold text-ink text-base">AI Recruiter Outreach Drafter</h3>
              <p className="text-xs text-muted">
                Generate professional follow-up and cold outreach emails for {application.companyName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 text-subtle hover:text-ink hover:bg-surface-container rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-status-rejected font-medium">
              {error}
            </div>
          )}

          {/* Tone Selector */}
          <div>
            <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
              Email Tone & Persona
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {(['FORMAL', 'ENTHUSIASTIC', 'CASUAL'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTone(t)}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                    tone === t
                      ? 'bg-brand-50 border-brand-600 text-brand-600 shadow-card'
                      : 'border-line text-muted hover:text-ink hover:bg-surface-container-low'
                  }`}
                >
                  {t.charAt(0) + t.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>

          {/* Context Notes */}
          <div>
            <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
              Specific Context / Details (Optional)
            </label>
            <input
              type="text"
              value={contextNotes}
              onChange={(e) => setContextNotes(e.target.value)}
              placeholder="e.g. Completed technical round 2 last Thursday with Jane Doe"
              className="w-full px-3.5 py-2 border border-line bg-surface rounded-xl text-sm text-ink placeholder:text-subtle focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-brand-600"
            />
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating}
            className="w-full py-2.5 px-4 bg-brand-600 hover:bg-brand-700 text-on-primary rounded-xl text-sm font-semibold shadow-card flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            {isGenerating ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Drafting Email with AI...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                {body ? 'Regenerate Email Draft' : 'Generate Outreach Email'}
              </>
            )}
          </button>

          {/* Output Box */}
          {body && (
            <div className="space-y-3 pt-2">
              {isFallback && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-1.5">
                  <Info className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Drafted using smart offline template engine.</span>
                </div>
              )}

              {/* Subject */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Subject Line
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm font-medium text-slate-800 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>

              {/* Body */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Email Message Body
                </label>
                <textarea
                  rows={8}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="w-full p-3.5 border border-slate-300 rounded-xl text-sm text-slate-800 leading-relaxed font-sans focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>

              {/* Actions */}
              <div className="flex items-center justify-between gap-3 pt-2">
                <a
                  href={mailtoHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-brand-600 bg-brand-50 hover:bg-brand-100 rounded-xl border border-brand-200 transition-colors"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Open in Mail App
                </a>

                <button
                  type="button"
                  onClick={handleCopy}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl transition-all shadow-card ${
                    isCopied
                      ? 'bg-status-offer text-white'
                      : 'bg-ink hover:bg-zinc-800 text-white'
                  }`}
                >
                  {isCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Copied to Clipboard!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Email Draft
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
