const { query } = require('../config/db');

async function listConversations(userId) {
  return query(
    `SELECT c.id, c.title, c.last_intent, c.created_at, c.updated_at,
            (SELECT COUNT(*) FROM chat_messages m WHERE m.conversation_id = c.id) AS message_count
     FROM conversations c
     WHERE c.user_id = ?
     ORDER BY c.updated_at DESC, c.id DESC`,
    [userId]
  );
}

async function findConversationById(conversationId, userId) {
  const rows = await query(
    `SELECT * FROM conversations WHERE id = ? AND user_id = ? LIMIT 1`,
    [conversationId, userId]
  );
  return rows[0] || null;
}

async function createConversation({ userId, title }) {
  const rows = await query(
    `INSERT INTO conversations (user_id, title) VALUES (?, ?)`,
    [userId, title.slice(0, 175)]
  );
  return rows.insertId;
}

async function listMessages(conversationId, userId) {
  return query(
    `SELECT m.*, fb.rating AS user_feedback_rating, fb.comment AS user_feedback_comment
     FROM chat_messages m
     LEFT JOIN ai_feedback fb ON fb.message_id = m.id AND fb.user_id = ?
     WHERE m.conversation_id = ?
     ORDER BY m.created_at ASC, m.id ASC`,
    [userId, conversationId]
  );
}

async function saveMessage(msg, conn = null) {
  const sql = `
    INSERT INTO chat_messages
      (conversation_id, sender, content, intent, confidence, response_mode, retrieval_mode,
       citations_json, rag_trace_json, latency_ms, knowledge_gap_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;
  const params = [
    msg.conversationId,
    msg.sender,
    msg.content,
    msg.intent || null,
    msg.confidence ?? null,
    msg.responseMode || null,
    msg.retrievalMode || null,
    msg.citations ? JSON.stringify(msg.citations) : null,
    msg.ragTrace ? JSON.stringify(msg.ragTrace) : null,
    msg.latencyMs ?? null,
    msg.knowledgeGapId || null,
  ];

  if (conn) {
    const [res] = await conn.execute(sql, params);
    return res.insertId;
  }
  const res = await query(sql, params);
  return res.insertId;
}

async function updateConversationMeta(conversationId, lastIntent, conn = null) {
  const sql = `UPDATE conversations SET last_intent = ?, updated_at = NOW() WHERE id = ?`;
  if (conn) {
    await conn.execute(sql, [lastIntent, conversationId]);
  } else {
    await query(sql, [lastIntent, conversationId]);
  }
}

async function upsertFeedback({ messageId, userId, rating, comment }) {
  await query(
    `INSERT INTO ai_feedback (message_id, user_id, rating, comment)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE rating = VALUES(rating), comment = VALUES(comment)`,
    [messageId, userId, rating, comment || null]
  );
}

async function findOrCreateKnowledgeGap({ questionText, normalizedTopic, detectedIntent, askedBy, conversationId, topSimilarity }, conn) {
  const [existing] = await conn.execute(
    `SELECT id FROM knowledge_gaps
     WHERE status IN ('open', 'in_progress') AND normalized_topic = ?
     LIMIT 1`,
    [normalizedTopic]
  );

  if (existing.length > 0) {
    const gapId = existing[0].id;
    await conn.execute(
      `UPDATE knowledge_gaps
       SET occurrence_count = occurrence_count + 1, updated_at = NOW()
       WHERE id = ?`,
      [gapId]
    );
    return gapId;
  }

  const [res] = await conn.execute(
    `INSERT INTO knowledge_gaps
      (question_text, normalized_topic, detected_intent, asked_by, conversation_id, top_similarity, occurrence_count, status)
     VALUES (?, ?, ?, ?, ?, ?, 1, 'open')`,
    [questionText, normalizedTopic, detectedIntent, askedBy, conversationId, topSimilarity]
  );
  return res.insertId;
}

async function listKnowledgeGaps() {
  return query(
    `SELECT g.*, u.full_name AS asked_by_name, u.email AS asked_by_email,
            r.full_name AS resolved_by_name, d.title AS resolved_document_title
     FROM knowledge_gaps g
     JOIN users u ON u.id = g.asked_by
     LEFT JOIN users r ON r.id = g.resolved_by
     LEFT JOIN knowledge_documents d ON d.id = g.resolved_document_id
     ORDER BY FIELD(g.status, 'open', 'in_progress', 'resolved', 'dismissed'), g.occurrence_count DESC, g.updated_at DESC`
  );
}

async function findKnowledgeGapById(id) {
  const rows = await query(`SELECT * FROM knowledge_gaps WHERE id = ? LIMIT 1`, [id]);
  return rows[0] || null;
}

async function saveGapDraft(gapId, { title, content }) {
  await query(
    `UPDATE knowledge_gaps
     SET ai_draft_title = ?, ai_draft_content = ?, status = IF(status = 'open', 'in_progress', status)
     WHERE id = ?`,
    [title, content, gapId]
  );
}

async function markGapResolved(gapId, { documentId, resolvedBy }, conn) {
  await conn.execute(
    `UPDATE knowledge_gaps
     SET status = 'resolved', resolved_document_id = ?, resolved_by = ?, resolved_at = NOW()
     WHERE id = ?`,
    [documentId, resolvedBy, gapId]
  );
}

module.exports = {
  listConversations,
  findConversationById,
  createConversation,
  listMessages,
  saveMessage,
  updateConversationMeta,
  upsertFeedback,
  findOrCreateKnowledgeGap,
  listKnowledgeGaps,
  findKnowledgeGapById,
  saveGapDraft,
  markGapResolved,
};
