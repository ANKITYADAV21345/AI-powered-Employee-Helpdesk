const knowledgeGapService = require('../services/knowledgeGapService');
const { requireFields, parsePositiveInt } = require('../middleware/validateMiddleware');

async function listGaps(req, res, next) {
  try {
    const gaps = await knowledgeGapService.listKnowledgeGaps();
    res.json({ gaps });
  } catch (err) {
    next(err);
  }
}

async function draftArticle(req, res, next) {
  try {
    const gapId = parsePositiveInt(req.params.id, 'gapId');
    const draft = await knowledgeGapService.generateDraftForGap({
      gapId,
      category: req.body?.category || 'General HR',
      actor: req.user,
    });
    res.json(draft);
  } catch (err) {
    next(err);
  }
}

async function resolveGap(req, res, next) {
  try {
    const gapId = parsePositiveInt(req.params.id, 'gapId');
    requireFields(req.body, ['title', 'content']);
    const result = await knowledgeGapService.publishGapResolution({
      gapId,
      title: req.body.title,
      category: req.body.category || 'General HR',
      content: req.body.content,
      actor: req.user,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listGaps,
  draftArticle,
  resolveGap,
};
