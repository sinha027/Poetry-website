import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../context/AppContext';

const REPORT_REASONS = [
  'Plagiarism or unattributed work',
  'Spam or promotional content',
  'Harassment or abusive language',
  'Inappropriate or harmful material',
  'Other policy concern',
];

export function ReportModal() {
  const { reportTarget, closeReport, submitReport } = useApp();
  const [selected, setSelected] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!reportTarget) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const combined = details.trim() ? `${selected}: ${details.trim()}` : selected;
      await submitReport(combined);
      setDetails('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-[#FCF9F4] dark:bg-[#1B1815] border border-[#DFD6C7] dark:border-[#2E2924] p-7">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <p className="text-[11px] tracking-[0.16em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-1">
              Moderation Review
            </p>
            <h2 id="report-modal-title" className="font-editorial text-2xl text-[#1F1B18] dark:text-[#F4EFE7]">
              Report {reportTarget.contentType}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeReport}
            aria-label="Close report dialog"
            className="p-1.5 text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-[#7A6F64] dark:text-[#9C9185] mb-5">
          Reporting: <span className="text-[#1F1B18] dark:text-[#F4EFE7] font-medium">{reportTarget.label}</span>
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            {REPORT_REASONS.map((reason) => (
              <label
                key={reason}
                className="flex items-center gap-3 p-2.5 border border-[#E5DDD0] dark:border-[#2B2622] text-sm cursor-pointer hover:border-[#8C3B2B] dark:hover:border-[#C9735B] transition-colors"
              >
                <input
                  type="radio"
                  name="reportReason"
                  checked={selected === reason}
                  onChange={() => setSelected(reason)}
                  className="accent-[#8C3B2B]"
                />
                <span>{reason}</span>
              </label>
            ))}
          </div>

          <div>
            <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
              Additional context (optional)
            </label>
            <textarea
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              maxLength={400}
              rows={3}
              placeholder="Share details that help our editors review this report..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] dark:bg-[#161412] border border-[#DFD6C7] dark:border-[#2E2924] focus:outline-none focus:border-[#8C3B2B] dark:focus:border-[#C9735B]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={closeReport}
              className="px-4 py-2 text-sm border border-[#DFD6C7] dark:border-[#2E2924] text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
