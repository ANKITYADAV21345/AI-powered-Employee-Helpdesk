const pdfParse = require('pdf-parse/lib/pdf-parse.js');
const { withTransaction } = require('../config/db');
const geminiClient = require('../ai/geminiClient');
const { cleanExtractedText, chunkDocumentText } = require('../ai/textProcessing');
const knowledgeRepo = require('../repositories/knowledgeRepo');
const auditRepo = require('../repositories/auditRepo');
const { AppError } = require('../middleware/errorMiddleware');

function validatePdfBuffer(file) {
  if (!file || !file.buffer || file.buffer.length === 0) {
    throw new AppError('Please attach a valid non-empty PDF file.', 400);
  }
  const header = file.buffer.subarray(0, 5).toString('utf8');
  if (header !== '%PDF-') {
    throw new AppError('Uploaded file failed PDF magic-byte validation (%PDF- header missing).', 400);
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new AppError('PDF exceeds maximum allowed size of 10 MB.', 400);
  }
}

async function embedChunksWithFallback(rawChunks) {
  const embeddedChunks = [];
  let embeddedCount = 0;
  let lastEmbeddingError = null;
  const geminiEnabled = geminiClient.isConfigured();

  for (const chunk of rawChunks) {
    if (!geminiEnabled) {
      embeddedChunks.push({
        ...chunk,
        embedding: null,
        embeddingModel: null,
        embeddingStatus: 'keyword_only',
      });
      continue;
    }

    const embedRes = await geminiClient.embedText(`${chunk.sectionHeading}\n${chunk.content}`);
    if (embedRes.ok) {
      embeddedCount += 1;
      embeddedChunks.push({
        ...chunk,
        embedding: embedRes.embedding,
        embeddingModel: embedRes.model,
        embeddingStatus: 'embedded',
      });
    } else {
      lastEmbeddingError = embedRes.error;
      embeddedChunks.push({
        ...chunk,
        embedding: null,
        embeddingModel: embedRes.model || null,
        embeddingStatus: 'keyword_only',
      });
    }
  }

  const allEmbedded = embeddedCount > 0 && embeddedCount === rawChunks.length;
  const retrievalMode = embeddedCount > 0 ? 'embedding' : 'keyword_fallback';
  const fallbackReason = !geminiEnabled
    ? 'GEMINI_API_KEY not configured; indexed for keyword + synonym fallback retrieval.'
    : embeddedCount === 0
      ? `Embedding failed (${lastEmbeddingError || 'unknown error'}); indexed for keyword + synonym fallback retrieval.`
      : !allEmbedded
        ? `Partial embedding (${embeddedCount}/${rawChunks.length} chunks embedded); remaining chunks use keyword fallback.`
        : null;

  return {
    chunks: embeddedChunks,
    embeddedCount,
    retrievalMode,
    fallbackReason,
  };
}

async function ingestPdfDocument({ file, title, category, publishImmediately = true, actor }) {
  validatePdfBuffer(file);

  let rawText = '';
  try {
    // Isolate into an unpooled Uint8Array (byteOffset === 0) so pdf.js never reads stale slab bytes
    const isolatedBytes = Uint8Array.from(file.buffer);
    const parsed = await pdfParse(isolatedBytes);
    rawText = parsed?.text || '';
  } catch (err) {
    throw new AppError(`PDF text extraction failed: ${err.message}`, 422);
  }

  const cleanedText = cleanExtractedText(rawText);
  if (cleanedText.length < 40) {
    throw new AppError(
      'Extracted PDF text is too short or unreadable (scanned image PDFs without OCR text layer are not supported).',
      422
    );
  }

  const baseChunks = chunkDocumentText(cleanedText, { maxChars: 750, overlapChars: 120 });
  if (baseChunks.length === 0) {
    throw new AppError('Document produced zero text chunks after cleaning.', 422);
  }

  const { chunks, embeddedCount, retrievalMode, fallbackReason } = await embedChunksWithFallback(baseChunks);
  const status = publishImmediately ? 'published' : 'draft';
  const ingestionStatus = retrievalMode === 'embedding' ? 'published' : 'published_keyword_only';

  const documentId = await withTransaction(async (conn) => {
    const id = await knowledgeRepo.createDocumentWithChunks(
      {
        title: title.trim(),
        category: category.trim(),
        sourceType: 'pdf',
        originalFilename: file.originalname,
        fileSizeBytes: file.size,
        rawText,
        cleanedText,
        ingestionStatus: status === 'published' ? ingestionStatus : 'chunking',
        retrievalMode,
        status,
        errorMessage: fallbackReason,
        uploadedBy: actor.id,
      },
      chunks,
      conn
    );

    await auditRepo.logAudit(
      {
        actorId: actor.id,
        actorRole: actor.role,
        action: 'PDF_KNOWLEDGE_INGESTED',
        entityType: 'knowledge_document',
        entityId: id,
        details: {
          title,
          filename: file.originalname,
          chunkCount: chunks.length,
          embeddedCount,
          retrievalMode,
          status,
        },
      },
      conn
    );

    return id;
  });

  return getDocumentWithChunks(documentId);
}

async function ingestTextArticle({ title, category, content, sourceType = 'manual', publishImmediately = true, actor }, externalConn = null) {
  const cleanedText = cleanExtractedText(content);
  if (cleanedText.length < 30) {
    throw new AppError('Article content must be at least 30 characters.', 400);
  }

  const baseChunks = chunkDocumentText(cleanedText, { maxChars: 750, overlapChars: 120 });
  const { chunks, embeddedCount, retrievalMode, fallbackReason } = await embedChunksWithFallback(baseChunks);
  const status = publishImmediately ? 'published' : 'draft';
  const ingestionStatus = retrievalMode === 'embedding' ? 'published' : 'published_keyword_only';

  const runInsert = async (conn) => {
    const docId = await knowledgeRepo.createDocumentWithChunks(
      {
        title: title.trim(),
        category: category.trim(),
        sourceType,
        originalFilename: null,
        fileSizeBytes: Buffer.byteLength(cleanedText, 'utf8'),
        rawText: content,
        cleanedText,
        ingestionStatus: status === 'published' ? ingestionStatus : 'chunking',
        retrievalMode,
        status,
        errorMessage: fallbackReason,
        uploadedBy: actor.id,
      },
      chunks,
      conn
    );

    await auditRepo.logAudit(
      {
        actorId: actor.id,
        actorRole: actor.role,
        action: sourceType === 'gap_generated' ? 'GAP_ARTICLE_PUBLISHED' : 'POLICY_ARTICLE_CREATED',
        entityType: 'knowledge_document',
        entityId: docId,
        details: {
          title,
          sourceType,
          chunkCount: chunks.length,
          embeddedCount,
          retrievalMode,
        },
      },
      conn
    );

    return docId;
  };

  const documentId = externalConn ? await runInsert(externalConn) : await withTransaction(runInsert);
  if (externalConn) return documentId;
  return getDocumentWithChunks(documentId);
}

async function listDocuments({ publishedOnly = false } = {}) {
  return knowledgeRepo.listDocuments({ publishedOnly });
}

async function getDocumentWithChunks(documentId) {
  const doc = await knowledgeRepo.findDocumentById(documentId);
  if (!doc) throw new AppError('Knowledge document not found.', 404);
  const chunks = await knowledgeRepo.listChunksByDocument(documentId);
  return { document: doc, chunks };
}

async function setDocumentStatus({ documentId, status, actor }) {
  if (!['draft', 'published', 'archived'].includes(status)) {
    throw new AppError('Invalid document status.', 400);
  }
  const doc = await knowledgeRepo.findDocumentById(documentId);
  if (!doc) throw new AppError('Knowledge document not found.', 404);

  await knowledgeRepo.updateDocumentStatus(documentId, status);
  await auditRepo.logAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: 'KNOWLEDGE_STATUS_UPDATED',
    entityType: 'knowledge_document',
    entityId: documentId,
    details: { previousStatus: doc.status, newStatus: status },
  });

  return getDocumentWithChunks(documentId);
}

module.exports = {
  ingestPdfDocument,
  ingestTextArticle,
  listDocuments,
  getDocumentWithChunks,
  setDocumentStatus,
};
