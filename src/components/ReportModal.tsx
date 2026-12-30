import React, { useState } from 'react';
import { motion } from 'motion/react';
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
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.22 }}
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-md rounded-3xl bg-[#FCF9F4] dark:bg-[#1B1815] border border-[#B49A68]/40 dark:border-[#C9AF7C]/30 shadow-[0_30px_80px_-24px_rgba(0,0,0,0.45)] p-7"
      >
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
            className="p-2 rounded-full text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] hover:bg-[#F2ECE1] dark:hover:bg-[#24201C] transition-colors cursor-pointer"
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
                className={`flex items-center gap-3 p-3 rounded-xl border text-sm cursor-pointer transition-all duration-200 ${
                  selected === reason
                    ? 'border-[#B49A68] bg-[#F2ECE1]/65 dark:bg-[#24201C] dark:border-[#C9AF7C]'
                    : 'border-[#E5DDD0] dark:border-[#2B2622] hover:border-[#B49A68]/70 dark:hover:border-[#C9AF7C]/60'
                }`}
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
              className="w-full px-4 py-2.5 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#161412] border border-[#DFD6C7] dark:border-[#2E2924] focus:outline-none focus:border-[#B49A68] dark:focus:border-[#C9AF7C]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={closeReport}
              className="btn-luxury px-5 py-2 rounded-full text-sm border border-[#DFD6C7] dark:border-[#2E2924] text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-luxury px-6 py-2 rounded-full text-sm bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit Report'}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
