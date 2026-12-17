const { withTransaction } = require('../config/db');
const copilotRepo = require('../repositories/copilotRepo');
const auditRepo = require('../repositories/auditRepo');
const knowledgeService = require('./knowledgeService');
const { draftArticleFromGap } = require('../ai/gapArticleAi');
const { AppError } = require('../middleware/errorMiddleware');

async function listKnowledgeGaps() {
  return copilotRepo.listKnowledgeGaps();
}

async function generateDraftForGap({ gapId, category = 'General HR', actor }) {
  const gap = await copilotRepo.findKnowledgeGapById(gapId);
  if (!gap) throw new AppError('Knowledge gap not found.', 404);

  const draft = await draftArticleFromGap({
    questionText: gap.question_text,
    detectedIntent: gap.detected_intent,
    category,
  });

  await copilotRepo.saveGapDraft(gapId, {
    title: draft.title,
    content: draft.content,
  });

  await auditRepo.logAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: 'GAP_ARTICLE_DRAFTED',
    entityType: 'knowledge_gap',
    entityId: gapId,
    details: { aiSource: draft.aiSource, title: draft.title },
  });

  return {
    gapId,
    title: draft.title,
    category: draft.category,
    content: draft.content,
    aiSource: draft.aiSource,
  };
}

async function publishGapResolution({ gapId, title, category, content, actor }) {
  const gap = await copilotRepo.findKnowledgeGapById(gapId);
  if (!gap) throw new AppError('Knowledge gap not found.', 404);

  const documentId = await withTransaction(async (conn) => {
    const docId = await knowledgeService.ingestTextArticle(
      {
        title,
        category: category || 'General HR',
        content,
        sourceType: 'gap_generated',
        publishImmediately: true,
        actor,
      },
      conn
    );

    await copilotRepo.markGapResolved(
      gapId,
      { documentId: docId, resolvedBy: actor.id },
      conn
    );

    await auditRepo.logAudit(
      {
        actorId: actor.id,
        actorRole: actor.role,
        action: 'KNOWLEDGE_GAP_RESOLVED',
        entityType: 'knowledge_gap',
        entityId: gapId,
        details: { resolvedDocumentId: docId, title },
      },
      conn
    );

    return docId;
  });

  const docDetails = await knowledgeService.getDocumentWithChunks(documentId);
  return {
    gapId,
    status: 'resolved',
    resolvedDocument: docDetails.document,
    chunkCount: docDetails.chunks.length,
  };
}

module.exports = {
  listKnowledgeGaps,
  generateDraftForGap,
  publishGapResolution,
};
