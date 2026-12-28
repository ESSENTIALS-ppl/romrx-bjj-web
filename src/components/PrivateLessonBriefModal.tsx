import { useState } from 'react';
import { Check, Copy, ExternalLink, FileText, Trash2, X } from 'lucide-react';
import {
  createPrivateLessonBriefLink,
  revokePrivateLessonBriefLink,
  type PrivateLessonBriefPayload,
  type SharedBriefRecord,
} from '../lib/privateLessonBrief';
import { TierBadge } from './ui/TierBadge';

interface PrivateLessonBriefModalProps {
  userId: string | undefined;
  payload: PrivateLessonBriefPayload;
  onClose: () => void;
}

export function PrivateLessonBriefModal({ userId, payload, onClose }: PrivateLessonBriefModalProps) {
  const [record, setRecord] = useState<SharedBriefRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [revoked, setRevoked] = useState(false);

  const handleGenerateAndCopy = async () => {
    setBusy(true);
    setRevoked(false);
    try {
      const next = record ?? (await createPrivateLessonBriefLink(userId, payload));
      setRecord(next);
      try {
        await navigator.clipboard.writeText(next.url);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2500);
      } catch {
        // clipboard may be blocked in headless contexts; link is still shown below
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    if (!record?.planId) return;
    setBusy(true);
    try {
      await revokePrivateLessonBriefLink(userId, record.planId);
      setRecord(null);
      setRevoked(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-charcoal/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Private Lesson Brief"
      data-testid="private-lesson-brief-modal"
    >
      <div className="bg-white w-full sm:max-w-xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl shadow-xl border border-slate-200">
        <div className="sticky top-0 bg-white px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText size={18} className="text-teal-dark" aria-hidden="true" />
            <div>
              <h3 className="font-display font-bold text-base text-charcoal">30-Second Private Lesson Brief</h3>
              <p className="text-xs text-charcoal-light">Read-only coach link · zero coach login required</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-charcoal-light hover:bg-surface"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <p className="text-xs text-charcoal-light leading-relaxed">
            Shares only your belt, stiffest joints, active A-game, and flagged sparring spots. No email, name, or private notes are included.
          </p>

          {/* Stiffest Joints */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-dark">Stiffest Joints</p>
            {payload.stiffestJoints.length === 0 ? (
              <p className="text-sm text-charcoal-light">Complete a Base ROM check to include joint numbers.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {payload.stiffestJoints.map((j) => (
                  <div key={j.label} className="rounded-xl bg-surface border border-slate-200 p-3">
                    <p className="text-xs font-semibold text-charcoal">{j.label}</p>
                    <p className="text-xs text-charcoal-light mt-0.5">{j.reading}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Active A-Game */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-dark">
              Current A-Game{payload.aGameName ? `: ${payload.aGameName}` : ''}
            </p>
            {payload.aGameTechniques.length === 0 ? (
              <p className="text-sm text-charcoal-light">Add a starter system or save a flow to include your A-game.</p>
            ) : (
              <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                {payload.aGameTechniques.slice(0, 6).map((t, i) => (
                  <div key={i} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-charcoal">{t.name}</span>
                    <TierBadge tier={t.tier} size="sm" />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Stuck in Sparring */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-dark">
              Stuck in Sparring ({payload.stuckSpots.length})
            </p>
            {payload.stuckSpots.length === 0 ? (
              <p className="text-sm text-charcoal-light">Flag any technique you got stuck on during live rolling to show it here.</p>
            ) : (
              <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                {payload.stuckSpots.slice(0, 6).map((s, i) => (
                  <div key={i} className="px-3.5 py-2.5">
                    <p className="text-sm font-semibold text-charcoal">{s.name}</p>
                    <p className="text-xs text-charcoal-light mt-0.5">
                      {s.headline}{s.joints.length > 0 ? ` · ${s.joints.join(', ')}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Link actions */}
          <div className="pt-2 space-y-3 border-t border-slate-100">
            <button
              type="button"
              disabled={busy}
              onClick={handleGenerateAndCopy}
              data-testid="copy-brief-link-btn"
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal text-white text-sm font-semibold hover:bg-teal-dark transition-colors disabled:opacity-60"
            >
              {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
              {copied ? 'Link Copied' : busy ? 'Creating Link...' : record ? 'Copy Private Lesson Brief Link' : 'Create & Copy Coach Link'}
            </button>

            {record && (
              <div className="rounded-xl bg-surface border border-slate-200 p-3 space-y-2">
                <p className="text-xs font-mono text-charcoal break-all" data-testid="brief-share-url">
                  {record.url}
                </p>
                <div className="flex items-center justify-between gap-2">
                  <a
                    href={record.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-dark hover:underline min-h-[36px]"
                  >
                    <ExternalLink size={13} aria-hidden="true" />
                    Preview Brief
                  </a>
                  {record.planId && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleRevoke}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-red-tier hover:underline min-h-[36px]"
                    >
                      <Trash2 size={13} aria-hidden="true" />
                      Revoke Link
                    </button>
                  )}
                </div>
              </div>
            )}

            {revoked && (
              <p className="text-xs text-charcoal-light">Previous link revoked.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
