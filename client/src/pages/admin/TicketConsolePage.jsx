import React, { useEffect, useState } from 'react';
import { Ticket, Sparkles, Save } from 'lucide-react';
import { ticketApi } from '../../services/ticketApi';
import { authApi } from '../../services/authApi';
import StatusBadge from '../../components/StatusBadge';

export default function TicketConsolePage() {
  const [tickets, setTickets] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [selected, setSelected] = useState(null);
  const [comments, setComments] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [editStatus, setEditStatus] = useState('open');
  const [editPriority, setEditPriority] = useState('medium');
  const [editAssignee, setEditAssignee] = useState('');
  const [resolutionNote, setResolutionNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadTickets = async (filter = statusFilter) => {
    const list = await ticketApi.list(filter ? { status: filter } : {});
    setTickets(list);
    return list;
  };

  const openTicket = async (id) => {
    const data = await ticketApi.get(id);
    setSelected(data.ticket);
    setComments(data.comments || []);
    setEditStatus(data.ticket.status);
    setEditPriority(data.ticket.priority);
    setEditAssignee(data.ticket.assigned_to ? String(data.ticket.assigned_to) : '');
    setResolutionNote('');
  };

  useEffect(() => {
    Promise.all([loadTickets(''), authApi.employees().catch(() => [])]).then(([list, emps]) => {
      setEmployees(emps);
      if (list.length > 0) openTicket(list[0].id).catch(() => {});
    });
  }, []);

  const handleFilterChange = async (val) => {
    setStatusFilter(val);
    const list = await loadTickets(val);
    if (list.length > 0) openTicket(list[0].id).catch(() => {});
    else setSelected(null);
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setError('');
    try {
      const updated = await ticketApi.update(selected.id, {
        status: editStatus,
        priority: editPriority,
        assignedTo: editAssignee ? Number(editAssignee) : null,
        resolutionNote,
      });
      setSelected(updated.ticket);
      setComments(updated.comments || []);
      setResolutionNote('');
      await loadTickets();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Ticket Operations & AI Triage Console</h1>
          <p className="text-sm text-slate-600 mt-1">
            Inspect AI-classified tickets, SLA deadlines, sentiment alerts, and manage team assignments.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => handleFilterChange(e.target.value)}
          className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm"
        >
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-4 space-y-2.5 max-h-[650px] overflow-y-auto">
          {tickets.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No tickets match this filter.</p>
          ) : (
            tickets.map((t) => (
              <button
                key={t.id}
                onClick={() => openTicket(t.id)}
                className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                  selected?.id === t.id
                    ? 'bg-indigo-50 border-indigo-300'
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
                <p className="text-sm font-semibold text-slate-900 mt-1">{t.subject}</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t.requester_name} • {t.department_name} • Assignee: {t.assignee_name || 'Unassigned'}
                </p>
              </button>
            ))
          )}
        </div>

        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6">
          {!selected ? (
            <div className="text-center py-16 text-slate-500">
              <Ticket className="w-10 h-10 mx-auto text-slate-300" />
              <p className="mt-2 text-sm">Select a ticket to manage triage & resolution.</p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="border-b border-slate-200 pb-4 flex flex-wrap justify-between gap-3">
                <div>
                  <span className="text-xs font-mono text-slate-500">{selected.ticket_number}</span>
                  <h2 className="text-lg font-bold text-slate-900">{selected.subject}</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Requester: {selected.requester_name} • SLA Due: {new Date(selected.sla_due_at).toLocaleString()}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5 h-fit">
                  <StatusBadge value={selected.ai_source} />
                  <StatusBadge value={selected.sentiment} prefix="Sentiment" />
                </div>
              </div>

              <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                {selected.description}
              </p>

              <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 text-xs space-y-1.5">
                <p className="font-semibold text-indigo-900 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-indigo-600" /> AI Triage Recommendation ({selected.category})
                </p>
                <p className="text-slate-700"><strong>Summary:</strong> {selected.ai_summary}</p>
                <p className="text-slate-700"><strong>Suggested Resolution:</strong> {selected.ai_suggested_resolution}</p>
              </div>

              <form onSubmit={handleUpdate} className="space-y-3 border-t border-slate-200 pt-4">
                <div className="grid sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
                    <select
                      value={editPriority}
                      onChange={(e) => setEditPriority(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Assignee</label>
                    <select
                      value={editAssignee}
                      onChange={(e) => setEditAssignee(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    >
                      <option value="">Unassigned</option>
                      {employees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.full_name} ({emp.department_name})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Add Resolution / Update Comment (optional)
                  </label>
                  <input
                    type="text"
                    value={resolutionNote}
                    onChange={(e) => setResolutionNote(e.target.value)}
                    placeholder="Document resolution steps for the employee..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium flex items-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Updating...' : 'Save Ticket Changes'}</span>
                </button>
              </form>

              {comments.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <p className="text-xs font-semibold text-slate-600">Activity Log</p>
                  {comments.map((c) => (
                    <div key={c.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                      <span className="font-semibold text-slate-800">{c.author_name}:</span> {c.body}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
