const copilotService = require('../services/copilotService');
const { requireFields, parsePositiveInt } = require('../middleware/validateMiddleware');

async function listConversations(req, res, next) {
  try {
    const conversations = await copilotService.listUserConversations(req.user.id);
    res.json({ conversations });
  } catch (err) {
    next(err);
  }
}

async function getConversation(req, res, next) {
  try {
    const conversationId = parsePositiveInt(req.params.id, 'conversationId');
    const data = await copilotService.getConversationMessages(conversationId, req.user.id);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

async function ask(req, res, next) {
  try {
    requireFields(req.body, ['question']);
    const data = await copilotService.askCopilot({
      user: req.user,
      conversationId: req.body.conversationId || null,
      question: req.body.question,
    });
    res.status(201).json(data);
  } catch (err) {
    next(err);
  }
}

async function feedback(req, res, next) {
  try {
    const messageId = parsePositiveInt(req.params.messageId, 'messageId');
    requireFields(req.body, ['rating']);
    const result = await copilotService.submitFeedback({
      messageId,
      user: req.user,
      rating: req.body.rating,
      comment: req.body.comment,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listConversations,
  getConversation,
  ask,
  feedback,
};
