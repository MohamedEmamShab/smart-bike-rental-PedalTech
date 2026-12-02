// Services throw this for expected failures; errorHandler turns it into
// res.status(status).json({ error: message }).
class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    if (details !== undefined) this.details = details;
  }
}

module.exports = HttpError;
