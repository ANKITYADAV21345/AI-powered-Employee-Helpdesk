import React, { useEffect, useState } from 'react';
import { Calendar, Receipt, Laptop, CheckCircle2, Clock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { workflowApi } from '../../services/workflowApi';
import StatusBadge from '../../components/StatusBadge';

const STANDARD_IT_OPTIONS = [
  'Standard IDE License',
  'VPN Access Renewal',
  'Cloud Dev Sandbox',
  'Figma Viewer Seat',
  'Laptop Upgrade (32GB RAM)',
  'Production DB Access',
];

export default function WorkflowsPage() {
  const { leaveBalance, refreshProfile } = useAuth();
  const [tab, setTab] = useState('leave');
  const [workflows, setWorkflows] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [resultBanner, setResultBanner] = useState(null);
  const [error, setError] = useState('');

  const [leaveForm, setLeaveForm] = useState({
    leaveType: 'annual',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    reason: '',
  });
  const [reimburseForm, setReimburseForm] = useState({
    category: 'Learning',
    amount: '',
    expenseDate: new Date().toISOString().slice(0, 10),
    merchant: '',
    notes: '',
  });
  const [itForm, setItForm] = useState({
    itemName: 'Standard IDE License',
    urgency: 'normal',
    justification: '',
  });

  const loadWorkflows = async () => {
    const list = await workflowApi.list();
    setWorkflows(list);
  };

  useEffect(() => {
    loadWorkflows().catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setResultBanner(null);
    setSubmitting(true);
    try {
      const payload =
        tab === 'leave' ? leaveForm : tab === 'reimbursement' ? reimburseForm : itForm;
      const res = await workflowApi.submit({ workflowType: tab, payload });
      setResultBanner(res.workflow);
      await Promise.all([loadWorkflows(), refreshProfile()]);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const renderBalanceBar = () => {
    if (!leaveBalance) return null;
    const items = [
      ['Annual', leaveBalance.annual_total - leaveBalance.annual_used, leaveBalance.annual_total],
      ['Sick', leaveBalance.sick_total - leaveBalance.sick_used, leaveBalance.sick_total],
      ['Casual', leaveBalance.casual_total - leaveBalance.casual_used, leaveBalance.casual_total],
      ['Parental', leaveBalance.parental_total - leaveBalance.parental_used, leaveBalance.parental_total],
    ];
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {items.map(([label, rem, total]) => (
          <div key={label} className="bg-white rounded-xl border border-slate-200 p-3.5">
            <p className="text-xs font-semibold text-slate-500 uppercase">{label} Leave</p>
            <p className="text-xl font-bold text-slate-900 mt-1">
              {Number(rem).toFixed(1)} <span className="text-xs font-normal text-slate-500">/ {Number(total)}d</span>
            </p>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Autonomous Workflow Engine</h1>
        <p className="text-sm text-slate-600 mt-1">
          Backend business rules evaluate eligibility in MySQL transactions: standard requests auto-approve immediately, while exceptions route to HR/IT Admins.
        </p>
      </div>

      {renderBalanceBar()}

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {resultBanner && (
        <div
          className={`p-4 rounded-xl border text-sm flex items-start gap-3 ${
            resultBanner.status === 'auto_approved'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          {resultBanner.status === 'auto_approved' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          )}
          <div>
            <p className="font-semibold">
              {resultBanner.request_number}: {resultBanner.title} —{' '}
              {resultBanner.status === 'auto_approved' ? 'Auto-Approved!' : 'Routed for Human Approval'}
            </p>
            {resultBanner.exception_reason && (
              <p className="text-xs mt-1">Exception Rule: {resultBanner.exception_reason}</p>
            )}
            <p className="text-xs mt-1 opacity-90">{resultBanner.ai_recommendation}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Form Card */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 h-fit">
          <div className="flex gap-1.5 p-1 bg-slate-100 rounded-lg mb-5">
            <button
              type="button"
              onClick={() => setTab('leave')}
              className={`flex-1 py-2 px-2 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 ${
                tab === 'leave' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" /> Leave
            </button>
            <button
              type="button"
              onClick={() => setTab('reimbursement')}
              className={`flex-1 py-2 px-2 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 ${
                tab === 'reimbursement' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" /> Expense
            </button>
            <button
              type="button"
              onClick={() => setTab('it_provisioning')}
              className={`flex-1 py-2 px-2 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 ${
                tab === 'it_provisioning' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <Laptop className="w-3.5 h-3.5" /> IT Access
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === 'leave' && (
              <>
                <p className="text-xs text-slate-500 bg-slate-50 p-2.5 rounded border border-slate-200">
                  Rule: ≤ 3 consecutive days with sufficient balance auto-approves & deducts balance atomically.
                </p>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Leave Type</label>
                  <select
                    value={leaveForm.leaveType}
                    onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  >
                    <option value="annual">Annual Leave</option>
                    <option value="sick">Sick Leave</option>
                    <option value="casual">Casual Leave</option>
                    <option value="parental">Parental Leave</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date</label>
                    <input
                      type="date"
                      required
                      value={leaveForm.startDate}
                      onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">End Date</label>
                    <input
                      type="date"
                      required
                      value={leaveForm.endDate}
                      onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Reason</label>
                  <textarea
                    rows={3}
                    required
                    value={leaveForm.reason}
                    onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                    placeholder="Brief note for manager/HR record"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </>
            )}

            {tab === 'reimbursement' && (
              <>
                <p className="text-xs text-slate-500 bg-slate-50 p-2.5 rounded border border-slate-200">
                  Rule: Expense claims ≤ $250 USD with itemized notes auto-approve; &gt; $250 routes to Admin review.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                    <select
                      value={reimburseForm.category}
                      onChange={(e) => setReimburseForm({ ...reimburseForm, category: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    >
                      <option value="Learning">Learning</option>
                      <option value="Travel">Travel</option>
                      <option value="Equipment">Equipment</option>
                      <option value="Meals">Meals</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (USD)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      required
                      value={reimburseForm.amount}
                      onChange={(e) => setReimburseForm({ ...reimburseForm, amount: e.target.value })}
                      placeholder="120.00"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Expense Date</label>
                    <input
                      type="date"
                      required
                      value={reimburseForm.expenseDate}
                      onChange={(e) => setReimburseForm({ ...reimburseForm, expenseDate: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Merchant</label>
                    <input
                      type="text"
                      required
                      value={reimburseForm.merchant}
                      onChange={(e) => setReimburseForm({ ...reimburseForm, merchant: e.target.value })}
                      placeholder="Coursera / Uber"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Itemized Notes</label>
                  <textarea
                    rows={3}
                    required
                    value={reimburseForm.notes}
                    onChange={(e) => setReimburseForm({ ...reimburseForm, notes: e.target.value })}
                    placeholder="Itemized receipt summary..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </>
            )}

            {tab === 'it_provisioning' && (
              <>
                <p className="text-xs text-slate-500 bg-slate-50 p-2.5 rounded border border-slate-200">
                  Rule: Standard catalog software auto-approves; hardware upgrades & production access require Admin approval.
                </p>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Requested Resource</label>
                  <select
                    value={itForm.itemName}
                    onChange={(e) => setItForm({ ...itForm, itemName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  >
                    {STANDARD_IT_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Urgency</label>
                  <select
                    value={itForm.urgency}
                    onChange={(e) => setItForm({ ...itForm, urgency: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  >
                    <option value="normal">Normal SLA</option>
                    <option value="urgent">Urgent Override</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Business Justification</label>
                  <textarea
                    rows={3}
                    required
                    value={itForm.justification}
                    onChange={(e) => setItForm({ ...itForm, justification: e.target.value })}
                    placeholder="Why is this access or asset needed?"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium disabled:opacity-60"
            >
              {submitting ? 'Evaluating Eligibility Rules...' : 'Submit Workflow Request'}
            </button>
          </form>
        </div>

        {/* Request History */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="font-semibold text-slate-900 mb-4">My Workflow Requests ({workflows.length})</h2>
          <div className="space-y-3">
            {workflows.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No workflow requests submitted yet.</p>
            ) : (
              workflows.map((wf) => (
                <div key={wf.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-mono text-slate-500">{wf.request_number}</span>
                      <h3 className="text-sm font-semibold text-slate-900">{wf.title}</h3>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge value={wf.ai_source} />
                      <StatusBadge value={wf.status} />
                    </div>
                  </div>
                  {wf.exception_reason && (
                    <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5">
                      Exception: {wf.exception_reason}
                    </p>
                  )}
                  <p className="text-xs text-slate-600">{wf.ai_recommendation}</p>
                  {wf.review_notes && (
                    <p className="text-xs text-slate-700 border-t border-slate-200 pt-2">
                      <strong>Admin Review Note:</strong> {wf.review_notes} ({wf.reviewer_name})
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
