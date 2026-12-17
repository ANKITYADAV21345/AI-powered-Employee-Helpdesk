const workflowService = require('../services/workflowService');
const { requireFields, parsePositiveInt } = require('../middleware/validateMiddleware');

async function submitWorkflow(req, res, next) {
  try {
    requireFields(req.body, ['workflowType', 'payload']);
    const data = await workflowService.submitWorkflow({
      user: req.user,
      workflowType: req.body.workflowType,
      payload: req.body.payload,
    });
    res.status(201).json(data);
  } catch (err) {
    next(err);
  }
}

async function listWorkflows(req, res, next) {
  try {
    const workflows = await workflowService.listWorkflows({
      user: req.user,
      workflowType: req.query.workflowType,
      status: req.query.status,
    });
    res.json({ workflows });
  } catch (err) {
    next(err);
  }
}

async function decideWorkflow(req, res, next) {
  try {
    const workflowId = parsePositiveInt(req.params.id, 'workflowId');
    requireFields(req.body, ['decision']);
    const workflow = await workflowService.decideWorkflow({
      workflowId,
      decision: req.body.decision,
      reviewNotes: req.body.reviewNotes,
      actor: req.user,
    });
    res.json({ workflow });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  submitWorkflow,
  listWorkflows,
  decideWorkflow,
};
