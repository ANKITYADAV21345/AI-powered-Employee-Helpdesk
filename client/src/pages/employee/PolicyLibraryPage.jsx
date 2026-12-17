import React, { useEffect, useState } from 'react';
import { BookOpen, Search } from 'lucide-react';
import { knowledgeApi } from '../../services/knowledgeApi';
import StatusBadge from '../../components/StatusBadge';

export default function PolicyLibraryPage() {
  const [docs, setDocs] = useState([]);
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [chunks, setChunks] = useState([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    knowledgeApi.listDocuments(true).then((list) => {
      setDocs(list);
      if (list.length > 0) {
        knowledgeApi.getDocument(list[0].id).then((d) => {
          setSelectedDoc(d.document);
          setChunks(d.chunks || []);
        });
      }
    }).catch(() => {});
  }, []);

  const openDoc = async (id) => {
    const d = await knowledgeApi.getDocument(id);
    setSelectedDoc(d.document);
    setChunks(d.chunks || []);
  };

  const filtered = docs.filter(
    (d) =>
      d.title.toLowerCase().includes(search.toLowerCase()) ||
      d.category.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Published HR Policy Library</h1>
        <p className="text-sm text-slate-600 mt-1">
          Fictional demo policies currently indexed in the AcePilot RAG knowledge base.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter policies..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div className="space-y-2 max-h-[540px] overflow-y-auto">
            {filtered.map((doc) => (
              <button
                key={doc.id}
                onClick={() => openDoc(doc.id)}
                className={`w-full text-left p-3 rounded-lg border transition-colors ${
                  selectedDoc?.id === doc.id
                    ? 'bg-indigo-50 border-indigo-300'
                    : 'bg-slate-50 border-slate-200 hover:bg-white'
                }`}
              >
                <p className="text-sm font-medium text-slate-900">{doc.title}</p>
                <div className="flex items-center justify-between gap-2 mt-1.5">
                  <span className="text-xs text-slate-500">{doc.category}</span>
                  <StatusBadge value={doc.retrieval_mode} />
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-6">
          {!selectedDoc ? (
            <div className="text-center py-16 text-slate-500">
              <BookOpen className="w-10 h-10 mx-auto text-slate-300" />
              <p className="mt-2 text-sm">Select a policy document to read.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="border-b border-slate-200 pb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">{selectedDoc.title}</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Category: {selectedDoc.category} • {selectedDoc.chunk_count} indexed RAG chunks • Source: {selectedDoc.source_type}
                  </p>
                </div>
                <StatusBadge value={selectedDoc.retrieval_mode} />
              </div>
              <div className="space-y-3">
                {chunks.map((c) => (
                  <div key={c.id} className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-xs font-semibold text-indigo-700 uppercase tracking-wider">
                      {c.section_heading}
                    </p>
                    <p className="text-sm text-slate-800 whitespace-pre-wrap mt-1.5 leading-relaxed">
                      {c.content}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
