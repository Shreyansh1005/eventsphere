export function notFound(req, res) {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err.name === 'ValidationError') {
    const message = Object.values(err.errors).map((e) => e.message).join(', ');
    return res.status(400).json({ success: false, message });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ success: false, message: 'Invalid identifier.' });
  }
  if (err.code === 11000) {
    return res.status(409).json({ success: false, message: 'Duplicate value — this record already exists.' });
  }
  const status = err.status || 500;
  if (status >= 500) console.error('Unhandled error', err);
  res.status(status).json({ success: false, message: status >= 500 ? 'Internal server error' : err.message });
}
