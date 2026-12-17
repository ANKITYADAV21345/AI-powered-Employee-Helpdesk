import React, { useEffect, useState } from 'react';
import { ShieldCheck, Database, Cpu } from 'lucide-react';
import { analyticsApi } from '../../services/analyticsApi';

export default function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [health, setHealth] = useState(null);
  const [entityFilter, setEntityFilter] = useState('');

  const loadLogs = async (entityType = entityFilter) => {
    const list = await analyticsApi.getAuditLogs({
      limit: 120,
      ...(entityType ? { entityType } : {}),
    });
    setLogs(list);
  };

  useEffect(() => {
    Promise.all([loadLogs(''), analyticsApi.getHealth().then(setHealth)]).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Immutable Audit Logs & AI Diagnostics</h1>
        <p className="text-sm text-slate-600 mt-1">
          Every authentication event, PDF ingestion, knowledge gap resolution, ticket triage, and workflow decision is recorded in MySQL.
        </p>
      </div>

      {health && (
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-600">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">MySQL Database</p>
              <p className="text-sm font-bold text-slate-900">
                {health.database?.status} ({health.database?.version || 'MySQL'})
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-600">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">AI / RAG Mode</p>
              <p className="text-sm font-bold text-slate-900">
                {health.ai?.geminiConfigured ? `Gemini (${health.ai.model}) + Fallback` : 'Deterministic & Keyword Fallback Mode'}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-slate-900 flex items-center gap-2 text-sm">
            <ShieldCheck className="w-4 h-4 text-indigo-600" /> System Audit Trail ({logs.length} entries)
          </h2>

          <select
            value={entityFilter}
            onChange={(e) => {
              setEntityFilter(e.target.value);
              loadLogs(e.target.value);
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
          >
            <option value="">All Entities</option>
            <option value="user">Users</option>
            <option value="knowledge_document">Knowledge Docs</option>
            <option value="knowledge_gap">Knowledge Gaps</option>
            <option value="ticket">Tickets</option>
            <option value="workflow_request">Workflows</option>
            <option value="learning_roadmap">MyGrowth Roadmaps</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 pr-3">Timestamp</th>
                <th className="py-2.5 px-3">Actor</th>
                <th className="py-2.5 px-3">Action</th>
                <th className="py-2.5 px-3">Entity</th>
                <th className="py-2.5 pl-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-3 text-slate-500 whitespace-nowrap">
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="font-medium text-slate-900">{log.actor_name || 'System'}</span>{' '}
                    <span className="text-slate-400">({log.actor_role})</span>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-indigo-700 font-semibold">{log.action}</td>
                  <td className="py-2.5 px-3 text-slate-600">
                    {log.entity_type} #{log.entity_id}
                  </td>
                  <td className="py-2.5 pl-3 text-slate-500 font-mono max-w-md truncate">
                    {typeof log.details_json === 'string'
                      ? log.details_json
                      : JSON.stringify(log.details_json)}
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
