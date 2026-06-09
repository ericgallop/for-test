/**
 * validate.js — Declarative request body/query validation middleware.
 */

const { ApiError } = require('./errorHandler');

const VALIDATORS = {
  string: (v) => typeof v === 'string',
  number: (v) => typeof v === 'number' && !Number.isNaN(v),
  integer: (v) => Number.isInteger(v),
  boolean: (v) => typeof v === 'boolean',
  array: (v) => Array.isArray(v),
  object: (v) => v !== null && typeof v === 'object' && !Array.isArray(v),
};

/**
 * Validate one value against a rule descriptor.
 * Rule: { type, required, min, max, minLength, maxLength, enum, pattern }
 */
function checkRule(value, rule, field) {
  const errors = [];

  if (value === undefined || value === null || value === '') {
    if (rule.required) {
      errors.push(`${field} is required`);
    }
    return errors;
  }

  if (rule.type && VALIDATORS[rule.type] && !VALIDATORS[rule.type](value)) {
    errors.push(`${field} must be a ${rule.type}`);
    return errors;
  }

  if (rule.minLength !== undefined && String(value).length < rule.minLength) {
    errors.push(`${field} must be at least ${rule.minLength} characters`);
  }
  if (rule.maxLength !== undefined && String(value).length > rule.maxLength) {
    errors.push(`${field} must be at most ${rule.maxLength} characters`);
  }
  if (rule.min !== undefined && value < rule.min) {
    errors.push(`${field} must be >= ${rule.min}`);
  }
  if (rule.max !== undefined && value > rule.max) {
    errors.push(`${field} must be <= ${rule.max}`);
  }
  if (rule.enum && !rule.enum.includes(value)) {
    errors.push(`${field} must be one of: ${rule.enum.join(', ')}`);
  }
  if (rule.pattern && !rule.pattern.test(String(value))) {
    errors.push(`${field} has an invalid format`);
  }

  return errors;
}

/**
 * Build middleware that validates req.body against a schema object.
 * Schema example:
 *   { username: { type: 'string', required: true, minLength: 3 } }
 */
function validateBody(schema) {
  return function validator(req, res, next) {
    const errors = [];
    const body = req.body || {};
    for (const [field, rule] of Object.entries(schema)) {
      errors.push(...checkRule(body[field], rule, field));
    }
    if (errors.length > 0) {
      return next(new ApiError(400, 'Validation failed', errors));
    }
    return next();
  };
}

/**
 * Same as validateBody but for query string parameters (all strings).
 */
function validateQuery(schema) {
  return function validator(req, res, next) {
    const errors = [];
    for (const [field, rule] of Object.entries(schema)) {
      let value = req.query[field];
      if (value !== undefined && (rule.type === 'number' || rule.type === 'integer')) {
        const parsed = Number(value);
        if (!Number.isNaN(parsed)) {
          value = parsed;
          req.query[field] = parsed;
        }
      }
      errors.push(...checkRule(value, rule, field));
    }
    if (errors.length > 0) {
      return next(new ApiError(400, 'Validation failed', errors));
    }
    return next();
  };
}

module.exports = { validateBody, validateQuery, checkRule };
