const HttpError = require('../utils/httpError');

// Checks req[part] against a zod schema and replaces it with the cleaned value.
const validate = (schema, part = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[part] ?? {});
  if (!result.success) {
    const fields = {};
    for (const issue of result.error.issues) {
      const key = issue.path.join('.') || '_';
      if (!fields[key]) fields[key] = issue.message;
    }
    throw new HttpError(400, Object.values(fields)[0] || 'Invalid request', fields);
  }
  if (part === 'query') req.validQuery = result.data;
  else req[part] = result.data;
  next();
};

module.exports = validate;
