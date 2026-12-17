const { AppError } = require('./errorMiddleware');

function requireFields(body, fields) {
  const missing = fields.filter((field) => {
    const val = body?.[field];
    return val === undefined || val === null || (typeof val === 'string' && val.trim() === '');
  });
  if (missing.length > 0) {
    throw new AppError(`Missing required field(s): ${missing.join(', ')}`, 400);
  }
}

function parsePositiveInt(value, fieldName = 'id') {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw new AppError(`Invalid ${fieldName}: must be a positive integer.`, 400);
  }
  return num;
}

module.exports = {
  requireFields,
  parsePositiveInt,
};
