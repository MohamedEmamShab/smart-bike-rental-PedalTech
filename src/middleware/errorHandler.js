const HttpError = require('../utils/httpError');

// PostgreSQL error codes we turn into client errors instead of 500s.
const PG_ERRORS = {
  '23505': [409, 'Resource already exists'],          // unique_violation (e.g. a second active rental)
  '23503': [409, 'Referenced resource does not exist'], // foreign_key_violation
  '23514': [400, 'Value breaks a database rule'],      // check_violation
  '23502': [400, 'A required value is missing'],       // not_null_violation
  '22P02': [400, 'Invalid input syntax'],              // invalid_text_representation
  '22007': [400, 'Invalid date or time'],              // invalid_datetime_format
  '22008': [400, 'Date or time out of range'],         // datetime_field_overflow
  '22003': [400, 'Number out of range'],               // numeric_value_out_of_range
};

// Clearer 409 messages for unique constraints a client can hit, by constraint name,
// so "already exists" says what is taken. (users_email_key is handled in auth.service.)
const UNIQUE_MESSAGES = {
  stations_name_key: 'A station with this name already exists',
  bikes_lock_device_id_key: 'This lock_device_id is already used by another bike',
};

// Clearer messages for the errors express.json() raises.
const BODY_ERRORS = {
  'entity.parse.failed': 'Malformed JSON body',
  'entity.too.large': 'Request body is too large (max 100 kb)',
};

function notFound(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    const body = { error: err.message };
    if (err.details !== undefined) body.details = err.details;
    return res.status(err.status).json(body);
  }

  if (err.code === '23505' && UNIQUE_MESSAGES[err.constraint]) {
    return res.status(409).json({ error: UNIQUE_MESSAGES[err.constraint] });
  }
  if (err.code && PG_ERRORS[err.code]) {
    const [status, message] = PG_ERRORS[err.code];
    return res.status(status).json({ error: message });
  }

  // Errors raised by Express / body-parser carry their own 4xx status
  // (e.g. malformed JSON -> 400, body larger than 100kb -> 413).
  const status = err.status || err.statusCode;
  if (status >= 400 && status < 500) {
    const message = BODY_ERRORS[err.type] || err.message;
    return res.status(status).json({ error: message });
  }

  console.error(err);
  return res.status(500).json({ error: 'Something went wrong' });
}

module.exports = { notFound, errorHandler };
