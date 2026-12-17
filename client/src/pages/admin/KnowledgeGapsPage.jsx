import React, { useEffect, useState } from 'react';
import { Sparkles, Send, CheckCircle2, Wand2 } from 'lucide-react';
import { knowledgeApi } from '../../services/knowledgeApi';
import StatusBadge from '../../components/StatusBadge';

export default function KnowledgeGapsPage() {
  const [gaps, setGaps] = useState([]);
  const [selectedGap, setSelectedGap] = useState(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftCategory, setDraftCategory] = useState('General HR');
  const [draftContent, setDraftContent] = useState('');
  const [draftSource, setDraftSource] = useState(null);
  const [loadingDraft, setLoadingDraft] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadGaps = async () => {
    const list = await knowledgeApi.listGaps();
    setGaps(list);
    return list;
  };

  useEffect(() => {
    loadGaps().then((list) => {
      const firstOpen = list.find((g) => g.status !== 'resolved') || list[0];
      if (firstOpen) selectGap(firstOpen);
    }).catch(() => {});
  }, []);

  const selectGap = (gap) => {
    setSelectedGap(gap);
    setDraftTitle(gap.ai_draft_title || '');
    setDraftContent(gap.ai_draft_content || '');
    setDraftSource(null);
    setMessage('');
    setError('');
  };

  const handleGenerateDraft = async () => {
    if (!selectedGap) return;
    setLoadingDraft(true);
    setError('');
    try {
      const draft = await knowledgeApi.draftGapArticle(selectedGap.id, draftCategory);
      setDraftTitle(draft.title);
      setDraftCategory(draft.category);
      setDraftContent(draft.content);
      setDraftSource(draft.aiSource);
      await loadGaps();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingDraft(false);
    }
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    if (!selectedGap) return;
    setPublishing(true);
    setError('');
    try {
      const res = await knowledgeApi.resolveGap(selectedGap.id, {
        title: draftTitle,
        category: draftCategory,
        content: draftContent,
      });
      setMessage(
        `Published "${res.resolvedDocument.title}" (${res.chunkCount} chunks) and resolved Gap #${selectedGap.id}. Employees asking AcePilot now receive grounded citations!`
      );
      const updatedList = await loadGaps();
      const updatedGap = updatedList.find((g) => g.id === selectedGap.id);
      if (updatedGap) setSelectedGap(updatedGap);
    } catch (err) {
      setError(err.message);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">People Intelligence Loop — Knowledge Gap Console</h1>
        <p className="text-sm text-slate-600 mt-1">
          Low-confidence AcePilot queries automatically create Knowledge Gaps here. Draft and publish an article to instantly update RAG retrieval.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>
      )}
      {message && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-start gap-2.5">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <span>{message}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Gap Queue */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <h2 className="font-semibold text-slate-900 text-sm">Detected Knowledge Gaps ({gaps.length})</h2>
          <div className="space-y-2.5 max-h-[600px] overflow-y-auto">
            {gaps.map((g) => (
              <button
                key={g.id}
                onClick={() => selectGap(g)}
                className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                  selectedGap?.id === g.id
                    ? 'bg-indigo-50 border-indigo-300'
                    : 'bg-slate-50 border-slate-200 hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-slate-500">Gap #{g.id} • {g.occurrence_count}x asked</span>
                  <StatusBadge value={g.status} />
                </div>
                <p className="text-sm font-medium text-slate-900 mt-1">{g.question_text}</p>
                <p className="text-xs text-slate-500 mt-1">
                  Intent: {g.detected_intent} • Top similarity: {(Number(g.top_similarity) * 100).toFixed(0)}%
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Article Draft & Publish Workbench */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6">
          {!selectedGap ? (
            <div className="text-center py-16 text-slate-500 text-sm">
              Select a knowledge gap from the left queue to resolve it.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Unanswered Employee Question
                  </span>
                  <StatusBadge value={selectedGap.status} />
                </div>
                <p className="text-sm font-semibold text-slate-900">{selectedGap.question_text}</p>
                <p className="text-xs text-slate-500">
                  Asked by {selectedGap.asked_by_name} • Occurrences: {selectedGap.occurrence_count}
                </p>
              </div>

              {selectedGap.status === 'resolved' ? (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">
                  Resolved! Published document: <strong>{selectedGap.resolved_document_title}</strong>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={handleGenerateDraft}
                      disabled={loadingDraft}
                      className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium flex items-center gap-2 disabled:opacity-60"
                    >
                      <Wand2 className="w-4 h-4" />
                      <span>{loadingDraft ? 'Generating Draft...' : 'Generate Policy Article Draft'}</span>
                    </button>
                    {draftSource && <StatusBadge value={draftSource} />}
                  </div>

                  <form onSubmit={handlePublish} className="space-y-3.5 pt-2">
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Article Title</label>
                        <input
                          type="text"
                          required
                          value={draftTitle}
                          onChange={(e) => setDraftTitle(e.target.value)}
                          placeholder="Fictional Demo: Sabbatical Leave Policy"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                        <select
                          value={draftCategory}
                          onChange={(e) => setDraftCategory(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        >
                          <option value="Leave & Attendance">Leave & Attendance</option>
                          <option value="Payroll & Benefits">Payroll & Benefits</option>
                          <option value="IT & Access">IT & Access</option>
                          <option value="Career & Learning">Career & Learning</option>
                          <option value="General HR">General HR</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Policy Article Content (Editable before publishing)
                      </label>
                      <textarea
                        rows={10}
                        required
                        value={draftContent}
                        onChange={(e) => setDraftContent(e.target.value)}
                        placeholder="Click Generate Policy Article Draft above or write policy text..."
                        className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm font-mono"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={publishing || !draftTitle.trim() || !draftContent.trim()}
                      className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      <Send className="w-4 h-4" />
                      <span>
                        {publishing ? 'Publishing & Indexing RAG Chunks...' : 'Publish Article & Close Knowledge Gap'}
                      </span>
                    </button>
                  </form>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
