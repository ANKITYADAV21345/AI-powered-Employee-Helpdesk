import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Ticket, ShieldCheck, Sparkles, CheckSquare, BookOpen, ArrowRight } from 'lucide-react';
import { analyticsApi } from '../../services/analyticsApi';
import { knowledgeApi } from '../../services/knowledgeApi';
import { workflowApi } from '../../services/workflowApi';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';

export default function AdminOverviewPage() {
  const [metrics, setMetrics] = useState(null);
  const [gaps, setGaps] = useState([]);
  const [pendingWorkflows, setPendingWorkflows] = useState([]);

  useEffect(() => {
    Promise.all([
      analyticsApi.getPeopleIntelligence().catch(() => null),
      knowledgeApi.listGaps().catch(() => []),
      workflowApi.list({ status: 'pending_admin_approval' }).catch(() => []),
    ]).then(([m, g, wf]) => {
      setMetrics(m);
      setGaps(g.filter((item) => item.status !== 'resolved'));
      setPendingWorkflows(wf);
    });
  }, []);

  const kpis = metrics?.kpis || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">HR / Admin Command Center</h1>
          <p className="text-sm text-slate-600 mt-1">
            Real-time operational metrics, knowledge gap loops, and workflow exception approvals from MySQL.
          </p>
        </div>
        <Link
          to="/admin/analytics"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
        >
          Open People Intelligence <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Active Workforce"
          value={kpis.totalEmployees ?? '...'}
          subtitle="Across 6 departments"
          icon={Users}
          accent="indigo"
        />
        <StatCard
          title="Open Support Tickets"
          value={kpis.openTickets ?? '...'}
          subtitle={`SLA Compliance: ${kpis.slaComplianceRate ?? 100}%`}
          icon={Ticket}
          accent="sky"
        />
        <StatCard
          title="Workflow Automation"
          value={`${kpis.automationRate ?? 0}%`}
          subtitle={`${kpis.pendingWorkflows ?? 0} awaiting human review`}
          icon={CheckSquare}
          accent="emerald"
        />
        <StatCard
          title="Open Knowledge Gaps"
          value={kpis.openKnowledgeGaps ?? 0}
          subtitle={`${kpis.publishedChunks ?? 0} RAG chunks active`}
          icon={Sparkles}
          accent="amber"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Open Knowledge Gaps Queue */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" /> Knowledge Gaps Needing Articles
            </h2>
            <Link to="/admin/knowledge-gaps" className="text-xs font-medium text-indigo-600 hover:underline">
              Resolve in Loop Console
            </Link>
          </div>
          {gaps.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">All employee knowledge gaps are resolved!</p>
          ) : (
            <div className="space-y-3">
              {gaps.slice(0, 4).map((g) => (
                <div key={g.id} className="p-3.5 rounded-lg bg-amber-50/50 border border-amber-200">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-900">
                      Asked {g.occurrence_count}x • Top Similarity: {(Number(g.top_similarity) * 100).toFixed(0)}%
                    </span>
                    <StatusBadge value={g.status} />
                  </div>
                  <p className="text-sm text-slate-800 mt-1">{g.question_text}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Pending Workflow Exceptions */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-indigo-600" /> Pending Workflow Exceptions
            </h2>
            <Link to="/admin/workflows" className="text-xs font-medium text-indigo-600 hover:underline">
              Review Queue
            </Link>
          </div>
          {pendingWorkflows.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">No workflow exceptions pending review.</p>
          ) : (
            <div className="space-y-3">
              {pendingWorkflows.slice(0, 4).map((wf) => (
                <div key={wf.id} className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-slate-900">{wf.title}</p>
                    <StatusBadge value={wf.status} />
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {wf.employee_name} ({wf.department_name})
                  </p>
                  {wf.exception_reason && (
                    <p className="text-xs text-amber-800 mt-1">{wf.exception_reason}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Operational Links */}
      <div className="grid sm:grid-cols-3 gap-4">
        <Link to="/admin/knowledge" className="bg-white rounded-xl border border-slate-200 p-4 hover:border-indigo-300 transition-colors">
          <BookOpen className="w-5 h-5 text-indigo-600" />
          <p className="font-semibold text-slate-900 text-sm mt-2">Upload HR Policy PDF</p>
          <p className="text-xs text-slate-500 mt-1">Extract, clean, chunk, embed & inspect RAG chunks.</p>
        </Link>
        <Link to="/admin/tickets" className="bg-white rounded-xl border border-slate-200 p-4 hover:border-indigo-300 transition-colors">
          <Ticket className="w-5 h-5 text-sky-600" />
          <p className="font-semibold text-slate-900 text-sm mt-2">Ticket Operations</p>
          <p className="text-xs text-slate-500 mt-1">Manage SLA compliance, assignments & AI triage insights.</p>
        </Link>
        <Link to="/admin/audit" className="bg-white rounded-xl border border-slate-200 p-4 hover:border-indigo-300 transition-colors">
          <ShieldCheck className="w-5 h-5 text-emerald-600" />
          <p className="font-semibold text-slate-900 text-sm mt-2">Audit Logs & AI Health</p>
          <p className="text-xs text-slate-500 mt-1">Inspect immutable database audit trail & Gemini status.</p>
        </Link>
      </div>
    </div>
  );
}
