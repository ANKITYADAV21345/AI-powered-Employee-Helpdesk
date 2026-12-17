import React, { useEffect, useState } from 'react';
import { Ticket, Send, Sparkles, MessageSquare } from 'lucide-react';
import { ticketApi } from '../../services/ticketApi';
import StatusBadge from '../../components/StatusBadge';

export default function MyTicketsPage() {
  const [tickets, setTickets] = useState([]);
  const [selected, setSelected] = useState(null);
  const [comments, setComments] = useState([]);
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadTickets = async () => {
    const list = await ticketApi.list();
    setTickets(list);
    return list;
  };

  const openDetail = async (id) => {
    const detail = await ticketApi.get(id);
    setSelected(detail.ticket);
    setComments(detail.comments || []);
  };

  useEffect(() => {
    loadTickets().then((list) => {
      if (list.length > 0) openDetail(list[0].id).catch(() => {});
    }).catch(() => {});
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const created = await ticketApi.create({ subject, description });
      setSubject('');
      setDescription('');
      await loadTickets();
      setSelected(created.ticket);
      setComments(created.comments || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentBody.trim() || !selected) return;
    try {
      const updated = await ticketApi.addComment(selected.id, { body: commentBody });
      setCommentBody('');
      setSelected(updated.ticket);
      setComments(updated.comments || []);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">AI Smart Ticket Helpdesk</h1>
        <p className="text-sm text-slate-600 mt-1">
          Submit an issue and watch AI Smart Triage automatically classify category, priority, sentiment, department, resolution draft, and best assignee.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Submit New Ticket */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 h-fit">
          <h2 className="font-semibold text-slate-900 flex items-center gap-2 mb-4">
            <Sparkles className="w-4 h-4 text-indigo-600" /> Create Ticket with AI Triage
          </h2>
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Locked out of corporate VPN before client demo"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
              <textarea
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the issue, urgency, and any error messages..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Running AI Triage...' : 'Submit & Auto-Triage'}</span>
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
              My Tickets ({tickets.length})
            </h3>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {tickets.map((t) => (
                <button
                  key={t.id}
                  onClick={() => openDetail(t.id)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${
                    selected?.id === t.id
                      ? 'bg-indigo-50/70 border-indigo-300'
                      : 'bg-slate-50 border-slate-200 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono text-slate-500">{t.ticket_number}</span>
                    <div className="flex gap-1">
                      <StatusBadge value={t.priority} />
                      <StatusBadge value={t.status} />
                    </div>
                  </div>
                  <p className="text-sm font-medium text-slate-900 mt-1 truncate">{t.subject}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {t.category} • {t.department_name}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Selected Ticket + AI Triage Intelligence */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6">
          {!selected ? (
            <div className="text-center py-16 text-slate-500">
              <Ticket className="w-10 h-10 mx-auto text-slate-300" />
              <p className="mt-2 text-sm">Select or submit a ticket to inspect its AI triage & thread.</p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <span className="text-xs font-mono text-slate-500">{selected.ticket_number}</span>
                  <h2 className="text-lg font-bold text-slate-900 mt-0.5">{selected.subject}</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Department: <strong className="text-slate-700">{selected.department_name}</strong> •
                    Recommended Assignee: <strong className="text-slate-700">{selected.assignee_name || 'Unassigned'}</strong>
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <StatusBadge value={selected.ai_source} />
                  <StatusBadge value={selected.priority} />
                  <StatusBadge value={selected.sentiment} prefix="Sentiment" />
                  <StatusBadge value={selected.status} />
                </div>
              </div>

              <div className="text-sm text-slate-700 bg-slate-50 rounded-lg p-4 border border-slate-200">
                {selected.description}
              </div>

              {/* AI Triage Intelligence Card */}
              <div className="rounded-xl bg-indigo-50/70 border border-indigo-200 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-indigo-900 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-indigo-600" /> AI Smart Ticket Intelligence
                  </span>
                  <span className="text-xs text-indigo-700">
                    Confidence: {Math.round(Number(selected.ai_confidence) * 100)}%
                  </span>
                </div>
                <p className="text-xs text-slate-700">
                  <strong>Category:</strong> {selected.category}
                </p>
                <p className="text-xs text-slate-700">
                  <strong>AI Summary:</strong> {selected.ai_summary}
                </p>
                <p className="text-xs text-slate-700">
                  <strong>Suggested Resolution:</strong> {selected.ai_suggested_resolution}
                </p>
              </div>

              {/* Comments */}
              <div className="pt-2">
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5 mb-3">
                  <MessageSquare className="w-4 h-4 text-slate-500" /> Ticket Activity ({comments.length})
                </h3>
                <div className="space-y-2.5 max-h-60 overflow-y-auto mb-4">
                  {comments.length === 0 ? (
                    <p className="text-xs text-slate-500">No comments yet.</p>
                  ) : (
                    comments.map((c) => (
                      <div key={c.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                        <div className="flex justify-between font-semibold text-slate-800">
                          <span>{c.author_name} ({c.author_role})</span>
                          <span className="text-slate-400 font-normal">
                            {new Date(c.created_at).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-slate-700 mt-1">{c.body}</p>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={handleAddComment} className="flex gap-2">
                  <input
                    type="text"
                    value={commentBody}
                    onChange={(e) => setCommentBody(e.target.value)}
                    placeholder="Add a follow-up update..."
                    className="flex-1 px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium"
                  >
                    Reply
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
