const geminiClient = require('./geminiClient');

function buildFallbackPolicyArticle({ questionText, detectedIntent, category }) {
  const cleanQ = String(questionText || '').trim();
  const title = `Employee Guidance: ${cleanQ.replace(/[?]+$/, '').slice(0, 120)}`;
  const content = [
    `# ${title}`,
    '',
    `## 1. Purpose & Scope`,
    `This fictional demo policy article addresses employee inquiries regarding: "${cleanQ}". It applies to all full-time employees covered under AcePeople demo guidelines.`,
    '',
    `## 2. Standard Policy Guidelines`,
    `- **Eligibility & Submission**: Employees should submit requests through the AcePeople Self-Service Portal at least 3 business days in advance when applicable.`,
    `- **Approval Rules**: Standard requests within department limits are evaluated automatically by the Autonomous Workflow Engine; exceptions route to People Operations for review.`,
    `- **Documentation**: Supporting records or manager notes should be attached when requesting exceptions.`,
    '',
    `## 3. Point of Contact`,
    `For complex cases related to ${category || detectedIntent}, please open a support ticket with People Operations via AcePilot.`,
  ].join('\n');

  return {
    title,
    category: category || 'General HR',
    content,
    aiSource: 'fallback',
  };
}

async function draftArticleFromGap({ questionText, detectedIntent, category = 'General HR' }) {
  if (geminiClient.isConfigured()) {
    const prompt = [
      `An employee asked AcePilot a question that had no sufficient coverage in our fictional HR knowledge base:`,
      `Question: "${questionText}"`,
      `Detected Intent: ${detectedIntent}`,
      `Category: ${category}`,
      `Draft a clear, well-structured fictional company HR policy article (300-450 words) using Markdown headings (## 1. Overview, ## 2. Eligibility & Rules, ## 3. Request & Approval Process, ## 4. Support Contact) that directly answers this question.`,
      `Important: Keep all policies explicitly fictional (do NOT mention any real company name like AceVector; refer to "the organization" or "AcePeople Demo Org").`,
      `Return strict JSON: { "title": string, "category": string, "content": string }`,
    ].join('\n');

    const res = await geminiClient.generateJson(
      prompt,
      'You are an HR Knowledge Architect creating clear, scannable internal policy articles.'
    );

    if (res.ok && res.data?.title && res.data?.content) {
      return {
        title: String(res.data.title).slice(0, 190),
        category: String(res.data.category || category).slice(0, 75),
        content: String(res.data.content),
        aiSource: 'gemini',
      };
    }
  }

  return buildFallbackPolicyArticle({ questionText, detectedIntent, category });
}

module.exports = {
  draftArticleFromGap,
};
