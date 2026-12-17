import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { workflowApi } from '../../services/workflowApi';
import StatusBadge from '../../components/StatusBadge';

export default function WorkflowApprovalsPage() {
  const [workflows, setWorkflows] = useState([]);
  const [notesMap, setNotesMap] = useState({});
  const [processingId, setProcessingId] = useState(null);
  const [error, setError] = useState('');

  const load = async () => {
    const list = await workflowApi.list();
    setWorkflows(list);
  };

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  const handleDecision = async (wfId, decision) => {
    setError('');
    setProcessingId(wfId);
    try {
      await workflowApi.decide(wfId, {
        decision,
        reviewNotes: notesMap[wfId] || '',
      });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setProcessingId(null);
    }
  };

  const pending = workflows.filter((w) => w.status === 'pending_admin_approval');
  const history = workflows.filter((w) => w.status !== 'pending_admin_approval');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Autonomous Workflow Approvals & Exceptions</h1>
        <p className="text-sm text-slate-600 mt-1">
          Standard requests are auto-approved by backend policy rules. Exceptions below require human HR/IT Admin approval inside a MySQL transaction.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>
      )}

      {/* Pending Human Review Queue */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <h2 className="font-semibold text-slate-900">
          Pending Exception Approvals ({pending.length})
        </h2>

        {pending.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">No workflow exceptions pending approval.</p>
        ) : (
          <div className="space-y-4">
            {pending.map((wf) => (
              <div key={wf.id} className="p-4 rounded-xl border border-amber-200 bg-amber-50/40 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-mono text-slate-500">{wf.request_number}</span>
                    <h3 className="text-base font-semibold text-slate-900">{wf.title}</h3>
                    <p className="text-xs text-slate-600">
                      Employee: <strong>{wf.employee_name}</strong> ({wf.department_name}) • Type:{' '}
                      {wf.workflow_type.replace('_', ' ')}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <StatusBadge value={wf.ai_source} />
                    <StatusBadge value={wf.status} />
                  </div>
                </div>

                {wf.exception_reason && (
                  <p className="text-xs text-amber-900 bg-amber-100/70 rounded px-3 py-2">
                    <strong>Exception Triggered:</strong> {wf.exception_reason}
                  </p>
                )}

                <p className="text-xs text-slate-700">{wf.ai_recommendation}</p>

                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <input
                    type="text"
                    value={notesMap[wf.id] || ''}
                    onChange={(e) => setNotesMap({ ...notesMap, [wf.id]: e.target.value })}
                    placeholder="Admin review note (optional)..."
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                  />
                  <button
                    onClick={() => handleDecision(wf.id, 'approved')}
                    disabled={processingId === wf.id}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium flex items-center justify-center gap-1.5"
                  >
                    <Check className="w-4 h-4" /> Approve
                  </button>
                  <button
                    onClick={() => handleDecision(wf.id, 'rejected')}
                    disabled={processingId === wf.id}
                    className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium flex items-center justify-center gap-1.5"
                  >
                    <X className="w-4 h-4" /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Processed History */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="font-semibold text-slate-900 mb-4">Processed & Auto-Approved Workflows ({history.length})</h2>
        <div className="space-y-2.5">
          {history.map((wf) => (
            <div key={wf.id} className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-900">
                  {wf.request_number} • {wf.title}
                </p>
                <p className="text-xs text-slate-500">
                  {wf.employee_name} ({wf.department_name})
                  {wf.reviewer_name ? ` • Reviewed by ${wf.reviewer_name}` : ' • Evaluated by Rule Engine'}
                </p>
              </div>
              <StatusBadge value={wf.status} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
