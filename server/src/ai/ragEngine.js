const env = require('../config/env');
const geminiClient = require('./geminiClient');
const {
  preprocessQuery,
  cosineSimilarity,
  keywordSimilarity,
} = require('./textProcessing');

function classifyIntent(queryText) {
  const q = String(queryText || '').toLowerCase();
  if (/(leave|pto|vacation|sick|casual|parental|maternity|paternity|holiday|sabbatical)/.test(q)) {
    return 'leave_inquiry';
  }
  if (/(reimburse|expense|receipt|claim|travel|flight|hotel|stipend|meal)/.test(q)) {
    return 'reimbursement';
  }
  if (/(vpn|laptop|macbook|password|mfa|sso|software|license|it |access|wifi|hardware)/.test(q)) {
    return 'it_support';
  }
  if (/(salary|payroll|payslip|tax|bonus|insurance|medical|dental|benefit)/.test(q)) {
    return 'payroll_benefits';
  }
  if (/(skill|career|promotion|growth|roadmap|learning|mentor|appraisal|review)/.test(q)) {
    return 'career_growth';
  }
  if (/(policy|conduct|remote|wfh|hybrid|relocation|bereavement|guideline|compliance)/.test(q)) {
    return 'policy_question';
  }
  return 'general_hr';
}

function estimateConfidence(selectedChunks, responseMode) {
  if (!selectedChunks || selectedChunks.length === 0) return 0.18;
  const top = selectedChunks[0].similarity;
  const second = selectedChunks[1]?.similarity || 0;
  const marginBonus = Math.min(0.08, (top - second) * 0.25);
  const modeAdjustment = responseMode === 'gemini' ? 0.04 : -0.04;
  const raw = Math.max(0.15, Math.min(0.97, top + marginBonus + modeAdjustment));
  return Number(raw.toFixed(4));
}

function buildFallbackGroundedAnswer(question, selectedChunks, insufficientEvidence) {
  if (insufficientEvidence || selectedChunks.length === 0) {
    return (
      `I could not find sufficient verified HR policy guidance for "${question}" in the published AcePeople knowledge base. ` +
      `To avoid guessing, I have logged this as a **Knowledge Gap** for the HR Operations team so they can publish an official policy article. ` +
      `In the meantime, you can submit an HR support ticket if this is time-sensitive.`
    );
  }

  const lines = [
    `Based on our published policy records (Fallback Extractive Mode — Gemini API unavailable/unconfigured):`,
    '',
  ];

  selectedChunks.slice(0, 3).forEach((chunk, idx) => {
    const snippet = chunk.content.length > 340 ? `${chunk.content.slice(0, 340).trim()}...` : chunk.content;
    lines.push(`**[S${idx + 1}] ${chunk.document_title} — ${chunk.section_heading}**`);
    lines.push(snippet);
    lines.push('');
  });

  lines.push(`_Cited from ${selectedChunks.length} policy excerpt(s). Check the RAG Trace panel for exact similarity scores and context._`);
  return lines.join('\n');
}

async function runRagPipeline({ question, publishedChunks, conversationHistory = [] }) {
  const totalStart = Date.now();
  const retrievalStart = Date.now();

  const queryInfo = preprocessQuery(question);
  const detectedIntent = classifyIntent(question);

  const hasEmbeddedChunks = publishedChunks.some(
    (c) => c.embedding_status === 'embedded' && c.parsedEmbedding
  );

  let queryEmbedding = null;
  let embeddingFallbackReason = null;
  let embeddingModelUsed = null;

  if (hasEmbeddedChunks && geminiClient.isConfigured()) {
    const embedResult = await geminiClient.embedText(queryInfo.normalized);
    if (embedResult.ok) {
      queryEmbedding = embedResult.embedding;
      embeddingModelUsed = embedResult.model;
    } else {
      embeddingFallbackReason = embedResult.error;
    }
  } else if (!geminiClient.isConfigured()) {
    embeddingFallbackReason = 'GEMINI_API_KEY not configured; using keyword + synonym retrieval.';
  } else {
    embeddingFallbackReason = 'No published chunks have vector embeddings; using keyword + synonym retrieval.';
  }

  let usedVector = false;
  let usedKeyword = false;

  const scoredChunks = publishedChunks.map((chunk) => {
    const kwScore = keywordSimilarity(queryInfo, chunk);
    let vecScore = null;
    let combined = kwScore;
    let method = 'keyword_fallback';

    if (queryEmbedding && Array.isArray(chunk.parsedEmbedding) && chunk.parsedEmbedding.length === queryEmbedding.length) {
      vecScore = Number(Math.max(0, cosineSimilarity(queryEmbedding, chunk.parsedEmbedding)).toFixed(4));
      combined = Number((vecScore * 0.72 + kwScore * 0.28).toFixed(4));
      method = 'embedding+keyword';
      usedVector = true;
    } else {
      usedKeyword = true;
    }

    return {
      ...chunk,
      similarity: combined,
      vectorScore: vecScore,
      keywordScore: kwScore,
      retrievalMethod: method,
    };
  });

  scoredChunks.sort((a, b) => b.similarity - a.similarity);
  const topChunks = scoredChunks.slice(0, env.rag.topK);
  let selectedChunks = topChunks.filter((c) => c.similarity >= env.rag.minSimilarity);

  const topChunk = topChunks[0];
  const topSimilarity = topChunk?.similarity || 0;
  // For embedding-backed retrieval, require either strong semantic alignment (>=0.70) or keyword overlap (>=0.28)
  const weakHybridMatch = Boolean(
    topChunk &&
      topChunk.vectorScore !== null &&
      topChunk.vectorScore < 0.70 &&
      topChunk.keywordScore < 0.28
  );
  let insufficientEvidence = selectedChunks.length === 0 || topSimilarity < env.rag.minSimilarity || weakHybridMatch;

  let retrievalMode = 'keyword_fallback';
  if (usedVector && usedKeyword) retrievalMode = 'hybrid';
  else if (usedVector) retrievalMode = 'embedding';
  if (publishedChunks.length === 0) retrievalMode = 'none';

  const retrievalMs = Date.now() - retrievalStart;

  const docMap = new Map();
  for (const ch of topChunks) {
    if (!docMap.has(ch.document_id)) {
      docMap.set(ch.document_id, {
        documentId: ch.document_id,
        title: ch.document_title,
        category: ch.document_category,
        topSimilarity: ch.similarity,
      });
    }
  }

  const generationStart = Date.now();
  let answer = '';
  let responseMode = 'fallback';
  let generationModel = null;
  let generationFallbackReason = null;

  if (insufficientEvidence) {
    if (geminiClient.isConfigured()) {
      const gapPrompt = [
        `An employee asked: "${question}"`,
        `Our HR Knowledge Base retrieval returned low similarity (top score: ${topSimilarity.toFixed(2)}, threshold: ${env.rag.minSimilarity}).`,
        `Do NOT invent any company policy. Politely explain in 2-3 sentences that no published policy currently covers this specific question, state that a Knowledge Gap has been logged for HR Operations to review and publish guidance, and suggest creating a support ticket if urgent.`,
      ].join('\n');
      const genRes = await geminiClient.generateText(
        gapPrompt,
        'You are AcePilot, a strictly grounded HR helpdesk assistant. Never fabricate policies.'
      );
      if (genRes.ok) {
        answer = genRes.text;
        responseMode = 'gemini';
        generationModel = genRes.model;
      } else {
        generationFallbackReason = genRes.error;
        answer = buildFallbackGroundedAnswer(question, [], true);
      }
    } else {
      generationFallbackReason = 'GEMINI_API_KEY not configured.';
      answer = buildFallbackGroundedAnswer(question, [], true);
    }
  } else {
    const contextBlocks = selectedChunks
      .map(
        (c, i) =>
          `[S${i + 1}] Document: "${c.document_title}" (${c.document_category}) | Section: "${c.section_heading}" | Similarity: ${c.similarity}\n${c.content}`
      )
      .join('\n\n---\n\n');

    const historyText = conversationHistory
      .slice(-4)
      .map((m) => `${m.sender.toUpperCase()}: ${m.content}`)
      .join('\n');

      const prompt = [
      historyText ? `Recent Conversation:\n${historyText}\n` : '',
      `Employee Question: ${question}`,
      `Detected Intent: ${detectedIntent}`,
      `\nVerified Policy Context:\n${contextBlocks}`,
      `\nInstructions:`,
      `- Check whether the Verified Policy Context actually answers the Employee Question's specific subject (for example, if they ask about sabbatical, pet bereavement, or relocation allowance, and none of the excerpts mention that specific benefit, do NOT guess or substitute unrelated policies).`,
      `- If the excerpts do NOT cover the specific topic asked, reply ONLY with the exact token: [[INSUFFICIENT_EVIDENCE]]`,
      `- Otherwise, answer clearly, concisely, and accurately using ONLY the Verified Policy Context above, citing sources like [S1], [S2].`,
      `- Use clean bullet points where helpful.`,
    ].join('\n');

    const genRes = await geminiClient.generateText(
      prompt,
      'You are AcePilot, the AI employee helpdesk copilot for a fictional company using AcePeople AI. Always ground answers strictly in the provided excerpts, cite [S1], [S2], etc., or output [[INSUFFICIENT_EVIDENCE]] if the specific topic is absent.'
    );

    if (genRes.ok) {
      if (genRes.text.includes('[[INSUFFICIENT_EVIDENCE]]')) {
        insufficientEvidence = true;
        selectedChunks = [];
        responseMode = 'gemini';
        generationModel = genRes.model;
        answer =
          `I searched the published AcePeople knowledge base, and none of the current HR policies cover "${question}". ` +
          `To ensure accuracy without guessing, I have automatically logged this as a **Knowledge Gap** for the HR Operations team to draft and publish official guidance.`;
      } else {
        answer = genRes.text;
        responseMode = 'gemini';
        generationModel = genRes.model;
      }
    } else {
      generationFallbackReason = genRes.error;
      answer = buildFallbackGroundedAnswer(question, selectedChunks, false);
    }
  }

  const generationMs = Date.now() - generationStart;
  const totalMs = Date.now() - totalStart;
  const confidence = estimateConfidence(selectedChunks, responseMode);

  const citations = selectedChunks.map((c, idx) => ({
    label: `S${idx + 1}`,
    chunkId: c.id,
    documentId: c.document_id,
    documentTitle: c.document_title,
    category: c.document_category,
    sectionHeading: c.section_heading,
    similarity: c.similarity,
    excerpt: c.content.length > 260 ? `${c.content.slice(0, 260).trim()}...` : c.content,
  }));

  const ragTrace = {
    preprocessing: {
      originalQuery: queryInfo.original,
      normalizedQuery: queryInfo.normalized,
      tokens: queryInfo.tokens,
      expandedTerms: queryInfo.expandedTerms,
      synonymsApplied: queryInfo.synonymsApplied,
      detectedIntent,
    },
    retrieval: {
      mode: retrievalMode,
      embeddingModel: embeddingModelUsed,
      fallbackReason: embeddingFallbackReason,
      totalPublishedChunks: publishedChunks.length,
      minSimilarityThreshold: env.rag.minSimilarity,
      topK: env.rag.topK,
    },
    retrievedDocuments: Array.from(docMap.values()),
    retrievedChunks: topChunks.map((c) => ({
      chunkId: c.id,
      documentId: c.document_id,
      documentTitle: c.document_title,
      sectionHeading: c.section_heading,
      similarity: c.similarity,
      vectorScore: c.vectorScore,
      keywordScore: c.keywordScore,
      retrievalMethod: c.retrievalMethod,
      selected: c.similarity >= env.rag.minSimilarity,
      excerpt: c.content.length > 220 ? `${c.content.slice(0, 220).trim()}...` : c.content,
    })),
    selectedContextCount: selectedChunks.length,
    generation: {
      mode: responseMode,
      model: generationModel,
      fallbackReason: generationFallbackReason,
      groundedInPolicy: !insufficientEvidence,
    },
    latency: {
      retrievalMs,
      generationMs,
      totalMs,
    },
    knowledgeGapTriggered: insufficientEvidence,
  };

  return {
    answer,
    intent: detectedIntent,
    confidence,
    responseMode,
    retrievalMode,
    citations,
    ragTrace,
    latencyMs: totalMs,
    knowledgeGapTriggered: insufficientEvidence,
    topSimilarity,
  };
}

module.exports = {
  runRagPipeline,
  classifyIntent,
};
