import React, { useEffect, useState } from 'react';
import {
  Bot,
  Send,
  Plus,
  ThumbsUp,
  ThumbsDown,
  Search,
  AlertTriangle,
  Clock,
  FileText,
  ChevronDown,
  ChevronUp,
  Layers,
} from 'lucide-react';
import { copilotApi } from '../../services/copilotApi';
import StatusBadge from '../../components/StatusBadge';

const SAMPLE_PROMPTS = [
  'How many annual leave days do employees get and when is leave auto-approved?',
  'What is the auto-approval cap for expense reimbursements?',
  'Which IT software requests are auto-approved vs needing admin review?',
  'What is our policy on unpaid 4-week sabbatical leave after 2 years?',
];

function safeParseJson(val, fallback) {
  if (!val) return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

export default function AcePilotPage() {
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [expandedTraceId, setExpandedTraceId] = useState(null);

  const loadConversations = async () => {
    const list = await copilotApi.listConversations();
    setConversations(list);
    return list;
  };

  const openConversation = async (id) => {
    setActiveConvId(id);
    setError('');
    const data = await copilotApi.getConversation(id);
    setMessages(data.messages || []);
    const lastAssistant = [...(data.messages || [])].reverse().find((m) => m.sender === 'assistant');
    if (lastAssistant) setExpandedTraceId(lastAssistant.id);
  };

  useEffect(() => {
    loadConversations().then((list) => {
      if (list.length > 0) {
        openConversation(list[0].id).catch(() => {});
      }
    }).catch(() => {});
  }, []);

  const handleNewChat = () => {
    setActiveConvId(null);
    setMessages([]);
    setExpandedTraceId(null);
    setError('');
  };

  const handleAsk = async (textToAsk) => {
    const q = (textToAsk ?? question).trim();
    if (!q || sending) return;
    setError('');
    setSending(true);

    // Optimistic user bubble
    const tempId = `temp-${Date.now()}`;
    setMessages((prev) => [...prev, { id: tempId, sender: 'user', content: q }]);
    if (!textToAsk) setQuestion('');

    try {
      const res = await copilotApi.ask({
        conversationId: activeConvId,
        question: q,
      });
      setActiveConvId(res.conversationId);
      const data = await copilotApi.getConversation(res.conversationId);
      setMessages(data.messages || []);
      if (res.assistantMessage?.id) {
        setExpandedTraceId(res.assistantMessage.id);
      }
      await loadConversations();
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const handleFeedback = async (messageId, rating) => {
    try {
      await copilotApi.feedback(messageId, { rating });
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, user_feedback_rating: rating } : m))
      );
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-8.5rem)] min-h-[600px]">
      {/* Conversation History Sidebar */}
      <div className="lg:col-span-3 bg-white rounded-xl border border-slate-200 flex flex-col overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900 text-sm">Conversations</h2>
          <button
            onClick={handleNewChat}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium"
          >
            <Plus className="w-3.5 h-3.5" /> New
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {conversations.length === 0 ? (
            <p className="text-xs text-slate-500 p-3">No conversations yet. Ask AcePilot a question!</p>
          ) : (
            conversations.map((c) => (
              <button
                key={c.id}
                onClick={() => openConversation(c.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-xs transition-colors ${
                  activeConvId === c.id
                    ? 'bg-indigo-50 text-indigo-900 border border-indigo-200'
                    : 'hover:bg-slate-50 text-slate-700'
                }`}
              >
                <p className="font-medium truncate">{c.title}</p>
                <p className="text-[11px] text-slate-500 mt-0.5 flex items-center justify-between">
                  <span>{c.last_intent || 'general'}</span>
                  <span>{c.message_count} msgs</span>
                </p>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Main Chat & RAG Trace Panel */}
      <div className="lg:col-span-9 bg-white rounded-xl border border-slate-200 flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-indigo-600 text-white">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <h1 className="font-semibold text-slate-900 text-sm">AcePilot AI Copilot</h1>
              <p className="text-xs text-slate-500">
                RAG-grounded HR policy assistant with live retrieval trace & gap detection
              </p>
            </div>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {messages.length === 0 ? (
            <div className="max-w-2xl mx-auto py-8 text-center">
              <Bot className="w-10 h-10 text-indigo-500 mx-auto" />
              <h3 className="text-lg font-semibold text-slate-900 mt-3">
                Ask AcePilot anything about HR, Leave, Expenses, or IT
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                Every response includes citations, confidence estimation, Gemini/Fallback transparency,
                and an inspectable RAG Trace.
              </p>
              <div className="grid sm:grid-cols-2 gap-2.5 mt-6 text-left">
                {SAMPLE_PROMPTS.map((sp) => (
                  <button
                    key={sp}
                    onClick={() => handleAsk(sp)}
                    className="p-3 rounded-lg border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40 text-xs text-slate-700 transition-colors"
                  >
                    {sp}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              if (msg.sender === 'user') {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-xl bg-indigo-600 text-white rounded-2xl rounded-br-xs px-4 py-3 text-sm shadow-xs">
                      {msg.content}
                    </div>
                  </div>
                );
              }

              const citations = safeParseJson(msg.citations_json, []);
              const trace = safeParseJson(msg.rag_trace_json, null);
              const traceExpanded = expandedTraceId === msg.id;

              return (
                <div key={msg.id} className="space-y-2 max-w-4xl">
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl rounded-bl-xs p-4 space-y-3">
                    {/* Metadata Header */}
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <StatusBadge value={msg.response_mode || 'fallback'} />
                      <StatusBadge value={msg.retrieval_mode || 'keyword_fallback'} />
                      {msg.intent && (
                        <span className="px-2 py-0.5 rounded bg-slate-200/70 text-slate-700 font-medium">
                          Intent: {msg.intent}
                        </span>
                      )}
                      {msg.confidence !== null && msg.confidence !== undefined && (
                        <span className="px-2 py-0.5 rounded bg-slate-200/70 text-slate-700 font-medium">
                          Confidence: {Math.round(Number(msg.confidence) * 100)}%
                        </span>
                      )}
                      {msg.latency_ms !== null && (
                        <span className="inline-flex items-center gap-1 text-slate-500">
                          <Clock className="w-3 h-3" /> {msg.latency_ms}ms
                        </span>
                      )}
                    </div>

                    {/* Gap Notice */}
                    {msg.knowledge_gap_id && (
                      <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                        <div>
                          <span className="font-semibold">People Intelligence Loop Triggered (Gap #{msg.knowledge_gap_id}):</span>{' '}
                          Insufficient policy evidence found. HR Admins can now generate & publish an article to resolve this gap.
                        </div>
                      </div>
                    )}

                    {/* Answer Body */}
                    <div className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                      {msg.content}
                    </div>

                    {/* Citations */}
                    {citations.length > 0 && (
                      <div className="pt-2 border-t border-slate-200/80">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                          RAG Policy Citations
                        </p>
                        <div className="grid sm:grid-cols-2 gap-2">
                          {citations.map((c) => (
                            <div
                              key={`${msg.id}-${c.chunkId}`}
                              className="p-2.5 rounded-lg bg-white border border-slate-200 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2 font-medium text-slate-800">
                                <span className="truncate">
                                  [{c.label}] {c.documentTitle}
                                </span>
                                <span className="text-indigo-600 shrink-0">
                                  {(Number(c.similarity) * 100).toFixed(0)}%
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                Section: {c.sectionHeading}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Footer Actions: Feedback + Trace Toggle */}
                    <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-500">Helpful?</span>
                        <button
                          onClick={() => handleFeedback(msg.id, 'helpful')}
                          className={`p-1.5 rounded-md border text-xs flex items-center gap-1 ${
                            msg.user_feedback_rating === 'helpful'
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                              : 'border-slate-200 text-slate-500 hover:bg-white'
                          }`}
                        >
                          <ThumbsUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleFeedback(msg.id, 'not_helpful')}
                          className={`p-1.5 rounded-md border text-xs flex items-center gap-1 ${
                            msg.user_feedback_rating === 'not_helpful'
                              ? 'bg-rose-50 border-rose-300 text-rose-700'
                              : 'border-slate-200 text-slate-500 hover:bg-white'
                          }`}
                        >
                          <ThumbsDown className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {trace && (
                        <button
                          onClick={() => setExpandedTraceId(traceExpanded ? null : msg.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-800"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          {traceExpanded ? 'Hide Advanced RAG Trace' : 'Inspect Advanced RAG Trace'}
                          {traceExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                      )}
                    </div>

                    {/* Advanced RAG Trace Drawer */}
                    {trace && traceExpanded && (
                      <div className="mt-3 p-4 rounded-xl bg-slate-900 text-slate-100 text-xs space-y-3">
                        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                          <span className="font-semibold text-indigo-300 flex items-center gap-1.5">
                            <Search className="w-3.5 h-3.5" /> Advanced RAG Execution Trace
                          </span>
                          <span className="text-slate-400">
                            Retrieval: {trace.latency?.retrievalMs}ms • Generation: {trace.latency?.generationMs}ms • Total: {trace.latency?.totalMs}ms
                          </span>
                        </div>

                        <div className="grid md:grid-cols-2 gap-3">
                          <div className="p-2.5 rounded bg-slate-950/70 border border-slate-800">
                            <p className="font-semibold text-slate-300 mb-1">1. Query Preprocessing</p>
                            <p className="text-slate-400">Tokens: {trace.preprocessing?.tokens?.join(', ') || 'none'}</p>
                            <p className="text-slate-400 mt-1">
                              Synonyms: {trace.preprocessing?.synonymsApplied?.join(', ') || 'none'}
                            </p>
                          </div>

                          <div className="p-2.5 rounded bg-slate-950/70 border border-slate-800">
                            <p className="font-semibold text-slate-300 mb-1">2. Retrieval & Generation Engine</p>
                            <p className="text-slate-400">
                              Retrieval Mode: <span className="text-emerald-300">{trace.retrieval?.mode}</span> (Threshold: {trace.retrieval?.minSimilarityThreshold})
                            </p>
                            <p className="text-slate-400 mt-1">
                              Generation: <span className="text-indigo-300">{trace.generation?.mode}</span>
                              {trace.generation?.model ? ` (${trace.generation.model})` : ''}
                            </p>
                            {(trace.retrieval?.fallbackReason || trace.generation?.fallbackReason) && (
                              <p className="text-amber-300 mt-1">
                                Fallback note: {trace.generation?.fallbackReason || trace.retrieval?.fallbackReason}
                              </p>
                            )}
                          </div>
                        </div>

                        <div>
                          <p className="font-semibold text-slate-300 mb-1.5 flex items-center gap-1">
                            <FileText className="w-3.5 h-3.5" /> 3. Top Retrieved Chunks & Similarity Scores ({trace.selectedContextCount} selected)
                          </p>
                          <div className="space-y-1.5">
                            {(trace.retrievedChunks || []).map((rc) => (
                              <div
                                key={rc.chunkId}
                                className={`p-2 rounded border ${
                                  rc.selected
                                    ? 'bg-emerald-950/30 border-emerald-700/50'
                                    : 'bg-slate-950/60 border-slate-800 opacity-75'
                                }`}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-medium text-slate-200">
                                    Chunk #{rc.chunkId} • {rc.documentTitle} ({rc.sectionHeading})
                                  </span>
                                  <span className="text-indigo-300">
                                    Score: {rc.similarity} (kw: {rc.keywordScore}
                                    {rc.vectorScore !== null ? `, vec: ${rc.vectorScore}` : ''}) •{' '}
                                    {rc.selected ? 'SELECTED' : 'BELOW THRESHOLD'}
                                  </span>
                                </div>
                                <p className="text-slate-400 mt-1">{rc.excerpt}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {error && (
          <div className="mx-5 mb-2 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            {error}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk();
          }}
          className="p-4 border-t border-slate-200 bg-slate-50/70 flex gap-3"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask AcePilot about HR policies, leave, expenses, IT access..."
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={sending || !question.trim()}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium flex items-center gap-2 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            <span>{sending ? 'Thinking...' : 'Ask'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
