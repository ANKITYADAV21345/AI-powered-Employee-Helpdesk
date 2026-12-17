const STOPWORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'should',
  'could', 'can', 'may', 'might', 'must', 'shall', 'of', 'in', 'on',
  'at', 'to', 'for', 'with', 'by', 'from', 'about', 'as', 'into', 'like',
  'through', 'after', 'over', 'between', 'out', 'against', 'during', 'without',
  'before', 'under', 'around', 'among', 'and', 'or', 'but', 'if', 'then',
  'else', 'when', 'where', 'why', 'how', 'all', 'any', 'both', 'each',
  'few', 'more', 'most', 'other', 'some', 'such', 'no', 'nor', 'not',
  'only', 'own', 'same', 'so', 'than', 'too', 'very', 'just', 'what',
  'which', 'who', 'whom', 'this', 'that', 'these', 'those', 'i', 'me',
  'my', 'we', 'our', 'you', 'your', 'he', 'she', 'it', 'they', 'them',
  'please', 'tell', 'explain', 'know', 'policy', 'company', 'fictional', 'demo', 'acepeople', 'org',
]);

const SYNONYM_MAP = {
  pto: ['leave', 'vacation', 'annual', 'time off', 'holiday'],
  leave: ['pto', 'time off', 'absence', 'vacation', 'sick', 'casual', 'parental'],
  vacation: ['annual', 'leave', 'pto', 'holiday'],
  wfh: ['remote', 'hybrid', 'work from home', 'telecommute'],
  remote: ['wfh', 'hybrid', 'work from home', 'telework'],
  hybrid: ['remote', 'wfh', 'office', 'onsite'],
  reimburse: ['reimbursement', 'expense', 'claim', 'receipt', 'refund'],
  reimbursement: ['expense', 'claim', 'receipt', 'reimburse', 'stipend'],
  expense: ['reimbursement', 'claim', 'receipt', 'travel', 'meal'],
  laptop: ['hardware', 'device', 'equipment', 'macbook', 'provisioning', 'it'],
  vpn: ['network', 'security', 'access', 'remote access', 'sso'],
  password: ['login', 'sso', 'mfa', 'credentials', 'reset', 'access'],
  salary: ['payroll', 'compensation', 'paycheck', 'payday', 'payslip', 'tax'],
  payroll: ['salary', 'payslip', 'payday', 'compensation', 'deduction'],
  insurance: ['medical', 'health', 'benefits', 'coverage', 'dental'],
  benefits: ['insurance', 'health', 'wellness', 'stipend', 'perk'],
  learning: ['training', 'upskilling', 'course', 'certification', 'growth', 'l&d'],
  promotion: ['career', 'growth', 'appraisal', 'review', 'role', 'band'],
  sabbatical: ['extended leave', 'unpaid leave', 'tenure', 'break'],
  bereavement: ['compassionate', 'family emergency', 'grief', 'leave'],
  maternity: ['parental', 'paternity', 'childcare', 'family leave'],
  paternity: ['parental', 'maternity', 'childcare', 'family leave'],
  relocation: ['moving', 'transfer', 'housing', 'travel allowance'],
};

function cleanExtractedText(rawText) {
  if (!rawText) return '';
  return String(rawText)
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/^\s*Page\s+\d+(\s+of\s+\d+)?\s*$/gim, '')
    .replace(/\n{3,}/g, '\n\n')
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .trim();
}

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

function extractTopKeywords(text, limit = 12) {
  const tokens = tokenize(text);
  const counts = new Map();
  for (const tok of tokens) {
    counts.set(tok, (counts.get(tok) || 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word]) => word);
}

function isLikelyHeading(line) {
  if (!line || line.length > 90) return false;
  if (/^#{1,4}\s+/.test(line)) return true;
  if (/^\d+(\.\d+)*\s+[A-Z]/.test(line)) return true;
  if (/^[A-Z][A-Za-z0-9\s&/-]{2,60}:$/.test(line)) return true;
  return false;
}

function chunkDocumentText(cleanedText, options = {}) {
  const maxChars = options.maxChars || 750;
  const overlapChars = options.overlapChars || 120;
  const paragraphs = String(cleanedText || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks = [];
  let currentHeading = 'Overview';
  let buffer = '';

  const pushChunk = (text) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    chunks.push({
      chunkIndex: chunks.length,
      sectionHeading: currentHeading,
      content: trimmed,
      keywords: extractTopKeywords(`${currentHeading} ${trimmed}`),
      charCount: trimmed.length,
      tokenEstimate: Math.max(1, Math.round(trimmed.length / 4)),
    });
  };

  for (const para of paragraphs) {
    const lines = para.split('\n');
    if (lines.length === 1 && isLikelyHeading(lines[0])) {
      if (buffer.trim()) {
        pushChunk(buffer);
        buffer = '';
      }
      currentHeading = lines[0].replace(/^#{1,4}\s+/, '').replace(/:$/, '').trim();
      continue;
    }

    if (isLikelyHeading(lines[0])) {
      if (buffer.trim()) {
        pushChunk(buffer);
        buffer = '';
      }
      currentHeading = lines[0].replace(/^#{1,4}\s+/, '').replace(/:$/, '').trim();
    }

    if (para.length > maxChars) {
      if (buffer.trim()) {
        pushChunk(buffer);
        buffer = '';
      }
      // Split overly long paragraph by sentences
      const sentences = para.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [para];
      let slice = '';
      for (const sentence of sentences) {
        if ((slice + ' ' + sentence).trim().length > maxChars && slice.trim()) {
          pushChunk(slice);
          const overlap = slice.slice(-overlapChars).trim();
          slice = overlap ? `${overlap} ${sentence}` : sentence;
        } else {
          slice = slice ? `${slice} ${sentence}` : sentence;
        }
      }
      if (slice.trim()) {
        pushChunk(slice);
      }
      continue;
    }

    if ((buffer + '\n\n' + para).trim().length > maxChars && buffer.trim()) {
      pushChunk(buffer);
      const overlap = buffer.slice(-overlapChars).trim();
      buffer = overlap ? `${overlap}\n\n${para}` : para;
    } else {
      buffer = buffer ? `${buffer}\n\n${para}` : para;
    }
  }

  if (buffer.trim()) {
    pushChunk(buffer);
  }

  return chunks;
}

function preprocessQuery(queryText) {
  const normalized = String(queryText || '')
    .trim()
    .replace(/\s+/g, ' ');
  const tokens = tokenize(normalized);
  const expandedSet = new Set(tokens);
  const synonymsApplied = [];

  for (const tok of tokens) {
    if (SYNONYM_MAP[tok]) {
      for (const syn of SYNONYM_MAP[tok]) {
        synonymsApplied.push(`${tok}->${syn}`);
        for (const synTok of tokenize(syn)) {
          expandedSet.add(synTok);
        }
      }
    }
  }

  return {
    original: String(queryText || ''),
    normalized,
    tokens,
    expandedTerms: Array.from(expandedSet),
    synonymsApplied: Array.from(new Set(synonymsApplied)),
  };
}

function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length === 0 || vecA.length !== vecB.length) {
    return 0;
  }
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < vecA.length; i += 1) {
    const a = Number(vecA[i]) || 0;
    const b = Number(vecB[i]) || 0;
    dot += a * b;
    magA += a * a;
    magB += b * b;
  }
  if (magA === 0 || magB === 0) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

function keywordSimilarity(queryInfo, chunk) {
  const contentLower = `${chunk.section_heading || ''} ${chunk.content || ''} ${chunk.document_title || ''}`.toLowerCase();
  const contentTokens = new Set(tokenize(contentLower));
  const chunkKeywords = new Set(
    Array.isArray(chunk.keywords)
      ? chunk.keywords.map((k) => String(k).toLowerCase())
      : []
  );

  if (queryInfo.tokens.length === 0) return 0;

  let exactMatches = 0;
  let headingOrKeywordBonus = 0;
  const headingLower = String(chunk.section_heading || '').toLowerCase();
  const titleLower = String(chunk.document_title || '').toLowerCase();

  for (const tok of queryInfo.tokens) {
    if (contentTokens.has(tok) || contentLower.includes(tok)) {
      exactMatches += 1;
    }
    if (headingLower.includes(tok) || titleLower.includes(tok) || chunkKeywords.has(tok)) {
      headingOrKeywordBonus += 0.35;
    }
  }

  let synonymMatches = 0;
  const extraTerms = queryInfo.expandedTerms.filter((t) => !queryInfo.tokens.includes(t));
  for (const term of extraTerms) {
    if (contentTokens.has(term) || contentLower.includes(term)) {
      synonymMatches += 1;
    }
  }

  // Exact match coverage is weighted heavily; synonyms add controlled boost
  const baseRecall = exactMatches / queryInfo.tokens.length;
  const synRecall = extraTerms.length > 0 ? (synonymMatches / extraTerms.length) * 0.35 : 0;
  const bonus = Math.min(0.25, headingOrKeywordBonus / Math.max(1, queryInfo.tokens.length));

  const score = Math.min(0.98, baseRecall * 0.72 + synRecall + bonus);
  return Number(score.toFixed(4));
}

module.exports = {
  cleanExtractedText,
  chunkDocumentText,
  extractTopKeywords,
  preprocessQuery,
  cosineSimilarity,
  keywordSimilarity,
};
