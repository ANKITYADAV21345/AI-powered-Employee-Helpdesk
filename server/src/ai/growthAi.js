const geminiClient = require('./geminiClient');

function buildFallbackExplanation({ employeeName, targetRole, coverageScore, matched, partial, missing }) {
  const topStrengths = matched.slice(0, 3).map((s) => s.skillName).join(', ') || 'foundational competencies';
  const focusAreas = [...missing, ...partial].slice(0, 4).map((s) => s.skillName).join(', ') || 'none';

  return (
    `Deterministic Career Evaluation (Fallback Mode): ${employeeName} currently meets ${coverageScore}% of the weighted competency bar for ${targetRole.title}. ` +
    `Key existing strengths include ${topStrengths}. ` +
    `To bridge the remaining gap, prioritize structured milestones in ${focusAreas} over the upcoming quarter.`
  );
}

async function generateGrowthGuidance({ employeeName, currentJobTitle, targetRole, coverageScore, matched, partial, missing }) {
  if (geminiClient.isConfigured()) {
    const prompt = [
      `Employee: ${employeeName} (Current Role: ${currentJobTitle})`,
      `Target Internal Role: ${targetRole.title} (${targetRole.level})`,
      `Deterministic Weighted Skill Coverage: ${coverageScore}%`,
      `Matched Skills: ${JSON.stringify(matched.map((m) => `${m.skillName} (lvl ${m.currentLevel}/${m.requiredLevel})`))}`,
      `Partial Gaps (needs higher proficiency): ${JSON.stringify(partial.map((p) => `${p.skillName} (lvl ${p.currentLevel}/${p.requiredLevel})`))}`,
      `Missing Competencies: ${JSON.stringify(missing.map((m) => `${m.skillName} (req lvl ${m.requiredLevel})`))}`,
      `Write a concise, practical internal career coaching note (3-4 sentences) explaining their readiness and recommending the order to tackle missing/partial competencies.`,
    ].join('\n');

    const res = await geminiClient.generateText(
      prompt,
      'You are an internal People Development & Career Coach. Be encouraging, specific, and grounded strictly in the deterministic gap scores provided.'
    );

    if (res.ok) {
      return {
        explanation: res.text,
        aiSource: 'gemini',
      };
    }
  }

  return {
    explanation: buildFallbackExplanation({ employeeName, targetRole, coverageScore, matched, partial, missing }),
    aiSource: 'fallback',
  };
}

module.exports = {
  generateGrowthGuidance,
};
