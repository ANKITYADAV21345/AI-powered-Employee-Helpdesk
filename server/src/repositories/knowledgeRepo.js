const { query } = require('../config/db');

async function listDocuments({ publishedOnly = false } = {}) {
  const where = publishedOnly ? "WHERE d.status = 'published'" : '';
  return query(
    `SELECT d.id, d.title, d.category, d.source_type, d.original_filename, d.file_size_bytes,
            d.chunk_count, d.ingestion_status, d.retrieval_mode, d.status, d.error_message,
            d.uploaded_by, u.full_name AS uploader_name, d.published_at, d.created_at, d.updated_at,
            LEFT(d.cleaned_text, 400) AS preview_text
     FROM knowledge_documents d
     JOIN users u ON u.id = d.uploaded_by
     ${where}
     ORDER BY d.updated_at DESC, d.id DESC`
  );
}

async function findDocumentById(id) {
  const rows = await query(
    `SELECT d.*, u.full_name AS uploader_name
     FROM knowledge_documents d
     JOIN users u ON u.id = d.uploaded_by
     WHERE d.id = ? LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function listChunksByDocument(documentId) {
  const rows = await query(
    `SELECT id, document_id, chunk_index, section_heading, content, keywords_json,
            char_count, token_estimate, embedding_model, embedding_status, created_at
     FROM knowledge_chunks
     WHERE document_id = ?
     ORDER BY chunk_index ASC`,
    [documentId]
  );
  return rows.map((r) => ({
    ...r,
    keywords: safeJsonParse(r.keywords_json, []),
  }));
}

async function listAllPublishedChunks() {
  const rows = await query(
    `SELECT c.id, c.document_id, c.chunk_index, c.section_heading, c.content,
            c.keywords_json, c.embedding_json, c.embedding_model, c.embedding_status,
            d.title AS document_title, d.category AS document_category
     FROM knowledge_chunks c
     JOIN knowledge_documents d ON d.id = c.document_id
     WHERE d.status = 'published'
     ORDER BY d.id ASC, c.chunk_index ASC`
  );

  return rows.map((r) => ({
    ...r,
    keywords: safeJsonParse(r.keywords_json, []),
    parsedEmbedding: r.embedding_json ? safeJsonParse(r.embedding_json, null) : null,
  }));
}

async function createDocumentWithChunks(docInput, chunksInput, conn) {
  const [docRes] = await conn.execute(
    `INSERT INTO knowledge_documents
      (title, category, source_type, original_filename, file_size_bytes, raw_text, cleaned_text,
       chunk_count, ingestion_status, retrieval_mode, status, error_message, uploaded_by, published_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      docInput.title,
      docInput.category,
      docInput.sourceType,
      docInput.originalFilename || null,
      docInput.fileSizeBytes || null,
      docInput.rawText,
      docInput.cleanedText,
      chunksInput.length,
      docInput.ingestionStatus,
      docInput.retrievalMode,
      docInput.status,
      docInput.errorMessage || null,
      docInput.uploadedBy,
      docInput.status === 'published' ? new Date() : null,
    ]
  );

  const documentId = docRes.insertId;

  for (const ch of chunksInput) {
    await conn.execute(
      `INSERT INTO knowledge_chunks
        (document_id, chunk_index, section_heading, content, keywords_json, char_count,
         token_estimate, embedding_json, embedding_model, embedding_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        documentId,
        ch.chunkIndex,
        ch.sectionHeading,
        ch.content,
        JSON.stringify(ch.keywords || []),
        ch.charCount,
        ch.tokenEstimate,
        ch.embedding ? JSON.stringify(ch.embedding) : null,
        ch.embeddingModel || null,
        ch.embeddingStatus,
      ]
    );
  }

  return documentId;
}

async function updateDocumentStatus(documentId, status) {
  await query(
    `UPDATE knowledge_documents
     SET status = ?, published_at = CASE WHEN ? = 'published' AND published_at IS NULL THEN NOW() ELSE published_at END
     WHERE id = ?`,
    [status, status, documentId]
  );
}

function safeJsonParse(val, fallback) {
  if (!val) return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

module.exports = {
  listDocuments,
  findDocumentById,
  listChunksByDocument,
  listAllPublishedChunks,
  createDocumentWithChunks,
  updateDocumentStatus,
};
