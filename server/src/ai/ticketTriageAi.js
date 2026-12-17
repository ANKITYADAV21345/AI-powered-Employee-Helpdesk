const geminiClient = require('./geminiClient');

const VALID_CATEGORIES = [
  'IT & Access',
  'Leave & Attendance',
  'Payroll & Benefits',
  'Workplace & Facilities',
  'Hardware & Equipment',
  'Policy & Compliance',
  'Career & Learning',
];

const VALID_PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const VALID_SENTIMENTS = ['positive', 'neutral', 'frustrated', 'urgent'];

function deterministicTriage({ subject, description }) {
  const text = `${subject} ${description}`.toLowerCase();

  let category = 'Policy & Compliance';
  let departmentName = 'People Operations';

  if (/(vpn|password|sso|mfa|login|access|okt|github|email|account|locked|network)/.test(text)) {
    category = 'IT & Access';
    departmentName = 'IT Operations';
  } else if (/(laptop|macbook|monitor|keyboard|mouse|headset|hardware|dock|charger|broken screen)/.test(text)) {
    category = 'Hardware & Equipment';
    departmentName = 'IT Operations';
  } else if (/(leave|pto|vacation|sick|parental|attendance|time off|holiday)/.test(text)) {
    category = 'Leave & Attendance';
    departmentName = 'People Operations';
  } else if (/(salary|payroll|payslip|tax|reimburse|expense|insurance|medical|pf|deduction)/.test(text)) {
    category = 'Payroll & Benefits';
    departmentName = 'Finance & Payroll';
  } else if (/(desk|badge|office|parking|cafeteria|ergonomic|chair|ac |room)/.test(text)) {
    category = 'Workplace & Facilities';
    departmentName = 'Workplace Ops';
  } else if (/(skill|course|training|mentor|career|growth|certification|learning)/.test(text)) {
    category = 'Career & Learning';
    departmentName = 'Learning & Development';
  }

  let priority = 'medium';
  if (/(urgent|critical|blocked|cannot work|locked out|production|down|immediately|asap|payroll missing)/.test(text)) {
    priority = 'urgent';
  } else if (/(broken|failing|deadline|tomorrow|error|not working|overdue|delay)/.test(text)) {
    priority = 'high';
  } else if (/(question|curious|whenever|info|general|update|clarify)/.test(text)) {
    priority = 'low';
  }

  let sentiment = 'neutral';
  if (/(urgent|asap|immediately|blocked|emergency|critical)/.test(text)) {
    sentiment = 'urgent';
  } else if (/(frustrated|annoyed|still waiting|unacceptable|again|broken|terrible|disappointed|delay)/.test(text)) {
    sentiment = 'frustrated';
  } else if (/(thank|thanks|appreciate|great|happy|excited)/.test(text)) {
    sentiment = 'positive';
  }

  const summary = `${subject.trim()} — Routed to ${departmentName} (${priority} priority, ${sentiment} tone).`.slice(0, 480);

  const resolutionMap = {
    'IT & Access': 'Verify employee identity & SSO provisioning status, reset MFA/VPN token if needed, and confirm access within SLA.',
    'Hardware & Equipment': 'Inspect asset inventory record, run remote diagnostics or issue replacement hardware loaner.',
    'Leave & Attendance': 'Review employee leave balance and calendar overlap, then update HRIS leave record or clarify policy rules.',
    'Payroll & Benefits': 'Cross-check current payroll cycle ledger, tax/benefit deductions, and issue adjustment statement if discrepancy is confirmed.',
    'Workplace & Facilities': 'Assign facilities coordinator to check badge/workspace ticket and confirm resolution timeline.',
    'Career & Learning': 'Review MyGrowth target role milestones and approve relevant L&D stipend or mentorship pairing.',
    'Policy & Compliance': 'Provide verified policy citation from published AcePeople knowledge base and log clarification if needed.',
  };

  return {
    category,
    priority,
    sentiment,
    departmentName,
    summary,
    suggestedResolution: resolutionMap[category],
    confidence: 0.76,
    aiSource: 'fallback',
    fallbackReason: geminiClient.isConfigured() ? 'Gemini response fallback activated' : 'GEMINI_API_KEY not configured',
  };
}

async function triageTicket({ subject, description, departments }) {
  const deptNames = departments.map((d) => d.name);

  if (geminiClient.isConfigured()) {
    const prompt = [
      `Analyze this internal employee helpdesk ticket and return strict JSON.`,
      `Ticket Subject: ${subject}`,
      `Ticket Description: ${description}`,
      `Allowed Categories: ${JSON.stringify(VALID_CATEGORIES)}`,
      `Allowed Priorities: ${JSON.stringify(VALID_PRIORITIES)}`,
      `Allowed Sentiments: ${JSON.stringify(VALID_SENTIMENTS)}`,
      `Allowed Departments: ${JSON.stringify(deptNames)}`,
      `Return JSON with keys:`,
      `{ "category": string, "priority": string, "sentiment": string, "departmentName": string, "summary": string, "suggestedResolution": string, "confidence": number }`,
    ].join('\n');

    const res = await geminiClient.generateJson(
      prompt,
      'You are an enterprise IT & HR ticket triage engine. Output valid JSON matching the exact allowed enums.'
    );

    if (res.ok && res.data) {
      const d = res.data;
      const fallback = deterministicTriage({ subject, description });
      const category = VALID_CATEGORIES.includes(d.category) ? d.category : fallback.category;
      const priority = VALID_PRIORITIES.includes(d.priority) ? d.priority : fallback.priority;
      const sentiment = VALID_SENTIMENTS.includes(d.sentiment) ? d.sentiment : fallback.sentiment;
      const departmentName = deptNames.includes(d.departmentName) ? d.departmentName : fallback.departmentName;

      return {
        category,
        priority,
        sentiment,
        departmentName,
        summary: String(d.summary || fallback.summary).slice(0, 480),
        suggestedResolution: String(d.suggestedResolution || fallback.suggestedResolution),
        confidence: Math.max(0.5, Math.min(0.98, Number(d.confidence) || 0.86)),
        aiSource: 'gemini',
        fallbackReason: null,
      };
    }
  }

  return deterministicTriage({ subject, description });
}

module.exports = {
  triageTicket,
  VALID_CATEGORIES,
  VALID_PRIORITIES,
  VALID_SENTIMENTS,
};
