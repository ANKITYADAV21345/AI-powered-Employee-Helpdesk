import React, { useEffect, useState } from 'react';
import { FileUp, FileText, Layers, CheckCircle2, AlertTriangle } from 'lucide-react';
import { knowledgeApi } from '../../services/knowledgeApi';
import StatusBadge from '../../components/StatusBadge';

export default function KnowledgeStudioPage() {
  const [docs, setDocs] = useState([]);
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [chunks, setChunks] = useState([]);
  const [mode, setMode] = useState('pdf');

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Leave & Attendance');
  const [pdfFile, setPdfFile] = useState(null);
  const [articleContent, setArticleContent] = useState('');
  const [publishNow, setPublishNow] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadDocs = async () => {
    const list = await knowledgeApi.listDocuments(false);
    setDocs(list);
    return list;
  };

  const inspectDoc = async (id) => {
    const data = await knowledgeApi.getDocument(id);
    setSelectedDoc(data.document);
    setChunks(data.chunks || []);
  };

  useEffect(() => {
    loadDocs().then((list) => {
      if (list.length > 0) inspectDoc(list[0].id).catch(() => {});
    }).catch(() => {});
  }, []);

  const handleIngest = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      let res;
      if (mode === 'pdf') {
        if (!pdfFile) throw new Error('Please choose a PDF file to upload.');
        const fd = new FormData();
        fd.append('pdf', pdfFile);
        fd.append('title', title);
        fd.append('category', category);
        fd.append('publishImmediately', String(publishNow));
        res = await knowledgeApi.uploadPdf(fd);
      } else {
        res = await knowledgeApi.createArticle({
          title,
          category,
          content: articleContent,
          publishImmediately: publishNow,
        });
      }

      setSuccessMsg(
        `Ingested "${res.document.title}" -> ${res.chunks.length} chunks (${res.document.retrieval_mode}).`
      );
      setTitle('');
      setPdfFile(null);
      setArticleContent('');
      await loadDocs();
      setSelectedDoc(res.document);
      setChunks(res.chunks);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const togglePublishStatus = async (doc) => {
    const nextStatus = doc.status === 'published' ? 'draft' : 'published';
    const res = await knowledgeApi.updateStatus(doc.id, nextStatus);
    setSelectedDoc(res.document);
    setChunks(res.chunks);
    await loadDocs();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">PDF Knowledge Ingestion & Policy Studio</h1>
        <p className="text-sm text-slate-600 mt-1">
          Upload HR policy PDFs to validate, extract text, clean, chunk, embed (with automatic keyword fallback labeling), persist in MySQL, and inspect chunks.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>
      )}
      {successMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" /> {successMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Ingestion Form + Document List */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="flex gap-1.5 p-1 bg-slate-100 rounded-lg mb-4">
              <button
                type="button"
                onClick={() => setMode('pdf')}
                className={`flex-1 py-2 text-xs font-medium rounded-md ${
                  mode === 'pdf' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Upload Policy PDF
              </button>
              <button
                type="button"
                onClick={() => setMode('manual')}
                className={`flex-1 py-2 text-xs font-medium rounded-md ${
                  mode === 'manual' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Write Policy Article
              </button>
            </div>

            <form onSubmit={handleIngest} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Policy Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Fictional Demo: Remote Relocation Policy"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                >
                  <option value="Leave & Attendance">Leave & Attendance</option>
                  <option value="Payroll & Benefits">Payroll & Benefits</option>
                  <option value="IT & Access">IT & Access</option>
                  <option value="Career & Learning">Career & Learning</option>
                  <option value="Workplace & Compliance">Workplace & Compliance</option>
                  <option value="General HR">General HR</option>
                </select>
              </div>

              {mode === 'pdf' ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    PDF File (max 10 MB)
                  </label>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:text-indigo-700 file:font-medium"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Policy Content (Markdown supported)
                  </label>
                  <textarea
                    rows={5}
                    required
                    value={articleContent}
                    onChange={(e) => setArticleContent(e.target.value)}
                    placeholder="## 1. Eligibility..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              )}

              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={publishNow}
                  onChange={(e) => setPublishNow(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Publish immediately to AcePilot RAG retrieval
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <FileUp className="w-4 h-4" />
                <span>{submitting ? 'Extracting, Chunking & Indexing...' : 'Ingest Knowledge Document'}</span>
              </button>
            </form>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <h2 className="font-semibold text-slate-900 text-sm mb-3">Knowledge Documents ({docs.length})</h2>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {docs.map((d) => (
                <button
                  key={d.id}
                  onClick={() => inspectDoc(d.id)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${
                    selectedDoc?.id === d.id
                      ? 'bg-indigo-50 border-indigo-300'
                      : 'bg-slate-50 border-slate-200 hover:bg-white'
                  }`}
                >
                  <p className="text-sm font-medium text-slate-900 truncate">{d.title}</p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    <StatusBadge value={d.status} />
                    <StatusBadge value={d.retrieval_mode} />
                    <span className="text-[11px] text-slate-500">{d.chunk_count} chunks</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Chunk Inspector */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6">
          {!selectedDoc ? (
            <div className="text-center py-16 text-slate-500">
              <FileText className="w-10 h-10 mx-auto text-slate-300" />
              <p className="mt-2 text-sm">Select a document to inspect extracted text and RAG chunks.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{selectedDoc.title}</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Source: {selectedDoc.source_type}
                    {selectedDoc.original_filename ? ` (${selectedDoc.original_filename})` : ''} •
                    Status: {selectedDoc.ingestion_status}
                  </p>
                </div>
                <button
                  onClick={() => togglePublishStatus(selectedDoc)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                    selectedDoc.status === 'published'
                      ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                      : 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  }`}
                >
                  {selectedDoc.status === 'published' ? 'Unpublish (Move to Draft)' : 'Publish to RAG'}
                </button>
              </div>

              {selectedDoc.error_message && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <span>{selectedDoc.error_message}</span>
                </div>
              )}

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-3">
                  <Layers className="w-3.5 h-3.5" /> Chunk Inspector ({chunks.length} Chunks)
                </h3>
                <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                  {chunks.map((c) => (
                    <div key={c.id} className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-indigo-700">
                          Chunk #{c.chunk_index + 1} — {c.section_heading}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-slate-500">
                            {c.char_count} chars • ~{c.token_estimate} tokens
                          </span>
                          <StatusBadge value={c.embedding_status} />
                        </div>
                      </div>
                      <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">{c.content}</p>
                      {c.keywords?.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {c.keywords.map((kw) => (
                            <span key={kw} className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[11px] text-slate-600">
                              {kw}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
