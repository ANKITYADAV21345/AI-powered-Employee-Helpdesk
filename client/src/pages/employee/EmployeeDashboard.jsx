import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, Ticket, GitBranch, TrendingUp, Calendar, ArrowRight, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ticketApi } from '../../services/ticketApi';
import { workflowApi } from '../../services/workflowApi';
import { growthApi } from '../../services/growthApi';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';

export default function EmployeeDashboard() {
  const { user, leaveBalance } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [workflows, setWorkflows] = useState([]);
  const [growth, setGrowth] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      ticketApi.list().catch(() => []),
      workflowApi.list().catch(() => []),
      growthApi.getOverview().catch(() => null),
    ])
      .then(([t, w, g]) => {
        setTickets(t);
        setWorkflows(w);
        setGrowth(g);
      })
      .finally(() => setLoading(false));
  }, []);

  const annualRemaining = leaveBalance
    ? Number(leaveBalance.annual_total) - Number(leaveBalance.annual_used)
    : 0;
  const openTickets = tickets.filter((t) => ['open', 'in_progress'].includes(t.status)).length;
  const pendingWorkflows = workflows.filter((w) => w.status === 'pending_admin_approval').length;
  const coverage = growth?.latestRoadmap?.coverage_score ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Welcome back, {user?.full_name?.split(' ')[0]}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {user?.job_title} • {user?.department_name} • {user?.location}
          </p>
        </div>
        <Link
          to="/employee/copilot"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium shadow-xs"
        >
          <Bot className="w-4 h-4" /> Ask AcePilot AI
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Annual Leave Left"
          value={`${annualRemaining} days`}
          subtitle={leaveBalance ? `Sick: ${Number(leaveBalance.sick_total) - Number(leaveBalance.sick_used)}d • Casual: ${Number(leaveBalance.casual_total) - Number(leaveBalance.casual_used)}d` : ''}
          icon={Calendar}
          accent="emerald"
        />
        <StatCard
          title="Active Tickets"
          value={loading ? '...' : openTickets}
          subtitle={`${tickets.length} total submitted`}
          icon={Ticket}
          accent="sky"
        />
        <StatCard
          title="Workflow Requests"
          value={loading ? '...' : workflows.length}
          subtitle={`${pendingWorkflows} awaiting admin review`}
          icon={GitBranch}
          accent="amber"
        />
        <StatCard
          title="MyGrowth Readiness"
          value={loading ? '...' : `${coverage}%`}
          subtitle={growth?.latestRoadmap?.target_role_title || 'Select a target career role'}
          icon={TrendingUp}
          accent="indigo"
        />
      </div>

      {/* People Intelligence Loop Banner */}
      <div className="bg-gradient-to-r from-indigo-950 to-slate-900 text-white rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-indigo-300 text-xs font-semibold uppercase tracking-wider">
            <Sparkles className="w-4 h-4" /> People Intelligence Loop
          </div>
          <h2 className="text-lg font-bold mt-1">
            Grounded HR Answers + Continuous Workforce Growth
          </h2>
          <p className="text-sm text-slate-300 mt-1 max-w-2xl">
            Ask AcePilot anything about company policies. If documentation is missing, AcePeople automatically
            creates a Knowledge Gap for HR to publish—updating RAG retrieval for everyone.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Link
            to="/employee/copilot"
            className="px-4 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-sm font-medium flex items-center gap-1.5"
          >
            Open AcePilot <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/employee/growth"
            className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-sm font-medium"
          >
            Explore MyGrowth
          </Link>
        </div>
      </div>

      {/* Recent Tickets & Workflows */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-slate-900">Recent Support Tickets</h3>
            <Link to="/employee/tickets" className="text-xs font-medium text-indigo-600 hover:underline">
              View all
            </Link>
          </div>
          {tickets.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">No tickets submitted yet.</p>
          ) : (
            <div className="space-y-3">
              {tickets.slice(0, 4).map((t) => (
                <div key={t.id} className="p-3 rounded-lg border border-slate-100 bg-slate-50/70 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{t.subject}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {t.ticket_number} • {t.category} • {t.department_name}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <StatusBadge value={t.priority} />
                    <StatusBadge value={t.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-slate-900">Recent Autonomous Workflows</h3>
            <Link to="/employee/workflows" className="text-xs font-medium text-indigo-600 hover:underline">
              New request
            </Link>
          </div>
          {workflows.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">No workflow requests yet.</p>
          ) : (
            <div className="space-y-3">
              {workflows.slice(0, 4).map((w) => (
                <div key={w.id} className="p-3 rounded-lg border border-slate-100 bg-slate-50/70 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{w.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {w.request_number} • {w.workflow_type.replace('_', ' ')}
                    </p>
                  </div>
                  <StatusBadge value={w.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
