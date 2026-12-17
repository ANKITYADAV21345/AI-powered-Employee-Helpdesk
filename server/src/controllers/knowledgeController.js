const knowledgeService = require('../services/knowledgeService');
const { requireFields, parsePositiveInt } = require('../middleware/validateMiddleware');

async function listDocuments(req, res, next) {
  try {
    const publishedOnly = req.user.role !== 'hr_admin' || req.query.publishedOnly === 'true';
    const documents = await knowledgeService.listDocuments({ publishedOnly });
    res.json({ documents });
  } catch (err) {
    next(err);
  }
}

async function getDocument(req, res, next) {
  try {
    const documentId = parsePositiveInt(req.params.id, 'documentId');
    const data = await knowledgeService.getDocumentWithChunks(documentId);
    if (req.user.role !== 'hr_admin' && data.document.status !== 'published') {
      return res.status(403).json({ error: 'Document is not published.' });
    }
    res.json(data);
  } catch (err) {
    next(err);
  }
}

async function uploadPdf(req, res, next) {
  try {
    requireFields(req.body, ['title', 'category']);
    const data = await knowledgeService.ingestPdfDocument({
      file: req.file,
      title: req.body.title,
      category: req.body.category,
      publishImmediately: req.body.publishImmediately !== 'false',
      actor: req.user,
    });
    res.status(201).json(data);
  } catch (err) {
    next(err);
  }
}

async function createArticle(req, res, next) {
  try {
    requireFields(req.body, ['title', 'category', 'content']);
    const data = await knowledgeService.ingestTextArticle({
      title: req.body.title,
      category: req.body.category,
      content: req.body.content,
      sourceType: 'manual',
      publishImmediately: req.body.publishImmediately !== false,
      actor: req.user,
    });
    res.status(201).json(data);
  } catch (err) {
    next(err);
  }
}

async function updateStatus(req, res, next) {
  try {
    const documentId = parsePositiveInt(req.params.id, 'documentId');
    requireFields(req.body, ['status']);
    const data = await knowledgeService.setDocumentStatus({
      documentId,
      status: req.body.status,
      actor: req.user,
    });
    res.json(data);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listDocuments,
  getDocument,
  uploadPdf,
  createArticle,
  updateStatus,
};
