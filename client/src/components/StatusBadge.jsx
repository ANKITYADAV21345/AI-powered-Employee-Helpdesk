import React from 'react';

const TONE_MAP = {
  gemini: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  fallback: 'bg-amber-50 text-amber-800 border-amber-200',
  embedding: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  keyword_fallback: 'bg-amber-50 text-amber-800 border-amber-200',
  hybrid: 'bg-teal-50 text-teal-700 border-teal-200',
  auto_approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  published: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  published_keyword_only: 'bg-amber-50 text-amber-800 border-amber-200',
  resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  pending_admin_approval: 'bg-amber-50 text-amber-800 border-amber-200',
  in_progress: 'bg-blue-50 text-blue-700 border-blue-200',
  open: 'bg-sky-50 text-sky-700 border-sky-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  urgent: 'bg-rose-50 text-rose-700 border-rose-200',
  high: 'bg-orange-50 text-orange-700 border-orange-200',
  medium: 'bg-amber-50 text-amber-800 border-amber-200',
  low: 'bg-slate-100 text-slate-700 border-slate-200',
  frustrated: 'bg-rose-50 text-rose-700 border-rose-200',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  positive: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  draft: 'bg-slate-100 text-slate-700 border-slate-200',
  closed: 'bg-slate-100 text-slate-700 border-slate-200',
};

const LABEL_MAP = {
  gemini: 'Gemini Live',
  fallback: 'Fallback Mode',
  embedding: 'Vector Embeddings',
  keyword_fallback: 'Keyword Fallback',
  hybrid: 'Hybrid Retrieval',
  auto_approved: 'Auto-Approved',
  pending_admin_approval: 'Pending Approval',
  published_keyword_only: 'Published (Keyword)',
};

export default function StatusBadge({ value, prefix = '' }) {
  const key = String(value || '').toLowerCase();
  const classes = TONE_MAP[key] || 'bg-slate-100 text-slate-700 border-slate-200';
  const label = LABEL_MAP[key] || String(value || 'unknown').replace(/_/g, ' ');

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${classes}`}
    >
      {prefix ? `${prefix}: ` : ''}
      {label}
    </span>
  );
}
