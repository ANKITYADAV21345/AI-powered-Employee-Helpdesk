import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Users, ShieldCheck, Zap, GraduationCap, ThumbsUp } from 'lucide-react';
import { analyticsApi } from '../../services/analyticsApi';
import StatCard from '../../components/StatCard';

const PIE_COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];

export default function PeopleIntelligencePage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    analyticsApi
      .getPeopleIntelligence()
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  if (error) {
    return <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>;
  }

  if (!data) {
    return <div className="text-sm text-slate-500 py-12 text-center">Loading dynamic People Intelligence metrics...</div>;
  }

  const { kpis, charts } = data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">People Intelligence Analytics</h1>
        <p className="text-sm text-slate-600 mt-1">
          All metrics below are dynamically aggregated in real time from MySQL records across tickets, workflows, AcePilot RAG logs, and MyGrowth milestones.
        </p>
      </div>

      {/* Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Workforce"
          value={kpis.totalEmployees}
          subtitle="Active employees"
          icon={Users}
          accent="indigo"
        />
        <StatCard
          title="SLA Compliance"
          value={`${kpis.slaComplianceRate}%`}
          subtitle={`${kpis.resolvedTickets}/${kpis.totalTickets} tickets resolved`}
          icon={ShieldCheck}
          accent="emerald"
        />
        <StatCard
          title="Automation Rate"
          value={`${kpis.automationRate}%`}
          subtitle={`${kpis.autoApprovedWorkflows}/${kpis.totalWorkflows} auto-approved`}
          icon={Zap}
          accent="sky"
        />
        <StatCard
          title="Avg Skill Coverage"
          value={`${kpis.avgSkillCoverage}%`}
          subtitle={`${kpis.completedMilestones}/${kpis.totalMilestones} milestones done`}
          icon={GraduationCap}
          accent="amber"
        />
        <StatCard
          title="Copilot Feedback"
          value={`${kpis.helpfulFeedback} / ${kpis.helpfulFeedback + kpis.notHelpfulFeedback}`}
          subtitle={`${kpis.totalCopilotResponses} AI answers logged`}
          icon={ThumbsUp}
          accent="indigo"
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Employee Distribution */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="font-semibold text-slate-900 text-sm mb-4">Employee Distribution by Department</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.employeeDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="department" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="employees" name="Employees" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 2. Department-wise Support Demand */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="font-semibold text-slate-900 text-sm mb-4">Department-wise Support Demand</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.departmentDemand}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="department" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="active_tickets" name="Active" stackId="a" fill="#f59e0b" />
                <Bar dataKey="resolved_tickets" name="Resolved" stackId="a" fill="#10b981" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 3. Ticket Resolution Trends */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="font-semibold text-slate-900 text-sm mb-4">Ticket Creation & Resolution Trends</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.ticketTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Area type="monotone" dataKey="created_count" name="Created" stroke="#4f46e5" fill="#c7d2fe" />
                <Area type="monotone" dataKey="resolved_count" name="Resolved" stroke="#10b981" fill="#a7f3d0" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 4. Ticket Category Pie */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="font-semibold text-slate-900 text-sm mb-4">Support Demand by AI Category</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.ticketCategoryBreakdown}
                  dataKey="count"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  outerRadius={85}
                  label={({ category, count }) => `${category} (${count})`}
                >
                  {charts.ticketCategoryBreakdown.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 5. Aggregated Skill Development (Workflow 2 of People Intelligence Loop) */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="font-semibold text-slate-900 text-sm mb-4">
            Aggregated Skill Development & Top Org Gaps
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.topSkillGaps} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis dataKey="skill_name" type="category" width={140} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="learners_needing_skill" name="Total Milestones" fill="#6366f1" />
                <Bar dataKey="completed_count" name="Completed" fill="#10b981" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 6. Workflow Automation & AI Engagement Trends */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="font-semibold text-slate-900 text-sm mb-4">
            Workflow Automation & Engagement Breakdown
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.workflowAutomationBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="workflow_type" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="auto_approved" name="Auto-Approved" fill="#10b981" />
                <Bar dataKey="human_review" name="Human Review" fill="#f59e0b" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Role Readiness Table */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="font-semibold text-slate-900 text-sm mb-3">
          MyGrowth Role Readiness & Learning Milestone Progress
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 pr-4">Target Career Role</th>
                <th className="py-2.5 px-4">Active Learners</th>
                <th className="py-2.5 px-4">Avg Role Coverage</th>
                <th className="py-2.5 px-4">Milestones Completed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {charts.learningProgressByRole.map((row) => (
                <tr key={row.role_title}>
                  <td className="py-2.5 pr-4 font-medium text-slate-900">{row.role_title}</td>
                  <td className="py-2.5 px-4 text-slate-600">{row.active_learners}</td>
                  <td className="py-2.5 px-4 text-indigo-700 font-semibold">
                    {row.avg_coverage ? `${row.avg_coverage}%` : '—'}
                  </td>
                  <td className="py-2.5 px-4 text-slate-600">
                    {row.completed_milestones || 0} / {row.total_milestones || 0}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
