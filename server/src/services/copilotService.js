const { withTransaction } = require('../config/db');
const { runRagPipeline } = require('../ai/ragEngine');
const { preprocessQuery } = require('../ai/textProcessing');
const knowledgeRepo = require('../repositories/knowledgeRepo');
const copilotRepo = require('../repositories/copilotRepo');
const auditRepo = require('../repositories/auditRepo');
const { AppError } = require('../middleware/errorMiddleware');

async function listUserConversations(userId) {
  return copilotRepo.listConversations(userId);
}

async function getConversationMessages(conversationId, userId) {
  const conv = await copilotRepo.findConversationById(conversationId, userId);
  if (!conv) throw new AppError('Conversation not found.', 404);
  const messages = await copilotRepo.listMessages(conversationId, userId);
  return { conversation: conv, messages };
}

async function askCopilot({ user, conversationId = null, question }) {
  const trimmedQ = String(question || '').trim();
  if (trimmedQ.length < 2) {
    throw new AppError('Please enter a valid question for AcePilot.', 400);
  }

  let activeConvId = conversationId ? Number(conversationId) : null;
  let history = [];

  if (activeConvId) {
    const conv = await copilotRepo.findConversationById(activeConvId, user.id);
    if (!conv) throw new AppError('Conversation not found.', 404);
    history = await copilotRepo.listMessages(activeConvId, user.id);
  } else {
    activeConvId = await copilotRepo.createConversation({
      userId: user.id,
      title: trimmedQ.slice(0, 72),
    });
  }

  const publishedChunks = await knowledgeRepo.listAllPublishedChunks();
  const ragResult = await runRagPipeline({
    question: trimmedQ,
    publishedChunks,
    conversationHistory: history,
  });

  const result = await withTransaction(async (conn) => {
    const userMsgId = await copilotRepo.saveMessage(
      {
        conversationId: activeConvId,
        sender: 'user',
        content: trimmedQ,
        intent: ragResult.intent,
      },
      conn
    );

    let gapId = null;
    if (ragResult.knowledgeGapTriggered) {
      const qInfo = preprocessQuery(trimmedQ);
      const normalizedTopic = qInfo.tokens.slice(0, 6).join(' ') || trimmedQ.toLowerCase().slice(0, 120);
      gapId = await copilotRepo.findOrCreateKnowledgeGap(
        {
          questionText: trimmedQ,
          normalizedTopic,
          detectedIntent: ragResult.intent,
          askedBy: user.id,
          conversationId: activeConvId,
          topSimilarity: ragResult.topSimilarity,
        },
        conn
      );

      await auditRepo.logAudit(
        {
          actorId: user.id,
          actorRole: user.role,
          action: 'KNOWLEDGE_GAP_DETECTED',
          entityType: 'knowledge_gap',
          entityId: gapId,
          details: {
            question: trimmedQ,
            topSimilarity: ragResult.topSimilarity,
            intent: ragResult.intent,
          },
        },
        conn
      );
    }

    const assistantMsgId = await copilotRepo.saveMessage(
      {
        conversationId: activeConvId,
        sender: 'assistant',
        content: ragResult.answer,
        intent: ragResult.intent,
        confidence: ragResult.confidence,
        responseMode: ragResult.responseMode,
        retrievalMode: ragResult.retrievalMode,
        citations: ragResult.citations,
        ragTrace: ragResult.ragTrace,
        latencyMs: ragResult.latencyMs,
        knowledgeGapId: gapId,
      },
      conn
    );

    await copilotRepo.updateConversationMeta(activeConvId, ragResult.intent, conn);

    return {
      conversationId: activeConvId,
      userMessageId: userMsgId,
      assistantMessageId: assistantMsgId,
      knowledgeGapId: gapId,
    };
  });

  const messages = await copilotRepo.listMessages(activeConvId, user.id);
  const assistantMessage = messages.find((m) => m.id === result.assistantMessageId);

  return {
    conversationId: activeConvId,
    assistantMessage,
    knowledgeGapId: result.knowledgeGapId,
  };
}

async function submitFeedback({ messageId, user, rating, comment }) {
  if (!['helpful', 'not_helpful'].includes(rating)) {
    throw new AppError('Rating must be helpful or not_helpful.', 400);
  }
  await copilotRepo.upsertFeedback({
    messageId,
    userId: user.id,
    rating,
    comment,
  });
  await auditRepo.logAudit({
    actorId: user.id,
    actorRole: user.role,
    action: 'COPILOT_FEEDBACK_SUBMITTED',
    entityType: 'chat_message',
    entityId: messageId,
    details: { rating },
  });
  return { ok: true, messageId, rating };
}

module.exports = {
  listUserConversations,
  getConversationMessages,
  askCopilot,
  submitFeedback,
};
