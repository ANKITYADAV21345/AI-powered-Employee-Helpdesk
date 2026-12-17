import React, { useEffect, useState } from 'react';
import { TrendingUp, Plus, Trash2, CheckCircle2, Circle, Clock, Sparkles } from 'lucide-react';
import { growthApi } from '../../services/growthApi';
import StatusBadge from '../../components/StatusBadge';

export default function MyGrowthPage() {
  const [data, setData] = useState(null);
  const [skills, setSkills] = useState([]);
  const [targetRoleId, setTargetRoleId] = useState('');
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillLevel, setNewSkillLevel] = useState(3);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const syncFromResponse = (res) => {
    setData(res);
    setSkills(
      (res.skills || []).map((s) => ({
        skillName: s.skill_name,
        proficiencyLevel: s.proficiency_level,
        yearsExperience: s.years_experience,
      }))
    );
    if (res.latestRoadmap?.target_role_id) {
      setTargetRoleId(String(res.latestRoadmap.target_role_id));
    } else if (res.roles?.length > 0) {
      setTargetRoleId(String(res.roles[0].id));
    }
  };

  useEffect(() => {
    growthApi
      .getOverview()
      .then(syncFromResponse)
      .catch((err) => setError(err.message));
  }, []);

  const addSkill = () => {
    const trimmed = newSkillName.trim();
    if (!trimmed) return;
    if (skills.some((s) => s.skillName.toLowerCase() === trimmed.toLowerCase())) {
      setError('Skill already listed; adjust its proficiency slider below.');
      return;
    }
    setError('');
    setSkills([...skills, { skillName: trimmed, proficiencyLevel: Number(newSkillLevel), yearsExperience: 1 }]);
    setNewSkillName('');
  };

  const quickAddRoleSkill = (skillName) => {
    if (skills.some((s) => s.skillName.toLowerCase() === skillName.toLowerCase())) return;
    setSkills([...skills, { skillName, proficiencyLevel: 2, yearsExperience: 1 }]);
  };

  const handleEvaluate = async () => {
    if (!targetRoleId) return;
    setSaving(true);
    setError('');
    try {
      const updated = await growthApi.generateRoadmap({
        targetRoleId: Number(targetRoleId),
        skills,
      });
      syncFromResponse(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleMilestone = async (milestone) => {
    const nextStatus =
      milestone.status === 'pending'
        ? 'in_progress'
        : milestone.status === 'in_progress'
          ? 'completed'
          : 'pending';
    try {
      const updated = await growthApi.updateMilestone(milestone.id, nextStatus);
      syncFromResponse(updated);
    } catch (err) {
      setError(err.message);
    }
  };

  const selectedRole = data?.roles?.find((r) => String(r.id) === String(targetRoleId));
  const roadmap = data?.latestRoadmap;
  const evaluation = data?.evaluation;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">MyGrowth — Employee Skill Intelligence</h1>
        <p className="text-sm text-slate-600 mt-1">
          Benchmark your internal skills against target career roles using deterministic weighted scoring, personalized roadmaps, and milestone tracking.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Skill Inventory & Target Role */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h2 className="font-semibold text-slate-900">1. Select Target Internal Role</h2>
            <select
              value={targetRoleId}
              onChange={(e) => setTargetRoleId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-medium"
            >
              {(data?.roles || []).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title} ({r.level})
                </option>
              ))}
            </select>
            {selectedRole && (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-2">
                <p className="text-slate-700">{selectedRole.summary}</p>
                <p className="font-semibold text-slate-600">Role Competencies (click to add if you have it):</p>
                <div className="flex flex-wrap gap-1.5">
                  {selectedRole.requirements.map((req) => (
                    <button
                      type="button"
                      key={req.id}
                      onClick={() => quickAddRoleSkill(req.skill_name)}
                      className="px-2 py-1 rounded bg-white border border-slate-200 hover:border-indigo-400 text-slate-700"
                    >
                      + {req.skill_name} (Lvl {req.required_level})
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h2 className="font-semibold text-slate-900">2. Current Employee Skills</h2>

            <div className="flex gap-2">
              <input
                type="text"
                value={newSkillName}
                onChange={(e) => setNewSkillName(e.target.value)}
                placeholder="Skill name (e.g. System Design)"
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <select
                value={newSkillLevel}
                onChange={(e) => setNewSkillLevel(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-slate-300 text-sm"
              >
                {[1, 2, 3, 4, 5].map((l) => (
                  <option key={l} value={l}>Lvl {l}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={addSkill}
                className="px-3 py-2 rounded-lg bg-slate-900 text-white text-sm"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {skills.map((s, idx) => (
                <div key={s.skillName} className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-sm font-medium text-slate-800 truncate">{s.skillName}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={s.proficiencyLevel}
                      onChange={(e) => {
                        const next = [...skills];
                        next[idx].proficiencyLevel = Number(e.target.value);
                        setSkills(next);
                      }}
                      className="px-2 py-1 rounded border border-slate-300 text-xs bg-white"
                    >
                      {[1, 2, 3, 4, 5].map((l) => (
                        <option key={l} value={l}>Lvl {l}/5</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setSkills(skills.filter((_, i) => i !== idx))}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleEvaluate}
              disabled={saving || !targetRoleId}
              className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <TrendingUp className="w-4 h-4" />
              <span>{saving ? 'Calculating Coverage & Roadmap...' : 'Calculate Coverage & Generate Roadmap'}</span>
            </button>
          </div>
        </div>

        {/* Right: Deterministic Coverage + Personalized Roadmap */}
        <div className="lg:col-span-7 space-y-5">
          {!roadmap ? (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-500">
              Select a target career role and click Calculate Coverage to generate your personalized roadmap.
            </div>
          ) : (
            <>
              <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Target Role Readiness
                    </p>
                    <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                      {roadmap.target_role_title} ({roadmap.target_role_level})
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge value={roadmap.ai_source} />
                    <span className="text-2xl font-bold text-indigo-600">
                      {Number(roadmap.coverage_score).toFixed(1)}%
                    </span>
                  </div>
                </div>

                <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 rounded-full transition-all"
                    style={{ width: `${Math.min(100, Number(roadmap.coverage_score))}%` }}
                  />
                </div>

                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                    <p className="text-lg font-bold text-emerald-700">{roadmap.matched_count}</p>
                    <p className="text-xs text-emerald-800">Matched</p>
                  </div>
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                    <p className="text-lg font-bold text-amber-700">{roadmap.partial_count}</p>
                    <p className="text-xs text-amber-800">Partial Gap</p>
                  </div>
                  <div className="p-3 rounded-lg bg-rose-50 border border-rose-200">
                    <p className="text-lg font-bold text-rose-700">{roadmap.missing_count}</p>
                    <p className="text-xs text-rose-800">Missing</p>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 text-xs text-slate-800">
                  <p className="font-semibold text-indigo-900 flex items-center gap-1.5 mb-1">
                    <Sparkles className="w-4 h-4 text-indigo-600" /> AI Career Coaching Guidance
                  </p>
                  <p className="leading-relaxed">{roadmap.ai_explanation}</p>
                </div>

                {evaluation && (
                  <div className="grid sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                      <p className="font-semibold text-slate-700 mb-1.5">Matched Competencies</p>
                      {evaluation.matched.length === 0 ? (
                        <p className="text-slate-500">None yet</p>
                      ) : (
                        evaluation.matched.map((m) => (
                          <p key={m.skillName} className="text-emerald-700">
                            ✓ {m.skillName} (Lvl {m.currentLevel}/{m.requiredLevel})
                          </p>
                        ))
                      )}
                    </div>
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                      <p className="font-semibold text-slate-700 mb-1.5">Competencies to Build</p>
                      {[...evaluation.missing, ...evaluation.partial].length === 0 ? (
                        <p className="text-emerald-700">All role requirements satisfied!</p>
                      ) : (
                        [...evaluation.missing, ...evaluation.partial].map((g) => (
                          <p key={g.skillName} className="text-amber-800">
                            • {g.skillName} (Lvl {g.currentLevel} → {g.requiredLevel})
                          </p>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Milestones Tracker */}
              <div className="bg-white rounded-xl border border-slate-200 p-6">
                <h3 className="font-semibold text-slate-900 mb-4">
                  Personalized Learning Roadmap (Click status to progress)
                </h3>
                <div className="space-y-3">
                  {(roadmap.milestones || []).map((m) => (
                    <div
                      key={m.id}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex items-start justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800">
                            {m.skill_name}
                          </span>
                          <span className="text-xs text-slate-500 capitalize">
                            {m.resource_type} • ~{m.estimated_hours}h
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-slate-900">{m.title}</p>
                        <p className="text-xs text-slate-600">{m.description}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleMilestone(m)}
                        className={`shrink-0 px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 ${
                          m.status === 'completed'
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                            : m.status === 'in_progress'
                              ? 'bg-blue-50 border-blue-300 text-blue-700'
                              : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {m.status === 'completed' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : m.status === 'in_progress' ? (
                          <Clock className="w-3.5 h-3.5" />
                        ) : (
                          <Circle className="w-3.5 h-3.5" />
                        )}
                        <span className="capitalize">{m.status.replace('_', ' ')}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
